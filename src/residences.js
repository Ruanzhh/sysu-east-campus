import {
  S,
  U,
  W,
  pi,
  abs,
  sin,
  cos,
  mesh,
  cube,
  ball,
  box,
  cyl,
  sign,
  cream,
  white,
  stone,
  steel,
  glass,
  block,
  cover,
  placement,
} from './engine.js'

// Each centre is read separately from the school plan, including the offsets
// at the end of each row. The final sign is the end facing the main lane.
const mingde = [
  [640, 951, 1, -1],
  [593, 984, 2, 1],
  [645, 998, 3, -1],
  [649, 1046, 5, -1],
  [599, 1050, 8, 1],
  [653, 1090, 7, -1],
  [603, 1094, 10, 1],
  [657, 1134, 9, -1],
  [607, 1139, 12, 1],
]
const zhishan = [
  [794, 1235, 1, 52],
  [726, 1241, 2, 55],
  [800, 1284, 3, 49],
  [731, 1290, 4, 50],
  [805, 1330, 5, 48],
  [741, 1336, 6, 46],
  [810, 1391, 7, 48],
  [747, 1398, 8, 49],
  [815, 1438, 9, 48],
  [751, 1444, 10, 49],
]
const shensi = [
  [627, 1376, 5, 49],
  [571, 1416, 6, 49],
  [652, 1417, 7, 49],
  [601, 1452, 8, 48],
  [679, 1462, 9, 41],
  [635, 1489, 10, 41],
]
const plaster = 0xfff9e9,
  honey = 0xe0b779,
  peach = 0xcf927a,
  cool = 0x3b6267,
  shade = 0x354852,
  dark = 0x243e47

function place(u, w, a) {
  placement.tr = { x: U(u), z: W(w), a, k: 1, y: 1 }
}
function solid(x, z, w, d, h, c, name) {
  box(c, x, h / 2, z, w, h, d)
  block(x, z, w, d, h, name)
}

