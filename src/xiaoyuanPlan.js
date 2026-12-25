// 筱园 2 号 / 南学院楼. Local metres, south positive. The stagger between
// successive wings fixes both the riverside bearing and the court widths.
// Keep the geometry, walking surfaces, stairs, views and map on this plan.
import { U, W, mu, mw, S, pi, abs, sin, cos, hypot, clamp, grade } from './engine.js'
import { frame } from './diningPlan.js'

export const storeys = 5,
  pitchY = 3.84,
  hall = 40 * S,
  depth = 6
const offset = 31.5 * S
export const bearing = Math.atan2(offset, hall),
  bendX = (depth * (1 - sin(bearing))) / cos(bearing)
export const river = -18.6,
  bankEnd = -24.7
export const stair = { half: 2.92, run: 4.56, length: 8.12, steps: 12 }
export const riser = pitchY / (2 * stair.steps)
export const annex = {
  left: hall - 3.1,
  right: 92.3,
  back: -25.3,
  entry: 65.2,
  lobby: 55.7,
  middle: -15.65,
  half: 6.26,
  first: 59.8,
  rows: 11,
  spacing: 1.76,
  aisle: 2.65,
}
export function auditoriumHeight(q, d) {
  const { middle, half, first, rows, spacing, lobby } = annex
  if (q < lobby || abs(d - middle) > half) return 0
  return riser * clamp(rows - Math.floor((q - first) / spacing), 0, rows)
}

function local(t, x, z) {
  const dx = x - t.x,
    dz = z - t.z
  return [dx * cos(t.a) - dz * sin(t.a), dz * cos(t.a) + dx * sin(t.a)]
}
export function corners(t, x0, z0, x1, z1) {
  return [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ].map(([q, d]) => {
    const p = frame(t, q, d)
    return [p.x, p.z]
  })
}
// A landing plus individual treads, meeting the north-south terrain at
// each door. Even the low ground at the court end of A has a level lobby.
function approach(t, base, halfWidth, pathLength, landing = 1.65) {
  const tread = 0.4
  let steps = 1
  const ground = (n, q = 0) => {
    const p = frame(t, q, landing + (n - 1) * tread)
    return grade(p.z, p.x)
  }
  // The river doors cut diagonally across the slope. Keep the lowest
  // corner of their last riser low enough to step onto by either rail.
  while (
    (base - ground(steps)) / steps > 0.175 ||
    (base - ground(steps)) / steps +
      ground(steps) -
      Math.min(ground(steps, halfWidth), ground(steps, -halfWidth)) >
      0.232
  )
    steps++
  const end = frame(t, 0, pathLength)
  return {
    t,
    base,
    halfWidth,
    landing,
    tread,
    steps,
    rise: (base - ground(steps)) / steps,
    length: landing + (steps - 1) * tread,
    path: [mu(t.x), mw(t.z), mu(end.x), mw(end.z)],
  }
}

export const wings = [
  ['C', 0.48, 94, '心理学系'],
  ['B', 0.48, 94, '筱园 2 号 · B 座'],
  ['A', 4.46, 77.2, '法学院'],
].map(([id, base, length, title], i) => {
  const t = { x: U(496) + hall * i, z: W(672) - offset * i, a: 0, k: 1, y: 1 }
  const bend = frame(t, 0, 0, bearing)
  const end = frame({ x: 0, z: 0, a: bearing }, 0, bankEnd)
  const outline = [
    [-bendX, depth],
    [length, depth],
    [length, -depth],
    [bendX, -depth],
    [end.x + depth * cos(bearing), end.z - depth * sin(bearing)],
    [end.x - depth * cos(bearing), end.z + depth * sin(bearing)],
  ]
  const east = frame(t, length - 9, -1.02)
  const west = frame(bend, 0, -5.65, pi / 2)
  const holes = [east, west].map((well) =>
    corners({ ...well, x: well.x - t.x, z: well.z - t.z }, 0, -stair.half, stair.length, stair.half),
  )
  // Paths finish on the centreline of the existing streets. Paving is
  // painted under the roads, so no separate planes fight the sloping grass.
  const doors = [
    approach(frame(t, hall, depth), base, 3.45, [43.8, 64, 19.45][i]),
    approach(frame(bend, 0, bankEnd, pi), base, 2.45, 6.6, 0.88),
  ]
  if (id === 'A') doors.push(approach(frame(t, annex.entry, annex.back, pi), base, 3.25, 8.6))
  const spans = [
    [7.8, 20.4],
    [20.4, 33],
    [33, hall - 2.66],
    [hall + 2.66, length > 80 ? 66.9 : length - 14.6],
  ]
  if (length > 80) spans.push([66.9, length - 14.6])
  const rooms = spans.map(([a, b], n) => ({ a, b, n, gate: a + 2.43 }))
  return { id, base, length, title, t, bend, east, west, outline, holes, doors, rooms }
})

