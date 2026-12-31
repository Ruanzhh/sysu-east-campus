import { resident, lifeView } from './campusLife.js'
import { chair, tumbler, softPanel } from './furnishings.js'
import { box, clamp, grade, max, min, pi, placement, sign, cube, mesh, white } from './engine.js'
import { barrier, buildingPlan, buildFloors, zone, viewpoint, partition } from './indoorPlan.js'
import { businessSchool } from './campusSites.js'
import {
  desk,
  stair,
  stairsFor,
  shelf,
  planter,
  lamp,
  windowLight,
  liftDoors,
  floorPlate,
  wallWithDoors,
  iron,
  ivory,
  oak,
} from './indoorKit.js'

const accents = {
  [businessSchool]: 0x184675,
  超算中心: 0x145f81,
  传播与设计学院: 0xa74536,
  信息管理学院: 0x205552,
  政治与公共事务管理学院: 0x46517b,
}
// Room numbers, uses and capacities from the 2026 public room schedule.
// The ordering along the corridor and the furniture layout are estimates.
const managementRooms = [
  ['116 办公室', '119 学生活动室'],
  ['228 阶梯课室', '230 阶梯课室', '229 小报告厅'],
  [
    '302 会议室',
    '365 会议室',
    '363 会议室',
    ...['358A', '358B', '358C', '358D', '315', '317', '319', '321'].map((id) => id + ' 讨论室'),
  ],
  [],
  ['501 会议室', '502 会议室', '525 讨论室', '527 讨论室'],
  ['601 会议室', '602 会议室', '621 讨论室', '623 讨论室'],
]
function use(name, i, n) {
  if (name === businessSchool) {
    return managementRooms[i][n] ?? ['研讨室', '自习室', '资料室', '计算机室'][(i + n) % 4]
  }
  if (name === '超算中心') return ['科技展厅', '超算机房', '计算机室', '研讨室', '会议室'][i]
  if (name === '传播与设计学院') return ['作品展厅', '设计工作室', '计算机室', '研讨室'][i]
  if (name === '信息管理学院') {
    if (!i)
      return [
        'B103 学工办',
        '学生活动室',
        'B101 信管文库',
        '自习室',
        'B102 学院办',
        '资料室',
        '研讨室',
        '自习室',
      ][n]
    return ['资料室', '计算机室', '研讨室', '会议室'][(i + n) % 4]
  }
  if (name.includes('公共事务')) return ['会议室', '资料室', '研讨室', '研讨室'][(i + n) % 4]
  const lab = name.startsWith('兰园')
  return ['自习室', lab ? '实验教学室' : '资料室', '研讨室', '计算机室'][(n + i) % 4]
}
function racks(f, x, z, w) {
  const count = Math.max(2, Math.round(w / 1.17)),
    span = w / count
  barrier(f, x, z, w, 1.02, 2.26)
  for (let i = 0; i < count; i++) {
    const X = x + (i - (count - 1) / 2) * span
    box(0x244561, X, 1.11, z, span - 0.02, 2.22, 1.02)
    box(0x265e8c, X, 1.1, z, span - 0.08, 2.11, 1.06)
    for (const j of [-1, 1]) {
      box(0x80cbe3, X, 0.34 + j * 0.08, z, span, 0.095, 1.08)
      box(0x74f7c8, X + 0.29, 1.92, z + j * 0.54, 0.08, 0.12, 0.024)
    }
    box(0x1c3550, X, 1.24, z, span * 0.65, 0.85, 1.084)
  }
  box(0x80b8c6, x, f.height - 0.51, z, w, 0.19, 0.37)
}
function exhibit(f, x, z, w, seed) {
  const colors = [0xcf643d, 0x254d60, 0xcb9f57, 0x217875]
  barrier(f, x, z, 2.18, 1.58, 2)
  box(white, x, 0.38, z, 2.18, 0.76, 1.58)
  mesh(cube, colors[seed % 4], x, 1.24, z, 0.79, 0.79, 0.79, 0.62, 0.56, 0.36)
  mesh(cube, colors[(seed + 1) % 4], x, 1.91, z, 0.49, 0.49, 0.49, 0.83, -0.25, 0.41)
  for (const side of [-1, 1]) {
    const X = x + side * w * 0.38
    partition(f, ivory, X, z, 0.16, 2.72)
    for (const j of [-1, 1]) {
      box(0x744d34, X + j * 0.1, 1.67, z, 0.07, 1.94, 1.58)
      box(white, X + j * 0.15, 1.67, z, 0.06, 1.77, 1.44)
      for (let k = -1; k <= 1; k++)
        box(colors[(seed + k + 1) % 4], X + j * 0.19, 1.63 + k * 0.45, z + 0.18 * k, 0.04, 0.39, 0.98)
    }
  }
}
function lab(f, x, z, w) {
  partition(f, 0x72989b, x, z, w, 1.26, 0.87)
  box(0xe5e8df, x, 0.93, z, w + 0.08, 0.13, 1.36)
  box(iron, x, 1.31, z, w - 0.23, 0.076, 0.38)
  for (const j of [-1, 1]) {
    box(ivory, x + j * (w * 0.5 - 0.22), 1.21, z, 0.12, 0.51, 0.39)
    box(0x3b8496, x + j * w * 0.25, 1.12, z - 0.35, 0.23, 0.28, 0.18)
    box(0x9bb9bd, x + j * w * 0.17, 1.48, z, 0.2, 0.24, 0.22)
  }
}
// The B101 photograph shows books displayed face-out, pale wood shelves,
// a fabric-covered long table and blue drapes along one wall.
function archive(f, x, z, w, d) {
  const half = w / 2
  for (const side of [-1, 1]) {
    const X = x + side * (half - 0.68)
    if (side === -1) {
      barrier(f, X, z, 0.74, d - 1.12, 3.13)
      box(0xb99866, X, 1.61, z, 0.49, 3.22, d - 1.11)
      for (let j = 0; j < 6; j++) {
        const y = 0.35 + j * 0.51
        box(0xd4b880, X, y, z, 0.76, 0.059, d - 1.08)
        for (let k = -8; k <= 8; k++) {
          const Z = z + k * 0.796
          mesh(
            cube,
            [0x879888, 0xf8f2de, 0x7399bb, 0xf2c995][(j + 8 + k) % 4],
            X + 0.21,
            y + 0.209,
            Z,
            0.117,
            0.354,
            0.264,
            0,
            0,
            0.22,
          )
        }
      }
    } else {
      for (let j = -16; j <= 16; j++)
        box(j % 2 ? 0x495e77 : 0x6d879c, X + (j % 2) * 0.058, 1.88, z + j * 0.425, 0.17, 3.38, 0.5)
      box(0xcfad6b, X - 0.21, 1.91, z, 0.18, 3.65, 2.39)
      sign('信管文库', X - 0.34, 2.21, z, 2.26, 0.68, -pi / 2, '#ebd190', '#185074')
    }
    for (let k = -4; k <= 4; k++) {
      const Z = z + k * 0.88
      chair(x + side * 1.58, 0, Z, (side * pi) / 2, 0xaf9357, iron, true, 1.17, 1.13)
      box(ivory, x + side * 0.86, 0.84, Z, 0.44, 0.032, 0.33)
      box(0x43724c, x + side * 0.75, 0.862, Z, 0.027, 0.016, 0.29)
    }
    shelf(f, x + side * 2.74, z - d / 2 + 0.61, 5.42, 7, side + 2)
  }
  partition(f, 0x2c8759, x, z, 2.49, 8.93, 0.81)
  barrier(f, x, z, 3.87, 8.98, 1.26)
  for (let k = -1; k <= 1; k++) {
    const Z = z + 4.12 * k
    lamp(f, x, Z, w - 3.41, 2.91)
    box(oak, x, f.height - 0.35, Z + 1.55, w - 0.15, 0.126, 0.135)
  }
}
function furnish(f, x, z, w, d, room, seed, tour) {
  const count = max(1, Math.floor(d / 5.3)),
    span = d / count
  for (let n = 0; n < count; n++) {
    const Z = z + span * (n + 0.5 - count / 2)
    lamp(f, x, Z, min(4.5, w * 0.45), 0.72)
    if (room === '超算机房') {
      racks(f, x, Z, w - 5.14)
    } else if (room.endsWith('展厅')) {
      exhibit(f, x, Z, w, n + seed)
    } else if (room.endsWith('会议室') || room.endsWith('讨论室') || room === '研讨室') {
      const width = min(5.2, w - 5.32)
      desk(f, x, Z, width, false, true)
      const seat = x + (width < 2 ? 0 : (n % 2 ? -1 : 1) * width * 0.26)
      resident('discuss', seat, Z + 0.895, pi)
      resident('discuss', seat, Z - 0.895, 0)
    } else {
      for (const j of [-1, 1]) {
        const X = x + j * w * 0.245,
          W = min(4, w * 0.5 - 2.48)
        if (room === '资料室') shelf(f, X, Z, W, 5, seed)
        else if (room === '实验教学室') {
          lab(f, X, Z, W)
          const aide = j < 0 && n === 0
          resident(aide ? 'lab' : 'record', X - j * 0.62, Z + 1.13, pi)
          if (aide || n % 2) resident('record', X + j * 0.54, Z - 1.16, 0)
          if (aide && tour) lifeView('兰园实验课', X + 2.77, Z - 0.25, -0.85, 1, 0.105)
        } else {
          const pc = room === '计算机室' || room === '设计工作室'
          desk(f, X, Z, W, pc, true)
          if (pc || (n + seed + (j > 0 ? 1 : 0)) % 3)
            resident(pc ? 'pc' : 'read', X + (W < 2 ? 0 : j * W * 0.26), Z + 0.895, pi)
        }
      }
    }
  }
}
// Room 602: 10 + 7 places on each half of a hollow rectangle. The inner
// opening is enclosed, so the table and chairs can share one obstacle.
function managementMeeting(p, f, x, z, w, d) {
  const rear = p.d - 0.87,
    ceiling = f.height - 0.26
  box(0xf6f4ec, x, 2.11, rear + 0.1, w - 0.21, 2.86, 0.16)
  for (const s of [-1, 1]) {
    const side = x + s * (w / 2 - 0.22)
    windowLight(0xc7ddd9, x + s * 4.83, 2.23, rear - 0.02, 4.34, 1.73, 0.12)
    for (let i = 0; i < 5; i++)
      box(0x196c68, x + s * (2.69 + i * 1.07), 2.23, rear - 0.12, 0.097, 1.78, 0.094)
    box(0xe2d1c3, side, 1.79, z, 0.15, 3.56, d - 0.07)
    box(white, side - s * 0.53, ceiling - 0.12, z, 1.25, 0.4, d - 0.04)
    for (let j = -5; j <= 5; j++) box(0x9c8273, side - s * 0.09, 1.74, z + j * 1.64, 0.026, 3.46, 0.025)
    for (const i of [-1, 0, 1])
      box(0x676e6f, side - s * 1.16, ceiling - 0.12, z + i * 5.2, 0.03, 0.19, 2.28)
    for (let i = -3; i <= 3; i++) lamp(f, x + 3.2 * s, z + 2.4 * i, 3.84, 0.25)
  }
  for (let i = -38; i <= 38; i++) box(0xc4966c, x, ceiling - 0.012, z + 0.23 * i, w - 2.15, 0.088, 0.13)
  box(ivory, x, ceiling - 0.088, z, 0.79, 0.3, d - 0.06)
  box(0xc1a893, x, 1.84, rear - 0.08, 5.14, 3.68, 0.18)
  box(iron, x, 2.01, rear - 0.24, 3.86, 2.15, 0.12)
  box(0xedf0f1, x, 2.01, rear - 0.32, 3.74, 2.05, 0.068)
  sign('中山大学管理学院', x, 2.21, rear - 0.37, 3.12, 0.42, pi, '#f1f4f6', '#124273')
  sign('602  ·  会议室', x, 1.75, rear - 0.37, 1.87, 0.32, pi, '#f1f4f6', '#124273')
  barrier(f, x, z, 8.65, 10.94, 1.07)
  for (const s of [-1, 1]) {
    for (const across of [true, false]) {
      const count = across ? 7 : 10
      const place = (color, a, y, b, width, height, depth) => {
        if (across) box(color, x + a, y, z + s * (4.48 + b), width, height, depth)
        else box(color, x + s * (3.31 + b), y, z + a, depth, height, width)
      }
      place(0xf8f8ef, 0, 0.767, 0, across ? 7.39 : 8.17, 0.06, 0.77)
      for (let i = 0; i < count; i++) {
        const a = (i - (count - 1) / 2) * (across ? 0.97 : 0.81)
        place(iron, a - 0.33, 0.37, 0.19, 0.039, 0.74, 0.056)
        chair(
          across ? x + a : x + s * 4.03,
          0,
          across ? z + s * 5.2 : z + a,
          across ? (s > 0 ? 0 : pi) : (s * pi) / 2,
          0xbcbab0,
          0x717477,
          true,
          1.128,
          1.072,
        )
        if (i % 3 === 1) place(0x587674, a, 0.818, 0.036, 0.27, 0.035, 0.2)
        if (i % 2)
          tumbler(across ? x + a + 0.25 : x + s * 3.27, 0.798, across ? z + s * 4.44 : z + a + 0.25)
      }
    }
  }
  viewpoint(p, '管院 602 会议室', x - 4.97, 7.4, 24, 6, 0.11)
}

