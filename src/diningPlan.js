// 明德园 11 号. Metres along the two wings, based on the 2024 university plan.
// The origin faces into the left bay of the twin entrance seen at 13:29.
import { U, W, S, pi, sin, cos, abs, clamp, placement, block, T, mesh } from './engine.js'

export const angle = (43 * pi) / 180
const u0 = 574.5,
  w0 = 1204.3,
  c = cos(angle),
  s = sin(angle)
export const west = { x: U(u0), z: W(w0), k: 1, y: 1, a: angle }
export function doorCoords(x, z) {
  return [(x - west.x) * c - (z - west.z) * s, (x - west.x) * s + (z - west.z) * c]
}
export function diningPoint(x, z) {
  return [u0 + (x * c + z * s) / S, w0 + (z * c - x * s) / S]
}
export function frame(parent, x, z, a = 0) {
  const C = cos(parent.a),
    L = sin(parent.a)
  return { x: parent.x + x * C + z * L, z: parent.z + z * C - x * L, a: parent.a + a, k: 1, y: 1 }
}
export const cx = 41.6,
  cz = 34.5,
  radius = 17.7
export const bend = angle - (4.5 * pi) / 180
export const east = frame(west, cx, cz, -bend)
export const fromEast = (x, z) => [
  cx + x * cos(bend) - z * sin(bend),
  cz + x * sin(bend) + z * cos(bend),
]
export const joinX = (depth) => depth * Math.tan(bend / 2)
export const drum = Array.from({ length: 21 }, (_, i) => {
  const a = pi / 2 - bend - ((pi - bend) * i) / 20
  return [cx + radius * sin(a), cz + radius * cos(a)]
})
export const outline = [
  [-10.8, 0],
  [3.6, 0],
  [3.6, -4.9],
  [cx + joinX(39.4), -4.9],
  fromEast(44, -39.4),
  fromEast(44, -34.8),
  fromEast(67, -34.8),
  fromEast(67, 0),
  ...drum,
  [-10.8, cz],
]
// The same contour drives the map, slab and floor lookup at every storey.
export function diningMap(ctx) {
  ctx.save()
  ctx.translate(west.x, west.z)
  ctx.rotate(-angle)
  ctx.beginPath()
  for (const [x, z] of outline) ctx.lineTo(x, z)
  ctx.closePath()
  ctx.fill()
  ctx.fillRect(stair.left, 0, stair.right - stair.left, cz)
  ctx.restore()
}
export function slab(points, top, depth, color) {
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)))
  const slab = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  mesh(slab, color, 0, top - depth, 0, 1, 1, 1, 0, -pi / 2)
}
export const levelHeight = 4.5,
  sill = 0.45
export const storey = (i) => sill + i * levelHeight
export const stair = {
  left: -18.6,
  mid: -14.7,
  right: -10.8,
  foot: 0.92,
  turn: 5.68,
  returnAt: 8.4,
  end: 13.16,
  steps: 14,
}
export const riser = levelHeight / (stair.steps * 2),
  tread = (stair.turn - stair.foot) / stair.steps
const floorNumber = (height) => clamp(Math.round((height - sill) / levelHeight), 0, 2)
export function roomBlock(x, z, w, d, h = 1.15) {
  block(x, z, w, d, h, '', placement.level)
}
function inside(x, z) {
  let hit = false
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [x1, z1] = outline[i],
      [x2, z2] = outline[j]
    if (z1 > z !== z2 > z && x < ((x2 - x1) * (z - z1)) / (z2 - z1) + x1) hit = !hit
  }
  return hit
}
// Both street ends rise to the same second-floor gallery. The return to
// the third floor is stacked over the outer run. The height hint separates
// those two runs, including when descending from the upper landing.
export function diningHeight(X, Z, margin = 0, near = 0) {
  if (X < U(548) || X > U(684) || Z < W(1161) || Z > W(1243)) return 0
  const [x, z] = doorCoords(X, Z)
  const { left, mid, right, foot, turn, returnAt, end, steps } = stair
  const d = Math.min(z, cz - z)
  if (x >= left - margin && x < right && d >= 0) {
    const half = levelHeight / 2
    if (d <= foot || (x >= mid && d < turn)) return sill
    if (d < turn) return sill + Math.ceil((d - foot) / tread) * riser
    if (d >= end) return storey(near > storey(1) + half ? 2 : 1)
    const upper = near > storey(1) + 0.01
    if (d < returnAt) return storey(upper ? 1 : 0) + half
    const n = clamp(Math.ceil((d - returnAt) / tread), 0, steps)
    if (x >= mid) return storey(1) + (steps - n) * riser
    return storey(upper ? 1 : 0) + half + n * riser
  }
  if (x >= left - margin && x <= right + 3.3 + margin && z > cz) {
    if (d >= -3.22 - margin) return sill
    if (d >= -3.62 - margin) return 0.3
    if (d >= -4.02 - margin) return 0.15
    return 0
  }
  if (x >= left - margin && x <= 3.6 + margin && z < 0) {
    if (z >= -3.22 - margin) return sill
    if (x >= 1.92 - margin && z >= -8.62 - margin)
      return Math.max(0.01, ((z + 8.62 + margin) / 5.4) * sill)
    if (z >= -3.62 - margin) return 0.3
    if (z >= -4.02 - margin) return 0.15
    return 0
  }
  return inside(x, z) ? storey(floorNumber(near)) : 0
}
export function inDiningRoom(X, Z) {
  const [x, z] = doorCoords(X, Z)
  return x > stair.right && z > 0.85 && (x > 0 || z < cz)
}
export function diningRegion(X, Z, y) {
  const [x, z] = doorCoords(X, Z)
  if (x < stair.right && z >= 0 && z <= cz) {
    if (y <= sill) return '一饭外梯 · 入口'
    return y > storey(1) + 0.01 ? '一饭外梯 · 三楼五饭' : '一饭外梯 · 二楼'
  }
  if (z > cz && x < 0) return '一饭外梯 · 中二横路'
  if (z < 0 && x < 3.6) return '第一食堂 · 门廊'
  if (y >= storey(2) - 0.01) return '第五食堂 · 三楼'
  if (y >= storey(1) - 0.01) return '第二食堂 · 二楼'
  return '第一食堂 · 就餐区'
}
