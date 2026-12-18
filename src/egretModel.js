// 白鹭 X1. The same rigid panels fold around a fixed two-seat gondola.
// +Z is forward. One mesh per joint, shared between the showroom and the road.
import { T, group, scene, clamp, lerp, combine, paintedTexture, pi, tau, sin, cos } from './engine.js'
import { panels, cabin, makeWheel, seatsFor, makeGT } from './gtModel.js'
import { joints, fold, smooth, liftOf } from './egret.js'
import { tunnelCeiling } from './tunnel.js'
import { HELI, chassis } from './flight.js'
import { makeHelicopter } from './heliModel.js'

const pearl = 0xf3f9ff,
  silver = 0xb3cad3,
  cobalt = 0x1654c8,
  navy = 0x16294c,
  graphite = 0x101b2d,
  steel = 0x3b5270,
  gold = 0xffa32a,
  ice = 0x4bffff,
  red = 0xff314f,
  jade = 0x0fc9c5
const { abs, min, max, atan2, hypot } = Math
const wingAxis = new T.Vector3(0, 0, 1)
const stage = (t, start, end) => smooth(clamp((t - start) / (end - start), 0, 1))

// A chamfered shell lofted over parallel sections. Armour, car wings and
// boots can taper or sweep independently without scaling their decorations.
function workshop(parent) {
  const skin = panels()
  const face = skin.face
  function bridge(a, b, c) {
    for (let i = 0; i < a.length; i++) {
      const k = (i + 1) % a.length
      face(c[i] ?? c[0], a[i], b[i], b[k], a[k])
    }
  }
  function loft(col, sections) {
    let previous
    for (const [z, x, y, w, h] of sections) {
      const ring = [
        [-0.36, 0.5],
        [0.36, 0.5],
        [0.5, 0.23],
        [0.5, -0.31],
        [0.32, -0.5],
        [-0.32, -0.5],
        [-0.5, -0.31],
        [-0.5, 0.23],
      ].map(([i, j]) => [x + i * w, y + j * h, z])
      if (previous) bridge(previous, ring, Array.isArray(col) ? col : [col])
      else face(col[0] ?? col, ...ring)
      previous = ring
    }
    face(col[0] ?? col, ...previous)
  }
  function slab(col, x, y, z, w, h, d) {
    const cut = min(d * 0.13, h * 0.19, w * 0.16)
    loft(col, [
      [z - d * 0.5, x, y, w - cut, h - cut],
      [z - d * 0.5 + cut, x, y, w, h],
      [z + d * 0.5 - cut, x, y, w, h],
      [z + d * 0.5, x, y, w - cut, h - cut],
    ])
  }
  function plate(col, edge, z, d, ...points) {
    const a = points.map((p) => [...p, z]),
      b = points.map((p) => [...p, z - d])
    face(col, ...a)
    face(edge, ...b)
    bridge(a, b, [edge])
  }
  function disc(col, side, x, y, z, r, d, axis = 2, n = 12) {
    const make = (h) =>
      Array.from({ length: n }, (_, i) => {
        const a = (tau * (i + 0.5)) / n,
          u = cos(a) * r,
          v = sin(a) * r
        return axis === 0 ? [x + h, y + v, z + u] : [x + u, y + v, z + h]
      })
    const a = make(d * 0.5),
      b = make(-d * 0.5)
    face(col, ...a)
    face(col, ...b)
    bridge(a, b, [side])
  }
  function finish(name, owner = parent) {
    const o = group(owner)
    o.name = name
    skin.finish(o)
    return o
  }
  return { face, loft, slab, disc, plate, finish }
}

