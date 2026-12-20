// Shared timetable and puzzle state. Campus placements live in stops.js.
export const hub = 5,
  lab = 6,
  dorm = 7,
  stacks = 8,
  gym = 9,
  canal = 10,
  district = 11
export const glyphs = ['●', '▲', '■', '◆']
export const routes = [
  { to: 1, line: '雨', name: '倒灌泵站', color: '#71d4e6', bit: 1 },
  { to: lab, line: '光', name: '分光实验室', color: '#ccb7ff', bit: 2 },
  { to: stacks, line: '声', name: '密集书架', color: '#ffc573', bit: 4 },
  { to: 2, line: '证', name: '筱园书库', color: '#9ef7c9' },
  { to: 3, line: '出', name: '东隧道', color: '#eebc8d' },
  { to: canal, line: '水', name: '谷河泄洪口', color: '#8dd5ea', hidden: true },
  { to: district, line: '城', name: '北门校巴站', color: '#ffe49e', hidden: true },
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
