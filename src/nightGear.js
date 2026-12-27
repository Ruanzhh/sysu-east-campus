import { T } from './engine.js'

let templates
export function equipmentModels() {
  if (templates) return templates
  const lamp = new T.Group()
  function cylinder(y, top, bottom, h, c) {
    const part = new T.Mesh(
      new T.CylinderGeometry(top, bottom, h, 12),
      new T.MeshBasicMaterial({ color: c }),
    )
    part.position.y = y
    lamp.add(part)
  }
  cylinder(0.12, 0.051, 0.051, 0.24, 0x39424d)
  cylinder(0.055, 0.054, 0.054, 0.025, 0xfeb33a)
  cylinder(0.245, 0.085, 0.052, 0.06, 0xe99a36)
  cylinder(0.29, 0.086, 0.086, 0.045, 0x252631)
  cylinder(0.314, 0.072, 0.072, 0.006, 0xfff6b6)
  const camera = new T.Group()
  function part(geometry, color, x, y, z) {
    const mesh = new T.Mesh(geometry, new T.MeshBasicMaterial({ color }))
    mesh.position.set(x, y, z)
    camera.add(mesh)
    return mesh
  }
  part(new T.BoxGeometry(0.24, 0.15, 0.11), 0x303442, 0, 0.075, 0)
  part(new T.BoxGeometry(0.245, 0.035, 0.115), 0xb7b8ac, 0, 0.14, 0)
  part(new T.BoxGeometry(0.09, 0.04, 0.065), 0xffedbc, 0, 0.177, -0.015)
  part(new T.BoxGeometry(0.036, 0.02, 0.04), 0xe34c35, 0.08, 0.166, 0)
  for (const [r, z, color] of [
    [0.064, -0.065, 0x111820],
    [0.052, -0.09, 0xbacbd0],
    [0.043, -0.096, 0x244566],
  ])
    part(new T.CylinderGeometry(r, r, 0.028, 20), color, 0, 0.073, z).rotation.x = Math.PI / 2
  return (templates = { lamp, camera })
}

// Solve in torso coordinates so the moving shoulders and both grips agree,
// even when running or climbing. The elbow bends down and away from the ribs.
const axis = new T.Vector3(0, -1, 0)
const reach = new T.Vector3(),
  elbow = new T.Vector3(),
  wrist = new T.Vector3()
const inverse = new T.Quaternion()
const lampDirection = new T.Vector3()
const lampAxis = new T.Vector3(0, 1, 0)
function grip({ arm, fore }, x, y, z) {
  reach.set(x, y, z).sub(arm.position)
  const length = reach.length()
  reach.normalize()
  const upper = -fore.position.y,
    lower = 0.294
  const along = (length * length + upper * upper - lower * lower) / (2 * length)
  elbow.set(Math.sign(x) * 0.65, -1, 0)
  elbow.addScaledVector(reach, -reach.dot(elbow)).normalize()
  elbow
    .multiplyScalar(Math.sqrt(Math.max(0, upper * upper - along * along)))
    .addScaledVector(reach, along)
  arm.quaternion.setFromUnitVectors(axis, wrist.copy(elbow).normalize())
  wrist.copy(reach).multiplyScalar(length).sub(elbow).normalize()
  fore.quaternion.setFromUnitVectors(axis, wrist.applyQuaternion(inverse.copy(arm.quaternion).invert()))
}

