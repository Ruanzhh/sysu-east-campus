import {
  T,
  S,
  U,
  W,
  abs,
  pi,
  placement,
  block,
  box,
  mesh,
  cyl,
  cream,
  steel,
  panelLight,
  sign,
} from './engine.js'
import { buildingPlan, buildFloors, partition, barrier, viewpoint, zone } from './indoorPlan.js'
import {
  floorPlate,
  lamp,
  desk,
  shelf,
  stair,
  stairsFor,
  stairMap,
  planter,
  liftDoors,
  wallWithDoors,
  jade,
  ivory,
  iron,
} from './indoorKit.js'

const brick = 0xb66145
const timber = 0xa45c38,
  walnut = 0x69392a,
  paper = 0xffedcb,
  stone = 0xc1ab90
const base = 5.36
const w = 21 * S
const northCourt = -9.5 * S,
  southCourt = 13.5 * S,
  court = 8 * S

// The four wings wrap an open court. Keep daylight and the original street
// through the portico between A and B, including its overhead camera limit.
function ringSlab(p, f) {
  const [s] = p.stairs,
    d = p.d
  const slab = (l, r, n, z) => box(0xeadcc6, (l + r) / 2, -0.11, (n + z) / 2, r - l, 0.22, z - n)
  if (!f.i) return slab(-w, w, -d, d)
  slab(-w, w, -d, northCourt)
  slab(-w, w, southCourt, d)
  slab(court, w, northCourt, southCourt)
  slab(-w, -court, northCourt, s.z)
  slab(-w, s.x - s.half, s.z, s.z + s.depth)
  slab(s.x + s.half, -court, s.z, s.z + s.depth)
  slab(-w, -court, s.z + s.depth, southCourt)
}

// Wing B combines a through lobby, a double-height auditorium and the
// original quarter-circle of windows on the lake. Derive the slab, barriers,
// navigation mask and map from the same perimeter as the facade.
const d = 23 * S,
  cx = 13 * S,
  cz = -13 * S,
  radius = 30.7 * S
const wing = 11 * S,
  seam = -10 * S
const arcStart = Math.asin((seam - cz) / radius)
const arcEnd = Math.acos((cx - wing) / radius)
const arcPoint = (t) => [cx - radius * Math.cos(t), cz + radius * Math.sin(t)]
const [leftEdge] = arcPoint(arcStart),
  [, endZ] = arcPoint(arcEnd)
const [lakeX, lakeZ] = arcPoint(pi / 4)
const portals = [
  [-15.65, 2.38],
  [2.36, 2.78],
]
const rect = [
  [-w, -d],
  [w, -d],
  [w, d],
  [wing, d],
  [wing, endZ],
]
for (let i = 1; i <= 44; i++) rect.push(arcPoint(arcEnd + ((arcStart - arcEnd) * i) / 44))
rect.push([-w, seam])
function polygon(path, points, flip = 1) {
  points.forEach(([x, z], i) => (i ? path.lineTo(x, z * flip) : path.moveTo(x, z * flip)))
  path.closePath()
}
function lakesideSlab(p, f) {
  const slab = new T.Shape()
  polygon(slab, rect, -1)
  if (f.i) {
    const s = p.stairs[0]
    for (const [l, r, n, b] of [
      [s.x - s.half, s.x + s.half, s.z, s.z + s.depth],
      [-8.24, 12.95, -19.64, 5.77],
    ]) {
      const hole = new T.Path()
      polygon(
        hole,
        [
          [l, n],
          [l, b],
          [r, b],
          [r, n],
        ],
        -1,
      )
      slab.holes.push(hole)
    }
  }
  const geo = new T.ExtrudeGeometry(slab, { depth: 0.218, bevelEnabled: false })
  mesh(geo, f.i ? 0xe7cda7 : 0xd2bd9d, 0, -0.218, 0, 1, 1, 1, 0, -pi / 2)
  if (f.i) mesh(geo, ivory, 0, f.height - 0.22, 0, 1, 1, 1, 0, -pi / 2)
}