function gondola(root) {
  const { loft, slab, plate, disc, finish, face } = workshop(root)
  loft(
    [graphite, navy, cobalt, navy, graphite, navy, cobalt, navy],
    [
      [-1.18, 0, 0.45, 1.22, 0.48],
      [-0.66, 0, 0.484, 1.65, 0.67],
      [0.63, 0, 0.44, 1.54, 0.58],
      [1.08, 0, 0.45, 1.3, 0.46],
    ],
  )
  // Low waist, a glazed wraparound windscreen and white overhead spine.
  const windows = panels()
  for (const j of [-1, 1]) {
    const P = (x, y, z) => [x * j, y, z]
    const rails = [
      [-0.86, 0.71, 0.74],
      [-0.49, 0.615, 1.29],
      [-0.28, 0.6, 1.35],
      [0.32, 0.59, 1.3],
      [1.04, 0.724, 0.686],
    ]
    for (let i = 1; i < rails.length; i++) {
      const [z, x, h] = rails[i - 1],
        [b, w, y] = rails[i]
      const roof = i === 2 || i === 3
      const tint = roof ? pearl : navy
      if (!roof) windows.face(0x74dee9, P(0, h + 0.028, z), P(x, h, z), P(w, y, b), P(0, y + 0.028, b))
      else face(tint, P(0, h + 0.028, z), P(x, h, z), P(w, y, b), P(0, y + 0.028, b))
      face(
        tint,
        P(x - 0.036, h + 0.018, z),
        P(x + 0.037, h + 0.012, z),
        P(w + 0.037, y + 0.012, b),
        P(w - 0.036, y + 0.018, b),
      )
      face(
        pearl,
        P(x + 0.037, h + 0.013, z),
        P(x + 0.041, h - 0.042, z),
        P(w + 0.041, y - 0.042, b),
        P(w + 0.037, y + 0.013, b),
      )
      windows.face(0x3295b1, P(x, h, z), P(0.78, 0.69, z), P(0.78, 0.67, b), P(w, y, b))
    }
    loft(
      [pearl, pearl, cobalt, navy],
      [
        [-1.23, j * 0.66, 0.634, 0.28, 0.25],
        [-0.4, j * 0.752, 0.678, 0.16, 0.28],
        [0.55, j * 0.734, 0.633, 0.16, 0.25],
        [1.12, j * 0.625, 0.58, 0.22, 0.18],
      ],
    )
    plate(
      pearl,
      silver,
      1.117,
      0.12,
      [0.018 * j, 0.372],
      [0.64 * j, 0.685],
      [0.765 * j, 0.614],
      [0.52 * j, 0.352],
      [0.05 * j, 0.27],
    )
    plate(cobalt, navy, 1.134, 0.016, [0.097 * j, 0.322], [0.53 * j, 0.511], [0.36 * j, 0.346])
    plate(ice, steel, 1.137, 0.021, [0.22 * j, 0.498], [0.638 * j, 0.684], [0.565 * j, 0.601])
    slab(gold, j * 0.56, 0.75, -0.82, 0.096, 0.097, 0.43)
  }
  slab(navy, 0, 0.827, -0.948, 1.41, 0.35, 0.16)
  for (let i = 0; i < 4; i++) slab(steel, 0, 0.725 + i * 0.075, -1.04, 1.15, 0.04, 0.05)
  disc(navy, graphite, 0, 0.478, 1.142, 0.186, 0.055)
  disc(jade, steel, 0, 0.478, 1.177, 0.134, 0.034)
  plate(ice, cobalt, 1.21, 0.018, [-0.073, 0.523], [0.073, 0.523], [0, 0.394])
  const body = finish('canopy')
  const glass = windows.finish(body, false)
  Object.assign(glass.material, {
    transparent: true,
    opacity: 0.31,
    depthWrite: false,
    forceSinglePass: true,
  })
  const trim = group(body)
  cabin(trim, body)
  combine(trim, new T.MeshPhongMaterial({ vertexColors: true, shininess: 36 }))
  trim.children[0].castShadow = true
  return body
}

function helmet(root) {
  const { loft, slab, disc, plate, finish } = workshop(root)
  slab(steel, 0, -0.31, 0, 0.33, 0.23, 0.31)
  loft(
    [pearl, silver, pearl, navy, graphite],
    [
      [-0.344, 0, 0.016, 0.38, 0.46],
      [-0.158, 0, 0.06, 0.65, 0.628],
      [0.144, 0, 0.032, 0.688, 0.61],
      [0.293, 0, 0.012, 0.56, 0.437],
    ],
  )
  plate(
    navy,
    graphite,
    0.334,
    0.094,
    [-0.32, 0.128],
    [0, 0.055],
    [0.32, 0.128],
    [0.25, -0.098],
    [0, -0.223],
    [-0.25, -0.098],
  )
  for (const s of [-1, 1]) {
    disc(cobalt, navy, s * 0.348, 0.04, -0.042, 0.174, 0.092, 0)
    disc(ice, gold, s * 0.401, 0.04, -0.042, 0.1, 0.023, 0)
    disc(steel, graphite, s * 0.42, 0.04, -0.042, 0.057, 0.013, 0)
    plate(
      pearl,
      silver,
      0.362,
      0.097,
      [s * 0.279, -0.052],
      [s * 0.282, -0.195],
      [s * 0.055, -0.306],
      [s * 0.065, -0.141],
    )
    plate(pearl, silver, 0.355, 0.18, [0, 0.11], [0.35 * s, 0.27], [0.293 * s, 0.091], [0, 0.015])
    plate(gold, cobalt, 0.379, 0.091, [0, 0.093], [s * 0.49, 0.427], [s * 0.264, 0.134], [0, 0.045])
    plate(
      pearl,
      steel,
      -0.09,
      0.108,
      [s * 0.25, 0.13],
      [s * 0.364, 0.22],
      [s * 0.445, 0.506],
      [s * 0.246, 0.31],
    )
    plate(cobalt, navy, -0.302, 0.022, [0, 0.218], [0.147 * s, 0.25], [0.054 * s, -0.144], [0, -0.21])
  }
  plate(gold, navy, 0.385, 0.091, [0, 0.19], [0.076, 0.06], [0, -0.265], [-0.076, 0.06])
  slab(ice, 0, 0.258, 0.277, 0.06, 0.128, 0.051)
  slab(ice, 0, 0.034, -0.352, 0.269, 0.064, 0.037)
  const head = finish('visor')
  const led = workshop(head)
  for (const s of [1, -1]) {
    led.plate(
      0x83ffff,
      ice,
      0.359,
      0.019,
      [s * 0.039, -0.01],
      [s * 0.268, 0.072],
      [s * 0.196, -0.038],
      [s * 0.049, -0.091],
    )
    led.plate(0xe3ffff, ice, 0.365, 0.011, [s * 0.061, -0.022], [s * 0.199, 0.016], [s * 0.078, -0.055])
  }
  led.slab(ice, 0, 0.032, -0.365, 0.261, 0.045, 0.025)
  led.finish('eyes').children[0].material = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  })
  return head
}

