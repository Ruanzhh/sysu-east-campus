import {
  S,
  U,
  W,
  pi,
  abs,
  atan2,
  hypot,
  sin,
  cos,
  lerp,
  clamp,
  box,
  mesh,
  cube,
  placement,
  sign,
  block,
} from './engine.js'

// The two landings turn in opposite directions on the campus plan. The deck
// elevation is estimated. Its slopes continue a short way past both turns.
const angle = atan2(25, 60),
  c = cos(angle),
  k = sin(angle),
  L = 65 * S,
  half = 3.65
const north = 33.5,
  south = 51.5,
  x0 = U(627),
  z0 = W(863)
export const bridgePoint = (s, q = 0) => [627 + (s * k + q * c) / S, 863 + (s * c - q * k) / S]
export const bridgePath = [...bridgePoint(0, north), 627, 863, 652, 923, ...bridgePoint(L, -south)]
const heights = [
  [half, 4.1],
  [18, 5.85],
  [L - 17, 5.85],
  [L - half, 4.4],
]
function deck(s, q) {
  if (q > half) return 4.1 * clamp((north - q) / (north - half), 0, 1)
  if (q < -half) return 4.4 * clamp((south + q) / (south - half), 0, 1)
  for (let i = 1; i < heights.length; i++) {
    const [a, y] = heights[i - 1],
      [b, h] = heights[i]
    if (s <= b) return lerp(y, h, clamp((s - a) / (b - a), 0, 1))
  }
  return 4.4
}
export function bridgeHeight(x, z) {
  const dx = x - x0,
    dz = z - z0,
    q = dx * c - dz * k,
    s = dx * k + dz * c
  if (
    (abs(q) <= half && s >= -half && s <= L + half) ||
    (abs(s) <= half && q > half && q <= north) ||
    (abs(s - L) <= half && q < -half && q >= -south)
  )
    return deck(s, q)
  return 0
}

export function buildBridge() {
  const paint = 0x406983,
    edge = 0xb1c9d3,
    pavement = 0xddceba,
    trim = 0xf9e7b8
  function origin(s, q, a = 0) {
    placement.tr = { x: x0 + q * c + s * k, z: z0 + s * c - q * k, a: angle + a, k: 1, y: 1 }
  }
  // Each run has a local z axis in the direction of travel. Keep the vertical
  // rails plumb and place the horizontal members on the same slope as the slab.
  function run(a, b, q, r, sides = [-1, 1]) {
    const len = hypot(b - a, r - q),
      h0 = deck(a, q),
      h1 = deck(b, r)
    origin((a + b) / 2, (q + r) / 2, atan2(r - q, b - a))
    const tilt = atan2(h0 - h1, len),
      centre = (h0 + h1) / 2,
      length = hypot(len, h1 - h0)
    const beam = (color, x, y, w, h) =>
      mesh(cube, color, x, centre + y, 0, w, h, length + 0.022, 0, tilt)
    beam(pavement, 0, -0.165, 2 * half, 0.335)
    beam(paint, 0, -0.395, 2 * half - 0.25, 0.17)
    for (const j of sides) {
      const X = j * half
      beam(paint, X, 0, 0.22, 0.53)
      beam(edge, X, 1.16, 0.127, 0.127)
      beam(paint, X, 0.86, 0.073, 0.073)
      beam(paint, X, 0.35, 0.069, 0.074)
      beam(trim, X - j * 0.32, 0.009, 0.085, 0.012)
      block(X, 0, 0.23, len, 1.23, '天桥护栏')
      const n = Math.ceil(len / 2.65)
      for (let i = 0; i <= n; i++) {
        const z = (i / n - 0.5) * len
        box(paint, X, lerp(h0, h1, i / n) + 0.595, z, 0.123, 1.19, 0.125)
        if (i < n)
          for (let m = 1; m < 6; m++) {
            const t = (i + m / 6) / n
            box(edge, X, lerp(h0, h1, t) + 0.6, (t - 0.5) * len, 0.044, 0.54, 0.04)
          }
      }
    }
  }
  run(0, 0, north, half)
  run(L, L, -half, -south)
  for (let i = 1; i < heights.length; i++) run(heights[i - 1][0], heights[i][0], 0, 0)
  for (const j of [-1, 1]) {
    const s = j < 0 ? 0 : L,
      h = deck(s, 0)
    run(s - half, s + half, 0, 0, [j])
    origin(s, 0)
    box(paint, 0, h, j * half, 2 * half, 0.53, 0.22)
    for (const y of [0.35, 0.86, 1.16])
      box(y === 1.16 ? edge : paint, 0, h + y, j * half, 2 * half, 0.1, 0.11)
    for (let i = -9; i <= 9; i++)
      box(paint, (i * half) / 9, h + 0.6, j * half, 0.089, i % 3 === 0 ? 1.17 : 0.57, 0.09)
    block(0, j * half, 2 * half, 0.23, 1.23, '天桥护栏')
    // The arrow faces a rider arriving from the ramp.
    sign(
      j < 0 ? '←  生活区' : '←  教学区',
      j * (half - 0.09),
      h + 0.63,
      0,
      3.64,
      0.66,
      (-j * pi) / 2,
      '#225975',
    )
  }
  for (const [s, q] of [
    [0, 19],
    [0, 0],
    [18, 0],
    [41, 0],
    [L - 17, 0],
    [L, 0],
    [L, -18],
    [L, -33],
  ]) {
    origin(s, q)
    const h = deck(s, q)
    box(0xbebcb2, 0, h * 0.5 - 0.25, 0, 1.8, h - 0.35, 1.6)
    box(0xa2abb0, 0, h - 0.68, 0, 5.8, 0.46, 1.88, s === 0 || s === L ? pi / 2 : 0)
    box(0xdbd0c2, 0, 0.27, 0, 2.53, 0.55, 2.18)
  }
  placement.tr = null
}