// B102, 485 seats. The university graduation photograph shows a red stage,
// ribbon curtains, vertical acoustic slats and chairs with light headrests.
function auditorium(f) {
  const middle = 2.36
  const curtain = 0x87232e
  zone(f, middle, -6.8, 21.2, 25.5, 'B102 多功能厅')
  partition(f, 0xaa3935, middle, 3.63, 18.8, 4.04, 0.64)
  for (let k = 0; k < 4; k++)
    box(0x9a342c, middle, 0.08 * (k + 1), 0.39 + k * 0.35, 17.61, 0.16 * (k + 1), 0.351)
  barrier(f, middle, 0.89, 17.61, 1.44, 0.65)
  box(timber, middle, 4.27, 5.55, 20.94, 8.49, 0.35)
  box(0xd1a57f, middle, 4.63, 5.29, 16.82, 7.83, 0.24)
  box(0xbb3e41, middle, 3.54, 5.09, 12.7, 5.81, 0.21)
  sign('中 山 大 学', middle, 4.27, 4.96, 9.74, 1.77, pi, '#bb3e41', '#fff9e8')
  sign(
    'S U N   Y A T - S E N   U N I V E R S I T Y',
    middle,
    2.81,
    4.96,
    9.88,
    0.61,
    pi,
    '#bb3e41',
    '#fff2dd',
  )
  box(ivory, middle, 7.32, 4.98, 13.1, 0.17, 0.19)
  box(walnut, middle + 5.26, 1.27, 2.52, 1.12, 1.29, 0.81)
  box(0x482b28, middle + 5.26, 1.98, 2.52, 1.4, 0.18, 0.94)
  for (let j of [-1, 1]) {
    const x = middle + j * 8.21
    for (let k = 0; k < 6; k++)
      box(k % 2 ? curtain : 0x69242b, x + j * 0.139 * k, 4.27, 2.7 + 0.028 * k, 0.19, 7.67, 0.23)
    box(0x292b31, x, 1.54, 2.16, 1.11, 1.82, 0.86)
    box(iron, x + j * 1.03, 6.56, 2.75, 1.28, 1.47, 1)
    for (let k = 0; k < 5; k++) box(walnut, x + j * (0.84 + k * 0.25), 4.63, 4.92, 0.104, 3.18, 0.16)
    const X = middle + j * 10.33
    for (let k = 0; k < 12; k++) {
      box(k % 2 ? 0xf7e7d2 : 0xe5dccb, X, 3.91, -18.51 + 1.933 * k, 0.23, 7.75, 1.89)
      box(timber, X - j * 0.12, 1.4, -18.51 + 1.933 * k, 0.14, 0.073, 1.94)
    }
  }
  for (let i = 0; i < 20; i++) {
    const z = -1.95 - 0.824 * i
    for (const [X, seats] of i
      ? [
          [0, 11],
          [-7.24, 7],
          [7.24, 7],
        ]
      : [
          [-7.24, 5],
          [7.24, 5],
        ]) {
      const a = X + middle
      barrier(f, a, z, seats * 0.632, 0.76, 1.13)
      for (let k = 0; k < seats; k++) {
        const x = a + (k - (seats - 1) / 2) * 0.632
        box(walnut, x, 0.267, z, 0.53, 0.49, 0.18)
        box(0xac794d, x, 0.76, z - 0.236, 0.583, 0.711, 0.124)
        box(paper, x, 0.966, z - 0.237, 0.583, 0.33, 0.151)
        box(0xddb475, x, 0.5, z, 0.564, 0.13, 0.53)
      }
    }
  }
  for (let k = -2; k <= 2; k++) {
    const x = middle + 3.95 * k
    box(0xeee5cf, x, 8.13, -7.41, 3.82, 0.29, 25.37)
    for (let i = 0; i < 6; i++) mesh(panelLight, 0xfff7d9, x, 7.91, -17.78 + i * 4.11, 2.43, 0.13, 1.03)
  }
}
function lakeCafe(f) {
  const tables = [
    [-20.57, -22.62],
    [-12.14, -21.82],
    [-20.68, -16.57],
    [-12.25, -15.8],
    [-17.79, -9.06],
    [-12.81, -7.12],
    [-15.87, -3.99],
    [-12.78, 1.33],
    [-4.47, 11.29],
    [1.27, 11.29],
    [7.39, 11.29],
    [1.27, 15.64],
    [7.39, 16.78],
    [14, 16.78],
  ]
  const items = f.i ? tables : tables.slice(2)
  for (const [x, z] of items) {
    desk(f, x, z, 2.63, false, true)
    lamp(f, x, z, 1.13, 0.67)
    box(0xf5f2da, x + 0.61, 0.84, z, 0.38, 0.062, 0.344)
    box(0x506d64, x - 0.34, 0.92, z, 0.214, 0.247, 0.211)
  }
  const labels = f.i ? '二楼湖景座' : '湖畔餐厅'
  zone(f, -17, -3, 17, 31, labels)
  zone(f, 3.63, 14, 25.5, 15.5, labels)
  for (let j of [-1, 1]) {
    const x = -15.66 + j * 4.71
    if (!f.i) {
      partition(f, timber, x, -22.74, 5.07, 1.14, 1.07)
      box(cream, x, 1.1, -22.74, 5.29, 0.132, 1.36)
      box(iron, x + 0.57, 1.38, -22.74, 0.71, 0.53, 0.16)
      for (let n = 0; n < 3; n++) {
        box(steel, x - 1.35 + n * 0.62, 1.197, -22.82, 0.53, 0.073, 0.72)
        box(n === 1 ? 0xd2974d : 0x819861, x - 1.35 + n * 0.62, 1.253, -22.82, 0.48, 0.079, 0.63)
      }
      for (let k of [-1, 1])
        sign(
          j === 1 ? '餐  点' : '饮  品',
          x,
          2.57,
          -22.74 + k * 0.088,
          3.79,
          0.81,
          k > 0 ? 0 : pi,
          '#664332',
        )
    }
  }
  for (let i = 2; i < 25; i++) {
    const a = ((i + 0.5) * pi) / 52
    if (!f.i && (i === 12 || i === 13)) continue
    const [x, z] = arcPoint(a)
    for (const h of [0.44, 3.18]) box(0x446361, x, h, z, 2.44, 0.11, 0.127, a - pi / 2)
    for (const h of [0.21, 3.59]) box(0xbc7149, x, h, z, 2.44, h < 1 ? 0.43 : 0.75, 0.31, a - pi / 2)
    box(0x576f70, x - 1.1 * Math.sin(a), 1.89, z - 1.1 * Math.cos(a), 0.094, 3.72, 0.14, a - pi / 2)
  }
}
function umbrellas(p) {
  // The two terraces flank the doorway, leaving the diagonal walk free.
  const before = { ...placement }
  placement.tr = { x: p.x, z: p.z, k: 1, y: 1, a: 0 }
  placement.level = 5.2
  for (const t of [0.39, 1.154]) {
    const x = cx - (radius + 3.41) * Math.cos(t),
      z = cz + (radius + 3.41) * Math.sin(t)
    block(x, z, 2.74, 2.74, 6.14)
    cyl(iron, x, 1.24, z, 0.071, 2.48)
    cyl(timber, x, 0.79, z, 0.86, 0.108)
    for (let k = 0; k < 4; k++) {
      const X = x + 1.24 * Math.cos((k * pi) / 2),
        Z = z + 1.24 * Math.sin((k * pi) / 2)
      box(iron, X, 0.27, Z, 0.31, 0.51, 0.31)
      box(cream, X, 0.55, Z, 0.54, 0.092, 0.56)
    }
    mesh(new T.ConeGeometry(2.29, 0.72, 8), 0x915335, x, 2.71, z, 1, 1, 1)
  }
  Object.assign(placement, before)
}

