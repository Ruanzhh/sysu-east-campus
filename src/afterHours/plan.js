import { inner, outer, start, end, count, span, stepAt } from '../libraryRotunda.js'

// Local metres, centre of the rotunda at the origin, north towards -Z.
// Keep the campus entrance height difference (10.16 - 4.20 m). The closed
// stacks and office wings outside this playable cut of the building are omitted.
export const levels = [0, 5.96, 10.52, 15.08, 19.64]
export const height = (i) => (levels[i + 1] ?? 24.2) - levels[i]
export const west = -34,
  east = 34,
  north = -27,
  south = 23
export const wells = [-21, 21]
export const lip = 13,
  run = 5.94,
  half = 2.45,
  depth = run + 2.42
export const atrium = { w: 9.4, d: 7.4 }
export const radius = 0.265
export const last = levels.length - 1
export const polar = (r, a) => [r * Math.sin(a), r * Math.cos(a)]
export const floorAt = (y) =>
  levels.reduce((a, v, i) => (Math.abs(v - y) < Math.abs(levels[a] - y) ? i : a), 0)
export const floorNames = [
  '圆厅与报告厅',
  '北门与报刊阅览',
  '研讨室与中文开架',
  '中外文书库',
  '专藏阅览区',
]
export const views = [
  // Name, storey (zero based), x, z, yaw clockwise from south, pitch.
  ['北门回廊', 1, -0.64, -10.583, 0.067, -0.361],
  ['南门圆厅', 0, 0, 17.55, Math.PI, 0.1],
  ['报告厅', 0, -5.398, -15.23, 2.661, 0.065],
  ['北门闸机', 1, 2, -18, -2.28, -0.02],
  ['报刊阅览', 1, -16, -12, -1.18, -0.06],
  ['研讨室', 2, -21.8, -15.8, -0.388, 0],
  ['用户培训室', 2, -23.707, -8.85, -1.483, 0.165],
  ['学人文库', 3, 1, -11.9, 0.22, 0],
  ['高架书库', 3, 16.58, -11.67, 0, -0.039],
  ['专藏阅览', 4, 0, -12, -1.51, -0.02],
  ['旧书桌', 4, -25.297, 3.286, -0.039, -0.263],
  ['西侧弧梯', 1, -9.54, -7.52, -0.31, -0.39],
  ['东侧电梯', 1, 16.2, 10.48, 0, -0.04],
  ['317 室', 2, 4.65, -13.93, Math.PI, 0.05],
  ['总服务台', 0, 15.52, -3.86, 0.84, -0.035],
  ['三角采光顶', 4, 2.64, 10.51, -2.926, 0.635],
  ['自助借还', 1, -5.76, -17.1, -2.67, -0.114],
  ['圆厅展台', 0, 1.17, 2.711, -2.89, -0.51],
  ['310 室', 2, -30.63, -19.45, 3.07, -0.245],
  ['外文书架', 3, -13.96, -10.91, 0.05, -0.102],
  ['西梯展幡', 0, -11.735, 1.976, 1.67, -0.28, 2.98],
  ['报刊侧门', 1, -15.64, -10.956, -1.83, -0.038],
  ['雨夜小票', 1, -4.97, -14.38, -2.536, -0.31],
  ['候场区', 2, 2.12, -16.61, 2.25, -0.04],
  ['东梯折返', 2, 19.937, 12.236, 0.136, 0.261],
  ['西区展柜', 4, -26.535, -6.285, 2.995, -0.286],
  ['计划本', 4, -25.317, 4.041, -0.037, -0.545],
  ['雨窗阅览廊', 4, 26.644, 15.67, 2.787, -0.068],
  ['横架前', 3, 17.962, 5.19, Math.PI, -0.087],
  ['318 回望', 2, 11.59, -22.942, -1.941, -0.116],
]
export const locked = (door, p) => !!door?.insideOnly && p.z > door.z
export const spawnAt = (v) => ({ x: v[2], z: v[3], y: v[6] ?? levels[v[1]], yaw: v[4], pitch: v[5] })
export const liftLanding = (floor, side) => ({
  x: side * 16.2,
  z: 10.5,
  y: levels[floor],
  yaw: Math.PI,
  pitch: 0,
})