// A pair of open-access galleries looks into the slot between the wings.
// Balcony bays face the street. Keep the arcade cut through both ground floors.
function dorm(name, u, w, n, side, length, angle, color, shop) {
  place(u, w, angle)
  const width = length * S,
    half = width / 2,
    gap = 3.1,
    depth = 8.55,
    separation = 8.32,
    h = 21.6
  const count = Math.round((width - 4) / 4.18),
    spacing = (width - 4) / count
  const id = name + ' ' + n + ' 号'
  box(0xd6c7b2, 0, 0.018, 0, width + 0.54, 0.041, 26.8)
  for (const j of [-1, 1]) {
    const z = j * separation,
      face = z + j * (depth / 2),
      inner = z - j * (depth / 2)
    box(color, 0, 12.53, z, width, 18.14, depth)
    box(plaster, 0, h, z, width + 1.2, 0.65, depth + 2.69)
    box(0xb7b4a5, 0, h + 0.36, z, width - 0.6, 0.15, depth - 0.5)
    box(0xa3a99e, side * (half - 6.7), h + 1.01, z, 7.2, 1.22, 4)
    box(plaster, 0, 3.32, z, width + 0.57, 0.57, depth + 2.77)
    cover(0, z, width + 0.56, depth + 2.72, 3.025)
    for (const end of [-1, 1]) {
      const size = half - gap - 1.55,
        X = end * (gap + size / 2)
      solid(X, z, size, depth - 1.36, 3.16, 0xcdc1a9, id)
      box(cool, X, 1.73, face - j * 0.61, size - 0.42, 2.23, 0.23)
      box(steel, X, 1.57, inner + j * 0.59, size - 0.46, 2.78, 0.29)
      box(0xa6c3bb, X, 2.29, face - j * 0.472, size - 0.56, 0.44, 0.067)
      box(plaster, X, 0.53, face - j * 0.48, size - 0.12, 0.13, 0.58)
      // Notice boards frame the clear opening in the pilotis.
      if (j === -1) {
        const board = end * (gap + 1.74)
        box(0x426062, board, 1.58, face + 0.38, 2.7, 1.58, 0.18)
        for (let s = -1; s <= 1; s++) {
          box(s === 0 ? 0xebd9a1 : 0xe3e3cd, board + s * 0.794, 1.58, face + 0.272, 0.694, 1.17, 0.052)
          for (let row = 0; row < 3; row++)
            box(
              row === 0 ? 0x438581 : 0x86a8a2,
              board + s * 0.794,
              1.94 - row * 0.225,
              face + 0.236,
              0.5,
              row === 0 ? 0.131 : 0.062,
              0.028,
            )
        }
      }
      for (let q = 0; q < 2; q++) {
        const x = end * (q ? half - 0.52 : gap + 0.06)
        box(plaster, x, 1.55, face + j * 0.71, 0.54, 3.1, 0.56)
        block(x, face + j * 0.71, 0.54, 0.56, 3.1)
      }
      box(plaster, end * (half - 0.48), 12.44, face, 0.97, 18.32, 2.01)
      box(plaster, end * (half - 1.29), 12.53, inner, 0.59, 18.28, 1.79)
      box(color, end * half, 12.49, z, 0.3, 17.81, depth - 0.95)
      // Vertical teal screens stand out on the otherwise solid ends.
      box(plaster, end * (half + 0.13), 12.55, face - j * 0.72, 0.26, 18.07, 1.56)
      box(cool, end * (half + 0.28), 12.55, face - j * 0.72, 0.089, 17.8, 1.11)
    }
    for (let i = 0; i < 6; i++) {
      const y = 3.5 + i * 3
      box(shade, 0, y + 1.55, face, width - 3.4, 2.83, 0.28)
      box(cool, 0, y + 1.83, inner, width - 3.63, 2.55, 0.24)
      box(color, 0, y + 0.49, face + j * 0.97, width - 2.22, 0.96, 0.18)
      box(plaster, 0, y + 0.015, face + j * 0.57, width + 0.12, 0.22, 1.33)
      box(steel, 0, y + 1.06, face + j * 0.97, width - 2.2, 0.074, 0.094)
      box(0x90afb0, 0, y + 2.57, face + j * 0.164, width - 3.34, 0.064, 0.068)
      box(steel, 0, y + 2.5, face + j * 0.53, width - 3.41, 0.043, 0.052)
      box(plaster, 0, y + 0.02, inner - j * 0.86, width + 0.17, 0.24, 1.83)
      box(color, 0, y + 0.57, inner - j * 1.59, width, 1.02, 0.21)
      box(steel, 0, y + 1.21, inner - j * 1.6, width, 0.062, 0.077)
      for (const end of [-1, 1]) {
        box(plaster, end * (half + 0.116), y, z, 0.36, 0.13, depth)
        box(0x526867, end * (half + 0.19), y + 1.6, z - j * 0.72, 0.055, 0.51, 0.78)
      }
      for (let b = (n + i + 1) % 3; b < count; b += 3) {
        const X = -half + 2 + spacing * (b + 0.5)
        const cloth = [0x8bcbca, 0xc9938a, 0xe5dbc4, 0x678faa, 0xfcf5dd][(b + n * 3 + i) % 5]
        box(cloth, X, y + 1.97, face + j * 0.46, 0.94, 0.99, 0.12)
        if ((i + b) % 2) box(cloth, X, y + 2.31, face + j * 0.47, 1.39, 0.33, 0.12)
        if (b % 2 === 0) box(0xe4e6de, X + 1.14, y + 2.16, face + j * 0.28, 0.78, 0.61, 0.35)
      }
    }
    for (let i = 0; i <= count; i++) {
      const x = -half + 2 + spacing * i
      box(plaster, x, 12.49, face + j * 0.54, 0.32, 18.05, 1.27)
      if (i % 2 === 0) box(plaster, x, 12.5, inner - j * 1.47, 0.27, 18.08, 0.45)
      if (i % 3 === 0) box(0x557876, x + 0.37, 12.53, face + j * 1.02, 0.57, 18.04, 0.17)
      if (i < count) {
        const x0 = x + spacing / 2
        // A transom and a narrow sliding pane at the back of each balcony.
        box(0x729096, x0 + 0.49, 12.54, face + j * 0.161, 0.075, 17.98, 0.08)
        if (abs(x0) > gap + 0.21) box(plaster, x0, 1.69, face - j * 0.4, 0.115, 2.66, 0.17)
      }
    }
  }
  // Rounded open stair landings tie the wings together at the street end.
  const X = side * (half - 2.07)
  for (let i = 0; i < 7; i++) {
    const y = 3.28 + i * 3
    cyl(plaster, X, y, 0, 2.61, 0.23)
    if (i < 6) {
      cyl(0xdcd8cb, X, y + 0.51, 0, 2.49, 0.86)
      box(0xe0d2b9, X, y + 0.08, 0, 4, 0.21, 9.24)
      mesh(cube, 0xb6a492, X, y + 1.59, 0, 2, 0.19, 6.28, 0, 0.49)
    }
  }
  box(plaster, X, 2.93, 0, 4.81, 0.3, 9.54)
  box(0x425b5c, X, 1.44, 0, 1.08, 2.88, 7.31)
  block(X, 0, 1.08, 7.31, 3)
  cover(X, 0, 5.1, 9.4, 2.78)
  const dir = (side * pi) / 2
  const face = side * (half + 0.76)
  box(0x33564d, face, 3.29, 0, 0.37, 1.43, 6.2)
  sign(id, face + side * 0.199, 3.29, 0, 5.89, 1.18, dir, '#205c52')
  if (shop) shopfront(half * side, 7.9, dir, 7.03, shop, 0x457361, '#28635e')
  if (name === '至善园' && n === 4)
    shopfront(half * side, -8, dir, 6.63, '打印 · 复印', 0x637383, '#445968')
}

