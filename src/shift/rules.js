import {
  at,
  tile,
  landing,
  nextFloor,
  reflection,
  visible,
  distance,
  heading,
  lastFloor,
  doorNames,
  spawn,
  layout,
  near,
  point,
  randomFor,
  flood,
  nearer,
  space,
  reach,
} from './layout.js'

export const maxTime = 1200
// Difficulty never changes a puzzle answer or the geometry of an escape.
export const difficulties = [
  {
    name: '初探',
    hint: '追逐放缓，受伤减轻，读档可补时',
    lead: 20,
    speed: 0.81,
    hurt: 0.59,
    decay: 0.55,
    tide: 3.12,
  },
  { name: '标准', hint: '分配手电和补给，每层入口存档', lead: 12, speed: 1, hurt: 1, decay: 1, tide: 4 },
  {
    name: '失联',
    hint: '追逐和消耗加快，单人中途不存档',
    lead: 8,
    speed: 1.1,
    hurt: 1.35,
    decay: 1.65,
    tide: 5,
  },
]
export const difficultyIndex = (n) => (n === 0 || n === 2 ? n : 1)
export const challenge = (s) => difficulties[difficultyIndex(s.difficulty)]
export const walking = 3.15,
  running = 6.6,
  quiet = 1.55
export const progress = (s) => s.at - s.born
export const isDry = (map, p) => map.dry.has(at(map, p))
export const bit = (n) => 1 << n.index
export const checked = (s, n) => !!(s.done & bit(n))
export const count = (s) => [1, 2, 4, 8].filter((k) => s.done & k).length
export function unlocked(s, map) {
  if (s.level === landing) return false
  if (s.level === 0) return map.tasks.every((n) => n.minute !== 17 || checked(s, n))
  if (s.level === 1) return s.done === 3
  return s.level === 3 || s.decoded
}
export function voltage(s) {
  if (s.level !== 1 || s.done === 3) return Infinity
  const t = progress(s) % 19
  return t < 17 ? 17 - t : t < 17.95 ? 0 : 36 - t
}
export const tide = (s) => Math.max(0, progress(s) - 11) * challenge(s).tide
export const margin = (s, map, p) => (map.path.length - 1 - map.toExit[at(map, p)]) * tile - tide(s)
export function pumpStart(round, index) {
  const rand = randomFor(round + 0x94bd * (1 + index))
  return Array.from({ length: 3 }, () => 1 + Math.floor(rand() * 3))
}
// Each wheel also turns its right-hand neighbour in the opposite direction.
export function pump(round, index, steps) {
  if (typeof steps !== 'string' || !/^[012]{0,36}$/.test(steps)) return null
  const wheels = pumpStart(round, index)
  for (const turn of steps) {
    const i = Number(turn)
    wheels[i] = (wheels[i] + 1) % 4
    if (i < 2) wheels[i + 1] = (wheels[i + 1] + 3) % 4
  }
  return wheels
}
export function person(seat, pose, map, hp = 100, kits = 1) {
  const [x, z, yaw, speed, ride, level] = pose
  const present = !ride && level === map.level + 1 && space(map, x, z, 0.56)
  return { seat, hp, kits, present, ...(present ? { x, z, yaw, speed } : spawn(map, seat)) }
}
export function walkingSpeed(who, sprint, crouched, level) {
  if (level === lastFloor) return sprint ? running : walking
  if (crouched) return quiet
  return sprint && !who.wind && who.air > 0 ? running : walking
}
export function belongings(previous = {}) {
  return {
    ack: previous.ack || 0,
    lamp: false,
    power: Math.min(100, (previous.power ?? 80) + 20),
    focus: Math.min(100, (previous.focus ?? 80) + 20),
    air: 100,
    bottles: previous.bottles ?? 1,
    cells: previous.cells ?? 1,
    bells: Math.max(1, previous.bells ?? 1),
    taken: 0,
    safe: 0,
    hurt: 0,
    hidden: 0,
    waiting: false,
    guide: 0,
    ring: 0,
    wind: false,
  }
}
export function newShift(round, level = 0, seconds = 0, previous, difficulty = previous?.difficulty) {
  const m = layout(round, level)
  const s = {
    night: 1,
    shift: 1,
    level,
    difficulty: difficultyIndex(difficulty),
    rev: previous?.rev || 0,
    done: 0,
    escaped: 0,
    lap: 0,
    archive: previous?.archive ?? 0,
    born: seconds,
    at: seconds,
    people: {},
    marks: [],
    decoded: false,
    hunter:
      level === lastFloor || level === landing
        ? null
        : {
            ...point(m, m.hunter),
            yaw: Math.PI,
            mode: 'roam',
            goal: m.hunter,
            next: 0,
            attack: 0,
            victim: -1,
            rest: 0,
            walk: 0,
          },
  }
  if (previous) for (const [id, bag] of Object.entries(previous.people)) s.people[id] = belongings(bag)
  return s
}
export function nearbyFriend(map, actors, a) {
  return actors.find(
    (b) => b.seat !== a.seat && b.hp === 0 && b.present && distance(a, b) < reach && visible(map, a, b),
  )
}
export const usable = (s, p, n) =>
  n.type === 'supply'
    ? !(p.taken & (1 << n.id))
    : n.type === 'locker' ||
      n.type === 'choice' ||
      n.type === 'gate' ||
      n.type === 'seam' ||
      !checked(s, n)
