import {
  T,
  U,
  W,
  S,
  pi,
  abs,
  sin,
  cos,
  atan2,
  clamp,
  placement,
  group,
  box,
  block,
  cover,
  mesh,
  cyl,
  sign,
  white,
  cream,
  glass,
  steel,
  stone,
  oval,
  rod,
} from './engine.js'

const ax = U(585.8),
  az = W(1188.8),
  k = Math.SQRT1_2
const tile = 0xeee5cf,
  brick = 0xc78b56,
  windowBlue = 0x335e68,
  aluminium = 0xc2ced0
const opening = 2.54
// Extra brightness on the fixtures comes from the shared instanced material.
const luminous = new T.Color(2.31, 2.9, 3.39)
export function doorCoords(x, z) {
  return [(x - ax - z + az) * k, (x - ax + z - az) * k]
}
export function diningPoint(q, d) {
  return [585.8 + ((q + d) * k) / S, 1188.8 + ((d - q) * k) / S]
}
export function diningHeight(x, z, margin = 0) {
  if (abs(x - ax) > 28 || abs(z - az) > 28) return 0
  const [q, d] = doorCoords(x, z)
  if (abs(q) > 13.5 + margin || d < -3.84 - margin || d > 17.5) return 0
  return d < -3.39 - margin ? 0.15 : 0.3
}