// The 230 training photos show a continuous centre block and two side
// aisles. Extend this arrangement to the other 162-seat classroom.
function classroomFront(f, x, w, rear) {
  const panel = 0xddba87
  box(panel, x + 0.69, 1.75, 2.58, 10.2, 3.45, 0.12)
  for (let i = -4; i <= 5; i++) box(0xb79368, x + i, 1.69, 2.648, 0.016, 3.32, 0.012)
  box(iron, x, 2.06, 2.71, 5.42, 2.55, 0.07)
  box(0xfffceb, x, 2.06, 2.779, 5.31, 2.44, 0.066)
  box(0xe5efd8, x, 2.06, 2.82, 4.73, 1.99, 0.026)
  sign('管理学  ·  专题讲座', x, 2.06, 2.846, 3.43, 0.59, 0, '#ebf0d9', '#547354')
  partition(f, 0xdedacf, x - 3.46, 4.02, 1.18, 0.77, 1.13)
  box(0xf7f5e8, x - 3.46, 1.15, 4.02, 1.24, 0.089, 0.82)
  sign('中山大学管理学院', x - 3.46, 0.946, 4.42, 0.92, 0.24, 0, '#25344e')
  box(iron, x - 3.18, 1.36, 4.14, 0.033, 0.36, 0.037)
  box(iron, x - 3.18, 1.54, 4.06, 0.057, 0.055, 0.21)
  box(iron, x, 3.36, 7.48, 0.1, 0.51, 0.1)
  box(0xebedea, x, 3.05, 7.48, 0.73, 0.22, 0.51)
  box(iron, x + 0.18, 3.05, 7.2, 0.15, 0.14, 0.07)
  // Light strips between shallow beams, high windows behind the last row.
  for (const i of [-1, 0, 1]) box(0xcfbca5, x + i * 4.22, 3.56, 11.59, 0.48, 0.23, 17.91)
  for (const s of [-1, 1]) {
    box(iron, x + s * (w / 2 - 0.39), 2.87, 3.58, 0.46, 0.7, 0.42)
    for (let i = 0; i < 6; i++)
      for (const delta of [2.12, 5.83]) lamp(f, x + s * delta, 4.5 + i * 2.92, 2.37, 0.23)
    for (let i = 0; i < 19; i++) {
      const a = x + s * (0.88 + i * 0.279)
      box(i % 2 ? 0xabb6b9 : 0xd3dadc, a, 2.15, rear, 0.316, 2.49, 0.12, i % 2 ? 0.36 : -0.36)
    }
  }
  box(0x424544, x, 3.1, rear - 0.09, 1.29, 0.39, 0.11)
  sign('17:37:39', x, 3.1, rear - 0.16, 1.21, 0.33, pi, '#221a1a', '#ff7465')
}