export const interactable = (s, map, p, a) => near(map, a, (n) => usable(s, p, n))
export function objective(s, m, a) {
  if (s.level === landing) return m.exit
  if (s.level === lastFloor || unlocked(s, m) || (s.level === 2 && s.done === 7)) return m.exit
  const d = flood(m, at(m, a))
  return m.tasks.filter((n) => !checked(s, n)).sort((u, v) => d[u.i] - d[v.i])[0] ?? m.exit
}

function noise(s, m, position, duration, error = false) {
  s.noise = { ...point(m, at(m, position)), end: s.at + duration, error }
}
function handle(s, m, round, actors, a, p, type, arg) {
  if (p.waiting || p.hidden) {
    if (type !== 'use') return p.waiting ? '请先离开电梯' : '请先出柜'
    if (p.waiting) {
      p.waiting = false
      return ''
    }
    p.hidden = 0
    return ''
  }
  if (type === 'use' || type === 'rescue') {
    const friend = nearbyFriend(m, actors, a)
    if (friend && a.kits) {
      a.kits--
      friend.hp = 50
      s.people[friend.seat].safe = s.at + 5
      s.people[friend.seat].focus = Math.max(50, s.people[friend.seat].focus)
      return '急救包 −1'
    }
    if (type === 'rescue') return a.kits ? '靠近倒地队友再救援' : '急救包已用完'
  }
  if (s.level === landing && type !== 'use') return ''
  if (s.level === lastFloor && type !== 'use') return ''
  if (type === 'lamp') {
    if (!p.power) return '电量耗尽'
    p.lamp = !p.lamp
    return ''
  }
  if (type === 'drink') {
    if (!p.bottles) return '凉茶用完了'
    if (p.focus >= 99 && a.hp === 100) return '无需补充'
    p.bottles--
    p.focus = Math.min(100, p.focus + 55)
    a.hp = Math.min(100, a.hp + 18)
    return ''
  }
  if (type === 'battery') {
    if (!p.cells) return '备用电池已用完'
    if (p.power > 85) return '电量充足'
    p.cells--
    p.power = 100
    return ''
  }
  if (type === 'mark') {
    const i = at(m, a)
    const existing = s.marks.findIndex((q) => q.i === i && q.seat === a.seat)
    if (existing >= 0) {
      s.marks.splice(existing, 1)
      s.markVersion = s.rev + 1
      return ''
    }
    s.markVersion = s.rev + 1
    s.marks.push({ i, seat: a.seat, yaw: a.yaw })
    if (s.marks.length > 24) s.marks.shift()
    return ''
  }
  if (type === 'guide') {
    if (p.guide > s.at) return '等回声散去再听'
    p.guide = s.at + 12
    noise(s, m, a, 4)
    return ''
  }
  if (type === 'ring') {
    if (!p.bells) return '铃铛已用完'
    if (p.ring > s.at) return '上一枚还在响'
    let target = a
    for (let k = 0.3; k < 14; k += 0.25) {
      const x = a.x + Math.sin(a.yaw) * k,
        z = a.z - Math.cos(a.yaw) * k
      if (!space(m, x, z, 0.09)) break
      target = { x, z }
    }
    if (distance(a, target) < 2.5) return '空间不足'
    p.bells--
    p.ring = s.at + 8
    s.lure = { x: target.x, z: target.z, end: s.at + 6 }
    return ''
  }
  if (type !== 'use') return ''
  const node = interactable(s, m, p, a)
  if (!node) return '距离太远'
  if (arg?.id !== node.id) return '目标已变化'
  if (node.type === 'choice') {
    if (arg.lap !== s.lap) return '连廊已经变化'
    const correct = reflection(round, s.lap).right === node.index
    s.lap++
    if (correct) s.done++
    s.mistake = !correct
    return ''
  }
  if (node.type === 'seam') {
    if (p.warp && p.warp.at + 1.2 > s.at) return '等墙面平静下来'
    p.warp = { at: s.at, i: node.other }
    s.archive |= 1 << s.level
    p.focus = Math.max(0, p.focus - 8)
    return ['校卡　何迟', '校卡背面', '座位号'][s.level]
  }
  if (node.type === 'locker') {
    if (actors.some((b) => b.hp > 0 && s.people[b.seat].hidden === node.id + 1)) return '柜里已有一个人'
    p.hidden = node.id + 1
    p.lamp = false
    return ''
  }
  if (node.type === 'supply') {
    p.taken |= 1 << node.id
    p.cells = Math.min(4, p.cells + 1)
    p.bells = Math.min(4, p.bells + 1)
    p.bottles = Math.min(4, p.bottles + 1)
    return ''
  }
  if (node.type === 'gate') {
    if (s.level === 2 && !s.decoded) {
      if (s.done !== 7) return '还缺档案记录'
      if (arg.answer !== m.code) {
        noise(s, m, a, 6, true)
        p.focus = Math.max(0, p.focus - 12)
        return '读卡失败'
      }
      s.decoded = true
    }
    if (!unlocked(s, m)) return '未通电'
    if (s.level === lastFloor) {
      a.escaped = true
      s.escaped++
      return '赶上了末班车'
    }
    p.waiting = true
    p.lamp = false
    return ''
  }
  if (node.type === 'valve' && !pump(round, node.index, arg.answer)?.every((v) => v === 0))
    return '阀盘尚未全部向上'
  s.done |= bit(node)
  const wrong = node.type === 'clock' && node.minute !== 17
  noise(s, m, a, 4.5, wrong)
  if (wrong) {
    p.focus = Math.max(0, p.focus - 10)
    return ''
  }
  p.focus = Math.min(100, p.focus + 15)
  if (node.type === 'file') return doorNames[node.index] + '　' + node.digit
  return ''
}