// All dimensions of a shopfront are in its parent block's local frame.
function shopfront(x, z, a, width, name, tint, bg) {
  const c = cos(a),
    s = sin(a)
  const panel = (col, u, y, d, w, h, l) => box(col, x + u * c + d * s, y, z - u * s + d * c, w, h, l, a)
  panel(0x26404a, 0, 1.47, 0, width, 2.92, 0.29)
  panel(0x457175, 0, 1.57, 0.14, width - 0.22, 1.91, 0.11)
  for (let j = -3; j <= 3; j++) panel(stone, (j * width) / 6, 1.42, 0.28, 0.079, 2.76, 0.11)
  for (let j of [-1, 1]) {
    panel(0xf9dfac, j * width * 0.309, 1.46, 0.254, width * 0.197, 1.27, 0.065)
    panel(tint, j * width * 0.309, 1.86, 0.31, width * 0.17, 0.32, 0.056)
    panel(cream, j * 0.21, 1.31, 0.41, 0.059, 0.66, 0.081)
  }
  panel(tint, 0, 2.98, 0.39, width, 0.91, 1.12)
  panel(cream, 0, 3.51, 0.44, width + 0.27, 0.16, 1.33)
  sign(name, x + s * 0.97, 2.99, z + c * 0.97, width - 0.19, 0.82, a, bg)
}