// A pair of bridges across each court. Their decks climb gently to meet
// the next wing instead of inheriting the slope of the library road.
export const links = wings.slice(0, 2).flatMap((from, i) => {
  const to = wings[i + 1]
  const make = (t, length, half, bank) => ({
    from,
    to,
    t,
    length,
    half,
    bank,
    slope: (to.base - from.base) / length,
  })
  return [
    make(frame(from.t, hall, -depth, pi / 2), offset - 2 * depth, 2.22, false),
    make(frame(from.bend, depth, river), hypot(hall, offset) - 2 * depth, 3.35, true),
  ]
})
// The open courtyard is at grade. The river gallery stays level with both wings.
const [court, riverside] = links
for (const l of [court, riverside]) l.crossing = (l.length * 7) / 12
court.steps = [
  approach(frame(court.t, 0, 0, pi / 2), court.from.base, court.half, court.length, 0.7),
  approach(frame(court.t, court.length, 0, -pi / 2), court.to.base, court.half, court.length, 0.7),
]
court.paving = corners(court.t, 0, -court.half, court.length, court.half).flatMap(([x, z]) => [
  mu(x),
  mw(z),
])
// The raised crossing is part of the road, not a stair or an indoor floor.
const inner = frame(court.t, court.crossing, 0)
const outer = frame(riverside.t, riverside.crossing, 0)
const turn = frame(outer, 0, 13)
const bankRoad = frame(outer, 0, -13)
export const courtPath = [
  640,
  mw(inner.z),
  525,
  mw(inner.z),
  mu(turn.x),
  mw(turn.z),
  mu(bankRoad.x),
  mw(bankRoad.z),
]
riverside.ramp = { t: outer, half: 2.8, rise: riverside.from.base, run: 4.5 }
export function crossingHeight(x, z) {
  if (abs(x - outer.x) > 9 || abs(z - outer.z) > 9) return 0
  const [q, d] = local(outer, x, z)
  const { half, rise, run } = riverside.ramp
  if (abs(q) > half) return 0
  return rise * clamp(1 - (abs(d) - riverside.half) / run, 0, 1)
}
export const nearXiaoyuan = (x, z) => x > U(470) && x < U(656) && z > W(582) && z < W(694)

// Only the rooms whose numbers can be traced to a university notice
// are used as landmarks. Other numbers are wayfinding for the game.
export function roomNumber(id, i, n) {
  if (id === 'A' && i === 0) return 'A10' + (n + 2)
  if (id === 'A' && i === 1) return ['A201', 'A202', 'A207', 'A208'][n]
  if (id === 'B' && i === 1) return ['D202', 'D207', 'D208', 'D209', 'D210'][n]
  if (id === 'C' && i === 1 && n === 3) return 'C204B'
  return (id === 'B' ? 'D' : id) + (i + 1) + '0' + (n + 1)
}