function lectureRoom(p, f, x, w, name) {
  const smallHall = name === '229 小报告厅'
  resident('teach', x + 1.51, 4.27, 0)
  const rows = smallHall ? 12 : 9,
    pitch = 12 / rows,
    rise = 0.72 / rows
  const aisles = smallHall ? [x] : [x - 3.24, x + 3.24]
  // The floor rises under the back rows but the beams and lights stay
  // level. Keep the lens clear of them, including on the longer phone boom.
  f.eyeLimit ??= (a, b) => (tierAt(p, a, b) ? f.y + f.height - 0.62 : Infinity)
  f.tiers ??= []
  f.tiers.push({ x, half: w / 2, rows, pitch, rise, name, aisles })
  const blocks = smallHall
    ? [
        [-3.78, 10],
        [3.78, 10],
      ]
    : [
        [-5.6, 5],
        [0, 8],
        [5.6, 5],
      ]
  if (smallHall) {
    box(0xa76742, x, 1.82, 2.58, 8.71, 2.21, 0.086)
    box(iron, x + 0.48, 2.15, 2.67, 5.23, 2.49, 0.078)
    box(0xf3ecd4, x + 0.48, 2.15, 2.73, 5.03, 2.3, 0.055)
    partition(f, oak, x - 3.21, 4.02, 1.68, 0.79, 1.06)
    box(iron, x - 3.21, 1.25, 4, 0.83, 0.4, 0.089)
    for (const s of [-1, 1]) {
      box(iron, x + s * 5.05, 2.83, 2.83, 0.48, 0.71, 0.45)
      for (let i = 0; i < 5; i++) lamp(f, x + s * 3.23, 4.45 + i * 3.52, 2.91, 0.36)
    }
  } else classroomFront(f, x, w, p.d - 0.89)
  for (let r = 0; r < rows; r++) {
    const z = 6.6 + pitch * r
    const y = rise * (r + 1)
    const end = r === rows - 1 ? p.d - 0.41 : z + pitch
    box(0xd7cabb, x, y * 0.5, (z + end) / 2, w - 0.15, y, end - z)
    box(0xf2e6c6, x, y, z + 0.036, w - 0.18, 0.012, 0.074)
    for (const [offset, seats] of blocks) {
      const span = seats * 0.56,
        X = x + offset
      barrier(f, X, z + pitch * 0.5, span, pitch, y + 1.09)
      if (!smallHall) {
        box(0xe6d5b4, X, y + 0.76, z + 0.23, span, 0.07, 0.48)
        box(0xeff0e8, X, y + 0.564, z + 0.05, span, 0.34, 0.063)
        for (const j of [-1, 1])
          box(0x848f90, X + j * (span / 2 - 0.16), y + 0.37, z + 0.23, 0.07, 0.74, 0.31)
        if ((r + seats) % 3 === 0) box(0x417372, X - 0.54, y + 0.816, z + 0.24, 0.3, 0.035, 0.21, 0.09)
      }
      for (let k = 0; k < seats; k++) {
        const a = X + (k - (seats - 1) / 2) * 0.56
        chair(a, y, z + 0.59, 0, smallHall ? 0x426382 : 0xb6bcb8, 0x555c5e, true, 1.04, 1)
        if ((r * 7 + k * 3 + Math.round(offset + 6)) % (smallHall ? 11 : 8) === 0)
          resident(smallHall ? 'listen' : 'note', a, z + 0.59, pi, { reach: 0.37 })
      }
    }
  }
  if (name === '230 阶梯课室') {
    viewpoint(p, '管院 230 阶梯课室', aisles[1], 12.69, -162, 2, 0.101)
    viewpoint(p, '管院 230 讲台', x, 6.02, 0, 2, -0.095)
  }
}

