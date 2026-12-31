import { resident, lifeView } from './campusLife.js'
import { slabBox } from './roomLight.js'
import { chair } from './furnishings.js'
import {
  S,
  U,
  W,
  grade,
  pi,
  box,
  mesh,
  tube,
  placement,
  sign,
  glass,
  steel,
  cream,
  white,
} from './engine.js'
import { buildingPlan, buildFloors, partition, barrier, zone, viewpoint } from './indoorPlan.js'
import {
  stair,
  stairsFor,
  floorPlate,
  liftDoors,
  wallWithDoors,
  desk,
  planter,
  lamp,
  windowLight,
  ivory,
  iron,
} from './indoorKit.js'
import { classrooms, annexes, courts, ends, eastGallery } from './campusSites.js'

const pitch = 3.8,
  levels = [0.16, 4.065, 7.865, 11.665, 15.465].map((y) => grade(-1) + y)
const roof = grade(-1) + 5 * pitch
const letters = 'ABCDE'
const westU = 805.5
const tile = 0xe9d8bb

// East campus five-page exam hall plan. Room numbers decrease west to east.
// A gap in the middle of a row is the additional B, C or D stairwell.
const teaching = [
  ['54321', '54321', '54321', '54321', '54321'],
  ['4|32', '4|32', '3|21', '3|21', '3|21'],
  ['54|32', '54|32', '43|21', '43|21', '43|21'],
  ['4|32', '43|21', '3|21', '3|21', '3|21'],
  ['5432', '5432', '54321', '54321', '54321'],
]
// A103, 2019 classroom photograph (ssse.sysu.edu.cn/article/112).
// The platform faces down the long axis, with a high screen right of the
// board's centre and an entrance on the corridor side near the platform.
function aClassroom(f, left, right, north, south, label) {
  const z = (north + south) / 2
  const door = right - 1.85
  const lesson = label === 'A103' || (f.i + label.charCodeAt(3)) % 3 !== 0
  if (lesson)
    resident('teach', right - 1.19, z + 0.21, -pi / 2, {
      lines:
        label === 'A103'
          ? ['如果要去三饭，你会选哪条路？', '先把路口当作节点，试着连一连。', '换成骑车，答案会变吗？']
          : undefined,
    })
  if (label === 'A103') lifeView('公教随堂', right - 4.63, z - 0.26, 1.56, 1, 0.052)
  wallWithDoors(f, left, right, south, [[door, 1.08]])
  sign(label, door, 2.82, south + 0.17, 2.14, 0.54, 0, '#21594e')
  partition(f, 0x844d31, door + 0.99, south - 0.64, 0.14, 1.26, 2.27)
  box(0xa6c1be, door + 0.905, 1.62, south - 0.64, 0.036, 0.82, 0.88)
  box(steel, door + 0.862, 0.98, south - 1.09, 0.06, 0.058, 0.21)
  const board = right - 0.184
  box(0x8e8265, board, 1.62, z - 0.21, 0.068, 1.44, 4.65)
  box(0x173b34, board - 0.05, 1.63, z - 0.21, 0.067, 1.32, 4.51)
  box(white, board - 0.09, 0.98, z - 0.21, 0.19, 0.048, 4.68)
  box(iron, board - 0.15, 2.36, z + 0.88, 0.1, 1.94, 2.81)
  box(0xf2f2ea, board - 0.215, 2.36, z + 0.88, 0.049, 1.8, 2.68)
  if (label === 'A103') {
    sign(
      (g) => {
        g.scale(g.canvas.width / 320, g.canvas.height / 212)
        g.fillStyle = '#19574f'
        g.font = 'bold 31px "PingFang SC",sans-serif'
        g.fillText('从公教到三饭', 160, 35)
        g.strokeStyle = '#538883'
        g.lineWidth = 5
        g.beginPath()
        g.moveTo(36, 129)
        g.lineTo(136, 81)
        g.lineTo(284, 129)
        g.lineTo(147, 171)
        g.closePath()
        g.stroke()
        g.font = 'bold 20px "PingFang SC",sans-serif'
        for (const [x, y, s, dy] of [
          [36, 129, '公教', 25],
          [136, 81, '图书馆', 26],
          [147, 171, '筱园', -26],
          [284, 129, '三饭', 25],
        ]) {
          g.fillStyle = x === 284 ? '#c56a38' : '#19574f'
          g.beginPath()
          g.arc(x, y, 9, 0, 2 * pi)
          g.fill()
          g.fillText(s, x, y + dy)
        }
      },
      board - 0.245,
      2.36,
      z + 0.88,
      2.63,
      1.75,
      -pi / 2,
      '#f2f3e7',
    )
  }
  box(steel, board - 0.13, 3.34, z + 0.88, 0.14, 0.092, 2.96)
  // Wall clock and notice sheets.
  for (const [r, dx, color] of [
    [0.184, 0, iron],
    [0.151, 0.02, white],
  ])
    mesh(tube, color, board - dx, 2.46, z + 2.92, r, 0.043, r, 0, 0, pi / 2)
  box(iron, board - 0.059, 2.51, z + 2.92, 0.014, 0.12, 0.017)
  box(iron, board - 0.059, 2.46, z + 2.97, 0.014, 0.017, 0.11)
  partition(f, 0x945a35, right - 1.23, z - 2.48, 0.74, 1.48, 0.98)
  box(0xd49c58, right - 1.23, 1.021, z - 2.48, 0.88, 0.11, 1.59)
  box(iron, right - 1.31, 1.19, z - 2.29, 0.12, 0.37, 0.68)
  box(steel, right - 1.42, 1.25, z - 2.85, 0.024, 0.39, 0.025)
  box(iron, right - 1.42, 1.47, z - 2.85, 0.04, 0.075, 0.053)
  for (const j of [-1, 1]) {
    const side = j > 0 ? south : north
    box(0x222728, right - 1.96, 2.93, side - j * 0.23, 0.39, 0.63, 0.34)
    box(0xeeeadd, board, 1.81, z + j * 2.98, 0.027, 0.79, 0.57)
    box(0x273c44, board - 0.023, 2.12, z + j * 2.98, 0.032, 0.083, 0.57)
    for (let i = 0; i < 4; i++) {
      const X = left + 1.16 + 2.43 * i
      const Z = side - j * 0.16
      windowLight(0xd2dfdd, X, 1.96, Z, 2.32, 2.06, 0.04)
      box(0x275455, X, 2.47, Z - j * 0.04, 2.31, 0.06, 0.06)
      box(0x275455, X, 1.96, Z - j * 0.04, 0.052, 2.06, 0.06)
      box(0x715444, X - 1.04, 1.98, Z - j * 0.12, 0.36, 2.79, 0.13)
      box(0xa27957, X - 0.91, 1.98, Z - j * 0.21, 0.09, 2.79, 0.11)
    }
    for (let i = 0; i < 4; i++) lamp(f, left + 1.61 + i * 2.63, z + j * 1.91, 1.58, 0.68)
  }
  box(0xb8ae95, left + 3.39, f.height - 0.32, z, 1.1, 0.21, 1.14)
  box(iron, left + 3.39, f.height - 0.432, z, 0.86, 0.026, 0.89)
  box(0x323f43, left + 3.39, f.height - 0.451, z, 0.68, 0.024, 0.69)
  box(iron, left + 5.12, f.height - 0.42, z + 0.88, 0.047, 0.81, 0.047)
  box(0xdfdcd3, left + 5.12, f.height - 0.82, z + 0.88, 0.55, 0.21, 0.46)
  box(iron, left + 5.4, f.height - 0.82, z + 0.91, 0.045, 0.13, 0.17)
  // The centre aisle is continuous between the rear row and the front door.
  for (let i = 0; i < 5; i++)
    for (const j of [-1, 1]) {
      const X = right - 3.37 - i * 1.44,
        Z = z + 2.22 * j
      barrier(f, X - 0.22, Z, 1.23, 2.62, 1)
      box(0xcac9bb, X, 0.766, Z, 0.64, 0.049, 2.62)
      box(0x555b5a, X, 0.717, Z, 0.429, 0.041, 2.513)
      for (const side of [-1, 1]) {
        box(0x565959, X, 0.37, Z + 1.18 * side, 0.073, 0.74, 0.061)
        box(0x41494a, X, 0.038, Z + 1.18 * side, 0.551, 0.051, 0.063)
      }
      for (const seat of [-1, 0, 1]) {
        const s = Z + seat * 0.858
        chair(X - 0.523, 0, s, -pi / 2, 0x718577, iron, false, 1.095, 0.97)
        const order = (i * 7 + j * 2 + seat * 3 + label.charCodeAt(3) + f.i) % 11
        if (order < (lesson ? 5 : 2))
          resident(lesson ? 'note' : 'read', X - 0.523, s, pi / 2, { reach: 0.4 })
      }
      if ((i + j * 2) % 3 === 0) box(0x526f75, X, 0.812, Z + 0.57, 0.29, 0.034, 0.37, 0.19)
    }
}

