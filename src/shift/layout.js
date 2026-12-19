import { wingPlan, hub, lab, dorm, stacks, gym, canal, district } from './wings.js'

// The same metre grid drives rendering, foot collision, visibility, interaction and sound.
export const tile = 3.6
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
    title: '谷河 · 倒灌泵房',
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
    title: '谷河 · 双影连廊',
    number: 'B½',
    threat: '静默区',
    task: '连续核对三次门牌与倒影。相同就前行，不同就回头',
    rule: '这里没有追逐者，能慢慢恢复清醒。朝远处的门走是前行，入口处的门是回头。根据水中倒影选择一端，靠近后开门。',
  },
  {
    title: '候车厅 · 零点站',
    number: '◎',
    threat: '安全区',
    task: '完成任意一线，去筱园取通行证',
    rule: '亮灯可通行。按 R 选站，全队到同一道门。多跑一条线，试试扫描检修墙。',
  },
  {
    title: '物理楼 · 分光实验室',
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
    title: '大学城 · 无人环线',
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
export const cell = (map, x, z) => Math.round(z / tile) * map.w + Math.round(x / tile)
export const point = (map, i) => ({ x: (i % map.w) * tile, z: Math.floor(i / map.w) * tile })
export const at = (map, p) => cell(map, p.x, p.z)
export const walkable = (map, i) => !!map.open[i]
// The deepest wall-mounted prop is the locker handle at 52 cm.
export function space(map, x, z, r = 0.57) {
  return (
    walkable(map, cell(map, x - r, z - r)) &&
    walkable(map, cell(map, x + r, z - r)) &&
    walkable(map, cell(map, x + r, z + r)) &&
    walkable(map, cell(map, x - r, z + r)) &&
    x > 0 &&
    x < map.w * tile &&
    z > 0 &&
    z < map.h * tile
  )
}
export function move(map, p, dx, dz) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.18))
  for (let i = 0; i < steps; i++) {
    if (space(map, p.x + dx / steps, p.z)) p.x += dx / steps
    if (space(map, p.x, p.z + dz / steps)) p.z += dz / steps
  }
}

// Visit every grid boundary crossed. A corner touch cannot see through two closed walls.
export function visible(map, a, b) {
  let i = at(map, a)
  const end = at(map, b)
  if (!walkable(map, i) || !walkable(map, end)) return false
  if (i === end) return true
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
  const d = flood(map, goal),
    nodes = [start]
  while (d[nodes.at(-1)] > 0) nodes.push(nearer(map, nodes.at(-1), d))
  return nodes
}
function passages(map, rand) {
  const { open, start, delta, w, h, level } = map
  const pending = [start]
  open[start] = 1
  while (pending.length) {
    const k = rand() < 0.68 ? pending.length - 1 : Math.floor(rand() * pending.length)
    const i = pending[k]
    const options = delta.filter((step) => {
      const j = i + 2 * step
      return (
        j >= w &&
        j < w * (h - 1) &&
        j % w > 0 &&
        j % w < w - 1 &&
        Math.abs((j % w) - (i % w)) <= 2 &&
        !open[j]
      )
    })
    if (!options.length) {
      pending.splice(k, 1)
      continue
    }
    const step = options[Math.floor(rand() * options.length)]
    open[i + step] = open[i + step * 2] = 1
    pending.push(i + 2 * step)
  }
  // Collapsed partitions, larger halls and paired stacks keep the floors distinct.
  for (let z = 1; z < h - 1; z++)
    for (let x = 1; x < w - 1; x++) {
      const i = z * w + x
      if (
        !open[i] &&
        ((open[i - 1] && open[i + 1]) || (open[i - w] && open[i + w])) &&
        rand() < [0.24, 0.38, 0.14][level]
      )
        open[i] = 1
      if (level === 2 && (x % 6 === 3 || z % 6 === 1)) open[i] = 1
    }
  const rooms = level === 1 ? 5 : level === 0 ? 4 : 2
  for (let r = 0; r < rooms; r++) {
    const x = 1 + 2 * Math.floor(rand() * ((w - 3) / 2 - 1)),
      z = 1 + 2 * Math.floor(rand() * ((h - 3) / 2 - 1))
    for (let a = x; a < x + 3; a++) for (let b = z; b < z + 3; b++) open[a + b * w] = 1
  }
  open[start - w] = open[start - w * 2] = 1
}

function tunnel(map, rand) {
  const { w, h, open } = map
  let x = map.start % w
  for (let z = h - 2; z >= 1; z--) {
    open[z * w + x] = 1
    if (z > 3 && z < h - 5 && z % 5 === 0) {
      const next = x + (x <= 3 ? 3 : x >= w - 4 ? -3 : rand() < 0.5 ? -3 : 3)
      for (let a = Math.min(x, next); a <= Math.max(x, next); a++) open[z * w + a] = 1
      for (let b = 1; b < 3; b++) open[(z - b) * w + x] = 1
      x = next
    }
    if (z % 5 === 2 && z > 3) open[z * w + x + (x > w / 2 ? -1 : 1)] = 1
  }
  map.gate = w + x
}

