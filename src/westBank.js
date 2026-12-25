import { outdoorGround } from './outdoorMaterials.js'
import {
  T,
  S,
  U,
  W,
  mu,
  mw,
  pi,
  tau,
  sin,
  cos,
  hypot,
  atan2,
  mesh,
  ball,
  cyl,
  box,
  block,
  placement,
  rod,
} from './engine.js'

// Paths hand-traced from the 2024 east campus plan. The northeast end
// stops on this bank; only the southern crossing is shown on the map.
export const westTrails = [
  [
    '西岸林道',
    [
      234, 863, 234, 880, 235, 886, 244, 916, 245, 920, 232, 926, 230, 932, 235, 941, 217, 963, 217, 972,
      228, 973, 239, 963, 242, 967,
    ],
  ],
  [
    '西岸南坡',
    [
      242, 967, 241, 981, 232, 984, 226, 990, 229, 997, 238, 1006, 251, 1009, 252, 1014, 243, 1016, 241,
      1021, 249, 1032, 271, 1024, 275, 1027,
    ],
  ],
  [
    '西岸山脊',
    [
      242, 967, 250, 960, 257, 958, 271, 949, 282, 944, 300, 942, 311, 938, 317, 934, 326, 925, 332, 911,
      339, 903, 344, 898, 348, 897,
    ],
  ],
  ['西岸山脚', [275, 1027, 305, 1011, 328, 1002]],
]
export const smallBridge = [328, 1002, 335, 1006, 351, 1022, 354, 1019]
export const westShore = [
  329, 1014, 339, 995, 350, 980, 354.5, 966, 355, 950, 353.5, 935, 352, 910, 347, 880, 344, 866, 335,
  858, 322, 854,
]
const railPath = [
  364, 870, 367.6, 884, 370.2, 909, 370.4, 966, 369.4, 980, 363.9, 996, 356.9, 1006, 352.4, 1011.3,
]
const [, , startU, startW, endU, endW] = smallBridge
const bridgeRun = hypot(endU - startU, endW - startW)
const bridgeWidth = 15,
  deckLength = bridgeRun - 5.6
const heading = atan2(endU - startU, endW - startW)
function alongPath(points, fn) {
  for (let i = 2; i < points.length; i += 2) {
    const u = points[i - 2],
      w = points[i - 1],
      dx = points[i] - u,
      dz = points[i + 1] - w
    fn(u, w, hypot(dx, dz) * S, atan2(dx, dz))
  }
}

// No spot heights on the plan. Fit the elongated ridge and its eastern
// spur to the contours, flatten the circular landing, fade into both banks.
const elevation = (u, w) => {
  const x = u - 259,
    z = w - 958
  const along = x * 0.929 - z * 0.37,
    across = x * 0.37 + z * 0.929
  const d = 1 - (along / 110) ** 2 - (across / 64) ** 2
  if (d <= 0) return 0
  const ease = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v))
  const spur = Math.max(0, 1 - ((along - 48) / 45) ** 2 - ((across + 2) / 39) ** 2)
  const main = 15.35 * d * d + 5.17 * spur * spur
  const t = ease((Math.hypot(u - 242, w - 967) - 5.3) / 15)
  return (15.72 * (1 - t) + main * t) * ease((350 - u) / 20)
}
export function westHeight(x, z) {
  if (x < U(146) || x > U(350) || z < W(875) || z > W(1041)) return 0
  return elevation(mu(x), mw(z))
}

export function westMesh(map, width, height) {
  const geo = new T.PlaneGeometry(224 * S, 176 * S, 168, 132)
  const { position: p, uv } = geo.attributes
  for (let i = 0; i < p.count; i++) {
    const u = 252 + p.getX(i) / S,
      w = 958 - p.getY(i) / S
    p.setZ(i, elevation(u, w) - 0.012)
    uv.setXY(i, u / width, 1 - w / height)
  }
  geo.computeVertexNormals()
  mesh(geo, outdoorGround({ map, alphaTest: 0.45 }), U(252), 0, W(958), 1, 1, 1, 0, -pi / 2)
}

