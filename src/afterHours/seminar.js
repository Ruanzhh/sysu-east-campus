import * as T from 'three'
import { finish as m, randomStream } from './light.js'
import {
  amber,
  blue,
  ink,
  local,
  metal,
  oak,
  pi,
  porcelain,
  rail,
  sides,
  strip,
  table,
  chair,
} from './fittings.js'
import { carton, folders, pile } from './stacks.js'
import { bin, cable, coatStand, draft, laptop, pen, satchel, sweatshirt, tea } from './belongings.js'

const trim = 0x385452,
  birch = 0xbf9d68,
  dark = 0x2c393a,
  copper = 0xac7343
const desk = 0.788
const shade = new T.CylinderGeometry(0.079, 0.164, 0.14, 20, 1, true)
const clockCase = new T.CylinderGeometry(1, 1, 1, 32)
const blindSlats = (j, count) => (j === count - 1 ? 18 : j === 0 ? 7 : 4)

// A room has one activity in progress. That determines what is on its
// board, the papers on the desk and what was left by the door.
export function activity(id) {
  if (id === 311) return 'training'
  if ([305, 310, 313, 322, 326].includes(id)) return 'studio'
  if ([307, 309, 315, 319, 323, 327].includes(id)) return 'project'
  return id % 2 ? 'reading' : 'revision'
}
function front(b, id, half, edge, door) {
  const width = half - edge
  b.box(0x233434, 0.0, 2.527, 0.135, half * 2 - 0.062, 0.084, 0.142)
  b.box(rail, door + 0.713, 2.56, 0.221, 2.863, 0.092, 0.065, 0, m.steel)
  b.box(0x81857f, door + 0.697, 0.015, 0.035, 2.865, 0.03, 0.217, 0, m.steel)
  for (const s of sides) {
    b.box(metal, door + s * 0.704, 1.264, -0.023, 0.049, 2.528, 0.146)
    b.box(ink, door + s * 0.891, 2.97, 0.126, 0.015, 0.523, 0.023)
  }
  b.box(metal, edge + width * 0.5, 0.937, -0.091, width + 0.05, 0.039, 0.288, 0, m.steel)
  b.box(metal, edge + width * 0.5, 0.118, -0.027, width, 0.213, 0.057)
  b.box(0xb18a53, edge + width * 0.5, 0.249, -0.012, width, 0.022, 0.022)
  b.panel(door + 1.167, 1.297, 0.17, 0.179, 0.184, 0, 'keypad')
  const n = Math.ceil(width / 1.34)
  for (let j = 0; j < n; j++) {
    const x = edge + ((j + 0.5) * width) / n
    b.box(0x486458, x, 1.432, -0.088, 0.251, 0.058, 0.006)
    for (let k = -1; k < 2; k++) b.box(porcelain, x + k * 0.063, 1.434, -0.081, 0.034, 0.032, 0.003)
  }
  if (id % 4 === 0 || id === 311) {
    const x = edge + 0.567
    b.panel(x, 1.24, -0.081, 0.266, 0.373, 0, 'schedule', 0, false, -0.042)
    b.box(0xbda875, x - 0.01, 1.42, -0.071, 0.138, 0.041, 0.009, 0, 0, 0, 0.07)
    b.box(0xc7b788, x + 0.087, 1.066, -0.074, 0.093, 0.029, 0.005, 0, 0, 0, -0.29)
  }
  if (id === 311 || id === 323) {
    // Keep a clear view of the whiteboard through the left-hand panes.
    const dz = width / n
    for (let j = 0; j < n; j++) {
      const x = edge + dz * (j + 0.5)
      const count = blindSlats(j, n)
      b.box(rail, x, 2.477, -0.263, dz - 0.04, 0.089, 0.111, 0, m.steel)
      for (let k = 0; k < count; k++)
        b.box(0xb9b5a3, x, 2.409 - k * 0.044, -0.235, dz - 0.062, 0.015, 0.062, 0, 0, -0.69)
      for (const s of sides)
        b.cyl(0xc3b992, x + s * dz * 0.32, 2.444 - count * 0.022, -0.218, 0.005, count * 0.044)
      b.box(metal, x, 2.413 - count * 0.044, -0.239, dz - 0.045, 0.038, 0.049)
    }
    b.cyl(0xc8c6b6, half - 0.14, 1.921, -0.315, 0.006, 1.134)
    b.cyl(0xb09a68, half - 0.14, 1.347, -0.315, 0.022, 0.09)
  }
}
function corkboard(b, mode, id) {
  b.box(0x604a33, 0, 1.727, 0, 2.238, 1.218, 0.052, 0, m.oak)
  b.panel(0, 1.727, 0.031, 2.155, 1.132, 0, 'cork')
  const pin = (x, y, w, h, roll, spec) => {
    b.panel(x, y, 0.038, w, h, 0, spec, 0, false, roll)
    b.box(0xb04332, x - Math.sin(roll) * (h * 0.46), y + h * 0.455, 0.048, 0.025, 0.026, 0.019)
  }
  pin(-0.69, 1.789, 0.554, 0.417, 0.017, mode === 'studio' ? 'sketch|plan' : 'sketch|progress')
  pin(-0.199, 1.657, 0.319, 0.443, -0.13, mode === 'interview' ? 'sheet|0' : 'notebook')
  pin(0.453, 1.79, 0.82, 0.556, 0.031, mode === 'studio' ? 'sketch|progress' : 'sketch|plan')
  for (let j = 0; j < 3; j++)
    pin(0.139 + j * 0.233, 1.36 + 0.014 * j, 0.173, 0.155, Math.sin(j + id) * 0.07, 'pin|' + j)
  if (mode === 'interview') {
    b.panel(-0.579, 2.139, 0.039, 0.834, 0.166, 0, 'tab|秋季招聘|CAREER')
    pin(-0.768, 1.378, 0.206, 0.26, 0.106, 'sheet|2')
  }
}
function rear(b, half, id, mode) {
  const exam = id === 317
  const width = 2 * half - 0.141
  const high = id <= 310 || (id >= 317 && id <= 321)
  // Back the dry-erase board with a service wall. The two glazed side
  // wings retain a clerestory above this wall.
  const h = high ? 4.335 : 2.866
  b.box(0xacaca0, 0, h / 2, -7.88, width, h, 0.203, 0, m.plaster)
  b.hit(0, -7.88, width, 0.21, 0, true)
  b.box(trim, 0, 0.223, -7.756, width, 0.359, 0.048)
  b.box(metal, 0, h - 0.045, -7.765, width, 0.089, 0.08)
  b.box(0x6e5f4b, 0, 0.514, -7.697, width, 0.055, 0.143)
  for (const s of sides) {
    if (exam && s === 1) continue // Observation glass and the doorway to 318.
    b.box(0xc8c3ae, s * (half - 0.114), 0.382, -3.946, 0.064, 0.126, 7.51)
    b.box(rail, s * (half - 0.12), 0.31, -3.946, 0.057, 0.013, 7.51, 0, m.steel)
    b.box(trim, s * (half - 0.115), 2.613, -3.946, 0.078, 0.056, 7.58)
    b.box(metal, s * (half - 0.137), 2.436, -7.666, 0.106, 3.85, 0.119)
  }
  if (mode === 'training') return
  b.box(0x765339, 0, 1.543, -7.738, 3.812, 2.037, 0.078, 0, m.oak)
  b.box(0x2d403b, 0, 2.516, -7.678, 3.78, 0.095, 0.193)
  if (exam) {
    // The last part of the board is still lit behind the reader's head.
    b.box(0x99c9c5, 0.43, 2.466, -7.626, 1.678, 0.012, 0.036, 0, m.lit)
    b.light(0.422, -7.489, 1.792, 0x95cfcb, 0.407)
  }
  if (high) {
    b.box(0xa3a792, 0, 3.626, -7.396, 3.084, 0.466, 0.686, 0, m.steel)
    b.panel(0, 3.605, -7.045, 2.693, 0.266, 0, 'vent')
    b.box(metal, 0, 3.42, -7.021, 2.814, 0.048, 0.192, 0, m.steel, -0.248)
    b.box(0x77857a, 0, 3.493, -7.361, 3.193, 0.054, 0.786)
    b.box(dark, 0, 2.986, -7.681, 0.577, 0.577, 0.139, 0, m.steel)
    b.panel(0, 2.986, -7.607, 0.562, 0.562, 0, 'clock')
  }
  const x = half - 0.846
  for (const s of sides) {
    b.box(0x584031, s * x, 1.669, -7.732, half - 2.059, 2.296, 0.07, 0, m.oak)
    for (let i = 0; i < 9; i++)
      b.box(
        0xa47b52,
        s * (x + ((i - 4) * (half - 2.059)) / 9),
        1.669,
        -7.681,
        (half - 2.059) / 13,
        2.295,
        0.079,
        0,
        m.oak,
      )
  }
  if (exam || mode === 'studio' || mode === 'project') {
    const side = id % 2 === 0 ? 1 : -1
    corkboard(b.at(side * (half - 0.173), -4.439, (-side * pi) / 2), mode, id)
  }
  if (exam) {
    // Archive shelves, a closed lower cabinet and a narrow strip light.
    const shelf = b.at(3.76, -7.375)
    shelf.hit(0, 0, 1.154, 0.544, 0, true)
    shelf.box(0x4d3c30, 0, 1.114, -0.231, 1.157, 2.175, 0.071, 0, m.oak)
    for (const s of sides) {
      shelf.box(0x8c6949, s * 0.551, 1.131, 0, 0.055, 2.19, 0.494, 0, m.oak)
      shelf.box(0x896847, s * 0.258, 0.385, 0.013, 0.511, 0.657, 0.431, 0, m.oak)
      shelf.box(0xc6b077, s * 0.067, 0.55, 0.248, 0.029, 0.166, 0.034, 0, m.steel)
    }
    for (const y of [0.736, 1.216, 1.701, 2.193])
      shelf.box(birch, 0, y, 0, 1.151, 0.049, 0.507, 0, m.oak)
    folders(shelf, -0.42, 0.761, 0.201, 5)
    pile(shelf, 0.27, 0.761, 0.064, 5, 3)
    carton(shelf, -0.261, 1.241, 0.048, '历年资料', '03 / 17')
    folders(shelf, 0.129, 1.241, 0.151, 4, 1)
    pile(shelf, -0.302, 1.726, -0.015, 5, 1)
    pile(shelf, 0.019, 1.726, 0.026, 3, 4)
    shelf.box(0xf6d092, 0, 2.157, 0.189, 0.984, 0.018, 0.042, 0, m.lit)
    shelf.light(0, 0.318, 1.73, 0xffb464, 0.385)
    const left = b.at(-3.79, -7.292)
    left.hit(0, 0, 1.148, 0.633)
    left.box(0x816445, 0, 0.43, 0, 1.149, 0.79, 0.601, 0, m.oak)
    left.box(birch, 0, 0.846, 0, 1.186, 0.062, 0.629, 0, m.oak)
    for (const y of [0.187, 0.44, 0.696]) {
      left.box(0xac8559, 0, y, 0.317, 1.074, 0.227, 0.038, 0, m.oak)
      left.box(0x4d4334, 0, y + 0.023, 0.356, 0.241, 0.032, 0.036)
    }
    carton(left, 0.205, 0.877, -0.008, '面试资料', '317')
    folders(left, -0.438, 0.877, 0.146, 3, 1)
    left.panel(0, 1.838, -0.319, 0.784, 1.042, 0, 'poster|招聘季|校园职业发展')
    bin(b.at(-4.16, -6.384, -0.4))
    b.light(-2.261, -6.12, 2.49, blue, 0.138)
  }
}