function seated(x, z, j, shirt, hair) {
  const skin = 0xf8b47e
  oval(shirt, x, 1.105, z, 0.264, 0.366, 0.188)
  cyl(skin, x, 1.439, z, 0.1, 0.16)
  oval(skin, x, 1.601, z - j * 0.047, 0.191, 0.214, 0.18)
  oval(hair, x, 1.672, z + j * 0.018, 0.211, 0.21, 0.186)
  if (j > 0) oval(hair, x, 1.521, z + j * 0.16, 0.089, 0.23, 0.099)
  for (const d of [-1, 1]) {
    oval(hair, x + d * 0.083, 1.61, z - j * 0.204, 0.015, 0.025, 0.013)
    rod(shirt, [x + d * 0.197, 1.31, z], [x + d * 0.328, 1.08, z - j * 0.17], 0.085)
    rod(skin, [x + d * 0.328, 1.08, z - j * 0.17], [x + d * 0.21, 1.21, z - j * 0.46], 0.065)
    rod(0x334755, [x + d * 0.115, 0.868, z], [x + d * 0.116, 0.812, z - j * 0.37], 0.098)
    cyl(0x334755, x + d * 0.116, 0.606, z - j * 0.37, 0.092, 0.427)
    oval(white, x + d * 0.116, 0.393, z - j * 0.425, 0.11, 0.082, 0.171)
  }
}
function diningTables() {
  // Two rows either side of the centre aisle. All the seats share a single
  // contact area with their table, so a walker cannot get trapped on a chair.
  for (const side of [-1, 1])
    for (let f = 0; f < 3; f++)
      for (let j = 0; j < 3; j++) {
        const x = side * (3.45 + f * 3.85),
          z = 3.09 + 3.33 * j
        box(0xcc9062, x, 1.089, z, 2.22, 0.092, 1.03)
        box(0xfbdeb5, x, 1.139, z, 2.18, 0.023, 0.99)
        block(x, z, 2.3, 2.2, 1.19)
        for (const n of [-1, 1]) {
          box(steel, x + n * 0.72, 0.691, z, 0.089, 0.76, 0.089)
          for (const j of [-1, 1]) {
            const q = x + j * 0.6,
              r = z + n * 0.87
            box(f === 1 ? 0xf19854 : 0x82a74a, q, 0.776, r, 0.51, 0.11, 0.47)
            box(stone, q, 0.566, r, 0.09, 0.49, 0.08)
            box(0xe4bb8c, q, 1.03, r + n * 0.21, 0.51, 0.43, 0.063)
          }
        }
        if ((j + f + side) % 3 === 0) {
          seated(x - 0.6, z + 0.87, 1, j === 0 ? 0x76bbab : 0xdd8152, 0x30262a)
          seated(x + 0.6, z - 0.87, -1, f === 1 ? 0xebc868 : 0x5598bf, 0x293342)
          box(0x9f7557, x, 1.18, z, 0.62, 0.046, 0.46)
          for (const n of [-1, 1]) {
            cyl(white, x + 0.45 * n, 1.2, z, 0.133, 0.115)
            cyl(n === 1 ? 0xd88a3c : 0x769840, x + 0.45 * n, 1.26, z, 0.11, 0.037)
            cyl(0x65a89e, x + n * 0.79, 1.25, z, 0.072, 0.212)
          }
        }
      }
}
function counter() {
  const names = ['广式点心', '滑蛋饭', '自选菜', '扒饭', '汤粉面']
  box(0xa9aca0, 0, 2.28, 16.89, 27, 4.01, 1.2)
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 5.27
    const c = i % 2 ? 0xd48d47 : 0x38817b
    block(x, 15.9, 5.29, 2.47, 4.14)
    box(c, x, 0.882, 15.53, 5.21, 1.12, 1.44)
    box(aluminium, x, 1.492, 15.36, 5.26, 0.12, 1.95)
    box(0x456066, x, 2.03, 16.28, 5.06, 1.19, 0.17)
    box(c, x, 3.13, 15.22, 5.21, 1.09, 1.48)
    box(white, x, 2.54, 15.29, 5.16, 0.102, 1.65)
    box(luminous, x, 2.48, 14.78, 4.72, 0.05, 0.36)
    for (const j of [-1, 1]) {
      const q = x + j * 1.93
      cyl(steel, q, 1.78, 14.52, 0.052, 0.51)
      box(0x415457, q, 2.06, 14.52, 0.52, 0.4, 0.16)
      box(0x94d9bc, q, 2.061, 14.425, 0.402, 0.276, 0.046)
      box(0x21545b, q, 2.051, 14.399, 0.285, 0.046, 0.017)
    }
    for (let n = -2; n <= 2; n++) {
      box(0xd6d7c4, x + n * 0.972, 1.01, 14.798, 0.926, 0.73, 0.047)
      box(c, x + n * 0.972, 1.01, 14.764, 0.83, 0.635, 0.035)
    }
    sign(names[i], x, 3.18, 14.469, 5, 0.87, pi, i % 2 ? '#ac5a28' : '#17675f')
    for (let j = -3; j <= 3; j++) {
      const q = x + j * 0.62
      box(0x566367, q, 1.58, 15.01, 0.57, 0.082, 0.62)
      box([0x88ac51, 0xd3874e, 0xe1b953][(j + 3 + i) % 3], q, 1.642, 15.01, 0.47, 0.075, 0.47)
    }
    for (const j of [-1, 1]) box(aluminium, x + j * 2.52, 2.04, 14.57, 0.081, 1.08, 0.091)
  }
}
function entranceDoors(panelGlass) {
  const pair = group(undefined, ax, 0, az)
  pair.rotation.y = pi / 4
  for (const j of [-1, 1]) {
    const p = group(pair, (j * opening) / 2, 0.3, -0.23)
    box(panelGlass, 0, 1.57, 0, opening, 3.14, 0.05, 0, p)
    for (const side of [-1, 1])
      box(aluminium, side * (opening / 2 - 0.026), 1.57, 0, 0.055, 3.14, 0.1, 0, p)
    for (const h of [0.05, 3.09]) box(aluminium, 0, h, 0, opening, 0.082, 0.12, 0, p)
    for (const h of [1.06, 1.23])
      box(h > 1.2 ? 0x18846d : 0xc45442, 0, h, 0, opening, 0.083, 0.088, 0, p)
    cyl(white, -j * 1.03, 1.24, -0.109, 0.044, 1.02, p)
  }
  return (x, z, dt) => {
    const [q, d] = doorCoords(x, z)
    const t = abs(q) < 4 && abs(d) < 4.7 ? opening * 1.5 : opening / 2
    const right = pair.children[1]
    right.position.x += clamp(t - right.position.x, -6 * dt, 6 * dt)
    pair.children[0].position.x = -right.position.x
  }
}
function firstHall() {
  box(0xdfd4b9, 0, 0.15, 6.87, 27, 0.3, 20.52)
  box(tile, 0, 0.075, -3.62, 27, 0.15, 0.46)
  for (const s of [-3.84, -3.39]) box(0x998b75, 0, s === -3.84 ? 0.13 : 0.28, s, 27, 0.036, 0.034)
  for (let i = -3; i <= 17; i++) box(0xc5bda7, 0, 0.303, i, 26.94, 0.007, 0.021)
  for (let i = -13; i <= 13; i++) box(0xb6b19e, i, 0.303, 6.9, 0.019, 0.007, 20.4)
  // Frosted panels beside the automatic entrance, two coloured safety bands.
  const glassPanel = new T.MeshLambertMaterial({
    color: 0x97d8cf,
    transparent: true,
    opacity: 0.29,
    depthWrite: false,
  })
  for (let j of [-1, 1]) {
    const q = (j * (13.5 + opening)) / 2,
      W = 13.5 - opening
    block(q, 0, W, 0.18, 4.12)
    box(glassPanel, q, 1.88, 0, W, 3.18, 0.096)
    for (const h of [1.36, 1.53]) box(h > 1.4 ? 0x18846d : 0xc45442, q, h, 0, W, 0.081, 0.13)
    for (let n = 0; n <= 5; n++) box(aluminium, j * (opening + (n * W) / 5), 1.92, 0, 0.11, 3.29, 0.17)
    box(steel, j * 13.51, 2.3, 8.6, 0.21, 4.09, 17.2)
    for (let d of [2.1, 6.24, 10.38, 14.52]) {
      box(0xa98f72, j * 13.31, 2.28, d, 0.29, 3.94, 4.08)
      box(0xffedc9, j * 13.1, 2.29, d, 0.18, 2.18, 3.42)
      box(d > 8 ? 0x708c42 : 0xbf7243, j * 12.96, 2.85, d, 0.16, 0.63, 2.75)
    }
    for (let n of [4.85, 11.56]) {
      cyl(white, j * n, 2.26, -1.71, 0.318, 4.08)
      cyl(0xb6aba1, j * n, 0.53, -1.71, 0.35, 0.42)
      block(j * n, -1.71, 0.6, 0.6, 4.3)
    }
    for (const d of [3.2, 9.81]) {
      cyl(0xefe9d6, j * 5.34, 2.21, d, 0.26, 3.98)
      block(j * 5.34, d, 0.52, 0.52, 4)
    }
  }
  box(aluminium, 0, 3.54, 0, 26.93, 0.17, 0.23)
  box(0x2a494d, 0, 3.96, 0, 26.97, 0.79, 0.12)
  sign('中山大学东校区学生第一食堂', 0, 3.886, -0.078, 8.76, 0.657, pi, '#394f4d', '#f7ca93')
  box(plaster, 0, 4.47, 6.71, 27.35, 0.35, 20.94)
  cover(0, 6.71, 27.35, 20.94, 4.11)
  for (let i = -12; i <= 12; i++) box(0xc4baae, i, 4.285, 6.71, 0.017, 0.03, 20.78)
  for (let s = -3; s <= 16; s++) box(0xc4baae, 0, 4.285, s, 27.13, 0.03, 0.017)
  for (let j = -2; j <= 2; j++)
    for (const d of [-1.9, 2.9, 7.5, 12, 16]) {
      const q = j * 5.05
      box(0x50605d, q, 4.226, d, 3.19, 0.17, 0.54)
      box(luminous, q, 4.122, d, 3.084, 0.068, 0.432)
    }
  diningTables()
  counter()
  return entranceDoors(glassPanel)
}
const plaster = 0xfff9e8
function frontWing() {
  placement.tr = { x: ax, z: az, k: 1, y: 1, a: pi / 4 }
  const w = 58,
    d = 34
  // First floor is entered from the hill side. Its two upper floors follow
  // the same diagonal towards the rounded stair drum on 中二横路.
  for (const j of [-1, 1]) {
    block(21.25 * j, 8.61, 15.5, 17.22, 13.23, '明德园 11 号')
    box(0xb99371, 21.25 * j, 2.22, 8.6, 15.5, 4.44, 17.21)
    box(windowBlue, 21.25 * j, 2.13, 0, 15.43, 3.97, 0.32)
    for (let m = 0; m < 7; m++) box(white, j * (13.68 + 2.53 * m), 2.15, -0.14, 0.17, 4.12, 0.46)
    for (let m = 0; m < 3; m++) {
      const x = j * (15.46 + 6.21 * m)
      cyl(tile, x, 2.27, -1.71, 0.36, 4.56)
      block(x, -1.71, 0.68, 0.68, 4.5)
    }
  }
  block(0, 25.5, w, 17, 13.42, '明德园 11 号')
  box(brick, 0, 2.26, 25.5, w, 4.52, 17.01)
  box(brick, 0, 8.67, d / 2, w, 8.57, d)
  box(cream, 0, 4.58, d / 2 - 1.3, w + 1.5, 0.42, d + 3.59)
  box(cream, 0, 13.08, d / 2, w + 1.27, 0.42, d + 1.28)
  box(0xe3c293, 0, 13.4, d / 2, w, 0.32, d)
  for (const h of [6.71, 10.92]) {
    for (const f of [0, 34]) {
      box(glass, 0, h, f, w - 1.4, 2.77, 0.51)
      box(cream, 0, h - 1.42, f, w + 0.56, 0.51, 1.32)
      box(0x76a09a, 0, h + 0.84, f + (f ? 0.29 : -0.29), w - 1.4, 0.66, 0.12)
    }
    for (const j of [-1, 1]) {
      box(glass, 29 * j, h, d / 2, 0.42, 2.47, d - 1)
      box(cream, 29 * j, h - 1.3, d / 2, 1.09, 0.34, d + 0.32)
    }
  }
  for (let i = -7; i <= 7; i++) {
    for (const z of [0, d]) box(plaster, 4 * i, 8.76, z, 0.53, 8.47, 1.45)
    if (i >= 0) box(white, -29, 6.72, 2 + 4.75 * i, 1.12, 13.13, 0.57)
  }
  box(0x84553c, 0, 5.38, -2.95, 12.17, 1.51, 0.36)
  sign('学生第一食堂', 0, 5.38, -3.16, 11.94, 1.44, pi, '#89472e', '#ffefd1')
  sign('明德园 11 号', -29.64, 3.3, 17, 9.27, 1.3, -pi / 2)
  const update = firstHall()
  placement.tr = null
  return update
}