// Draw the woodland before water and paths, on the map as well as the ground.
export function paintWood(c, mini) {
  c.save()
  c.beginPath()
  for (const [u, w] of [
    [142, 943],
    [155, 920],
    [186, 905],
    [208, 893],
    [222, 884],
    [235, 881],
    [243, 873],
    [267, 862],
    [294, 855],
    [328, 856],
    [341, 866],
    [348, 902],
    [352, 927],
    [352, 951],
    [349, 973],
    [338, 989],
    [319, 998],
    [300, 1007],
    [289, 1017],
    [271, 1024],
    [248, 1032],
    [223, 1028],
    [207, 1020],
    [187, 1008],
    [168, 985],
    [150, 962],
  ])
    c.lineTo(u, w)
  c.closePath()
  c.clip()
  const tint = c.createRadialGradient(264, 948, 9, 255, 945, 113)
  tint.addColorStop(0, mini ? '#a7c980' : '#a4bf6b')
  tint.addColorStop(0.59, mini ? '#80ad76' : '#76a657')
  tint.addColorStop(1, mini ? '#689c77' : '#619556')
  c.fillStyle = tint
  c.fillRect(138, 850, 222, 188)
  if (mini) {
    c.translate(259, 958)
    c.rotate(-0.379)
    c.strokeStyle = 'rgba(49,103,62,.26)'
    c.lineWidth = 0.65
    for (const r of [0.4, 0.58, 0.73, 0.89]) {
      c.beginPath()
      c.ellipse(0, 0, 109 * r, 64 * r, 0, 0, tau)
      c.stroke()
    }
  }
  c.restore()
}

