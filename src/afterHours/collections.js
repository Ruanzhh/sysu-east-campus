import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { finish as m } from './light.js'
import { amber, blue, book, chair, ink, local, pi, plant, shelf, sides, strip } from './fittings.js'
import { archiveRack } from './stacks.js'
import { cable, pen } from './belongings.js'

const brass = 0xad8647
const enamel = new RoundedBoxGeometry(1, 1, 1, 3, 0.24)
const pearl = new T.SphereGeometry(1, 10, 8)

function lamp(f, b, x, z) {
  const stand = b.at(0.856, -0.249, -0.086)
  stand.contact(0, 0.874, 0, 0.41, 0.356)
  for (const [y, w, h, d] of [
    [0.902, 0.395, 0.042, 0.333],
    [0.931, 0.367, 0.019, 0.306],
    [0.954, 0.294, 0.027, 0.256],
  ]) {
    stand.piece(enamel, brass, 0, y, 0, w, h, d, 0, m.steel)
  }
  for (const [y, r, h] of [
    [1.186, 0.026, 0.475],
    [0.974, 0.086, 0.035],
    [1.015, 0.056, 0.053],
    [1.048, 0.04, 0.026],
    [1.32, 0.041, 0.051],
    [1.344, 0.038, 0.033],
  ]) {
    stand.cyl(brass, 0, y, 0, r, h, m.steel)
  }
  for (const s of sides) {
    cable(
      stand,
      [
        [0, 1.32, 0],
        [s * 0.192, 1.345, 0],
        [s * 0.263, 1.401, 0],
        [s * 0.263, 1.511, 0],
      ],
      brass,
      0.013,
    )
    stand.piece(pearl, brass, s * 0.264, 1.518, 0, 0.031, 0.031, 0.031, 0, m.steel)
  }
  stand.piece(enamel, 0x205439, 0, 1.532, 0, 0.564, 0.214, 0.336, 0, m.steel)
  stand.piece(enamel, 0x405730, 0, 1.458, 0, 0.579, 0.074, 0.351, 0, m.steel)
  stand.piece(enamel, 0xffcf7e, 0, 1.421, 0, 0.534, 0.027, 0.319, 0, m.lit)
  stand.piece(pearl, 0xffdf8e, 0, 1.406, 0, 0.183, 0.043, 0.068, 0, m.lit)
  for (let j = 0; j < 23; j++)
    stand.piece(pearl, brass, 0.173, 1.401 - j * 0.011, 0.081, 0.005, 0.006, 0.005, 0, m.steel)
  stand.piece(pearl, brass, 0.173, 1.135, 0.081, 0.012, 0.028, 0.012, 0, m.steel)
  cable(
    stand,
    [
      [0.121, 0.894, -0.139],
      [0.193, 0.88, -0.311],
      [0.151, 0.876, -0.426],
      [0.151, 0.684, -0.463],
    ],
    ink,
    0.007,
  )
  f.halo(x - 0.864, 1.414, z + 0.115, 1.428, 0xffb55c, 0.486)
  f.light(x - 0.837, z + 0.041, 2.388, 0xffb35c, 1.05, 0.938)
  f.light(x + 0.285, z, 2.06, 0xffca85, 0.347)
}

