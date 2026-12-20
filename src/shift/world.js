import { T } from '../engine.js'
import { makePerson, animatePerson } from '../people.js'
import { lookFor } from '../looks.js'
import { colors } from '../room-protocol.js'
import { fittings } from './fittings.js'
import { campusView } from './campus.js'
import { props } from './props.js'
import { devices } from './devices.js'
import { skin, lab, dorm, gym, district, ward, whistle, nightfall } from './wings.js'
import { scanning, underwater } from './operations.js'
import { apparition, sentinel } from './hunter.js'
import { waterSurface } from './water.js'
import { lastFloor, distance, point, visible, field } from './layout.js'
import { voltage, isDry, margin } from './rules.js'

export function buildWorld(round, map, campus) {
  const eye = new T.PerspectiveCamera(73, 1, 0.045, 385)
  const { level } = map
  const theme = skin(level),
    floorPlan = map
  const severity = [0.0088, 0.012, 0.012, 0.019, 0.013, 0.007, 0.016, 0.014, 0.017, 0.011, 0.012, 0.007][
    level
  ]
  const tint = [
    0x3e5369, 0x334d5e, 0x39495b, 0x412831, 0x534d58, 0x435371, 0x37354f, 0x352f43, 0x293b47, 0x263e50,
    0x3e6976, 0x50647b,
  ][level]
  const { world, ground, canStand, render, fog, skyColor } = campusView(map, campus, eye, tint)
  const kit = fittings(map, world, ground)
  const updateProps = props(round, map, world, kit)
  const extra = devices(map, world, kit)
  kit.finish()
  const water = waterSurface(map, world, ground)
  const lantern = new T.SpotLight(0xfff1d4, 0, 27, 0.42, 0.68, 1.36)
  const ambient = new T.HemisphereLight(0xa1c2f8, 0x916b69, 0.76)
  const personal = new T.PointLight(0xffdb9e, 0, 4, 1.7)
  // Share a single secondary beam across the closest visible teammate.
  // Fixed light count avoids recompiling every material on a switch.
  const partner = new T.SpotLight(0xffedcf, 0, 15, 0.41, 0.64, 1.65)
  world.add(partner, partner.target)
  const glow = new T.PointLight([0xff9646, 0x72ffda, 0xff4931, 0x963734, 0xd7cead][theme], 0.03, 5, 1.5)
  world.add(ambient, lantern, lantern.target, personal, glow)
  const fills = Array.from({ length: 3 }, () => {
    const l = new T.PointLight([0xffefbc, 0x9edbfa, 0xffc472, 0xff815e, 0xffe6c0][theme], 4, 8.4, 1.68)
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
  let stride = 0,
    height = 1.62,
    zoom = 0
  function others(players, viewer, s, dt) {
    for (const a of allies) if (a) a.used = false
    let nearest = 13
    partner.intensity = 0
    for (const a of players) {
      if (a.seat === viewer.seat || !a.present) continue
      const p = s.people[a.seat]
      if (!p || p.hidden) continue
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
      model.position.lerp(
        new T.Vector3(a.x, ground(a.x, a.z) + (level === 1 ? 0.11 : 0) + (a.hp ? 0 : 0.22), a.z),
        f,
      )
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
      ground(x, z) +
      height +
      (level === 1 && isDry(map, view) ? 0.119 : 0) +
      Math.min(1, speed * 0.37) * 0.027 * Math.sin(stride * 2)
    eye.aspect = innerWidth / innerHeight
    eye.fov = (eye.aspect < 0.88 ? 87 : 73) + zoom
    eye.updateProjectionMatrix()
    eye.position.set(x, head, z)
    eye.rotation.set(pitch, -yaw, 0, 'YXZ')
    lantern.position.copy(eye.position)
    lantern.position.y -= 0.125
    lantern.target.position.set(0, 0, -1).applyQuaternion(eye.quaternion)
    lantern.target.position.multiplyScalar(9).add(eye.position)
    lantern.intensity = bag.lamp && !hidden ? (bag.power < 10 ? 20 : 44) : 0
    personal.position.copy(eye.position)
    personal.intensity = bag.lamp ? 0.72 : 0.095
    const h = s.hunter
    const danger =
      h && (level !== dorm || h.mode === 'hunt' || scan) && visible(map, h, view)
        ? Math.max(0, 1 - distance(view, h) / 8)
        : 0
    if (hunter) {
      const m = hunter.root
      m.visible = distance(h, view) > 0.35
      const to = new T.Vector3(h.x, ground(h.x, h.z), h.z)
      if (m.position.distanceTo(to) > 3 || !visible(map, m.position, h)) m.position.copy(to)
      else m.position.lerp(to, 1 - Math.exp(-dt * 14))
      m.rotation.y = -h.yaw
      hunter.pose(h, t, view, actors, scan)
      glow.position.copy(m.position)
      glow.position.y += level === 1 ? 0.8 : 1.82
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
      if (!lamp) {
        l.intensity = 0
        return
      }
      l.position.set(
        lamp.x,
        ground(lamp.x, lamp.z) +
          (level === district ? 2.68 : level === gym ? 5 : Math.min(kit.height - 0.28, 3)),
        lamp.z,
      )
      l.intensity = visible(map, view, lamp) ? [7.5, 6, 6, 3.56, 4, 9, 5, 4, 5, 12, 6, 9][level] : 0.15
    })
    const stress = Math.max(0, (35 - bag.focus) / 35)
    ambient.intensity = 0.76 + (shock === 0 ? 0.72 : 0) - stress * 0.21 - danger * 0.25
    fog.density = severity * (1 + stress * 0.6 + danger * 0.6)
    if (level === lastFloor && s.at - s.born > 11) {
      const near = Math.max(0, 1 - margin(s, map, view) / 13)
      fog.density += near * 0.049
      glow.position.set(view.x, ground(view.x, view.z) + 1, view.z)
      glow.intensity = near * 2.5
    }
    let daylight = 0
    if (level === district) {
      const n = nightfall(s)
      const f = Math.min(1, Math.max(0, (n - 14) / 4), Math.max(0, (34 - n) / 3))
      sky.copy(day).lerp(dusk, f)
      skyColor.copy(sky)
      fog.color.copy(sky)
      fog.density = 0.006 + 0.006 * f
      daylight = 1 - f
      ambient.color.setHex(0xffe3c9).lerp(dusk, f * 0.72)
      ambient.intensity = 2.65 - f * 2.03
      hunter.root.visible = !!hunter.root.visible && n >= 18
      if (n < 18) glow.intensity = 0
    } else if (level === dorm) {
      const red = ward(s) > 8
      ambient.color.setHex(red ? 0xff8777 : 0xc0b5eb)
      if (red) ambient.intensity = 1.1
    } else if (level === gym) {
      ambient.color.setHex(
        s.done === 3 || whistle(s) < 4.25 ? 0xd3f5fa : whistle(s) < 5.8 ? 0xffce8a : 0xfa776d,
      )
    } else if (level === lab) ambient.intensity = scan ? 2.4 : s.done ? 1.71 : 0.85
    if (submerged) fog.density = 0.128
    if (scan) personal.intensity += 2
    water?.(t, shock)
    others(actors, view, s, dt)
    updateProps(s, bag, view, t)
    extra(s, bag, view, t, actors)
    render(dt, daylight)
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
    world.removeFromParent()
    world.clear()
  }
  return { draw, dispose, canStand }
}