const levelOf = (base, hint, n = storeys) => clamp(Math.round((hint - base) / pitchY), 0, n - 1)
function stepHeight(door, d) {
  const k = clamp(Math.ceil((d - door.landing) / door.tread), 0, door.steps - 1)
  return door.base - k * door.rise
}
export function locateSchool(x, z, hint = 0, margin = 0) {
  if (!nearXiaoyuan(x, z)) return
  for (const w of wings) {
    const [q, d] = local(w.t, x, z)
    if (d > depth + 14 || d < -32 || q < -29 || q > 96) continue
    for (const door of w.doors) {
      const [u, s] = local(door.t, x, z)
      if (
        abs(u) > door.halfWidth + margin ||
        s < 0 ||
        s > door.length + margin ||
        hint > w.base + pitchY / 2
      )
        continue
      return { w, y: stepHeight(door, s), floor: 0, door }
    }
    const [a, b] = local(w.bend, x, z)
    const inside =
      (d <= depth + margin &&
        d >= -depth - margin &&
        q >= (-bendX * d) / depth &&
        q <= w.length + margin) ||
      (abs(a) <= depth + margin && b >= bankEnd - margin && b <= (-bendX * a) / depth)
    const lecture =
      w.id === 'A' &&
      q >= annex.left - margin &&
      q <= annex.right + margin &&
      d >= annex.back - margin &&
      d <= -depth + margin
    if (!inside && !lecture) continue
    for (const well of [w.east, w.west]) {
      const [s, v] = local(well, x, z)
      if (s < 0 || s > stair.length || abs(v) > stair.half) continue
      // The inner and outer flights share a landing, not a floor change
      // trigger. Find the nearest instance of this tread on the stairs.
      const n = clamp(Math.ceil((s * stair.steps) / stair.run), 0, stair.steps)
      const h = (v > 0 ? n : 2 * stair.steps - n) * riser
      const floor = levelOf(w.base + h, hint, storeys)
      return { w, y: w.base + floor * pitchY + h, floor, well }
    }
    // A101 is a single tall hall. Only its side foyer has an upper room.
    if (!inside && q >= annex.lobby)
      return { w, y: w.base + auditoriumHeight(q, d), floor: 0, lecture: true, doubleHeight: true }
    const floor = levelOf(w.base, hint, inside ? storeys + 1 : 2)
    return { w, y: w.base + floor * pitchY, floor, lecture: !inside }
  }
  for (const link of links) {
    const [s, v] = local(link.t, x, z)
    if (s < -margin || s > link.length + margin || abs(v) > link.half + margin) continue
    const base = link.from.base + s * link.slope,
      floor = levelOf(base, hint)
    // The transverse lane remains rideable across the level gallery.
    if (!floor && link.ramp && abs(s - link.crossing) <= link.ramp.half) return
    if (!floor && link.steps) {
      for (const door of link.steps) {
        const d = door === link.steps[0] ? s : link.length - s
        if (d > door.length + margin) continue
        return { w: link.from, y: stepHeight(door, d), floor, link, door }
      }
      return
    }
    return { w: link.from, y: base + floor * pitchY, floor, link }
  }
}
export function schoolHeight(x, z, near = 0, margin = 0) {
  return locateSchool(x, z, near, margin)?.y || 0
}
export function schoolName({ w, floor, link, well, door, lecture }, x, z) {
  const f = floor + 1 + ' 楼'
  if (link) return w.id + '—' + link.to.id + ' 座 · ' + (link.bank ? '谷河廊' : '跨院连廊') + ' ' + f
  if (well)
    return (
      '筱园 ' +
      w.id +
      ' 座 · ' +
      (well === w.east ? '东梯' : '西梯') +
      ' ' +
      (floor + 1) +
      '–' +
      (floor + 2) +
      ' 楼'
    )
  if (door) return '筱园 ' + w.id + ' 座 · ' + (door === w.doors[1] ? '谷河入口' : '门廊')
  if (lecture) return '筱园 A 座 · ' + (floor ? '案例研讨室' : 'A101 模拟法庭') + ' ' + f
  const [q, d] = local(w.t, x, z)
  if (d < 2) {
    const room = w.rooms.find(({ a, b }) => q > a && q < b)
    if (room) return '筱园 ' + w.id + ' 座 · ' + f + ' · ' + roomNumber(w.id, floor, room.n)
  }
  return (w.id === 'C' ? '心理学系 C 座' : w.id === 'A' ? '法学院 A 座' : '筱园 2 号 B 座') + ' · ' + f
}

