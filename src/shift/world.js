import { T, gl } from '../engine.js'
import { makePerson, animatePerson } from '../people.js'
import { lookFor } from '../looks.js'
import { colors } from '../room-protocol.js'
import { halls } from './halls.js'
import { props, cabin, cabinX } from './props.js'
import { devices } from './devices.js'
import { skin, hub, lab, dorm, gym, canal, district, ward, whistle, nightfall } from './wings.js'
import { scanning, underwater } from './operations.js'
import { apparition, sentinel } from './hunter.js'
import { tile, lastFloor, distance, point, visible, field, nextFloor } from './layout.js'
import { voltage, isDry, margin } from './rules.js'

function floodWater(map, world) {
  const t = { value: 0 }
  const mat = new T.MeshPhongMaterial({
    color: 0x1f7781,
    specular: 0x8feaf0,
    shininess: 32,
    transparent: true,
    opacity: 0.46,
    side: T.DoubleSide,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.ebb = t
    shader.fragmentShader =
      'uniform float ebb;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      vec2 v = vViewPosition.xz;
      float wave = sin(5.0*v.y + sin(5.0*v.x+ebb) + ebb *1.4)*.14 + cos(v.x*9.0 + v.y*2.5 - ebb*.8)*.08;
      float ripple = sin(24.0*v.y + sin(6.0*v.x+ebb) *1.7 + ebb * 1.7);
      normal=normalize(normal+vec3(wave*.28, .018*ripple, wave*.18));
      diffuseColor.rgb += vec3(.22,.5,.5)*(.3+wave)*pow(max(0.0,ripple),6.0);
    `,
      )
  }
  if (map.level === canal) {
    for (const i of map.flooded) {
      const { x, z } = point(map, i)
      const pool = new T.Mesh(new T.PlaneGeometry(tile, tile), mat)
      pool.rotation.x = -Math.PI / 2
      pool.position.set(x, 1.51, z)
      world.add(pool)
    }
    return (time) => {
      t.value = time
    }
  }
  const mesh = new T.Mesh(new T.PlaneGeometry(map.w * tile, map.h * tile), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set((map.w * tile) / 2, 0.057, (map.h * tile) / 2)
  world.add(mesh)
  return (time, shock) => {
    t.value = time
    mat.emissive.setHex(shock === 0 ? 0x45dce0 : shock < 4 ? 0x71341b : 0x072026)
  }
}

export function buildWorld(round, map, online = false) {
  const world = new T.Scene(),
    eye = new T.PerspectiveCamera(73, 1, 0.045, 85)
  const { level } = map
  const theme = skin(level)
  const floorPlan = map
  const kit = halls(map, world)
  const updateProps = props(round, map, world, kit)
  const extra = devices(map, world, kit)
  if (online && (level === hub || (level !== 4 && nextFloor(level) !== undefined))) cabin(kit, level)
  kit.finish()
  const water = level === 1 || level === canal ? floodWater(map, world) : null
  const severity = [0.059, 0.071, 0.076, 0.056, 0.026, 0.031, 0.047, 0.063, 0.055, 0.025, 0.071, 0.022][
    level
  ]
  const fogColor = [
    0x3a2c1c, 0x143138, 0x151915, 0x301315, 0x8d8278, 0x524234, 0x2e2c47, 0x2d2526, 0x252c27, 0x17282c,
    0x0a424d, 0xa49e99,
  ][level]
  world.fog = new T.FogExp2(fogColor, severity)
  world.background = new T.Color(fogColor)
  const lantern = new T.SpotLight(0xfff1d4, 0, 27, 0.42, 0.68, 1.36)
  lantern.castShadow = true
  lantern.shadow.mapSize.set(512, 512)
  lantern.shadow.camera.near = 0.12
  lantern.shadow.bias = -0.001
  lantern.shadow.normalBias = 0.015
  const ambient = new T.HemisphereLight(
    [
      0xfff6cf, 0xb4edff, 0xe9d9b9, 0xfac8b4, 0xffe4cb, 0xffebc1, 0xd0d2ff, 0xffefc1, 0xdff4dc, 0xc7edff,
      0x9eddff, 0xffe1bb,
    ][level],
    0xc9b69f,
    1.96,
  )
  const personal = new T.PointLight(0xffdb9e, 0, 4, 1.7)
  // Share a single secondary beam across the closest visible teammate.
  // Fixed light count avoids recompiling every material on a switch.
  const partner = new T.SpotLight(0xffedcf, 0, 15, 0.41, 0.64, 1.65)
  world.add(partner, partner.target)
  const glow = new T.PointLight([0xff9646, 0x72ffda, 0xff4931, 0x963734, 0xd7cead][theme], 0.03, 5, 1.5)
  world.add(ambient, lantern, lantern.target, personal, glow)
  const fills = Array.from({ length: 3 }, () => {
    const l = new T.PointLight([0xffefbc, 0x9edbfa, 0xffc472, 0xff815e, 0xffe6c0][theme], 3, 5.8, 1.74)
    world.add(l)
    return l
  })
  const lamps = [...(level === district ? map.shelter : kit.fixtures)].map((i) => point(map, i))
  const hunter =
    map.hunter === undefined ? null : level < lastFloor ? apparition(level) : sentinel(level)
  const sky = new T.Color(),
    dusk = new T.Color(0x171b32),
    day = new T.Color(0xedbe96)
  const masks = [0xffa54d, 0x7bffdf, 0xff5b43]
  let scan = false
  if (hunter) world.add(hunter.root)
  const allies = []
  let inside,
    stride = 0,
    height = 1.62,
    zoom = 0
  function others(players, viewer, s, dt) {
    for (const a of allies) if (a) a.used = false
    let nearest = 13
    partner.intensity = 0
    for (const a of players) {
      if (a.seat === viewer.seat || !a.present) continue
      const p = s.people[a.seat]
      if (!p || p.hidden || p.waiting) continue
      if (!allies[a.seat]) {
        const body = makePerson()
        const flag = new T.Mesh(
          new T.OctahedronGeometry(0.085),
          new T.MeshBasicMaterial({ color: colors[a.seat] }),
        )
        const bulb = new T.Mesh(
          new T.SphereGeometry(0.042, 6, 6),
          new T.MeshBasicMaterial({ color: 0xfff7d4 }),
        )
        body.p.add(flag, bulb)
        flag.position.y = 2.02
        bulb.position.set(0.23, 1.16, 0.227)
        world.add(body.p)
        allies[a.seat] = { body, flag, bulb, time: 0 }
      }
      const entry = allies[a.seat],
        { body, flag, bulb } = entry
      const model = body.p
      const f = model.visible && distance(a, model.position) < 2.4 ? 1 - Math.exp(-dt * 19) : 1
      model.position.lerp(new T.Vector3(a.x, (level === 1 ? 0.11 : 0) + (a.hp ? 0 : 0.22), a.z), f)
      model.visible = distance(viewer, a) > 0.46
      model.rotation.set(a.hp ? 0 : -1.45, Math.PI - a.yaw, 0, 'YXZ')
      entry.used = true
      if (entry.look !== a.look) {
        entry.look = a.look
        body.setStyle(lookFor(a.look).style)
      }
      entry.time += dt * Math.abs(a.speed) * 2.55
      flag.visible = scan || distance(viewer, a) < 12
      const speaking = p.speech > s.at
      flag.scale.setScalar(scan ? 1.95 : speaking ? 1.4 : 1)
      flag.material.color.set(scan ? 0x6fffd8 : speaking ? 0xadffe7 : colors[a.seat])
      bulb.visible = p.lamp && !!a.hp
      if (bulb.visible && distance(viewer, a) < nearest && visible(map, viewer, a)) {
        nearest = distance(viewer, a)
        partner.position.copy(model.position)
        partner.position.y += 1.28
        partner.target.position.copy(partner.position)
        partner.target.position.x += 7 * Math.sin(a.yaw)
        partner.target.position.z -= 7 * Math.cos(a.yaw)
        partner.target.position.y -= 0.72
        partner.intensity = 13
      }
      animatePerson(body, entry.time, a.speed)
    }
    for (const a of allies) if (a && !a.used) a.body.p.visible = false
  }

  function draw(s, bag, view, actors, dt, t) {
    const { x, z, yaw, pitch = 0, crouch = false } = view
    map = field(floorPlan, s)
    scan = scanning(s, bag)
    const submerged = underwater(map, view)
    const shock = voltage(s)
    const hidden = bag.hidden || bag.waiting
    const speed = Math.abs(view.speed)
    stride += speed * dt * 2.31
    height +=
      ((view.hp === 0 ? 0.49 : submerged ? 0.89 : crouch ? 1.04 : 1.62) - height) *
      (1 - Math.exp(-dt * 10))
    zoom += ((speed > 4 ? 6 : 0) - zoom) * (1 - Math.exp(-dt * 7))
    const head =
      height +
      (level === 1 && isDry(map, view) ? 0.119 : 0) +
      Math.min(1, speed * 0.37) * 0.027 * Math.sin(stride * 2)
    eye.aspect = innerWidth / innerHeight
    eye.fov = (eye.aspect < 0.88 ? 87 : 73) + zoom
    eye.updateProjectionMatrix()
    if (bag.waiting && online) {
      if (!inside || inside.seat !== view.seat) inside = { seat: view.seat, yaw, pitch }
      eye.position.set(cabinX, 1.55, 0.89)
      eye.rotation.set(
        Math.max(-1.16, Math.min(1.16, pitch - inside.pitch - 0.056)),
        inside.yaw - yaw,
        0,
        'YXZ',
      )
      world.fog.density = 0.014
      ambient.intensity = 1.54
      personal.position.set(cabinX, 2.52, -0.4)
      personal.intensity = 3.8
      lantern.intensity = 0
      gl.render(world, eye)
      return
    }
    inside = null
    eye.position.set(x, head, z)
    eye.rotation.set(pitch, -yaw, 0, 'YXZ')
    lantern.position.copy(eye.position)
    lantern.position.y -= 0.125
    eye.getWorldDirection(lantern.target.position)
    lantern.target.position.multiplyScalar(9).add(eye.position)
    lantern.intensity = bag.lamp && !hidden ? (bag.power < 10 ? 14 : 24) : 0
    personal.position.copy(eye.position)
    personal.intensity = bag.lamp ? 0.61 : 0.18
    const h = s.hunter
    const danger =
      h && (level !== dorm || h.mode === 'hunt' || scan) && visible(map, h, view)
        ? Math.max(0, 1 - distance(view, h) / 8)
        : 0
    if (hunter) {
      const m = hunter.root
      m.visible = distance(h, view) > 0.35
      const to = new T.Vector3(h.x, 0, h.z)
      if (m.position.distanceTo(to) > 3 || !visible(map, m.position, h)) m.position.copy(to)
      else m.position.lerp(to, 1 - Math.exp(-dt * 14))
      m.rotation.y = -h.yaw
      hunter.pose(h, t, view, actors, scan)
      glow.position.copy(m.position)
      glow.position.y = level === 1 ? 0.8 : 1.82
      glow.intensity =
        level === dorm && !scan && !h.attack
          ? 0
          : level === 1
            ? 1.75 + h.attack * 2
            : 0.4 + h.attack * 1.87
      glow.color.setHex(h.attack > 0 ? 0xee6a36 : (masks[level] ?? 0xff8b5a))
    }
    lamps.sort((a, b) => distance(view, a) - distance(view, b))
    fills.forEach((l, k) => {
      const lamp = lamps[k]
      l.position.set(lamp.x, level === district ? 2.68 : level === gym ? 5 : kit.height - 0.28, lamp.z)
      l.intensity = visible(map, view, lamp)
        ? [4.15, 4.8, 3.54, 3.56, 3.78, 7, 3, 3.4, 4, 10, 6, 8][level]
        : 0.15
    })
    const stress = Math.max(0, (35 - bag.focus) / 35)
    ambient.intensity = 1.92 + (shock === 0 ? 0.72 : 0) - stress * 0.43 - danger * 0.44
    world.fog.density = severity * (1 + stress * 0.6 + danger * 0.6)
    if (level === lastFloor && s.at - s.born > 11) {
      const near = Math.max(0, 1 - margin(s, map, view) / 13)
      world.fog.density += near * 0.049
      glow.position.set(view.x, 1, view.z)
      glow.intensity = near * 2.5
    }
    if (level === district) {
      const n = nightfall(s)
      const f = Math.min(1, Math.max(0, (n - 14) / 4), Math.max(0, (34 - n) / 3))
      sky.copy(day).lerp(dusk, f)
      world.background.copy(sky)
      world.fog.color.copy(sky)
      world.fog.density = 0.019 + 0.022 * f
      ambient.intensity = 2.55 - f * 2.28
      hunter.root.visible = !!hunter.root.visible && n >= 18
      if (n < 18) glow.intensity = 0
    } else if (level === dorm) {
      const red = ward(s) > 8
      ambient.color.setHex(red ? 0xff8777 : 0xffefc1)
      if (red) ambient.intensity = 1.32
    } else if (level === gym) {
      ambient.color.setHex(
        s.done === 3 || whistle(s) < 4.25 ? 0xd3f5fa : whistle(s) < 5.8 ? 0xffce8a : 0xfa776d,
      )
    } else if (level === lab) ambient.intensity = scan ? 2.4 : s.done ? 1.71 : 0.85
    if (submerged) world.fog.density = 0.128
    if (scan) personal.intensity += 2
    water?.(t, shock)
    others(actors, view, s, dt)
    updateProps(s, bag, view, t)
    extra(s, bag, view, t, actors)
    gl.render(world, eye)
  }
  function dispose() {
    for (const a of allies)
      if (a) {
        a.body.p.remove(a.flag, a.bulb)
        world.remove(a.body.p)
        a.body.p.traverse((node) => node.skeleton?.dispose())
        for (const o of [a.flag, a.bulb]) {
          o.geometry.dispose()
          o.material.dispose()
        }
      }
    hunter?.dispose?.()
    const trash = new Set()
    world.traverse((n) => {
      if (n.geometry) trash.add(n.geometry)
      if (n.material) {
        trash.add(n.material)
        if (n.material.map) trash.add(n.material.map)
      }
      if (n.isInstancedMesh) trash.add(n)
      if (n.shadow) trash.add(n.shadow)
    })
    trash.forEach((n) => n.dispose())
    world.clear()
  }
  return { draw, dispose }
}