function harm(s, a, p, amount, reason) {
  if (p.safe > s.at || !a.hp) return
  a.hp = Math.max(0, a.hp - Math.round(amount * challenge(s).hurt))
  p.reason = reason
  p.hurt = s.at
  p.safe = s.at + 3.6
  p.focus = Math.max(0, p.focus - 8)
}
const rounding = (x) => Math.round(x * 1000) / 1000
export function lookedAt(a, m) {
  return Math.cos(a.yaw - heading(a, m)) > 0.84
}

function pursue(s, map, actors, dt) {
  const h = s.hunter,
    t = s.at
  if (!h || progress(s) < challenge(s).lead || h.rest > t) return
  const i = at(map, h)
  let victim,
    watched = false,
    best = Infinity
  const candidates = actors.filter(
    (a) => a.hp && a.present && !s.people[a.seat].hidden && !s.people[a.seat].waiting,
  )
  let soundPath
  for (const a of candidates) {
    const p = s.people[a.seat],
      d = distance(a, h)
    const sight = d < 24 && visible(map, h, a)
    if (s.level === 2 && sight && lookedAt(a, h)) watched = true
    let detected = sight && d < (s.level === 1 && !p.lamp ? 1.38 : 1.8)
    const steps = s.level !== 0 ? 0 : Math.abs(a.speed) > 4 ? 26 : Math.abs(a.speed) > 2 ? 4.1 : 0
    const radius = p.speech > t ? Math.max(steps, 18) : steps
    if (d < radius && (sight || (soundPath ??= flood(map, i))[at(map, a)] * tile <= radius))
      detected = true
    if (sight && (s.level === 2 || (s.level === 1 && p.lamp))) detected = true
    if (detected && d < best) {
      best = d
      victim = a
    }
  }
  // A returned gaze arrests the third hunter even while a teammate works the lock.
  if (watched) {
    h.mode = 'still'
    h.attack = 0
    h.victim = -1
    return
  }
  const lure = s.lure?.end > t && distance(s.lure, h) < 28
  const recent = s.noise?.end > t
  let target
  h.victim = -1
  if (lure) {
    target = s.lure
    h.mode = 'lure'
  } else if (victim) {
    target = victim
    h.mode = 'hunt'
    h.victim = victim.seat
    h.last = t + 3.6
  } else if (recent) {
    target = s.noise
    h.mode = 'listen'
  } else if (t < h.last && i !== h.goal) {
    h.mode = 'search'
  } else {
    // Visit junctions around the players without continuously tracking them through walls.
    if ((i === h.goal && distance(h, point(map, i)) < 0.25) || h.next <= t) {
      const anchor = candidates[Math.floor(t / 8) % candidates.length]
      let pool = map.patrol
      if (anchor) {
        const d = flood(map, at(map, anchor))
        const local = pool.filter((j) => d[j] >= 1 && d[j] <= 4 && j !== i)
        if (local.length) pool = local
      }
      h.goal = pool[Math.floor(randomFor(s.born * 1000 + t * 1000 + i)() * pool.length)]
      h.next = t + 10
    }
    h.mode = 'roam'
  }
  if (target) h.goal = at(map, target)
  // Keep closing while telegraphing the strike. Freezing at the start
  // of the wind-up lets a sprint pass straight through the hunter.
  const reaching = victim && !lure && best < 3.4 && visible(map, h, victim)
  if (reaching) {
    if (h.charge !== victim.seat) h.attack = 0
    h.charge = victim.seat
    h.yaw = rounding(heading(h, victim))
    h.attack = Math.min(1.05, rounding(h.attack + dt))
    if (h.attack >= 1.05 && best < 1.75) {
      harm(s, victim, s.people[victim.seat], 38, '追逐者')
      h.rest = t + 4.5
      h.mode = 'rest'
      h.attack = h.last = h.next = 0
      return
    }
    if (best < 0.98) return
  } else h.attack = 0
  const direct = target && visible(map, h, target)
  let goal = point(map, h.goal)
  if (direct) goal = target
  else if (i !== h.goal) {
    const step = nearer(map, i, flood(map, h.goal))
    goal = point(map, step)
    // Rejoin the corridor's centre before turning a blind corner.
    if (!visible(map, h, goal)) goal = point(map, i)
  }
  const v = { hunt: [5.25, 4.4, 5.05][s.level], lure: 4.1, listen: 3.6, search: 3.2, roam: 1.95 }[h.mode]
  const n = distance(h, goal)
  if (n < 0.025) return
  h.yaw = rounding(heading(h, goal))
  const step = Math.min(n, v * challenge(s).speed * dt) / n
  h.x = rounding(h.x + (goal.x - h.x) * step)
  h.z = rounding(h.z + (goal.z - h.z) * step)
  h.walk = rounding(h.walk + n * step)
}

