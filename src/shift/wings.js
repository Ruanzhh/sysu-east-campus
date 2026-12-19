// Authored floor plans. All moving obstacles are full cells. The same cells
// are used for walking, visibility, scan returns and server interactions.
export const hub = 5,
  lab = 6,
  dorm = 7,
  stacks = 8,
  gym = 9,
  canal = 10,
  district = 11
export const glyphs = ['●', '▲', '■', '◆']
export const routes = [
  { to: 1, line: '雨', name: '倒灌泵房', color: '#71d4e6', bit: 1 },
  { to: lab, line: '光', name: '分光实验室', color: '#ccb7ff', bit: 2 },
  { to: stacks, line: '声', name: '密集书架', color: '#ffc573', bit: 4 },
  { to: 2, line: '证', name: '筱园书库', color: '#9ef7c9' },
  { to: 3, line: '出', name: '东隧道', color: '#eebc8d' },
  { to: canal, line: '水', name: '谷河泄洪口', color: '#8dd5ea', hidden: true },
  { to: district, line: '城', name: '大学城北站', color: '#ffe49e', hidden: true },
]
export const seals = (s) => [1, 2, 4].filter((k) => s.stamps & k).length
export const stationOpen = (s, to) => {
  if (routes.some((r) => r.to === to && r.bit)) return true
  if (to === 2) return !!s.stamps
  return !!s.pass && (to === 3 || (to === canal && seals(s) >= 2) || (to === district && seals(s) === 3))
}
export const ward = (s) => s.level === dorm && (s.at - s.born) % 14
export const whistle = (s) => (s.at - s.born) % 9
export const nightfall = (s) => (s.at - s.born) % 34
export const busTime = (s) => (s.at - s.born) % 24
export const arrived = (s) => s.done === 3 && busTime(s) >= 14
export const ringOrder = (map, s) => map.rooms[s.done % 2]
export const signCode = (arr) => arr.map((i) => glyphs[i]).join('  ')
export const skin = (level) =>
  level <= 4
    ? level
    : { [hub]: 0, [lab]: 1, [dorm]: 0, [stacks]: 2, [gym]: 3, [canal]: 1, [district]: 4 }[level]
export const laneAt = (map, s, bank) => (map.lanes[bank] + (s.turns?.[bank] ?? 0)) % 3

