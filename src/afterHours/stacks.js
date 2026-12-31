import * as T from 'three'
import { finish as m, randomStream } from './light.js'
import { amber, blue, ink, local, metal, pi, rail, sides } from './fittings.js'
import { cloth, covers } from './paperwork.js'
import { reachThrough } from './grip.js'

const trim = 0x667872,
  enamel = 0xb0b8a7,
  page = 0xdbcda8
const wheel = new T.CylinderGeometry(1, 1, 1, 12)
const pitch = 0.45

// Most bound journals come in runs. Each group has real depth, a printed
// spine and a separate cut edge. Rotation is around the bottom left corner.
function volumes(b, x, y, width, height, face, edition, count, roll = 0) {
  const c = Math.cos(roll),
    s = Math.sin(roll)
  const u = x + (width * c) / 2 - (height * s) / 2
  const v = y + (height * c) / 2 + Math.abs(width * s) / 2
  const d = Math.min(0.241, height * 0.737)
  b.box(cloth(edition), u, v, face - d / 2, width, height, d, 0, m.cloth, 0, roll)
  b.panel(u, v, face + 0.0018, width, height, 0, 'spine|' + edition + '|' + count, 0, false, roll)
  // Highlight the paper at the top of the shorter books, visible below eye level.
  if (y < 1.35)
    b.panel(
      u - (s * height) / 2,
      v + (c * height) / 2 + 0.0016,
      face - d * 0.504,
      width - 0.008,
      d - 0.011,
      -pi / 2,
      'edges|' + count,
      -pi / 2 + roll,
      false,
      pi / 2,
    )
}
export function folders(b, x, y, v, count, style = 0) {
  for (let j = 0; j < count; j++) {
    const u = x + 0.088 * j
    const face = v + (j === 1 ? 0.032 : 0)
    b.box(style ? 0x724d42 : 0x405151, u, y + 0.167, face - 0.122, 0.086, 0.334, 0.244, 0, m.cloth)
    b.panel(u, y + 0.167, face + 0.0015, 0.086, 0.334, 0, 'folder|' + style)
    b.box(page, u, y + 0.325, face - 0.139, 0.071, 0.021, 0.211, 0, m.pages)
  }
}
export function carton(b, u, y, z, label = '合订期刊', code = '4F / 03') {
  b.box(0xb29a70, u, y + 0.118, z, 0.386, 0.236, 0.27, 0, m.cloth)
  b.box(0x826344, u, y + 0.217, z, 0.394, 0.022, 0.274, 0, m.cloth)
  b.box(0xc3aa7c, u, y + 0.244, z, 0.408, 0.048, 0.284, 0, m.cloth)
  b.box(0x5d4932, u, y + 0.181, z + 0.137, 0.126, 0.031, 0.005)
  b.panel(u, y + 0.091, z + 0.138, 0.229, 0.093, 0, 'carton|' + label + '|' + code)
  b.box(0x917554, u + 0.127, y + 0.27, z, 0.042, 0.005, 0.274)
  return y + 0.268
}
export function pile(b, u, y, z, n, seed = 1) {
  const rand = randomStream(21 + seed)
  for (let j = 0; j < n; j++) {
    const w = 0.193 + rand() * 0.043,
      h = 0.027 + rand() * 0.037
    const a = (rand() - 0.5) * 0.218,
      x = u + (rand() - 0.5) * 0.047,
      v = z + (rand() - 0.5) * 0.017
    const book = b.at(x, v, a)
    const cover = covers[(seed + j * 3) % covers.length]
    for (const t of [0.002, h - 0.002]) book.box(cover, 0, y + t, 0, w, 0.004, 0.258, 0, m.cloth)
    book.box(cover, -w / 2 + 0.003, y + h / 2, 0, 0.009, h - 0.005, 0.258, 0, m.cloth)
    book.box(page, 0.002, y + h / 2, 0, w - 0.011, h - 0.008, 0.25, 0, m.pages)
    if (j === n - 1)
      b.panel(
        x,
        y + h + 0.002,
        v,
        w,
        0.258,
        a,
        'cover|' + ['设计基础', '工程手册', '空间与尺度'][seed % 3],
        -pi / 2,
      )
    y += h
  }
  return y
}
function bracket(b, x, y, face) {
  b.box(0x536662, x, y + 0.099, face - 0.099, 0.014, 0.198, 0.193, 0, m.steel)
  b.box(metal, x + 0.051, y + 0.006, face - 0.099, 0.108, 0.012, 0.197)
  b.box(0xa6a88b, x, y + 0.172, face, 0.016, 0.045, 0.01)
}
function bay(b, left, y, w, tier, subject, rng, hole) {
  const end = left + w - 0.012
  const edition = () => Math.floor(rng() * 4) + subject * 4
  let x = left + 0.012
  const type = rng()
  // The missing books line up on both sides. The next aisle is genuinely
  // visible through the rack when the reader moves to the right angle.
  if (hole) {
    if (tier === 3) {
      volumes(b, x, y, 0.103, 0.321, 0.286, 26, 2)
      volumes(b, x + 0.104, y, 0.057, 0.304, 0.296, 25, 1, -0.39)
      volumes(b, end - 0.28, y, 0.28, 0.318, 0.253, 27, 5)
      volumes(b, end - 0.33, y, 0.045, 0.31, 0.28, 24, 1, 0.22)
      return
    }
    volumes(b, x, y, 0.167, 0.32, 0.253, 27, 3)
    volumes(b, x + 0.168, y, 0.049, 0.34, 0.266, 25, 1, -0.29)
    bracket(b, end - 0.257, y, 0.287)
    volumes(b, end - 0.236, y, 0.236, 0.358, 0.255, 26, 5)
    b.box(0xb78849, x + 0.36, y + 0.002, 0.159, 0.13, 0.004, 0.203, 0.098)
    return
  }
  if (tier === 0 && type < 0.385) {
    carton(b, x + 0.206, y, 0.164)
    x += 0.442
    if (type < 0.169) {
      carton(b, x + 0.22, y, 0.15, '过刊', '4F / 08')
      return
    }
  } else if (type < 0.124) {
    const n = 3 + Math.floor(rng() * 4)
    folders(b, x + 0.05, y, 0.276, n, tier % 2)
    x += 0.088 * n + 0.021
  } else if (type < 0.284) {
    pile(b, x + 0.144, y, 0.163, 3 + Math.floor(rng() * 3), Math.floor(rng() * 20))
    x += 0.294 + rng() * 0.1
  }
  const lean = rng() < 0.39
  const gap = lean ? 0.187 + rng() * 0.133 : rng() ** 3 * 0.31
  const h = 0.262 + rng() * 0.068
  while (end - x - gap > 0.062) {
    const size = Math.min(end - x - gap, 0.125 + rng() * 0.222)
    const count = size < 0.111 ? 1 : size < 0.205 ? 3 : 5
    const height = Math.min(0.388, h + (rng() - 0.36) * 0.139)
    const depth = 0.237 + rng() * 0.054 + (rng() < 0.068 ? 0.046 : 0)
    volumes(b, x, y, size, height, depth, edition(), count)
    x += size + 0.0035
  }
  if (lean) {
    const theta = 0.22 + rng() * 0.231
    volumes(b, x + 0.004, y, 0.051, 0.275, 0.302, edition(), 1, -theta)
  } else if (end - x > 0.107 && rng() > 0.34) bracket(b, x + 0.012, y, 0.274)
}

