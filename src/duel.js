// A 60 Hz simulation shared by the local dojo, the room referee and display prediction.
// Only button masks cross the network. Positions, hits and results are derived here.
export const key = {
  left: 1,
  right: 2,
  up: 4,
  down: 8,
  jab: 16,
  kick: 32,
  heavy: 64,
  high: 128,
  roll: 256,
  super: 512,
}
const { left, right, up, down, jab, kick, heavy, high, roll } = key
const { abs, min, max, sign } = Math
const clamp = (v, l, h) => max(l, min(v, h))
const attackMask = jab | kick | heavy | high | roll | key.super
export const inputMask = attackMask | left | right | up | down
export const edge = 4.35
const bodyGap = 0.75,
  throwReach = 0.94
export const roundTicks = 60 * 60
export const introTicks = 124
// Timings are in ticks. reach is measured between the roots of two standing rigs.
const strike = (name, at, total, reach, damage, stun, step, other = {}) => ({
  name,
  at,
  total,
  reach,
  damage,
  stun,
  step,
  level: 'mid',
  active: 4,
  ...other,
})
export const moves = {
  jab: strike('探步直拳', 5, 19, 1.07, 6, 16, 0.09, { level: 'high' }),
  cross: strike('转腰摆拳', 6, 22, 1.13, 7, 19, 0.16),
  kick: strike('前蹬', 8, 25, 1.31, 9, 17, 0.11),
  heavy: strike('冲拳', 13, 36, 1.2, 15, 23, 0.29, { hard: true }),
  high: strike('回旋踢', 15, 41, 1.42, 17, 26, 0.26, { hard: true, fall: true }),
  upper: strike('起身勾拳', 7, 33, 1.05, 12, 21, 0.16, { hard: true, anti: true, fall: true }),
  low: strike('截腿', 6, 23, 1.22, 7, 14, 0.06, { level: 'low' }),
  sweep: strike('扫堂腿', 12, 38, 1.44, 13, 21, 0.13, { level: 'low', fall: true, hard: true }),
  airPunch: strike('跃击', 5, 20, 1.06, 9, 16, 0, { level: 'over', active: 10 }),
  airKick: strike('飞踢', 7, 30, 1.39, 13, 21, 0, { level: 'over', active: 14, hard: true }),
  rush: strike('穿云肘', 9, 37, 1.13, 14, 24, 0.97, { hard: true, special: true, fall: true }),
  spin: strike('旋风腿', 12, 39, 1.37, 15, 25, 0.52, {
    level: 'over',
    hard: true,
    special: true,
    fall: true,
  }),
  throw: strike('近身摔', 4, 34, throwReach, 15, 25, 0, { level: 'throw', hard: true, fall: true }),
  super: strike('赤霞三叠', 10, 59, 1.51, 10, 22, 0.7, {
    special: true,
    hard: true,
    hits: [10, 21, 33],
  }),
  roll: strike('翻滚', 0, 29, 0, 0, 0, 0),
  dash: strike('疾步', 0, 12, 0, 0, 0, 0),
}
function fighter(i, meter = 0) {
  const face = i ? -1 : 1
  return {
    x: -face * 1.62,
    face,
    y: 0,
    vy: 0,
    vx: 0,
    push: 0,
    hp: 100,
    meter,
    guard: 100,
    move: '',
    age: 0,
    contact: 0,
    hit: -1,
    stun: 0,
    reaction: '',
    inv: 0,
    combo: 0,
    crouch: false,
    blocking: false,
    walk: 0,
    step: 0,
    rollDir: 0,
    held: 0,
    buf: 0,
    buffer: 0,
    jump: 0,
    downAt: -100,
    forwardAt: -100,
    motion: 0,
    motionAt: -100,
    lastGuard: -100,
    usedAir: false,
  }
}
export function matchState(practice = false) {
  return {
    tick: 0,
    side: 1,
    stage: 'intro',
    wait: introTicks,
    remain: roundTicks,
    round: 1,
    wins: [0, 0],
    winner: -1,
    reason: '',
    freeze: 0,
    practice,
    players: [fighter(0), fighter(1)],
    events: [],
    serial: 0,
  }
}
function event(g, i, kind, props = {}) {
  g.events.push({ id: ++g.serial, t: g.tick, i, kind, ...props })
  if (g.events.length > 8) g.events.shift()
}
export function forfeit(g, loser, reason = '认输') {
  if (g.stage === 'end') return
  // The second KO is final even if a player leaves during the victory pose.
  if (g.stage === 'break' && g.wins[g.winner] >= 2) {
    g.stage = 'end'
    g.wait = 0
    return
  }
  g.winner = 1 - loser
  g.wins[g.winner] = 2
  g.stage = 'end'
  g.reason = reason
  g.wait = 0
  event(g, g.winner, 'win')
}
function finishRound(g) {
  const [a, b] = g.players
  g.winner = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1
  g.reason = g.winner === -1 ? '平局' : g.remain === 0 ? '时间到' : 'KO'
  if (g.winner !== -1 && !g.practice) g.wins[g.winner]++
  g.stage = 'break'
  g.wait = 103
  g.freeze = 0
  for (const p of g.players) {
    p.walk = 0
    p.blocking = false
    p.buf = p.buffer = 0
  }
  event(g, g.winner, 'win')
}
function nextRound(g) {
  if (g.winner !== -1 && g.wins[g.winner] >= 2 && !g.practice) {
    g.stage = 'end'
    return
  }
  g.players = g.players.map((p, i) => fighter(i, g.practice ? 100 : p.meter))
  g.remain = roundTicks
  if (g.winner !== -1 && !g.practice) g.round++
  g.winner = -1
  g.stage = 'intro'
  g.wait = g.practice ? 35 : 93
}
const horizontal = (m) => Number(!!(m & right)) - Number(!!(m & left))
function takeInput(g, p, m, pressed) {
  const tap = (m & ~p.held) | pressed
  p.held = m
  if (tap & up) p.jump = 7
  if (tap & down) p.downAt = g.tick
  const dir = horizontal(tap) * p.face
  if (dir) {
    if (g.tick - p.downAt <= 15) {
      p.motion = dir
      p.motionAt = g.tick
      p.downAt = -100
    } else if (dir > 0 && g.tick - p.forwardAt <= 12 && !p.stun && !p.y && !p.move) {
      p.move = 'dash'
      p.rollDir = p.face
      p.age = 0
    }
    if (dir > 0) p.forwardAt = g.tick
  }
  if (tap & attackMask) {
    p.buf = tap & attackMask
    p.buffer = 9
  }
}
function choose(g, p, d, button, dir) {
  if (p.y > 0)
    return p.usedAir || !(button & (jab | heavy | kick | high))
      ? ''
      : button & (kick | high)
        ? 'airKick'
        : 'airPunch'
  if (button & roll) return 'roll'
  if (button & key.super) return p.meter >= 100 ? 'super' : ''
  if (g.tick - p.motionAt <= 13) {
    if (p.motion === 1 && button & (jab | heavy)) return 'rush'
    if (p.motion === -1 && button & (kick | high)) return 'spin'
  }
  if (p.held & down) {
    if (button & high) return 'sweep'
    if (button & kick) return 'low'
    return 'upper'
  }
  if (button & heavy) return dir === p.face && d <= throwReach && !p.move ? 'throw' : 'heavy'
  if (button & high) return 'high'
  if (button & kick) return 'kick'
  if (p.move === 'jab') return 'cross'
  if (p.move === 'cross') return 'high'
  return 'jab'
}
function canChain(p, to) {
  if (!p.move || p.move === 'dash') return true
  if (!p.contact || !to || to === 'roll' || p.y > 0) return false
  const age = p.age - moves[p.move].at
  if (age < 2 || age > 12) return false
  if (to === 'super') return !['super', 'throw'].includes(p.move)
  if (moves[to].special) return !moves[p.move].special && !moves[p.move].fall
  if (p.move === 'jab') return ['cross', 'kick', 'heavy', 'high'].includes(to)
  if (p.move === 'cross' || p.move === 'kick' || p.move === 'low')
    return ['high', 'heavy', 'sweep'].includes(to)
  return false
}
function begin(g, p, i, move, dir) {
  p.move = move
  p.hit = -1
  p.age = p.contact = p.buffer = p.motion = p.buf = 0
  if (move === 'roll') p.rollDir = dir || -p.face
  if (p.y > 0) p.usedAir = true
  if (move === 'super') {
    p.meter = 0
    g.freeze = 8
    event(g, i, 'super')
  } else if (move !== 'roll') event(g, i, 'swing', { move })
}
function aerial(p) {
  if (!p.y && !p.vy) return
  p.y += p.vy
  p.vy -= 0.0063
  p.x += p.vx
  if (p.y <= 0) {
    p.y = p.vy = p.vx = 0
    p.usedAir = false
    if (p.move === 'airKick' || p.move === 'airPunch') {
      p.move = ''
      p.stun = 4
      p.reaction = 'land'
    }
  }
}

