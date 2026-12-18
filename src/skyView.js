import { T, cam, gl, scene, sky, sun, updateTiles, resize } from './engine.js'
import { makeGT } from './gtModel.js'
import { tyreEffects, engineSound } from './gtEffects.js'
import { position } from './skyDrive.js'
import { deck, offset, turn, clamp, mix, lapLength } from './skyTrack.js'
import { buildSkyRoad } from './skyRoad.js'

const { sin, cos, atan, abs, max, min, exp } = Math
export const liveries = ['#ff552e', '#32cbff', '#ffbd22', '#61eb9b', '#b18bff', '#ff56ad']
function vehicle(seat, tags, root) {
  const model = makeGT()
  root.add(model.root)
  // Clone just the painted panels, leaving all glass, trim and tyres shared.
  if (seat) {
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
  return { model, tag }
}
function carPose(c) {
  const { p, road, d } = position(c)
  const [x, h, z] = offset(p, c.lane)
  const y = c.air ? c.y : h
  const prev = d <= 0.75 && !road.id ? deck(road, lapLength + d - 0.75) : deck(road, d - 0.75)
  const next = deck(road, d < -0.75 ? lapLength + d + 0.75 : d + 0.75)
  // Never take the tangent from the missing surface just past a jump lip.
  const slope = c.air
    ? c.vy / max(c.speed, 14)
    : d < 0 || next.y < p.y - 2
      ? (p.y - prev.y) / 0.75
      : (next.y - prev.y) / 1.5
  const bank = c.air ? 0 : atan(p.bank)
  const yaw = p.yaw + c.direction + c.gear.slip
  const pitch = -atan(slope)
  return { p, x, y, z, yaw, pitch, bank, slope }
}
export function skyView(clouds, tags) {
  const root = new T.Group()
  const cars = []
  scene.add(root)
  root.visible = false
  const fog = scene.fog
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
  gl.domElement.addEventListener('webglcontextrestored', () => {
    previewReady = false
  })
  function show() {
    if (!tyre) {
      buildSkyRoad(root)
      tyre = tyreEffects()
    }
    root.visible = true
    originalFov = cam.fov
    scene.fog = new T.FogExp2(0xc2ebff, 0.0041)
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
    scene.fog = fog
    cam.fov = originalFov
    cam.updateProjectionMatrix()
    tyre.clear()
    silence()
  }
  function follow(pos, c, t, dt, preview) {
    const { x, y, z, p } = pos
    const drift = c.gear.slip
    const target =
      p.yaw +
      (preview
        ? 0.235 + (reduced.matches ? 0 : 0.065 * sin(t * 0.35))
        : c.direction * 0.42 + drift * 0.17)
    const boost = !!(c.gear.nitro || c.gear.boost || c.rush)
    const snap = heading == null || c.recovery > 0.98
    const easing = snap ? 1 : 1 - exp(-dt * 10)
    heading = snap ? target : heading + turn(target - heading) * easing
    const ground = clamp(pos.slope, -0.48, 0.56)
    const grade = c.air ? clamp(pos.slope * 0.56, -0.34, 0.32) : ground
    slope = snap ? grade : mix(slope, grade, 1 - exp(-dt * 11))
    // Give the player a moment to see the landing as the nose leaves the ramp.
    const back = (preview ? 7.6 : 6.82) + c.speed * 0.012
    const bounce = c.land ? (0.23 * sin(21 * c.land) * c.land) / 0.51 : 0
    shake = mix(shake, !reduced.matches && c.hit > 0.29 ? 0.097 : 0, easing)
    const height = preview ? 2.62 : 3.38 + min(1.1, c.air * 2) + bounce
    const rise = height - slope * back
    const up = max(rise, c.air ? -0.25 : 1.48)
    const align = cos(heading),
      side = sin(heading)
    cam.position.set(
      x - back * side + shake * sin(t * 53),
      y + up + shake * cos(t * 61),
      z - back * align,
    )
    cam.lookAt(
      x + side * 4.45,
      y + (preview ? (cam.aspect < 0.84 ? 2.7 : 1.51) : 1.16) + slope * 3.65 - min(1, c.air),
      z + align * 4.45,
    )
    cam.rotateZ(pos.bank * -0.35 - drift * 0.036)
    const fov =
      (preview ? 55 : 61 + (reduced.matches ? 3 : min(c.speed * 0.22, 11) + (boost ? 5 : 0))) +
      (cam.aspect < 0.95 ? 11 : 0)
    cam.fov = snap ? fov : mix(cam.fov, fov, 1 - exp(-dt * 6))
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
  function render(drivers, focus, t, dt, preview, ac, look) {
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
    const pose = carPose(c)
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
    const labels = []
    for (const d of drivers) {
      if (!d.car || d.out) continue
      const self = d.id === focus.id,
        a = d.car
      const q = self ? pose : carPose(a)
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
      const { model, tag } = (cars[d.seat] ??= vehicle(d.seat, tags, root))
      const g = a.gear
      model.crew(self ? look : dist < 42 * 42 ? d.seat : null)
      model.root.visible = true
      model.pose(
        q.x,
        q.y,
        q.z,
        q.yaw,
        q.pitch,
        q.bank,
        a.speed,
        g.steer,
        g.slip,
        g.brake,
        g.nitro ? 1.28 : g.boost || a.rush ? 0.82 : 0,
        t,
        dt,
      )
      if (self || preview || dist > 108 * 108) continue
      labelPos.set(q.x, q.y + 1.94, q.z).project(cam)
      if (labelPos.z > 1 || labelPos.z < 0 || abs(labelPos.x) > 0.94 || abs(labelPos.y) > 0.88) continue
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
    clouds.position.copy(cam.position)
    sun.position.set(x - 46, y + 65, z - 34)
    sun.target.position.set(x, y, z)
    updateTiles(x, z, true)
    gl.render(scene, cam)
  }
  return { render, show, reset, hide, silence }
}