const categories = {
  'A–F': 'Philosophy  /  Economics',
  'G–M': 'Culture  /  History',
  'N–S': 'Natural Sciences',
  'T–Z': 'Technology  /  Arts',
  T: '工业技术 / 建筑科学',
  U: '交通运输 / 道路工程',
  'V–X': '航空航天 / 环境科学',
  Z: '综合性图书 / 索引',
}
export function archiveRack(f, x, z, a, code, lang, w, screen = false) {
  const b = local(f, x, z, a)
  const count = screen ? 3 : Math.round(w / 1.063),
    span = (w - 0.128) / count
  const row = z < 0 ? (z < -7 ? 1 : 2) : z < 6 ? 3 : z < 12 ? 4 : z < 16 ? 5 : 6
  const section = Math.round(Math.abs(x) * 21 + z * 79)
  const foreign = lang === '外文图书'
  const subject = foreign
    ? ['A–F', 'G–M', 'N–S', 'T–Z'].indexOf(code)
    : { T: 4, U: 5, 'V–X': 6, Z: 7, 'N–S': 8, 'T–Z': 4 }[code]
  const tint = foreign ? 0x8a7965 : trim
  const hero = code === 'V–X' && z === -8.4
  if (screen) reachThrough(f, b, x, z)
  b.hit(0, 0, w, 0.698, 0, true)
  b.box(0x343d3b, 0, 0.063, 0, w - 0.062, 0.126, 0.581, 0, m.steel)
  for (let k = 0; k <= 5; k++) {
    const y = 0.124 + k * pitch
    b.box(enamel, 0, y, 0, w, 0.035, 0.666, 0, m.shelf)
    b.box(tint, 0, y + 0.027, 0, w, 0.056, 0.032, 0, m.steel)
  }
  for (let j = 0; j <= count; j++) {
    const u = (j - count / 2) * span
    const end = j === 0 || j === count
    if (end) {
      b.box(tint, u, 1.232, 0, 0.092, 2.456, 0.648, 0, m.steel)
      const dir = j === 0 ? -1 : 1
      b.box(0xd2cfb9, u + dir * 0.062, 1.255, 0, 0.022, 2.313, 0.526, 0, m.steel)
      b.panel(
        u + dir * 0.076,
        1.859,
        0,
        0.504,
        0.68,
        (dir * pi) / 2,
        'guide|' +
          code +
          '|' +
          lang +
          '/' +
          (foreign
            ? categories[code]
            : { 'N–S': '自然科学 / 生物科学', 'T–Z': '工业技术 / 综合图书' }[code] || categories[code]),
      )
      b.panel(
        u + dir * 0.076,
        0.821,
        0,
        0.364,
        0.147,
        (dir * pi) / 2,
        'tab|第 ' + String(row).padStart(2, '0') + ' 列|04 F',
      )
    }
    for (const s of sides) b.box(tint, u, 1.227, s * 0.308, 0.049, 2.448, 0.061, 0, m.steel)
  }
  b.box(tint, 0, 2.417, 0, w, 0.074, 0.689, 0, m.steel)
  f.closeUp(() => {
    for (const s of sides) {
      const front = local(f, x, z, s > 0 ? a : a + pi)
      const rng = randomStream(7007 + section * 13 + s)
      for (let j = 0; j <= count; j++)
        front.panel((j - count * 0.5) * span, 1.246, 0.34, 0.043, 2.297, 0, 'rail')
      for (let j = 0; j < count; j++) {
        const left = (j - count * 0.5) * span + 0.031
        for (let t = 0; t < 5; t++) {
          if (screen && j === 1 && t === 3) {
            const y = 0.143 + t * pitch
            if (s > 0) {
              volumes(front, left + 0.013, y, 0.278, 0.354, 0.292, 26, 5)
              volumes(front, -0.024, y, 0.072, 0.331, 0.306, 24, 1, -0.32)
              volumes(front, 0.056, y, 0.075, 0.34, 0.298, 25, 1, -0.31)
              volumes(front, 0.144, y, 0.063, 0.322, 0.283, 23, 1, -0.23)
              volumes(front, 0.222, y, 0.352, 0.352, 0.264, 26, 6)
            } else {
              volumes(front, left + 0.013, y, 0.569, 0.312, 0.282, 25, 10)
              volumes(front, 0.323, y, 0.259, 0.35, 0.284, 27, 5)
            }
            continue
          }
          const hole = hero && j === (s > 0 ? 1 : 2) && (t === 2 || t === 3)
          bay(front, left, 0.143 + t * pitch, span - 0.062, t, subject, rng, hole)
        }
        if ((j + row) % 2 === 0) {
          front.box(0x343f36, left + 0.148, 1.023, 0.346, 0.283, 0.081, 0.033)
          front.panel(
            left + 0.148,
            1.023,
            0.366,
            0.261,
            0.068,
            0,
            'tab|' + code + '  /  ' + (j + 1) + '|LIBRARY',
          )
        }
      }
    }
  })
}