// Both switchbacks turn on the flat landing. Select the closest matching
// flight, never snap to the next floor through a slab or through the stair rails.
export function support(x, z, y) {
  const i = floorAt(y)
  if (x < west + radius || x > east - radius || z < north + radius || z > south - radius) return
  const dz = z - lip
  if (dz > -radius && dz < depth + radius) {
    for (const cx of wells) {
      const dx = x - cx
      if (Math.abs(dx) > half + radius) continue
      if (
        dz >= depth - radius ||
        Math.abs(dx) > half - radius - 0.08 ||
        (Math.abs(dx) < radius + 0.07 && dz < run + radius)
      )
        return
      if (dz < 0) break
      let closest
      for (let j = 0; j < last; j++) {
        const n = j ? 14 : 18
        const t = Math.min(n, 1 + Math.floor((dz / run) * n)) / (2 * n)
        const h = levels[j] + height(j) * (dx < 0 ? t : 1 - t)
        if (closest == null || Math.abs(h - y) < Math.abs(closest - y)) closest = h
      }
      return closest
    }
  }
  if (i > 1) {
    if (Math.abs(x) < atrium.w + radius && Math.abs(z) < atrium.d + radius) return
  } else {
    const r = Math.hypot(x, z),
      angle = Math.atan2(Math.abs(x), z)
    if (angle >= start && angle <= end) {
      if (Math.abs(r - inner) < radius + 0.1 || Math.abs(r - outer) < radius + 0.12) return
      if (r >= inner && r <= outer) {
        const tread = Math.min(count, Math.floor((angle - start) / span) + 1)
        return (levels[1] * stepAt(tread)) / stepAt(count)
      }
      if (i === 1 && r < inner) return
    } else if (i === 1 && r < (angle < start ? outer : inner) + radius + 0.03) return
  }
  return levels[i]
}

export function obstacle(x, z, w, d, a = 0) {
  return { x, z, w: w / 2, d: d / 2, s: Math.sin(a), c: Math.cos(a) }
}
export function overlaps(w, x, z, pad = radius) {
  const dx = x - w.x,
    dz = z - w.z
  return Math.abs(dx * w.c - dz * w.s) < w.w + pad && Math.abs(dx * w.s + dz * w.c) < w.d + pad
}
export function traverse(floors, pose, x, z) {
  const h = support(x, z, pose.y)
  if (h == null || Math.abs(h - pose.y) > 0.28) return false
  const f = floors[floorAt(h)]
  if (f.walls.some((w) => overlaps(w, x, z))) return false
  pose.x = x
  pose.z = z
  pose.y = h
  return true
}
export function move(floors, p, dx, dz) {
  const n = Math.ceil(Math.hypot(dx, dz) / 0.074)
  for (let i = 0; i < n; i++) {
    if (traverse(floors, p, p.x + dx / n, p.z + dz / n)) continue
    // Slide along the round balustrade rather than snagging on a Cartesian axis.
    const r = Math.hypot(p.x, p.z)
    if (p.y < levels[2] && r > inner - 0.65 && r < outer + 0.65) {
      const t = (dx * p.z - dz * p.x) / (r * r * n)
      const c = Math.cos(t),
        s = Math.sin(t)
      if (traverse(floors, p, p.x * c + p.z * s, p.z * c - p.x * s)) continue
    }
    if (dx) traverse(floors, p, p.x + dx / n, p.z)
    if (dz) traverse(floors, p, p.x, p.z + dz / n)
  }
}
export function nearby(f, pose) {
  let best,
    score = Infinity
  if (Math.abs(pose.y - levels[f.i]) > 0.32) return
  for (const item of f.items) {
    const dx = item.x - pose.x,
      dz = item.z - pose.z,
      r = Math.hypot(dx, dz)
    if (r > item.reach) continue
    const alignment = (Math.sin(pose.yaw) * dx + Math.cos(pose.yaw) * dz) / (r || 1)
    if (alignment < 0.34 && r > 0.65) continue
    if (r - alignment >= score) continue
    if (f.walls.some((w) => w.solid && w !== item.action?.leaf && rayBlocked(w, pose, dx, dz))) continue
    best = item
    score = r - alignment
  }
  return best
}
function rayBlocked(w, p, dx, dz) {
  const n = Math.ceil(Math.hypot(dx, dz) / 0.08)
  for (let i = 1; i < n; i++) if (overlaps(w, p.x + (dx * i) / n, p.z + (dz * i) / n, 0.012)) return true
  return false
}
