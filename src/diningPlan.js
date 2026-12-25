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
  for (const [base, points] of [
    [west, outline],
    [third, thirdOutline],
  ]) {
    ctx.save()
    ctx.translate(base.x, base.z)
    ctx.rotate(-base.a)
    ctx.beginPath()
    for (const [x, z] of points) ctx.lineTo(x, z)
    ctx.closePath()
    ctx.fill()
    if (base === west) ctx.fillRect(stair.left, 0, stair.right - stair.left, cz)
    ctx.restore()
  }
}
export function planShape(points, holes) {
  const vertices = (p) => p.map(([x, z]) => new T.Vector2(x, -z))
  const shape = new T.Shape(vertices(points))
  for (const hole of holes) shape.holes.push(new T.Path(vertices(hole)))
  return shape
}
export function slab(points, top, depth, color, holes = []) {
  const slab = new T.ExtrudeGeometry(planShape(points, holes), { depth, bevelEnabled: false })
  slab.name = 'slab'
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
const floorNumber = (height) => clamp(Math.round((height - sill) / levelHeight), 0, 3)
export function roomBlock(x, z, w, d, h = 1.15) {
  block(x, z, w, d, h, '', placement.level)
}
function inside(x, z, contour = outline) {
  let hit = false
  for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
    const [x1, z1] = contour[i],
      [x2, z2] = contour[j]
    if (z1 > z !== z2 > z && x < ((x2 - x1) * (z - z1)) / (z2 - z1) + x1) hit = !hit
  }
  return hit
}
// Both street ends rise to the same second-floor gallery. The return to
// the third floor is stacked over the outer run. The height hint separates
// those two runs, including when descending from the upper landing.
export function diningHeight(X, Z, margin = 0, near = 0) {
  if (Z > W(1243)) return thirdHeight(X, Z, margin, near)
  if (X < U(548) || X > U(684) || Z < W(1161)) return 0
  const [x, z] = doorCoords(X, Z)
  const { left, mid, right, foot, turn, returnAt, end, steps } = stair
  const d = Math.min(z, cz - z)
  if (x >= left - margin && x < right && d >= 0) {
    const half = levelHeight / 2
    if (d <= foot || (x >= mid && d < turn)) return sill
    if (d < turn) return sill + Math.ceil((d - foot) / tread) * riser
    if (d >= end) return storey(Math.max(1, floorNumber(near)))
    const upper = near > storey(2) + 0.01 ? 2 : near > storey(1) + 0.01 ? 1 : 0
    if (d < returnAt) return storey(upper) + half
    const n = clamp(Math.ceil((d - returnAt) / tread), 0, steps)
    if (x >= mid) return storey(near > storey(2) - 0.01 ? 2 : 1) + (steps - n) * riser
    return storey(upper) + half + n * riser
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
export function inDiningRoom(X, Z, shadeStairs = false) {
  if (Z > W(1243)) return thirdInterior(X, Z, shadeStairs)
  const [x, z] = doorCoords(X, Z)
  if (shadeStairs && x >= stair.left && x <= stair.right && z >= 0 && z <= cz) return true
  // Lighting also queries this from the road, without a prior floor hit.
  return x > stair.right && z > 0.85 && (x > 0 || z < cz) && inside(x, z)
}
export function diningRegion(X, Z, y) {
  if (Z > W(1243)) return thirdRegion(X, Z, y)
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

// 至善园 11 号. Local x points along the dormitory side towards the roundabout.
// The column grid and doors use metres from axes 1 / L of the ground-floor plan.
const u3 = 671.65,
  w3 = 1249.65
export const third = { x: U(u3), z: W(w3), a: (-85.35 * pi) / 180, k: 1, y: 1 }
const c3 = cos(third.a),
  s3 = sin(third.a)
export function thirdPoint(x, z) {
  return [u3 + (x * c3 + z * s3) / S, w3 + (z * c3 - x * s3) / S]
}
function relative({ x, z, a }, X, Z) {
  return [(X - x) * cos(a) - (Z - z) * sin(a), (X - x) * sin(a) + (Z - z) * cos(a)]
}
export const thirdFrame = ({ x, z, a }) => frame(third, x, z, a)
function arc(x, z, r, a, b, n) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = ((a + ((b - a) * i) / n) * pi) / 180
    return [x + r * cos(t), z + r * sin(t)]
  })
}
export const rotunda = arc(94.8, 8, 8, -90, 51.5, 17),
  kitchenEnd = arc(23.7, 63, 9.2, 51.5, 164, 12),
  cafeEnd = arc(3.9, 7.7, 7.7, 164, 270, 12)