// A return trolley parked against the end of the X shelf, outside the
// reader's crossing line. Its tall handle leaves the bottom of the aisle visible.
function returns(f, x, z, a) {
  const b = local(f, x, z, a)
  const paint = 0x276456
  b.hit(0, 0, 1.237, 0.639, 0, false, 0.81)
  for (const s of sides) {
    for (const v of sides) {
      const u = s * 0.477,
        t = v * 0.202
      b.contact(u, 0, t, 0.114, 0.088)
      b.piece(wheel, 0x171916, u, 0.081, t, 0.078, 0.047, 0.078, 0, 0, pi / 2)
      b.piece(wheel, rail, u, 0.081, t, 0.038, 0.052, 0.038, 0, m.steel, pi / 2)
      b.box(metal, u, 0.142, t, 0.052, 0.091, 0.061, 0, m.steel)
      b.cyl(paint, s * 0.567, 0.644, 0.244 * v, 0.026, 0.932, m.steel)
    }
    b.rod(rail, [s * 0.566, 1.107, -0.24], [s * 0.566, 1.107, 0.24], 0.028)
    b.rod(ink, [s * 0.566, 1.107, -0.184], [s * 0.566, 1.107, 0.184], 0.035)
    for (const t of [0.317, 0.789]) b.box(paint, s * 0.539, t, 0, 0.025, 0.19, 0.517, 0, m.steel)
  }
  for (const y of [0.21, 0.68]) {
    b.box(paint, 0, y, 0, 1.166, 0.058, 0.565, 0, m.steel)
    b.box(enamel, 0, y + 0.031, 0, 1.067, 0.011, 0.552, 0, m.steel)
    b.box(paint, 0, y + 0.064, -0.279, 1.136, 0.117, 0.021, 0, m.steel)
    b.box(0xd1ac68, 0, y, 0.286, 1.148, 0.015, 0.004)
  }
  b.panel(-0.561, 0.002, 0.516, 0.364, 0.813, -0.28, 'scuff', -pi / 2)
  b.panel(0.41, 0.002, 0.426, 0.28, 0.684, -0.16, 'scuff', -pi / 2)
  b.contact(-0.308, 0.247, 0.07, 0.386, 0.261)
  b.contact(0.14, 0.247, 0.087, 0.43, 0.24)
  b.contact(-0.36, 0.717, 0.073, 0.222, 0.258)
  b.contact(-0.063, 0.717, 0.124, 0.18, 0.222)
  b.contact(0.358, 0.717, -0.031, 0.256, 0.21)
  carton(b, -0.308, 0.247, 0.07, '装订维修', '04 / X')
  folders(b, -0.037, 0.247, 0.209, 5)
  pile(b, -0.36, 0.717, 0.073, 5, 4)
  volumes(b, -0.156, 0.717, 0.118, 0.292, 0.227, 26, 2)
  volumes(b, -0.023, 0.717, 0.056, 0.277, 0.254, 25, 1, -0.382)
  // A clipped paper checklist and the work lamp on the unattended cart.
  const clip = b.at(0.324, 0.323, 0.156)
  clip.box(0x86583c, 0, 0.539, 0, 0.256, 0.34, 0.016, 0, m.oak, -0.12)
  clip.panel(0, 0.539, 0.013, 0.23, 0.309, 0, 'list', -0.12)
  clip.box(rail, 0, 0.693, -0.021, 0.106, 0.044, 0.053, 0, m.steel)
  b.box(0x253635, 0.358, 0.761, -0.031, 0.259, 0.092, 0.21, 0, m.steel)
  b.box(0x1b2526, 0.358, 0.952, -0.038, 0.216, 0.376, 0.149, 0, m.steel)
  b.box(0xffcc83, 0.358, 0.963, 0.041, 0.17, 0.246, 0.018, 0, m.lit)
  for (const k of [-1, 0, 1])
    b.box(metal, 0.358, 0.964 + k * 0.063, 0.059, 0.186, 0.012, 0.023, 0, m.steel)
  for (const s of sides) b.cyl(metal, 0.358 + 0.085 * s, 1.182, -0.038, 0.011, 0.114)
  b.rod(ink, [0.273, 1.236, -0.038], [0.443, 1.236, -0.038], 0.014)
  b.box(0xb24126, 0.359, 0.803, 0.043, 0.061, 0.027, 0.026)
  f.light(...b.pos(0.346, 0.284), 2.87, 0xffb45f, 0.59)
  const [u, v] = b.pos(0.358, 0.09)
  f.halo(u, 0.97, v, 1.88, 0xff9d47, 0.274)
  f.item(...clip.pos(0, 0.05), '查看归架清点表', 'returns', 2.05)
}
function steps(f, x, z, a) {
  const b = local(f, x, z, a)
  b.hit(0, 0, 0.602, 0.973, 0, false, 0.44)
  for (const s of sides) {
    const u = 0.264 * s
    for (const t of sides) {
      b.box(rail, u, 0.632, 0.252 * t, 0.047, 1.308, 0.068, 0, m.steel, -t * 0.271)
      b.box(ink, u, 0.043, 0.415 * t, 0.077, 0.09, 0.094)
    }
    b.box(0xbe7a2c, u, 1.246, 0, 0.069, 0.163, 0.237)
    b.rod(rail, [u, 0.663, -0.259], [u, 0.599, 0.258], 0.015)
    b.rod(metal, [u, 1.318, 0.045], [u, 1.699, -0.024], 0.023)
  }
  b.rod(ink, [-0.266, 1.699, -0.024], [0.266, 1.699, -0.024], 0.031)
  for (let k = 0; k < 4; k++) {
    const y = 0.298 + k * 0.304,
      v = 0.34 - k * 0.092
    b.box(metal, 0, y, v, 0.526, 0.06, 0.152, 0, m.steel)
    b.box(0xd4a542, 0, y + 0.008, v + 0.078, 0.456, 0.033, 0.006)
    for (let i = 0; i < 3; i++) b.box(0x353833, 0, y + 0.032, v + i * 0.042 - 0.033, 0.461, 0.009, 0.016)
  }
  b.box(rail, 0, 1.282, -0.032, 0.508, 0.049, 0.252)
  b.panel(0, 1.308, -0.041, 0.324, 0.171, 0, 'tab|阅览区专用|4F', -pi / 2)
}

