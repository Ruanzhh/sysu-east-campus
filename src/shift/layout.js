import { stopPlan } from './stops.js'
import { hub, lab, dorm, stacks, gym, canal, district } from './wings.js'

// The same metre grid drives rendering, foot collision, visibility, interaction and sound.
export const tile = 1
export const reach = 2.45
// The motion protocol uses slot 5 for a floor in [0,10] unless standing
// on a real roof. Reserve zero for the campus and half-steps for new wings.
// Keep the original five integer IDs so old checkpoints can still resume.
export const floorHint = (level) => (level < hub ? level + 1 : level - hub + 0.5)
export const lastFloor = 3
export const landing = 4
export { hub, lab, dorm, stacks, gym, canal, district }
// First five indices match the old linear save. Repeated hub visits do not
// count as new rooms in the practice menu.
export const itinerary = [0, 1, landing, 2, lastFloor, hub, lab, dorm, stacks, gym, canal, district]
export const termini = [lastFloor, canal, district]
export const nextFloor = (level) =>
  [hub, landing, hub, undefined, hub, undefined, dorm, hub, gym, hub][level]
export const mirrorSteps = 3
export function reflection(round, step) {
  const rand = randomFor(round ^ 0x97563)
  // Six equally likely mixed paths. A mistake rewinds the SAME sequence.
  const path = 1 + Math.floor(rand() * 6)
  const digit = 1 + Math.floor(randomFor(round + step * 9239)() * 8)
  const right = (path >> step) & 1
  return { wall: 'D50' + digit, water: 'D50' + (right ? ((digit + 2) % 8) + 1 : digit), right }
}
export const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
export const doorNames = ['甲', '乙', '丙']
export const locations = [
  {
    title: '公教 · 滞课回廊',
    number: 'B1',
    threat: '听写员',
    task: '依次取下吊牌上两个时刻的点名条',
    rule: '听写员没有眼睛。蹲行能消声，拿错会重置。被跟到柜边要尽快换地方。',
  },
  {
    title: '谷河桥 · 倒灌泵站',
    number: 'B2',
    threat: '寻光藻',
    task: '关闭两座水阀，警铃时登上黄边检修台',
    rule: '寻光藻追逐手电。关灯，隔墙离开。电闸每隔一段时间放电，黄边台阶和躲藏柜能隔电。',
  },
  {
    title: '筱园 · 倒号书库',
    number: 'B3',
    threat: '借阅人',
    task: '抄下甲乙丙三份档案的尾号，按门上次序输入',
    rule: '借阅人看见你才追。正对它时它会停下，倒退着走，或者转过两道拐角再躲好。',
  },
  {
    title: '东隧道 · 末班车',
    number: '00',
    threat: '封路潮',
    task: '沿绿色箭头冲向车门，靠近车头上车',
    rule: '隧道会从身后被黑暗吞没。这里冲刺不限体力，别回头，在灯灭前抵达末班车。',
  },
  {
    title: '公教 · 双影连廊',
    number: 'B½',
    threat: '静默区',
    task: '连续核对三次门牌与倒影。相同就前行，不同就回头',
    rule: '这里没有追逐者，能慢慢恢复清醒。朝远处的门走是前行，入口处的门是回头。根据水中倒影选择一端，靠近后开门。',
  },
  {
    title: '图书馆 · 零点站',
    number: '◎',
    threat: '安全区',
    task: '完成任意一线，去筱园取通行证',
    rule: '到亮灯的站牌按 R，全队在同一块牌前集合。多跑一条线，试试扫描检修牌。',
  },
  {
    title: '公教 · 分光实验室',
    number: 'C1',
    threat: '脉冲',
    task: '扫描西侧光谱台，按序校准东侧接收器',
    rule: '西台扫描后供电，留在台前再按一次能传图。东台沿线从上往下读，按下排的顺序输入。单人可调扫描记录。',
  },
  {
    title: '至善园 · 错寝',
    number: 'C2',
    threat: '替床人',
    task: '连续两轮找出晾衣架或鞋子不同的寝室',
    rule: '手电能驱退跟随者，红灯巡过时要关灯。扫描核验身份，青菱是真人，红叉是假。',
  },
  {
    title: '图书馆 · 密集书架',
    number: 'D1',
    threat: '归架',
    task: '摇动手轮，找出两列能通往深处的巷道',
    rule: '扫描手轮旁的索引。每转一次，下一列书架让出通道。人还在架下就不能移动。',
  },
  {
    title: '体育馆 · 夜点操',
    number: 'D2',
    threat: '监场哨',
    task: '按记分牌的图形次序触碰三面墙钟',
    rule: '红灯时站定，绿灯才走。灯换前有预备哨。拿错要从第一拍开始。',
  },
  {
    title: '谷河 · 潜流',
    number: 'E1',
    threat: '缺氧',
    task: '逐段泄压，穿过两条水下涵洞抵达浮艇',
    rule: '蓝色管道自动下潜，留意氧气。到黄台换气，按 R 操作闸柄。',
  },
  {
    title: '北门 · 无人环线',
    number: 'E2',
    threat: '夜巡',
    task: '点亮两座站牌，等校巴停靠北站',
    rule: '夜间躲在亮灯的站棚或路灯下。校巴亮灯停靠时，每人自行上车。',
  },
]