// The forward guards open into shoulder pauldrons. The tyre stays in the
// same bearing while its axle swings from road to fan to shoulder.
function shoulder(root) {
  const { loft, plate, slab, disc, finish, face } = workshop(root)
  loft(
    [pearl, pearl, cobalt, navy, steel],
    [
      [-0.76, -0.09, 0.202, 0.52, 0.39],
      [-0.413, -0.04, 0.316, 0.64, 0.224],
      [0.023, -0.066, 0.413, 0.732, 0.18],
      [0.475, -0.071, 0.278, 0.61, 0.238],
      [0.752, -0.117, 0.09, 0.5, 0.176],
    ],
  )
  loft(
    [navy, steel, cobalt, graphite],
    [
      [-0.74, -0.26, 0.007, 0.29, 0.42],
      [-0.045, -0.26, 0.044, 0.32, 0.61],
      [0.72, -0.235, -0.03, 0.287, 0.426],
    ],
  )
  loft(
    [cobalt, cobalt, navy],
    [
      [-0.71, 0, 0.39, 0.28, 0.12],
      [-0.038, 0.081, 0.49, 0.314, 0.07],
      [0.49, 0.076, 0.326, 0.24, 0.069],
      [0.755, 0.002, 0.158, 0.118, 0.065],
    ],
  )
  plate(navy, steel, 0.779, 0.094, [-0.304, 0.151], [0.163, 0.185], [0.031, -0.031], [-0.31, 0.032])
  plate(ice, cobalt, 0.793, 0.02, [-0.278, 0.113], [0.109, 0.15], [0.02, 0.056], [-0.278, 0.072])
  for (let k = 0; k < 3; k++)
    slab(gold, 0.109, 0.435 + k * 0.022, -0.519 + k * 0.119, 0.18, 0.049, 0.054)
  disc(steel, graphite, -0.36, 0.018, -0.234, 0.174, 0.148, 0)
  face(ice, [0.19, 0.491, 0.024], [0.235, 0.486, 0.024], [0.191, 0.32, 0.458], [0.143, 0.334, 0.458])
  return finish('pauldron')
}

function arms(root) {
  const { slab, disc, finish } = workshop(root)
  slab(steel, 0, -0.285, 0, 0.345, 0.604, 0.251)
  slab(cobalt, 0.014, -0.257, 0.097, 0.358, 0.371, 0.19)
  slab(gold, 0, -0.477, 0, 0.257, 0.088, 0.36)
  disc(silver, navy, 0, -0.55, 0, 0.188, 0.413, 0)
  disc(jade, steel, 0.216, -0.55, 0, 0.119, 0.024, 0)
  finish('upperArm')
  {
    const { slab, plate, finish } = workshop(root)
    slab(cobalt, 0, -0.287, 0, 0.376, 0.592, 0.387)
    slab(navy, 0.022, -0.558, 0, 0.378, 0.168, 0.356)
    slab(pearl, 0, -0.276, 0.145, 0.458, 0.517, 0.176)
    slab(silver, 0.19, -0.313, 0, 0.09, 0.357, 0.317)
    plate(
      navy,
      steel,
      0.241,
      0.041,
      [-0.12, -0.134],
      [0.14, -0.096],
      [0.13, -0.277],
      [0, -0.447],
      [-0.122, -0.306],
    )
    plate(ice, cobalt, 0.253, 0.016, [-0.036, -0.176], [0.055, -0.164], [0.01, -0.382])
    slab(gold, 0, -0.522, 0.052, 0.437, 0.061, 0.391)
    finish('gauntlet')
  }
  {
    const { slab, finish } = workshop(root)
    slab(steel, 0, -0.043, 0, 0.282, 0.275, 0.322)
    for (let k = 0; k < 4; k++) slab(graphite, 0.045, 0.054 - k * 0.076, 0.065, 0.239, 0.066, 0.283)
    slab(navy, -0.114, 0.002, 0.137, 0.127, 0.198, 0.181)
    finish('fist')
  }
}