function crossing(f, s) {
  const b = local(f, 16.415 * s, -0.36)
  // Surface-run conduit and suspended emergency lighting above the cross-aisle.
  for (const i of sides) b.rod(metal, [i * 5.952, 3.94, 0], [i * 5.952, 4.324, 0], 0.021)
  b.box(0x4c5754, 0, 3.914, 0, 12.08, 0.154, 0.216, 0, m.steel)
  b.rod(0x823f2b, [-6, 4.031, -0.191], [6, 4.031, -0.191], 0.053)
  for (let j = -2; j <= 2; j++) {
    b.box(rail, j * 2.25, 4.07, -0.071, 0.054, 0.55, 0.393, 0, m.steel)
    b.cyl(0x7c3829, j * 2.25, 3.876, -0.19, 0.032, 0.273)
    b.cyl(rail, j * 2.25, 3.741, -0.19, 0.052, 0.022)
  }
  b.box(metal, 0, 3.469, 0.009, 0.676, 0.386, 0.172)
  for (const i of sides) {
    b.cyl(ink, i * 0.217, 3.734, 0, 0.012, 0.271)
    b.panel(0, 3.474, i * 0.102, 0.61, 0.317, i < 0 ? pi : 0, 'exit|安全出口', 0, true)
  }
  b.box(0x72dca7, 0, 3.262, 0, 0.569, 0.023, 0.128, 0, m.lit)
  f.light(16.415 * s, -0.33, 2.722, 0x7cdbbc, 0.077)
}

