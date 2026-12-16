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
  cyl,
  ball,
  cream,
  steel,
  mesh,
  cube,
  placement,
  sign,
  block,
} from './engine.js'

// Width, landing lengths and elevations are fitted to the plan and footage.
// The visible entrance flights, intermediate landings and rail returns are
// continuous with the walking surface. The exact tread count is an estimate.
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
export const streetPath = [
  619,
  856,
  ...bridgePoint(1, -11),
  ...bridgePoint(17, -11),
  ...bridgePoint(47, -11),
  ...bridgePoint(64, -11),
  ...bridgePoint(67.6, -15),
  ...bridgePoint(67.6, -48),
  609,
  932,
  608.7,
  941.1,
]
const heights = [
  [half, 5.08],
  [16, 5.59],
  [28, 5.81],
  [36, 5.85],
  [L - 30, 5.85],
  [L - 16, 5.62],
  [L - half, 5.08],
]
function approach(s, q, spec) {
  const dir = q > 0 ? -1 : 1
  let d = 0,
    n = 0
  const parts = spec.map(([distance, steps]) => {
    const from = d,
      level = n
    d += distance
    n += steps
    return { from, to: d, steps, level }
  })
  parts.push({ from: d, to: abs(q) - half, steps: 0, level: n })
  return { s, q, dir, parts, rise: 5.08 / n }
}
const flights = [
  approach(0, north, [
    [2.2, 0],
    [2.16, 6],
    [2.95, 0],
    [5.04, 14],
    [2.4, 0],
    [4.68, 13],
  ]),
  approach(L, -south, [
    [6.4, 0],
    [3.6, 10],
    [6.25, 0],
    [4.32, 12],
    [5.8, 0],
    [3.96, 11],
  ]),
]
function stairs(p, q) {
  const d = (q - p.q) * p.dir
  for (const { from, to, steps, level } of p.parts) {
    if (d >= to) continue
    const n = steps ? clamp(Math.floor(((d - from) * steps) / (to - from)) + 1, 0, steps) : 0
    return (level + n) * p.rise
  }
  return 5.08
}
function deck(s, q) {
  if (q > half || q < -half) return stairs(flights[q > 0 ? 0 : 1], q)
  for (let i = 1; i < heights.length; i++) {
    const [a, y] = heights[i - 1],
      [b, h] = heights[i]
    if (s <= b) return lerp(y, h, clamp((s - a) / (b - a), 0, 1))
  }
  return 5.08
}
function local(x, z) {
  const dx = x - x0,
    dz = z - z0
  return [dx * k + dz * c, dx * c - dz * k]
}
function inside(s, q, margin = 0) {
  const h = half + margin
  return (
    (abs(q) <= h && s >= -h && s <= L + h) ||
    (abs(s) <= h && q >= 0 && q <= north + margin) ||
    (abs(s - L) <= h && q <= 0 && q >= -south - margin)
  )
}
export function onBridge(x, z, margin = 0) {
  if (x < U(603) || x > U(662) || z < W(840) || z > W(950)) return false
  return inside(...local(x, z), margin)
}
export function bridgeHeight(x, z) {
  const [s, q] = local(x, z)
  return inside(s, q) ? deck(s, q) : 0
}
export function paintCrossing(c, mask, mini) {
  if (mask || mini) return
  c.save()
  c.translate(627, 863)
  c.rotate(-angle)
  c.scale(1 / S, 1 / S)
  const rect = (q, s, w, d, color) => {
    c.fillStyle = color
    c.fillRect(q, s, w, d)
  }
  // Painted crossing across two carriageways, with a paved refuge on the median.
  for (const [start, end] of [
    [28, 44.9],
    [49.1, 66],
  ]) {
    rect(-15.05, start, 8.12, end - start, '#a76d62')
    for (let z = start + 0.09; z < end; z += 1.24) rect(-14.91, z, 7.81, 0.59, '#faf3e7')
    rect(-16.32, start, 0.24, end - start, '#faf3e7')
    rect(-5.97, start, 0.24, end - start, '#faf3e7')
  }
  rect(-16.11, 44.9, 10.24, 4.2, '#ccb5a0')
  for (let q = -15.74; q < -6; q += 0.53) rect(q, 44.9, 0.04, 4.2, '#928779')
  for (const d of [24.7, 67.56]) rect(-14.69, d, 7.37, 0.61, '#deb656')
  // Stone paving and slots in the threshold drains at the two stair feet.
  for (const p of flights) {
    rect(p.q - 1.45, p.s - half, 2.9, half * 2, '#b69b82')
    rect(p.q - 0.21, p.s - half, 0.42, 2 * half, '#bcb4a3')
    for (let z = -3.46; z < 3.5; z += 0.17) rect(p.q - 0.12, p.s + z, 0.24, 0.068, '#495453')
  }
  c.restore()
}