function breathe(s, map, actors, a, p, dt) {
  if (!a.hp || !a.present || p.waiting) return
  if (s.level === landing) {
    p.focus = Math.min(100, rounding(p.focus + dt * 1.5))
    p.air = 100
    return
  }
  if (s.level === lastFloor) {
    if (progress(s) > 11 && margin(s, map, a) < -1.75) harm(s, a, p, 55, '封路潮')
    return
  }
  const sprint = !p.hidden && Math.abs(a.speed) > 4
  const company = actors.some(
    (b) => b !== a && b.hp && !s.people[b.seat].hidden && distance(a, b) < 6 && visible(map, a, b),
  )
  if (p.lamp) p.power = Math.max(0, rounding(p.power - dt * 0.83))
  if (!p.power) p.lamp = false
  p.air = rounding(Math.min(100, Math.max(0, p.air + dt * (sprint ? -18.5 : 10))))
  if (!p.air) p.wind = true
  if (p.air > 47) p.wind = false
  const panic = s.hunter.mode === 'hunt' && s.hunter.victim === a.seat
  const change = p.hidden ? 1.8 : (p.lamp ? -0.04 : -0.34) + (company ? 0.24 : 0) - (panic ? 1.85 : 0)
  p.focus = rounding(
    Math.min(100, Math.max(0, p.focus + dt * change * (change < 0 ? challenge(s).decay : 1))),
  )
  if (!p.focus) harm(s, a, p, 9, '失神')
  if (voltage(s) === 0 && !isDry(map, a) && !p.hidden) harm(s, a, p, 22, '带电的水')
}