// A dust sheet over a short section under repair. Its top runs across
// the shelf, then rolls over the lip and hangs in increasingly deep folds.
function dustSheet() {
  const cols = 38,
    rows = 17
  const geo = new T.PlaneGeometry(1, 1, cols, rows)
  const pos = geo.attributes.position
  for (let j = 0; j <= rows; j++)
    for (let k = 0; k <= cols; k++) {
      const u = k / cols,
        v = Math.max(0, (j - 2) / (rows - 2))
      const fold = Math.sin(31 * u + v * 0.9) + 0.38 * Math.cos(76 * u - v * 0.71)
      const drop = 1.49 + 0.435 * u + 0.077 * Math.sin(11 * u) + 0.049 * fold
      const x = (u - 0.5) * (1.764 + 0.124 * v)
      const y = 2.48 - drop * v - (j >= 2 ? 0.046 : 0.0)
      const z = j === 0 ? -0.256 : j === 1 ? 0.32 : 0.422 + (0.022 + 0.046 * v) * fold
      pos.setXYZ(j * (cols + 1) + k, x, y, z)
    }
  geo.computeVertexNormals()
  return geo
}
const clothCover = dustSheet()
function coveredShelf(f, x, z, a) {
  const b = local(f, x, z, a)
  b.piece(clothCover, 0xb9b3a3, 0, 0, 0, 1, 1, 1, 0, m.carpet)
  for (const s of sides) {
    b.box(ink, 0.618 * s, 2.478, 0.103, 0.072, 0.048, 0.448)
    b.box(0x954339, 0.618 * s, 2.425, 0.361, 0.073, 0.118, 0.091)
  }
  b.panel(
    -0.18,
    1.647,
    0.502,
    0.319,
    0.425,
    0,
    'card|整理中|合订过刊/请勿抽取/阅后请放回书车|资料室',
    0,
    false,
    -0.067,
  )
  b.box(0xae633b, -0.192, 1.851, 0.51, 0.171, 0.039, 0.017)
  b.hit(0, 0.416, 1.794, 0.112, 0, false, 0.17)
}
function fallen(b, title, index) {
  const open = index === 1 || index === 3
  const w = open ? 0.422 : 0.212
  const color = [0x254c51, 0x664032, 0x523b37, 0x3b485d, 0xc8b083, 0x3b485d][index]
  b.contact(0, 0, 0, w, 0.291)
  b.box(color, 0, 0.009, 0, w, 0.014, 0.293, 0, m.cloth)
  if (!open) {
    b.box(page, 0, 0.034, 0, w - 0.008, 0.039, 0.28, 0, m.pages)
    b.box(color, -0.101, 0.033, 0, 0.011, 0.051, 0.292, 0, m.cloth)
    b.box(color, 0, 0.057, 0, w, 0.007, 0.293, 0, m.cloth)
    b.panel(0, 0.062, 0, w, 0.293, 0, 'volume|' + title + '|' + [0, 0, 1, 0, 2, 3][index], -pi / 2)
  } else {
    for (const s of sides) {
      const roll = -0.098 * s
      b.box(page, s * 0.104, 0.039, 0, 0.204, 0.034, 0.28, 0, m.pages, 0, roll)
      b.panel(
        s * 0.106,
        0.058,
        0,
        0.207,
        0.28,
        -pi / 2,
        'page|' + (s < 0 ? 0 : 1),
        -pi / 2 + roll,
        false,
        pi / 2,
      )
    }
    b.box(0x9a412b, 0.017, 0.036, 0.16, 0.023, 0.005, 0.148, 0.087, 0, 0.261)
  }
}