function legs(root) {
  {
    const { slab, disc, finish } = workshop(root)
    slab(navy, 0, 0, 0, 0.372, 0.71, 0.326)
    slab(silver, 0, 0.042, 0.095, 0.441, 0.47, 0.285)
    slab(steel, 0, 0.045, -0.105, 0.368, 0.442, 0.157)
    slab(cobalt, 0, 0.194, 0, 0.51, 0.18, 0.531)
    slab(gold, 0, -0.16, 0.205, 0.26, 0.066, 0.066)
    disc(steel, graphite, 0, -0.315, 0, 0.207, 0.457, 0)
    finish('thigh')
  }
  {
    const { loft, slab, plate, disc, finish } = workshop(root)
    loft(
      [pearl, silver, cobalt, navy],
      [
        [-0.583, -0.086, 0.139, 0.535, 0.59],
        [-0.31, -0.071, 0.31, 0.618, 0.293],
        [0.031, -0.036, 0.401, 0.65, 0.119],
        [0.426, -0.073, 0.249, 0.585, 0.232],
        [0.59, -0.071, 0.146, 0.543, 0.303],
      ],
    )
    loft(
      [cobalt, navy, steel],
      [
        [-0.64, -0.18, 0.013, 0.347, 0.46],
        [-0.151, -0.24, 0.023, 0.308, 0.534],
        [0.583, -0.206, 0.034, 0.364, 0.46],
      ],
    )
    slab(navy, -0.083, 0.136, -0.564, 0.552, 0.258, 0.137)
    plate(red, graphite, -0.635, 0.029, [-0.364, 0.187], [0.184, 0.206], [0.068, 0.11], [-0.346, 0.114])
    slab(navy, 0, 0.468, -0.011, 0.205, 0.058, 0.409)
    for (let k = 0; k < 3; k++)
      slab(k === 0 ? gold : ice, 0, 0.504, -0.117 + k * 0.104, 0.145, 0.024, 0.048)
    disc(steel, graphite, -0.27, 0, 0.21, 0.139, 0.207, 0)
    finish('shin')
  }
  {
    const { loft, slab, plate, finish } = workshop(root)
    loft(
      [cobalt, pearl, cobalt, navy, graphite],
      [
        [-0.34, 0, 0.16, 0.41, 0.24],
        [-0.154, 0, 0.196, 0.563, 0.368],
        [0.306, 0, 0.139, 0.605, 0.248],
        [0.55, 0, 0.117, 0.56, 0.19],
      ],
    )
    slab(graphite, 0, 0.046, 0.109, 0.612, 0.092, 0.901)
    slab(silver, 0, 0.076, -0.297, 0.523, 0.108, 0.136)
    plate(ice, navy, 0.559, 0.029, [-0.24, 0.174], [0.22, 0.164], [0.249, 0.121], [-0.24, 0.119])
    slab(gold, 0, 0.272, 0.241, 0.473, 0.043, 0.109)
    finish('boot')
  }
}

function feathers(root) {
  const { slab, plate, finish } = workshop(root)
  slab(navy, 0, 0, 0, 0.212, 0.236, 0.265)
  plate(
    pearl,
    silver,
    0.089,
    0.171,
    [-0.169, -0.066],
    [0.251, 0.148],
    [1.226, 0.225],
    [0.829, -0.062],
    [0.134, -0.175],
  )
  plate(cobalt, navy, 0.096, 0.199, [0.152, 0.019], [1.198, 0.215], [1.291, 0.265], [0.697, 0.175])
  plate(jade, navy, 0.114, 0.239, [0.132, -0.062], [1.18, 0.186], [0.808, -0.015], [0.165, -0.119])
  plate(gold, cobalt, 0.112, 0.224, [0.027, 0.03], [0.257, 0.148], [0.374, 0.049], [0.108, -0.05])
  plate(pearl, silver, 0.037, 0.076, [0.195, -0.159], [1.035, -0.029], [0.643, -0.256], [0.154, -0.29])
  plate(cobalt, navy, 0.053, 0.099, [0.152, -0.273], [0.694, -0.245], [0.478, -0.39], [0.116, -0.331])
  slab(ice, 0.19, -0.045, -0.144, 0.247, 0.06, 0.056)
  finish('wing')
}