export const thirdOutline = [...rotunda, ...kitchenEnd, ...cafeEnd]
function edge([x, z], [X, Z]) {
  return { x, z, a: Math.atan2(z - Z, X - x), length: Math.hypot(X - x, Z - z) }
}
const dormSide = edge([0, 0], rotunda[0])
export const siteSide = edge(rotunda.at(-1), kitchenEnd[0]),
  northSide = edge(kitchenEnd.at(-1), cafeEnd[0])
// Recesses, approach steps and openings are measured along each facade.
export const treeBays = [1.5, 10.55, 22.48, 34.6, 46.8, 61.85, 71.1, 81.86, 95.33]
export const porches = [
  { side: dormSide, start: 43.2, end: 94.2, setback: 3.7, doors: [56, 67.5, 85.5, 91] },
  { side: siteSide, start: 18, end: 40, setback: 3.1, doors: [26, 33.5] },
  { side: northSide, start: 34, end: 48, setback: 3.25, doors: [41] },
]
// The first two stairs open off opposite galleries. The third is the shorter
// north entrance route. Upper flights follow the ground-floor wells.
export const well = { run: tread * stair.steps, length: 7.65, width: 6 }
export const stairs3 = [
  frame(dormSide, 39.6, 7.2, pi),
  frame(siteSide, 16.8, 6.8, pi),
  frame(dormSide, 10.6, 16.8, pi),
]
// Start a few paces before the up flight, aligned with its centre line.
export function thirdStairView(index) {
  const t = stairs3[index],
    p = frame(t, -3.5, well.width / 4)
  return [...thirdPoint(p.x, p.z), 90 + ((third.a + t.a) * 180) / pi, 0.225]
}
export const wells = stairs3.map((t) =>
  [
    [0, 0],
    [well.length, 0],
    [well.length, well.width],
    [0, well.width],
  ].map(([x, z]) => {
    const p = frame(t, x, z)
    return [p.x, p.z]
  }),
)
function onStair(x, z) {
  for (const t of stairs3) {
    const [q, d] = relative(t, x, z)
    if (q >= 0 && q <= well.length && d >= 0 && d <= well.width) return [q, d]
  }
}
function thirdHeight(X, Z, margin, near) {
  if (X < U(605) || X > U(689) || Z > W(1341)) return 0
  const [x, z] = relative(third, X, Z)
  for (const { side, start, end } of porches) {
    const [q, d] = relative(side, x, z)
    if (q >= start - margin && q <= end + margin && d < 0 && d >= -2.7 - margin) {
      if (d >= -1.9 - margin) return sill
      return d >= -2.3 - margin ? 0.3 : 0.15
    }
  }
  if (!inside(x, z, thirdOutline)) return 0
  const flight = onStair(x, z)
  if (!flight) return storey(floorNumber(near))
  const [q, d] = flight
  // A single XY can be a return from 3F or a climb from 1F. At exactly 2F
  // the two adjacent lanes lead in opposite vertical directions.
  const up = d < well.width / 2
  const base = storey(clamp(Math.floor((near - sill + (up ? 0.01 : -0.01)) / levelHeight), 0, 2))
  const n = clamp(Math.ceil(q / tread), 0, stair.steps)
  return base + (up ? n : 2 * stair.steps - n) * riser
}
function thirdInterior(X, Z, shadeStairs = false) {
  const [x, z] = relative(third, X, Z)
  if (!inside(x, z, thirdOutline)) return false
  if (onStair(x, z)) return shadeStairs
  return !porches.some(({ side, start, end, setback }) => {
    const [q, d] = relative(side, x, z)
    return q >= start && q <= end && d < setback
  })
}
function thirdRegion(X, Z, y) {
  const [x, z] = relative(third, X, Z)
  if (onStair(x, z)) return y > storey(1) + 0.01 ? '至善园 · 三楼活动中心楼梯' : '至善园 · 二楼四饭楼梯'
  if (y >= storey(2) - 0.01) return '至善园 · 三楼活动中心'
  if (y >= storey(1) - 0.01) return '第四食堂 · 二楼'
  if (x > 92) return '第三食堂 · 弧形厅'
  return thirdInterior(X, Z) ? '第三食堂 · 就餐区' : '第三食堂 · 门廊'
}