export function paintWestTrails(c, mask, mini) {
  c.save()
  if (!mask && !mini) {
    c.lineJoin = 'round'
    for (const [, p] of westTrails) {
      c.beginPath()
      c.moveTo(p[0], p[1])
      for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
      c.lineCap = 'round'
      for (const [width, color] of [
        [4.65, '#84a454'],
        [2.92, '#9a8d72'],
        [2.6, '#d0c29f'],
        [2.06, '#e2d6b9'],
      ]) {
        c.strokeStyle = color
        c.lineWidth = width
        c.stroke()
      }
      c.lineCap = 'butt'
      c.setLineDash([0.064, 0.7])
      c.strokeStyle = '#a7a08a'
      c.lineWidth = 2.56
      c.stroke()
      c.setLineDash([])
    }
  }
  for (const [r, color] of [
    [4.84, '#958674'],
    [4.48, '#eddfbe'],
    [3.77, '#b7a78c'],
    [3.57, '#e0d1b3'],
  ]) {
    c.beginPath()
    c.arc(242, 967, r, 0, tau)
    c.fillStyle = mask ? '#fff' : mini ? '#fff6dc' : color
    c.fill()
    if (mask || mini) break
  }
  if (!mask && !mini) {
    c.lineWidth = 0.07
    c.strokeStyle = '#b9ac93'
    c.beginPath()
    for (let i = 0; i < 28; i++) {
      const a = (tau * i) / 28
      c.moveTo(242 + 3.75 * cos(a), 967 + 3.75 * sin(a))
      c.lineTo(242 + 4.54 * cos(a), 967 + 4.54 * sin(a))
    }
    c.stroke()
    // The two cross streets north of the ramp are part of the road
    // rather than the stone paths that line the water.
    c.save()
    c.lineCap = 'round'
    for (const [u, w, v, b] of [
      [381, 870, 397.5, 862],
      [379.7, 902, 395.2, 902],
    ]) {
      c.beginPath()
      c.moveTo(u, w)
      c.lineTo(v, b)
      c.lineWidth = 7.35
      c.strokeStyle = '#737b7f'
      c.stroke()
    }
    c.translate(372.1, 1000)
    c.rotate(0.668)
    for (const j of [-1, 1]) {
      c.lineWidth = 0.145
      c.strokeStyle = '#f4f0dc'
      c.beginPath()
      c.moveTo(j * 2.29, -13.4)
      c.lineTo(j * 2.29 + 0.68, -11.1)
      c.lineTo(j * 2.29, -8.8)
      c.lineTo(j * 2.29 - 0.68, -11.1)
      c.closePath()
      c.stroke()
    }
    c.fillStyle = '#edce80'
    for (let i = 0; i < 3; i++) c.fillRect(-4.64, 2.56 + i * 1.1, 9.31, 0.25)
    c.restore()
    // The thin riverside walk and trees sit between the kerb and the rail.
    c.beginPath()
    for (let i = 0; i < railPath.length; i += 2) c.lineTo(railPath[i] + 2, railPath[i + 1] + 0.48)
    c.strokeStyle = '#b59c86'
    c.lineWidth = 2.8
    c.stroke()
  }
  // In the flyover this is a pale, framed plaza, with zebra crossings
  // on the two arms of the T. Only the centre strip continues uphill.
  c.translate(startU, startW)
  c.rotate(-heading)
  c.fillStyle = mask ? '#fff' : mini ? '#fff1cf' : '#e6ccab'
  c.fillRect(-bridgeWidth / 2, 0, bridgeWidth, deckLength + 0.35)
  if (!mask && !mini) {
    c.fillStyle = '#cfb79d'
    for (let x = -7.25; x < 7.5; x += 0.9) c.fillRect(x, 0, 0.047, deckLength)
    for (let z = 0; z < deckLength; z += 0.9) c.fillRect(-7.5, z, 15, 0.05)
    c.fillStyle = '#efe2c4'
    c.fillRect(-1.68, deckLength / 2 - 1.72, 3.36, 3.44)
    for (const [stroke, d] of [
      ['#987d68', 0],
      ['#f8e8ca', 0.24],
    ]) {
      c.strokeStyle = stroke
      c.lineWidth = 0.16
      c.strokeRect(-4.92 - d, 2.65 - d, 9.84 + d * 2, deckLength - 5.3 + d * 2)
    }
    c.fillStyle = '#b19988'
    c.fillRect(-8, deckLength, 16, 1.34)
    c.translate(4.49, bridgeRun)
    c.fillStyle = '#737a7d'
    c.fillRect(-15, -4.4, 29, 8.8)
    c.fillStyle = '#69737b'
    c.fillRect(-6.91, 3.75, 13.82, 25.8)
    for (const j of [-1, 1]) {
      c.fillStyle = '#faf4df'
      for (let i = -5; i <= 5; i++) c.fillRect(j * 12 - 1.83, i * 0.88 - 0.23, 3.66, 0.46)
      c.fillRect(j * 0.14 - 0.063, 7, 0.126, 23.4)
      c.fillRect(j * 3.76 - 0.13, 9, 0.26, 4.33)
    }
    c.beginPath()
    c.moveTo(-3.76, 14.16)
    c.lineTo(-4.53, 12.71)
    c.lineTo(-3.76, 13.03)
    c.lineTo(-2.99, 12.71)
    c.fill()
    // Direction fork on the gate approach, matching the two side roads.
    c.beginPath()
    for (const [x, z] of [
      [3.76, 10],
      [2.3, 8.3],
      [2.3, 9.4],
      [1.45, 7.16],
      [3.56, 8.05],
      [2.64, 8.05],
      [3.76, 9.42],
      [4.9, 8.05],
      [3.99, 8.05],
      [6.11, 7.16],
      [5.24, 9.4],
      [5.24, 8.3],
    ])
      c.lineTo(x, z)
    c.fill()
  }
  c.restore()
}