const [C, B, A] = wings
const d504 = B.rooms.find(({ n }) => roomNumber('B', 4, n) === 'D504')
export const d504Landing = { ...frame(B.t, d504.gate, 0.09), y: B.base + 4 * pitchY }
export const lift = { door: frame(B.bend, -4.5, bankEnd + 2.74), base: B.base }
export function atLift(x, z, y) {
  if (!y || !nearXiaoyuan(x, z)) return false
  const [q, d] = local(lift.door, x, z)
  return abs(q) < 1.25 && d > 0 && d < 3
}
function view(name, t, q, d, yaw, tilt, floor = 1) {
  const p = frame(t, q, d)
  return [name, mu(p.x), mw(p.z), yaw + (t.a * 180) / pi, tilt, floor]
}
export const schoolViews = [
  view('筱园', C.t, hall - 0.62, 18.6, 178, 0.274),
  view('心理学系', C.t, 31.39, 4.38, -125, 0.154, 2),
  view('C202 教室', C.t, 22.7, 0, 111, 0.107, 2),
  view('筱园东梯', C.east, -3.45, 1.48, 90, 0.23),
  view('筱园连廊', links[0].t, 1.2, 0, 90, 0.14, 3),
  view('管理学院旧址', B.t, 58.7, 4.54, 134, 0.16, 2),
  view('筱园 B 座电梯', lift.door, 0, 2.4, 180, 0.12),
  view('谷河回廊', links[1].t, 20, -0.6, 106, 0.14, 4),
  view('筱园 A 座', A.t, 27, 4.1, 88, 0.14, storeys),
  view('筱园四楼外廊', C.t, 61, 4.38, 0, 0.06, 4),
  view('筱园天台', C.t, 61, 3.8, 0, -0.12, storeys + 1),
  view('法学院报告厅', A.t, 67, annex.middle - annex.aisle, 92, 0.13),
]
export function schoolMap(c, inside, full) {
  function polygon(points) {
    c.beginPath()
    for (const [x, z] of points) c.lineTo(x, z)
    c.closePath()
    c.fill()
  }
  function rect(t, x0, z0, x1, z1) {
    polygon(corners(t, x0, z0, x1, z1))
  }
  c.save()
  c.fillStyle = full ? '#be785a' : '#315956'
  for (const w of wings) {
    c.save()
    c.translate(w.t.x, w.t.z)
    polygon(w.outline)
    c.restore()
    if (w === A && (!inside || inside.floor < 2))
      rect(w.t, annex.left, annex.back, inside?.floor === 1 ? annex.lobby : annex.right, -depth)
  }
  for (const l of links) {
    if (l.crossing && !inside?.floor) {
      for (const door of l.steps ?? []) rect(door.t, -l.half, 0, l.half, door.length)
      if (l.ramp) {
        for (const side of [-1, 1]) {
          const z = side * (l.half - 0.12)
          rect(l.t, 0, z - 0.16, l.crossing - l.ramp.half, z + 0.16)
          rect(l.t, l.crossing + l.ramp.half, z - 0.16, l.length, z + 0.16)
        }
      }
    } else rect(l.t, 0, -l.half, l.length, l.half)
  }
  if (inside) {
    for (const w of wings) {
      c.fillStyle = '#82ad96'
      if (w === A && inside.floor === 1)
        rect(w.t, annex.left + 0.4, annex.back + 0.4, annex.lobby - 0.4, -depth)
      if (w === A && inside.floor === 0) {
        rect(w.t, annex.left + 0.44, annex.back + 0.4, annex.right - 0.44, -depth + 0.1)
        c.fillStyle = '#416878'
        for (let j = 0; j < annex.rows; j++) {
          const x = annex.first + j * annex.spacing
          rect(w.t, x, annex.middle - annex.half, x + 1, annex.middle + annex.half)
        }
        c.fillStyle = '#fff0c4'
        for (const d of [-annex.aisle, annex.aisle])
          rect(
            w.t,
            annex.first - 2,
            annex.middle + d - 0.69,
            annex.first + annex.rows * annex.spacing,
            annex.middle + d + 0.69,
          )
      }
      c.fillStyle = '#82ad96'
      for (const { a, b } of w.rooms) rect(w.t, a + 0.4, -5.58, b - 0.4, 1.53)
      c.fillStyle = '#fff0c4'
      for (const { gate } of w.rooms) rect(w.t, gate - 1.16, 0.36, gate + 1.16, 2.4)
      rect(w.t, 0, 2, w.length, 5.85)
      if (w !== A || inside.floor < 2) rect(w.t, hall - 2.3, -depth, hall + 2.3, depth)
      rect(w.t, w.length - 14.6, -5.7, w.length - 0.4, 3.5)
      rect(w.t, -1.9, -5.7, 7.7, 3.6)
      rect(w.bend, -5.9, bankEnd, 5.9, -1)
      if (inside.floor === 0)
        for (const door of w.doors) rect(door.t, -door.halfWidth, 0, door.halfWidth, door.length)
    }
    for (const l of links) rect(l.t, 0, -l.half + 0.25, l.length, l.bank ? -0.3 : l.half - 0.25)
    for (const w of wings)
      for (const well of [w.east, w.west]) {
        c.fillStyle = '#eb9948'
        rect(well, 0, -stair.half, stair.length, stair.half)
        c.fillStyle = '#653a2b'
        for (let s = 1; s < stair.length - 1; s += 1.65) rect(well, s, -2.2, s + 0.54, 2.2)
      }
  }
  c.restore()
}
