// The same metre-based ribbon drives the car, the visible deck, the map and
// the room referee. +Z is forward at the grid and positive lateral is left.
const { sin, cos, atan2, hypot, max, min, floor } = Math
export const clamp = (n, a, b) => min(b, max(a, n))
export const mix = (a, b, t) => a + (b - a) * t
export const turn = (angle) => atan2(sin(angle), cos(angle))
export const laps = 2
export const halfWidth = 10.8

// X, Z, bridge elevation in the existing campus coordinate system.
const anchors = [
  [0, -158, 24],
  [0, -77, 36],
  [0, 9, 47.5],
  [-48, 91, 46],
  [-137, 125, 32],
  [-255, 92, 39],
  [-361, 147, 50],
  [-427, 262, 36],
  [-419, 394, 47],
  [-344, 506, 41],
  [-305, 634, 45],
  [-198, 713, 51],
  [-102, 659, 43],
  [-62, 524, 52],
  [-8, 393, 36],
  [120, 325, 34],
  [228, 231, 51],
  [221, 105, 46],
  [127, -13, 39],
  [171, -133, 46],
  [295, -236, 54],
  [281, -358, 48],
  [166, -438, 37],
  [33, -431, 43],
  [-82, -381, 43],
  [-79, -277, 34],
  [-14, -223, 26.5],
]
const tangent = (i) => {
  const a = anchors[(i + anchors.length - 1) % anchors.length],
    b = anchors[(i + 1) % anchors.length]
  return i === 0 ? [0, 72, 2] : b.map((v, k) => (v - a[k]) * 0.5)
}

// Hermite segments are resampled by horizontal distance, so bends, frame
// rates and alternate path lengths never turn a parametric t into speed.
function ribbon(points, first, last) {
  const dense = [points[0]],
    arc = [0],
    marks = [0]
  let length = 0
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i],
      b = points[i + 1]
    const da = i ? a.map((_, k) => (b[k] - points[i - 1][k]) * 0.5) : first
    const db = i === points.length - 2 ? last : b.map((_, k) => (points[i + 2][k] - a[k]) * 0.5)
    for (let j = 1; j <= 96; j++) {
      const t = j / 96,
        v = 1 - t
      const p = a.map((q, k) => mix(q, b[k], t * t * (3 - 2 * t)) + t * v * (v * da[k] - t * db[k]))
      const prev = dense.at(-1)
      length += hypot(p[0] - prev[0], p[1] - prev[1])
      dense.push(p)
      arc.push(length)
    }
    marks.push(length)
  }
  const rows = [],
    n = Math.ceil(length)
  let j = 1
  for (let i = 0; i <= n; i++) {
    const d = (i * length) / n
    while (j < arc.length - 1 && d > arc[j]) j++
    const f = (d - arc[j - 1]) / (arc[j] - arc[j - 1])
    rows.push(dense[j - 1].map((a, k) => mix(a, dense[j][k], f)))
  }
  for (let i = 0; i <= n; i++) {
    const a = rows[max(0, i - 2)],
      b = rows[min(n, i + 2)]
    rows[i][3] = atan2(b[0] - a[0], b[1] - a[1])
  }
  for (let i = 0; i <= n; i++) {
    const a = max(0, i - 7),
      b = min(n, i + 7)
    rows[i][4] = turn(rows[b][3] - rows[a][3]) / (b - a)
  }
  return { length, marks, rows, n, pads: [], jumps: [] }
}
const main = ribbon([...anchors, anchors[0]], tangent(0), tangent(0))
export const lapLength = main.length
export const finishDistance = lapLength * laps
const m = main.marks
Object.assign(main, { id: 0, entry: 0, exit: lapLength, scale: 1, name: '东校环线', width: halfWidth })
export const splitLane = 2.1
export const branchCentre = (halfWidth + splitLane) * 0.5
function cut(id, name, a, b, mid) {
  // The two road surfaces occupy disjoint lanes, including at the seams.
  const edge = (i, d) => {
    const p = deck(main, m[i] + d)
    const [x, y, z] = offset({ ...p, bank: 0 }, d ? 21.5 : branchCentre, d ? 2.6 : 0)
    return [x, z, y]
  }
  const tangentAt = (i) => tangent(i).map((x) => (x * 46) / hypot(...tangent(i).slice(0, 2)))
  const path = ribbon(
    [edge(a, 0), edge(a, 50), ...mid, edge(b, -50), edge(b, 0)],
    tangentAt(a),
    tangentAt(b),
  )
  return Object.assign(path, {
    id,
    name,
    entry: m[a],
    exit: m[b],
    scale: path.length / (m[b] - m[a]),
    width: 5.6,
  })
}
export const routes = [main]
routes.push(
  cut(1, '榕影飞桥', 9, 13, [
    [-263, 588, 58],
    [-203, 597, 70],
    [-142, 593, 63],
  ]),
  cut(2, '兰园云隙', 18, 22, [
    [134, -129, 63],
    [118, -260, 75],
    [169, -322, 63],
    [201, -365, 52],
  ]),
)
export const gates = [0, 3, 6, 8, 14, 16, 23, 25].map((i, k) => ({
  s: m[i],
  name: ['中央草坪', '图书馆', '谷河', '中环东路', '体育馆', '真草体育场', '北门', '公教楼'][k],
}))
// Every jump has a physical lip, an open span and a lower catching deck.
// Coordinates on the two shortcuts are local metres, not race progress.
function jump(road, s, gap, lift, run) {
  road.jumps.push({ s, gap, lift, run })
}
jump(main, 82, 26, 8.2, 33)
jump(main, m[7] + 23, 34, 9.4, 37)
jump(main, m[15] + 13, 28, 8.5, 34)
jump(routes[1], routes[1].length * 0.44, 38, 10.6, 36)
jump(routes[2], routes[2].length * 0.46, 44, 11, 37)
function pad(road, s, x = 0, half = halfWidth) {
  road.pads.push({ s, x, half, length: 10 })
}
pad(main, 31)
pad(main, m[4] + 26, -4.25, 3.8)
pad(main, m[7] - 30)
pad(main, m[10] + 21, 2.8, 5)
pad(main, m[12] + 15, -3.2, 5)
pad(main, m[15] - 39)
pad(main, m[17] + 11, 4.6, 3.7)
pad(main, m[20] + 20)
pad(main, m[23] + 32, -3.4, 4.8)
pad(main, m[26] - 9)
for (const r of routes.slice(1)) pad(r, r.jumps[0].s - 55, 0, 3.95)

