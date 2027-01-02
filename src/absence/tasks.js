import { U, W } from '../campusGround.js'

export const titles = { radio: '无人应答', count: '闭馆清点', circuit: '灯火相连', code: '隔楼密语' }
export const categories = ['书架', '长桌', '盆栽']
export const beatMs = 850
export const groupSize = 5
const groupPause = 1200
const stride = groupSize * beatMs + groupPause

export function broadcastDuration(c) {
  return c.seats.length * stride - groupPause
}

// The same timetable drives the display, lamps, audio and server input gate.
export function broadcastFrame(c, now) {
  if (c.start == null || now < c.start) return { count: 0 }
  const elapsed = now - c.start
  if (elapsed >= broadcastDuration(c)) return { count: 0, done: true }
  const group = Math.floor(elapsed / stride)
  const offset = elapsed % stride
  if (offset >= groupSize * beatMs) return { count: (group + 1) * groupSize, gap: true }
  const index = group * groupSize + Math.floor(offset / beatMs)
  return { count: index + 1, flash: offset % beatMs < beatMs * 0.73 }
}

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
  return Array.from({ length: groupSize * c.seats.length }, () => 1 + draw(5)).join('')
}
export function password(c, now) {
  const period = c.seats.length === 1 ? 0 : Math.floor((now - c.at) / 30000)
  return String((randomStream(c.seed)(1000000) + 731293 * period) % 1000000).padStart(6, '0')
}
export function taskAnswer(c, now) {
  switch (c.kind) {
    case 'radio':
      return broadcast(c).match(/.{5}/g).join(' · ')
    case 'count': {
      const counts = inventory(c.seed)
      return categories.map((label, i) => label + ' ' + counts[i]).join(' · ')
    }
    case 'circuit':
      return '同时按住 ' + c.rooms.join('、')
    case 'code': {
      // Opening the first terminal resets the rotation epoch.
      const code = password(c, c.revealed ? now : c.at)
      const time = c.seats.length === 1 ? '固定' : !c.revealed ? '开启显示端后开始计时'
        : Math.ceil((30000 - (now - c.at) % 30000) / 1000) + ' 秒后更新'
      return code + ' · ' + time + '\n输入端 · ' + c.destination.name
    }
  }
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
// Start in the residential district, then follow the teaching area west.
const radios = [
  // North gallery on the top three floors of the guest house.
  ...[14.02, 17.37, 20.72].map((level, i) => ({
    name: '格致园 3 号 ' + (5 + i) + 'F',
    x: U(432) + 19 * Math.cos(.748) - 15.66 * Math.sin(.748),
    z: W(1223) - 19 * Math.sin(.748) - 15.66 * Math.cos(.748), level,
  })),
  { name: '东校园门诊部 3F', x: -223.42, z: 560.36, level: 8.14 },
]
// Surveyed central corridors. The north building of 樱园 3 号 faces 樱园 2 号.
const terminalPairs = [
  [
    ['筱园 4 号东楼', -430.06, 250.57, 0.14],
    ['筱园 4 号西楼', -486.62, 299.15, 0.14],
  ],
  [
    ['樱园 2 号', -529.7, 26.67, 5.299],
    ['樱园 3 号北楼', -505.45, 80, 1.223],
  ],
]
export function codeTerminals(seed) {
  // Use a separate stream so the first task doesn't predict the chosen pair.
  const layout = randomStream(Math.imul(seed ^ 0x78c41b, 0x9e3779b1))(32)
  // Eight pairs in base three, excluding the all-ground-floor layout.
  const levels = (layout >> 2) + 1
  const pair = terminalPairs[layout & 1]
  const first = (layout >> 1) & 1
  return [first, 1 - first].map((i, index) => {
    const [building, x, z, base] = pair[i]
    const floor = index === 0 ? levels % 3 : Math.floor(levels / 3)
    const name = building + ' ' + (floor + 1) + 'F'
    return { room: name, name, x, z, level: base + floor * 3.36 }
  })
}
export function firstTask(seed) {
  return randomStream(seed)(2) ? 'radio' : 'count'
}
export function taskKind(seed, stage, size, first = size > 1 ? firstTask(seed) : 'radio') {
  if (stage === 1) return first
  if (stage === 3) return 'code'
  if (size > 1) return 'circuit'
  return first === 'radio' ? 'count' : 'radio'
}
export function taskPoint(kind, seed, stage = 1) {
  if (kind === 'circuit') return switches.find(p => p.room === 'A101')
  if (kind === 'code') return codeTerminals(seed)[0]
  if (kind === 'count') return { name: '图书馆 4F', x: -16.9, z: 37.2, level: 19.28 }
  // If only one player remains after a multiplayer count, don't send them back south.
  if (stage > 1) return { name: '公教楼 E 栋 5F', x: 99.17, z: -58.64, level: floors[4] }
  // Mix the seed independently of the radio/count draw.
  return radios[randomStream(Math.imul(seed ^ 0x62fa, 0x9e3779b1))(radios.length)]
}
export function createTask(kind, seats, seed, now) {
  const c = { kind, seats, seed, at: now, ready: {}, attempt: 0 }
  const draw = randomStream(seed)
  if (kind === 'code') c.destination = codeTerminals(seed)[1]
  if (kind === 'circuit') {
    const start = taskPoint('circuit', seed)
    const pool = switches.filter(p => p.level !== start.level)
    const levels = []
    c.rooms = [start.room]
    while (c.rooms.length < seats.length) {
      if (!levels.length) levels.push(...new Set(pool.map(p => p.level)))
      const [level] = levels.splice(draw(levels.length), 1)
      const candidates = pool.filter(p => p.level === level)
      const point = candidates[draw(candidates.length)]
      c.rooms.push(point.room)
      pool.splice(pool.indexOf(point), 1)
    }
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