function tierAt(p, a, b) {
  if (b < 6.6) return
  return p.floors[1].tiers?.find((t) => Math.abs(t.x - a) < t.half)
}

// Lanyuan 6, room 106. The school photographs show blue upholstery,
// wood seat backs, a wide centre display and a screen on each side.
// 3 rows of 34 and 10 rows of 32 give the published 422 seats.
function businessHall(p, f, x, w, gaps) {
  const room = '106 讲学厅'
  const north = -p.d + 0.66
  const ceiling = p.levels[2] - f.y - 0.23
  const wood = 0xae7751
  const stage = -17.61
  const width = 2 * w
  const depth = -north - 2.4
  const z = north + depth / 2
  zone(f, x, z, width, depth, room)
  p.floors[1].opening = { x, half: w, z: north, dir: 1, depth }
  partition(f, wood, x, north, width, 0.22, ceiling)
  box(wood, x, (ceiling + f.height) / 2, -2.49, width, ceiling - f.height, 0.21)
  for (const j of [-1, 1]) {
    partition(f, 0xae774e, x + j * w, z, 0.23, depth, ceiling)
    const door = x + j * 6.72
    gaps.push([door, 1.18])
    f.roomDoors.push([door, -1, room])
    sign(room, door, 2.69, -2.16, 2.3, 0.45, 0, '#134946')
    for (let k = 0; k < 13; k++) {
      const at = -3.46 - 1.28 * k
      box(0xe2be94, x + j * (w - 0.13), 3.7, at, 0.15, 7.34, 0.19)
    }
    box(iron, x + j * 12.46, 5.69, north + 0.4, 0.97, 2.45, 0.71)
    const screen = x + j * 10.26
    partition(f, iron, screen, north + 1.19, 0.16, 0.38, 2.54)
    box(iron, screen, 2.74, north + 1.19, 3.55, 2.18, 0.19)
    box(0xededdb, screen, 2.74, north + 1.31, 3.4, 2.01, 0.07)
    sign('管理学院', screen, 2.74, north + 1.38, 2.89, 0.65, 0, '#f5efdc', '#154c81')
    box(iron, screen, 1.07, north + 1.2, 2.29, 0.15, 0.73)
  }
  // Four shallow steps across the full stage. The landing has the same
  // elevation as the final tread, so crossing to either side is continuous.
  const stairSurface = p.surface
  const onStage = (a, b) => Math.abs(a - x) < w && b < stage + 0.96
  p.surface = (a, b, near, i) => {
    if (!i && onStage(a, b)) return f.y + 0.14 * clamp(1 + Math.floor((stage + 0.96 - b) / 0.32), 1, 4)
    const tier = i === 1 && tierAt(p, a, b)
    if (tier) return p.levels[1] + tier.rise * min(tier.rows, 1 + Math.floor((b - 6.6) / tier.pitch))
    return stairSurface(a, b, near)
  }
  p.surfaceName = (a, b) => (onStage(a, b) ? '106 舞台' : (tierAt(p, a, b)?.name ?? '楼梯'))
  for (let k = 0; k < 4; k++) {
    const edge = stage + 0.96 - k * 0.32
    box(
      k === 3 ? 0xb37246 : 0xa1613b,
      x,
      0.07 * (k + 1),
      (north + edge) / 2,
      width,
      0.14 * (k + 1),
      edge - north,
    )
    box(0xf1c47e, x, 0.14 * (k + 1), edge - 0.037, width, 0.015, 0.07)
  }
  box(0x142b3e, x, 3.48, north + 0.16, 15.27, 4.68, 0.2)
  box(0x11659a, x, 3.48, north + 0.28, 14.92, 4.43, 0.08)
  box(0x185682, x, 3.48, north + 0.34, 9.54, 4.43, 0.06)
  sign('中 山 大 学', x, 4.02, north + 0.41, 6.58, 1.06, 0, '#185682')
  sign('管 理 学 院', x, 2.64, north + 0.41, 4.14, 0.68, 0, '#185682')
  partition(f, 0x263a43, x - 6.47, north + 2.07, 1.65, 0.85, 1.69)
  box(wood, x - 6.47, 1.72, north + 2.07, 1.85, 0.1, 0.93)
  sign('中山大学管理学院', x - 6.47, 1.39, north + 2.52, 1.53, 0.27, 0, '#263a43', '#e8bd84')
  for (const Z of [-16.08, -18.76]) {
    box(iron, x, ceiling - 0.37, Z, 24.41, 0.095, 0.16)
    for (let k = -5; k <= 5; k++) {
      box(iron, x + 2.34 * k, ceiling - 0.59, Z, 0.37, 0.41, 0.31)
      box(white, x + 2.34 * k, ceiling - 0.64, Z + 0.17, 0.26, 0.18, 0.065)
    }
  }
  for (let i = 0; i < 13; i++) {
    const Z = -4.85 - i * 0.91
    const outer = i < 3 ? 9 : 8
    const offset = 7.68 + 0.36 * outer
    for (const [C, n] of [
      [-offset, outer],
      [0, 16],
      [offset, outer],
    ]) {
      barrier(f, x + C, Z, n * 0.72, 0.74, 1.12)
      for (let k = 0; k < n; k++) {
        const X = x + C + (k - (n - 1) / 2) * 0.72
        box(0x423833, X, 0.216, Z, 0.196, 0.438, 0.26)
        softPanel(0x285777, X, 0.47, Z, 0.622, 0.133, 0.546)
        softPanel(0x2a5e7b, X, 0.812, Z + 0.254, 0.629, 0.705, 0.157)
        softPanel(0x683e2f, X, 0.777, Z + 0.339, 0.563, 0.602, 0.054)
        box(0x997052, X + 0.333, 0.668, Z, 0.061, 0.068, 0.475)
        box(0x514034, X + 0.333, 0.492, Z + 0.108, 0.049, 0.329, 0.065)
        box(0xdab27d, X, 0.998, Z + 0.37, 0.16, 0.058, 0.01)
      }
    }
    if (i % 3 === 0)
      for (const j of [-2, -1, 0, 1, 2]) lamp({ height: ceiling + 0.217 }, x + j * 5.04, Z, 1.06, 0.53)
  }
  viewpoint(p, '管院 106 讲学厅', x - 6.72, -8.44, 157, 1, 0.008)
}