const cache = new Map()
export function layout(round, level) {
  const key = round + '/' + level
  if (cache.has(key)) return cache.get(key)
  const rand = randomFor((round >>> 0) ^ Math.imul(level + 1, 0x91da0271))
  const wing = level >= hub ? wingPlan(level, rand) : undefined
  const w = wing?.w ?? [19, 17, 21, 13, 5][level],
    h = wing?.h ?? [17, 19, 17, 47, 8][level]
  const open = new Uint8Array(w * h)
  const start = wing?.start ?? (level === landing ? 4 * w + 2 : (h - 2) * w + (Math.floor(w / 2) | 1))
  const map = { w, h, open, start, level, delta: [-w, 1, w, -1], nodes: [], dry: new Set(), signs: [] }
  if (wing) wing.carve(map)
  else if (level === landing) {
    for (let z = 1; z < h - 1; z++) open[z * w + 2] = 1
    map.gate = w + 2
  } else if (level === lastFloor) tunnel(map, rand)
  else passages(map, rand)
  map.links = Array.from(open, (v, i) => (v ? map.delta.map((s) => i + s).filter((j) => open[j]) : []))
  map.cells = map.links.flatMap((_, i) => (open[i] ? [i] : []))
  const d = flood(map, start)
  const walls = (i) => map.delta.flatMap((step, n) => (open[i + step] ? [] : [n]))
  const slots = map.cells.filter((i) => walls(i).length > 0)
  const used = new Set([start]),
    separation = d.slice()
  function choose(minimum = 5) {
    let score = -Infinity,
      best
    for (const i of slots) {
      if (used.has(i) || d[i] < minimum) continue
      const value = separation[i] * (0.77 + rand() * 0.4) + (map.links[i].length === 1 ? 1 : 0)
      if (value > score) {
        score = value
        best = i
      }
    }
    return best
  }
  function place(type, i, extra = {}, wall) {
    const side = walls(i)
    const face =
      wall ??
      (side.length === 3
        ? map.delta.indexOf(i - map.links[i][0])
        : side[Math.floor(rand() * side.length)])
    const [dx, dz] = directions[face]
    const center = point(map, i)
    const node = {
      id: map.nodes.length,
      type,
      i,
      face,
      x: center.x + dx * 1.38,
      z: center.z + dz * 1.38,
      ...extra,
    }
    map.nodes.push(node)
    const dist = flood(map, i)
    for (const j of map.cells) separation[j] = Math.min(separation[j], dist[j])
    used.add(i)
    map.dry.add(i)
    return node
  }
  if (wing) {
    wing.install(map, place)
    map.toExit = flood(map, map.gate)
    map.patrol = map.cells.filter((i) => d[i] > 3 && map.links[i].length > 1)
    cachePlan(key, map)
    return map
  }
  map.gate ??= choose()
  map.exit = level === landing ? place('choice', map.gate, { index: 0 }, 0) : place('gate', map.gate)
  map.toExit = flood(map, map.gate)
  map.dry.add(start)
  if (level === landing) {
    place('choice', 6 * w + 2, { index: 1 }, 2)
  } else if (level === lastFloor) {
    map.path = route(map, start, map.gate)
    for (let k = 0; k < map.path.length - 1; k++) {
      const i = map.path[k],
        j = map.path[k + 1]
      if (k % 3 === 0 || j - i !== -w || map.links[i].length > 2)
        map.signs.push({ i, dir: map.delta.indexOf(j - i) })
    }
  } else {
    const mix = (list) => {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1))
        ;[list[i], list[j]] = [list[j], list[i]]
      }
      return list
    }
    const clocks = mix([17, 22, 12, 27])
    map.bells = [17, clocks.find((n) => n !== 17)]
    map.times = map.bells.map((n) => '02:' + n).join(' → ')
    const order = mix([0, 1, 2]),
      digits = mix([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    map.order = order
    map.code = order.map((i) => digits[i]).join('')
    map.tasks = []
    for (let n = 0; n < [4, 2, 3][level]; n++) {
      const i = choose()
      const item =
        level === 0
          ? place('clock', i, { minute: clocks[n], index: n })
          : level === 1
            ? place('valve', i, { index: n })
            : place('file', i, { digit: digits[n], index: n })
      map.tasks.push(item)
    }
    // A torn wall joins two distant landings. Keep it out of the walking graph:
    // it is optional and neither the hunter nor a line of sight can cross it.
    let gap,
      length = -1
    for (const i of slots) {
      if (used.has(i)) continue
      const dist = flood(map, i)
      for (const face of [1, 2]) {
        const step = map.delta[face],
          j = i + 2 * step
        if (open[i + step] || !open[j] || used.has(j) || dist[j] <= length) continue
        gap = { i, j, face }
        length = dist[j]
      }
    }
    if (gap) {
      const { i, j, face } = gap
      place('seam', i, { other: j }, face)
      place('seam', j, { other: i }, (face + 2) % 4)
    }
    // A known landmark a short walk from the arrival, also a guaranteed tutorial pickup.
    place('supply', start)
    for (let n = 0; n < 9; n++) place(n % 2 ? 'supply' : 'locker', choose(2))
    map.patrol = map.cells.filter((i) => d[i] > 5 && map.links[i].length > 1)
    map.hunter = map.patrol.filter((i) => d[i] > 9)[0] ?? map.gate
    if (level === 1) {
      // Keep every wet cell within a short run of an insulated platform.
      for (const i of map.cells) {
        if (separation[i] <= 2) continue
        map.dry.add(i)
        const dist = flood(map, i)
        for (const j of map.cells) separation[j] = Math.min(separation[j], dist[j])
      }
    }
  }
  cachePlan(key, map)
  return map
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
    x: p.x + ((seat % 3) - 1) * 0.76,
    z: p.z + (Math.floor(seat / 3) - 0.5) * 0.68,
    yaw: 0,
    speed: 0,
  }
}
export function near(map, p, filter = () => true) {
  return map.nodes
    .filter((n) => filter(n) && distance(n, p) < reach && visible(map, p, n))
    .sort((a, b) => distance(p, a) - distance(p, b))[0]
}