function tail(root) {
  const { loft, disc, slab, plate, finish } = workshop(root)
  loft(
    [pearl, silver, cobalt, navy, graphite],
    [
      [-2.103, 0, 0.499, 1.302, 0.551],
      [-1.785, 0, 0.56, 1.502, 0.694],
      [-1.328, 0, 0.62, 1.288, 0.671],
      [-0.946, 0, 0.671, 1.41, 0.685],
    ],
  )
  for (const s of [-1, 1]) {
    slab(graphite, 0.638 * s, 0.831, -1.8, 0.072, 0.399, 0.197)
    slab(gold, 0.638 * s, 0.974, -1.811, 0.098, 0.11, 0.197)
    disc(steel, navy, s * 0.451, 0.428, -2.122, 0.209, 0.13)
    disc(graphite, navy, s * 0.451, 0.428, -2.199, 0.159, 0.075)
    disc(ice, jade, s * 0.451, 0.428, -2.234, 0.119, 0.062)
    plate(
      red,
      navy,
      -2.121,
      0.026,
      [s * 0.08, 0.614],
      [s * 0.748, 0.787],
      [s * 0.614, 0.681],
      [s * 0.107, 0.566],
    )
  }
  slab(graphite, 0, 0.232, -1.594, 1.374, 0.194, 1.172)
  for (let i = 0; i < 5; i++) slab(navy, 0, 0.961 - 0.032 * i, -1.158 - i * 0.176, 0.74, 0.046, 0.099)
  slab(steel, 0, 0.998, -1.841, 1.324, 0.058, 0.181)
  slab(ice, 0, 0.992, -1.939, 1.169, 0.03, 0.024)
  const o = finish('backpack')
  const light = workshop(o)
  light.slab(red, 0, 0.692, -2.143, 0.76, 0.062, 0.045)
  light.finish('stop')
  const plume = group(o)
  plume.name = 'plume'
  const jet = workshop(plume)
  for (const s of [-1, 1]) {
    jet.loft(
      [0x0391ff, 0x33fafa, 0x0391ff],
      [
        [0, s * 0.451, 0, 0.201, 0.202],
        [-0.31, s * 0.451, 0, 0.24, 0.216],
        [-1.68, s * 0.451, 0, 0.018, 0.009],
      ],
    )
    jet.loft(
      [0xffffff, ice],
      [
        [0, s * 0.451, 0.04, 0.132, 0.173],
        [-1.18, s * 0.451, 0.046, 0.01, 0.03],
      ],
    )
  }
  const fire = jet.finish('flame').children[0]
  fire.material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  plume.position.set(0, 0.428, -2.254)
  return o
}

// The bonnet is also the breastplate. Its centre spine folds vertically
// over the lower edge of the windscreen, leaving both sight lines clear.
function bonnet(root) {
  const { loft, slab, plate, face, finish } = workshop(root)
  loft(
    [pearl, silver, cobalt, navy, graphite],
    [
      [-0.048, 0, -0.026, 1.33, 0.105],
      [0.355, 0, -0.104, 1.28, 0.231],
      [0.954, 0, -0.194, 1.21, 0.221],
      [1.274, 0, -0.273, 1.3, 0.144],
    ],
  )
  for (const j of [1, -1]) {
    const a = (x, y, z) => [j * x, y, z]
    const spine = [
      [-0.048, 0.034, 0.317],
      [0.355, 0.019, 0.288],
      [0.954, -0.076, 0.182],
      [1.274, -0.193, 0.105],
    ]
    for (let k = 1; k < spine.length; k++) {
      const [z, y, w] = spine[k - 1],
        [b, h, v] = spine[k]
      face(cobalt, a(0.026, y, z), a(w, y, z), a(v, h, b), a(0.026, h, b))
      face(gold, a(w + 0.015, y, z), a(w + 0.046, y, z), a(v + 0.046, h, b), a(v + 0.015, h, b))
    }
    plate(
      graphite,
      steel,
      1.304,
      0.111,
      [j * 0.088, -0.227],
      [j * 0.617, -0.236],
      [j * 0.724, -0.464],
      [j * 0.176, -0.478],
    )
    plate(
      ice,
      cobalt,
      1.318,
      0.025,
      [j * 0.108, -0.234],
      [j * 0.656, -0.25],
      [j * 0.583, -0.298],
      [j * 0.131, -0.258],
    )
    plate(gold, graphite, 1.322, 0.074, [j * 0.007, -0.188], [j * 0.071, -0.235], [j * 0.003, -0.347])
  }
  slab(navy, 0, -0.494, 1.26, 1.84, 0.073, 0.242)
  slab(cobalt, 0, -0.476, 1.383, 1.58, 0.032, 0.045)
  return finish('bonnet')
}

