import { T, combine } from './engine.js'
import { gun } from './arsenal.js'

// Local +Z is the sight line. The grip is the common anchor across all rigs.
// Combine the casing and magazine separately, sharing their geometry among
// the field pickup, both player rigs and the inspection bench.
const templates = new Map()
const steel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.19 })
const paint = new Map()
function build(kind) {
  const w = gun(kind),
    compact = kind === 'smg',
    pump = kind === 'pump',
    bolt = kind === 'sniper'
  const precision = bolt || kind === 'dmr'
  const accent = w.tint,
    gunmetal = 0x334151,
    graphite = 0x172433,
    rubber = 0x101923,
    edge = 0x8a9da6
  const shell = { smg: 0xe1ecea, rifle: 0xffc768, pump: 0x994939, dmr: 0xad8fce, sniper: 0xdbd8b6 }[kind]
  const rear = compact ? -0.206 : bolt ? -0.363 : -0.307
  const muzzle = { smg: 0.451, rifle: 0.647, pump: 0.721, dmr: 0.785, sniper: 0.927 }[kind]
  const root = new T.Group(),
    solid = new T.Group(),
    magazine = new T.Group(),
    action = new T.Group()
  let part = solid
  function piece(color, shape, x, y, z, rx = 0, ry = 0, rz = 0) {
    if (!paint.has(color)) paint.set(color, new T.MeshBasicMaterial({ color }))
    const m = new T.Mesh(shape, paint.get(color))
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, rz)
    part.add(m)
    return m
  }
  const box = (color, x, y, z, b, h, l, r = 0) => piece(color, new T.BoxGeometry(b, h, l), x, y, z, r)
  const tube = (color, x, y, z, r, l, end = r, rx = Math.PI / 2) =>
    piece(color, new T.CylinderGeometry(end, r, l, 16), x, y, z, rx)
  const disc = (color, x, y, z, r, h) =>
    piece(color, new T.CylinderGeometry(r, r, h, 12), x, y, z, 0, 0, Math.PI / 2)
  // Outlines in the local Z/Y plane. Shallow bevels catch the light when the
  // gun is turned. The opening in the stock is visible from both sides.
  function profile(color, depth, outline, cutout) {
    const path = (points) => points.map(([z, y]) => new T.Vector2(z, y))
    const shape = new T.Shape(path(outline))
    if (cutout) shape.holes.push(new T.Path(path(cutout)))
    const geo = new T.ExtrudeGeometry(shape, {
      depth: depth - 0.006,
      bevelThickness: 0.003,
      bevelSize: 0.002,
      bevelSegments: 1,
    })
    piece(color, geo, depth / 2 - 0.003, 0, 0, 0, -Math.PI / 2)
  }
  // Recessed stock, cheek pad, textured butt and grip.
  box(rubber, 0, -0.037, rear, 0.06, compact ? 0.114 : 0.164, 0.03, 0.087)
  for (let i = 0; i < 6; i++)
    box(gunmetal, 0, -0.085 + i * 0.02, rear - 0.015, 0.061, 0.008, 0.008, 0.08)
  if (compact) {
    for (const dy of [-0.076, 0.001]) tube(edge, 0, dy, -0.129, 0.011, 0.169)
    box(shell, 0, -0.04, -0.184, 0.049, 0.106, 0.04)
    box(graphite, 0, -0.043, -0.059, 0.055, 0.102, 0.034)
    for (const z of [-0.183, -0.059]) {
      disc(gunmetal, 0, -0.075, z, 0.011, 0.061)
      disc(accent, 0, -0.075, z, 0.005, 0.063)
    }
  } else {
    tube(gunmetal, 0, -0.012, -0.14, 0.024, 0.246)
    const inset = kind === 'dmr' ? -0.027 : -0.042
    // prettier-ignore
    profile(shell, 0.058, [
      [rear + 0.009, 0.02], [-0.079, 0.02], [-0.052, 0.004], [-0.052, -0.038],
      [-0.11, -0.044], [rear + 0.062, -0.111], [rear - 0.001, -0.111],
    ], pump || bolt ? null : [
      [rear + 0.044, inset], [rear + 0.117, inset], [rear + 0.117, -0.052],
      [rear + 0.058, -0.083], [rear + 0.044, -0.083],
    ])
    box(graphite, 0, 0.024, (rear - 0.09) * 0.5, 0.064, 0.031, -rear - 0.094)
    box(gunmetal, 0, -0.001, rear + 0.096, 0.06, 0.013, 0.12)
    for (let i = 0; i < 3; i++)
      box(accent, 0, -0.001, rear + 0.05 + i * 0.014, 0.062, 0.013, 0.007, -0.21)
    disc(graphite, 0, -0.028, -0.098, 0.011, 0.062)
    disc(edge, 0, -0.028, -0.098, 0.004, 0.064)
    if (bolt || kind === 'dmr') {
      box(shell, 0, 0.047, -0.217, 0.061, 0.027, 0.166)
      box(rubber, 0, 0.065, -0.217, 0.064, 0.013, 0.176)
      box(accent, 0, 0.045, -0.233, 0.064, 0.009, 0.107)
      for (const z of [-0.261, -0.177]) disc(graphite, 0, 0.048, z, 0.007, 0.068)
    }
    if (pump) {
      for (let i = 0; i < 5; i++)
        box(graphite, 0, -0.014, rear + 0.047 + i * 0.014, 0.063, 0.039, 0.005, 0.22)
    }
  }
  // prettier-ignore
  profile(graphite,0.048,[[0.01,-0.038],[0.067,-0.038],[0.056,-0.075],[0.047,-0.092],[0.021,-0.175],[-0.042,-0.175],[-0.038,-0.141],[-0.006,-0.061]])
  for (let i = 0; i < 6; i++)
    box(gunmetal, 0, -0.086 - i * 0.016, 0.017 - i * 0.005, 0.052, 0.006, 0.062, 0.31)
  box(rubber, 0, -0.172, -0.012, 0.054, 0.018, 0.068, 0.29)
  box(graphite, 0, -0.098, 0.084, 0.018, 0.012, 0.103)
  box(graphite, 0, -0.075, 0.131, 0.019, 0.053, 0.014, -0.19)
  box(edge, 0, -0.073, 0.075, 0.011, 0.035, 0.009, 0.33)
  // Receiver, selector, ejection port, screws, cooling slots and top rail.
  box(graphite, 0, 0, 0.089, 0.079, 0.093, 0.336)
  // prettier-ignore
  profile(shell,0.084,[[-0.066,0.016],[-0.051,0.027],[0.217,0.027],[0.247,0.011],[0.247,-0.034],[0.126,-0.034],[0.113,-0.025],[0.055,-0.025],[0.039,-0.035],[-0.066,-0.035]])
  box(gunmetal, 0, 0.035, 0.09, 0.073, 0.029, 0.331)
  box(rubber, 0, -0.041, 0.157, 0.071, 0.027, 0.177)
  box(accent, 0, -0.018, -0.039, 0.085, 0.03, 0.033, -0.28)
  for (const side of [-1, 1]) {
    box(rubber, 0.042 * side, 0.009, 0.134, 0.004, 0.031, 0.119)
    box(edge, 0.044 * side, 0.012, 0.121, 0.005, 0.013, 0.08)
    box(gunmetal, 0.045 * side, 0.009, 0.172, 0.008, 0.022, 0.016)
    box(graphite, 0.043 * side, -0.017, 0.167, 0.006, 0.009, 0.069)
    box(accent, 0.047 * side, -0.017, 0.144, 0.003, 0.005, 0.016)
    disc(gunmetal, side * 0.043, -0.009, 0.018, 0.013, 0.013)
    disc(edge, side * 0.051, -0.009, 0.018, 0.005, 0.004)
    for (const z of [-0.055, 0.033, 0.221]) disc(graphite, side * 0.043, -0.012, z, 0.007, 0.007)
    box(graphite, side * 0.044, -0.013, 0.034, 0.008, 0.012, 0.038, 0.41)
    for (let i = 0; i < 4; i++)
      box(graphite, side * 0.043, 0.009, -0.037 + 0.014 * i, 0.005, 0.021, 0.005, -0.1)
  }
  const handEnd = compact ? 0.363 : bolt ? 0.493 : pump ? 0.447 : 0.523
  const len = handEnd - 0.24
  if (pump) {
    tube(gunmetal, 0, -0.045, 0.44, 0.024, 0.462)
    part = action
    tube(shell, 0, -0.039, 0.371, 0.045, 0.204)
    for (let i = 0; i < 10; i++) tube(graphite, 0, -0.039, 0.302 + 0.016 * i, 0.046, 0.005)
    part = solid
    for (let i = 0; i < 4; i++) {
      tube(0xb64332, -0.049, -0.006, -0.032 + i * 0.034, 0.015, 0.082, 0.015, 0)
      tube(0xf8c566, -0.049, 0.033, -0.032 + i * 0.034, 0.015, 0.015, 0.015, 0)
    }
  } else {
    box(compact ? graphite : shell, 0, -0.006, 0.24 + len / 2, 0.074, 0.076, len)
    box(graphite, 0, -0.044, 0.24 + len / 2, 0.067, 0.012, len)
    for (let i = 0.263; i < handEnd - 0.014; i += 0.033) {
      box(rubber, 0, 0.009, i, 0.076, 0.015, 0.021)
      box(gunmetal, 0, -0.016, i, 0.076, 0.009, 0.022)
    }
    if (compact) {
      box(shell, 0, -0.081, 0.318, 0.043, 0.1, 0.053, -0.27)
      for (let i = 0; i < 4; i++)
        box(gunmetal, 0, -0.066 - i * 0.015, 0.314 + i * 0.004, 0.045, 0.006, 0.054, -0.27)
      box(graphite, 0, -0.124, 0.33, 0.049, 0.016, 0.063, -0.27)
    } else {
      box(gunmetal, 0, -0.031, 0.24 + len / 2, 0.078, 0.009, len - 0.022)
      for (const z of [0.253, handEnd - 0.013]) disc(edge, 0, -0.031, z, 0.005, 0.08)
    }
    if (bolt)
      for (const side of [-1, 1])
        piece(
          graphite,
          new T.BoxGeometry(0.013, 0.018, 0.21),
          side * 0.043,
          -0.062,
          0.548,
          0.13,
          -0.03 * side,
        )
  }
  const railEnd = pump ? 0.18 : handEnd
  for (let z = -0.064; z < railEnd; z += 0.019) box(graphite, 0, 0.052, z, 0.052, 0.011, 0.013)
  tube(graphite, 0, 0, (muzzle + 0.204) / 2, precision ? 0.016 : 0.021, muzzle - 0.204)
  tube(gunmetal, 0, 0, handEnd, 0.032, 0.038)
  tube(accent, 0, 0, handEnd + 0.018, 0.028, 0.012)
  const tip = compact ? 0.073 : bolt ? 0.133 : 0.09
  tube(graphite, 0, 0, muzzle - tip / 2, pump ? 0.024 : 0.032, tip)
  for (let i = 0; i < 3; i++) tube(gunmetal, 0, 0, muzzle - 0.015 - i * tip * 0.22, 0.033, 0.009)
  tube(rubber, 0, 0, muzzle + 0.002, 0.019, 0.004)
  tube(accent, 0, 0, muzzle - 0.008, 0.033, 0.008)
  if (!precision) {
    box(graphite, 0, 0.041, handEnd - 0.027, 0.023, 0.078, 0.025)
    box(accent, 0, 0.081, handEnd - 0.027, 0.007, 0.009, 0.008)
  }
  if (precision) {
    const h = bolt ? 0.132 : 0.119
    for (const z of [0.027, 0.168]) {
      box(graphite, 0, 0.084, z, 0.052, 0.067, 0.029)
      tube(edge, 0, h, z, 0.042, 0.022)
    }
    tube(graphite, 0, h, 0.098, 0.034, bolt ? 0.346 : 0.274)
    tube(graphite, 0, h, 0.217, 0.032, 0.088, 0.055)
    tube(gunmetal, 0, h, 0.267, 0.056, 0.047)
    tube(0x247f94, 0, h, 0.291, 0.044, 0.004)
    tube(graphite, 0, h, -0.065, 0.047, 0.089)
    tube(0x356377, 0, h, -0.111, 0.038, 0.004)
    for (let i = 0; i < 4; i++) tube(gunmetal, 0, h, -0.095 + 0.012 * i, 0.049, 0.006)
    tube(accent, 0, h, 0.248, 0.057, 0.008)
    tube(graphite, 0, h + 0.044, 0.105, 0.021, 0.049, 0.021, 0)
    disc(gunmetal, 0.039, h, 0.104, 0.021, 0.048)
    if (bolt) {
      part = action
      disc(gunmetal, -0.055, 0.011, 0.008, 0.009, 0.058)
      piece(graphite, new T.SphereGeometry(0.021, 12, 8), -0.087, 0.011, 0.008)
      part = solid
    }
  } else if (!pump) {
    box(graphite, 0, 0.067, 0.084, 0.067, 0.026, 0.112)
    for (const side of [-1, 1]) box(graphite, side * 0.03, 0.111, 0.092, 0.011, 0.074, 0.032, -0.13)
    box(gunmetal, 0, 0.147, 0.088, 0.069, 0.012, 0.032)
    box(0x32bdc3, 0, 0.111, 0.092, 0.05, 0.061, 0.004, -0.13)
    disc(graphite, 0, 0.078, 0.081, 0.011, 0.077)
    for (const side of [-1, 1]) {
      box(edge, side * 0.036, 0.135, 0.089, 0.003, 0.005, 0.018)
      box(gunmetal, side * 0.032, 0.093, 0.076, 0.013, 0.046, 0.019, 0.54)
      disc(gunmetal, side * 0.034, 0.078, 0.099, 0.014, 0.016)
      disc(accent, side * 0.043, 0.078, 0.099, 0.008, 0.004)
    }
    box(0xff4829, 0, 0.114, 0.086, 0.007, 0.007, 0.008)
  }
  combine(solid, steel)
  root.add(solid)
  part = magazine
  if (kind === 'rifle') {
    // prettier-ignore
    profile(graphite,0.059,[[0.152,-0.04],[0.222,-0.04],[0.227,-0.102],[0.253,-0.187],[0.18,-0.207],[0.156,-0.117]])
    for (const z of [0.166, 0.184, 0.202]) {
      box(gunmetal, 0, -0.087, z, 0.062, 0.044, 0.008, -0.065)
      box(gunmetal, 0, -0.144, z + 0.012, 0.062, 0.076, 0.008, -0.282)
    }
    box(accent, 0, -0.185, 0.213, 0.063, 0.01, 0.077, -0.264)
    box(rubber, 0, -0.199, 0.217, 0.066, 0.019, 0.083, -0.264)
  } else if (!pump) {
    const h = compact ? 0.201 : bolt ? 0.082 : 0.119
    const angle = compact ? 0.11 : 0
    box(graphite, 0, -0.045 - h * 0.5, 0.19, 0.058, h, 0.077, angle)
    for (const z of [0.171, 0.196, 0.213])
      box(gunmetal, 0, -0.048 - h * 0.5, z, 0.061, h - 0.03, 0.006, angle)
    const bottom = 0.19 - Math.sin(angle) * h * 0.5
    box(accent, 0, -0.034 - h, bottom, 0.062, 0.014, 0.082, angle)
    box(rubber, 0, -0.047 - h, bottom, 0.065, 0.019, 0.085, angle)
  } else {
    tube(gunmetal, 0, -0.044, 0.659, 0.026, 0.036)
    tube(accent, 0, -0.044, 0.681, 0.026, 0.009)
  }
  combine(magazine, steel)
  root.add(magazine)
  if (action.children.length) {
    combine(action, steel)
    root.add(action)
  }
  root.userData = { kind, muzzle, rear }
  return root
}