// The east wing and round projection face 中二横路.
function eastWing() {
  placement.tr = { x: U(641.7), z: W(1184.45), k: 1, y: 1, a: 0.085 }
  const w = 88.34,
    d = 36.81
  box(brick, 0, 6.6, 0, w, 13.2, d)
  block(0, 0, w, d, 13.2, '明德园 11 号')
  for (let j of [-1, 1]) {
    const z = (j * d) / 2
    for (let n = 0; n < 3; n++) {
      const y = 2.29 + n * 4.28
      box(glass, 0, y, z, w - 1.6, 2.78, 0.53)
      box(cream, 0, y + 1.46, z, w, 0.32, 0.87)
      box(glass, (j * w) / 2, y, 0, 0.49, 2.89, d - 2)
      box(cream, (j * w) / 2, y + 1.46, 0, 0.87, 0.27, d)
    }
    for (let i = -10; i <= 10; i++) box(cream, i * 4.2, 6.52, z, 0.68, 13, 0.83)
    for (let i = -4; i <= 4; i++) box(cream, (j * w) / 2, 6.52, 4.1 * i, 0.94, 13, 0.64)
    box(plaster, 0, 4.44, z, 88.6, 0.42, 3.1)
  }
  box(plaster, 0, 13.34, 0, w + 0.78, 0.55, d + 0.78)
  sign('第五食堂  3F', 12, 5.41, 18.91, 9, 1.31, 0, '#925338')
  placement.tr = null
  const x = U(618),
    z = W(1200),
    r = 15.4
  cyl(0x3b6268, x, 6.58, z, r, 13.23)
  for (let i = 0; i < 4; i++)
    cyl(i === 3 ? plaster : brick, x, 0.18 + i * 4.34, z, r + 0.44, i === 3 ? 0.67 : 1.01)
  for (let j = 0; j < 8; j++) {
    const d = ((j + 0.5) * r) / 8,
      b = 2 * Math.sqrt(r * r - d * d)
    block(x, z + d, b, r / 8, 13.38, '明德园 11 号')
  }
  for (let j = -6; j <= 6; j++) {
    const a = (j * pi) / 12
    box(cream, x + r * sin(a), 6.68, z + r * cos(a), 0.55, 13.13, 0.66, a)
  }
}