export function wingPlan(level, rand) {
  const [w, h, x, z] = {
    [hub]: [13, 11, 6, 6],
    [lab]: [15, 11, 3, 8],
    [dorm]: [13, 11, 6, 8],
    [stacks]: [13, 13, 6, 10],
    [gym]: [13, 15, 6, 12],
    [canal]: [13, 19, 6, 16],
    [district]: [19, 17, 9, 13],
  }[level]
  const start = z * w + x,
    at = (x, z) => z * w + x,
    gates = []
  let carve, install
  const die = (n) => Math.floor(rand() * n)
  const permute = (n) => {
    const arr = Array.from({ length: n }, (_, i) => i)
    for (let j = n - 1; j > 0; j--) {
      const k = die(j + 1)
      ;[arr[k], arr[j]] = [arr[j], arr[k]]
    }
    return arr
  }
  carve = (m) => {
    const room = (x, z, x1, z1, value = 1) => {
      for (let i = x; i <= x1; i++) for (let j = z; j <= z1; j++) m.open[at(i, j)] = value
    }
    const wall = (x, z, closed, bank = 0) => gates.push({ i: at(x, z), closed, bank })
    if (level === hub) {
      room(2, 2, 10, 8)
      for (const x of [4, 8]) m.open[at(x, 6)] = 0
    } else if (level === lab) {
      room(1, 2, 6, 8)
      room(8, 2, 13, 8)
      room(7, 5, 7, 5)
      m.east = at(11, 8)
      for (const x of [3, 10]) {
        room(x, 4, x + 1, 4, 0)
        room(x + 1, 6, x + 2, 6, 0)
      }
      m.spectrum = permute(4).slice(0, 3)
      m.leads = permute(3)
      if (m.leads.every((n, i) => n === i)) m.leads.push(m.leads.shift())
      wall(7, 5, (s) => s.split && !s.done)
    } else if (level === dorm) {
      room(1, 2, 11, 3)
      room(1, 7, 11, 8)
      for (const x of [1, 6, 11]) room(x, 4, x, 6)
      const [a, b] = permute(3)
      m.rooms = [a, b]
      m.socks = permute(3)
      m.hunter = at(11, 3)
    } else if (level === stacks) {
      const ports = [2, 6, 10]
      m.lanes = [die(3), die(3)]
      m.through = m.lanes.map((q) => (q + 1 + die(2)) % 3)
      for (let j = 0; j < 2; j++) {
        const row = 10 - j * 4
        room(1, row, 11, row)
        ports.forEach((x, k) => {
          room(x, row - (m.through[j] === k ? 4 : 2), x, row)
          wall(x, row - 1, (s) => laneAt(m, s, j) !== k, j)
        })
      }
      room(1, 2, 11, 2)
    } else if (level === gym) {
      room(2, 2, 10, 12)
      m.rhythm = permute(3)
      m.hunter = at(6, 2)
    } else if (level === canal) {
      room(3, 15, 9, 16)
      room(3, 9, 3, 14)
      room(2, 8, 10, 9)
      room(9, 3, 9, 7)
      room(3, 2, 10, 3)
      m.flooded = new Set()
      for (let z = 10; z <= 14; z++) m.flooded.add(at(3, z))
      for (let z = 4; z <= 7; z++) m.flooded.add(at(9, z))
      wall(3, 14, (s) => !(s.done & 1))
      wall(9, 7, (s) => !(s.done & 2), 1)
    } else if (level === district) {
      room(1, 2, 17, 14)
      for (const x of [3, 7, 11, 15]) for (const z of [4, 9]) room(x, z, x + 1, z + 3, 0)
      m.shelter = new Set([
        at(9, 13),
        at(2, 8),
        at(16, 8),
        at(9, 3),
        at(6, 8),
        at(13, 8),
        at(2, 13),
        at(16, 13),
      ])
      m.hunter = at(15, 2)
    }
    if (gates.length) m.barriers = gates
  }
  install = (map, place) => {
    const add = (type, x, z, face = 0, extra = {}) => place(type, at(x, z), extra, face)
    map.tasks = []
    const task = (type, x, z, face, extra) =>
      map.tasks.push(add(type, x, z, face, { index: map.tasks.length, ...extra }))
    if (level === hub) {
      const doors = [
        [3, 2, 0],
        [6, 2, 0],
        [9, 2, 0],
        [10, 5, 1],
        [6, 8, 2],
        [2, 5, 3],
        [3, 8, 2],
      ]
      doors.forEach(([x, z, side], i) => task('station', x, z, side, routes[i]))
      add('charger', 9, 8, 2)
      map.exit = map.tasks[0]
    } else if (level === lab) {
      task('scope', 2, 2, 0)
      task('receiver', 12, 2, 0)
      add('charger', 1, 6, 3)
      add('charger', 13, 6, 1)
      map.exit = add('gate', 9, 8, 2)
    } else if (level === dorm) {
      for (const x of [2, 6, 10]) task('room', x, 2, 0)
      add('locker', 1, 5, 3)
      add('supply', 10, 8, 2)
      map.exit = add('gate', 3, 8, 2)
    } else if (level === stacks) {
      task('crank', 5, 10, 2)
      task('crank', 11, 6, 1)
      add('supply', 1, 6, 3)
      map.exit = add('gate', 6, 2)
    } else if (level === gym) {
      task('drum', 2, 8, 3)
      task('drum', 6, 2, 0)
      task('drum', 10, 8, 1)
      add('supply', 10, 12, 1)
      map.exit = add('gate', 2, 12, 2)
    } else if (level === canal) {
      task('sluice', 3, 15, 3)
      task('sluice', 10, 8, 1)
      map.exit = add('raft', 4, 2)
    } else if (level === district) {
      task('beacon', 1, 8, 3)
      task('beacon', 17, 8, 1)
      map.exit = add('bus', 9, 2)
    }
    map.gate = map.exit.i
  }
  return { w, h, start, carve, install }
}
