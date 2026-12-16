import {
  S,
  U,
  W,
  pi,
  abs,
  sin,
  cos,
  clamp,
  mesh,
  cube,
  box,
  block,
  sign,
  cover,
  steel,
  cream,
  placement,
} from './engine.js'
import { tunnelPoint, tunnelWorld } from './tunnel.js'

// A narrow surface lane crosses the south end of the covered section.
// It has two endpoints in the routing grid. At the same horizontal
// position a rider can be either on this lane or inside the underpass.
const station = 30,
  extent = 13.5,
  half = 4.55
const [X, Z, angle] = tunnelWorld(station)
const C = cos(angle),
  K = sin(angle)
export const crossEnds = [-16, 16].map((q) => {
  const [x, z] = tunnelWorld(station, q)
  return { x, z, pin: true }
})
function coordinates(x, z) {
  const dx = x - X,
    dz = z - Z
  if (abs(dx) > 21 || abs(dz) > 21) return
  return [dx * C - dz * K, dx * K + dz * C]
}
export function upperLane(x, z, previous = false) {
  const p = coordinates(x, z)
  if (!p) return false
  const [q, s] = p
  return abs(q) <= extent + 3.1 && abs(s) < half - 0.41 && (previous || abs(q) > 10.1)
}
export function upperBlocked(x, z, margin) {
  const p = coordinates(x, z)
  if (!p || abs(p[0]) > extent) return
  return abs(p[1]) >= half - 0.55 - margin
}
export function upperHeight(x, z) {
  const p = coordinates(x, z)
  if (!p || abs(p[1]) > half + 0.33) return 0
  return 0.14 * clamp((extent - abs(p[0])) / 3, 0, 1)
}
export function paintGates(ctx, mask, mini) {
  ctx.save()
  const path = (points, color, width) => {
    ctx.beginPath()
    for (const [s, q] of points) ctx.lineTo(...tunnelPoint(s, q))
    ctx.lineWidth = width / S
    ctx.lineCap = 'round'
    ctx.strokeStyle = color
    ctx.stroke()
  }
  const lane = [
    [station, -16],
    [station, 16],
  ]
  path(lane, mask ? '#ccc' : mini ? '#80635b' : '#d3bfa5', 2 * half + 0.78)
  path(lane, mask ? '#fff' : mini ? '#fff3dc' : '#676e74', 2 * half - 0.08)
  if (mini || mask) {
    ctx.restore()
    return
  }
  // Painted stop bars, broken guidance lines and the approach to each gate.
  for (const { u, w, a, span, dir } of gates) {
    ctx.save()
    ctx.translate(u, w)
    ctx.rotate(-a)
    ctx.scale(1 / S, dir / S)
    ctx.fillStyle = '#6c7275'
    ctx.fillRect(-span / 2, -5.74, span, 13.54)
    ctx.fillStyle = '#e8e7d9'
    for (let x = -span / 2 + 0.3; x < span / 2; x += 1.01) ctx.fillRect(x, -5.13, 0.553, 3.62)
    ctx.fillRect(-span / 2 + 0.33, 4.68, span - 0.66, 0.31)
    for (const j of [-1, 1]) {
      ctx.fillRect(j * 0.156 - 0.082, 4.99, 0.164, 11.69)
      ctx.fillRect((j * span) / 4 - 0.12, 9.46, 0.24, 3.84)
      ctx.beginPath()
      for (const [x, y] of [
        [-0.88, 10.1],
        [0, 7.91],
        [0.88, 10.1],
        [0, 9.58],
      ])
        ctx.lineTo((j * span) / 4 + x, y)
      ctx.fill()
    }
    ctx.restore()
  }
  ctx.restore()
}
const gates = [
  { u: 386.6, w: 1050.6, a: pi / 4, span: 17.3, dir: -1 },
  { u: 415.5, w: 1090.3, a: pi / 4, span: 12.6, dir: 1 },
]
function streetDeck() {
  placement.tr = { x: X, z: Z, k: 1, y: 1, a: angle }
  box(0x656e75, 0, 0.098, 0, 21.04, 0.084, half * 2)
  for (let n = -3; n <= 3; n++) box(0xebe1c4, n * 3.25, 0.15, 0, 1.61, 0.013, 0.116)
  for (const j of [-1, 1]) {
    const tilt = j * Math.atan2(0.12, 3)
    mesh(cube, 0x656e75, j * 12, 0.036, 0, 3.021, 0.089, half * 2, 0, 0, -tilt)
    box(0xe9dac2, 0, 0.186, j * (half - 0.16), 26.85, 0.32, 0.41)
    for (const y of [0.63, 1.23]) box(0x667471, 0, y, j * (half - 0.12), 26.85, 0.08, 0.081)
    for (let i = -6; i <= 6; i++) box(steel, i * 2.21, 0.83, j * (half - 0.12), 0.097, 0.92, 0.108)
  }
  placement.tr = null
}

