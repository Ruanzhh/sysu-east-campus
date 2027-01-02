import { T, cam, gl, scene, sky, sun, updateTiles, resize } from './engine.js'
import { makeGT } from './gtModel.js'
import { makeEgret } from './egretModel.js'
import { liftOf, smooth } from './egret.js'
import { tyreEffects, engineSound } from './gtEffects.js'
import { position, raceJoints } from './skyDrive.js'
import { displayCar } from './skySession.js'
import { deck, offset, turn, clamp, mix, course } from './skyTrack.js'
import { itemView, impactPose } from './skyItemView.js'
import { targetOf } from './skyItems.js'
import { sharpen } from './terrain.js'
import { closeStreets } from './skyStreet.js'
import { windScenery } from './windScenery.js'
import { buildSkyRoad } from './skyRoad.js'

const { sin, cos, atan, abs, max, min, exp } = Math
export const liveries = ['#ff552e', '#32cbff', '#ffbd22', '#61eb9b', '#b18bff', '#ff56ad']
function vehicle({ seat, egret }, tags, root) {
  const model = egret ? makeEgret(1, liveries[seat]) : makeGT()
  root.add(model.root)
  // Clone just the painted panels, leaving all glass, trim and tyres shared.
  if (seat && !egret) {
    const skin = model.root.getObjectByName('paint')
    skin.geometry = skin.geometry.clone()
    const colors = skin.geometry.attributes.color
    const base = new T.Color(liveries[seat])
    for (let i = 0; i < colors.count; i++) {
      const r = colors.getX(i)
      if (r > 0.19 && r > colors.getY(i) * 2.1 && r > colors.getZ(i) * 2.1)
        colors.setXYZ(i, base.r * r, base.g * r, base.b * r)
    }
  }
  const tag = document.createElement('span')
  tags.append(tag)
  tag.style.setProperty('--car', liveries[seat])
  return { model, tag, shadow: model.root.getObjectByName('shadow') }
}
function carPose(driver, elapsed) {
  const { egret, celebrate } = driver
  const c = displayCar(driver, elapsed)
  const at = position(c)
  const { p, road, d } = at
  const lapLength = course(c.track).lapLength
  const joints = egret ? raceJoints(c, elapsed, at, celebrate) : null
  const [x, h, z] = offset(p, c.lane)
  const y = c.air ? c.y : h
  const prev = d <= 0.75 && !road.id ? deck(road, lapLength + d - 0.75) : deck(road, d - 0.75)
  const next = deck(road, d < -0.75 ? lapLength + d + 0.75 : d + 0.75)
  // Never take the tangent from the missing surface just past a jump lip.
  const edge = d < 0 || next.y < p.y - 2 ? p : next
  const rise = edge.y - prev.y + c.lane * (edge.bank - prev.bank)
  const slope = c.air
    ? c.vy / max(c.speed, 14)
    : rise / ((edge === p ? 0.75 : 1.5) * clamp(1 - p.curve * c.lane, 0.64, 1.3))
  // A drift turns the car across both gradients. Express the road plane in
  // the car's yaw frame before applying the YXZ pitch and roll to its wheels.
  const angle = c.direction + c.gear.slip
  const yaw = p.yaw + angle
  const pitch = -atan(c.air ? slope : slope * cos(angle) + p.bank * sin(angle))
  const bank = c.air ? 0 : atan((p.bank * cos(angle) - slope * sin(angle)) * cos(pitch))
  const peek = road.bends && !c.air ? turn(deck(road, d + min(11, c.speed * 0.32)).yaw - p.yaw) : 0
  return { p, x, y, z, yaw, pitch, bank, slope, peek, joints, lift: joints ? liftOf(joints) : 0 }
}
export function skyView(npcs, tags, menu, atlas, results) {
  const root = new T.Group()
  const cars = []
  const effects = itemView(root)
  scene.add(root)
  root.visible = false
  const decks = new Map()
  let original, dusk, wind, active, reopen
  const reduced = matchMedia('(prefers-reduced-motion:reduce)')
  let tyre,
    heading,
    slope,
    originalFov,
    motor,
    shake = 0
  const labelPos = new T.Vector3()
  let slowFrames = 0,
    scaled = false,
    previewReady = false
  // Keep the HUD at native resolution. Only scale the 3D canvas after
  // sustained slow frames, never on a single shader compilation or resize.
  function viewportChanged() {
    previewReady = false
    if (root.visible && scaled) gl.setPixelRatio(Math.min(1, gl.getPixelRatio() * 0.74))
  }
  addEventListener('resize', viewportChanged)
  const layout = new ResizeObserver(() => {
    previewReady = false
  })
  layout.observe(menu)
  layout.observe(results)
  gl.domElement.addEventListener('webglcontextrestored', () => {
    previewReady = false
  })
  function show() {
    tyre ??= tyreEffects()
    root.visible = true
    originalFov = cam.fov
    original = { far: cam.far, sky: sky.material, fog: scene.fog, sun: sun.color.clone() }
    reset()
  }
  function route(track) {
    const race = course(track)
    if (active === race) return
    if (!decks.has(race)) {
      const group = new T.Group()
      buildSkyRoad(group, race)
      if (race.id === 'wind')
        wind = windScenery(group, race, () => {
          previewReady = false
        })
      root.add(group)
      decks.set(race, group)
    }
    for (const [key, group] of decks) group.visible = key === race
    reopen?.()
    reopen = race.id !== 'sky' && race.id !== 'wind' ? closeStreets(race.routes, npcs) : null
    active = race
    cam.far = race.id === 'wind' ? 905 : original.far
    if (race.id === 'wind') {
      sky.material = wind.sky
      scene.fog = new T.FogExp2(0xbbe8fc, 0.0024)
      sun.color.setHex(0xfff2dc)
    } else if (race.id === 'river') {
      if (!dusk) {
        dusk = original.sky.clone()
        dusk.fragmentShader = `varying vec3 d;
        void main(){
          vec3 v=normalize(d);
          float y=v.y;
          float s=max(dot(v,normalize(vec3(-.37,.145,.91))),0.);
          vec3 rgb=mix(vec3(1.,.49,.28),vec3(.42,.15,.29),smoothstep(-.07,.22,y));
          rgb=mix(rgb,vec3(.048,.056,.205),smoothstep(.12,.55,y));
          rgb=mix(rgb,vec3(.01,.02,.08),smoothstep(.46,.97,y));
          float streak=sin(y*138.+v.x*3.2+v.z*5.7+sin(v.x*7.));
          rgb+=vec3(.13,.07,.04)*smoothstep(.67,1.,streak)*(1.-smoothstep(.13,.43,abs(y-.08)));
          gl_FragColor=vec4(rgb+vec3(1.,.52,.14)*(.69*pow(s,26.)+1.19*pow(s,260.)+2.2*smoothstep(.9977,.9982,s)),1.);
          #include <colorspace_fragment>
        }`
      }
      sky.material = dusk
      sun.color.setHex(0xffbc95)
      scene.fog = new T.FogExp2(0xffcfab, 0.0034)
    } else {
      sky.material = original.sky
      sun.color.copy(original.sun)
      scene.fog = new T.FogExp2(0xe6f3f6, 0.0033)
    }
    reset()
  }
  function reset() {
    heading = undefined
    previewReady = false
    tyre.clear()
    shake = 0
  }
  function silence() {
    motor?.stop()
    motor = null
  }
  function hide() {
    root.visible = false
    if (scaled) resize()
    slowFrames = 0
    scaled = false
    active = null
    reopen?.()
    reopen = null
    scene.fog = original.fog
    sky.material = original.sky
    sun.color.copy(original.sun)
    if (cam.view?.enabled) cam.clearViewOffset()
    cam.far = original.far
    cam.fov = originalFov
    cam.updateProjectionMatrix()
    tyre.clear()
    silence()
  }
  function follow(pos, c, t, dt, preview) {
    const { x, y, z, p, lift } = pos
    const drift = c.gear.slip
    const target =
      p.yaw +
      (preview
        ? (c.track === 'campus' ? -0.1 : c.track === 'wind' ? 0.31 : 0.235) +
          (reduced.matches ? 0 : 0.065 * sin(t * 0.35))
        : c.direction * 0.42 + drift * 0.17 + pos.peek * 0.44)
    const boost = !!(
      c.gear.nitro ||
      c.gear.boost ||
      c.rush ||
      c.kit?.boost > c.tick ||
      c.kit?.pull > c.tick
    )
    const fov =
      (preview ? 55 : 61 + (reduced.matches ? 3 : min(c.speed * 0.22, 11) + (boost ? 5 : 0))) +
      (cam.aspect < 0.95 ? 11 : 0)
    const snap = heading == null || c.recovery > 0.98
    const easing = snap ? 1 : 1 - exp(-dt * 10)
    heading = snap ? target : heading + turn(target - heading) * easing
    const ground = clamp(pos.slope, -0.48, 0.56)
    const grade = c.air ? clamp(pos.slope * 0.56, -0.34, 0.32) : ground
    slope = snap ? grade : mix(slope, grade, 1 - exp(-dt * 11))
    // Give the player a moment to see the landing as the nose leaves the ramp.
    let back = (preview ? 7.6 : 6.82) + c.speed * 0.012 + lift * 1.05
    // Keep a full swept wing (about 3.6 m on each side, behind the cabin)
    // inside a portrait frustum. Only the camera moves, never the car.
    if (pos.joints?.wing && cam.aspect < 0.95) {
      const halfWidth = cam.aspect * Math.tan((min(cam.fov, fov) * Math.PI) / 360)
      const fit = min(14, 2 + 4.05 / halfWidth)
      back = mix(back, max(back, fit), smooth(pos.joints.wing))
    }
    // Centre the vehicle in the space left by the narrow lobby or the results.
    // The number of drivers and invite prompts can change a panel's height.
    const panel = preview && (menu.hidden ? pos.award && results : !atlas.offsetWidth && menu)
    if (panel) {
      const box = panel.getBoundingClientRect()
      const margin = innerWidth - box.right
      const dx = box.left < margin - 4 ? box.right : box.left > margin + 4 ? box.left - innerWidth : 0
      const dy = box.top < innerHeight - box.bottom - 4 ? box.bottom : 0
      cam.setViewOffset(innerWidth, innerHeight, -dx / 2, -dy / 2, innerWidth, innerHeight)
      const focal = (0.5 * innerHeight) / Math.tan((fov * Math.PI) / 360)
      back = max(
        back,
        (focal * (3.2 + 1.12 * lift)) / max(135, innerHeight - dy),
        (focal * 5.2) / max(140, innerWidth - abs(dx)),
      )
    } else if (c.kit && innerWidth <= 590 && innerHeight > innerWidth) {
      // Leave space under the chase car for both thumbs on short screens.
      const dy = clamp(190 - innerHeight * 0.18, 24, 70)
      cam.setViewOffset(innerWidth, innerHeight, 0, dy, innerWidth, innerHeight)
    } else if (cam.view?.enabled) cam.clearViewOffset()
    const bounce = c.land ? (0.23 * sin(21 * c.land) * c.land) / 0.51 : 0
    shake = mix(shake, !reduced.matches && c.hit > 0.29 ? 0.097 : 0, easing)
    const height = preview
      ? 2.62
      : 3.38 + min(1.1, c.air * 2) + bounce + (c.track === 'campus' ? 0.31 : c.line ? 0.74 : 0)
    const rise = height + lift * 0.96 - slope * back
    const up = max(rise, c.air ? -0.25 : 1.48)
    const align = cos(heading),
      side = sin(heading)
    cam.position.set(
      x - back * side + shake * sin(t * 53),
      y + up + shake * cos(t * 61),
      z - back * align,
    )
    const targetY = preview ? 1.51 : 1.16
    if (panel) cam.lookAt(x, y + 0.76 + lift * 0.8, z)
    else
      cam.lookAt(
        x + side * 4.45,
        y + targetY + lift * 0.78 + slope * 3.65 - min(1, c.air),
        z + align * 4.45,
      )
    cam.rotateZ(pos.bank * -0.35 - drift * 0.036)
    cam.fov = snap ? fov : mix(cam.fov, fov, 1 - exp(-dt * 6))
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
  function render(drivers, focus, t, dt, elapsed, ac, look, battle) {
    route(focus.car.track)
    const preview = elapsed === null
    if (preview && previewReady && (scaled || reduced.matches)) return
    if (!scaled) {
      slowFrames = dt > 0.075 ? slowFrames + 1 : Math.max(0, slowFrames - 2)
      if (slowFrames >= 12) {
        scaled = true
        viewportChanged()
      }
    }
    previewReady = preview
    const c = focus.car
    const pose = carPose(focus, elapsed)
    pose.award = preview && focus.egret && focus.celebrate
    if (pose.award) pose.yaw += Math.PI + 0.68
    follow(pose, c, t, dt, preview)
    const { x, y, z, yaw, p } = pose
    if (ac && !preview && !c.finish) {
      motor ??= engineSound(ac)
      motor.update(c.speed, c.rush ? { ...c.gear, boost: true } : c.gear)
    } else silence()
    tyre.step(
      x,
      z,
      yaw,
      t,
      dt,
      !c.air && c.gear.drift && c.speed > 5,
      (a, b) =>
        y +
        ((a - x) * cos(p.yaw) - (b - z) * sin(p.yaw)) * p.bank +
        ((a - x) * sin(p.yaw) + (b - z) * cos(p.yaw)) * pose.slope,
    )
    for (const unit of cars) {
      if (!unit) continue
      unit.model.root.visible = false
      unit.tag.hidden = true
    }
    effects.draw(battle, drivers, c, reduced.matches ? 0 : t)
    const aim = c.kit?.slots.some((v) => v === 'missile' || v === 'magnet')
      ? targetOf(drivers, focus)
      : null
    const labels = []
    for (const d of drivers) {
      if (!d.car || d.out) continue
      const self = d.id === focus.id,
        a = d.car
      const q = self ? pose : carPose(d, elapsed)
      const dx = q.x - x,
        dz = q.z - z,
        dist = dx * dx + dz * dz
      if (!self) {
        if (dist > 144 * 144 || a.finish || a.recovery > 0) continue
        // Ghost racing. A car directly behind or passing through the local
        // car must never cover up the view from the chase camera.
        const across = dx * cos(heading) - dz * sin(heading)
        const ahead = dx * sin(heading) + dz * cos(heading)
        if (ahead < 3.9 && abs(across) < 2.19 && abs(q.y - y) < 4.1) continue
      }
      const slot = d.seat + (d.egret ? liveries.length : 0)
      const { model, tag, shadow } = (cars[slot] ??= vehicle(d, tags, root))
      const impact = a.kit?.stun > a.tick ? impactPose(a, reduced.matches) : null
      if (a.kit) effects.racer(d, q, battle.tick, drivers)
      if (shadow) shadow.visible = !a.air && !impact?.rise
      const g = a.gear
      model.crew(self ? look : dist < 42 * 42 ? d.seat : null)
      model.root.visible = true
      model.pose(
        q.x,
        q.y + (impact?.rise || 0),
        q.z,
        q.yaw + (impact?.spin || 0),
        q.pitch + (impact?.pitch || 0),
        q.bank,
        a.speed,
        g.steer,
        g.slip,
        g.brake,
        g.nitro ? 1.28 : g.boost || a.rush || a.kit?.boost > a.tick || a.kit?.pull > a.tick ? 0.82 : 0,
        t,
        dt,
        q.joints,
      )
      if (self || preview || dist > 108 * 108) continue
      labelPos.set(q.x, q.y + (impact?.rise || 0) + 1.94 + q.lift * 1.45, q.z).project(cam)
      if (labelPos.z > 1 || labelPos.z < 0 || abs(labelPos.x) > 0.94 || abs(labelPos.y) > 0.88) continue
      const locked = battle?.shots?.some((s) => s.to === d.seat && s.owner === focus.seat)
      tag.classList.toggle('aim', !!locked || aim === d)
      tag.classList.toggle('locked', !!locked)
      tag.hidden = false
      if (tag.textContent !== d.name) tag.textContent = d.name
      const u = 0.5 + 0.5 * labelPos.x
      let v = 0.5 - 0.5 * labelPos.y
      const w = (24 + 12 * d.name.length) / innerWidth
      for (const label of labels.slice().sort((a, b) => b.v - a.v)) {
        const h = 28 / innerHeight
        if (Math.abs(u - label.u) < (w + label.w) * 0.5 && Math.abs(v - label.v) < h) v = label.v - h
      }
      labels.push({ u, v, w })
      tag.style.left = 100 * u + '%'
      tag.style.top = 100 * v + '%'
    }
    sky.position.copy(cam.position)
    if (c.track === 'wind') {
      wind.update(
        reduced.matches ? 0 : t,
        x,
        z,
        scaled || gl.getPixelRatio() < 0.78 * Math.min(devicePixelRatio, 1.65),
      )
      sun.position.set(x - 42, y + 65, z + 34)
    } else if (c.track === 'river') sun.position.set(x - 31, y + 45, z + 69)
    else sun.position.set(x - 46, y + 65, z - 34)
    sun.target.position.set(x, y, z)
    if (c.track === 'campus' && !scaled) sharpen(x, z)
    updateTiles(x, z, true, 238, true)
    gl.render(scene, cam)
  }
  return { render, show, reset, hide, silence }
}