export function administrationB() {
  const p = buildingPlan(
    U(653),
    W(455),
    2 * w,
    2 * d,
    '行政会议中心 B 座',
    [base, 9.62, 14.36, 18.8, 23.2],
    27.5,
  )
  p.openRoof = true
  stairsFor(p, [stair(19.55, 4.07)])
  for (const [x, half] of portals)
    p.entries.push({ side: -1, x, half, length: 0.81, height: () => base })
  p.portals = [...portals.map(([x]) => [x, -d, pi]), [lakeX, lakeZ, -pi / 4]]
  p.contains = (x, z, pad) =>
    z <= seam + pad || x >= wing - pad || Math.hypot(x - cx, z - cz) <= radius + pad
  p.outline = (c) => polygon(c, rect)
  p.blocked = (x, z, i, foot, eye, pad) => {
    if (x >= wing || z <= seam) return false
    const distance = Math.hypot(x - cx, z - cz)
    if (abs(distance - radius) < pad + 0.17)
      return i > 0 || abs((x - cx + z - cz) / Math.SQRT2) > 2.18 - pad
    return false
  }
  buildFloors(p, (f) => {
    f.name = f.i ? '二层门廊' : '大堂'
    floorPlate(p, f, stone, ivory, lakesideSlab)
    if (f.i >= 2) {
      f.name = '会议中心楼梯间'
      partition(f, ivory, 19.55, 1, 10, 0.16)
      partition(f, ivory, 14.55, 6, 0.16, 10)
      partition(f, ivory, 24.55, 6, 0.16, 10)
      return
    }
    placement.interior = false
    wallWithDoors(f, -w, w, -d + 0.17, f.i ? [] : portals, ivory, 3.05)
    partition(f, ivory, (wing + w) / 2, d - 0.19, w - wing, 0.38)
    partition(f, ivory, w - 0.24, 0, 0.48, d * 2)
    partition(f, ivory, -w + 0.22, (seam - d) / 2, 0.44, seam + d)
    partition(f, ivory, (-w + leftEdge) / 2, seam - 0.13, w + leftEdge, 0.25)
    partition(f, ivory, wing + 0.17, (endZ + d) / 2, 0.34, d - endZ)
    for (const x of [-8.24, 12.95]) partition(f, 0xcf9d75, x, -6.94, 0.31, 25.49)
    partition(f, 0xae6b44, 2.356, 5.77, 21.24, 0.27)
    wallWithDoors(
      f,
      -8.24,
      12.95,
      -19.64,
      f.i
        ? []
        : [
            [-1.89, 1.26],
            [6.61, 1.26],
          ],
      timber,
      2.84,
    )
    if (f.i) barrier(f, 2.36, -6.94, 21.18, 25.39)
    liftDoors(p, f, 21.92, -11.41)
    placement.interior = true
    for (let i = -2; i <= 2; i++) lamp(f, i * 9, -24.62, 3.92, 0.84)
    for (let i = -2; i <= 2; i++) lamp(f, 15.63, i * 8, 0.73, 3.38)
    for (let i = 0; i < 5; i++) lamp(f, -7.2 + i * 5.34, 7.5, 2.14, 0.64)
    if (!f.i) {
      auditorium(f)
      sign('B102   多功能厅', 2.36, 2.79, -19.92, 5.47, 0.78, pi, '#7e3227')
      for (const [x] of portals) {
        sign(x < 0 ? '湖畔餐厅' : '行 政 会 议 中 心    B', x, 3.57, -d - 0.31, 5.83, 0.78, pi)
        box(cream, x, 3.97, -d - 0.58, 6.83, 0.21, 1.21)
      }
    }
    for (let n = 0; n < 4; n++) {
      const z = 19.86 + n * 1.81
      for (let j of [-1, 1]) desk(f, 19.46 + j * 2.62, z, 3.91)
    }
    wallWithDoors(f, 13.5, w, 18.38, [[19.46, 1.37]])
    partition(f, ivory, 13.54, 19.83, 0.26, 2.91)
    box(jade, 19.46, 1.69, 27.38, 7.49, 2.07, 0.13)
    const name = f.i ? '研讨室' : 'B101 报告厅'
    sign(name, 19.46, 2.79, 18.13, 3.57, 0.62, pi)
    zone(f, 19.46, 23, 11.91, 9.32, name)
    lakeCafe(f)
  })
  umbrellas(p)
  viewpoint(p, '行政楼 B102', -1.89, -12.64, 8, 1, 0.016)
  viewpoint(p, '湖畔餐厅一楼', -6.57, 7.37, 120, 1, 0.025)
  viewpoint(p, '湖畔二楼观景', -5.56, 8.21, -61, 2, 0.14)
}