function taskLight(b, x, z) {
  const l = b.at(x, z, -0.24)
  l.contact(0, desk, 0, 0.321, 0.269)
  l.cyl(0x293732, 0, 0.815, 0, 0.124, 0.051, m.steel)
  l.cyl(0x435744, 0, 0.841, 0, 0.107, 0.013)
  cable(
    l,
    [
      [0, 0.847, 0],
      [0.048, 1.245, 0.028],
      [-0.239, 1.413, 0.074],
    ],
    dark,
    0.019,
  )
  l.cyl(copper, 0.048, 1.245, 0.028, 0.034, 0.068)
  l.piece(shade, 0x31574a, -0.228, 1.352, 0.066, 1, 1, 1, 0, m.steel, 0, -0.216)
  l.piece(clockCase, 0xffd793, -0.243, 1.286, 0.066, 0.159, 0.011, 0.159, 0, m.lit, 0, -0.216)
  l.light(-0.331, 0.207, 1.411, 0xffb358, 1.072)
}
function interview(f, b, half) {
  const t = b.at(0, -4.282)
  // One rehearsal, three copies marked up by different people.
  laptop(t, -0.089, desk, -0.068, -0.146, true)
  const [sx, sz] = t.pos(-0.098, -0.021)
  f.standby(sx, 1.023, sz)
  for (const [i, [x, z, a]] of [
    [-0.617, 0.328, -0.227],
    [-0.451, 0.369, 0.138],
    [0.178, 0.429, -0.134],
  ].entries())
    draft(t, x, desk + i * 0.006, z, a, 'sheet|' + i)
  pen(t, 0.388, 0.795, 0.44, 0.39)
  pen(t, -0.627, 0.802, 0.412, -0.29, 0x243f63)
  t.box(0xd8be46, -0.327, 0.808, 0.21, 0.021, 0.023, 0.141, -0.84)
  // A phone propped against its folding case, with its own luminous screen.
  const phone = t.at(0.358, -0.079, -0.167)
  phone.box(dark, 0, 0.805, -0.028, 0.102, 0.028, 0.138)
  phone.box(ink, 0, 0.891, 0, 0.098, 0.187, 0.016, 0, 0, -0.362)
  phone.panel(0, 0.89, 0.009, 0.088, 0.164, 0, 'timer', -0.362, true)
  phone.box(metal, 0, 0.854, -0.041, 0.081, 0.106, 0.011, 0, m.steel, 0.39)
  t.contact(0.358, desk, -0.079, 0.123, 0.142)
  taskLight(t, 1.457, -0.199)
  tea(t, 0.753, desk, 0.21, true)
  tea(t, -1.286, desk, -0.234)
  t.panel(0.969, desk + 0.0016, 0.126, 0.17, 0.17, 0.28, 'ring', -pi / 2)
  t.panel(-1.164, desk + 0.0016, -0.086, 0.174, 0.174, -1.26, 'ring', -pi / 2)
  t.panel(-0.862, desk + 0.0016, 0.505, 0.068, 0.26, 1.38, 'scuff', -pi / 2)
  t.contact(-1.735, desk, 0.057, 0.218, 0.258)
  pile(t, -1.735, desk, 0.057, 4, 2)
  draft(t, -1.261, desk, 0.31, 0.095)
  draft(t, 1.528, desk, 0.335, -0.357)
  t.panel(1.327, 0.799, 0.342, 0.094, 0.096, 0.13, 'pin|1', -pi / 2)
  t.panel(0.621, 0.795, -0.019, 0.118, 0.127, -0.25, 'pin|0', -pi / 2)
  t.panel(0.698, 0.797, -0.091, 0.105, 0.111, 0.17, 'pin|2', -pi / 2)
  t.cyl(0x7d4236, 1.929, 0.871, -0.154, 0.065, 0.162)
  t.cyl(0x291910, 1.929, 0.952, -0.154, 0.059, 0.004)
  for (const s of sides)
    t.rod(s > 0 ? 0x233756 : copper, [1.929, 0.937, -0.154], [1.929 + 0.062 * s, 1.101, -0.154], 0.008)
  // The mains lead actually follows the table leg to the socket. Keep
  // the cable out of the walking path by routing it along the underside.
  const hub = t.at(-0.907, -0.176)
  hub.box(porcelain, 0, 0.816, 0, 0.331, 0.051, 0.09)
  for (let j = -2; j <= 2; j++)
    for (const s of sides) hub.box(dark, j * 0.061 + 0.012 * s, 0.843, 0, 0.008, 0.004, 0.023)
  hub.box(0xa83d26, 0.136, 0.843, 0.024, 0.021, 0.011, 0.014, 0, m.lit)
  hub.box(dark, 0.056, 0.875, 0, 0.056, 0.068, 0.054)
  cable(t, [
    [-0.851, 0.905, -0.176],
    [-0.827, 0.953, -0.124],
    [-0.734, 0.902, -0.07],
    [-0.68, 0.796, -0.05],
    [-0.578, 0.796, -0.035],
    [-0.462, 0.797, -0.08],
    [-0.313, 0.806, -0.065],
    [-0.285, 0.806, -0.057],
  ])
  cable(
    t,
    [
      [-1.074, 0.816, -0.176],
      [-1.166, 0.799, -0.283],
      [-1.588, 0.798, -0.31],
      [-2.066, 0.798, -0.33],
      [-2.231, 0.803, -0.32],
      [-2.259, 0.661, -0.32],
      [-2.259, 0.1, -0.34],
      [-2.419, 0.054, -0.26],
      [-2.923, 0.054, 0.29],
      [-3.079, 0.104, 0.633],
      [-3.142, 0.306, 0.812],
      [0.181 - half, 0.536, 0.863],
    ],
    0x25252a,
    0.012,
  )
  t.box(dark, 0.154 - half, 0.54, 0.862, 0.077, 0.073, 0.056)
  // Coat on the rack and a lighter knit on the pulled-out seat. Their
  // silhouettes separate from the reader as one moves past the glass.
  coatStand(b.at(1.962, -1.18, -0.521))
  sweatshirt(t.at(1.721, 1.626, 0.29), 0.187, 0x764033)
  satchel(t.at(0.947, 1.227, -0.372), 0x485a4f)
  t.panel(0.766, 0.046, 1.382, 0.214, 0.297, -0.726, 'sheet|1', -pi / 2)
  t.panel(0.453, 0.045, 1.357, 0.105, 0.101, 0.18, 'pin|0', -pi / 2)
  draft(t, -1.141, 0.041, 1.458, -0.261, 'sheet|0')
  // Sightline from the joint between panes to the existing figure.
  b.light(2.834, -0.97, 2.517, 0x8cbfea, 0.292)
  b.light(-2.884, -4.34, 2.625, 0xffcf9e, 0.198)
  f.item(...t.pos(-0.582, 0.656), '翻看模拟面试稿', 'drafts', 1.516)
}