function advance(g, p, i, d) {
  const dir = horizontal(p.held)
  p.blocking = false
  p.crouch = p.reaction === 'block' && !!(p.held & down)
  p.walk = 0
  p.x += p.push
  p.push *= 0.8
  if (p.inv > 0) p.inv--
  if (g.tick - p.lastGuard > 85) p.guard = min(100, p.guard + 0.46)
  if (p.stun > 0) {
    p.stun--
    if (!p.stun) {
      if (p.reaction === 'fall') p.inv = 13
      p.reaction = ''
      p.combo = 0
    }
    aerial(p)
    return
  }
  if (p.jump && !p.y && (!p.move || p.move === 'dash')) {
    p.move = ''
    p.vy = 0.13
    p.vx = dir * 0.071
    p.jump = 0
  }
  aerial(p)
  if (p.stun) return
  if (p.move && p.age >= moves[p.move].total) {
    p.move = ''
    p.contact = p.age = 0
  }
  const button = p.buffer ? p.buf : p.held & jab
  if (button) {
    const chosen = choose(g, p, d, button, dir)
    if (chosen && canChain(p, chosen)) begin(g, p, i, chosen, dir)
  }
  if (p.move) {
    const m = moves[p.move]
    p.age++
    if (p.move === 'roll' || p.move === 'dash') {
      const n = p.move === 'roll' ? 2.12 : 1.42
      p.x += p.rollDir * (n / m.total) * (1 - Math.cos(((p.age - 0.5) * Math.PI * 2) / m.total))
    } else if (p.age <= m.at) p.x += (p.face * m.step) / m.at
    if (p.move === 'super' && p.age > 10 && p.age <= 33) p.x += p.face * 0.016
    p.crouch = ['sweep', 'low'].includes(p.move)
  } else if (!p.y) {
    p.crouch = !!(p.held & down)
    p.blocking = dir === -p.face
    if (!p.crouch && !(g.practice && i === 1)) {
      p.walk = dir
      p.x += dir * (p.blocking ? 0.038 : 0.055)
      p.step += dir * p.face * 0.24
    }
  }
}
// Against the rail a roll can put both roots at the same coordinate.
// Keep the last order until they separate, regardless of player slot.
const sideOf = (a, b, previous) => (abs(b.x - a.x) < 1e-9 ? previous : sign(b.x - a.x))
const passing = (p) => p.y > 0.68 || (p.move === 'roll' && p.age < moves.roll.total)
function separate(a, b, facing) {
  const bound = (p) => {
    p.x = clamp(p.x, -edge, edge)
  }
  bound(a)
  bound(b)
  if (passing(a) || passing(b)) return
  const l = sideOf(a, b, facing) > 0 ? a : b,
    r = l === a ? b : a
  const gap = bodyGap - (r.x - l.x)
  if (gap > 0) {
    l.x = clamp(l.x - gap * 0.5, -edge, edge - bodyGap)
    r.x = l.x + bodyGap
  }
}
// Decide both contacts before applying either. Simultaneous hits can trade.
function contact(a, b, i) {
  const move = a.move,
    m = moves[move]
  if (!m || !m.damage || b.inv || b.reaction === 'fall') return
  const n = m.hits
    ? m.hits.findIndex((t) => a.age >= t && a.age < t + m.active)
    : a.age >= m.at && a.age < m.at + m.active
      ? 0
      : -1
  if (n < 0 || a.hit >= n) return
  const dx = (b.x - a.x) * a.face
  if (dx < -0.08 || dx > m.reach) return
  const grab = m.level === 'throw'
  if (grab && (b.y || b.stun)) return
  if (!grab && ((b.move === 'roll' && b.age >= 2 && b.age <= 20) || (b.move === 'super' && b.age < 9)))
    return
  if (
    !grab &&
    (b.y > (m.anti ? 1.55 : m.level === 'low' ? 0.16 : 1.02) + a.y ||
      a.y - b.y > (b.crouch ? 0.82 : 1.25))
  )
    return
  if (m.level === 'high' && b.crouch) return
  const blocked =
    !grab &&
    (b.blocking || b.reaction === 'block') &&
    (m.level === 'low' ? !!(b.held & down) : m.level === 'over' ? !(b.held & down) : true)
  const last = move === 'super' && n === 2
  return {
    i,
    move,
    n,
    blocked,
    damage: m.damage + (last ? 8 : 0),
    fall: m.fall || last,
    face: a.face,
    counter: !!b.move && b.age < moves[b.move].at && !grab,
  }
}
function apply(g, h) {
  const a = g.players[h.i],
    b = g.players[1 - h.i]
  const m = moves[h.move],
    hard = m.hard
  const guardCost = hard ? 29 : 14
  const broken = h.blocked && b.guard <= guardCost
  const guarding = h.blocked && !broken
  let damage = 0
  if (h.blocked) {
    b.guard = broken ? 55 : b.guard - guardCost
    b.lastGuard = g.tick
    damage = m.special ? 2 : 0
    b.reaction = broken ? 'break' : 'block'
    b.stun = broken ? 44 : hard ? 15 : 10
    b.crouch = !!(b.held & down)
    b.combo = 0
  } else {
    b.combo++
    damage = Math.round(h.damage * (h.counter ? 1.15 : 1) * max(0.62, 1 - 0.085 * (b.combo - 1)))
    b.reaction = h.fall ? 'fall' : 'hurt'
    b.stun = h.fall ? 49 : m.stun + (h.counter ? 4 : 0)
  }
  b.hp = max(0, b.hp - damage)
  b.move = ''
  b.age = b.contact = b.jump = b.buffer = b.buf = 0
  b.blocking = false
  b.push = h.face * (h.fall && !h.blocked ? 0.198 : guarding ? 0.054 : 0.026)
  if (h.move === 'throw') {
    b.vy = 0.093
    b.vx = h.face * 0.043
  } else if (h.fall && !h.blocked) {
    b.vy = h.move === 'sweep' ? 0.04 : 0.068
    b.vx = h.face * 0.022
  }
  if (!b.hp) b.reaction = 'fall'
  if (a.move === h.move) {
    a.hit = h.n
    a.contact = guarding ? 1 : 2
  }
  if (h.move !== 'super') a.meter = min(100, a.meter + (h.blocked ? 6 : hard ? 18 : 13))
  b.meter = min(100, b.meter + (h.blocked ? 4 : 9))
  const kind = broken
    ? 'crack'
    : guarding
      ? 'block'
      : h.counter
        ? 'counter'
        : h.move === 'throw'
          ? 'throw'
          : 'hit'
  g.freeze = max(g.freeze, guarding ? 3 : hard ? 7 : 4)
  event(g, h.i, kind, {
    move: h.move,
    damage,
    combo: b.combo,
    face: h.face,
    x: b.x - h.face * 0.18,
    y: b.y + (m.level === 'low' ? 0.36 : b.crouch ? 0.8 : hard ? 1.28 : 1.18),
  })
}
// One tick. Edges include taps shorter than a simulation step or a network packet.
export function fightStep(g, buttons, edges = [0, 0]) {
  if (g.stage === 'end') return
  g.tick++
  if (g.stage === 'intro') {
    if (--g.wait <= 0) {
      g.stage = 'fight'
      if (g.practice) for (const p of g.players) p.meter = 100
    }
    return
  }
  if (g.stage === 'break') {
    for (const p of g.players) {
      aerial(p)
      p.x = clamp(p.x + p.push, -edge, edge)
      p.push *= 0.8
      if (p.move && ++p.age >= moves[p.move].total) p.move = ''
    }
    if (--g.wait <= 0) nextRound(g)
    return
  }
  const [a, b] = g.players
  const facing = sideOf(a, b, g.side)
  g.side = facing
  const d = abs(a.x - b.x)
  for (const [i, p] of g.players.entries()) {
    // A buffered follow-up must face the new opponent side on the first
    // actionable tick after rolling through them.
    if ((!p.move || p.age >= moves[p.move].total) && !p.y && !p.stun) p.face = i ? -facing : facing
    takeInput(g, p, buttons[i], edges[i])
  }
  if (g.freeze) {
    g.freeze--
    return
  }
  for (const [i, p] of g.players.entries()) {
    advance(g, p, i, d)
    if (p.jump) p.jump--
    if (p.buffer) p.buffer--
  }
  separate(a, b, facing)
  const first = contact(a, b, 0),
    second = contact(b, a, 1)
  if (first) apply(g, first)
  if (second) apply(g, second)
  if (g.practice) {
    a.meter = 100
    if (!b.stun && b.hp < 100 && g.tick - (g.events.at(-1)?.t ?? 0) > 65) b.hp = 100
  } else g.remain--
  if (!g.remain || !a.hp || !b.hp) finishRound(g)
}