function courtyard(f) {
  for (const j of [-1, 1]) {
    const z = j < 0 ? northCourt : southCourt
    const x = j * court,
      span = southCourt - northCourt
    const mid = (southCourt + northCourt) / 2
    if (!f.i) {
      wallWithDoors(f, -court, court, z, [[0, 2.92]], ivory, 3.04)
      for (let s of [-1, 1]) {
        planter(f, 5 * s, z - j * 2.24, 4.18)
        const a = 6.44 * s,
          b = mid + j * 3.86
        partition(f, timber, a, b, 3.4, 0.77, 0.49)
        box(walnut, a, 0.73, b + j * 0.36, 3.4, 0.52, 0.1)
        box(stone, s * 2.87, 0.016, b, 0.078, 0.032, 6.84)
      }
    } else {
      partition(f, 0xc1a891, 0, z, court * 2, 0.22, 1.04)
      box(steel, 0, 1.14, z, court * 2, 0.081, 0.114)
    }
    partition(f, 0xc1a891, x, mid, 0.22, span, 1.04)
    box(steel, x, 1.14, mid, 0.111, 0.076, span)
    for (let i = 0; i <= 5; i++)
      box(cream, x, f.height / 2, northCourt + (i * span) / 5, 0.32, f.height, 0.32)
  }
  if (!f.i) zone(f, 0, (southCourt + northCourt) / 2, court * 2, southCourt - northCourt, '内庭')
}

