import { U, W } from '../campusGround.js'

export const titles = { radio: '无人应答', count: '闭馆清点', circuit: '灯火相连', code: '隔楼密语' }
export const categories = ['书架', '长桌', '盆栽']
export const beatMs = 850
export function randomStream(seed) {
  let x = seed >>> 0 || 1
  return (n) => {
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    return (x >>> 0) % n
  }
}
export function inventory(seed) {
  const draw = randomStream(seed)
  return categories.map(() => 1 + draw(10))
}
export function broadcast(c) {
  const draw = randomStream(c.seed + c.attempt)
  return Array.from({ length: 5 * c.seats.length }, () => 1 + draw(5)).join('')
}
export function password(c, now) {
  const period = c.seats.length === 1 ? 0 : Math.floor((now - c.at) / 30000)
  return String((randomStream(c.seed)(1000000) + 731293 * period) % 1000000).padStart(6, '0')
}
function device(room, x, z, level) {
  return { room, name: '公教楼 ' + room[0] + ' 栋 · ' + room, x, z, level }
}
// A-wing classroom doors are 1.85 m west of the right partition (teachingRooms).
const left = U(817) + 2.87,
  width = (U(875) - 6.65 - 2.77 - left) / 5
const floors = [5.36, 9.265, 13.065, 16.865, 20.665]
export const switches = floors.flatMap((level, i) =>
  Array.from({ length: 5 }, (_, j) =>
    device('A' + (i + 1) + '0' + (j + 1), left + (5 - j) * width - 1.85, W(371) - 5.35, level),
  ),
)
for (const i of [1, 2]) switches.push(device('A' + (i + 1) + '06', 83.6, -226.6, floors[i]))
const source = device('B104', (left + (left + U(875) - 9.42) / 2 - 2.76) / 2, W(407) - 5.5, 5.36)
export function firstTask(seed) {
  return randomStream(seed)(2) ? 'radio' : 'count'
}
export function taskKind(seed, stage, size) {
  const first = firstTask(seed)
  return stage === 1
    ? first
    : stage === 3
      ? 'code'
      : size > 1
        ? 'circuit'
        : first === 'radio'
          ? 'count'
          : 'radio'
}
export function taskPoint(kind, seed) {
  if (kind === 'circuit') return switches[0]
  if (kind === 'code') return source
  if (kind === 'count') return { name: '图书馆 4F', x: -16.9, z: 37.2, level: 19.28 }
  return seed % 2
    ? { name: '传设学院 1F', x: -327.39, z: 173.51, level: 0.14 }
    : { name: '心理学系 2F', x: -250.64, z: 127.64, level: 4.32 }
}
export function createTask(kind, seats, seed, now) {
  const c = { kind, seats, seed, at: now, ready: {}, attempt: 0 }
  const draw = randomStream(seed)
  if (kind === 'code') c.destination = switches[draw(10)]
  if (kind === 'circuit') {
    const pool = switches.slice(5, 20)
    c.rooms = ['A101']
    while (c.rooms.length < seats.length) c.rooms.push(pool.splice(draw(pool.length), 1)[0].room)
    c.lights = {}
  }
  return c
}
export function devices(s) {
  const c = s.team
  if (!c) return []
  if (c.kind === 'circuit') return switches
  if (c.kind === 'code' && c.revealed) return [s.spots[0], c.destination]
  return s.spots
}
export function deviceAt(s, pose) {
  if (!s.team || pose[4]) return
  return devices(s).find(
    (p) =>
      Math.abs((pose[5] || 0) - p.level) < 0.95 &&
      Math.hypot(pose[0] - p.x, pose[1] - p.z) <= (p.room ? 2.35 : 3.5),
  )
}
export function lit(c, room, now) {
  return c.lights[room]?.until > now
}