// Three tiled roofs sit on the teaching-area gate. The two lower bays
// flank a higher central opening. The dorm-side gate has a flat cornice.
function tiledRoof(x, h, width, depth) {
  const slope = 0.32,
    len = depth / (2 * cos(slope))
  box(0xcbb99a, x, h - 0.16, 0, width - 0.18, 0.24, depth - 0.08)
  for (const j of [-1, 1]) {
    const y = h + (len * sin(slope)) / 2
    mesh(cube, 0x346545, x, y, (j * depth) / 4, width, 0.147, len, j === 1 ? 0 : pi, slope)
    for (let n = 0; n <= Math.floor(width / 0.296); n++) {
      mesh(
        cube,
        0x417751,
        x + 0.296 * n - width / 2 + 0.06,
        y + 0.084,
        (j * depth) / 4,
        0.064,
        0.092,
        len + 0.06,
        j === 1 ? 0 : pi,
        slope,
      )
    }
    box(0xe1d3b9, x, h - 0.054, (j * depth) / 2, width + 0.15, 0.146, 0.156)
  }
  box(0x345f41, x, h + len * sin(slope) + 0.098, 0, width + 0.11, 0.21, 0.226)
}
function gate({ u, w, a, span, dir }) {
  const teaching = dir < 0,
    rot = teaching ? pi : 0
  const brick = 0xad5441,
    stone = 0xe8cfb5,
    side = span / 2
  placement.tr = { x: U(u), z: W(w), k: 1, y: 1, a }
  const pillars = teaching ? [-side, -3.82, 3.82, side] : [-side, -2.97, 2.97, side]
  for (const x of pillars) {
    const central = abs(x) < 4.3
    const h = teaching ? (central ? 5.81 : 4.11) : 5.6
    const width = central ? 1.05 : 0.88
    box(brick, x, h / 2, 0, width, h, 1.26)
    box(0x9d4c38, x, h * 0.51, 0, width + 0.095, h * 0.9, 1.027)
    box(0x806958, x, 0.193, 0, width + 0.32, 0.386, 1.53)
    for (const y of [0.54, h - 0.43, h - 0.199]) box(stone, x, y, 0, width + 0.18, 0.19, 1.421)
    block(x, 0, width, 1.42, h, '门岗立柱')
  }
  if (teaching) {
    tiledRoof(0, 5.93, 10.61, 5.56)
    for (const j of [-1, 1]) tiledRoof(j * 6.61, 4.13, 6.69, 4.86)
    box(brick, 0, 5.176, 0, 8.45, 0.9, 1.09)
  } else {
    box(0x9d4838, 0, 4.786, 0, span + 1.42, 0.96, 1.87)
    box(cream, 0, 5.342, 0, span + 2.7, 0.236, 3.72)
    box(stone, 0, 5.57, 0, span + 2.48, 0.215, 3.65)
    box(0xe6b497, 0, 5.742, 0, span + 1.7, 0.127, 2.94)
  }
  sign(
    teaching ? '教 学 区' : '生 活 区',
    0,
    teaching ? 5.17 : 4.78,
    dir * (teaching ? 0.568 : 0.954),
    4.1,
    0.791,
    rot,
    '#923c30',
    '#f7dc94',
  )
  // Booth and red-white barriers at the edge of the explorable campus.
  const x = -(side + 2.11)
  box(stone, x, 1.64, 0, 3.61, 3.25, 3.68)
  box(brick, x, 0.65, 0, 3.69, 1.29, 3.73)
  box(0x406367, x, 2.11, 0, 3.71, 1.28, 3.746)
  box(cream, x, 3.32, 0, 4.12, 0.3, 4.04)
  for (const j of [-1, 1])
    for (const m of [-1, 1]) box(stone, x + 1.79 * j, 1.94, m * 1.8, 0.159, 2.52, 0.17)
  block(x, 0, 3.71, 3.75, 3.44, '门岗')
  for (let i = 1; i < pillars.length; i++) {
    const left = pillars[i - 1],
      right = pillars[i],
      middle = (left + right) / 2,
      d = right - left
    const n = Math.ceil(d / 0.68)
    for (let k = 0; k < n; k++)
      box(k % 2 ? 0xde4136 : cream, left + ((k + 0.5) * d) / n, 0.989, 0.94 * dir, d / n, 0.168, 0.115)
    box(0x606765, left + 0.728, 0.565, 0.964 * dir, 0.417, 1.134, 0.36)
    box(0xeec453, left + 0.728, 1.213, 0.964 * dir, 0.373, 0.123, 0.33)
    block(middle, 0.94 * dir, d, 0.15, 1.08, '门岗栏杆')
  }
  for (const j of [-1, 1]) {
    const bays = teaching && j > 0 ? 1 : 3
    for (let n = 0; n < bays; n++) {
      const t = side + 4.04 + (j < 0 ? 4 : 0) + 4.08 * n
      box(brick, j * t, 1.33, 0, 0.636, 2.66, 0.67)
      box(stone, j * t, 2.72, 0, 0.799, 0.19, 0.89)
      const mid = j * (t - 2.04)
      box(brick, mid, 0.226, 0, 4.08, 0.46, 0.368)
      for (const y of [0.48, 1.98]) box(steel, mid, y, 0, 4.08, 0.092, 0.092)
      for (let k = -8; k <= 8; k++) box(0x31413b, mid + k * 0.218, 1.33, 0, 0.062, 1.822, 0.053)
      block(mid, 0, 4.07, 0.43, 2.24, '门岗围栏')
    }
  }
  cover(0, 0, span, 4.38, teaching ? 4.09 : 4.27)
  placement.tr = null
}
export function buildGates() {
  streetDeck()
  for (const g of gates) gate(g)
}