export function localMetres(road, s) {
  return (s - road.entry) * road.scale
}
export function courseDistance(road, d) {
  return road.entry + d / road.scale
}
export function widthAt(road, d) {
  if (!road.id) return halfWidth
  return mix(halfWidth - branchCentre, road.width, clamp(min(d, road.length - d) / 48, 0, 1) ** 2)
}
export function leftAt(road, d) {
  if (road.id) return widthAt(road, d)
  for (let i = 1; i < routes.length; i++) {
    const r = routes[i]
    const from = min(d - r.entry, r.exit - d)
    if (from >= 0 && from < 48) return mix(splitLane, halfWidth, (from / 48) ** 2)
  }
  return halfWidth
}
export function gapAt(road, d) {
  return road.jumps.find((j) => d > j.s && d < j.s + j.gap)
}
export function deck(road, d) {
  const t = clamp(d / road.length, 0, 1) * road.n
  const i = min(road.n - 1, floor(t)),
    f = t - i
  const a = road.rows[i],
    b = road.rows[i + 1]
  const yaw = a[3] + turn(b[3] - a[3]) * f
  let y = mix(a[2], b[2], f)
  const curve = mix(a[4], b[4], f)
  // Ease the banking out before a branch so the split and seam share a plane.
  let blend = road.id ? min(d, road.length - d) : min(d, lapLength - d)
  if (!road.id)
    for (let i = 1; i < routes.length; i++) {
      const r = routes[i]
      blend = min(blend, Math.abs(d - r.entry), Math.abs(d - r.exit))
    }
  let bank = clamp(-curve * 12, -0.23, 0.23) * clamp(blend / 34, 0, 1)
  for (const j of road.jumps) {
    const u = (d - j.s + j.run) / j.run
    if (u > 0 && u <= 1) y += u * u * j.lift
    bank *= clamp((Math.abs(d - j.s) - j.gap) / 26, 0, 1)
  }
  return { x: mix(a[0], b[0], f), z: mix(a[1], b[1], f), y, yaw, bank, curve }
}
export function offset(p, x = 0, h = 0) {
  return [p.x + cos(p.yaw) * x, p.y + h + x * p.bank, p.z - sin(p.yaw) * x]
}
export function sample(road, d, x = 0, h = 0) {
  return offset(deck(road, d), x, h)
}
export function section(s) {
  let k = 0
  while (k + 1 < gates.length && s >= gates[k + 1].s) k++
  return k
}