function classroom(f, left, right, north, south, label, sideDoor = false) {
  const w = right - left,
    d = south - north,
    x = (left + right) / 2,
    z = (north + south) / 2
  zone(f, x, z, w, d, label + ' 教室')
  if (label.startsWith('A') && !sideDoor) return aClassroom(f, left, right, north, south, label)
  if (!sideDoor) {
    wallWithDoors(f, left, right, south, [[x, 1.25]])
    sign(label, x, 2.82, south + 0.16, 2.1, 0.54, 0, '#21594e')
    box(0xac6539, x + 1.31, 1.18, south - 0.92, 0.14, 2.36, 1.92)
    box(0x9ab3ad, x + 1.22, 1.72, south - 0.96, 0.05, 0.87, 1.24)
  }
  const board = Math.min(w - 1.14, 6.5)
  box(0xb9a484, x, 1.72, north + 0.24, board + 0.18, 1.93, 0.12)
  box(0x164239, x, 1.72, north + 0.34, board, 1.76, 0.11)
  box(white, x, 0.82, north + 0.44, board + 0.26, 0.073, 0.29)
  box(0xf7f4e6, x, 1.99, north + 0.428, board * 0.5, 1.63, 0.052)
  box(steel, x, 2.86, north + 0.4, board * 0.54, 0.15, 0.17)
  box(iron, x, f.height - 0.54, z - 0.96, 0.51, 0.24, 0.47)
  for (const j of [-1, 1]) {
    box(0x3a4d49, x + j * board * 0.48, 2.94, north + 0.27, 0.28, 0.42, 0.2)
    box(0xf8f2e4, x + j * w * 0.27, 2.98, south - 0.3, 1.68, 0.49, 0.39)
    box(steel, x + j * w * 0.27, 2.85, south - 0.5, 1.45, 0.062, 0.05)
    for (const offset of [-0.22, 0.22]) lamp(f, x + j * w * 0.25, z + offset * d, 2.34, 0.28)
  }
  const podium = x - 1.81
  partition(f, 0xb57146, podium, north + 1.57, 1.81, 0.84, 0.94)
  box(0xdca669, podium, 0.994, north + 1.57, 1.98, 0.11, 0.99)
  box(iron, podium, 1.24, north + 1.5, 0.64, 0.4, 0.085)
  const rows = Math.max(2, Math.min(6, Math.floor((d - 3.51) / 1.46)))
  const cols = w > 14 ? 4 : 2
  const lesson = (label.charCodeAt(label.length - 1) + f.i) % 3 !== 0
  if (lesson) resident('teach', x + 1.13, north + 1.54, 0)
  for (let k = 0; k < rows; k++)
    for (let n = 0; n < cols; n++) {
      const j = n < cols / 2 ? -1 : 1
      const row = (w - 3.6) / cols
      const X = x + j * (1.13 + row * (0.5 + (n % (cols / 2))))
      const width = Math.min(3.67, row - 0.08)
      const Z = north + 3.18 + k * 1.43
      desk(f, X, Z, width)
      const order = (n + k * 3 + f.i) % 5
      if (order < (lesson ? 4 : 2)) {
        const dx = width >= 2 ? width * 0.26 : 0
        resident(lesson ? 'note' : 'read', X + (order % 2 ? dx : -dx), Z + 0.6, pi)
        if (!order && dx && lesson) resident('note', X + dx, Z + 0.6, pi)
      }
      if ((n + k) % 2 === 0)
        box(0x547677, X + 0.46, 0.83, north + 3.1 + k * 1.43, 0.32, 0.05, 0.28, 0.18)
    }
}
function front(p, f, side, doors) {
  const z = side * (p.d - 0.29)
  wallWithDoors(f, -p.w, p.w, z, doors, ivory, 2.86)
  let from = -p.w
  for (const [X, half] of [...doors, [p.w, 0]]) {
    const w = X - half - from,
      x = from + w / 2
    if (w > 1.3) {
      windowLight(0xc1d5d2, x, 1.96, z - side * 0.134, w - 0.41, 1.82, 0.061)
      box(0x778985, x, 1.02, z - side * 0.21, w - 0.34, 0.097, 0.28)
      for (let i = from + 1; i < X - half - 0.3; i += 2.02)
        box(white, i, 1.96, z - side * 0.18, 0.086, 1.84, 0.14)
    }
    from = X + half
  }
}