// University service centre faces the lane alongside the Middle Ring Road.
function serviceCentre() {
  place(495, 1059, 0.744)
  solid(0, 0, 90, 24, 14.86, 0xdbb184, '明德园 6 号')
  box(cream, 0, 14.86, 0, 91, 0.68, 25.54)
  for (const j of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const y = 5.62 + k * 3.33
      box(cool, 0, y, j * 12, 87, 2.1, 0.5)
      box(cream, 0, y - 1.05, j * 12.5, 89, 0.19, 1.18)
      box(cream, 0, y + 0.81, j * 12.41, 87, 0.09, 0.37)
      box(glass, j * 45, y, 0, 0.46, 2.3, 18)
    }
    for (let n = -10; n <= 10; n++) box(0xeee2cb, 4.16 * n, 8.95, j * 12, 0.31, 10.74, 0.78)
    for (let n = -2; n <= 2; n++) box(cream, j * 45, 8.95, n * 4.5, 0.72, 10.74, 0.57)
    box(plaster, 0, 3.69, j * 13, 90.3, 0.34, 2.67)
  }
  const row = [
    ['快递服务中心', 0x477ca6, '#37658c'],
    ['便利店', 0xdf7839, '#b55335'],
    ['眼镜店', 0x375563, '#294650'],
    ['打印 · 复印', 0x99623c, '#905532'],
    ['校园书店', 0x48766c, '#335d51'],
    ['咖啡', 0x4262a1, '#234680'],
  ]
  row.forEach(([n, col, bg], i) => shopfront(-36 + i * 14.4, -12.2, pi, 13.93, n, col, bg))
  shopfront(-45, 0, -pi / 2, 12.09, '快递驿站', 0x477ca6, '#37658c')
  sign('明德园 6 号 · 活动服务中心', 0, 4.14, -14.38, 17, 1.45, pi)
  for (let i = 0; i < 8; i++) {
    const x = -39 + i * 1.66
    box(0xb4cbcf, x, 1.09, -14.62, 1.56, 2.14, 0.56)
    box(i === 3 ? 0x3677a6 : 0xdbe4e1, x, 1.14, -14.94, 1.45, 1.97, 0.1)
    for (let k = 0; k < 4; k++) box(0x64888c, x, 0.46 + k * 0.45, -15.01, 1.43, 0.031, 0.062)
  }
  block(-33.17, -14.62, 13.35, 0.61, 2.18)
  // The clinic's open side faces the residence lane.
  place(557, 1026, 0.08)
  solid(-13, 0, 11.4, 37, 12.26, 0xe6d8bd, '门诊部')
  box(white, -13, 12.33, 0, 12.31, 0.52, 38)
  for (const j of [-1, 1]) {
    solid(3, j * 13, 21.6, 11, 12.26, 0xe5c6a6, '门诊部')
    box(plaster, 3, 12.29, j * 13, 22.5, 0.56, 11.87)
    for (let i = 0; i < 3; i++) {
      box(glass, 3, 2.4 + i * 4, j * 18.54, 19.42, 2.3, 0.27)
      box(glass, -18.63, 2.4 + i * 4, j * 12.46, 0.26, 2.3, 9.85)
      box(white, -18.86, 1.24 + i * 4, j * 12.46, 0.62, 0.16, 10.36)
      box(white, -18.85, 2.94 + i * 4, j * 12.46, 0.13, 0.077, 9.84)
      for (let m = -2; m <= 2; m++)
        box(0xbdd1ce, -18.82, 2.4 + i * 4, j * 12.46 + m * 1.97, 0.14, 2.31, 0.1)
      box(glass, 13.83, 2.42 + i * 4, j * 13, 0.29, 2.37, 8.92)
      box(cream, 13.94, 1.21 + i * 4, j * 13, 0.57, 0.17, 9.32)
    }
  }
  for (const j of [-1, 1]) {
    box(white, -18.88, 6.18, j * 6.8, 0.72, 12.31, 0.69)
    box(0x29727a, -19.19, 8.18, j * 5.79, 0.15, 7.6, 0.55)
    box(0x84a9ad, -18.94, 0.54, j * 12.43, 0.41, 1.07, 10.09)
    cyl(white, -22.35, 1.96, j * 5.43, 0.215, 3.91)
    block(-22.35, j * 5.43, 0.45, 0.45, 3.96)
    // Low planters leave the path down the middle of the forecourt open.
    box(0xc8b798, -20.2, 0.25, j * 12.09, 1.77, 0.5, 8.62)
    block(-20.2, j * 12.09, 1.77, 8.62, 0.78)
    for (let i = 0; i < 11; i++)
      mesh(ball, i % 2 ? 0x458469 : 0x75a457, -20.2, 0.72, j * (8.52 + i * 0.73), 0.79, 0.61, 0.74)
    box(cream, -19.31, 1.65, j * 4.77, 0.68, 3.3, 0.32)
    cyl(cream, -19.21, 1.55, j * 0.22, 0.052, 0.93)
  }
  box(0x396375, -18.76, 2, 0, 0.38, 3.9, 8.3)
  for (let i = -3; i <= 3; i++) box(0xbacac8, -18.99, 1.94, i * 1.36, 0.136, 3.84, 0.11)
  for (const h of [1.31, 1.53, 3.15])
    box(h === 1.31 ? 0x289687 : 0xbadad6, -19.03, h, 0, 0.081, 0.108, 8.28)
  box(0x337179, -23.04, 4.11, 0, 0.18, 0.31, 12.57)
  cover(-20.7, 0, 4.76, 12.6, 3.84)
  box(cream, -20.7, 4.1, 0, 4.76, 0.49, 12.6)
  sign('东校园门诊部', -23.15, 4.36, 0, 9.69, 1.29, -pi / 2, '#236870')
  for (const [w, h] of [
    [0.66, 2.26],
    [2.26, 0.66],
  ])
    box(0xc34539, -19, 8.3, 0, 0.49, h, w)
}

