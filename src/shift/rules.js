import {
  at,
  tile,
  landing,
  field,
  mirrorSteps,
  hub,
  floorHint,
  lab,
  dorm,
  stacks,
  gym,
  canal,
  district,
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
  move,
  space,
  reach,
} from './layout.js'
import { campusPoint, localPoint } from './sites.js'

import {
  aimed,
  powered,
  exitDoor,
  equipment,
  station,
  handoff,
  covered,
  underwater,
  offered,
} from './operations.js'
import { ward, nightfall, whistle } from './wings.js'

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
  if (s.level === 0) return count(s) === 2
  if (s.level === lab) return !!s.done
  if (s.level === dorm) return s.done === 2
  if ([gym, stacks, canal, district, 1].includes(s.level)) return s.done === 3
  return s.level === lastFloor || s.decoded
}
export function gateHint(s, m) {
  if (s.level === 0) return '先取 ' + m.bells[count(s)] + ' 分点名条'
  if (s.level === 1) return '还需关闭 ' + (2 - count(s)) + ' 座水阀'
  if (s.level === 2) return '还缺 ' + (3 - count(s)) + ' 份档案'
  if (s.level === lab) return '先完成东台接线'
  if (s.level === dorm) return s.done ? '对比门口的鞋' : '对比晾衣架'
  if (s.level === stacks) return '先对齐两组书架'
  if (s.level === gym) return '按顺序击钟 ' + s.done + '/3'
  return '查看手记中的目标'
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
// Send positions in the same campus frame as free roam. The south dorms
// are over 800 m south of the library. Their local negative metre
// coordinates there would be rejected by the room's campus limits.
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export function campusPose(map, { x, z, yaw = 0, speed = 0 }) {
  const p = campusPoint(map.site, x, z)
  return [
    rounding(p.x),
    rounding(p.z),
    rounding(wrapAngle(yaw + map.site.yaw)),
    rounding(speed),
    0,
    floorHint(map.level),
  ]
}
export function person(seat, pose, map, hp = 100, kits = 1) {
  const [cx, cz, direction, speed, ride, level] = pose
  const { x, z } = localPoint(map.site, cx, cz)
  const yaw = wrapAngle(direction - map.site.yaw)
  const present = !ride && level === floorHint(map.level) && space(map, x, z, 0.15)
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
    scan: 0,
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
    stamps: previous?.stamps ?? 0,
    pass: previous?.pass ?? false,
    revealed: previous?.revealed ?? 0,
    ...(level === stacks ? { turns: [0, 0] } : {}),
    born: seconds,
    at: seconds,
    people: {},
    marks: [],
    decoded: false,
    hunter:
      m.hunter === undefined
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
export function usable(s, p, n) {
  if (n.type === 'supply') return !(p.taken & (1 << n.id))
  if (n.type === 'crank' && s.done === 3 && Object.values(s.people).some((b) => b.waiting)) return false
  if (n.type === 'room') return s.done < 2
  if (n.type === 'drum') return s.done < 3
  if (n.type === 'scope' || n.type === 'receiver') return !s.done
  if (n.type === 'clock' && count(s) === 2) return false
  if (['clock', 'file', 'valve', 'sluice', 'beacon'].includes(n.type)) return !checked(s, n)
  return true
}
export const interactable = (s, map, p, a) => near(map, a, (n) => usable(s, p, n)) ?? offered(s, map, a)
export function objective(s, m, a) {
  if (s.level === landing) return m.exit
  const focus = aimed(m, s, a)
  if (focus) return focus
  if (s.level === lastFloor || unlocked(s, m) || (s.level === 2 && s.done === 7)) return m.exit
  const d = flood(m, at(m, a))
  return (
    m.tasks.filter((n) => d[n.i] >= 0 && usable(s, {}, n)).sort((u, v) => d[u.i] - d[v.i])[0] ?? m.exit
  )
}

function noise(s, m, position, duration, error = false) {
  s.noise = { ...point(m, at(m, position)), end: s.at + duration, error }
}
function handle(s, m, round, actors, a, p, type, arg) {
  if (p.waiting || p.hidden) {
    if (type !== 'use') return p.waiting ? '请先离开电梯' : '请先出柜'
    if (p.waiting) {
      p.waiting = false
      delete p.board
      return ''
    }
    p.hidden = 0
    p.knock = 0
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
  const change = equipment(s, m, p, a, type, arg)
  if (change !== undefined) return change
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
  if (node.type === 'drop') return equipment(s, m, p, a, 'take', node.id)
  const outcome = station(s, m, actors, a, p, node, arg)
  if (outcome !== undefined) return outcome
  if (node.type === 'choice') {
    if (arg.lap !== s.lap) return '连廊已经变化'
    const correct = reflection(round, s.done).right === node.index
    s.lap++
    s.done = correct ? s.done + 1 : 0
    if (!correct) s.fault = s.at + 1.5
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
    const repeated = p.lastLocker === node.id && p.lastHide + 55 > s.at
    const h = s.hunter
    const tracked = h && h.victim === a.seat && distance(h, a) < 10 && visible(m, h, a)
    p.hidden = node.id + 1
    p.lastLocker = node.id
    p.lastHide = s.at
    if (h && (repeated || tracked)) {
      h.inspect = { ...point(m, node.i), seat: a.seat, locker: p.hidden, until: s.at + 19 }
      h.next = 0
    }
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
    if (!unlocked(s, m)) return gateHint(s, m)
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
  const wrong = node.type === 'clock' && node.minute !== m.bells[count(s)]
  if (!wrong) s.done |= bit(node)
  noise(s, m, a, 4.5, wrong)
  if (wrong) {
    s.done = 0
    s.rejected = node.id
    s.fault = s.at + 2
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
  // The night patrol leaves the lit platforms alone. The gym punishes
  // movement during its red interval, not the act of waiting for the whistle.
  if (
    (s.level === district && nightfall(s) < 18) ||
    (s.level === gym && (whistle(s) < 5.8 || s.done === 3))
  ) {
    h.mode = 'still'
    h.attack = 0
    h.victim = -1
    return
  }
  let soundPath
  for (const a of candidates) {
    const p = s.people[a.seat],
      d = distance(a, h)
    const sight = d < 24 && visible(map, h, a)
    if (s.level === 2 && sight && lookedAt(a, h)) watched = true
    let detected = sight && d < (s.level === 1 && !p.lamp ? 1.38 : 1.8)
    const steps = s.level !== 0 ? 0 : Math.abs(a.speed) > 4 ? 26 : Math.abs(a.speed) > 2 ? 4.1 : 0
    const radius = p.speech > t ? Math.max(steps, 18) : steps
    if (d < radius) {
      const hops = sight ? 0 : (soundPath ??= flood(map, i))[at(map, a)]
      if (hops >= 0 && hops * tile <= radius) detected = true
    }
    if (sight && (s.level === 2 || (s.level === 1 && p.lamp))) detected = true
    if (s.level === dorm) {
      if (sight && p.lamp && lookedAt(a, h) && d < 12) watched = true
      detected = (sight && d < 14) || detected
    }
    if (s.level === district) detected = !covered(map, a)
    if (s.level === gym) detected = p.foul > t
    if (detected && d < best) {
      best = d
      victim = a
    }
  }
  // A returned gaze arrests the third hunter even while a teammate works the lock.
  if (watched) {
    if (s.level === dorm) {
      h.yaw = rounding(heading(h, actors.find((a) => a.hp && a.present && s.people[a.seat].lamp) ?? h))
      const away = map.links[i]
        .map((j) => point(map, j))
        .sort(
          (a, b) =>
            Math.min(...candidates.map((c) => distance(b, c))) -
            Math.min(...candidates.map((c) => distance(a, c))),
        )[0]
      if (away) {
        const step = Math.min(1, (dt * 2) / Math.max(0.01, distance(h, away)))
        move(map, h, (away.x - h.x) * step, (away.z - h.z) * step)
        h.x = rounding(h.x)
        h.z = rounding(h.z)
      }
    }
    h.mode = 'still'
    h.attack = 0
    h.victim = -1
    return
  }
  if (h.inspect) {
    const q = h.inspect,
      p = s.people[q.seat],
      player = actors.find((a) => a.seat === q.seat)
    if (!p || !player?.hp || p.hidden !== q.locker || t > q.until) delete h.inspect
    else if (distance(h, q) < 1.32 && !(s.lure?.end > t) && !victim) {
      h.mode = 'knock'
      h.victim = -1
      h.attack = 0
      q.openAt ??= t + 2.7
      p.knock = q.openAt
      if (t >= q.openAt) {
        p.hidden = 0
        p.knock = 0
        harm(s, player, p, 18, '柜门被拉开')
        h.rest = t + 1.4
        delete h.inspect
      }
      return
    } else {
      p.knock = 0
      delete q.openAt
    }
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
    // The impostor matches the pace of a walking teammate before lunging.
    h.mode = s.level === dorm && best > 4.6 ? 'shadow' : 'hunt'
    h.victim = victim.seat
    h.last = t + 3.6
  } else if (h.inspect) {
    target = h.inspect
    h.mode = 'search'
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
        const local = pool.filter((j) => d[j] >= 4 && d[j] <= 14 && j !== i)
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
  const v = {
    hunt: { 0: 5.25, 1: 4.4, 2: 5.05, [dorm]: 3.78, [gym]: 7.4, [district]: 5.86 }[s.level],
    shadow: walking,
    lure: 4.1,
    listen: 3.6,
    search: 3.2,
    roam: 1.95,
  }[h.mode]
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
  const drain = (p.tx > s.at ? 2.2 : 0) + (p.lamp ? 0.83 : 0)
  if (drain) p.power = Math.max(0, rounding(p.power - drain * dt))
  if (!p.power) p.lamp = false
  if (s.level === landing || s.level === hub) {
    p.focus = Math.min(100, rounding(p.focus + dt * 1.5))
    p.air = 100
    return
  }
  if (s.level === lastFloor) {
    if (progress(s) > 11 && margin(s, map, a) < -1.75) harm(s, a, p, 55, '封路潮')
    return
  }
  const sprint = !p.hidden && Math.abs(a.speed) > 4
  if (s.level === dorm && ward(s) >= 10 && p.lamp && !p.hidden) {
    p.exposed = (p.exposed || 0) + dt
    if (p.exposed > 0.84) {
      harm(s, a, p, 22, '查寝灯')
      p.lamp = false
    }
  } else if (p.exposed) p.exposed = 0
  if (s.level === gym && whistle(s) > 6 && s.done !== 3 && Math.abs(a.speed) > 0.14) {
    if (!(p.foul > s.at)) harm(s, a, p, 12, '抢跑')
    p.foul = s.at + 1.5
  }
  if (s.level === canal) {
    if (underwater(map, a)) {
      p.air = Math.max(0, rounding(p.air - (sprint ? 14 : 9.2) * dt))
      if (!p.air) harm(s, a, p, 18, '缺氧')
    } else p.air = Math.min(100, rounding(p.air + dt * 32))
    return
  }
  const company = actors.some(
    (b) => b !== a && b.hp && !s.people[b.seat].hidden && distance(a, b) < 6 && visible(map, a, b),
  )
  p.air = rounding(Math.min(100, Math.max(0, p.air + dt * (sprint ? -18.5 : 10))))
  if (!p.air) p.wind = true
  if (p.air > 47) p.wind = false
  const panic = s.hunter?.mode === 'hunt' && s.hunter.victim === a.seat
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
  // A disconnected player can retain their inventory, never a claim on a door or a console.
  if (s.level === hub) {
    for (const [seat, p] of Object.entries(s.people)) {
      if (p.waiting && !actors.some((a) => a.seat === Number(seat) && a.hp > 0 && a.present)) {
        p.waiting = false
        delete p.board
      }
    }
  }
  if (s.level === lab && s.split && !s.done) {
    if (s.link && !powered(s, layout(round, s.level), actors)) {
      s.link = 0
      s.sent = 0
    }
    const live = actors.filter((a) => a.hp > 0)
    if (!live.some((a) => s.east & (1 << a.seat)) || !live.some((a) => !(s.east & (1 << a.seat))))
      s.split = false
  }
  const m = field(layout(round, s.level), s)
  for (const a of actors) {
    const p = (s.people[a.seat] ??= belongings())
    if (p.voice <= s.at) {
      delete p.voice
      delete p.tuned
    }
    if (p.speech <= s.at) delete p.speech
    if (p.hidden) {
      const locker = m.nodes[p.hidden - 1]
      if (!locker || !a.hp || !a.present || distance(locker, a) > reach || !visible(m, a, locker))
        p.hidden = p.knock = 0
    }
    if (p.waiting && (!a.hp || !a.present || distance(exitDoor(m, p), a) > reach)) {
      p.waiting = false
      delete p.board
    }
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
  const allInside =
    actors.length && actors.every((a) => a.hp > 0 && a.present && s.people[a.seat].waiting)
  if (s.level === landing ? s.done === mirrorSteps : allInside) {
    const next = s.level === hub ? exitDoor(m, s.people[actors[0].seat]).to : nextFloor(s.level)
    if (next !== undefined) return handoff(s, newShift(round, next, s.at, s), actors)
  }
  return s
}