function thirdHall() {
  // Tangents around the three rounded corners. Build the shell, glass and
  // collision from the same perimeter, leaving the diagonal lane open.
  const curve = new T.Shape()
  curve.moveTo(613, -1275)
  curve.quadraticCurveTo(606, -1267, 617, -1263)
  curve.lineTo(662, -1247)
  curve.quadraticCurveTo(672, -1243, 673, -1253)
  curve.lineTo(680, -1327)
  curve.quadraticCurveTo(681, -1341, 670, -1335)
  curve.lineTo(613, -1275)
  const points = curve.getPoints(5)
  const solid = new T.ExtrudeGeometry(curve, { depth: 13.51, bevelEnabled: false })
  placement.level = 0
  mesh(solid, 0xcb9265, U(0), 0, W(0), S, S, 1, 0, -pi / 2)
  placement.level = null
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1],
      q = points[i],
      w = p.distanceTo(q) * S
    if (w < 0.1) continue
    const x = U((p.x + q.x) / 2),
      z = W(-(p.y + q.y) / 2)
    placement.tr = { x, z, a: atan2(q.y - p.y, q.x - p.x), k: 1, y: 1 }
    block(0, 0, w + 0.1, 0.57, 13.51, '至善园 11 号')
    for (const h of [2.38, 6.72, 11.12]) {
      box(windowBlue, 0, h, 0, w + 0.21, 2.81, 0.54)
      box(plaster, 0, h + 1.59, 0, w + 0.48, 0.39, 1.12)
      box(0x83a8a8, 0, h + 0.896, -0.29, w + 0.057, 0.76, 0.092)
      box(cream, 0, h - 1.406, -0.23, w + 0.12, 0.126, 0.45)
    }
    const n = Math.ceil(w / 4.82)
    for (let k = 0; k < n; k++) {
      box(cream, w * (k / n - 0.5), 6.73, 0, 0.36, 13.49, 0.76)
      if (w > 4.25) box(0xb4c8c3, w * ((k + 0.5) / n - 0.5), 6.73, -0.318, 0.097, 13.49, 0.119)
    }
    box(cream, 0, 13.51, 0, w + 0.4, 0.49, 1.12)
    if (w > 40) {
      box(0x254e52, 0, 1.96, 0, 10, 3.93, 0.95)
      for (let m = -4; m <= 4; m++) box(aluminium, m * 1.23, 1.7, -0.487, 0.075, 3.37, 0.077)
      for (const h of [1.2, 1.39, 3.31])
        box(h === 1.2 ? 0xb75437 : aluminium, 0, h, -0.516, 9.91, 0.095, 0.054)
      for (const j of [-1, 1]) cyl(white, j * 0.26, 1.41, -0.658, 0.046, 1.19)
      box(stone, 0, 4.02, 0, 14.2, 0.38, 4.44)
      box(0x236362, 0, 4.03, -2.13, 14.23, 0.31, 0.23)
      for (const j of [-1, 1]) {
        box(0x164f51, j * 8.4, 1.54, -0.44, 1.93, 2.48, 0.2)
        box(0xf0e4c2, j * 8.4, 1.54, -0.562, 1.7, 2.16, 0.052)
        for (let row = 0; row < 5; row++) {
          box(
            row % 2 ? 0x81654a : 0x438178,
            j * 8.4,
            2.33 - row * 0.364,
            -0.61,
            1.31,
            row === 0 ? 0.24 : 0.058,
            0.06,
          )
        }
      }
      for (const j of [-1, 1]) {
        cyl(plaster, j * 6.48, 1.93, -1.69, 0.24, 3.9)
        block(j * 6.48, -1.69, 0.45, 0.45, 3.86)
      }
      sign(
        i === 12 ? '至善园 11 号' : '三饭  1F    ·    四饭  2F',
        0,
        4.37,
        -2.24,
        11,
        1.2,
        pi,
        '#17655d',
      )
    }
  }
  placement.tr = null
  // Fill the footprint on the map without a rectangular obstruction at the tip.
  for (let w = 1249; w < 1336; w += 3) {
    const cuts = []
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1],
        q = points[i]
      if (p.y > -w !== q.y > -w) cuts.push(p.x + ((q.x - p.x) * (-w - p.y)) / (q.y - p.y))
    }
    if (cuts.length === 2 && abs(cuts[1] - cuts[0]) > 7)
      block(U((cuts[0] + cuts[1]) / 2), W(w), (abs(cuts[1] - cuts[0]) - 6) * S, 3.03 * S, 13.51)
  }
}
export function dining() {
  const update = frontWing()
  eastWing()
  thirdHall()
  return update
}