export function rifleModel(kind = 'sniper') {
  if (!templates.has(kind)) templates.set(kind, build(kind))
  return templates.get(kind).clone()
}

// Separate the sliding fore-end / bolt from the shared static receiver.
export function cycleModel(model, kick, reload) {
  const kind = model.userData.kind
  const dip = Math.sin(Math.PI * reload)
  const ammo = model.children[1]
  if (kind !== 'pump') ammo.position.y = -0.097 * dip
  const action = model.children[2]
  if (action) {
    const t = Math.min(1, kick / gun(kind).kick)
    const back = Math.max(0, Math.sin(Math.PI * (1 - t) * 1.55))
    action.position.z = -back * (kind === 'sniper' ? 0.09 : 0.076)
    if (kind === 'sniper') action.rotation.z = -0.57 * back
  }
  return dip
}

export function equipRifle(rig, kind, kick = 0, reload = 0) {
  if (gun(kind) && rig.rifle?.userData.kind !== kind) {
    if (rig.rifle) rig.body.remove(rig.rifle)
    rig.rifle = rifleModel(kind)
    rig.body.add(rig.rifle)
  }
  if (!rig.rifle) return
  rig.rifle.visible = !!gun(kind)
  const dip = cycleModel(rig.rifle, kick, reload)
  rig.rifle.position.set(0.109, 0.38 - dip * 0.055, 0.31 - kick * 0.018)
  rig.rifle.rotation.set(0.39 * dip - 0.044 * kick, -0.09, -0.35 * dip)
}