let flashMesh
function attach(rig) {
  const models = equipmentModels()
  const lamp = models.lamp.clone(),
    camera = models.camera.clone()
  lamp.name = 'handTorch'
  camera.name = 'handCamera'
  camera.rotation.y = Math.PI
  flashMesh ??= new T.Mesh(
    new T.SphereGeometry(0.068, 10, 8),
    new T.MeshBasicMaterial({ color: 0xfff9e3 }),
  )
  const flare = flashMesh.clone()
  flare.position.set(0, 0.18, -0.075)
  camera.add(flare)
  rig.body.add(lamp, camera)
  return { lamp, camera, flare }
}
export const shutter = 0.28
export function holdGear(rig, light, age = Infinity, source, turn = 0) {
  const shooting = age >= 0 && age < 0.93
  if (!light && !shooting && !rig.nightGear) return
  const { lamp, camera, flare } = (rig.nightGear ??= attach(rig))
  lamp.visible = !!light && !shooting
  camera.visible = shooting
  if (shooting) {
    const lift = T.MathUtils.smoothstep(age, 0, shutter) * (1 - T.MathUtils.smoothstep(age, 0.58, 0.93))
    const recoil = 0.022 * Math.sin(Math.PI * T.MathUtils.smoothstep(age, shutter, shutter + 0.17))
    const y = 0.12 + 0.53 * lift + recoil,
      z = 0.31 + 0.105 * Math.sin(lift * Math.PI)
    camera.position.set(0, y - 0.08, z)
    flare.visible = age >= shutter && age < shutter + 0.14
    for (let i = 0; i < 2; i++) grip(rig.sides[i], i ? 0.135 : -0.135, y - 0.02, z)
    if (source) flare.getWorldPosition(source)
  } else if (light) {
    // The feet keep travelling forward. Split the glance between torso, head
    // and wrist, reaching out over the shoulder on the side of the turn.
    const angle = Math.atan2(Math.sin(turn), Math.cos(turn))
    const twist = angle * 0.36
    const side = Math.sign(angle)
    const sweep = T.MathUtils.smoothstep(Math.abs(angle), 0, Math.PI)
    const transfer = T.MathUtils.smoothstep(-angle, 0, 1.15)
    const x = 0.305 * (1 - 2 * transfer) + side * 0.22 * sweep
    const y = 0.375 + 0.16 * sweep
    const z = 0.46 - 0.55 * sweep
    rig.body.rotation.y = twist
    rig.head.rotation.y = angle * 0.27
    grip(rig.sides[x < 0 ? 0 : 1], x, y, z)
    // Compensate for the running pose so the lens keeps pointing along the beam.
    lampDirection.set(Math.sin(angle), -1.6 / 12, Math.cos(angle)).normalize()
    lampDirection.applyQuaternion(inverse.copy(rig.body.quaternion).invert())
    lamp.quaternion.setFromUnitVectors(lampAxis, lampDirection)
    lamp.position
      .set(x, y, z)
      .addScaledVector(wrist.set(0, 1, 0).applyQuaternion(lamp.quaternion), -0.11)
    if (source) lamp.children.at(-1).getWorldPosition(source)
  }
}

// The focused beam has a bounded near-field brightness. Range still fades
// smoothly at its far end, without inverse-square glare on a nearby wall.
export function aimTorch(beam, ground, x, z, floor, yaw, indoor, lit, flashing, flicker) {
  if (!lit) {
    beam.intensity = 0
    return
  }
  const origin = beam.position
  // The wrist can extend beyond the player's collision radius. Pull the light
  // back along the arm before its lens passes through a wall.
  const dx = origin.x - x,
    dz = origin.z - z
  for (let i = 1; i <= 5; i++) {
    const f = i / 5
    if (ground.collision(x + dx * f, z + dz * f, origin.y, -0.43, floor)) {
      origin.x = x + dx * (f - 0.2)
      origin.z = z + dz * (f - 0.2)
      break
    }
  }
  const sx = Math.sin(yaw), sz = Math.cos(yaw)
  beam.target.position.set(x + sx * 12, origin.y - 1.6, z + sz * 12)
  beam.angle = flashing ? 0.52 : 0.61
  beam.penumbra = flashing ? 0.55 : 0.39
  beam.decay = 0
  beam.distance = T.MathUtils.lerp(42, 23, indoor)
  // Raise illumination on open paths. Keep the original
  // near-wall intensity, fading in the boost as the path clears.
  let clear = 0
  if (!flashing) {
    for (let d = 1; d <= 10; d += 1.5) {
      if (ground.collision(x + sx * d, z + sz * d, origin.y, 0.25, floor)) break
      clear = d
    }
  }
  const near = T.MathUtils.lerp(2.86, 2.72, indoor)
  const open = T.MathUtils.lerp(8.4, 3.9, indoor)
  const strength = T.MathUtils.lerp(near, open, T.MathUtils.smoothstep(clear, 5.5, 10))
  beam.intensity = flashing ? 6 : strength * (flicker ? 0.25 : 1)
}

// One shared soft-edged decal. Depth testing keeps it behind walls and under shoes.
let inspectionDecal
export function inspectionGlow() {
  if (!inspectionDecal) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')
    const glow = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
    for (const [stop, color] of [
      [0, '#ff5335e0'], [0.2, '#ff3421cc'], [0.45, '#ff160d99'],
      [0.68, '#ff0c064c'], [0.86, '#ff080014'], [1, '#ff080000'],
    ]) glow.addColorStop(stop, color)
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 256, 256)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    inspectionDecal = new T.Mesh(new T.PlaneGeometry(3.6, 3.6),
      new T.MeshBasicMaterial({ map, blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }))
    inspectionDecal.rotation.x = -Math.PI / 2
    inspectionDecal.position.y = 0.045
    inspectionDecal.name = 'inspectionGlow'
    inspectionDecal.visible = false
  }
  return inspectionDecal.clone()
}