function studio(t, span, id) {
  t.panel(0, 0.793, 0, 1.184, 0.791, 0, 'grid', -pi / 2)
  const model = t.at(-0.09, -0.027, 0.155)
  model.box(birch, 0, 0.808, 0, 0.762, 0.027, 0.461)
  for (const side of sides) {
    for (let j = 0; j < 4; j++) {
      const x = side * 0.224,
        z = 0.127 - j * 0.092
      model.box(0xe2d9bb, x, 0.873 + j * 0.012, z, 0.179, 0.108 + j * 0.026, 0.081)
      model.box(porcelain, x, 0.933 + j * 0.026, z, 0.19, 0.012, 0.086)
      model.box(0x9a9076, x, 0.881 + j * 0.019, z + 0.041, 0.147, 0.021, 0.004)
    }
    model.box(birch, side * 0.094, 0.86, -0.152, 0.075, 0.103, 0.062)
  }
  model.cyl(porcelain, 0, 0.862, 0, 0.104, 0.074)
  model.cyl(0x789891, 0, 0.902, 0, 0.082, 0.018)
  for (let j = 0; j < 12; j++)
    model.cyl(
      0xd2bb8e,
      0.093 * Math.sin((j * pi) / 6),
      0.913,
      0.093 * Math.cos((j * pi) / 6),
      0.006,
      0.031,
    )
  for (let j = 0; j < 6; j++) {
    const u = -0.312 + j * 0.127
    model.cyl(copper, u, 0.859, 0.185, 0.004, 0.069)
    model.cyl(0x747d46, u, 0.893, 0.185, 0.021, 0.038)
  }
  const right = span / 2 - 0.512
  t.panel(right, 0.796, 0.22, 0.592, 0.387, -0.224, 'sketch|plan', -pi / 2)
  for (let j = 0; j < 2; j++)
    t.rod(
      j ? 0xddd4b9 : porcelain,
      [right - 0.269, 0.827, -0.231 + j * 0.08],
      [right + 0.284, 0.827, -0.187 + j * 0.08],
      0.032,
    )
  pen(t, right, 0.799, 0.159, 1.338)
  const left = -span / 2 + 0.388
  pile(t, left, desk, -0.146, 3, id)
  draft(t, left, desk, 0.249, 0.273, 'sketch|progress')
  tea(t, -0.692, desk, -0.332)
}
function otherDesk(t, w, id, mode) {
  const dir = id % 3 ? -1 : 1
  const x = dir * (w / 2 - 0.368)
  if (mode === 'studio') return studio(t, w, id)
  if (mode === 'project') {
    laptop(t, x * 0.573, desk, -0.183, dir * 0.42, false)
    t.panel(-x * 0.702, 0.792, -0.214, 0.536, 0.347, 0.146, 'sketch|progress', -pi / 2)
    for (let j = 0; j < 4; j++)
      t.panel(
        j * 0.142 - 0.182,
        0.797,
        0.094 + (j % 2) * 0.058,
        j % 2 ? 0.109 : 0.093,
        0.108,
        j * 0.21,
        'pin|' + (j % 3),
        -pi / 2,
      )
  } else if (mode === 'revision') {
    pile(t, x, desk, -0.19, (id % 3) + 2, id)
    draft(t, -x, desk, -0.26, -0.231, 'sheet|0')
    t.box(0xdcad39, -x, 0.808, -0.133, 0.018, 0.021, 0.198, -1.29)
  } else {
    t.box(0x69382a, x, 0.812, -0.188, 0.452, 0.045, 0.294, -0.162)
    t.panel(x, 0.836, -0.188, 0.438, 0.283, -0.162, 'leaf', -pi / 2)
    if (id % 3) tea(t, -x, desk, -0.21, true)
  }
  draft(t, x, desk, 0.35, 0.12 * dir)
  pen(t, x + 0.04, 0.794, 0.38, -0.42 * dir)
  if (mode !== 'reading') tea(t, -x, desk, 0.347)
}
function training(b, half) {
  // Printed attendance lists, the instructor's desk and the peripherals
  // share the existing monitor / keyboard layout.
  corkboard(b.at(-half + 0.123, -4.491, pi / 2), 'project', 311)
  const side = b.at(-2.464, -7.08)
  side.hit(0, 0, 1.188, 0.625)
  side.box(trim, 0, 0.47, 0, 1.184, 0.892, 0.578)
  side.box(birch, 0, 0.939, 0, 1.209, 0.043, 0.631, 0, m.oak)
  side.box(0x979f9b, 0.104, 1.153, 0.01, 0.581, 0.384, 0.439)
  side.box(ink, 0.104, 1.247, 0.227, 0.485, 0.104, 0.088)
  side.box(porcelain, 0.104, 1.051, 0.282, 0.397, 0.025, 0.21)
  side.panel(0.11, 1.074, 0.311, 0.244, 0.124, 0.061, 'notebook', -pi / 2)
  side.box(dark, 0.104, 1.36, 0.035, 0.61, 0.078, 0.498)
  folders(side, -0.498, 0.962, 0.185, 3)
  for (const s of sides)
    for (const z of [-2.97, -5.02]) {
      const t = b.at(1.792 * s, z)
      for (const u of [-0.657, 0.657]) {
        t.box(0x364142, u + 0.325, 0.34, -0.126, 0.183, 0.513, 0.383)
        t.panel(u + 0.323, 0.426, 0.071, 0.156, 0.195, 0, 'vent')
        t.box(0x8adaca, u + 0.287, 0.539, 0.069, 0.026, 0.018, 0.011, 0, m.lit)
        cable(t, [
          [u, 0.978, -0.16],
          [u + 0.147, 0.813, -0.281],
          [u + 0.175, 0.803, -0.47],
          [u + 0.184, 0.625, -0.507],
          [u + 0.284, 0.496, -0.301],
        ])
        t.panel(u, 0.837, 0.235, 0.445, 0.15, 0, 'keys', -pi / 2)
        t.box(0x344444, u + 0.326, 0.79, 0.21, 0.169, 0.005, 0.207, 0, m.carpet)
        cable(t, [
          [u + 0.328, 0.812, 0.202],
          [u + 0.366, 0.8, 0.085],
          [u + 0.303, 0.8, 0.024],
          [u + 0.222, 0.8, 0.016],
          [u + 0.111, 0.803, -0.075],
        ])
      }
      if (s < 0 && z < -4) tea(t, 0.038, 0.789, 0.153)
      if (s > 0 && z > -4) draft(t, -0.055, 0.789, 0.119, 0.158)
    }
  bin(b.at(3.361, -6.636, 0.15))
  b.light(-2.07, -6.23, 2.89, blue, 0.337)
}
function sideboard(b, reading, id) {
  b.hit(0, 0, 1.457, 0.423)
  b.box(0x543f31, 0, 0.592, -0.197, 1.449, 1.079, 0.042, 0, m.oak)
  for (const x of [-0.681, 0.008, 0.681]) b.box(0x927051, x, 0.604, 0, 0.053, 1.107, 0.396, 0, m.oak)
  for (const y of [0.111, 0.61, 1.121]) b.box(birch, 0, y, 0, 1.469, 0.058, 0.431, 0, m.oak)
  carton(b, -0.316, 0.14, 0.011, reading ? '读书会' : '备考资料', '3 F')
  folders(b, 0.122, 0.14, 0.139, 5, 1)
  folders(b, -0.562, 0.639, 0.112, id % 2 ? 6 : 4)
  pile(b, 0.308, 0.639, 0.034, 3, id)
  b.panel(-0.341, 1.12, 0.218, 0.182, 0.057, 0, 'tab|资料架|3 F')
  if (reading) {
    b.cyl(0x735334, -0.32, 1.19, 0.04, 0.092, 0.079)
    b.cyl(rail, -0.32, 1.403, 0.04, 0.016, 0.411, m.steel)
    b.piece(shade, 0x777d51, -0.32, 1.616, 0.04, 1, 1, 1, 0, m.steel)
    b.cyl(0xffce80, -0.32, 1.549, 0.04, 0.142, 0.008, m.lit)
    b.light(-0.313, 0.359, 2.614, amber, 0.446)
  } else pile(b, -0.371, 1.15, 0, 3, id)
}
function revisionBoard(b) {
  b.box(0x544336, 0, 1.596, 0, 1.857, 1.02, 0.047, 0, m.oak)
  b.panel(0, 1.595, 0.027, 1.804, 0.977, 0, 'cork')
  b.panel(-0.489, 1.652, 0.033, 0.68, 0.521, 0, 'sketch|progress', 0, false, -0.033)
  for (let j = 0; j < 10; j++) {
    if (j === 3 || j === 7) continue
    b.panel(
      0.013 + (j % 5) * 0.182,
      1.771 - 0.207 * Math.floor(j / 5),
      0.039,
      0.151,
      0.154,
      0,
      'pin|' + (j % 3),
      0,
      false,
      ((j % 3) - 1) * 0.116,
    )
  }
  b.panel(0.18, 1.287, 0.034, 0.267, 0.109, 0, 'tab|第三轮|WEEK 03')
}
export function seminarDetails(f, b, id, half, edge, door, w, mode) {
  front(b, id, half, edge, door)
  rear(b, half, id, mode)
  if (id === 311) return training(b, half)
  const r = randomStream(7913 * id)
  const t = b.at(0, -4.282)
  otherDesk(t, w, id, mode)
  if (mode === 'reading' || mode === 'revision') {
    sideboard(b.at(0.393 - half, -6.635, pi / 2), mode === 'reading', id)
    if (mode === 'revision') revisionBoard(b.at(half - 0.18, -3.965, -pi / 2))
    else draft(t, -0.061, desk, 0.098, -0.41, 'notebook')
  }
  if (id % 3 === 0) satchel(b.at(half - 0.675, -1.145, -r()), id % 2 ? 0x5d4130 : trim)
  if (mode === 'studio' || id === 307) {
    bin(b.at(-half + 0.499, -7.093, 0.361))
    carton(b, half - 0.676, 0.041, -7.134, '课程资料', '3F')
    b.light(0, -4.082, 3.11, id % 2 ? amber : blue, 0.21)
  }
  if (id % 4 === 1)
    sweatshirt(
      t.at(w / 2 - w / (2 * Math.round(w / 1.26)) + 0.061, 1.623, 0.29),
      0.187,
      id % 3 ? 0x39454f : 0x7b4936,
    )
}

