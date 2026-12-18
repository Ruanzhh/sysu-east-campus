// The same metre-based ribbon drives the car, the visible deck, the map and
// the room referee. +Z is forward at the grid and positive lateral is left.
const { sin, cos, atan2, hypot, max, min, floor } = Math
export const clamp = (n, a, b) => min(b, max(a, n))
export const mix = (a, b, t) => a + (b - a) * t
export const turn = (angle) => atan2(sin(angle), cos(angle))
export const laps = 2
export const halfWidth = 10.8
export const insideLine = 2.25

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
main.branches = routes.slice(1)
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

// 谷河回旋. Each corner is an arc in metres. Its entry, apex and release
// lines are shared by the road paint, radar, driving model and room referee.
function riverCircuit() {
  const pieces = [],
    bends = []
  let x = 0,
    z = 0,
    yaw = 0,
    length = 0
  function add(metres, curve = 0) {
    const a = x,
      b = z,
      h = yaw
    const at = (d) => {
      const t = h + curve * d
      return curve
        ? [a + (cos(h) - cos(t)) / curve, b + (sin(t) - sin(h)) / curve, t]
        : [a + sin(h) * d, b + cos(h) * d, h]
    }
    pieces.push({ at, start: length, end: length + metres, curve })
    length += metres
    const end = at(metres)
    x = end[0]
    z = end[1]
    yaw = end[2]
  }
  function corner(degrees, radius, exitRadius = radius) {
    const start = length,
      sign = Math.sign(degrees)
    const half = (Math.abs(degrees) * Math.PI) / 360
    add(half * radius, sign / radius)
    const apex = length
    add(half * exitRadius, sign / exitRadius)
    // Start each cue one reaction time before the ideal steering input.
    // Use metres, so the road markings and in-car guide agree at any speed.
    const b = {
      index: bends.length,
      start,
      turnIn: start - 12,
      apex,
      exitRadius,
      release: length - min(12, (length - apex) * 0.57),
      end: length,
      degrees,
      sign,
      radius,
    }
    bends.push(b)
    return b
  }
  // Entry hairpins, three quick reversals, then two angled sets
  // bracketing the tighter downhill pair.
  add(101)
  const first = corner(180, 27)
  add(60)
  const second = corner(-180, 21)
  add(24)
  corner(62, 24)
  add(16)
  corner(-124, 20)
  add(16)
  corner(62, 24)
  add(24)
  const climb = corner(90, 40)
  add(27)
  corner(-58, 26)
  add(19)
  corner(58, 24)
  add(25)
  const high = corner(180, 25)
  add(36)
  const low = corner(-180, 19)
  add(22)
  corner(55, 25)
  add(16)
  corner(-55, 23)
  add(29)
  corner(90, 41)
  const bridge = length
  add(252)
  const entry = length
  add(57)
  corner(-66, 30)
  add(18)
  corner(132, 22)
  add(18)
  corner(-66, 30)
  add(57)
  const exit = length
  add(38)
  corner(90, 35)
  add(96)
  // The upper deck of the 270° right hander crosses above its approach.
  const spiral = corner(-270, 22, 41)
  add(35)
  corner(-58, 24)
  add(15)
  corner(58, 22)
  add(26)
  corner(90, 26)
  add(23)
  const pinch = corner(-180, 32, 18)
  add(48)
  corner(70, 33)
  add(16)
  const downhill = corner(-70, 21)
  add(60)
  const bank = corner(-105, 25)
  add(96)
  const west = corner(105, 30)
  add(16)
  corner(-60, 24)
  add(14)
  corner(120, 18)
  add(14)
  corner(-60, 24)
  add(17)
  const gallery = corner(90, 32)
  add(23)
  corner(90, 22)
  add(54)
  corner(-180, 21)
  add(44)
  corner(180, 18)
  add(72)
  corner(-180, 18)
  add(x - 23)
  const last = corner(90, 23)
  add(-z)

  const profile = [
    [0, 49],
    [second.apex, 55],
    [high.apex, 64],
    [low.apex, 49],
    [bridge, 51],
    [entry - 32, 46],
    [exit, 46],
    [spiral.start - 78, 50],
    [spiral.end + 55, 82],
    [pinch.apex, 76],
    [downhill.end, 54],
    [west.end, 52],
    [gallery.end, 64],
    [last.end, 66],
    [length - 28, 49],
    [length, 49],
  ]
  const n = Math.ceil(length),
    rows = []
  let i = 0
  for (let j = 0; j <= n; j++) {
    const d = (j / n) * length
    while (d > pieces[i].end && i + 1 < pieces.length) i++
    const piece = pieces[i],
      [u, v, h] = piece.at(d - piece.start)
    const k = profile.findIndex(([s], i) => i > 0 && d <= s)
    const [from, y] = profile[k - 1],
      [to, top] = profile[k]
    const t = (d - from) / (to - from)
    const height = mix(y, top, t * t * (3 - 2 * t))
    rows.push([u - 176, v - 41, height, h, piece.curve])
  }
  const road = {
    id: 0,
    name: '谷河回旋',
    entry: 0,
    exit: length,
    scale: 1,
    width: 8.6,
    length,
    n,
    rows,
    bends,
    overpass: spiral,
    // Side is the safe half of each gate. Taper the walls to avoid a hard stop.
    chutes: [
      { s: length - 116, side: -1 },
      { s: length - 43, side: 1 },
    ],
    pads: [],
    jumps: [],
  }
  // A high-speed line across a gap. A missed jump returns to the fork,
  // so a driver without a spare tank can always take the three-turn detour.
  const centre = (road.width + splitLane) / 2
  const start = deck(road, entry),
    end = deck(road, exit)
  const edge = (p, d, side) => [p.x - centre - side, p.z + d, p.y]
  const line = ribbon(
    [edge(start, 0, 0), edge(start, -55, 11), edge(end, 55, 11), edge(end, 0, 0)],
    [0, -48, 0],
    [0, -48, 0],
  )
  const shortcut = Object.assign(line, {
    id: 1,
    name: '凌波桥',
    entry,
    exit,
    scale: line.length / (exit - entry),
    width: 4,
    centre,
    mouth: centre - splitLane,
  })
  road.branches = [shortcut]
  jump(shortcut, 96, 50, 6.25, 31)
  pad(shortcut, 161, 0, 2.3)
  pad(road, bridge + 26, 0, road.width)
  pad(road, length - 35, 4.52, 3.0)
  jump(road, bridge + 78, 27, 8.5, 35)
  const checkpoints = [
    [0, '榕湾'],
    [first.end + 27, '回廊'],
    [second.end + 11, '三折岭'],
    [climb.end + 13, '谷河'],
    [low.end + 13, '临水弯'],
    [bridge + 11, '飞桥'],
    [exit + 23, '云匝道'],
    [spiral.end + 18, '塔顶'],
    [pinch.end + 25, '折柳'],
    [bank.end + 44, '望江'],
    [gallery.end + 11, '回峰'],
    [last.end + 12, '归途'],
  ]
  return {
    id: 'river',
    name: road.name,
    routes: [road, shortcut],
    lapLength: length,
    finishDistance: length * laps,
    gates: checkpoints.map(([s, name]) => ({ s, name })),
  }
}