function sideRooms(p, f, j, side, accent) {
  const start = 10.74,
    span = p.w - 0.55 - start
  const count = max(1, Math.round(span / 14)),
    w = span / count
  const depth = p.d - 3.11,
    z = side * (2.4 + depth / 2)
  const gaps = []
  const lecture = p.name === businessSchool && j === 1 && side === -1 && f.i <= 1
  f.roomDoors ??= []
  if (lecture) {
    if (!f.i) businessHall(p, f, start + w, w, gaps)
    else barrier(f, start + w, z, 2 * w, depth)
  }
  for (let k = lecture ? 2 : 0; k < count; k++) {
    const x = j * (start + w * (k + 0.5)),
      r = j * (start + w * k)
    const number = k + (side === 1 ? 0 : count) + (j === 1 ? 0 : 2 * count)
    const name = use(p.name, f.i, number)
    partition(f, ivory, r, z, 0.21, depth)
    zone(f, x, z, w, depth, name)
    // Meeting tables and exhibit plinths leave their entrances at the side.
    const tiered = name.endsWith('阶梯课室') || name === '229 小报告厅'
    const offset =
      tiered ||
      name.endsWith('讨论室') ||
      name.endsWith('会议室') ||
      ['超算机房', '研讨室'].includes(name)
    const door = x - (offset ? w / 2 - 1.75 : 0)
    gaps.push([door, 1.16])
    f.roomDoors.push([door, side, name])
    sign(name, door, 2.66, side * 2.21, 2.23, 0.41, side === 1 ? pi : 0)
    box(accent, x, 1.64, side * (p.d - 0.6), w - 0.21, 1.56, 0.106)
    windowLight(0xa5c8ce, x, 1.76, side * (p.d - 0.52), w - 0.55, 1.13, 0.31)
    for (let n = -1; n <= 1; n++)
      box(white, x + w * 0.27 * n, 1.76, side * (p.d - 0.37), 0.095, 1.42, 0.11)
    if (tiered) lectureRoom(p, f, x, w, name)
    else if (name === '602 会议室') managementMeeting(p, f, x, z, w, depth)
    else if (name === 'B101 信管文库') {
      archive(f, x, z, w, depth)
      viewpoint(p, '信管文库', x - 3.39, -4.51, 154, 1, 0.094)
    } else {
      furnish(f, x, z, w, depth, name, number, p.name === '兰园 4 号' && !f.i && number === 1)
    }
    lamp(f, x, side * 0.91, 2.96, 0.26)
  }
  wallWithDoors(
    f,
    j === 1 ? start : -p.w,
    j === 1 ? p.w : -start,
    side * 2.4,
    gaps.sort((a, b) => a[0] - b[0]),
  )
}