function liftFan() {
  const rotor = new T.Group()
  const neon = new T.MeshBasicMaterial({ color: 0x63fff9, side: T.DoubleSide })
  for (const x of [-0.158, 0.156]) {
    const ring = new T.Mesh(new T.RingGeometry(0.285, 0.325, 36), neon)
    ring.rotation.y = pi / 2
    ring.position.x = x
    rotor.add(ring)
  }
  const wind = new T.Mesh(
    new T.CylinderGeometry(0.237, 0.393, 0.54, 24, 1, true),
    new T.MeshBasicMaterial({
      color: 0x1ccfff,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.26,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  wind.rotation.z = -pi / 2
  wind.position.x = -0.41
  rotor.add(wind)
  const rays = workshop(rotor)
  for (let i = 0; i < 8; i++) {
    const at = (r, a) => [0.186, r * cos((i * pi) / 4 + a), r * sin((i * pi) / 4 + a)]
    rays.face(ice, at(0.099, 0), at(0.23, 0.35), at(0.25, 0.52), at(0.097, 0.21))
    rays.face(jade, at(0.133, -0.03), at(0.25, 0.21), at(0.23, 0.35))
  }
  rays.finish('vane').children[0].material = neon
  return rotor
}

function build() {
  const root = new T.Group()
  gondola(root)
  bonnet(root)
  helmet(root)
  tail(root)
  const rim = makeWheel()
  const inset = workshop(rim)
  inset.disc(jade, navy, 0.137, 0, 0, 0.089, 0.045, 0)
  inset.disc(gold, navy, 0.165, 0, 0, 0.048, 0.011, 0)
  inset.finish('hubcap')
  const side = group(root)
  shoulder(side)
  arms(side)
  legs(side)
  feathers(side)
  const fan = liftFan()
  for (const name of ['front', 'rear']) {
    const bearing = group(side)
    bearing.name = name
    const lift = fan.clone()
    lift.name = name + 'Fan'
    bearing.add(rim.clone(), lift)
  }
  const left = side.clone()
  root.add(left)
  side.name = 'left'
  left.scale.x = -1
  left.name = 'right'
  const shadow = paintedTexture(64, 64, (g) => {
    const tint = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    tint.addColorStop(0, '#020b1aff')
    tint.addColorStop(0.51, '#031224b4')
    tint.addColorStop(1, '#09121a00')
    g.fillStyle = tint
    g.fillRect(0, 0, 64, 64)
  })
  const foot = new T.Mesh(
    new T.PlaneGeometry(3.4, 5.6),
    new T.MeshBasicMaterial({
      map: shadow,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  )
  foot.name = 'shadow'
  foot.rotation.x = -pi / 2
  foot.position.y = 0.03
  root.add(foot)
  return root
}
function parts(root) {
  const names = {}
  root.traverse((o) => {
    if (o.name) names[o.name] = o
  })
  return names
}

let template
export function makeEgret(form = 1, livery) {
  template ??= build()
  const root = template.clone()
  scene.add(root)
  root.visible = false
  const { canopy: body, bonnet, visor, backpack, plume, stop, shadow, left, right } = parts(root)
  const sides = [parts(left), parts(right)]
  // In a race, carry the driver's colour on the same panels from bonnet
  // to shoulder and wing. Never tint the shared campus/garage template.
  const painted = []
  if (livery) {
    const tint = new T.Color(livery)
    const panel = new T.Color()
    for (const section of [bonnet, backpack, ...sides.flatMap((o) => [o.wing, o.pauldron])]) {
      const mesh = section.children[0]
      mesh.geometry = mesh.geometry.clone()
      painted.push(mesh.geometry)
      const colors = mesh.geometry.attributes.color
      for (let i = 0; i < colors.count; i++) {
        if (panel.fromBufferAttribute(colors, i).getHex() === cobalt)
          colors.setXYZ(i, tint.r, tint.g, tint.b)
      }
    }
  }
  const crew = seatsFor(body)
  const j = joints(form)
  const brakeLight = stop.children[0]
  brakeLight.material = brakeLight.material.clone()
  let rolling = 0,
    crouch = 0,
    stride = 0
  function pose(x, y, z, yaw, pitch, bank, speed, steer, slip, brake, power, t, dt, scripted) {
    if (scripted) Object.assign(j, scripted)
    else fold(j, form, dt)
    const up = smooth(j.rise),
      arm = stage(j.rise, 0.14, 0.86),
      head = stage(j.rise, 0.52, 0.96)
    const wing = smooth(j.wing),
      fan = stage(j.wing, 0.26, 0.95)
    // Sweep the racing feathers above the rotors. The campus hover form
    // stays compact so it still fits under the tunnel and in the garage.
    const spread = scripted ? wing : 0
    const pulse = smooth(j.dance),
      beat = t * 3.85,
      sway = sin(beat) * pulse
    const pace = abs(speed),
      pivot = abs(steer) * (1 - stage(pace, 0.1, 3)) * up
    const step = max(stage(1 - abs(pace - 3.5) / 4, 0.14, 0.85), pivot * 0.57) * up
    const glide = stage(pace, 4, 10) * up
    rolling = (rolling + (speed / 0.349 + fan * 28) * dt) % tau
    stride = (stride + ((clamp(speed, -6.5, 6.5) + pivot * 2.15) * dt * pi) / 1.05) % tau
    // Lower the hip and tuck the feathers before the hanging portal signs.
    // A driver, a passenger and an observer all derive this from the same road.
    crouch = y < -3.6 ? up * (1 - stage(tunnelCeiling(x, z), -0.5, 8.6)) : 0
    const heave =
      -0.57 * crouch +
      sin(t * 2.4) * 0.026 * (wing + up) +
      0.061 * sin(beat * 2) * pulse -
      0.043 * abs(sin(stride)) * step
    const lift = liftOf(j) + heave
    const side = steer + slip
    root.position.set(x, y + 0.014, z)
    root.rotation.set(pitch, yaw, bank, 'YXZ')
    body.position.set(0, lift, 0)
    body.rotation.set(
      0.032 * glide - (power ? 0.018 : 0),
      sway * 0.133,
      -0.037 * side * (1 + wing) - 0.064 * sway,
      'YXZ',
    )
    crew.steer(steer, slip, speed)
    shadow.scale.y = 1 - up * 0.47
    const tuck = stage(j.rise, 0.01, 0.38)
    bonnet.position.set(0, lift + 0.727, 1.015 - 0.122 * tuck)
    bonnet.rotation.x = tuck * 0.86
    bonnet.scale.set(1 - 0.36 * tuck, 1 - 0.815 * tuck, 1 - 0.74 * tuck)
    visor.position.set(0, lift + 0.82 + head * 0.79, -0.63 + head * 0.67)
    visor.scale.setScalar(0.025 + 0.975 * head)
    visor.rotation.set(
      0.05 + 0.115 * pulse * sin(beat * 2),
      steer * 0.31 + sway * 0.44,
      0.067 * sway,
      'YXZ',
    )
    backpack.position.set(0, lift + 0.56 * up, 0.783 * up)
    backpack.rotation.x = -0.452 * up
    brakeLight.material.color.setScalar(brake ? 3.4 : 0.94)
    plume.visible = power > 0 || glide + wing > 0.08
    plume.scale.z = (power + 0.17 * wing + 0.21 * glide) * (1 + 0.077 * sin(t * 39))
    for (const [i, o] of sides.entries()) {
      const s = i ? -1 : 1
      const place = (part, x0, y0, z0, x, y, z, amount = up) => {
        part.position.set(lerp(x0, x, amount), lerp(y0, y, amount), lerp(z0, z, amount))
      }
      const u = (((stride / tau + 0.5 * i) % 1) + 1) % 1
      const swing = u > 0.5 ? sin((u - 0.5) * tau) : 0
      const slide = step * (u < 0.5 ? 0.525 - u * 2.1 : -0.525 + 1.05 * smooth(u * 2 - 1))
      const skip = max(0, s * sway)
      const ankle = 0.242 + step * 0.31 * swing + 0.155 * skip + glide * 0.064
      const heel = slide * (1 - pivot) + 0.134 * skip - 0.324 * glide + (brake ? 0.17 : 0)
      const hip = 1.74 + heave - 0.086 * glide - 0.069 * pulse
      // Two-link leg IK. The boot stays planted during the weighted half of
      // the step, and the knee takes the slack on the return half.
      const len = hypot(hip - ankle, heel)
      const flex = Math.sqrt(max(0, 0.801 ** 2 - (len * len) / 4))
      const kneeY = (hip + ankle) * 0.5 + (flex * heel) / len
      const kneeZ = heel * 0.5 + (flex * (hip - ankle)) / len
      const hipX = 0.493 + 0.044 * s * sway
      place(o.thigh, 0.465, 0.317 + wing * 0.54, -0.323, hipX, (hip + kneeY) * 0.5, kneeZ * 0.5)
      o.thigh.rotation.x = lerp(pi / 2, -atan2(kneeZ, hip - kneeY), up)
      place(
        o.shin,
        0.901 + 0.208 * fan,
        0.356 + wing * 0.605,
        -1.389,
        hipX + 0.081,
        (kneeY + ankle) * 0.5,
        (kneeZ + heel) * 0.5,
      )
      // Lift the rear fender clear of the road as it rolls around the ankle.
      o.shin.position.y += 0.13 * stage(j.rise, 0.02, 0.41) + 0.17 * crouch
      o.shin.rotation.x = up * (pi / 2 - atan2(heel - kneeZ, kneeY - ankle))
      place(
        o.boot,
        0.344,
        0.081 + wing * 0.485,
        1.658,
        hipX,
        ankle - 0.242,
        heel,
        stage(j.rise, 0, 0.78),
      )
      o.boot.rotation.x = step * swing * 0.266 - 0.07 * glide
      o.boot.rotation.y = 0.131 * up
      place(
        o.rear,
        1.016 + 0.339 * fan,
        0.35 + wing * 0.394,
        -1.388,
        hipX + 0.367,
        o.shin.position.y,
        o.shin.position.z,
      )
      o.rear.rotation.z = (fan * pi) / 2
      // Elbow hinges stow under the side sills. Open the upper links first,
      // then rotate the gauntlet and extend the hand out of its recess.
      const wave = s * sin(beat) * pulse
      const angle = slide * 0.88 + 0.23 * glide - wave * 0.505
      place(o.upperArm, 0.756, 0.418 + wing * 0.454, 0.089, 1.039, 2.636 + heave, -0.076, arm)
      o.upperArm.rotation.set(lerp(pi / 2, angle, arm), 0, 0.187 * arm + 0.53 * pulse + 0.641 * skip)
      // Keep the forearm in mirror-local coordinates.
      const a = o.upperArm.rotation.x,
        b = o.upperArm.rotation.z
      const ex = o.upperArm.position.x + 0.55 * sin(b)
      const ey = o.upperArm.position.y - 0.55 * cos(b) * cos(a)
      const ez = o.upperArm.position.z - 0.55 * cos(b) * sin(a)
      o.gauntlet.position.set(ex, ey, ez)
      o.gauntlet.rotation.set(
        lerp(-pi / 2, angle - 0.37 - step * 0.71 + glide * 0.46 - pulse * (1.66 + wave * 0.55), arm),
        0,
        0.123 * arm + pulse * 0.46,
      )
      o.fist.position
        .set(0, -0.423 - 0.331 * head, 0)
        .applyQuaternion(o.gauntlet.quaternion)
        .add(o.gauntlet.position)
      o.fist.rotation.copy(o.gauntlet.rotation)
      o.fist.scale.setScalar(0.16 + 0.84 * head)
      const mount = stage(j.rise, 0.025, 0.82)
      const flare = sin(j.rise * pi) * 0.281
      place(
        o.pauldron,
        0.88 + 0.199 * fan,
        0.366 + wing * 0.583,
        1.414,
        1.092,
        2.73 + heave + 0.118 * skip,
        -0.031,
        mount,
      )
      o.pauldron.position.x += flare
      o.pauldron.rotation.set(mount * 0.896, 0, -mount * 0.17 - wave * 0.098)
      place(
        o.front,
        1.013 + 0.342 * fan,
        0.35 + wing * 0.407,
        1.393,
        1.447,
        2.71 + heave + 0.118 * skip,
        -0.135,
        mount,
      )
      o.front.position.x += flare
      o.front.rotation.set(0, s * (0.35 * steer - slip) * (1 - mount) * (1 - fan), (fan * pi) / 2)
      o.front.children[0].rotation.x = o.rear.children[0].rotation.x = rolling
      for (const rotor of [o.frontFan, o.rearFan]) {
        rotor.visible = fan > 0.42
        rotor.scale.set(stage(fan, 0.55, 1), 1, 1)
        rotor.rotation.x = rolling
      }
      const extent = up + wing
      place(o.wing, 0.554, 0.992 + wing * 0.41, -1.826 + wing * 0.714, 0.58, 2.692 + heave, -0.913)
      o.wing.rotation.set(
        -0.142 - wing * 1.218 - spread * 0.61,
        -0.067 + wing * 0.34,
        0.051 + 0.842 * arm + 0.128 * wave + 0.073 * sin(t * 3) * wing - 0.38 * crouch,
        'YXZ',
      )
      if (spread) o.wing.rotateOnWorldAxis(wingAxis, spread * 0.53)
      o.wing.scale.set(0.517 + extent * 0.652 + spread * 0.94, 0.498 + extent * 0.693 + spread * 0.78, 1)
    }
  }
  return {
    root,
    body,
    crew: crew.seat,
    pose,
    joints: j,
    get form() {
      return form
    },
    set form(n) {
      form = n
    },
    get lift() {
      return liftOf(j) - 0.57 * crouch
    },
    remove() {
      root.removeFromParent()
      crew.remove()
      for (const geometry of painted) geometry.dispose()
      brakeLight.material.dispose()
    },
  }
}

// Reuse a rig while changing pose. Only switching the actual chassis replaces
// the two skeletons. Cached geometry and shared materials live for the page.
export function vehicleFor(old, form, deploy = false) {
  if (chassis(old?.form) !== chassis(form)) {
    old?.remove()
    old = null
  }
  if (form === HELI) return old ?? makeHelicopter()
  const model = old ?? (form ? makeEgret(deploy ? 1 : form) : makeGT())
  if (form) model.form = form
  return model
}