export function lateReturns(f) {
  for (const s of sides) crossing(f, s)
  returns(f, 17.565, -1.109, pi + 0.162)
  steps(f, -13.408, -6.38, -pi / 2)
  steps(f, 22.97, 5.89, -pi / 2)
  coveredShelf(f, -15.241, -4.12, pi / 2)
  coveredShelf(f, 22.0435, 3.284, -pi / 2)
  coveredShelf(f, -7.52, 18.65, pi)
  // The open book is directly below the two empty bays. Only the last
  // one has slid across the walking line. All lie clear of the caster wheels.
  const dropped = [
    [17.357, -7.985, 2.959, '环境工程'],
    [17.11, -7.647, 2.53, '生态修复'],
    [17.388, -7.252, -1.4, '水质监测'],
    [16.946, -6.99, 2.84, '海洋环境'],
    [17.18, -6.603, 0.446, '环境规划'],
    [16.207, -7.153, 2.658, '环境化学'],
  ]
  for (const [j, [x, z, a, title]] of dropped.entries()) {
    fallen(local(f, x, z, a), title, j)
    f.shade(x, z, 0.181, 0.257, a, 0.59)
  }
  f.panel(16.79, 0.008, -7.438, 0.112, 0.208, 2.871, 'slip', -pi / 2)
  f.panel(17.242, 0.013, -6.243, 0.084, 0.097, -0.41, 'pin|0', -pi / 2)
  f.item(16.79, -7.438, '查看书旁的还书凭条', 'slip', 1.44)
  // The floor beyond the gap and the shelf itself have different colour
  // temperatures, so the gap still reads when the torch is off.
  f.light(19.319, -7.69, 1.919, 0xacdeec, 0.66, 1.61)
  // Reflected light from the next aisle falls through two empty tiers.
  // Leave a narrow band in shadow directly below their dividing shelf.
  f.light(16.977, -7.998, 2.631, 0x9ad9db, 0.432, 0.69, (dx, dz) => {
    const span = Math.min(
      0.57 - Math.abs(dz - 0.35 * dx),
      0.646 - Math.abs(dx),
      Math.abs(dx + 0.06) - 0.05,
    )
    return T.MathUtils.smoothstep(span, -0.079, 0.095)
  })
  f.light(16.87, -7.319, 1.752, 0xd4b27a, 0.073)
  for (const x of [15.241, 17.962]) f.light(x, -10.96, 1.972, 0x80bbbc, 0.086, 1.167)
  f.light(-13.633, -7.104, 2.718, amber, 0.34)
  f.light(22.79, 5.89, 2.93, blue, 0.28)
}