// The sparring partner reacts on a timer and can misread a low or jump-in.
// Its decisions use exactly the same input path as a human.
export function coach(expert = false, rand = Math.random) {
  let next = 0,
    last = 0,
    jabAt = -200
  return (g) => {
    if (g.stage !== 'fight') {
      next = last = 0
      jabAt = -200
      return 0
    }
    const [a, p] = g.players
    const toward = p.face > 0 ? right : left,
      back = toward === left ? right : left
    const d = abs(a.x - p.x)
    // Remember a visible high punch for a short time, even through knockdown.
    if (a.move === 'jab') jabAt = g.tick
    if (p.stun > 0) return p.reaction === 'block' ? last : 0
    if (p.move === 'jab' || p.move === 'cross') return jab
    if (g.tick < next) return last
    next = g.tick + Math.floor((expert ? 7 : 10) + rand() * (expert ? 7 : 14))
    const r = rand()
    if (p.y) {
      last = d < 1.53 && p.vy < 0.035 ? kick : toward
    } else if (a.y > 0.12 && d < 1.26 && r < (expert ? 0.87 : 0.45)) {
      last = down | jab
    } else if (
      (a.move === 'jab' || g.tick - jabAt < (expert ? 89 : 78)) &&
      d < 1.54 &&
      r < (expert ? 0.74 : 0.59)
    ) {
      last = down | (d < 1.22 && r < 0.24 ? kick : high)
    } else if (a.move && moves[a.move].damage && d < 1.78 && r < (expert ? 0.79 : 0.43)) {
      last = rand() < 0.19 ? toward | roll : back | (moves[a.move].level === 'low' ? down : 0)
    } else if (d > 1.47) {
      last = toward | (d > 1.95 && d < 3.18 && r < 0.28 ? up : d < 1.73 && r < 0.56 ? high : 0)
    } else if (p.meter >= 100 && r < 0.64) last = key.super
    else if (d < 0.91 && (a.blocking || r < 0.16)) last = heavy | toward
    else if (d > 1.22) last = r < 0.38 ? down | high : r < 0.69 ? high : toward
    else if (r < 0.19) last = down | high
    else if (r < 0.36) last = kick
    else if (r < 0.6) last = toward | jab
    else if (r < 0.76) last = high
    else if (r < 0.87) last = back
    else if (r < 0.96) last = down | kick
    else last = roll | toward
    return last
  }
}
