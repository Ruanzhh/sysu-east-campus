import { finish as m } from './light.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { polar, levels } from './plan.js'
import {
  pi,
  sides,
  local,
  oak,
  metal,
  rail,
  ink,
  porcelain,
  felt,
  amber,
  blue,
  strip,
  blade,
  chair,
  book,
  terminal,
  table,
  shelf,
  plant,
  trolley,
  extinguisher,
} from './fittings.js'
import { upperRooms } from './wings.js'
import { vestibule, journalRoom, paperTrail } from './foyer.js'
import { photoBoards, banners } from './exhibition.js'
import { traces } from './traces.js'

function hall(f) {
  const { wall, box, panel, hit, light } = f
  const cushion = new RoundedBoxGeometry(1, 1, 1, 1, 0.115)
  // The hall is accessible from either aisle. Rest the projector beam above eye level.
  wall(0, -14.75, 7.65, 0.27)
  for (const s of sides) {
    wall(s * 8.57, -14.75, 5.15, 0.27)
    wall(s * 11.1, -20.9, 0.25, 12.25)
    box(0x514032, s * 4.92, 4.1, -14.75, 2.3, 3.35, 0.27)
    box(0x183432, s * 4.92, 2.82, -14.58, 1.07, 0.404, 0.087)
    panel(s * 4.92, 2.82, -14.529, 1.008, 0.36, 0, 'exit|安全出口', 0, true)
    box(0x42312e, s * 5.89, 1.24, -15.48, 0.113, 2.48, 1.16)
    hit(s * 5.89, -15.48, 0.14, 1.18, 0, true)
    // Brass panic bar and kick plate on the auditorium side.
    box(0x5c594f, s * 5.826, 0.126, -15.48, 0.014, 0.244, 1.155, 0, m.steel)
    for (const z of [-15.035, -15.91]) {
      box(0x93704b, s * 5.812, 1.037, z, 0.053, 0.118, 0.084, 0, m.steel)
      box(0x93704b, s * 5.761, 1.037, z, 0.077, 0.061, 0.052, 0, m.steel)
    }
    f.rod(0xe3b671, [s * 5.714, 1.037, -15.986], [s * 5.714, 1.037, -14.98], 0.027)
    light(s * 5.552, -15.703, 1.421, 0x96b0c3, 0.44)
    box(0x776456, s * 4.57, 0.026, -20.37, 1.42, 0.052, 10.9, 0, m.carpet)
    for (let i = 0; i < 20; i++)
      box(
        i % 2 === 0 ? 0x6e2526 : 0x471a23,
        s * (4.922 + i * 0.303),
        2.55,
        -26 + (i % 2) * 0.13,
        0.325,
        5.1,
        0.411,
        0,
        m.carpet,
      )
    for (let r = 0; r < 5; r++) {
      const z = -16.7 - r * 1.205
      for (let k = 0; k < 11; k++) {
        const x = s * (k < 5 ? 0.764 + k * 0.612 : 5.74 + (k - 5) * 0.689)
        box(0x39282a, x, 0.29, z, 0.42, 0.57, 0.466)
        const bagSeat = s === -1 && r === 0 && k === 4
        f.piece(cushion, 0x762e2d, x, 0.524, z, 0.57, 0.138, 0.586, 0, m.carpet)
        f.piece(
          cushion,
          0x523534,
          x,
          bagSeat ? 0.645 : 0.871,
          z + 0.22,
          0.573,
          bagSeat ? 0.331 : 0.777,
          0.153,
          0,
          m.carpet,
          -0.12,
        )
        box(oak, x + s * 0.273, 0.664, z, 0.043, 0.115, 0.549, 0, m.oak)
        if (bagSeat) continue
        box(0x382a2a, x, 0.872, z + 0.302, 0.504, 0.456, 0.032, 0, m.oak, -0.12)
        box(0xb29b63, x, 1.14, z + 0.282, 0.114, 0.052, 0.016, 0, m.steel, -0.12)
      }
      for (const x of [3.636, 5.26]) {
        box(ink, s * x, 0.16, z, 0.117, 0.255, 0.425)
        box(0xffb767, s * (x + (x < 4 ? 0.062 : -0.062)), 0.162, z, 0.014, 0.046, 0.27, 0, m.lit)
      }
      hit(2 * s, z, 3.2, 0.726)
      hit(7.46 * s, z, 4.122, 0.72)
    }
    for (let j = 0; j < 8; j++) {
      const z = -15.64 - j * 1.334
      box(j % 2 ? 0x594636 : 0x493c31, 10.937 * s, 2.69, z, 0.095, 4.325, 1.284, 0, m.oak)
      box(metal, 10.866 * s, 1.112, z, 0.098, 0.054, 1.31)
    }
    for (const z of [-18.7, -23.65]) {
      box(ink, s * 9.737, 3.203, z, 0.668, 0.951, 0.571)
      for (let j = 0; j < 5; j++) box(metal, s * 9.734, 2.991 + j * 0.127, z + 0.29, 0.516, 0.041, 0.033)
      box(ink, s * 9.739, 3.581, z, 0.076, 0.108, 1.112)
    }
    for (const z of [-17.3, -22.1]) strip(f, 9.8 * s, z, 1.52, amber, 0, pi / 2, 3.68)
    light(s * 6, -25, 4, 0xffb070, 0.34)
  }
  box(0x382f32, 0, 0.023, -20.89, 21.94, 0.045, 11.8, 0, m.carpet)
  box(0x66422c, 0, 0.119, -24.9, 21.9, 0.238, 3.86, 0, m.oak)
  hit(0, -24.9, 21.9, 3.86)
  box(ink, 0, 2.76, -26.2, 9.824, 4.34, 0.18)
  panel(0, 2.73, -26.095, 9.516, 4.04, 0, 'monitor|信 号 中 断|HDMI   /   01', 0, true)
  box(oak, 5.24, 0.849, -23.99, 1.02, 1.214, 0.79, 0, m.oak)
  box(0x513629, 5.24, 1.477, -23.99, 1.154, 0.081, 0.844, 0, m.oak)
  panel(5.24, 1.018, -23.587, 0.784, 0.243, 0, 'brass|中 山 大 学')
  for (const s of sides) {
    const u = 5.24 + s * 0.316
    f.rod(ink, [u, 1.52, -23.809], [u, 1.805, -23.865], 0.016)
    f.rod(ink, [u, 1.805, -23.865], [u - s * 0.17, 1.882, -24.044], 0.014)
    box(ink, u - s * 0.17, 1.885, -24.054, 0.059, 0.048, 0.097, 0.67 * s)
  }
  for (let k = 0; k < 10; k++) {
    const x = -9.945 + 2.21 * k
    box(ink, x, 0.244, -22.932, 2.2, 0.037, 0.101)
    if (k % 2 === 0) box(0xfbc372, x, 0.26, -22.91, 0.483, 0.02, 0.078, 0, m.lit)
  }
  box(ink, 0, 3.502, -19.43, 0.891, 0.388, 0.821, 0, m.steel)
  box(ink, 0, 4.697, -19.43, 0.066, 2.18, 0.061)
  box(0xa1cbd9, 0, 3.501, -19.861, 0.218, 0.169, 0.041, 0, m.lit)
  f.halo(0, 3.491, -19.962, 1.874, blue, 0.517)
  light(0, -23, 9, 0x79b7da, 0.425)
  for (let j = -19; j <= 19; j++) {
    box(j % 3 ? 0x845634 : 0x6e4633, j * 0.192, 2.73, -14.534, 0.161, 5.45, 0.161, 0, m.oak)
  }
  panel(0, 2.66, -14.424, 5.3, 1, 0, 'brass|学 术 报 告 厅|AUDITORIUM')
  panel(
    0,
    1.43,
    -14.419,
    0.97,
    1.265,
    0,
    'card|放映安排|一   馆藏导览/二   校史影像/三   毕业留影/四   散场|已结束',
  )
  strip(f, 0, -13.62, 4.13, amber, 0.58, 0, 3.633)
  f.item(0, -14.31, '查看放映安排', 'film')
  f.mark(0, -20, '报告厅')
  f.events.push({ type: 'projector', x: 0, z: -26 })
}
function exhibition(f) {
  const { box } = f
  photoBoards(f)
  banners(f)
  for (const s of sides) {
    for (const [x, z] of [
      [5.12, 0],
      [3.45, 4.13],
      [3.45, -4.13],
    ]) {
      const a = Math.atan2(s * x, z)
      const b = local(f, x * s, z, a)
      b.hit(0, 0, 2.62, 1.467)
      b.box(felt, 0, 0.27, 0, 2.36, 0.54, 1.266)
      for (let j = 0; j < 2; j++) {
        b.box(oak, 0, 0.562 + j * 0.402, 0, 2.6 - j * 0.522, 0.082, 1.44 - j * 0.569, 0, m.oak)
        for (let k = -5; k <= 5; k++) {
          const u = k * (j ? 0.157 : 0.188)
          b.box(
            k % 3 === 0 ? 0x5d2828 : k % 2 === 1 ? 0x345260 : 0xb49b69,
            u,
            0.773 + j * 0.399,
            0.33 - j * 0.28,
            0.12,
            0.32,
            0.246,
          )
          b.box(0xe7d7b4, u, 0.734 + j * 0.399, 0.457 - j * 0.28, 0.107, 0.043, 0.01)
        }
      }
      b.light(0, -0.11, 1.91, 0xffc985, 0.255)
      for (const t of sides) {
        b.box(0x4b3927, t * 1.04, 1.111, -0.31, 0.029, 0.989, 0.036, 0, m.steel)
        b.box(0xad8759, t * 1.04, 1.589, -0.184, 0.043, 0.035, 0.286, 0, m.steel)
        b.box(0xffdda8, t * 1.04, 1.552, -0.045, 0.094, 0.046, 0.092, 0, m.lit)
      }
      b.box(0x83a19f, 0, 1.013, 0, 2.441, 0.788, 1.286, 0, m.glass)
      b.panel(0, 0.27, 0.642, 1.493, 0.309, 0, 'jade|新 书 推 荐')
    }
  }
  for (let j = 0; j < 4; j++) {
    const a = (j * pi) / 2 + pi / 4
    f.rod(
      metal,
      [3.1 * Math.sin(a), 4.05, 3.1 * Math.cos(a)],
      [10.8 * Math.sin(a), levels[2] - 0.2, 10.8 * Math.cos(a)],
      0.014,
    )
  }
  for (let j = 0; j < 72; j++) {
    const a = (pi * j) / 36
    const [x, z] = polar(3.1, a)
    box(bronze, x, 4.11, z, 0.289, 0.159, 0.122, a, m.steel)
    const on = j >= 33 && j <= 38
    box(on ? 0xffcb87 : 0x52483a, x, 4.005, z, 0.267, 0.046, 0.113, a, on ? m.lit : m.steel)
    if (j === 36) f.halo(x, 4, z, 1.7, amber, 0.147)
  }
  f.light(0.1, 1.21, 4.5, 0xc5e7ff, 0.194, 1.35)
  const move = f.slide(-1.37, 0.19, () => {
    chair(f, 0.18, 0.79, pi - 0.29, 0x9f4533)
    return f.hit(0.18, 0.79, 0.578, 0.61, 0, false, 0)
  })
  f.events.push({
    type: 'chair',
    x: 0.18,
    z: 0.79,
    move(t) {
      move(t)
      f.seat.x = 0.18 - 1.37 * t
      f.seat.y = 0.79 + 0.19 * t
    },
  })
  book(f, 1.055, 0.015, 0.76, -0.67, '', true)
  f.item(1, 0.78, '拾起借书单查看', 'receipt')
  for (let j = 0; j < 40; j++) {
    const a = (j * pi) / 20,
      [x, z] = polar(12.73, a)
    box(0x4f5a52, x, levels[1] + 3.945, z, 2.033, 0.768, 0.49, a)
    box(0xcaac74, x, levels[1] + 3.537, z, 2.013, 0.062, 0.48, a, m.steel)
    if (j % 2 === 0) box(0x465658, x, levels[1] + 3.477, z, 1.472, 0.037, 0.178, a, m.steel)
  }
}
const bronze = 0x806647
function service(f) {
  const b = local(f, 19.7, 1.14, -pi / 2)
  b.hit(0, 0.07, 9.67, 1.557)
  b.box(felt, 0, 0.517, 0, 9.63, 1.034, 1.312)
  b.box(oak, 0, 1.057, 0.02, 9.783, 0.087, 1.5, 0, m.oak)
  b.box(bronze, 0, 0.202, 0.676, 9.645, 0.039, 0.073)
  b.panel(0, 0.68, 0.666, 3.07, 0.568, 0, 'jade|总 服 务 台|SERVICE DESK')
  for (const u of [-3.32, 0, 3.32]) {
    terminal(f, 19.74, 1.1, u + 1.14, -pi / 2, u === 0 ? '暂停办理' : '')
    chair(f, 21.13, u + 1.14, -pi / 2, ink)
    b.hit(u, -1.43, 0.63, 0.68)
    b.box(0xa0b2ac, u, 1.701, 0.498, 2.32, 0.794, 0.024, 0, m.glass)
    b.box(metal, u - 1.12, 1.581, 0.49, 0.046, 1.08, 0.045)
  }
  strip(f, 19.54, 1.14, 5.44, blue, 0.52, pi / 2, 3.08)
  blade(f, 19.29, 1.14, 2.579, 3.53, '总 服 务 台', 'INFORMATION', -pi / 2, true)
  f.mark(19.6, 1.1, '总服务台')
  b.panel(0.784, 1.108, 0.268, 0.297, 0.38, 0.138, 'card|值班簿|检查电脑/收椅子/巡馆/ / |晚班', -pi / 2)
  b.box(ink, 0.968, 1.117, 0.252, 0.016, 0.016, 0.191, 0.16)
  trolley(f, 17.9, 6.18, -0.495)
  f.item(18.8, 1.13, '查看值班簿', 'desk')
}
function locker(f) {
  for (let k = 0; k < 3; k++) {
    const x = -9.3 - k * 2.129
    f.box(ink, x, 1.155, 20.57, 2.127, 2.324, 0.591)
    f.hit(x, 20.57, 2.13, 0.63)
    for (let j = 0; j < 5; j++)
      for (let r = 0; r < 7; r++) {
        const X = x + (j - 2) * 0.419,
          y = 0.21 + r * 0.319
        f.box(porcelain, X, y, 20.26, 0.403, 0.299, 0.066, 0, m.steel)
        f.box(metal, X + 0.112, y, 20.217, 0.073, 0.027, 0.023)
        if (k === 1 && r === 3 && j === 1) {
          f.box(ink, X, y, 20.202, 0.389, 0.278, 0.02)
          f.box(porcelain, X - 0.282, y, 20.054, 0.408, 0.275, 0.032, -0.91, m.steel)
        }
      }
  }
  blade(f, -11.44, 20.07, 2.85, 4.35, '预 约 书 柜', 'RESERVED BOOKS', pi, true)
  f.light(-11, 19.1, 4.83, 0x80c2bc, 0.44)
  f.item(-11, 19.98, '查看未关的柜门', 'locker')
  f.mark(-11, 20.5, '预约书柜')
}
function offices(f) {
  for (const s of sides) {
    const x = 31.95 * s
    const b = local(f, x, 0, (-s * pi) / 2)
    b.hit(0, -0.1, 19.32, 3.67, 0, true)
    b.box(0x9fa19a, 0, 2.91, 0, 19.348, 5.8, 3.33, 0, m.plaster)
    const names = s === 1 ? ['106|学科服务', '107|网络与信息中心'] : ['112|超大图书', '阅|政法专藏']
    for (const u of [-4.615, 4.615]) {
      b.box(ink, u, 1.37, 1.692, 2.367, 2.74, 0.097)
      b.box(oak, u, 1.29, 1.76, 2.16, 2.58, 0.089, 0, m.oak)
      b.box(ink, u, 1.791, 1.819, 1.72, 0.598, 0.04)
      b.box(rail, u + 0.69, 1.155, 1.856, 0.217, 0.034, 0.091)
      b.panel(u + 2.124, 1.82, 1.681, 1.496, 0.448, 0, 'plate|' + names[u > 0 ? 1 : 0] + '|OFFICE')
    }
  }
}
function ground(f) {
  hall(f)
  vestibule(f)
  service(f)
  locker(f)
  offices(f)
  for (const s of sides) {
    for (let j = 0; j < 4; j++) {
      const z = -22.9 + j * 3.233
      for (const x of [18.7, 25.16]) {
        if (s === 1) table(f, x, z, 4.7, 0, 'pc')
        else shelf(f, -x, z, 0, 'D' + (9 - j), '法学', 4.75)
      }
      strip(f, s * 22.66, z, 4, blue, j % 3 ? 0.23 : 0.025)
    }
    blade(
      f,
      s * 21,
      -10.21,
      3.02,
      4.46,
      s === 1 ? '电子阅览区' : '政法专藏',
      s === 1 ? 'DIGITAL READING' : 'LAW COLLECTION',
    )
    f.mark(22 * s, -16, s === 1 ? '电子阅览' : '政法专藏')
    for (const z of [12.7, 16.8, 20.7]) {
      table(f, s * 28.9, z, 5, 0)
      strip(f, 28.9 * s, z, 3.42, blue, z === 16.8 ? 0 : 0.286, 0, 3.85)
    }
    for (const z of [-6.1, -0.26, 5.84]) {
      table(f, 26.14 * s, z, 4.15)
      if (s < 0) shelf(f, -19.5, z, pi / 2, 'D9', '法学', 4)
      strip(f, 26.38 * s, z, 2.55, blue, 0.38, 0, 3.9)
    }
    plant(f, s * 14, -14.1)
    plant(f, s * 7, 20.04)
    extinguisher(f, 12.51 * s, -24.7)
    strip(f, 5.27 * s, 18.324, 3.6, amber, 0.33)
    strip(f, 8 * s, -10.6, 2.55, blue, 0.34)
  }
}
function terminals(f) {
  const { box, hit, panel } = f
  for (const s of sides) {
    for (const x of [1.83, 4.43, 7.03]) {
      const X = x * s
      box(0x9caaa3, X, 0.5, -23.07, 0.476, 1, 1.76, 0, m.steel)
      box(0x2e4140, X, 1.053, -23.07, 0.486, 0.132, 1.81)
      box(0x78ebc2, X, 1.124, -22.48, 0.251, 0.018, 0.268, 0, m.lit)
      hit(X, -23.07, 0.485, 1.78)
      if (x < 7) {
        box(0x4a9287, X + s * 0.53, 0.68, -23, 0.58, 0.67, 0.043, 0, m.glass)
        hit(X + s * 0.53, -23, 0.585, 0.051)
      }
    }
    plant(f, s * 9.04, -22.68)
  }
  for (let k = 0; k < 3; k++) {
    const x = -6.74 - 1.546 * k,
      z = -19.43
    box(0x626e6b, x, 0.218, z, 1.186, 0.436, 0.809)
    box(porcelain, x, 1.141, z, 0.917, 1.825, 0.527, 0, m.steel)
    box(ink, x, 1.549, z + 0.285, 0.818, 0.733, 0.082)
    panel(
      x,
      1.583,
      z + 0.331,
      0.735,
      0.552,
      0,
      k ? 'monitor|闭馆中|暂停服务' : 'monitor|通话终端|请按侧面按键',
      0,
      !k,
    )
    box(felt, x, 1.021, z + 0.354, 1.102, 0.085, 0.556)
    box(0x162523, x, 0.82, z + 0.276, 0.343, 0.097, 0.06)
    box(k ? 0xd75639 : 0x7ff7ba, x + 0.286, 1.247, z + 0.344, 0.058, 0.039, 0.035, 0, m.lit)
    if (!k) {
      box(ink, x + 0.527, 1.412, z + 0.149, 0.128, 0.592, 0.157)
      for (const y of [1.185, 1.665]) box(ink, x + 0.527, y, z + 0.213, 0.147, 0.161, 0.188)
      f.rod(ink, [x + 0.52, 0.6, z + 0.179], [x + 0.52, 1.23, z + 0.215], 0.018)
      f.rod(ink, [x + 0.52, 0.6, z + 0.179], [x + 0.369, 0.782, z + 0.366], 0.019)
      f.halo(x, 1.58, z + 0.374, 1.688, 0x86e9c2, 0.136)
    }
    hit(x, z + 0.122, 1.227, 1.058)
    f.light(x, z + 0.737, 2.453, 0x98efdf, k ? 0.05 : 0.81)
  }
  f.mark(-8, -19.5, '借还机')
  f.item(-6.69, -18.78, '拿起通话器', 'phone', 2.6)
  blade(f, -8.23, -19.42, 2.833, 4.345, '自 助 借 还', 'SELF SERVICE', 0, true)
  blade(
    f,
    0,
    -23.04,
    3.177,
    8.545,
    '中 山 大 学 图 书 馆',
    'SUN  YAT-SEN  UNIVERSITY  LIBRARY    /    EAST  CAMPUS',
    0,
    true,
  )
  panelInfo(f, 7.4, -19.69, 0)
}
function panelInfo(f, x, z, a) {
  const b = local(f, x, z, a)
  b.box(felt, 0, 1.644, 0, 3.17, 2.437, 0.155)
  for (const s of sides) b.box(metal, 1.296 * s, 0.313, 0, 0.088, 0.629, 0.506)
  b.panel(
    0,
    1.625,
    0.082,
    2.979,
    2.24,
    0,
    'plan|楼层索引|05    喜乐斯藏书   期刊合订本/04    学人文库      外文书库/03    研讨室         用户培训室/02    现刊现报      教材教参/01    总服务台      报告厅',
  )
  b.hit(0, 0, 3.184, 0.447, 0, true)
  f.item(...b.pos(0, 0.2), '查看楼层导览', 'map', 2.86)
  strip(f, x, z + 0.56, 2.978, blue, 0.34, a, 3.16)
}
function printing(f) {
  for (const x of [9.37, 10.84]) {
    const z = 18.4
    f.hit(x, z, 1.2, 0.91)
    f.box(0xc0c3b9, x, 0.587, z, 1.18, 1.174, 0.829)
    f.box(0x454f4e, x, 0.991, z - 0.41, 0.958, 0.19, 0.116)
    for (let k = 0; k < 3; k++) f.box(0x606f69, x, 0.26 + k * 0.19, z - 0.422, 0.84, 0.041, 0.025)
    f.box(ink, x, 1.143, z - 0.032, 1.206, 0.12, 0.947)
    f.box(porcelain, x, 1.26, z + 0.016, 1.142, 0.089, 0.718)
    f.box(0x699797, x + 0.342, 1.247, z - 0.397, 0.286, 0.128, 0.119, 0, m.lit, 0.23)
    f.box(0xece8d4, x - 0.113, 0.976, z - 0.601, 0.286, 0.017, 0.28)
  }
  blade(f, 10.13, 18.12, 2.366, 2.915, '自助文印', 'PRINT & SCAN', pi, true)
  f.item(9.24, 17.71, '查看出纸口', 'print')
  f.mark(10.17, 18.4, '文印')
  f.light(10, 17.69, 4.27, blue, 0.54)
}
function roundDesk(f) {
  // The south print counter and the first-floor staffed desk are different.
  for (let k = -9; k <= 9; k++) {
    const a = k * 0.154
    const [x, z] = polar(3.91, a)
    f.box(felt, x, 0.525, 20.3 - z, 0.643, 1.05, 1.161, -a)
    f.box(oak, x, 1.065, 20.3 - z, 0.71, 0.104, 1.226, -a, m.oak)
    f.hit(x, 20.3 - z, 0.68, 1.18, -a)
    f.box(bronze, x, 0.242, 20.3 - z - 0.58, 0.655, 0.038, 0.092, -a)
  }
  for (const s of sides) {
    terminal(f, s * 2.656, 1.133, 17.56, -s * 0.86 + pi)
    chair(f, 1.673 * s, 18.698, pi - 0.57 * s)
    f.hit(1.673 * s, 18.698, 0.58, 0.58)
    plant(f, s * 5.27, 19.673)
  }
  f.box(0x1c3834, 0, 0.604, 15.667, 2.027, 0.471, 0.2)
  f.panel(0, 0.612, 15.56, 2, 0.429, pi, 'jade|咨 询 台', 0, true)
  // Timber fins and the large, stopped clock make this side easy to find.
  for (let j = -34; j <= 34; j++) f.box(oak, j * 0.29, 2.131, 22.616, 0.147, 4.261, 0.369, 0, m.oak)
  f.box(0x343e38, 0, 1.05, 22.093, 12.189, 2.091, 0.69)
  f.panel(0, 1.61, 21.731, 5.174, 0.66, pi, 'brass|东 校 园 图 书 馆|EAST   CAMPUS   LIBRARY')
  f.hit(0, 22.464, 20.17, 1.16, 0, true)
  f.box(0x37413e, 0, 3.019, 21.904, 2.137, 1.968, 0.281)
  for (let j = 0; j < 64; j++) {
    const a = (j * pi) / 32
    f.box(
      bronze,
      1.086 * Math.sin(a),
      3.012 + 1.086 * Math.cos(a),
      21.578,
      0.131,
      0.088,
      0.159,
      0,
      m.steel,
      0,
      -a,
    )
    f.box(
      0x9ab6bc,
      0.534 * Math.sin(a),
      3.012 + 0.534 * Math.cos(a),
      21.6,
      0.111,
      1.056,
      0.071,
      0,
      m.lit,
      0,
      -a,
    )
  }
  for (let j = 0; j < 12; j++) {
    const a = (j * pi) / 6
    f.box(ink, 0.924 * Math.sin(a), 3.012 + 0.924 * Math.cos(a), 21.51, 0.043, 0.152, 0.022, 0, 0, 0, -a)
  }
  f.box(ink, 0.26, 3.15, 21.469, 0.053, 0.633, 0.027, 0, 0, 0, -1.07)
  f.box(ink, 0, 3.394, 21.466, 0.042, 0.837, 0.027)
  f.halo(0, 3.01, 21.32, 3.15, blue, 0.21)
  strip(f, 0, 16.6, 5.14, amber, 0)
  f.light(0, 21, 5.31, blue, 0.18)
  f.cyl(bronze, -2.59, 1.41, 16.95, 0.027, 0.64, m.steel)
  f.cyl(ink, -2.59, 1.71, 16.95, 0.263, 0.153, m.steel)
  f.cyl(amber, -2.59, 1.627, 16.95, 0.249, 0.029, m.lit)
  f.light(-2.59, 16.95, 2.6, amber, 0.73)
  f.halo(-2.59, 1.64, 16.95, 2.05, amber, 0.3)
  f.mark(0, 17.56, '南面圆台')
}
function periodicals(f) {
  // Sloping display ledges. An empty slot and one folded paper interrupt
  // the pattern of upright spines on the opposite side.
  for (let row = 0; row < 4; row++) {
    const z = -14.34 + row * 5.482
    f.hit(-20, z, 5.4, 0.929)
    f.box(oak, -20, 0.857, z, 5.35, 1.71, 0.561, 0, m.oak)
    for (const s of sides)
      for (let j = 0; j < 3; j++) {
        const y = 0.245 + j * 0.477
        f.box(metal, -20, y, z + 0.38 * s, 5.391, 0.076, 0.222)
        for (let k = 0; k < 14; k++) {
          if (f.dice() < 0.19) continue
          const x = -22.405 + 0.369 * k
          const b = local(f, x, z, s === 1 ? 0 : pi)
          b.box(0xd3c6ae, 0, y + 0.237, 0.357, 0.299, 0.378, 0.019, 0, 0, -0.24)
          b.panel(
            0,
            y + 0.236,
            0.373,
            0.289,
            0.373,
            0,
            'cover|' + ['读书', '当代', '博物', '南方', '科学', '学报', '地理'][(k + j) % 7],
            -0.24,
          )
        }
      }
    strip(f, -20, z, 4.588, blue, row === 1 ? 0.062 : 0.37)
  }
  f.mark(-20, -9.26, '报刊')
  blade(f, -20, -15.1, 3.209, 5.33, '现 刊 阅 览 区', 'CURRENT PERIODICALS', 0, true)
  blade(f, 20, -15.1, 3.209, 5.33, '教 材 与 教 参', 'COURSE RESERVES', 0, true)
  f.mark(20, -9.2, '教材')
}
function entrance(f) {
  terminals(f)
  journalRoom(f)
  paperTrail(f)
  roundDesk(f)
  printing(f)
  periodicals(f)
  for (const s of sides) {
    for (let j = 0; j < 7; j++) {
      const z = -20 + j * 4.331
      table(f, s * 28.473, z, 5.724)
      strip(f, 28.73 * s, z, 4, blue, j % 3 === 1 ? 0.368 : 0.053)
      if (s === 1) shelf(f, 20.142, z, 0, 'G' + (2 + j), '教参', 5.17, true)
    }
    for (const z of [12.45, 16.58, 20.72]) {
      table(f, s * 28.83, z, 4.697)
      strip(f, 28.79 * s, z, 3.251, amber, z === 16.58 ? 0.39 : 0)
    }
    for (let k = 0; k < 4; k++) {
      const z = -12.04 + k * 7.46
      strip(f, s * 15.68, z, 2.11, blue, k === 1 ? 0.092 : 0.42, pi / 2)
    }
    if (s === -1) for (const z of [6.21, 9.304]) table(f, -20.3, z, 4.45)
    f.light(s * 8, -13.99, 5, 0xffd6a7, 0.391)
    f.light(s * 11.4, 2.66, 5.3, 0xffd496, 0.125)
    f.panel(s * 12.672, 2.22, -26.648, 0.882, 1.59, 0, 'floor|2|北 门', 0, true)
    strip(f, s * 6.85, -15.42, 3.31, blue, 0.348)
    plant(f, s * 15.132, -11.806)
    f.mark(s * 11.775, -1.335, '弧梯')
  }
  trolley(f, -17.776, 7.592, 0.337)
  panelInfo(f, -10.32, 17.64, pi)
  f.mark(0, -24.5, '北门')
}
function services(f) {
  // Visible structural grid, ventilation, sprinklers and downstand beams.
  for (const s of sides) {
    for (let j = 0; j < 5; j++) {
      const z = -22 + 10.1 * j
      const x = 24.858 * s
      f.box(0xc4c3b4, x, f.h * 0.5, z, 0.632, f.h, 0.636, 0, m.stone)
      f.box(0x566257, x, 0.15, z, 0.68, 0.3, 0.679)
      f.hit(x, z, 0.65, 0.65)
      if (j === 2 || j === 4) {
        const b = local(f, x, z, (-pi * s) / 2)
        b.panel(
          0,
          1.839,
          0.331,
          0.52,
          0.842,
          0,
          'floor|' + (f.i + 1) + '|' + (s < 0 ? '西 区' : '东 区'),
        )
      }
    }
    for (const x of [24.84, 32]) {
      f.box(0x969d98, x * s, f.h - 0.384, -2, 0.4, 0.333, 50, 0, m.plaster)
    }
    for (const z of [-22, -11.9, -1.8, 8.3, 18.4]) {
      f.box(0x777f7d, s * 24.3, f.h - 0.364, z, 18.943, 0.28, 0.36)
      for (let k = 0; k < 9; k++)
        f.box(0x2c3839, s * 23.8, f.h - 0.245, z + 2.49 + k * 0.076, 1.242, 0.035, 0.045)
    }
    f.box(0x813e35, 24.332 * s, f.h - 0.41, -1.37, 0.094, 0.087, 47.782)
    for (let j = 0; j < 12; j++) {
      f.box(0x6a7169, 24.329 * s, f.h - 0.29, -22 + j * 3.82, 0.029, 0.22, 0.03)
    }
  }
}
export function furnish(f) {
  // All levels have a sightline to the circular exhibition and its chandelier.
  if (f.i === 0) exhibition(f)
  f.decorate()
  services(f)
  if (f.i === 0) ground(f)
  else if (f.i === 1) entrance(f)
  else upperRooms(f)
  traces(f)
}
