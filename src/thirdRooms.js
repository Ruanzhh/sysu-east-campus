// Third and fourth dining rooms share a kitchen wall. The island end and
// the stairs are left open, so the rooms can be toured in a continuous loop.
import { T, pi, sin, cos, box, cyl, oval, rod, sign, white, steel, block, placement } from './engine.js'
import { third, frame, storey, roomBlock } from './diningPlan.js'
import { seated, table, counters, contact, bakeContacts } from './diningRooms.js'

const paper = 0xfff8e4,
  aluminium = 0xb0b5b1,
  tan = 0xa9603a,
  wood = 0xc07d49,
  graphite = 0x373c41
const lamp = new T.Color(2.46, 2.83, 3.16)
const stalls = [
  [
    ['烧 腊', '#b4472e'],
    ['萌锅蒸饭', '#218371'],
    ['麻辣烫', '#bb342e'],
    ['面 馆', '#188b9c'],
    ['盖浇饭', '#92412b'],
    ['老上海馄饨', '#426e33'],
    ['蒸 菜', '#b65d24'],
    ['自选菜', '#267273'],
    ['汤 粉', '#9e3025'],
  ],
  [
    ['小 炒', '#794332'],
    ['小 炒', '#794332'],
    ['蒸 饭', '#386b64'],
    ['汤 面', '#386b64'],
    ['自选菜', '#386b64'],
    ['自选菜', '#386b64'],
    ['面 食', '#28525c'],
    ['西北风味', '#1f5250'],
    ['西北风味', '#1f5250'],
  ],
]
function queue(x, z) {
  for (const d of [z, z - 1.72]) {
    cyl(steel, x, 0.049, d, 0.217, 0.092)
    cyl(aluminium, x, 0.52, d, 0.044, 0.92)
    cyl(graphite, x, 0.99, d, 0.07, 0.17)
  }
  box(0xc53330, x, 0.969, z - 0.86, 0.033, 0.103, 1.719)
  roomBlock(x, z - 0.86, 0.213, 1.86, 1.04)
}
function plant(x, z) {
  cyl(paper, x, 0.299, z, 0.337, 0.59)
  cyl(0x594637, x, 0.617, z, 0.319, 0.058)
  for (let j = 0; j < 6; j++) {
    const t = (j * pi) / 3,
      dx = 0.183 * cos(t),
      dz = 0.183 * sin(t)
    rod(0x588442, [x, 0.62, z], [x + dx, 0.985, z + dz], 0.021)
    oval(j % 2 ? 0x71a548 : 0x52873e, x + dx, 0.94 + (j % 3) * 0.093, z + dz, 0.174, 0.304, 0.157)
  }
  contact(x, z, 0.61, 0.6)
  roomBlock(x, z, 0.56, 0.56)
}
function banquette(x, z, i) {
  contact(x, z, 1.83, 2)
  roomBlock(x, z, 2.19, 2.74, 1.42)
  box(steel, x, 0.367, z, 0.12, 0.71, 0.65)
  box(paper, x, 0.773, z, 1.71, 0.089, 1.07)
  box(wood, x, 0.716, z, 1.56, 0.058, 0.94)
  for (const j of [-1, 1]) {
    const d = z + j * 1.02
    box(0x918779, x, 0.115, d, 1.96, 0.23, 0.55)
    box(0xe6dcca, x, 0.264, d, 2.09, 0.32, 0.624)
    box(tan, x, 0.48, d, 2.09, 0.148, 0.676)
    box(paper, x, 0.76, d + j * 0.306, 2.13, 1.34, 0.139)
    box(0xd0c4b1, x, 1.433, d + j * 0.306, 2.16, 0.052, 0.165)
    for (const h of [0.713, 1.009]) box(tan, x, h, d + j * 0.185, 2.095, 0.281, 0.156)
    if ((i + j) % 4 === 0) {
      const q = x - j * 0.42
      seated(q, d - j * 0.174, j, [0x8cb097, 0xc0896b, 0x6692b3, 0xc9a764][(i >> 1) % 4])
      box(0x648784, q, 0.842, z + j * 0.235, 0.692, 0.034, 0.437)
      cyl(white, q, 0.898, z + j * 0.235, 0.18, 0.081)
      cyl(i % 3 ? 0xad743f : 0x70a847, q, 0.946, z + j * 0.235, 0.145, 0.028)
      cyl(0xf2c47b, q + j * 0.393, 0.963, z + j * 0.247, 0.075, 0.28)
    }
  }
}
function services(floor) {
  // Nine-metre grid running between the entrance gallery and service line.
  for (let x = 9; x <= 81; x += 9)
    for (const z of [10.75, 17.75, 26.8]) {
      if (x === 9 && z < 17) continue
      if (x === 81 && z > 24) continue
      if (floor === 2 && x >= 27 && x <= 54 && z > 11) continue
      const h = floor === 2 ? 4.94 : 4.23
      box(paper, x, h / 2, z, 0.756, h, 0.756)
      box(0xc5b9ab, x, 0.231, z, 0.79, 0.462, 0.79)
      box(0xe6ddd2, x, h - 0.35, z, 0.85, 0.63, 0.85)
      roomBlock(x, z, 0.742, 0.742, h)
    }
  // Service area ends short of the diagonal gallery. Its doors are scenery.
  box(0xd6cfbb, 34.79, 2.38, 32.51, 60.2, 4.76, 0.32)
  roomBlock(34.79, 32.51, 60.2, 0.39, 4.76)
  box(0xd6cfbb, 64.79, 2.38, 37.13, 0.34, 4.76, 9.32)
  roomBlock(64.79, 37.13, 0.38, 9.32, 4.76)
  for (const x of [7.21, 63.88]) {
    box(steel, x, 1.37, 32.24, 1.69, 2.74, 0.18)
    box(0x737d77, x, 1.31, 32.13, 1.52, 2.58, 0.05)
    box(0x31454b, x, 1.89, 32.088, 0.68, 0.64, 0.043)
  }
}
function overhead(f) {
  placement.interior = true
  for (const z of [13.55, 20.47, 27.47]) {
    const start = z < 16 ? 12 : 9,
      end = z > 26 ? 73 : 78
    const w = end - start,
      x = (start + end) / 2
    if (!f) {
      box(0x747d81, x, 3.983, z, w, 0.41, 0.85)
      for (let i = 0; i < w; i += 3) box(0x53595c, start + i, 3.957, z, 0.059, 0.48, 0.92)
      rod(0xb43930, [start, 3.812, z + 1.11], [end, 3.812, z + 1.11], 0.064)
    }
    for (let q = 12.6; q < end; q += 9) {
      box(f ? paper : 0xb3b4aa, q, 3.81, z, 1.51, 0.193, 1.48)
      box(graphite, q, 3.695, z, 1.34, 0.039, 1.36)
      box(0xd4d3bf, q, 3.653, z, 1.06, 0.052, 1.05)
      if (f) box(lamp, q, 3.983, z - 1.21, 2.3, 0.085, 0.64)
    }
    for (let q = start + 1.7; q < end; q += 3.01) {
      const d = z + 1.76
      if (!f) {
        cyl(graphite, q, 3.84, d, 0.023, 0.742)
        cyl(graphite, q, 3.441, d, 0.216, 0.241)
        cyl(graphite, q, 3.569, d, 0.13, 0.13)
        cyl(lamp, q, 3.31, d, 0.201, 0.038)
      } else box(lamp, q, 4.121, d, 1.36, 0.147, 0.464)
    }
  }
  for (let x = 18; x < 80; x += 9) {
    const end = x > 72 ? 17.74 : 31.8
    box(f ? 0xe6e0d5 : 0x65676a, x, f ? 4.08 : 4.04, (end + 8) / 2, 0.62, 0.38, end - 8)
    if (!f) rod(0xa83831, [x + 1.22, 3.726, 8], [x + 1.22, 3.726, end], 0.043)
  }
  placement.interior = false
}