export function randomFor(seed) {
  let v = seed >>> 0
  return () => {
    v = (v + 0x6d2b79f5) | 0
    let k = Math.imul(v ^ (v >>> 15), 1 | v)
    k ^= k + Math.imul(k ^ (k >>> 7), 61 | k)
    return ((k ^ (k >>> 14)) >>> 0) / 4294967296
  }
}
export const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z)
export const heading = (a, b) => Math.atan2(b.x - a.x, a.z - b.z)
// In the safe chapter the compact graph covers the transfer plaza. The player
// can continue into the ordinary campus. Negative indices encode metre marks
// outside the plaza without allocating a multi-million cell graph per room.
export function cell(m, x, z) {
  const u = Math.round(x),
    v = Math.round(z)
  if (u >= 0 && u < m.w && v >= 0 && v < m.h) return v * m.w + u
  if (m.level === hub && Math.abs(u) < 950 && v > -1250 && v < 700)
    return -((v + 1400) * 2048 + u + 1024)
  return NaN
}
export const point = (m, i) =>
  i < 0
    ? { x: (-i % 2048) - 1024, z: Math.floor(-i / 2048) - 1400 }
    : { x: i % m.w, z: Math.floor(i / m.w) }
export const at = (m, p) => cell(m, p.x, p.z)
export const walkable = (m, i) => !!m.open[i] || (m.level === hub && i < 0)
// The campus survey already includes a 39 cm body clearance. The small
// residual radius prevents clipping a corner while preserving narrow aisles.
export function space(map, x, z, r = 0.16) {
  return (
    walkable(map, cell(map, x - r, z - r)) &&
    walkable(map, cell(map, x + r, z - r)) &&
    walkable(map, cell(map, x + r, z + r)) &&
    walkable(map, cell(map, x - r, z + r))
  )
}
export function move(map, p, dx, dz, canStand) {
  const clear = (x, z) => space(map, x, z) && (!canStand || canStand(x, z))
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.18))
  // Slide towards the centre of a narrow doorway if a shoulder catches
  // the jamb. Only follow a clear, adjacent surveyed edge. Never warp
  // through furniture or correct an ordinary collision against a wall.
  const slide = (axis, other, amount) => {
    if (!amount) return
    const a = p[axis],
      b = p[other],
      end = a + amount / steps
    const test = (u, v) => (axis === 'x' ? clear(u, v) : clear(v, u))
    if (test(end, b)) {
      p[axis] = end
      return
    }
    const lane = Math.round(b)
    if (
      !canStand ||
      map.level === hub ||
      Math.abs(b - lane) > 0.34 ||
      !test(end, lane) ||
      !test(a, lane)
    )
      return
    const next = b + Math.sign(lane - b) * Math.min(Math.abs(lane - b), Math.abs(amount / steps))
    if (test(a, next)) p[other] = next
  }
  for (let i = 0; i < steps; i++) {
    slide('x', 'z', dx)
    slide('z', 'x', dz)
  }
}

// Visit every grid boundary crossed. A corner touch cannot see through two closed walls.
export function visible(map, a, b) {
  let i = at(map, a)
  const end = at(map, b)
  if (!walkable(map, i) || !walkable(map, end)) return false
  if (i === end || i < 0 || end < 0) return true
  const dx = b.x - a.x,
    dz = b.z - a.z,
    sx = Math.sign(dx),
    sz = Math.sign(dz)
  const tx = tile / Math.abs(dx),
    tz = tile / Math.abs(dz)
  const start = point(map, i)
  let nx = dx ? (start.x + (sx * tile) / 2 - a.x) / dx : Infinity,
    nz = dz ? (start.z + (sz * tile) / 2 - a.z) / dz : Infinity
  for (let n = 0; n < map.w + map.h; n++) {
    if (Math.abs(nx - nz) < 1e-8 && (!map.open[i + sx] || !map.open[i + sz * map.w])) return false
    if (nx < nz) {
      i += sx
      nx += tx
    } else {
      i += sz * map.w
      nz += tz
    }
    if (!map.open[i]) return false
    if (i === end) return true
  }
  return false
}

