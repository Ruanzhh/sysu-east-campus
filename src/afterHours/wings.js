import { finish as m } from './light.js'
import { archiveRack, lateReturns } from './stacks.js'
import { activity, seminarDetails, seminarHall } from './seminar.js'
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
  drink,
  table,
  shelf,
  plant,
  trolley,
  extinguisher,
} from './fittings.js'

// Room ranges follow the guide. Locations and which numbers belong to each
// size class are staging choices. In particular 311 is not a bookable room.
const large = [305, 307, 313, 317, 326, 406, 409, 412, 420, 425]
const groups = [310, 323, 421]
function use(id) {
  if (id === 311) return '用户培训室'
  if (id === 417) return '会议室'
  if (groups.includes(id)) return '小组研讨室'
  return large.includes(id) ? '大研讨室' : '小研讨室'
}
function slidingDoor(f, b, id, u, a) {
  const [x, z] = b.pos(u, 0),
    travel = 1.399
  const door = { x, z, id, open: false, t: 0 }
  door.move = f.slide(Math.cos(a) * travel, -Math.sin(a) * travel, () => {
    b.box(0x765034, u, 0.613, 0.044, 1.392, 1.226, 0.121, 0, m.oak)
    for (const s of sides) {
      b.box(0x765034, u + s * 0.578, 1.784, 0.044, 0.231, 1.128, 0.121, 0, m.oak)
      b.box(rail, u - 0.493, 1.135, s * 0.113 + 0.05, 0.052, 0.394, 0.04, 0, m.steel)
    }
    b.box(0x765034, u, 2.411, 0.044, 1.392, 0.21, 0.121, 0, m.oak)
    b.box(0x86a69a, u, 1.766, 0.038, 0.941, 1.11, 0.032, 0, m.glass)
    door.leaf = b.hit(u, 0.048, 1.381, 0.126, 0, true, 0)
    return door.leaf
  })
  f.doors.push(door)
  f.item(x, z, '推开 ' + id + ' 室的门', door, 2.42)
  return door
}
function seminar(f, x, z, a, width, id) {
  const b = local(f, x, z, a)
  const size = use(id)
  const mode = f.i === 2 ? activity(id) : null
  const half = width / 2,
    door = -half + 1.091
  const right = door + 0.717,
    window = right + 1.077
  const recess = half - window
  // Office glazing sits above the timber dado. A side light above the door
  // shows whether the reservation has ended even from across the gallery.
  for (const j of [-half, half]) {
    b.box(0x9aa398, j, 2.17, -4.12, 0.125, 4.338, 8.13, 0, m.plaster)
    b.box(felt, j, 0.141, -4.12, 0.174, 0.28, 8.121)
    b.hit(j, -4.12, 0.149, 8.16, 0, true)
  }
  b.box(0xb9b8a9, 0, 3.523, 0, width, 1.623, 0.238, 0, m.plaster)
  b.box(0x32413f, 0, 2.619, 0, width, 0.217, 0.243)
  for (const [left, right] of [
    [-half, door - 0.699],
    [door + 0.699, window],
  ]) {
    const centre = (left + right) / 2
    b.box(felt, centre, 1.27, -0.109, right - left, 2.54, 0.154, 0, m.steel)
    b.hit(centre, -0.1, right - left, 0.158, 0, true)
  }
  b.box(0x526961, window + recess / 2, 0.47, -0.111, recess, 0.94, 0.158)
  b.box(0x8ebebb, window + recess / 2, 1.724, -0.141, recess, 1.574, 0.035, 0, m.glass)
  b.hit(window + recess / 2, -0.14, recess, 0.126, 0, true)
  for (let k = 0; k < Math.ceil(recess / 1.34); k++)
    b.box(metal, window + (recess * k) / Math.ceil(recess / 1.34), 1.735, -0.127, 0.055, 1.62, 0.084)
  b.box(rail, window + recess / 2, 0.952, -0.124, recess, 0.062, 0.168, 0, m.steel)
  b.box(0xc5c6b1, window + recess / 2, 1.431, -0.11, recess, 0.048, 0.031)
  if (id % 3 !== 2 && id !== 317 && id !== 323) {
    const length = 0.28 + (id % 5) * 0.186
    b.box(rail, window + recess / 2, 2.495, -0.263, recess, 0.113, 0.136)
    b.box(
      0x848e84,
      window + recess / 2,
      2.47 - length * 0.5,
      -0.239,
      recess - 0.064,
      length,
      0.03,
      0,
      m.carpet,
    )
    b.box(metal, window + recess / 2, 2.47 - length, -0.24, recess - 0.048, 0.04, 0.05)
    b.box(ink, window + 0.09, 1.928, -0.296, 0.012, 1.1, 0.012)
  }
  const entrance = slidingDoor(f, b, id, door, a)
  const lit = id === 311 || id === 317 || id === 415
  b.panel(
    door,
    2.966,
    0.129,
    1.769,
    0.493,
    0,
    'plate|' +
      id +
      '|' +
      size +
      '|' +
      (id === 311 ? 'TRAINING ROOM' : id === 417 ? 'MEETING ROOM' : 'SEMINAR ROOM'),
  )
  b.box(ink, right + 0.45, 1.382, 0.132, 0.233, 0.379, 0.067)
  b.box(lit ? 0x77f2a4 : 0xeb6446, right + 0.45, 1.453, 0.176, 0.167, 0.05, 0.03, 0, m.lit)
  b.box(ink, 0, 0.019, -4.166, width - 0.09, 0.038, 7.925, 0, m.carpet)
  for (const j of sides) b.box(0xa49b83, 0, 0.043, j > 0 ? -7.64 : -0.774, width - 0.67, 0.012, 0.039)
  const [X, Z] = b.pos(0, -4.282)
  const w =
    size === '小研讨室'
      ? mode === 'studio'
        ? 3.57
        : mode === 'project'
          ? 2.532
          : 1.82
      : Math.min(4.43, width - 1.744)
  strip(
    f,
    X,
    Z,
    Math.min(3.08, width - 0.53),
    lit ? blue : amber,
    id === 317 ? 0.095 : lit ? 0.49 : id % 7 ? 0 : 0.13,
    a,
  )
  if (id === 311) {
    b.box(ink, 0, 2.29, -7.582, 6.123, 2.848, 0.136)
    b.panel(0, 2.29, -7.5, 5.944, 2.657, 0, 'monitor|用户培训室|图书馆资源检索  /  课程结束', 0, true)
    for (const v of [-2.97, -5.02])
      for (const j of sides) {
        table(f, ...b.pos(j * 1.792, v), 2.628, a, 'pc')
      }
    b.box(oak, 2.54, 0.532, -6.44, 1.02, 1.064, 0.838, 0, m.oak)
    b.panel(2.5, 1.072, -6.33, 0.31, 0.4, 0.18, 'card|培训签到册| / / / / / |311', -pi / 2)
    b.box(ink, 2.77, 1.077, -6.29, 0.014, 0.014, 0.185, 0.29)
    b.hit(2.54, -6.44, 1.02, 0.84)
    f.item(...b.pos(2.54, -5.98), '查阅培训签到册', 'training')
    f.mark(X, Z, '311 培训室')
  } else {
    const fabric = { studio: 0x5b5f51, project: 0x465e6a, revision: 0x804534, reading: 0x645247 }[mode]
    table(f, X, Z, w, a, mode ? 'workshop' : 'seminar', fabric)
    if (id === 417) {
      b.box(ink, 0, 1.98, -7.684, 4.3, 2.28, 0.18)
      b.panel(0, 1.98, -7.58, 4.114, 2.106, 0, 'monitor|会议已结束|音频已断开', 0, true)
      b.box(metal, 0, 3.191, -7.671, 0.387, 0.147, 0.2)
      b.box(ink, 0, 3.19, -7.547, 0.128, 0.111, 0.07)
    } else {
      b.box(rail, 0, 1.639, -7.722, 3.643, 1.547, 0.09, 0, m.steel)
      b.box(porcelain, 0, 1.649, -7.644, 3.502, 1.415, 0.057)
      const board = mode
        ? {
            studio: 'studio',
            project: 'flow',
            revision: 'week',
            reading: 'graph',
            interview: 'interview',
          }[mode]
        : ['week', 'flow', 'graph', 'interview'][id % 4]
      if (id % 7 !== 0) b.panel(0, 1.649, -7.611, 3.493, 1.405, 0, 'board|' + board)
      b.box(rail, 0, 0.892, -7.592, 3.45, 0.055, 0.123, 0, m.steel)
      b.box(ink, -0.93, 0.946, -7.577, 0.156, 0.05, 0.069)
      for (let t = 0; t < 3; t++) {
        b.box([ink, 0x8e3024, 0x214078][t], 0.64 + t * 0.18, 0.934, -7.562, 0.13, 0.024, 0.023)
      }
      for (let k = 0; k < id % 5; k++) {
        b.box(
          k === 2 ? 0xe2846e : 0xe0c46f,
          1.48 - (k % 2) * 0.209,
          2.112 - Math.floor(k / 2) * 0.218,
          -7.59,
          0.168,
          0.159,
          0.006,
          0,
          0,
          0,
          k * 0.054,
        )
      }
      if (id % 5 === 0)
        b.panel(0.91, 1.76, -7.597, 0.526, 0.644, 0, 'card|周计划|课堂展示/小组分工/修改报告/排练|下周')
    }
    for (const side of sides) {
      const u = side * (half - 0.098)
      for (let k = 0; k < 3; k++) {
        b.box(
          [0x526566, 0x42605b, 0x514f49][id % 3],
          u,
          1.61,
          -2.37 - k * 1.244,
          0.053,
          1.3,
          1.186,
          0,
          m.carpet,
        )
      }
      b.box(porcelain, u, 0.539, -3.414, 0.05, 0.181, 0.354)
      for (const dz of [-0.07, 0.07])
        b.box(ink, u - side * 0.03, 0.539, -3.414 + dz, 0.018, 0.052, 0.046)
    }
    if (f.i === 3 && id % 4 === 1) {
      b.box(0x737e81, 0, 0.801, -4.41, 0.462, 0.024, 0.336, 0, m.steel)
      b.box(0x242927, 0, 0.815, -4.481, 0.427, 0.009, 0.153)
      b.box(ink, 0, 0.96, -4.597, 0.46, 0.31, 0.025, 0, 0, -0.167)
      b.box(0x30464d, 0, 0.96, -4.58, 0.439, 0.28, 0.009, 0, 0, -0.167)
    }
    if (id % 3 === 1 && mode !== 'studio') plant(f, ...b.pos(half - 0.622, -6.614))
  }
  if (mode) f.closeUp(() => seminarDetails(f, b, id, half, window, door, w, mode))
  if (id === 310) f.mark(X, Z, '310')
  if (id === 317) {
    f.item(...b.pos(0, -2.91), '查看预约记录', 'booking')
    f.events.push({ type: 'booking', x, z: z - 3.1, entrance, half, glassStart: x + window })
    f.mark(X, Z, '317')
  }
}
function studyRooms(f) {
  const base = f.i === 2 ? 300 : 400
  for (const s of sides) {
    const n = s < 0 ? 6 : 5,
      w = 33.14 / n
    for (let j = 0; j < n; j++) seminar(f, s * (j + 0.5) * w, -18.32, 0, w, base + (s < 0 ? 5 : 17) + j)
    let front = -15.75
    for (let j = 0; j < 6; j++) {
      const span = j === 0 ? 8.2 : 5.862
      seminar(f, 25.75 * s, front + span / 2, (-s * pi) / 2, span, base + (s < 0 ? 11 : 22) + j)
      front += span
    }
    for (let j = 0; j < 6; j++) {
      const z = -14.051 + j * 4.816
      strip(f, s * 23.385, z, 2.13, blue, j % 2 === 1 ? 0.21 : 0, pi / 2)
    }
    for (const j of [4.831, 14.41, 23.487]) {
      const dead = j === (s > 0 ? 4.831 : 14.41)
      strip(f, s * j, -16.221, 2.863, 0x98d3cd, dead ? 0 : 0.276)
    }
    const list = s < 0 ? '05 – ' + (base + 16) : '17 – ' + (base + 27)
    blade(f, s * 16.3, -14.56, 3.131, 5.126, '研 讨 室   ' + base / 100 + list, 'SEMINAR ROOMS', 0, true)
  }
  f.mark(0, -19.677, '研讨室')
}
function third(f) {
  seminarHall(f)
  // Glazed rooms surround the open stacks. Clear sightlines run from
  // the west training room to the glazed doors east of the well.
  for (const s of sides) {
    for (let row = 0; row < 5; row++) {
      const z = -10.74 + row * 4.532
      const letter = (s < 0 ? ['A', 'B', 'C', 'D', 'E – F'] : ['G', 'H', 'I', 'J', 'K'])[row]
      shelf(f, 16.67 * s, z, 0, letter, '中文图书', 5.87, true)
      if (row % 2 === 0) strip(f, 16.54 * s, z + 1.21, 2.53, blue, 0.275)
    }
    blade(
      f,
      s * 16.957,
      -2.96,
      2.925,
      4.167,
      s < 0 ? '中文图书   A – F' : '中文图书   G – K',
      'CHINESE BOOKS',
      (-s * pi) / 2,
    )
    f.mark(s * 16.5, -3, s < 0 ? '中文 A–F' : '中文 G–K')
    table(f, s * 6.82, 14.42, 5.391)
    table(f, s * 6.82, 19.82, 5.391)
    strip(f, s * 6.6, 14, 3.507, amber, 0.42)
    strip(f, s * 6.6, 19.39, 3.507, blue, 0.36)
    shelf(f, s * 5.5, -10.278, 0, 'D', '专题', 4.57, true)
    strip(f, s * 5.5, -10.9, 3.036, amber, 0.55)
    plant(f, 11.39 * s, 20.214)
  }
  blade(f, 0, -8.863, 3.286, 6.73, '党史党建专题文献区', 'SPECIAL COLLECTIONS', pi, true)
  f.mark(0, -9.43, '专题文献')
  trolley(f, 11.5, -6.117, -0.29)
  extinguisher(f, -11.8, 22.59, pi)
}
function fourth(f) {
  // The two rows break at the middle and ends. Leave a continuous aisle
  // on both sides of each row, especially the paths to the lift and stairs.
  for (const s of sides) {
    for (let col = 0; col < 4; col++) {
      const x = s * (12.52 + col * 2.721)
      const cat = (s < 0 ? ['A–F', 'G–M', 'N–S', 'T–Z'] : ['T', 'U', 'V–X', 'Z'])[col]
      for (const z of [-8.4, -3.851, 3.31, 7.865]) {
        archiveRack(f, x, z, pi / 2, cat, s < 0 ? '外文图书' : '中文图书', 4.39)
      }
      const north = s > 0 ? [0.113, 0, 0.307, 0] : [0.142, 0, 0.19, 0.219]
      strip(f, x + 1.21 * s, -5.81, 3.057, 0x9eced0, north[col], pi / 2)
      strip(f, x + 1.21 * s, 4.733, 2.856, amber, col === 2 ? 0.172 : 0, pi / 2)
    }
    for (const z of [14.337, 18.65])
      archiveRack(f, 7.52 * s, z, 0, s < 0 ? 'N–S' : 'T–Z', '中文图书', 6.895)
    blade(
      f,
      s * 17,
      -11.72,
      2.983,
      4.164,
      s < 0 ? '外文图书    A – Z' : '中文图书    T – Z',
      'OPEN STACKS',
      pi,
      true,
    )
    f.mark(s * 16.633, -4.912, s < 0 ? '外文书架' : '中文书架')
    // Vitrines at the north rail.
    const b = local(f, s * 4.5, -8.57)
    b.box(0x5a4133, 0, 0.423, 0, 5.27, 0.846, 0.946, 0, m.oak)
    b.box(porcelain, 0, 0.891, 0, 5.283, 0.078, 0.991)
    b.box(0x89a7a7, 0, 1.2, 0, 5.27, 0.583, 0.943, 0, m.glass)
    b.hit(0, 0, 5.314, 0.965)
    for (let k = -5; k <= 5; k++) {
      const [x, z] = b.pos(k * 0.43, 0)
      book(f, x, 0.933, z, -pi + 0.105 * k, '学人文库')
    }
    strip(f, 4.5 * s, -8.72, 4.27, amber, 0.46)
    table(f, 6.35 * s, 21.465, 3.773)
  }
  blade(f, 0, -8.78, 2.892, 5.186, '学 人 文 库', 'SCHOLARS’ COLLECTION', pi, true)
  f.item(2.676, -9.123, '查看展柜里的书签', 'bookmark')
  f.mark(0, -8.729, '学人文库')
  trolley(f, -6.893, -12.92, 0.444)
  lateReturns(f)
  f.events.push({ type: 'stacks', x: 16.5, z: -2.8 })
}
function studyCorner(f) {
  // The fictional desk is separated from the documented special collections.
  const x = -25.35,
    z = 5.22
  const b = local(f, x, z, pi)
  f.box(0x693933, x, 0.024, z, 7.4, 0.048, 6.655, 0, m.carpet)
  for (const s of sides) {
    f.box(0xb39565, x + s * 3.45, 0.051, z, 0.04, 0.01, 6.31)
    f.box(0xb39565, x, 0.051, z + s * 3.141, 6.9, 0.01, 0.042)
  }
  b.box(0x70452f, 0, 0.822, 0, 3.012, 0.102, 1.368, 0, m.oak)
  b.hit(0, 0, 3.012, 1.366)
  for (const s of sides) {
    b.box(0x62412f, s * 1.072, 0.419, -0.04, 0.718, 0.791, 1.136, 0, m.oak)
    for (let k = 0; k < 3; k++) {
      b.box(oak, s * 1.072, 0.234 + k * 0.223, 0.547, 0.681, 0.209, 0.04, 0, m.oak)
      b.box(0xb99b60, s * 1.072, 0.236 + k * 0.223, 0.591, 0.231, 0.032, 0.047, 0, m.steel)
    }
  }
  b.box(felt, 0, 0.89, 0.193, 1.36, 0.037, 0.742)
  b.box(0x502918, 0, 0.94, 0.229, 0.918, 0.05, 0.65, 0.083, m.oak)
  b.panel(-0.217, 0.972, 0.229, 0.429, 0.613, 0.083, 'calendar', -pi / 2)
  b.panel(
    0.216,
    0.972,
    0.205,
    0.423,
    0.617,
    0.083,
    'card|下次见面|去操场走走/吃一次宵夜/一起拍毕业照/ / / |改天',
    -pi / 2,
  )
  b.box(ink, 0.59, 0.924, 0.239, 0.019, 0.024, 0.309, -0.27)
  b.cyl(brassInk, 0.92, 0.923, -0.289, 0.203, 0.091, m.steel)
  b.cyl(brassInk, 0.92, 1.143, -0.289, 0.026, 0.429, m.steel)
  for (const j of sides) {
    b.box(brassInk, 0.92 + j * 0.182, 1.37, -0.282, 0.024, 0.276, 0.025, 0, m.steel)
    b.box(brassInk, 0.92 + j * 0.108, 1.291, -0.282, 0.195, 0.027, 0.021, 0, m.steel)
  }
  b.box(0x125236, 0.92, 1.563, -0.28, 0.514, 0.212, 0.29, 0, m.steel)
  b.box(0x689966, 0.92, 1.525, -0.281, 0.508, 0.096, 0.342, 0, m.steel)
  b.box(0xffedb2, 0.92, 1.45, -0.28, 0.486, 0.027, 0.298, 0, m.lit)
  f.halo(x - 0.92, 1.444, z + 0.214, 1.993, 0xffd18f, 0.4)
  for (let k = 0; k < 4; k++)
    book(
      f,
      x + 1.019,
      0.878 + k * 0.052,
      z + 0.134,
      0.34 + k * 0.134,
      ['时间简史', '社会心理学', '应用统计', '图书馆学'][k],
    )
  drink(f, x + 1.2, 0.873, z - 0.376, 0x783832)
  chair(f, x + 1.47, z - 1.533, -0.786, 0x765442)
  f.hit(x + 1.47, z - 1.533, 0.489, 0.548, -0.786)
  f.light(x - 0.92, z + 0.061, 3.45, 0xffbc64, 0.982)
  f.light(x + 0.86, z, 2.99, amber, 0.46)
  f.mark(x, z, '旧书桌')
  f.item(x, z - 0.681, '翻开桌上的计划本', 'calendar')
  f.events.push({ type: 'paper', x, z })
  plant(f, -31.514, 8.036)
  for (let j = 0; j < 7; j++) {
    const u = -32 + j * 2.436
    shelf(f, u, 9.676, 0, '', '', 2.389)
  }
  for (let j = 0; j < 3; j++) shelf(f, -18.163, 1.73 + 2.635 * j, pi / 2, '', '', 2.576)
}
const brassInk = 0xa48446
function fifth(f) {
  const { box, panel, hit } = f
  // The handbook gives the collections, not the precise room boundaries.
  // Keep the east gallery shallow instead of adding fictitious offices.
  for (const x of [-29.775, -26.924, -24.073, -21.22, -18.37, -15.52]) {
    for (const z of [-21.78, -17.104, -9.65, -4.976]) {
      shelf(f, x, z, pi / 2, 'Z', '合订本', 4.556)
    }
    strip(f, x + 1.275, -11.72, 3.41, amber, Math.round(x) % 2 ? 0.33 : 0.041, pi / 2)
  }
  blade(f, -16.78, -12.97, 2.976, 4.66, '喜乐斯藏书', 'SPECIAL COLLECTIONS', pi / 2, true)
  f.mark(-23, -16, '专藏与期刊')
  for (const x of [-7.67, 0, 7.67]) {
    const b = local(f, x, -23.01)
    b.box(0x553826, 0, 1.933, 0, 7.646, 3.866, 0.764, 0, m.oak)
    b.hit(0, 0, 7.679, 0.894, 0, true)
    for (let k = -2; k <= 2; k++) {
      b.panel(k * 1.481, 1.955, 0.403, 1.368, 2.798, 0, 'shelves|' + (k + 2))
      b.box(0x87a5a3, k * 1.481, 1.956, 0.45, 1.356, 2.826, 0.021, 0, m.glass)
      b.box(brassInk, k * 1.481 + 0.533, 1.451, 0.482, 0.055, 0.26, 0.054, 0, m.steel)
    }
    strip(f, x, -21.871, 4.376, amber, 0.46)
    b.box(0x583623, 0, 0.475, 3.63, 4.871, 0.95, 1.146, 0, m.oak)
    b.box(0x89abac, 0, 1.286, 3.63, 4.833, 0.677, 1.081, 0, m.glass)
    b.hit(0, 3.63, 4.878, 1.139)
    for (let i = -3; i <= 3; i++)
      book(f, x + i * 0.595, 0.955, -19.42, i * 0.123, '学术文集', i % 2 === 0)
    f.light(x, -19.3, 4.28, amber, 0.37)
  }
  blade(f, 0, -17.34, 2.724, 4.62, '夏 书 章 专 藏', 'SPECIAL COLLECTIONS', 0, true)
  f.mark(0, -19.51, '夏书章专藏')
  f.wall(25, -1, 1.223, 34.2, 0x726356)
  // A shallow window-side reading gallery behind timber screens.
  for (let j = 0; j < 55; j++) {
    box(oak, 24.301, 2.152, -17.1 + j * 0.603, 0.345, 4.309, 0.182, 0, m.oak)
  }
  panel(24.102, 1.796, -1.3, 4.773, 0.774, -pi / 2, 'brass|专 藏 阅 览 区|SPECIAL COLLECTIONS')
  for (let j = 0; j < 7; j++) {
    const z = -14.41 + j * 4.559
    table(f, 29.397, z, 4.1)
    strip(f, 29.568, z, 3.26, amber, j % 2 === 0 ? 0.299 : 0)
    if (j < 5) {
      table(f, 16.813, z, 4.133)
      strip(f, 16.613, z, 3.343, amber, j === 1 ? 0.513 : 0.063)
    }
  }
  for (const s of sides) {
    table(f, s * 6.424, 16.367, 4.318)
    strip(f, s * 6.424, 16.23, 3.971, amber, 0.431)
    plant(f, s * 9.761, 20.814)
  }
  f.mark(16.7, -0.14, '阅览区')
  studyCorner(f)
}
export function upperRooms(f) {
  if (f.i === 4) fifth(f)
  else {
    studyRooms(f)
    if (f.i === 2) third(f)
    else fourth(f)
  }
  for (const s of sides) {
    f.box(0x244b46, s * 10.713, 2.144, 10.036, 0.644, 4.289, 0.644)
    f.hit(s * 10.713, 10.036, 0.65, 0.65)
    f.panel(
      s * 10.713,
      1.903,
      9.702,
      0.611,
      0.969,
      pi,
      'floor|' + (f.i + 1) + '|' + (s < 0 ? '西区' : '东区'),
      0,
      true,
    )
  }
}