function journal(b) {
  const pad = b.at(0.018, 0.127, -0.018)
  pad.contact(0, 0.874, 0, 1.535, 0.943)
  pad.box(0x39412d, 0, 0.887, 0, 1.483, 0.023, 0.952, 0, m.cloth)
  for (const s of sides) {
    pad.box(brass, 0.718 * s, 0.899, 0, 0.004, 0.001, 0.915)
    pad.box(brass, 0, 0.899, 0.455 * s, 1.443, 0.001, 0.004)
  }
  const photo = pad.at(-0.314, 0.341, -0.188)
  photo.box(0xf6e1bb, 0, 0.904, 0, 0.213, 0.009, 0.196, 0, m.paper)
  photo.panel(0, 0.91, -0.006, 0.192, 0.154, 0, 'photo|1', -pi / 2)
  for (const s of sides) {
    const stub = pad.at(0.149 + s * 0.061, 0.313 + s * 0.039, 0.131 * s)
    stub.panel(0, 0.907 + s * 0.003, 0, 0.257, 0.137, 0, 'ticket|' + (s === 1 ? '12' : '11'), -pi / 2)
  }
  const pages = pad.at(-0.047, -0.043, 0.016)
  pages.contact(0, 0.911, 0, 0.991, 0.666)
  pages.box(0x563628, 0, 0.921, 0, 1.003, 0.017, 0.677, 0, m.cloth)
  for (const s of sides) {
    pages.box(0xc3aa80, s * 0.244, 0.941, 0, 0.485, 0.028, 0.652, 0, m.pages)
    for (let j = 0; j < 4; j++)
      pages.box(j === 2 ? 0x907c5c : 0xd1bc9a, s * 0.244, 0.932 + j * 0.0064, 0.326, 0.481, 0.002, 0.003)
    pages.panel(s * 0.244, 0.956, 0, 0.488, 0.652, 0, s < 0 ? 'journal|左' : 'journal|右', -pi / 2)
  }
  pen(pad, 0.548, 0.901, 0.266, -0.715, 0x1b1713)
  const titles = ['应用统计学', '社会心理学', '传播学概论', '现代汉语']
  for (let i = 0; i < 4; i++) {
    const y = 0.879 + i * 0.054
    const book = pad.at(-1.084 - 0.024 * Math.sin(i * 4), -0.153, (i - 1.56) * 0.136)
    book.contact(0, y - 0.003, 0, 0.444, 0.334)
    book.box(i % 2 ? 0x623c2b : 0x383b33, 0, y + 0.023, 0, 0.409, 0.049, 0.278, 0, m.cloth)
    book.box(0xb8a781, 0, y + 0.025, -0.012, 0.405, 0.037, 0.269, 0, m.pages)
    book.panel(0, y + 0.024, 0.14, 0.412, 0.052, 0, 'binding|' + titles[i])
    book.panel(0, y + 0.049, 0, 0.276, 0.406, pi / 2, 'cover|' + titles[i], -pi / 2)
  }
}

function archiveCase(f, x, z, w, a) {
  const b = local(f, x, z, a)
  b.hit(0, 0, w, 1.071)
  b.box(0x473127, 0, 0.382, 0, w, 0.766, 1.051, 0, m.oak)
  b.box(0x364d40, 0, 0.807, 0, w, 0.084, 1.069, 0, m.cloth)
  b.box(0x7aa5a2, 0, 1.083, 0, w - 0.032, 0.479, 1.045, 0, m.glass)
  for (const s of sides) b.box(brass, 0, 1.311, 0.515 * s, w, 0.019, 0.022, 0, m.steel)
  for (let j = 0; j <= 4; j++) {
    const u = w * (j / 4 - 0.5)
    for (const s of sides) b.box(0x5a4731, u, 1.077, s * 0.515, 0.029, 0.478, 0.021, 0, m.steel)
    if (j === 4) continue
    const [bx, bz] = b.pos(u + 0.465, 0)
    book(f, bx, 0.853, bz, a + 0.108, '学术文集', true)
    b.panel(u + 1.11, 0.855, 0.016, 0.315, 0.219, 0.038, 'sheet|1', -pi / 2)
  }
  b.light(0, 0.2, 3.37, 0xfbc481, 0.343)
}