// Recessed luminous ceiling, wood panelling, pale upholstered chairs and a
// rectangular hollow conference table from the university's 20th anniversary
// photographs. A301 capacity is published; the pictured room number is unknown.
function boardroom(f, z) {
  zone(f, 0, z, 22, 10.4, 'A301 会议室')
  const panel = 0xbb7745
  box(panel, 0, 1.92, z - 5.11, 21.89, 3.84, 0.1)
  for (let side of [-1, 1]) {
    box(panel, 10.84 * side, 1.99, z, 0.26, 3.96, 10.27)
    for (let i = -5; i <= 5; i++) box(timber, side * 10.692, 1.9, z + i * 0.916, 0.024, 3.6, 0.025)
    box(0x8d332f, side * 10.59, 1.85, z + side * 3.31, 0.15, 3.44, 2.9)
    box(0xf3e7ce, 0, 3.64, z + side * 2.77, 19, 0.47, 0.59)
    box(walnut, 0, 0.419, z + side * 1.65, 14.87, 0.78, 0.18)
    box(timber, 0, 0.81, z + side * 1.65, 15.53, 0.086, 1.03)
    box(walnut, side * 7.23, 0.42, z, 0.21, 0.76, 2.36)
    box(timber, side * 7.23, 0.81, z, 1.04, 0.085, 2.33)
    for (let i = -3; i <= 3; i++) lamp(f, i * 2.56, z + side * 1.19, 2.37, 2.12)
    for (let i = 0; i < 14; i++) {
      const x = (i - 6.5) * 1.038
      box(walnut, x, 0.28, z + side * 2.67, 0.47, 0.51, 0.55)
      box(paper, x, 0.51, z + side * 2.64, 0.63, 0.14, 0.62)
      box(paper, x, 0.893, z + side * 2.92, 0.644, 0.83, 0.143)
      box(0xf4d4bf, x, 0.919, z + side * 1.72, 0.27, 0.147, 0.06)
      cyl(0xebf7f5, x + 0.33, 0.959, z + side * 1.69, 0.063, 0.24)
    }
    for (let i = 0; i < 6; i++) {
      const a = z + (i - 2.5) * 0.86
      box(walnut, side * 8.21, 0.28, a, 0.55, 0.51, 0.52)
      box(paper, side * 8.21, 0.51, a, 0.62, 0.14, 0.63)
      box(paper, side * 8.49, 0.893, a, 0.15, 0.83, 0.644)
    }
  }
  barrier(f, 0, z, 17.17, 6.04, 1.34)
  box(iron, 0, 3.42, z, 0.086, 0.79, 0.081)
  box(0x595851, 0, 2.99, z, 0.49, 0.2, 0.38)
  sign('中 山 大 学', 10.669, 2.31, z, 4.88, 1.27, -pi / 2, '#b97846', '#40291f')
  sign('A301  ·  会议室', 0, 2.89, z + 5.51, 3.48, 0.55, 0)
}

