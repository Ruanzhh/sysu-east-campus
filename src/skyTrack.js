import { grade, U, W } from './campusGround.js'
import { windCircuit } from './windCircuit.js'
// The same metre-based ribbon drives the car, the visible deck, the map and
// the room referee. The driver’s left is positive lateral.
const { sin, cos, atan2, hypot, max, min, floor } = Math
export const clamp = (n, a, b) => min(b, max(a, n))
export const mix = (a, b, t) => a + (b - a) * t
export const turn = (angle) => atan2(sin(angle), cos(angle))
export const laps = 2
export const halfWidth = 10.8
export const insideLine = 2.25

// X, Z, bridge elevation in the existing campus coordinate system.
const anchors = [
  [0, -158, 22.5],
  [0, -77, 35],
  [0, 9, 47.5],
  [-48, 91, 46],
  [-137, 125, 28],
  [-255, 92, 29],
  [-361, 147, 27],
  [-427, 262, 20],
  [-419, 394, 29],
  [-344, 506, 30],
  [-305, 634, 30],
  [-198, 713, 31],
  [-102, 659, 30],
  [-62, 524, 31],
  [-8, 393, 17],
  [120, 325, 16],
  [228, 231, 10],
  [221, 105, 20],
  [127, -13, 32],
  [171, -133, 34],
  [295, -236, 35],
  [281, -358, 34],
  [166, -438, 31],
  [33, -431, 21],
  [-82, -381, 35],
  [-79, -277, 23],
  [-14, -223, 31],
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
    [-263, 588, 37],
    [-203, 597, 43],
    [-142, 593, 36],
  ]),
  cut(2, '兰园云隙', 18, 22, [
    [134, -129, 38],
    [118, -260, 47],
    [169, -322, 41],
    [201, -365, 34],
  ]),
)
main.branches = routes.slice(1)
export const gates = [0, 3, 6, 8, 14, 16, 23, 25].map((i, k) => ({
  s: m[i],
  name: ['中央草坪', '图书馆', '谷河', '西运动场', '中环东路', '真草体育场', '北门', '湖畔'][k],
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

function arc(a, b, h, curve) {
  return (d) => {
    const t = h + curve * d
    return curve
      ? [a + (cos(h) - cos(t)) / curve, b + (sin(t) - sin(h)) / curve, t]
      : [a + sin(h) * d, b + cos(h) * d, h]
  }
}
function addBend(bends, start, apex, length, degrees, radius, exitRadius) {
  const sign = Math.sign(degrees)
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
    const at = arc(x, z, yaw, curve)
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
    return addBend(bends, start, apex, length, degrees, radius, exitRadius)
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

  // Set off north on the east lawn lane, turn over the grass and follow
  // the lake west. The two decks split above the valley, rejoin south
  // of the bridge, spiral above the courts and clear the library roof.
  const profile = [
    [0, 13.5],
    [195, 18],
    [307, 33],
    [615, 35],
    [850, 35],
    [971, 25],
    [1120, 25],
    [1240, 27],
    [1545, 27],
    [1645, 28],
    [1937, 54],
    [2060, 40],
    [2190, 30],
    [2293, 28],
    [2430, 15],
    [2560, 30],
    [2720, 31],
    [2870, 31],
    [3010, 46.5],
    [3240, 46.5],
    [length, 13.5],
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
    rows.push([U(752) - u, W(453) - v, height, h + Math.PI, piece.curve])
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
  const edge = (p, d, side) => [p.x + centre + side, p.z - d, p.y]
  const line = ribbon(
    [edge(start, 0, 0), edge(start, -55, 11), edge(end, 55, 11), edge(end, 0, 0)],
    [0, 48, 0],
    [0, 48, 0],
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
    [0, '草坪东路'],
    [first.end + 27, '草坪西路'],
    [second.end + 11, '行政楼'],
    [climb.end + 13, '兰园'],
    [low.end + 13, '湖畔'],
    [bridge + 11, '樱园'],
    [exit + 23, '西运动场'],
    [spiral.end + 18, '回旋顶'],
    [pinch.end + 25, '筱园'],
    [bank.end + 44, '泳池'],
    [gallery.end + 11, '体育馆'],
    [last.end + 12, '图书馆'],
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

// Follow the same survey intersections as roads.js. Round a corner *inside*
// the junction, retaining the tangents of the two streets on either side.
// Each row is [plan U, plan W, turn radius (m), optional split name].
function campusCircuit() {
  const nodes = [
    [752, 419, 0, '中央草坪'],
    [752, 541, 25, '图书馆'],
    [674, 541, 23],
    [674, 655, 22],
    [786, 655, 22, '南广场'],
    [786, 536, 22],
    [882, 536, 21, '公教楼'],
    [850, 637, 75],
    [823, 668, 49],
    [794, 679, 32],
    [774, 682, 17, '体育场'],
    [774, 822, 27],
    [691, 822, 19, '体育馆'],
    [691, 780, 18],
    [610, 780, 20],
    [610, 715, 19],
    [540, 715, 50],
    [498, 737, 45],
    [442, 777, 25],
    [392, 731, 65, '谷河桥'],
    [345, 673, 22],
    [394, 634, 39],
    [411, 593, 30],
    [439, 571, 18, '谷河北路'],
    [471, 611, 20],
    [566, 532, 36, '筱园飞渡'],
    [565, 464, 31],
    [617, 423.3, 32],
    [685, 423.3, 19, '行政楼'],
    [685, 359, 21],
    [638, 325, 18],
    [710, 301, 24, '湖畔'],
    [710, 225, 19],
    [750, 225, 19, '逸仙道'],
    [750, 301, 60],
    [752, 359, 60],
    [752, 419],
  ]
  const segments = [],
    gates = [],
    bends = [],
    marks = []
  let length = 0
  const direction = (a, b) => atan2(b[0] - a[0], b[1] - a[1])
  let x = U(nodes[0][0]),
    z = W(nodes[0][1]),
    yaw = 0
  const extend = (distance, curve) => {
    const at = arc(x, z, yaw, curve)
    segments.push({ at, start: length, end: length + distance, curve })
    length += distance
    ;[x, z, yaw] = at(distance)
  }
  for (let i = 0; i < nodes.length; i++) {
    const [u, w, radius, name] = nodes[i]
    const angle = i && radius ? turn(direction(nodes[i], nodes[i + 1]) - yaw) : 0
    const inset = radius ? radius * Math.tan(Math.abs(angle) / 2) : 0
    if (i) extend(hypot(U(u) - x, W(w) - z) - inset, 0)
    const start = length
    if (angle) extend(Math.abs(angle) * radius, Math.sign(angle) / radius)
    const apex = (length + start) / 2
    if (Math.abs(angle) > 0.54 && length - start > 17)
      addBend(bends, start, apex, length, Math.round((angle * 180) / Math.PI), radius, radius)
    marks.push(apex)
    if (name) gates.push({ s: apex, name })
  }
  // The long jump runs above the river between the small bridges. The
  // approach climbs from the bank and rejoins the road at the west lake.
  const crest = marks[24] + 52
  const lift = (d) => {
    const t = clamp(
      min(
        (d - marks[22] + 25) / (crest - marks[22] + 25),
        (marks[26] + 8 - d) / (marks[26] + 8 - crest),
      ),
      0,
      1,
    )
    return 14.5 * t * t * (3 - 2 * t)
  }
  const n = Math.ceil(length),
    rows = []
  for (let j = 0, i = 0; j <= n; j++) {
    const d = (j / n) * length
    while (d > segments[i].end && i + 1 < segments.length) i++
    const p = segments[i]
    const [x, z, h] = p.at(d - p.start)
    rows.push([x, z, grade(z, x) + 0.14 + lift(d), h, p.curve])
  }
  const road = {
    id: 0,
    street: true,
    name: '东校街道赛',
    entry: 0,
    exit: length,
    scale: 1,
    width: 6.65,
    length,
    n,
    rows,
    bends,
    marks,
    parapets: [marks[31] + 4, marks[32] + 1, marks[33] - 1, marks[34] - 2],
    pads: [],
    jumps: [],
  }
  // The main road skirts the north edge of the pool. The narrow south
  // service road reunites with it before the valley bridge.
  const entry = marks[13] + 46,
    exit = marks[17] + 42
  const centre = (road.width + splitLane) / 2
  const edge = (d, side = centre) => {
    const [x, y, z] = offset(deck(road, d), side)
    return [x, z, y]
  }
  const point = (u, w) => [U(u), W(w), grade(W(w), U(u)) + 0.14]
  const finish = deck(road, exit)
  const path = ribbon(
    [
      edge(entry),
      point(608, 787),
      point(566, 780),
      point(548, 780),
      point(514, 767),
      point(493, 756),
      edge(exit - 14, 6.8),
      edge(exit),
    ],
    [-32, 0, 0],
    [28 * sin(finish.yaw), 28 * cos(finish.yaw), 0],
  )
  const shortcut = Object.assign(path, {
    id: 1,
    street: true,
    name: '泳池南路',
    entry,
    exit,
    scale: path.length / (exit - entry),
    width: 3.65,
    centre,
    mouth: centre - splitLane,
  })
  // Inside 180° at the two causeways. A narrow right gate just as
  // the previous left-hander straightens, followed by a banked over-water turn.
  const enter = marks[31] + 37,
    leave = marks[34] - 14
  const north = deck(road, enter),
    south = deck(road, leave)
  const mid = (north.x + south.x) * 0.5,
    az = W(253),
    radius = 13.75
  const hairpin = [edge(enter, -centre), edge(enter + 9, -centre - 1.65)]
  const step = 6
  for (let i = 0; i <= step; i++) {
    const a = (i * Math.PI) / step
    hairpin.push([mid - radius * cos(a), az - radius * sin(a), grade(az) + 0.14])
  }
  hairpin.push(edge(leave - 29, -centre - 4.5), edge(leave - 12, -centre - 1.15), edge(leave, -centre))
  const bend = ribbon(hairpin, [0, -11, 0], [0, 11, 0])
  for (let i = 0; i <= bend.n; i++) bend.rows[i][2] += 3.35 * sin((i * Math.PI) / bend.n) ** 2
  const inner = Object.assign(bend, {
    id: 2,
    street: true,
    banked: true,
    name: '湖心回头弯',
    entry: enter,
    exit: leave,
    scale: bend.length / (leave - enter),
    width: 5.3,
    centre: -centre,
    mouth: centre - splitLane,
    side: -1,
    bends: [],
  })
  addBend(
    inner.bends,
    bend.marks[2],
    bend.marks[2 + step / 2],
    bend.marks[2 + step],
    -180,
    radius,
    radius,
  )

  road.branches = [shortcut, inner]
  pad(inner, inner.bends[0].end + 9, 1.5, 1.28)
  // The library forecourt opens on the inside of the second bend.
  // Cut across the stone paving for the narrow boost at the downhill exit.
  road.apron = road.bends[1]
  road.apron.turnIn = road.apron.start - 22
  pad(road, road.apron.release, 6.22, 1.29)
  pad(road, marks[2] + 45, 0, 6)
  pad(road, marks[4] + 45, 0, 6)
  pad(road, marks[10] + 34, 0, 6)
  // Catch a late exit from the right-hander on the straight, clear of its kerb.
  pad(road, marks[19] - 57, 0, 6)
  pad(road, crest - 31, 0, 6)
  pad(road, marks[34] + 14, 0, 6)
  jump(road, marks[19] - 19, 23, 3.9, 26)
  jump(road, crest, 32, 3.85, 26)
  jump(shortcut, 65, 39, 4.65, 27)
  return {
    id: 'campus',
    name: road.name,
    routes: [road, shortcut, inner],
    lapLength: length,
    finishDistance: length * laps,
    gates,
  }
}

const campus = campusCircuit()
const east = { id: 'sky', name: '云上东环', routes, lapLength, finishDistance, gates }
const river = riverCircuit()
let wind
export function nextCourse(track) {
  return track === 'campus' ? 'river' : track === 'river' ? 'sky' : track === 'sky' ? 'wind' : 'campus'
}
// Old saved rooms did not include a track field. Never switch a global course
// as several rooms with different tracks can share a Worker.
export function course(track) {
  if (track === 'wind') return (wind ??= windCircuit({ arc, addBend, pad, splitLane, laps }))
  return track === 'campus' ? campus : track === 'river' ? river : east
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
function verge(road, d, side, split) {
  if (split)
    for (const r of road.branches) {
      if ((r.side ?? 1) !== side) continue
      const from = min(d - r.entry, r.exit - d)
      const taper = r.banked ? 58 : 48
      if (from >= 0 && from < taper) return mix(splitLane, road.width, (from / taper) ** 2)
    }
  if (side === 1 && road.street) {
    const corner = road.apron
    const flare = clamp(min(d - corner.start + 23, corner.end + 22 - d) / 23, 0, 1)
    if (flare > 0) return road.width + 3 * flare * flare * (3 - 2 * flare)
    // The river bridge turns under the jump. Give cars taking off from
    // the outside lane room to land before the road narrows again.
    const bridge = road.jumps[0]
    const landing = d - bridge.s - bridge.gap
    if (landing > 0 && landing < 80)
      return road.width + 2.8 * clamp(min(landing, 80 - landing) / 24, 0, 1)
    // Clear the two original stone parapets outside the lake causeways.
    const [a, b, c, e] = road.parapets
    const taper = max(min(d - a, b - d), min(d - c, e - d))
    if (taper > -10) return mix(road.width, 5.4, clamp((taper + 10) / 10, 0, 1))
  }
  return edgeAt(road, d, side)
}
export function widthAt(road, d, split = true) {
  if (!road.id) return verge(road, d, -1, split)
  // Keep both mouths narrow but leave space for the tail to swing around
  // the banked hairpin. The other side of the fork tapers more gently.
  if (road.banked) {
    const t = clamp((min(d, road.length - d) - 5) / 36, 0, 1)
    return mix(road.mouth, road.width, t * t * (3 - 2 * t))
  }
  return mix(
    road.mouth ?? halfWidth - branchCentre,
    road.width,
    clamp(min(d, road.length - d) / 48, 0, 1) ** 2,
  )
}
export function leftAt(road, d, split = true) {
  if (road.id) return widthAt(road, d)
  return verge(road, d, 1, split)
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
  let crossfall = clamp(-curve * 12, -0.23, 0.23)
  if (road.bends) {
    const bend = upcoming(road, d)
    blend = bend ? min(d - bend.start, bend.end - d) * 2.6 : 0
    // Hold the bank over short tangents between the two arcs of a hairpin.
    // The instantaneous curvature still drives the steering simulation.
    if (road.wind && bend) crossfall = -bend.sign * min(0.23, 12 / bend.radius)
  } else if (!road.id)
    for (let i = 1; i < routes.length; i++) {
      const r = routes[i]
      blend = min(blend, Math.abs(d - r.entry), Math.abs(d - r.exit))
    }
  let bank = crossfall * clamp(blend / 34, 0, 1)
  for (const j of road.jumps) {
    const u = (d - j.s + j.run) / j.run
    if (u > 0 && u <= 1) y += u * u * j.lift
    bank *= clamp((Math.abs(d - j.s) - j.gap) / 26, 0, 1)
  }
  // Keep the inside edge of the tide-level pier above the water.
  if (road.wind) {
    const limit = Math.max(0, y - 0.58) / road.width
    bank = clamp(bank, -limit, limit)
  }
  // A road across a gentle grade inherits the crossfall of the campus.
  if (road.street && !road.banked)
    bank =
      (grade(a[1] - sin(yaw) * 3, a[0] + cos(yaw) * 3) -
        grade(a[1] + sin(yaw) * 3, a[0] - cos(yaw) * 3)) /
      6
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