// Distances in cells, following real passages. Shared by the hunter, signs and survey.
export function flood(map, source) {
  const d = new Int16Array(map.open.length).fill(-1),
    queue = [source]
  d[source] = 0
  for (let n = 0; n < queue.length; n++) {
    const i = queue[n]
    for (const j of map.links[i]) {
      if (d[j] !== -1) continue
      d[j] = d[i] + 1
      queue.push(j)
    }
  }
  return d
}
export function nearer(map, i, d) {
  return map.links[i].find((j) => d[j] === d[i] - 1) ?? i
}
export function route(map, start, goal) {
  if (start < 0 || goal < 0) return [start, goal]
  const d = flood(map, goal),
    nodes = [start]
  while (d[nodes.at(-1)] > 0) nodes.push(nearer(map, nodes.at(-1), d))
  return nodes
}
const cache = new Map()
export function layout(round, level) {
  const key = round + '/' + level
  if (cache.has(key)) return cache.get(key)
  const rand = randomFor((round >>> 0) ^ Math.imul(level + 1, 0x91da0271))
  const m = stopPlan(level, rand, directions)
  const { w, h, open, start, gate } = m
  for (const n of m.nodes)
    if (n.local) {
      n.i = at(m, n)
      if (n.i >= 0) {
        const post = n.i + m.delta[n.face]
        open.fill(0, post - 1, post + 2)
      }
    }
  const neighbours = (i) =>
    m.delta.flatMap((d, q) => {
      if ((q === 1 && i % w === w - 1) || (q === 3 && i % w === 0)) return []
      return open[i + d] ? [i + d] : []
    })
  m.links = Array.from(open, (ok, i) => (ok ? neighbours(i) : []))
  const d = flood(m, start)
  m.cells = []
  // A survey sees both sides of a locked door and nearby unconnected rooms.
  // Keep only the component reached from this chapter's actual entrance.
  for (let i = 0; i < w * h; i++) {
    if (d[i] >= 0) m.cells.push(i)
    else {
      open[i] = 0
      m.links[i] = []
    }
  }
  m.toExit = flood(m, gate)
  if (m.hunter !== undefined) m.patrol = m.cells.filter((i) => d[i] > 12 && m.links[i].length > 1)
  if (level === lastFloor) m.path = route(m, start, gate)
  if (level === 1) {
    // One strip of yellow rubber matting per bridge bay. All devices are insulated.
    for (const i of m.cells) if (Math.floor(i / w) % 10 < 3) m.dry.add(i)
  }
  cachePlan(key, m)
  return m
}
function cachePlan(key, map) {
  if (cache.size >= 24) cache.delete(cache.keys().next().value)
  cache.set(key, map)
}

// Cache only immutable floor variants. One room's moving shelves cannot
// change another room or the walkability of a later visit.
export function field(map, s) {
  const base = map.base || map
  if (!base.barriers) return base
  const mask = base.barriers.reduce((bits, b, i) => bits | (+b.closed(s) << i), 0)
  if (!mask) return base
  const versions = (base.versions ??= new Map())
  if (!versions.has(mask)) {
    const open = base.open.slice()
    base.barriers.forEach((b, i) => {
      if (mask & (1 << i)) open[b.i] = 0
    })
    const links = base.links.map((row, i) => (open[i] ? row.filter((j) => open[j]) : []))
    versions.set(mask, { ...base, base, links, open })
  }
  return versions.get(mask)
}

export function spawn(map, seat, s) {
  const p = point(map, map.level === lab && s?.east & (1 << seat) ? map.east : map.start)
  return {
    ...p,
    x: p.x + ((seat % 3) - 1) * 0.3,
    z: p.z + (Math.floor(seat / 3) - 0.5) * 0.54,
    yaw: 0,
    speed: 0,
  }
}
export function near(map, p, filter = () => true) {
  return map.nodes
    .filter((n) => filter(n) && distance(n, p) < reach && visible(map, p, n))
    .sort((a, b) => distance(p, a) - distance(p, b))[0]
}