// Booths along the central aisle in the 00:58 ground-floor shot, with
// freestanding dining tables beyond. Leave transverse paths at every entrance.
function diningFloor(f) {
  overhead(f)
  counters(frame(third, 62.75, 32.5, pi), 9, f, 0, stalls[f])
  if (!f)
    counters(frame(third, 18, 10.66), 4, 0, 0, [
      ['粉 面', '#1e7371'],
      ['小 吃', '#8e3928'],
      ['饮 品', '#366a45'],
      ['点 心', '#ae7134'],
    ])
  placement.tr = third
  if (!f) {
    box(0xe7dcd0, 29.92, 2.07, 10.44, 23.85, 4.15, 0.31)
    roomBlock(29.92, 10.44, 23.85, 0.31, 4.15)
    box(0x465c56, 29.92, 1.53, 10.21, 23.38, 0.169, 0.17)
    sign('二楼第四食堂  ↗', 37, 2.56, 10.234, 5.63, 0.82)
    sign('三饭就餐区   ←', 24, 2.56, 10.234, 5.63, 0.82)
  }
  placement.interior = true
  for (let j = 0; j < 9; j++) queue(9.2 + j * 5.95, 30.33)
  for (const x of [15, 25.76, 39.2, 59.21, 68.6]) plant(x, 26.82)
  for (const x of [47.1, 51.43, 60.28, 65.7, 69.86, 74.2]) plant(x, 5.21)
  for (const x of [49.5, 76.5]) {
    for (const s of [-1, 1]) cyl(steel, x + s * 1.47, 3.77, 8.21, 0.027, 0.86)
    const label = f ? '四饭就餐区  ↑' : '← 四饭楼梯      四饭楼梯 →'
    box(steel, x, 3.18, 8.21, 4.78, 0.615, 0.11)
    sign(label, x, 3.18, 8.14, 4.68, 0.568)
  }
  if(f)placement.chapter=4
  let i = 0
  for (const z of [17.73, 23.56])
    for (const x of [
      15.58, 20.4, 24.56, 29.4, 33.6, 38.4, 42.6, 47.4, 51.6, 58.6, 61, 65.44, 70, 74.24,
    ]) {
      if (!f) banquette(x, z, i++)
      else table(x, z, f, i++)
    }
  for (const x of [47.44, 51.64, 59.51, 64.89, 69.4, 74.4, 78.62]) table(x, 11.31, f, i++)
  if (f) for (const x of [20.46, 24.6, 29.4, 33.6, 38.4]) table(x, 11.32, f, i++, 'long')
  for (const x of [4.41, 9.28, 15.46, 20.46, 24.59, 29.34]) table(x, 4.85, f, i++)
  for (const x of [5.76, 9.37, 12.62]) table(x, 20.65, f, i++)
  placement.chapter=0
  sign(f ? '第四食堂' : '第三食堂', 9.42, 2.655, 17.78, 0.73, 1.59, pi / 2, '#334e45')
}
// The 2016 production and the room behind this panel are fictional.
export let wingDoor
function rehearsalRoom() {
  // Same plan coordinates as the auditorium. Only the panel slides open.
  for (const [z, depth] of [
    [16.48, 13.08],
    [28.87, 7.22],
  ]) {
    box(0xf2e4ca, 26.33, 2.52, z, 0.27, 5.03, depth)
    roomBlock(26.33, z, 0.29, depth, 5)
  }
  box(0xf2e4ca, 26.33, 3.84, 24.14, 0.27, 2.36, 2.24)
  wingDoor = block(26.33, 24.14, 0.27, 2.24, 2.66, '', placement.level)
  for (const [q, d, w, l] of [
    [19.76, 24.14, 0.19, 8.03],
    [23.04, 20.15, 6.57, 0.18],
    [23.04, 28.13, 6.57, 0.18],
  ]) {
    box(0xbcaf9f, q, 2.46, d, w, 4.92, l)
    roomBlock(q, d, w, l, 4.92)
  }
  // Desks, telephone stand, rear console and bench.
  for (const args of [
    [22.38, 20.77, 2.61, 1.06],
    [22.38, 27.5, 2.61, 1.06],
    [25.59, 22.32, 0.88, 1.06],
    [20.44, 24.14, 1.1, 2.6],
    [20.39, 26.63, 1.02, 1.8],
  ])
    roomBlock(...args)
}
// Black stage masking, green wings, a drop screen and rows of blue folding
// seats, based on the faculty event photos. The complete hall plan is inferred.
function auditorium() {
  const teal = 0x226357,
    night = 0x21222b,
    blue = 0x30468a
  for (const x of [26.33, 57.67]) {
    if (x === 26.33) rehearsalRoom()
    else {
      box(0xf2e4ca, x, 2.52, 21.21, 0.27, 5.03, 22.54)
      roomBlock(x, 21.21, 0.29, 22.54, 5)
    }
    for (let j = 0; j < 7; j++) {
      if (x === 26.33 && j === 4) continue
      const z = 11.86 + j * 3.07
      box(wood, x, 1.01, z, 0.35, 2.04, 2.94)
      box(0xe6cfb3, x, 3.21, z, 0.381, 2.01, 2.38)
      box(lamp, x, 3.51, z, 0.4, 0.282, 0.576)
    }
  }
  // Deep proscenium, fluted drapes and stepped apron.
  box(wood, 42, 0.314, 29.27, 31.13, 0.63, 6.4)
  box(0xe2ad6d, 42, 0.66, 29.27, 31.14, 0.091, 6.43)
  box(0x804429, 42, 0.31, 25.94, 26, 0.61, 0.52)
  box(wood, 42, 0.59, 25.92, 26.1, 0.09, 0.64)
  roomBlock(42, 29.05, 31.14, 6.87, 0.76)
  box(night, 42, 2.74, 31.68, 30.96, 4.194, 0.39)
  box(paper, 42, 4.4, 26.29, 31.16, 0.79, 1.04)
  box(0xc0a370, 42, 4.18, 25.73, 31.18, 0.09, 0.156)
  for (let j = -25; j <= 25; j++) cyl(j % 2 ? night : 0x191923, 42 + j * 0.584, 2.64, 31.39, 0.342, 4.02)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 10; j++)
      cyl(j % 2 ? teal : 0x1c6750, 42 + s * (11.42 + 0.403 * j), 2.59, 26.75, 0.274, 3.96)
    for (let i = 0; i < 2; i++) {
      box(night, 42 + s * 10.29, 1.22 + i * 0.96, 26.75, 1.04, 0.95, 0.92)
      oval(0x30353b, 42 + s * 10.29, 1.22 + i * 0.96, 26.28, 0.357, 0.355, 0.05)
    }
  }
  box(0xf1e6d0, 42, 2.844, 30.69, 9.4, 3.44, 0.126)
  sign('至善园 · 学生活动中心', 42, 2.81, 30.598, 9.15, 3.21, pi, '#226059', '#f7e7b3')
  for (const z of [12.99, 18.57, 23.67]) {
    box(0xdeceae, 42, 4.605, z, 31.1, 0.46, 1.71)
    for (let j = -4; j <= 4; j++) {
      const x = 42 + j * 3.13
      if (z < 22) box(lamp, x, 4.326, z, 1.93, 0.12, 0.457)
      else {
        cyl(night, x, 4.202, z, 0.152, 0.416)
        cyl(lamp, x, 3.975, z, 0.129, 0.05)
      }
    }
  }
  placement.interior = true
  for (let row = 0; row < 6; row++) {
    const z = 13.6 + row * 1.87
    for (const s of [-1, 1])
      for (const lane of [0, 1]) {
        const q = 42 + s * (4.14 + lane * 6.97)
        roomBlock(q, z, 4.81, 0.813, 1.012)
        contact(q, z, 3.2, 0.76)
        for (let i = -2; i <= 2; i++) {
          const x = q + 0.959 * i
          box(blue, x, 0.471, z, 0.651, 0.094, 0.56)
          box(blue, x, 0.856, z - 0.258, 0.672, 0.402, 0.122)
          box(0x8d97a7, x, 1.005, z - 0.327, 0.192, 0.048, 0.032)
          for (const k of [-1, 1]) {
            const a = x + k * 0.268
            rod(steel, [a, 0.035, z - 0.256], [a, 0.564, z + 0.157], 0.031)
            rod(steel, [a, 0.035, z + 0.248], [a, 0.82, z - 0.261], 0.03)
          }
        }
      }
  }
  placement.interior = false
  for (const x of [5.22, 10.41, 15.65, 21.17, 63.39, 69.21, 74.21]) table(x, 6.29, 2, x | 0, 'lightWall')
}
// A fictional club room in the bay beside the auditorium.
function tileRoom(x, poker = false) {
  const z = 22.3,
    green = 0x176354
  for (const [q, d, w, l] of [
    [x, z + 3.6, 7.4, 0.16],
    [x - 3.7, z, 0.16, 7.35],
    [x + 3.7, z, 0.16, 7.35],
    [x - 2.55, z - 3.6, 2.3, 0.16],
    [x + 2.55, z - 3.6, 2.3, 0.16],
  ]) {
    box(0xe9dbb9, q, 2.25, d, w, 4.5, l)
    box(0x82502f, q, 0.51, d, w + 0.035, 1.02, l + 0.035)
    roomBlock(q, d, w, l, 4.5)
  }
  box(wood, x, 3.52, z - 3.6, 3, 1.96, 0.18)
  sign(
    poker ? '星河牌室 · 德州扑克' : '竹影牌室 · 川麻',
    x,
    3.06,
    z - 3.72,
    2.84,
    0.68,
    pi,
    '#145746',
    '#ffe5a7',
  )
  sign(poker ? '星河牌室' : '竹影牌室', x, 2.22, z + 3.49, 3.6, 0.87, pi, '#145746', '#ffe5a7')
  cyl(steel, x, 3.54, z, 0.022, 1.94)
  cyl(0xd29c47, x, 2.63, z, 0.62, 0.15)
  cyl(lamp, x, 2.55, z, 0.59, 0.04)
  box(wood, x, 0.4, z, 0.57, 0.8, 0.57)
  if (poker) {
    cyl(0x563322, x, 0.8, z, 1.34, 0.16)
    cyl(0x14545b, x, 0.89, z, 1.24, 0.035)
    roomBlock(x, z, 2.65, 2.65)
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3,
        q = Math.sin(a),
        d = Math.cos(a)
      cyl(wood, x + q * 1.65, 0.25, z + d * 1.65, 0.25, 0.5)
      cyl(0x204660, x + q * 1.65, 0.53, z + d * 1.65, 0.28, 0.09)
      roomBlock(x + q * 1.65, z + d * 1.65, 0.52, 0.52)
      cyl(i % 2 ? 0xe2ac43 : 0xb33838, x + q * 0.84, 0.96, z + d * 0.84, 0.079, 0.12)
    }
    for (let i = -2; i <= 2; i++) box(paper, x + i * 0.21, 0.916, z, 0.17, 0.015, 0.26)
    return
  }
  box(0x49322b, x, 0.8, z, 1.48, 0.16, 1.48)
  box(green, x, 0.89, z, 1.35, 0.03, 1.35)
  roomBlock(x, z, 1.5, 1.5)
  for (const k of [-1, 1]) {
    for (const [a, b] of [
      [k, 0],
      [0, k],
    ]) {
      const q = x + a * 1.13,
        d = z + b * 1.13
      box(wood, q, 0.22, d, 0.39, 0.44, 0.39)
      box(green, q, 0.48, d, 0.5, 0.1, 0.5)
      box(wood, q + a * 0.24, 0.76, d + b * 0.24, a ? 0.06 : 0.5, 0.58, b ? 0.06 : 0.5)
      roomBlock(q, d, 0.5, 0.5)
      for (let i = -6; i <= 6; i++) {
        const u = x + a * 0.52 + b * i * 0.062,
          v = z + b * 0.52 + a * i * 0.062
        box(paper, u, 0.95, v, 0.055, 0.085, 0.055)
        box(0x22a893, u + a * 0.022, 0.95, v + b * 0.022, a ? 0.018 : 0.054, 0.086, b ? 0.018 : 0.054)
      }
    }
  }
  for (const q of [x - 2.85, x + 2.85]) plant(q, z + 2.82)
}
export function thirdRooms() {
  placement.tr = third
  for (let f = 0; f < 3; f++) {
    placement.level = storey(f)
    services(f)
    if (f < 2) diningFloor(f)
    else {
      auditorium()
      for (const [x, title, color] of [
        [63.39, '校园大富翁', 0x156352],
        [74.21, '阿瓦隆 · 星湖议会', 0x353461],
      ]) {
        box(color, x, 0.85, 6.29, 1.36, 0.04, 0.82)
        sign(title, x, 2.22, 6.29, 3.3, 0.78, 0, color === 0x156352 ? '#145746' : '#353461', '#ffe5a7')
      }
      tileRoom(67.5)
      tileRoom(75.5, true)
    }
    placement.tr = third
    // Keep the view towards the island open from the central window bay.
    for (const [i, [x, z]] of [
      [93, 5.35],
      [95.4, 11.38],
      [98.87, 4.96],
      [99.14, 10.76],
      [86.32, 11.61],
    ].entries())
      table(x, z, f, i)
    placement.interior = true
    for (const x of [91.1, 97.36]) plant(x, 13.2)
    for (const d of [5.26, 8.53, 11.7]) {
      cyl(steel, 96.47, 3.93, d, 0.026, 1.14)
      oval(0xf1c788, 96.47, 3.39, d, 0.35, 0.203, 0.35)
      cyl(lamp, 96.47, 3.26, d, 0.236, 0.06)
    }
    placement.interior = false
  }
  bakeContacts()
}