export function wingPlan(left, top, right, bottom) {
  const row = classrooms.findIndex((item) => item[1] === top),
    letter = letters[row]
  const cx = U((left + right) / 2),
    cz = W((top + bottom) / 2)
  const p = buildingPlan(
    cx,
    cz,
    (right - left) * S,
    (bottom - top) * S,
    '公教楼 ' + letter + ' 栋',
    levels,
    roof,
  )
  const west = U(westU) - cx,
    east = U(ends[row]) - cx,
    door = U(817) - cx
  const passage = p.d - 3.67
  const L = west + 6.65,
    R = east - 6.65
  const first = door + 2.87,
    last = R - 2.77,
    mid = (first + last) / 2
  const middle = row > 0 && row < 4
  const xs = middle ? [L, mid, R] : [L, R]
  stairsFor(
    p,
    xs.map((x) => stair(x, passage, -1, 3.72)),
  )
  p.gaps = (i, j) => {
    const link = j === 1 ? row < 4 : row > 0
    const list = link
      ? [
          [west, 2.25],
          [U(eastGallery(j === 1 ? row : row - 1)) - cx, 2.13],
        ]
      : []
    if (i === 0 && (row !== 0 || j === 1)) list.push([door, 2.73])
    return list.sort((a, b) => a[0] - b[0])
  }
  for (const side of [-1, 1]) {
    if (row === 0 && side === -1) continue
    p.entries.push({
      side,
      x: door,
      half: 3.57,
      length: 4.065,
      height: (run) => grade(cz) + (run > 3.68 ? 0.16 : 0.31),
    })
  }
  buildFloors(p, (f) => {
    floorPlate(p, f, tile)
    const { i } = f
    f.name = '走廊'
    partition(f, ivory, -p.w + 0.2, 0, 0.42, 2 * p.d)
    resident('walk', first + 1.5, passage + 1.24, pi / 2, { walk: last - first - 3 })
    resident('talk', first + 5, passage + 2.86, 1.92)
    resident('talk', first + 6.13, passage + 2.56, -1.25)
    const annex = (row === 1 && i <= 1) || (row === 2 && i === 0) || (row === 4 && i <= 1)
    if (annex) {
      for (const j of [-1, 1]) partition(f, ivory, p.w - 0.12, j * (p.d + 1.27) * 0.5, 0.24, p.d - 1.27)
      box(ivory, p.w - 0.12, 3.18, 0, 0.24, 1.25, 2.54)
      sign(letter + (i + 1) + '01', p.w - 0.3, 2.88, 0, 2.36, 0.53, -pi / 2)
    } else partition(f, ivory, p.w - 0.12, 0, 0.24, 2 * p.d)
    for (const side of [-1, 1]) front(p, f, side, p.gaps(i, side))
    for (const X of xs) {
      sign('楼梯 · ' + letter + (i + 1) + 'F', X, 2.85, passage + 0.15, 3.9, 0.68, 0, '#1e5452')
      box(0x66766f, X, 2.89, passage, 4.74, 0.92, 0.15)
      const stop = passage - 5.96
      partition(f, ivory, X, (stop - p.d) * 0.5, 5.02, p.d + stop)
    }
    const north = -p.d + 0.56
    let leftEdge = first
    partition(f, ivory, first, (north + passage) / 2, 0.18, passage - north)
    const halves = teaching[row][i].split('|')
    for (const [k, rooms] of halves.entries()) {
      const edge = k === 0 && middle ? mid - 2.76 : last
      const width = (edge - leftEdge) / rooms.length
      for (const num of rooms) {
        const r = leftEdge + width
        partition(f, ivory, r, (north + passage) / 2, 0.2, passage - north)
        const label = letter + (i + 1) + '0' + num
        classroom(f, leftEdge, r, north, passage, label)
        if (label === 'A103')
          viewpoint(p, '公教楼 A103', leftEdge + 5.21, (north + passage) / 2, 90, 1, 0.052)
        if (label === 'C304' || label === 'E501')
          viewpoint(p, '公教楼 ' + label, (r + leftEdge) / 2, passage - 4.55, 180, i + 1, 0.12)
        leftEdge = r
      }
      leftEdge = mid + 2.76
    }
    for (const X of [west, door, east]) {
      lamp(f, X, 0, 1.04, 3.54)
      if (X === door) {
        sign(letter + ' 栋   ' + (i + 1) + 'F', X + 2.68, 1.9, 0, 2.67, 0.96, -pi / 2, '#165451')
        if (i === 0) planter(f, X - 2.48, 0)
      }
    }
    for (let X = west; X < east; X += 6.22) lamp(f, X, p.d - 2, 2.96, 0.36)
    for (const Z of [p.d - 3.32, p.d - 0.79]) box(0x947a5b, 0, 0.009, Z, p.w * 2, 0.017, 0.076)
  })
  if (row === 0) {
    viewpoint(p, '公教楼 A 栋门厅', door, p.d - 1.05, 176)
    viewpoint(p, '公教楼五层走廊', west + 1, p.d - 1.98, 90, 5)
  }
  return p
}