function riverEdge() {
  alongPath(railPath, (u, w, len, a) => {
    placement.tr = { x: U(u), z: W(w), a, k: 1, y: 1 }
    block(0, len / 2, 0.22, len, 1.01, '河畔栏杆')
    box(0xaca18c, 0, 0.15, len / 2, 0.32, 0.35, len + 0.08)
    box(0xd0c9ad, 0, 1, len / 2, 0.21, 0.18, len + 0.1)
    const n = Math.ceil(len / 2.7)
    for (let i = 0; i < n; i++) {
      box(0xd9c7aa, 0, 0.58, (len * i) / n, 0.23, 1.11, 0.22)
      for (let j = 1; j < 6; j++) box(0x666a59, 0, 0.61, (len * (i + j / 6)) / n, 0.059, 0.62, 0.063)
    }
    const lights = Math.round(len / 24)
    for (let i = 0; i < lights; i++) {
      const z = ((i + 0.5) * len) / lights
      cyl(0xf5efe3, 3.71, 3.77, z, 0.11, 7.54)
      rod(0xf5efe3, [3.71, 7.42, z], [5.47, 7.87, z], 0.075)
      box(0xf5efe3, 5.58, 7.88, z, 0.78, 0.12, 0.29)
    }
  })
  placement.tr = null
  // Broken clusters of foliage extend over the river on the inside bend.
  alongPath(westShore, (u, w, len, a) => {
    for (let d = 0; d < len; d += 1.56) {
      const x = U(u) + d * sin(a),
        z = W(w) + d * cos(a)
      if ((mu(x) > 325 && Math.abs(mu(x) - mw(z) + 671) < 12.3) || Math.abs(mw(z) - 897) < 3.7) continue
      const f = sin(d * 2 + u)
      mesh(ball, f > 0 ? 0x4c893b : 0x6ca248, x, 0.31, z, 1.46, 0.83 + 0.29 * f, 1.21, a)
      mesh(ball, 0x8db442, x + 0.37, 0.49, z + 0.37, 0.92, 0.47 + 0.26 * f, 0.99, a)
    }
  })
}

export function buildWestBank() {
  riverEdge()
  const span = deckLength * S
  placement.tr = { x: U(startU), z: W(startW), k: 1, y: 1, a: heading }
  for (const j of [-1, 1]) {
    const x = ((bridgeWidth * S) / 2 - 0.28) * j
    block(x, span / 2, 0.4, span, 1.1, '西岸小桥')
    for (let i = 0; i < 15; i++) {
      const z = 2 + i * 1.15
      const X = x - j * 0.67
      box(0x977458, X, 0.24, z, 0.88, 0.5, 1.13)
      mesh(ball, 0x4d8447, X, 0.63, z, 0.6, 0.46, 0.73)
      for (let k = -1; k <= 1; k++)
        mesh(
          ball,
          (i + k) % 2 ? 0xffba67 : 0xd56745,
          X + j * k * 0.24,
          0.95 + 0.13 * sin(i),
          z + k * 0.31,
          0.19,
          0.18,
          0.2,
        )
    }
    block(x - j * 0.64, 10, 0.95, 17, 0.8, '西岸小桥花槽')
    box(0xc7beaa, x, 0.12, span / 2, 0.46, 0.27, span)
    box(0xddd6c6, x, 0.99, span / 2, 0.27, 0.15, span)
    box(0x999e8c, x, 0.9, span / 2, 0.22, 0.06, span)
    for (let i = 0; i <= 9; i++) {
      const z = (span * i) / 9
      box(0xd8d0bb, x, 0.58, z, 0.39, 1.18, 0.41)
      box(0xf1ead3, x, 1.18, z, 0.46, 0.1, 0.5)
      if (i === 9) break
      for (let k = 1; k <= 4; k++) box(0xaea893, x, 0.54, z + (span * k) / 45, 0.16, 0.62, 0.155)
    }
  }
  placement.tr = null
  // Low stone seats flank the landing, leaving the three exits unobstructed.
  for (const a of [1.19, -1.12, 3.03]) {
    const x = U(242) + sin(a) * 5.01,
      z = W(967) + cos(a) * 5.01
    placement.tr = { x, z, a, k: 1, y: 1 }
    placement.level = elevation(242, 967)
    box(0xd4c6a8, 0, 0.41, 0, 2.04, 0.16, 0.51)
    for (const j of [-1, 1]) box(0x928876, j * 0.73, 0.17, 0, 0.27, 0.34, 0.36)
    block(0, 0, 2.04, 0.5, 0.51, '西岸圆台')
  }
  placement.tr = null
  placement.level = null
  // River-edge barrier only on the short landing at the path end.
  const x = U(350.2),
    z = W(897)
  for (const j of [-1, 0, 1]) box(0x735c43, x, 0.54, z + j * 2.3, 0.18, 1.13, 0.18)
  for (const y of [0.46, 1]) rod(0x86654a, [x, y, z - 2.42], [x, y, z + 2.42], 0.08)
  block(x, z, 0.2, 4.82, 1.1, '谷河西岸')
}