// 317 extends three metres into the old corridor. Its table, documents and
// appliances stay in the original room; the blind is free-standing so both
// ends lead back out. 318 shares a real observation pane and an open passage.
export function interviewSuite(f, slidingDoor) {
  const b = local(f, 4.65, -18.32),
    entry = b.at(0, 3)
  const wallX = (x, a, z) => f.wall((x + a) / 2, z, a - x, 0.2, 0x8b948c)
  const wallZ = (x, z, a) => f.wall(x, (z + a) / 2, 0.15, a - z, 0x8d958e)
  wallZ(0, -18.36, -15.32)
  for (const [door, id, w, x] of [
    [entry, 317, 1.56, 4.65],
    [local(f, 10.72, -18.32), 318, 1.48, 10.72],
  ]) {
    const start = id === 317 ? 0 : 9.3,
      end = id === 317 ? 9.3 : 13.256,
      z = id === 317 ? -15.32 : -18.32
    wallX(start, x - w / 2, z)
    wallX(x + w / 2, end, z)
    door.box(0xa2a498, 0, 3.42, 0, w, 1.84, 0.21, 0, m.plaster)
    door.box(metal, 0, 2.538, 0.061, w + 0.21, 0.084, 0.168, 0, m.steel)
    for (const s of sides)
      door.box(ink, s * (0.699 + w * 0.5) * 0.5, 1.249, 0, w * 0.5 - 0.691, 2.5, 0.218, 0, m.steel)
    door.panel(
      0,
      2.943,
      0.113,
      1.76,
      0.468,
      0,
      'plate|' + id + '|' + (id === 317 ? '大研讨室' : '小研讨室') + '|SEMINAR ROOM',
    )
    door.box(ink, 0.934, 1.41, 0.13, 0.218, 0.365, 0.058)
    door.box(id === 317 ? 0x78d4ab : 0xc94a38, 0.934, 1.48, 0.163, 0.162, 0.042, 0.012, 0, m.lit)
    door.box(rail, 0, 0.012, 0.025, 1.47, 0.024, 0.211, 0, m.steel)
    if (id === 317) {
      door.panel(-1.216, 1.495, 0.111, 0.306, 0.43, 0, 'schedule|317', 0, false, -0.048)
      door.box(0xbda875, -1.223, 1.687, 0.12, 0.153, 0.046, 0.011, 0, 0, 0, 0.05)
    }
    const leaf = slidingDoor(f, door, id, 0, 0)
    if (id === 318) leaf.insideOnly = true
    door.light(0, 0.24, 2.48, blue, id === 317 ? 0.42 : 0.16)
  }
  wallZ(9.3, -26.2, -24.91)
  wallZ(9.3, -21.89, -20.79)
  wallZ(9.3, -19.15, -15.32)
  const glass = local(f, 9.3, -23.4, pi / 2)
  glass.hit(0, 0, 3.02, 0.15, 0, true)
  glass.box(0x43534d, 0, 0.374, 0, 3.02, 0.748, 0.15, 0, m.plaster)
  glass.box(0x79857d, 0, 3.589, 0, 3.02, 1.5, 0.152, 0, m.plaster)
  glass.box(0x96aba7, 0, 1.798, 0, 3.018, 2.106, 0.022, 0, m.glass)
  for (const u of [-1.485, -1.124, 1.485])
    glass.box(0x22302e, u, 1.783, 0, 0.047, 2.116, 0.149, 0, m.steel)
  for (const y of [0.745, 2.825]) glass.box(0x263434, 0, y, 0, 3.14, 0.061, 0.179, 0, m.steel)
  glass.box(0x71664d, 0, 0.695, 0, 3.18, 0.045, 0.241, 0, m.oak)
  const passage = local(f, 9.3, -19.97, pi / 2)
  passage.box(0x687572, 0, 3.39, 0, 1.64, 1.899, 0.15, 0, m.plaster)
  for (const s of sides) {
    passage.box(ink, s * 0.821, 1.23, 0, 0.029, 2.46, 0.168)
    passage.panel(0, 2.664, s * 0.092, 0.51, 0.214, s > 0 ? 0 : pi, 'jade|' + (s > 0 ? '317' : '318'))
  }
  b.box(0x313835, 0, 0.019, -2.467, 9.14, 0.038, 10.696, 0, m.carpet)
  b.hit(0, 0, 4.5, 0.15, 0, true)
  b.box(0x2a3935, 0, 0.437, 0, 4.5, 0.874, 0.147, 0, m.oak)
  b.box(0x59786d, 0, 1.735, 0, 4.484, 1.71, 0.028, 0, m.glass)
  for (const u of [-2.228, 0, 2.228]) b.box(ink, u, 1.306, 0, 0.049, 2.613, 0.117, 0, m.steel)
  for (const y of [0.888, 2.584]) b.box(ink, 0, y, 0, 4.55, 0.064, 0.173, 0, m.steel)
  for (let j = 0; j < 31; j++) {
    const y = 2.529 - j * 0.053
    b.box(j % 3 === 0 ? 0x777d72 : 0x868b7e, 0, y, -0.079, 4.42, 0.016, 0.084, 0, m.steel, 0.614)
  }
  for (const x of [-1.989, -1.04, 1.04, 1.989]) b.box(metal, x, 1.732, -0.114, 0.007, 1.69, 0.007)
  b.box(metal, 2.128, 1.585, -0.146, 0.007, 1.953, 0.007)
  b.box(oak, 2.128, 0.68, -0.146, 0.038, 0.157, 0.035)
  b.box(ink, 0, 3.46, 0, 4.5, 1.71, 0.117, 0, m.oak)
  table(f, 4.65, -22.602, 4.43, 0, 'workshop')
  strip(f, 4.78, -24.87, 2.271, 0xcaf1fe, 0.674, 0, 3.184)
  b.light(0, -2.2, 4.36, 0xa3cfdb, 0.42, 0.96, (x, z) => (z < 2.23 ? 1 : 0.11))
  b.light(-0.18, 0.943, 3.08, 0x9ed9ec, 0.53, 0.66, (x, z) =>
    Math.abs(((z - 0.088 * x) * 7.5) % 1) > 0.27 ? 0.92 : 0.035,
  )
  b.box(rail, 0, 1.689, -7.718, 4.37, 1.592, 0.089, 0, m.steel)
  b.panel(0, 1.689, -7.666, 4.294, 1.53, 0, 'board|interview')
  b.box(metal, 0, 0.887, -7.632, 4.372, 0.066, 0.114, 0, m.steel)
  for (const s of sides) b.box(0xd7b44c, 1.764 + s * 0.104, 2.244, -7.654, 0.179, 0.167, 0.01)
  b.box(ink, -0.86, 0.952, -7.621, 0.184, 0.069, 0.078)
  f.closeUp(() => {
    rear(b, 4.65, 317, 'interview')
    interview(f, b, 4.65)
  })
  f.item(...b.pos(0, -2.91), '查看预约记录', 'booking')
  f.mark(4.65, -22.62, '317')
  // The near side of the glass stays dark, except for a small pool of light
  // on the checking desk. Keep the strip behind the chair free to stand in.
  wallX(9.3, 13.18, -26.2)
  const r = local(f, 10.98, -25.28)
  r.hit(0, 0, 1.63, 0.78)
  r.box(0x9c734b, 0, 0.743, 0, 1.63, 0.09, 0.78, 0, m.oak)
  r.box(0x49342a, 0, 0.654, 0, 1.569, 0.101, 0.725, 0, m.oak)
  for (const s of sides)
    for (const t of sides) r.box(ink, s * 0.734, 0.34, t * 0.318, 0.067, 0.683, 0.067, 0, m.steel)
  chair(f, 10.92, -24.4, pi, 0x524933, true)
  f.hit(10.92, -24.4, 0.52, 0.46)
  r.box(0x745640, -0.864, 0.373, 0.323, 0.383, 0.746, 0.975, 0, m.oak)
  r.box(oak, -0.86, 0.77, 0.324, 0.401, 0.049, 1.014, 0, m.oak)
  r.hit(-0.864, 0.323, 0.38, 0.97)
  // The narrow return under the observation window is visible from the door.
  folders(r.at(-0.864, 0.227, 0.02), -0.104, 0.795, 0, 3, 1)
  draft(r, -0.864, 0.795, 0.565, -0.064, 'sheet|2')
  pen(r, -0.831, 0.804, 0.647, 0.738, ink)
  r.light(-0.803, 0.482, 0.829, 0xffbc64, 1.03, 0.97)
  draft(r, -0.231, 0.789, 0.173, 0.12, 'sheet|1')
  pen(r, -0.296, 0.807, 0.176, -0.64)
  taskLight(r, -0.461, -0.086)
  f.halo(10.277, 1.254, -25.24, 0.81, 0xffc778, 0.412)
  r.light(-0.16, 0.044, 1.27, 0xffce87, 1.42)
  folders(r, 0.343, 0.789, -0.093, 4)
  const file = local(f, 12.83, -23.58, -pi / 2)
  file.box(0x4b544e, 0, 1.474, 0, 4.45, 2.95, 0.55, 0, m.steel)
  file.hit(0, 0, 4.45, 0.55, 0, true)
  for (let j = -2; j <= 2; j++)
    for (let k = 0; k < 4; k++) {
      file.box(0x5d645e, j * 0.88, 0.35 + 0.696 * k, 0.296, 0.851, 0.671, 0.049, 0, m.steel)
      file.box(metal, j * 0.88, 0.45 + 0.696 * k, 0.368, 0.216, 0.04, 0.074, 0, m.steel)
    }
  f.mark(11.1, -21, '318')
  f.events.push({ type: 'booking', x: 4.65, z: -21.42, readerX: 5.44, readerZ: -24.87 })
}