export function buildBridge() {
  const paint = 0x9a9e9c,
    edge = 0xd7d8ce,
    slab = 0xb9b2a7,
    pavement = 0xe2d3bf
  function origin(s, q, a = 0) {
    placement.tr = { x: x0 + q * c + s * k, z: z0 + s * c - q * k, a: angle + a, k: 1, y: 1 }
  }
  // Each straight run has a local z axis in the direction of travel. Keep
  // the railing posts vertical, including on both flights of each staircase.
  function run(a, b, q, r, h0, h1, steps = 0, sides = [-1, 1]) {
    const len = hypot(b - a, r - q)
    origin((a + b) / 2, (q + r) / 2, atan2(r - q, b - a))
    const tilt = atan2(h0 - h1, len),
      centre = (h0 + h1) / 2,
      length = hypot(len, h1 - h0)
    const beam = (color, x, y, w, h) =>
      mesh(cube, color, x, centre + y, 0, w, h, length + 0.016, 0, tilt)
    beam(slab, 0, -0.27, half * 2, 0.48)
    beam(0xa3a29b, 0, -0.536, half * 2 - 0.42, 0.124)
    if (steps) {
      const tread = len / steps,
        rise = (h1 - h0) / steps
      for (let i = 0; i < steps; i++) {
        const z = tread * (i + 0.5) - len / 2,
          h = h0 + rise * (i + 1)
        box(i % 3 === 0 ? 0xcfc4b5 : 0xd6ccba, 0, h - 0.106, z, half * 2 - 0.105, 0.222, tread + 0.003)
        box(0xf7efda, 0, h + 0.01, z - tread / 2 + 0.049, half * 2 - 0.13, 0.021, 0.096)
        box(0x8d8475, 0, h - 0.084, z - tread / 2 - 0.006, half * 2 - 0.13, 0.103, 0.012)
      }
    } else {
      beam(pavement, 0, -0.039, half * 2, 0.096)
      // Offset joints in the stone paving at the broad landings and bridge deck.
      const n = Math.ceil(len / 1.15)
      for (let m = 0; m < n; m++) {
        const f = m / n,
          y = lerp(h0, h1, f)
        box(0xb8a994, 0, y + 0.013, (f - 0.5) * len, half * 2, 0.009, 0.018)
      }
      for (const x of [-2.45, -1.23, 0, 1.23, 2.45]) beam(0xc4b6a6, x, 0.01, 0.016, 0.007)
    }
    for (const j of sides) {
      const X = j * half
      beam(slab, X, 0.039, 0.19, 0.355)
      beam(edge, X, 1.165, 0.091, 0.088)
      beam(paint, X, 0.992, 0.05, 0.055)
      beam(paint, X, 0.205, 0.051, 0.056)
      if (steps) beam(0xb8bcba, X - j * 0.14, 0.875, 0.067, 0.067)
      block(X, 0, 0.23, len, 1.23, '天桥护栏')
      const n = Math.ceil(len / 1.95)
      for (let i = 0; i <= n; i++) {
        const z = (i / n - 0.5) * len
        cyl(edge, X, lerp(h0, h1, i / n) + 0.62, z, 0.051, 1.16)
        if (i < n)
          for (let m = 1; m < 8; m++) {
            const t = (i + m / 8) / n
            box(paint, X, lerp(h0, h1, t) + 0.596, (t - 0.5) * len, 0.026, 0.81, 0.025)
          }
      }
    }
  }
  for (const { s, q, parts, dir, rise } of flights) {
    for (const p of parts)
      run(s, s, q + dir * p.from, q + dir * p.to, p.level * rise, (p.level + p.steps) * rise, p.steps)
  }
  for (let i = 1; i < heights.length; i++) {
    const [a, h0] = heights[i - 1],
      [b, h1] = heights[i]
    run(a, b, 0, 0, h0, h1)
  }
  for (const j of [-1, 1]) {
    const s = j < 0 ? 0 : L,
      h = deck(s, 0)
    run(s - half, s + half, 0, 0, h, h, 0, [j])
    origin(s, 0)
    box(slab, 0, h, j * half, 2 * half, 0.53, 0.22)
    for (const y of [0.21, 0.99, 1.17])
      box(y > 1 ? edge : paint, 0, h + y, j * half, 2 * half, 0.075, 0.082)
    for (let i = -16; i <= 16; i++)
      box(paint, (i * half) / 16, h + 0.605, j * half, i % 8 ? 0.034 : 0.086, i % 8 ? 0.79 : 1.17, 0.059)
    block(0, j * half, 2 * half, 0.23, 1.23, '天桥护栏')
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
    [0, 21],
    [0, 0],
    [18, 0],
    [47, 0],
    [L - 15, 0],
    [L, 0],
    [L, -18],
    [L, -35],
  ]) {
    origin(s, q)
    const h = deck(s, q)
    box(0xbebcb2, 0, h * 0.5 - 0.25, 0, 1.8, h - 0.35, 1.6)
    box(0xa2abb0, 0, h - 0.68, 0, 5.8, 0.46, 1.88, s === 0 || s === L ? pi / 2 : 0)
    box(0xdbd0c2, 0, 0.27, 0, 2.53, 0.55, 2.18)
  }
  // The blue name plate shown from street level and planters on the span.
  for (const j of [-1, 1]) {
    origin(46, 0)
    box(0xeeeeeb, j * (half + 0.025), 5.81, 0, 0.124, 1.17, 5.84)
    sign('中 大 天 桥', j * (half + 0.092), 5.835, 0, 5.65, 1.025, (j * pi) / 2, '#24669b')
    for (let i = 0; i < 31; i++) {
      const s = 6.7 + i * 2.17,
        y = deck(s, 0)
      origin(s, j * (half - 0.32))
      box(0x776451, 0, y + 0.24, 0, 0.52, 0.47, 2.123)
      for (const z of [-0.59, 0.26]) {
        mesh(ball, i % 4 ? 0x417e49 : 0x619343, 0, y + 0.638 + 0.096 * sin(i * 2), z, 0.447, 0.39, 0.76)
        if ((i + j) % 3 === 0) mesh(ball, 0xe48272, -j * 0.28, y + 0.85, z, 0.154, 0.148, 0.225)
      }
    }
  }
  // Brick piers and an iron fence above the hedge beside the two stairways.
  for (const { s, q, dir } of flights) {
    for (let m = 0; m < 5; m++) {
      origin(s + dir * 6.03, q + dir * (m * 5.8 + 0.87))
      box(0xb96348, 0, 1.38, 0, 0.68, 2.76, 0.69)
      box(0xd59c71, 0, 2.634, 0, 0.79, 0.177, 0.79)
      box(0x2c6353, 0, 2.845, 0, 1.002, 0.159, 1.03)
      box(0x458564, 0, 2.974, 0, 0.73, 0.127, 0.751)
      block(0, 0, 0.69, 0.71, 2.88, '桥头砖柱')
      if (m === 4) continue
      const mid = dir * 2.9
      box(0x9c5844, mid, 0.221, 0, 5.8, 0.44, 0.331)
      for (const h of [0.49, 2.06]) box(steel, mid, h, 0, 5.8, 0.074, 0.081)
      for (let k = 0; k < 24; k++) box(0x31443e, mid - 2.47 + k * 0.216, 1.316, 0, 0.037, 1.86, 0.043)
      block(mid, 0, 5.6, 0.26, 2.21, '桥头围栏')
    }
  }
  // Two small signal posts, refuge bollards, median barrier and clipped shrubs.
  for (const j of [-1, 1]) {
    origin(j === 1 ? 67.46 : 25.99, -11 + 4.35 * j)
    cyl(steel, 0, 2.035, 0, 0.094, 4.07)
    block(0, 0, 0.2, 0.2, 4.07, '过街灯杆')
    box(0x243439, 0, 3.13, 0, 0.46, 1.084, 0.28)
    for (const n of [-1, 0, 1])
      mesh(ball, n < 0 ? 0x51e398 : 0x39454b, 0, 3.13 + n * 0.327, -j * 0.146, 0.141, 0.141, 0.048)
    for (const s of [45.35, 48.65]) {
      origin(s, -11 + 4.16 * j)
      cyl(0x485861, 0, 0.414, 0, 0.103, 0.83)
      cyl(0xf4cc50, 0, 0.704, 0, 0.109, 0.135)
      block(0, 0, 0.23, 0.23, 0.84, '过街安全岛')
    }
    for (let i = 0; i < 16; i++) {
      origin(47, -11 + j * (5.9 + i * 2.16))
      if (j === 1 && i < 5) continue
      box(cream, 0, 0.78, 0, 2.1, 0.063, 0.076)
      box(cream, 0, 0.14, 0, 2.1, 0.052, 0.073)
      box(paint, 0, 0.083, 0, 0.446, 0.155, 0.55)
      for (let m = -4; m <= 4; m++) box(cream, m * 0.24, 0.45, 0, 0.039, 0.66, 0.046)
    }
    for (const { q, s, dir } of flights) {
      for (let n = 0; n < 5; n++) {
        origin(s + j * (half + 1.11), q + dir * (n * 2.3 + 2.6))
        mesh(ball, 0x60924f, 0, 0.71, 0, 1.54, 1.09, 1.08)
      }
    }
  }
  placement.tr = null
}