const east = { id: 'sky', name: '云上东环', routes, lapLength, finishDistance, gates }
const river = riverCircuit()
// Old saved rooms did not include a track field. Never switch a global course
// as several rooms with different tracks can share a Worker.
export function course(track) {
  return track === 'river' ? river : east
}
export function upcoming(road, d) {
  return road.bends?.find((b) => d < b.end)
}

export function localMetres(road, s) {
  return (s - road.entry) * road.scale
}
export function courseDistance(road, d) {
  return road.entry + d / road.scale
}
function edgeAt(road, d, side) {
  if (!road.chutes) return road.width
  for (const g of road.chutes) {
    if (g.side === side || d < g.s - 34 || d > g.s + 22) continue
    const t = clamp(Math.min((d - g.s + 34) / 29, (g.s + 22 - d) / 17), 0, 1)
    return mix(road.width, 0.32, t * t * (3 - 2 * t))
  }
  return road.width
}
export function widthAt(road, d) {
  if (!road.id) return edgeAt(road, d, -1)
  return mix(
    road.mouth ?? halfWidth - branchCentre,
    road.width,
    clamp(min(d, road.length - d) / 48, 0, 1) ** 2,
  )
}
export function leftAt(road, d, split = true) {
  if (road.id) return widthAt(road, d)
  if (split)
    for (const r of road.branches) {
      const from = min(d - r.entry, r.exit - d)
      if (from >= 0 && from < 48) return mix(splitLane, road.width, (from / 48) ** 2)
    }
  return edgeAt(road, d, 1)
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
  let blend = min(d, road.length - d)
  if (road.bends) {
    const bend = upcoming(road, d)
    blend = bend ? min(d - bend.start, bend.end - d) * 2.6 : 0
  } else if (!road.id)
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
export function section(s, checkpoints = gates) {
  let k = 0
  while (k + 1 < checkpoints.length && s >= checkpoints[k + 1].s) k++
  return k
}