// The furniture below the glazing breaks up the long corridor without
// covering the reservation light or entering the sliding door's path.
function bench(b, w) {
  b.hit(0, 0, w, 0.461, 0, false, 0.67)
  for (const s of sides) {
    const x = s * (w / 2 - 0.143)
    b.box(trim, x, 0.224, 0, 0.067, 0.437, 0.451, 0, m.steel)
    b.box(ink, x, 0.02, 0, 0.109, 0.04, 0.493)
    b.box(trim, x, 0.617, -0.199, 0.056, 0.408, 0.054, 0, m.steel)
  }
  for (let j = 0; j < 5; j++)
    b.box(j % 2 ? 0x946247 : 0xad8057, 0, 0.454, j * 0.094 - 0.157, w, 0.062, 0.084, 0, m.oak)
  for (let j = 0; j < 2; j++) b.box(0x996243, 0, 0.651 + j * 0.124, -0.16, w, 0.107, 0.05, 0, m.oak)
  b.box(metal, 0, 0.33, 0.116, w - 0.112, 0.079, 0.047)
}
function kiosk(f, b) {
  b.hit(0, 0, 0.688, 0.451)
  b.box(0x293536, 0, 0.058, 0, 0.709, 0.115, 0.455, 0, m.steel)
  b.box(0x3b534f, 0, 0.876, -0.051, 0.639, 1.691, 0.298, 0, m.steel)
  b.box(0x223030, 0, 1.327, 0.114, 0.584, 0.604, 0.072)
  b.panel(0, 1.336, 0.157, 0.515, 0.515, 0, 'monitor|空间导览|三楼研讨室', 0, true)
  b.box(metal, 0, 0.988, 0.18, 0.627, 0.083, 0.215, 0, m.steel)
  b.box(ink, 0, 1.037, 0.159, 0.212, 0.023, 0.174)
  b.box(0x6af2be, 0, 1.051, 0.214, 0.144, 0.01, 0.023, 0, m.lit)
  b.panel(0, 0.731, 0.105, 0.414, 0.179, 0, 'tab|自助查询|3F / 01')
  b.panel(0, 0.243, 0.105, 0.42, 0.126, 0, 'vent')
  b.light(0, 0.364, 2.155, 0x75d4c1, 0.256)
  f.item(...b.pos(0, 0.31), '查看研讨室导览', 'map', 1.487)
}
function water(b) {
  b.hit(0, 0, 1.253, 0.561)
  b.box(metal, 0, 0.508, 0, 1.219, 1.014, 0.536, 0, m.steel)
  b.box(rail, 0, 1.061, 0, 1.254, 0.09, 0.564, 0, m.steel)
  b.box(0x819293, 0, 1.432, -0.152, 1.212, 0.747, 0.224, 0, m.steel)
  b.box(ink, 0, 1.304, -0.019, 1.076, 0.411, 0.028)
  b.box(0x415a5a, 0, 1.591, 0.094, 1.208, 0.277, 0.292, 0, m.steel)
  b.panel(0, 1.585, 0.245, 0.436, 0.163, 0, 'jade|饮 用 水')
  b.panel(0, 1.122, 0.141, 0.994, 0.204, 0, 'vent', -pi / 2)
  for (const s of sides) {
    b.box(0xa0a29b, s * 0.304, 0.557, 0.279, 0.582, 0.885, 0.023, 0, m.steel)
    b.box(dark, s * 0.094, 0.812, 0.297, 0.099, 0.032, 0.015)
    b.cyl(rail, s * 0.372, 1.411, 0.148, 0.027, 0.112, m.steel)
    b.box(s < 0 ? 0xf07142 : 0x64b5cd, s * 0.372, 1.603, 0.253, 0.099, 0.099, 0.027, 0, m.lit)
  }
  b.light(0, 0.524, 2.548, blue, 0.223)
}
export function seminarHall(f) {
  const b = local(f, 0, -18.32)
  kiosk(f, b.at(-0.486, 0.482, 0.108))
  const wait = b.at(5.475, 0.313)
  bench(wait, 1.661)
  draft(wait, -0.317, 0.487, 0.044, 0.161, 'notebook')
  draft(wait, -0.167, 0.491, 0.064, -0.178, 'sheet|1')
  pen(wait, -0.182, 0.498, 0.018, 0.759, 0x424864)
  wait.cyl(0x6f8794, 0.396, 0.645, 0.028, 0.044, 0.322, m.steel)
  wait.cyl(ink, 0.396, 0.822, 0.028, 0.045, 0.055)
  // A folded umbrella propped in the corner, wrist loop over the handle.
  const umbrella = b.at(6.441, 0.382)
  umbrella.rod(ink, [0, 0.017, 0.071], [0.02, 0.723, -0.119], 0.015)
  umbrella.box(0x3c4457, 0.01, 0.384, -0.022, 0.101, 0.559, 0.101, 0.17, m.carpet, -0.253)
  umbrella.box(0x1d2e34, 0.01, 0.436, -0.037, 0.114, 0.037, 0.115, 0.17, 0, -0.253)
  umbrella.rod(copper, [0.02, 0.711, -0.116], [0.02, 0.805, -0.145], 0.015)
  umbrella.rod(copper, [0.02, 0.805, -0.145], [0.076, 0.833, -0.151], 0.016)
  umbrella.rod(copper, [0.076, 0.833, -0.151], [0.104, 0.771, -0.149], 0.016)
  umbrella.hit(0, 0, 0.111, 0.19)
  b.light(5.268, 0.583, 2.457, 0xffd9a6, 0.154)
  for (const x of [-16.49, 0.189, 13.466]) {
    b.box(dark, x, 2.932, 0.479, 0.076, 0.376, 0.821)
    for (const s of sides)
      b.panel(
        x + s * 0.043,
        2.934,
        0.486,
        0.719,
        0.303,
        (s * pi) / 2,
        'jade|' + (x < 0 ? '307' : x < 1 ? '317' : '319'),
      )
  }
  const q = local(f, -24.89, -11.9, pi / 2)
  q.panel(0.342, 1.82, 0, 0.514, 0.809, pi / 2, 'poster|学术讲座|东校园图书馆')
  q.panel(0, 1.668, 0.359, 0.512, 0.822, 0, 'floor|3|西 区')
  kiosk(f, q.at(2.416, 0.049))
  water(q.at(-1.303, 0))
  bench(q.at(-5.707, 0), 1.912)
  satchel(q.at(-6.837, 0.042, 0.26), 0x66332e)
  q.light(-5.51, 0.4, 2.514, amber, 0.317)
  water(local(f, 24.913, 1.934, -pi / 2))
  bench(local(f, 24.93, -9.821, -pi / 2), 2.051)
}