// The lower passages remain part of the street. Only upper-floor walkers see
// these colliders, so neither bikes nor the navigation grid hit the galleries.
function bridgePlan(x, z, width, depth, name, last = 4) {
  const p = buildingPlan(x, z, width, depth, name, levels, last < 4 ? levels[last + 1] : roof)
  p.elevated = true
  p.base = levels[1] - 0.42
  return p
}
const westRooms = [
  ['A206', 'A306'],
  ['B205', 'B304'],
  ['C206', 'C305'],
  ['D205', 'D304'],
]
function westClass(index, edge, center) {
  const p = bridgePlan(edge - 6.55, center, 13.1, 10.6, '公教楼西侧', 2)
  buildFloors(p, (f) => {
    if (f.i < 1 || f.i > 2) return
    f.name = westRooms[index][f.i - 1] + ' 教室'
    f.sideEntry = [1, 0]
    placement.interior = false
    mesh(slabBox, cream, 0, -0.15, 0, p.w * 2, 0.3, p.d * 2)
    if (f.i === 2) box(cream, 0, f.height - 0.15, 0, p.w * 2 + 0.38, 0.3, p.d * 2 + 0.4)
    for (const j of [-1, 1]) {
      partition(f, 0xb75c40, 0, j * (p.d - 0.14), 2 * p.w, 0.28)
      box(glass, 0, 1.98, j * p.d, p.w * 2 - 0.73, 1.98, 0.18)
      box(ivory, 0, 0.95, j * p.d, p.w * 2 - 0.34, 0.15, 0.43)
      partition(f, ivory, p.w - 0.17, (j * (p.d + 1.28)) / 2, 0.34, p.d - 1.28)
    }
    partition(f, 0xb65c43, -p.w + 0.2, 0, 0.4, p.d * 2)
    box(glass, -p.w, 1.91, 0, 0.19, 2.09, 2 * p.d - 1)
    box(cream, p.w - 0.17, 3.07, 0, 0.34, 1.34, 2.56)
    sign(westRooms[index][f.i - 1], p.w + 0.06, 2.92, 0, 2.23, 0.57, pi / 2)
    placement.interior = true
    classroom(f, -p.w + 0.38, p.w - 2.6, -p.d + 0.22, p.d - 0.31, westRooms[index][f.i - 1], true)
  })
}
export function galleryPlan(u, n, s, pass, west) {
  const index = courts.findIndex((row) => row[west ? 0 : 1] === pass)
  const cx = U(u),
    cz = W((n + s) / 2),
    width = west ? 10 : 6.8
  const p = bridgePlan(cx, cz, width, (s - n) * S, '公教楼 ' + letters[index] + '–' + letters[index + 1])
  const gate = W(pass) - cz
  if (west) westClass(index, cx - p.w, W(pass))
  const hasLift = west && (index === 0 || index === 2)
  buildFloors(p, (f) => {
    f.name = west ? '西连廊' : '东连廊'
    if (!f.i) return
    const toRoom = west && f.i <= 2
    if (toRoom) {
      for (const j of [-1, 1]) {
        const z = gate + 1.28 * j
        barrier(f, -p.w + 0.35, (j * p.d + z) / 2, 0.16, p.d - j * z, 1.28)
      }
    } else barrier(f, -p.w + 0.35, 0, 0.16, 2 * p.d, 1.28)
    barrier(f, p.w - 0.35, 0, 0.16, 2 * p.d, 1.28)
    for (const end of [-1, 1])
      for (const side of [-1, 1]) {
        const d = west ? 2.25 : 2.13
        barrier(f, (side * (p.w + d)) / 2, end * p.d, p.w - d, 0.29)
      }
    for (const side of [-1, 1])
      sign(
        letters[index] + '   ←    ' + (f.i + 1) + 'F    →   ' + letters[index + 1],
        0,
        2.81,
        side * (p.d - 2.1),
        4.3,
        0.73,
        side === -1 ? 0 : pi,
        '#1f514b',
      )
    if (hasLift) liftDoors(p, f, 2.76, -p.d + 2.5)
  })
  if (hasLift) {
    // The entrance to the same shaft is on the open ground-floor walkway.
    const lower = buildingPlan(cx + 2.76, cz - p.d + 4.09, 4.02, 4.47, p.name, levels, roof)
    lower.h = levels[1] - 0.42
    buildFloors(lower, (f) => {
      if (f.i > 0) return
      placement.interior = false
      mesh(slabBox, tile, 0, -0.1, 0, lower.w * 2, 0.2, lower.d * 2)
      liftDoors(lower, f, 0, -1.59)
    })
  }
}