function staffApartments(u, w, n) {
  place(u, w, 0.755)
  const label = '教工公寓 ' + n + ' 号'
  for (const side of [-1, 1]) {
    const x = side * 16.1
    solid(x, 0, 9.45, 25.1, 19.5, 0xf0d1a3, label)
    box(cream, x, 19.65, 0, 10.24, 0.55, 26.5)
    for (let f = 0; f < 6; f++) {
      const y = 1.86 + 3.18 * f
      box(cool, x + side * 4.73, y, 0, 0.42, 1.95, 20)
      for (const j of [-1, 1]) {
        box(cream, x, y - 1.1, j * 11.96, 10.7, 0.22, 2.3)
        box(cool, x, y, j * 12.4, 6.78, 2.02, 0.35)
      }
    }
  }
  solid(0, 0, 23, 8.32, 19.4, 0xd7ab83, label)
  box(cream, 0, 19.66, 0, 22.5, 0.53, 9.72)
  for (let i = 0; i < 6; i++) for (let j of [-1, 1]) box(cool, 0, i * 3.16 + 1.88, j * 4.23, 18, 2, 0.32)
  sign(label, 0, 3.51, 4.49, 7.63, 1.23, 0)
}

// The entrance to 格致园 3 号 is recessed between a pair of pink wings.
function gezhi() {
  staffApartments(364, 1191, 1)
  staffApartments(407, 1149, 2)
  place(432, 1223, 0.748)
  for (const j of [-1, 1]) {
    const z = j * 21
    solid(0, z, 130, 15.1, 24.05, 0xe5c3b5, '格致园 3 号')
    box(white, 0, 24.19, z, 131, 0.54, 16.37)
    for (const k of [-1, 1]) {
      const face = z + 7.6 * k
      for (let i = 0; i < 7; i++) {
        const y = 2.2 + 3.35 * i
        box(shade, 0, y, face, 126.31, 2.73, 0.31)
        box(plaster, 0, y - 1.31, face + k * 0.4, 128, 0.23, 1.52)
        box(0xc79080, 0, y - 0.99, face + k * 0.88, 128, 0.46, 0.28)
        for (const dy of [-0.59, -0.27]) box(steel, 0, y + dy, face + k * 0.96, 128, 0.058, 0.06)
        box(cool, k * 65, y, z, 0.38, 2, 12.75)
      }
      for (let i = -15; i <= 15; i++) {
        box(plaster, i * 4.18, 12.07, face, 0.41, 24.11, 2.08)
        if (i % 4 === 1) box(peach, i * 4.18 - 1, 12.06, face + 0.26 * k, 1.1, 23.79, 1.53)
      }
    }
    box(plaster, 0, 3.87, z, 131, 0.96, 16.85)
  }
  box(0xd9c5a9, 0, 0.022, 0, 137, 0.053, 26.9)
  solid(19, 0, 15, 26.8, 8.6, 0xe7d6c5, '格致园 3 号')
  box(0xc78977, 26.42, 5.54, 0, 1.4, 11.05, 16.23)
  box(0x2e585d, 27.26, 3.31, 0, 0.51, 6.6, 10.41)
  for (let i = -4; i <= 4; i++) box(plaster, 27.57, 3.31, i * 1.28, 0.114, 6.61, 0.093)
  for (const h of [1.13, 1.32, 3.51])
    box(h === 1.13 ? 0x5bada6 : plaster, 27.63, h, 0, 0.09, 0.104, 10.3)
  for (const j of [-1, 1]) {
    cyl(plaster, 29.65, 2.04, j * 5.58, 0.24, 4.08)
    block(29.65, j * 5.58, 0.5, 0.5, 4.12)
  }
  cover(28.13, 0, 3.86, 12.06, 4.03)
  box(stone, 28.13, 4.16, 0, 3.86, 0.25, 12.06)
  sign('格 致 园', 27.37, 8.65, 0, 9, 1.72, pi / 2, '#ddcbb2', '#255552')
  cyl(0xa98c72, 35, 0.35, 0, 3.38, 0.73)
  cyl(0x5aabaf, 35, 0.75, 0, 3.1, 0.12)
  block(35, 0, 6.52, 6.52, 0.85)
}
export function residences() {
  for (const [u, w, n, j] of mingde) dorm('明德园', u, w, n, j, 38.6, 0.08, honey)
  for (const [u, w, n, L] of zhishan)
    dorm('至善园', u, w, n, n % 2 ? -1 : 1, L, 0.092, honey, n === 2 ? '校园超市' : '')
  for (const [u, w, n, L] of shensi)
    dorm('慎思园', u, w, n, n % 2 ? -1 : 1, L, 0.582, 0xd1a18a, n === 5 ? '便利店' : '')
  gezhi()
  serviceCentre()
  placement.tr = null
}