export function administrationA() {
  const d = 23.5 * S
  const p = buildingPlan(
    U(653),
    W(391.5),
    2 * w,
    2 * d,
    '行政会议中心 A 座',
    [base, 9.49, 13.63, 17.77, 21.91],
    26,
  )
  p.openRoof = true
  const s = stair(-19, -3)
  stairsFor(p, [s])
  p.map = (c, i) => {
    if (i) {
      c.fillStyle = '#729679'
      c.fillRect(-court, northCourt, court * 2, southCourt - northCourt)
    }
    stairMap(p, c, i)
  }
  for (const side of [-1, 1])
    p.entries.push({ side, x: 0, half: 2.85, length: 0.78, height: () => base })
  buildFloors(p, (f) => {
    f.name = f.i ? '环廊' : '大堂'
    floorPlate(p, f, stone, ivory, ringSlab)
    placement.interior = false
    courtyard(f)
    for (const j of [-1, 1]) {
      partition(f, ivory, j * (w - 0.19), 0, 0.38, d * 2)
      box(brick, j * (w - 0.02), f.height / 2, 0, 0.16, f.height, d * 2)
      const z = j * (d - 0.2)
      const gaps = f.i ? [] : [[0, 2.85]]
      wallWithDoors(f, -w, w, z, gaps, ivory, 3.12)
      for (let k of [-1, 1]) {
        const a = f.i ? 0 : 2.85
        box(brick, (w + a) * 0.5 * k, f.height / 2, j * d, w - a, f.height, 0.14)
      }
      if (!f.i) {
        box(brick, 0, 3.57, j * d, 5.74, 0.97, 0.14)
        sign('行 政 会 议 中 心    A', 0, 3.63, j * (d + 0.21), 5.73, 0.69, j === 1 ? 0 : pi)
        box(cream, 0, 3.96, j * (d + 0.72), 7.12, 0.18, 1.68)
      }
    }
    liftDoors(p, f, 20.2, 1.23)
    placement.interior = true
    for (const j of [-1, 1]) {
      const x = j * 15.43
      for (let k = -2; k <= 2; k++) lamp(f, j * 12.39, k * 8, 0.57, 2.88)
      if (j === 1)
        for (let z of [-14.48, 18.599]) {
          for (let k = -2; k <= 2; k++) lamp(f, k * 8, z, 2.99, 0.57)
        }
      if (!f.i) {
        for (const z of [-23.01, 23.16]) {
          partition(f, timber, x, z, 8.5, 1.31, 1.08)
          box(ivory, x, 1.12, z, 8.73, 0.13, 1.48)
          sign('综合服务', x, 2.2, z + (z > 0 ? 4.61 : -4.61), 5.13, 1.04, z > 0 ? pi : 0)
          planter(f, x + 5.56, z)
        }
      } else {
        for (let k = 0; k < 3; k++) desk(f, j * (6.35 + k * 5.53), 24.68, 3.7, k !== 2, true)
        planter(f, j * 22, 24.48)
        partition(f, ivory, j * 11.03, -22.38, 0.21, 11.67)
        shelf(f, j * 17.72, -26.74, 8.83, 5, f.i)
        desk(f, j * 18.16, -21.59, 5.66, true, true)
      }
    }
    if (f.i) {
      const z = -22.97
      wallWithDoors(f, -11.04, 11.04, z + 5.31, [[0, 1.92]])
      if (f.i === 2) boardroom(f, z)
      else {
        zone(f, 0, z, 22, 10.54, '研讨室')
        for (let j of [-1, 1])
          for (let k of [-1, 1]) {
            desk(f, j * 5.29, z + k * 2.14, 5.44, false, true)
            lamp(f, j * 5.29, z + k * 2.14, 3.63, 0.92)
          }
        box(jade, 0, 1.87, z - 5.17, 11.4, 2.18, 0.22)
      }
    }
  })
  viewpoint(p, '行政楼内庭', 0, 12.41, 161, 1, -0.13)
  viewpoint(p, '行政楼 A301', -9.46, -19.62, 106, 3, 0.057)
}