// The side lecture rooms sit beyond the east corridor. Preserve the outline
// of the stepped facades, trimming the old overlap at the join.
export function annexPlan(index) {
  const [right, top, bottom] = classrooms[index + 1]
  const [, north, end, south] = annexes[index]
  const wall = (top + bottom) / 2,
    limit = Math.max(south, wall + 2.22)
  const p = buildingPlan(
    U((right + end) / 2),
    W((north + limit) / 2),
    (end - right) * S,
    (limit - north) * S,
    '公教楼 ' + letters[index + 1] + ' 栋东侧',
    levels,
    roof,
  )
  const door = W(wall) - p.z
  buildFloors(p, (f) => {
    const label = letters[index + 1] + (f.i + 1) + '01'
    f.name = label + ' 教室'
    placement.interior = false
    mesh(slabBox, cream, 0, -0.14, 0, p.w * 2, 0.28, p.d * 2)
    if (f.i === 4) box(cream, 0, f.height - 0.16, 0, p.w * 2 + 0.89, 0.43, p.d * 2 + 0.91)
    for (const j of [-1, 1]) {
      partition(f, 0xb96145, 0, j * (p.d - 0.15), 2 * p.w, 0.3)
      box(glass, 0, 1.93, j * p.d, p.w * 2 - 0.99, 2.29, 0.22)
      box(cream, 0, 0.82, j * p.d, p.w * 2, 0.16, 0.54)
      for (let k = -p.w + 0.63; k < p.w; k += 3.98) box(cream, k, 1.8, j * p.d, 0.35, 3.8, 0.47)
    }
    partition(f, 0xbd6245, p.w - 0.15, 0, 0.3, 2 * p.d)
    // Carry the main wing's paired vertical reveals onto the east road.
    // The closed end wall and its classroom boundary stay intact.
    for (const side of [-1, 1]) {
      const offset = side * p.d * 0.54
      box(ivory, p.w + 0.09, 1.76, offset, 0.22, 3.88, 2.09)
      box(glass, p.w + 0.21, 1.78, offset, 0.11, 3.23, 1.36)
    }
    box(ivory, p.w + 0.06, -0.14, 0, 0.16, 0.28, 2 * p.d)
    const open = (index === 0 && f.i <= 1) || (index === 1 && !f.i) || (index === 3 && f.i <= 1)
    if (open) f.sideEntry = [-1, door]
    if (!open) return partition(f, 0xb75a40, -p.w + 0.16, 0, 0.32, 2 * p.d)
    for (const j of [-1, 1]) {
      const edge = door + j * 1.27
      partition(f, ivory, -p.w + 0.14, (j * p.d + edge) / 2, 0.28, p.d - j * edge)
    }
    box(ivory, -p.w + 0.14, 3.02, door, 0.28, 1.51, 2.54)
    placement.interior = true
    for (let z = -p.d + 2; z < p.d - 1.4; z += 3.25) {
      windowLight(0xb3cbc6, p.w - 0.331, 1.972, z, 0.072, 2.048, 2.74)
      box(0x65706a, p.w - 0.41, 0.918, z, 0.243, 0.069, 2.86)
      box(ivory, p.w - 0.393, 1.967, z - 1.449, 0.151, 2.331, 0.141)
    }
    classroom(f, -p.w + 3.02, p.w - 0.28, -p.d + 0.23, p.d - 0.31, label, true)
    if (!index && !f.i) viewpoint(p, '公教楼 B101', 0, p.d - 1.42, 180)
  })
}