// Seconds on the room clock, excluding pauses. The same reducer runs solo and in
// the server transaction. Only the sender can act, but all footsteps affect pursuit.
export function advance(s, round, actors, elapsed, command) {
  const m = layout(round, s.level)
  for (const a of actors) {
    const p = (s.people[a.seat] ??= belongings())
    if (p.voice <= s.at) delete p.voice
    if (p.speech <= s.at) delete p.speech
    if (p.hidden) {
      const locker = m.nodes[p.hidden - 1]
      if (!locker || distance(locker, a) > reach || !visible(m, a, locker)) p.hidden = 0
    }
    if (p.waiting && distance(m.exit, a) > reach) p.waiting = false
  }
  const end = Math.min(maxTime, Math.max(elapsed, s.at))
  // Never replay minutes of attacks after suspending a tab. Substep ordinary latency.
  s.at = Math.max(s.at, end - 0.9)
  while (s.at < end) {
    const dt = Math.min(0.12, end - s.at)
    s.at = Math.min(end, s.at + dt)
    for (const a of actors) breathe(s, m, actors, a, s.people[a.seat], dt)
    pursue(s, m, actors, dt)
  }
  if (s.lure?.end <= s.at) delete s.lure
  if (s.noise?.end <= s.at) delete s.noise
  if (command?.level === s.level && Number.isSafeInteger(command.id) && elapsed < maxTime) {
    const a = actors.find((q) => q.seat === command.seat && q.hp > 0 && q.present)
    const p = a && s.people[a.seat]
    if (p && command.id === p.ack + 1) {
      p.ack = command.id
      p.note = handle(s, m, round, actors, a, p, command.type, command.arg)
    }
  }
  s.rev++
  if (
    s.level === landing
      ? s.done === 2
      : s.level !== lastFloor &&
        actors.length &&
        actors.every((a) => a.hp > 0 && s.people[a.seat].waiting)
  ) {
    return newShift(round, nextFloor(s.level), s.at, s)
  }
  return s
}