// Two of the footprints straddle the main slope. Match the high side and
// continue down in short runs, using the grade at the bottom step.
function porch(p, side) {
  const base = p.levels[0]
  const run = 0.45
  let n = 1
  const height = () => base - grade(p.z + side * p.c * (p.d + n * run))
  while (height() > 0.18 * n) n++
  const rise = height() / n
  p.entries.push({
    x: 0,
    side,
    half: 3.35,
    length: n * run,
    height: (s) => base - rise * clamp(Math.floor(s / run), 0, n - 1),
  })
  for (let k = 0; k < n; k++) {
    const z = side * (p.d + (k + 0.5) * run)
    box(0xb59c80, 0, -rise * k - 0.12, z, 6.7, 0.24, run + 0.002)
    box(ivory, 0, -rise * k - 0.012, z + side * 0.19, 6.7, 0.037, 0.069)
  }
}
export function collegeRooms(width, depth, storeys, name, pitch) {
  const base = placement.level,
    roof = base + storeys * pitch + 0.26
  const levels = Array.from({ length: storeys }, (_, i) => base + pitch * i)
  const p = buildingPlan(0, 0, width, depth, name, levels, roof)
  const accent = accents[name] ?? (name.includes('兰园') ? 0x255977 : 0x614761)
  stairsFor(p, [stair(-7.26, 2.22, 1, pitch > 3.6 ? 4.21 : 3.62)])
  for (const j of [-1, 1]) porch(p, j)
  buildFloors(p, (f) => {
    floorPlate(p, f, 0xe1d8c9)
    f.name = f.i === 0 ? '大厅' : '公共走廊'
    resident('walk', -p.w + 3, -0.68, pi / 2, { walk: width - 6 })
    resident('phone', 5.21, 1.42, 1.31)
    if (!f.i) {
      resident('talk', 2.21, -6.76, -2.75)
      resident('talk', 1.61, -8.03, 0.43)
    }
    liftDoors(p, f, 7.55, 2.52, -1)
    partition(f, 0xc6baa1, 7.55, 3.87, 3.85, 2.47)
    box(accent, 7.55, 1.59, 5.15, 3.73, 2.15, 0.13)
    sign(name, 7.55, 1.61, 5.24, 3.67, 0.75, 0)
    sign('楼梯  ' + (f.i + 1) + 'F', -7.26, 2.67, 2.09, 3.92, 0.53, pi)
    for (const j of [-1, 1]) {
      partition(f, ivory, j * (p.w - 0.25), 0, 0.5, depth)
      wallWithDoors(f, -p.w, p.w, j * (p.d - 0.3), f.i ? [] : [[0, 2.36]])
      for (const side of [-1, 1]) sideRooms(p, f, j, side, accent)
      box(accent, j * 3.13, 0.007, 0, 0.079, 0.015, depth)
      box(accent, 0, 0.009, j * 2.1, width, 0.02, 0.055)
      if (!f.i) sign('出口', 0, 2.64, j * (p.d - 0.49), 1.42, 0.39, j < 0 ? 0 : pi)
      const rows = max(1, Math.round((p.d - 5) / 6))
      for (let i = 0; i < rows; i++) {
        const Z = j * (5 + ((p.d - 5) * (i + 0.5)) / rows)
        lamp(f, 0, Z, 3.99, 0.53)
        if (i > 0)
          for (const side of [-1, 1]) {
            const X = side * 5.4
            partition(f, ivory, X, Z, 0.66, 0.66)
            box(accent, X, 0.21, Z, 0.71, 0.42, 0.71)
            desk(f, 8 * side, Z, 2.73, false, true)
          }
      }
      if (!f.i) planter(f, j * 4.18, -p.d + 1.82, 1.53)
    }
    lamp(f, 0, 0, 3.32, 0.94)
    if (!f.i) {
      partition(f, accent, -7.52, -4.37, 5.24, 1.24, 1.07)
      box(oak, -7.52, 1.1, -4.37, 5.37, 0.11, 1.37)
      sign('服务台', -7.52, 0.65, -5.04, 2.3, 0.49, pi)
      box(iron, -7.2, 1.41, -4.45, 0.86, 0.55, 0.093)
      planter(f, 7.79, -4.5, 2.61)
    }
  })
  if (name === businessSchool) viewpoint(p, '管理学院现址', 0, -p.d + 4.12, 12)
  if (name === '超算中心') {
    viewpoint(p, '超算中心二楼', 12.32, 8, 67, 2)
    viewpoint(p, '计算机学院 · 超算中心三楼', 12.32, 8, 27, 3)
  }
  if (name === '传播与设计学院') viewpoint(p, '传设作品展厅', 12.41, 4.22, 16)
  if (name === '信息管理学院') viewpoint(p, '信管学院大厅', 0, -p.d + 3.62, -12)
  if (name === '政治与公共事务管理学院') viewpoint(p, '政务学院走廊', 1, -0.35, -90, 3)
  if (name === '兰园 4 号') viewpoint(p, '兰园四号楼', 0, p.d - 2.2, 166)
  if (name === '樱园 2 号') viewpoint(p, '樱园二号楼', 0, -p.d + 2, 0)
}