export function collections(f) {
  // Archive shelving, paired display counters and a cross passage to the
  // old desk. Leave the windows visible from both ends of the reading room.
  for (const s of sides) archiveCase(f, 11.64 * s, -12.99, 6.82, pi / 2)
  for (const [x, z, len, a] of [
    [-23.965, -24.58, 17.19, 0],
    [-32.57, -19.245, 9.75, pi / 2],
    [-32.57, -7.885, 7.63, pi / 2],
    [-16.64, -19.655, 8.91, pi / 2],
    [-16.64, -7.94, 6.84, pi / 2],
    [-25.14, -20.71, 10.4, 0],
    [-25.14, -17.53, 10.4, 0],
    [-22.82, -5.61, 4.92, 0],
    [-18.16, 4.545, 10.27, pi / 2],
    [-18.335, 9.68, 2.97, 0],
  ]) {
    const n = Math.ceil(len / 3.182)
    for (let j = 0; j < n; j++) {
      const u = ((j - (n - 1) / 2) * len) / n
      shelf(f, x + Math.cos(a) * u, z - Math.sin(a) * u, a, '', '', len / n - 0.018)
    }
  }
  for (const z of [-10.34, -8.88]) archiveCase(f, -25.75, z, 7.44, 0)
  strip(f, -24.94, -18.79, 3.22, blue, 0.273)
  strip(f, -28.46, -6.12, 2.81, amber, 0.264)
  f.wall(-31.1, -0.59, 4.54, 0.186, 0x8b8b78)
  f.wall(-22.21, -0.59, 8.1, 0.186, 0x8b8b78)
  f.box(0x525c4e, -27.545, 3.547, -0.59, 2.57, 1.622, 0.191, 0, m.plaster)
  f.panel(-27.545, 2.967, -0.69, 1.584, 0.366, pi, 'jade|专 藏 阅 览')
  f.light(-27.54, -0.67, 2.529, blue, 0.257)
  const partition = local(f, -29.72, -2.365, pi / 2)
  partition.hit(0, 0, 3.47, 0.32, 0, true)
  partition.box(0x443831, 0, 0.437, 0, 3.476, 0.871, 0.314, 0, m.oak)
  for (let i = -9; i <= 9; i++)
    partition.box(0x735333, i * 0.182, 2.59, 0, 0.056, 3.503, 0.273, 0.043, m.oak)
  archiveRack(f, -27.875, 9.68, pi, 'Z', '合订期刊', 10.37)
  // A pool of light beyond the opening, framing the corridor from the desk.
  f.light(-21.26, 11.14, 2.486, 0xa1defe, 0.459)
  plant(f, -31.514, 8.036)
  const x = -25.35,
    z = 5.22
  const b = local(f, x, z, pi)
  f.box(0x552723, x, 0.024, z, 7.4, 0.048, 6.655, 0, m.carpet)
  for (const s of sides) {
    for (const d of [0, 0.079, 0.212]) {
      f.box(0x9f7745, x + s * (3.48 - d), 0.051, z, d === 0.079 ? 0.052 : 0.017, 0.009, 6.265 - d * 2)
      f.box(0x9f7745, x, 0.051, z + s * (3.132 - d), 6.961 - d * 2, 0.009, d === 0.079 ? 0.052 : 0.017)
    }
  }
  b.box(0x603623, 0, 0.822, 0, 3.012, 0.102, 1.368, 0, m.oak)
  b.box(0x89522f, 0, 0.836, 0.683, 3.021, 0.017, 0.012, 0, m.oak)
  b.box(brass, 0, 0.865, 0.685, 2.984, 0.008, 0.006, 0, m.steel)
  b.hit(0, 0, 3.012, 1.366)
  for (const s of sides) {
    const u = s * 1.072
    b.box(0x39221a, u, 0.419, -0.04, 0.718, 0.791, 1.136, 0, m.oak)
    for (let k = 0; k < 3; k++) {
      const v = 0.218 + k * 0.223
      b.box(0x6f4226, u, v, 0.547, 0.681, 0.209, 0.04, 0, m.oak)
      for (const dx of sides)
        b.rod(brass, [u + dx * 0.076, v + 0.024, 0.57], [u + dx * 0.076, v - 0.015, 0.632], 0.01)
      b.rod(brass, [u - 0.076, v - 0.015, 0.632], [u + 0.076, v - 0.015, 0.632], 0.012)
    }
  }
  journal(b)
  lamp(f, b, x, z)
  chair(f, x + 1.47, z - 1.533, -0.786, 0x634432)
  f.hit(x + 1.47, z - 1.533, 0.489, 0.548, -0.786)
  f.mark(x, z, '旧书桌')
  f.item(x, z - 0.681, '翻开桌上的计划本', 'calendar')
  f.events.push({ type: 'paper', x, z })
}
