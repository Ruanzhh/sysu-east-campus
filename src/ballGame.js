// One metre-based 60 Hz simulation for offline games, online prediction and
// the room referee. Only input masks cross the wire from a player's device.
export const playKey = { left: 1, right: 2, up: 4, down: 8, shoot: 16, pass: 32, skill: 64, sprint: 128 }
const { left, right, up, down, shoot, pass, skill, sprint } = playKey
const { sin, cos, atan2, hypot, abs, min, max, round, sqrt, PI } = Math
const clamp = (x, l, h) => max(l, min(h, x))
const gap = (a, b) => hypot(a.x - b.x, a.z - b.z)
const side = (t) => (t === 0 ? 1 : -1)
const field = { name: '足球', x: 17, z: 10, r: 0.115, goal: 3.05, bar: 2.44, target: 3 }
const court = { name: '篮球', x: 14, z: 7.5, r: 0.12, rim: 12.425, h: 3.05, three: 6.75, target: 11 }
export const grounds = { football: field, basketball: court }
export const isSport = (s) => s === 'football' || s === 'basketball'
const gravity = 9.81
const interval = 120 * 60
const shotClock = 16 * 60

function player(id) {
  return {
    id,
    team: id % 2,
    gk: id >= 4,
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    phase: 0,
    energy: 1,
    action: '',
    frames: 0,
    total: 0,
    charge: 0,
    aim: 0,
    hand: 1,
    cool: 0,
    stun: 0,
    grace: 0,
    cut: 0,
    dir: 0,
  }
}
export function ballMatch(sport, mode = 'versus', level = 1) {
  if (!isSport(sport)) throw Error('未知球类')
  const hoop = sport === 'basketball'
  const state = {
    sport,
    hoop,
    mode,
    level,
    tick: 0,
    stage: 'intro',
    wait: 100,
    left: interval,
    extra: false,
    score: [0, 0],
    winner: -1,
    active: [0, 1],
    last: [0, 0],
    run: 0,
    offense: 0,
    clock: shotClock,
    players: Array.from({ length: hoop ? 4 : 6 }, (_, i) => player(i)),
    stats: [0, 1].map(() => ({ shots: 0, passes: 0, steals: 0, blocks: 0, boards: 0, made: 0 })),
    ball: {},
    events: [],
    serial: 0,
  }
  reset(state, 0)
  return state
}
function event(s, team, type, text = '') {
  s.events.push({ n: ++s.serial, t: s.tick, team, type, text })
  if (s.events.length > 6) s.events.shift()
}
function motion(p, action, time) {
  p.action = action
  p.total = p.frames = time
}
function ballAt(s, p) {
  const b = s.ball
  const h = s.hoop,
    g = p.gk
  const stride = p.phase
  const hand = p.hand
  const high = p.charge > 0 || g
  const reach = g ? 0.39 : h ? (high ? 0.32 : 0.24) : 0.53 + 0.12 * cos(stride * 2)
  const across = g ? 0 : h ? hand * (high ? 0.13 : 0.37) : 0.14 * sin(stride)
  b.x = p.x + sin(p.yaw) * reach + cos(p.yaw) * across
  b.z = p.z + cos(p.yaw) * reach - sin(p.yaw) * across
  b.y = g
    ? 1.14
    : h
      ? high
        ? 1.25 + min(1, p.charge / 26) * 0.72
        : 0.12 + 0.87 * abs(cos(s.tick * 0.139))
      : field.r + 0.027 * abs(cos(stride))
  b.vx = p.vx
  b.vz = p.vz
  b.vy = 0
}
function take(s, p, protect = 18) {
  const b = s.ball
  if (s.offense !== p.team || b.type === 'miss') s.clock = shotClock
  if (s.offense !== p.team) s.run = 0
  s.offense = p.team
  if (!p.gk) s.active[p.team] = p.id
  p.charge = 0
  p.aim = 0
  p.grace = protect
  Object.assign(b, { owner: p.id, last: p.id, type: 'carry', age: 0, target: -1, spin: 0, value: 0 })
  ballAt(s, p)
}
function reset(s, team) {
  const h = s.hoop,
    practice = s.mode === 'practice'
  s.active = [0, 1]
  s.last = [0, 0]
  s.clock = shotClock
  s.offense = team
  s.run = 0
  for (const p of s.players) {
    const t = p.team,
      d = side(t),
      front = p.id < 2
    const atk = t === team
    const start = practice ? (h ? 5 : 9) : h ? -3.2 : -0.6
    let x = front ? -4.4 : -6.5
    if (atk) x = front ? start : 1.25
    if (p.gk) x = -15.96
    const z = p.gk ? 0 : front ? (atk ? 0 : -0.4 * d) : (h ? -4.4 : -5.15) * d
    const stamina = min(1, p.energy + 0.42)
    Object.assign(p, player(p.id), { x: d * x, z, yaw: (d * PI) / 2, energy: stamina, hand: d })
    if (practice && t === 1 && !p.gk) p.out = true
  }
  s.ball = {}
  take(s, s.players[team], 36)
}
function finish(s, winner, reason) {
  s.stage = 'end'
  s.winner = winner
  s.wait = 0
  s.reason = reason
  event(s, winner, 'end', reason)
}
export function leaveBallMatch(s, loser, reason) {
  if (s.stage === 'end') return
  if (s.stage === 'point' && s.decided) return expire(s)
  finish(s, 1 - loser, reason)
}
function expire(s) {
  if (s.score[0] === s.score[1]) {
    s.extra = true
    event(s, 0, 'extra', s.hoop ? '加时 · 先得分胜' : '加时 · 金球制胜')
  } else
    finish(s, s.score[0] > s.score[1] ? 0 : 1, s.extra ? '加时取胜' : s.left ? '比赛结束' : '时间到')
}
function point(s, t, n, label) {
  const b = s.ball
  s.score[t] += n
  if (s.players[b.last].team === t) s.stats[t].made++
  s.scorer = t
  s.stage = 'point'
  s.wait = s.mode === 'practice' ? 60 : 107
  // A shot released at the horn may tie the score or trim a larger deficit.
  s.decided =
    s.mode !== 'practice' &&
    (s.extra || (!s.left && s.score[0] !== s.score[1]) || s.score[t] >= grounds[s.sport].target)
  s.highlight = label
  b.type = 'net'
  b.owner = -1
  b.vx *= 0.26
  b.vz *= 0.25
  if (s.hoop) {
    b.vx = 0
    b.vz = 0
    b.vy = -3.6
  }
  event(s, t, 'score', label)
}
function restart(s, t, reason) {
  s.stage = 'reset'
  s.wait = 64
  s.next = t
  s.highlight = reason
  event(s, t, 'whistle', reason)
}
function target(s, t) {
  return { x: side(t) * (s.hoop ? court.rim : field.x), z: 0 }
}
function focus(s, t, pos = s.ball) {
  const a = s.players[t],
    b = s.players[2 + t]
  return gap(a, pos) <= gap(b, pos) ? a : b
}
function pressure(s, p) {
  const sign = side(p.team)
  let value = 0
  for (const q of s.players) {
    if (q.team === p.team || q.gk || q.out || q.stun > 0) continue
    const d = gap(p, q)
    if (d > 2.6) continue
    const facing = clamp(((q.x - p.x) * sign + 0.34) / max(0.3, d), 0.1, 1)
    value = max(value, clamp((2.6 - d) / 1.95, 0, 1) * facing * (q.action === 'block' ? 1.25 : 0.88))
  }
  return min(1, value)
}
// These are the very same green intervals the HUD draws. Guard distance,
// fatigue and range matter at the release frame, not when a button is pressed.
export function aimInfo(s, p) {
  const dist = gap(p, target(s, p.team))
  const mark = pressure(s, p)
  const lay = s.hoop && dist <= 3.15
  const ideal = s.hoop
    ? lay
      ? 17
      : 34 + round(clamp(dist - 5, -2, 5) * 0.9)
    : round(clamp(22 + dist * 1.26, 23, 47))
  const width =
    (s.hoop ? (lay ? 15 : 8.4 - clamp(dist - 3, 0, 9) * 0.51) : 9.8) *
    (1 - 0.51 * mark) *
    (0.7 + 0.3 * p.energy)
  const three = s.hoop && (dist >= court.three || abs(p.z) >= 6.6)
  const dunk = lay && dist <= 2.15 && p.energy > 0.18 && mark < 0.78
  return { dist, ideal, width, mark, lay, three, dunk }
}
// Mark the point where a descending rebound will come within standing reach.
export function reboundSpot(b) {
  if (b.type !== 'miss' || b.y <= 1.99) return
  const time = (b.vy + sqrt(b.vy * b.vy + 2 * gravity * (b.y - 1.99))) / gravity
  const x = b.x + b.vx * time,
    z = b.z + b.vz * time
  if (abs(x) <= court.x && abs(z) <= court.z) return { x, z }
}
function launch(s, p, type, x, z, y, vx, vz, vy) {
  const b = s.ball
  Object.assign(b, {
    type,
    x,
    z,
    y,
    vx,
    vz,
    vy,
    age: 0,
    last: p.id,
    owner: -1,
    target: -1,
    spin: 0,
    bank: false,
  })
  p.charge = 0
}
function feed(s, p, through = false) {
  const t = p.team,
    dir = side(t),
    h = s.hoop
  const q = p.gk
    ? [s.players[t], s.players[2 + t]].sort(
        (a, b) => (pressure(s, a) - pressure(s, b)) * 10 + gap(a, p) - gap(b, p),
      )[0]
    : s.players[p.id ^ 2]
  const speed = h ? 15 : through ? 20 : 16
  const flight = clamp(gap(q, p) / speed, 0.17, 1.1)
  const { x: width, z: depth } = grounds[s.sport]
  const x = clamp(q.x + q.vx * flight * 0.75 + (through ? dir * 2.2 : 0), -width + 0.55, width - 0.55)
  const z = clamp(q.z + q.vz * flight * 0.75, -depth + 0.5, depth - 0.5)
  const y = h ? 1.22 : p.gk ? 1.08 : field.r
  const apex = h ? min(0.52, flight * 0.53) : through ? 0.42 : p.gk ? 1.67 : 0.075
  const vy = (h ? 0 : (field.r - y) / flight) + (4 * apex) / flight
  p.yaw = atan2(x - p.x, z - p.z)
  launch(s, p, 'pass', p.x, p.z, y, (x - p.x) / flight, (z - p.z) / flight, vy)
  Object.assign(s.ball, { target: q.id, air: (8 * apex) / (flight * flight), passTime: flight })
  s.active[t] = q.id
  p.cut = p.gk ? 0 : 118
  motion(p, 'pass', 22)
  event(s, t, 'pass', p.gk ? '门将发动反击' : through ? '传到空当' : '传球')
}
function shootBall(s, p, bits) {
  const { ideal, width, dist, mark, lay, three, dunk: canDunk } = aimInfo(s, p)
  const t = p.team,
    d = side(t),
    b = s.ball
  const ticks = p.charge
  const dunk = canDunk && !!(bits & sprint)
  const delta = clamp((ticks - ideal) / width, -3.5, 3.5)
  const open = mark < 0.33
  const perfect = abs(delta) <= 1
  const bonus = !s.hoop && abs(p.aim) > 0.12
  const rating = perfect ? '完美' : delta < 0 ? '偏早' : '偏晚'
  const note = mark > 0.53 ? '强干扰' : open ? '空位' : '受干扰'
  const dest = target(s, t)
  const a = atan2(dest.x - p.x, -p.z)
  p.yaw = a
  s.stats[t].shots++
  if (s.hoop) {
    const value = three ? 3 : 2
    const x = p.x + sin(a) * min(0.38, dist * 0.5),
      z = p.z + cos(a) * min(0.38, dist * 0.5)
    const time = dunk ? 0.39 : clamp(0.51 + dist * 0.058, 0.64, 1.52)
    const start = dunk ? 2.57 : lay ? 2.1 : 2.06
    // Release error controls the landing point. No random shot percentage.
    const excess = max(0, abs(delta) - 0.84)
    const long = max(0, dist - 10)
    let error = Math.sign(delta) * excess * (lay ? 0.17 : 0.315) - long * 0.15
    if (dunk) error = 0
    const dx = sin(a) * error + cos(a) * error * 0.27
    const dz = cos(a) * error - sin(a) * error * 0.27
    const dy = court.h - start
    launch(
      s,
      p,
      'shot',
      x,
      z,
      start,
      (dest.x + dx - x) / time,
      (dz - z) / time,
      dy / time + (gravity * time) / 2,
    )
    Object.assign(b, {
      value,
      dunk: !!dunk,
      style: dunk ? '扣篮' : lay ? '上篮' : value === 3 ? '三分' : '两分',
    })
    motion(p, dunk ? 'dunk' : lay ? 'lay' : 'shoot', dunk ? 36 : 31)
    if (dunk) p.energy -= 0.13
    event(s, t, 'shoot', dunk ? '起跳扣篮' : b.style + ' · ' + note + ' · ' + rating)
  } else {
    const keeper = s.players[4 + (1 - t)]
    const aim = bonus ? p.aim : keeper.z > 0 ? -1 : 1
    const curve = clamp(aim, -1, 1)
    const power = clamp(ticks / ideal, 0.12, 1.7)
    const speed = (8 + min(1.45, power) * 13.5) * (1 - 0.18 * mark)
    const x = d * min(field.x - field.r, p.x * d + 0.46),
      z = p.z + clamp(-p.z * 0.09, -0.24, 0.24)
    const accuracy = max(0, abs(delta) - 1) * 0.39 + max(0, dist - 18) * 0.08
    const aimZ = curve * (2.54 + accuracy)
    const time = max(0.06, hypot(dest.x - x, aimZ - z) / speed)
    const rise = clamp(0.15 + power * 1.08 + max(0, delta - 1) * 0.75, 0.15, 4.15)
    const spin = curve * clamp(dist * 0.4, 0, 5)
    launch(
      s,
      p,
      'shot',
      x,
      z,
      field.r,
      (dest.x - x) / time,
      (aimZ - z) / time - spin * time * 0.5,
      min(13, (rise - field.r) / time + (gravity * time) / 2),
    )
    Object.assign(b, { spin, value: 1, style: perfect ? '劲射' : '射门' })
    motion(p, 'kick', 26)
    event(s, t, 'shoot', b.style + ' · ' + rating)
  }
}

// Both teams use the same steering. The selected player is replaced by a
// decision-making teammate only on the computer's side of a solo match.
function moveTo(p, x, z, run = false) {
  const dx = x - p.x,
    dz = z - p.z
  const threshold = max(0.21, hypot(dx, dz) * 0.32)
  return (
    (dx > threshold ? right : dx < -threshold ? left : 0) |
    (dz > threshold ? down : dz < -threshold ? up : 0) |
    (run ? sprint : 0)
  )
}
function keeperKeys(s, p) {
  const b = s.ball,
    d = side(p.team)
  const onTarget = b.type === 'shot' && b.vx * d < 0
  if (b.owner === p.id) return 0
  const x = d * (-16.03 + clamp((b.x * d + 17) * 0.056, 0, 0.49))
  let z = clamp(b.z * 0.35, -1.86, 1.86)
  // Read the kick before diving. Do not track the future intercept point
  // during the reaction interval, even for a shot from point-blank range.
  const level = s.mode === 'cpu' && p.team ? s.level : 1
  if (onTarget && b.age < 17 - 3 * level) return 0
  if (onTarget) {
    const t = (x - b.x) / b.vx
    const cross = b.z + b.vz * t + 0.5 * b.spin * t * t
    z = clamp(cross, -2.85, 2.85)
    if (t < 0.295 && t > 0 && abs(z - p.z) > 0.43 && !p.frames) {
      p.dir = Math.sign(z - p.z)
      motion(p, 'dive', 32)
    }
  }
  return moveTo(p, x, z)
}
// Read the lane to the basket. Attack an opening or pull up against a
// sagging defender. Late in a one-possession game, look for the tying three.
function takeJumper(s, p, dist, mark) {
  if (dist <= 2.1) return true
  if (mark > 0.32) return dist < 3.25
  if (dist > 8) return false
  const margin = s.score[1 - p.team] - s.score[p.team]
  if (s.left < 13 * 60 && !s.extra && margin >= 3 && dist >= court.three) return true
  // An easy opponent settles for more pull-ups, giving beginners room.
  if (s.mode === 'cpu' && s.level === 0 && s.stats[p.team].shots % 3 !== 2) return dist < 7.45
  const dx = side(p.team) * court.rim - p.x,
    dz = -p.z
  const blocked = s.players.some((q) => {
    if (q.team === p.team || q.out || q.stun) return false
    const x = q.x - p.x,
      z = q.z - p.z
    const along = x * dx + z * dz
    return along > 0 && along < dist * dist && abs(x * dz - z * dx) < 1.53 * dist
  })
  return blocked || p.energy < 0.35
}
function autoKeys(s, p) {
  const t = p.team,
    d = side(t),
    b = s.ball,
    h = s.hoop
  const selected = p.id === s.active[t]
  const owner = s.players[b.owner]
  const level = s.mode === 'cpu' && t === 1 ? s.level : 1
  if (p.gk) return keeperKeys(s, p)
  if (b.owner === p.id) {
    const { ideal, width, dist, mark, dunk } = aimInfo(s, p)
    const offset = sin(s.stats[t].shots * 17.23 + t * 6.36 + 1.08)
    if (p.charge > 0) {
      const aim = h ? (dunk ? sprint : 0) : s.players[5 - t].z > 0 ? up : down
      return aim | (p.charge < ideal + width * offset * [1.94, 1.4, 0.94][level] ? shoot : 0)
    }
    const mate = s.players[p.id ^ 2]
    const timer = s.tick + 53 * p.id
    if (
      !p.grace &&
      !p.frames &&
      s.run > 34 &&
      (timer % 81 < 3 || mark > 0.56) &&
      (mate.x - p.x) * d > 0.35 &&
      pressure(s, mate) < 0.47 &&
      gap(mate, p) > 2 &&
      dist > 3.6
    )
      return pass | (dist > 11 ? sprint : 0)
    if ((h ? takeJumper(s, p, dist, mark) : dist < 10.25) || s.clock < 85 || (!s.extra && s.left < 55))
      return shoot | (dunk ? sprint : 0)
    if (mark > 0.46 && p.cool <= 0 && timer % 19 < 3 && level > 0) return skill | (p.z > 0.3 ? up : down)
    return moveTo(p, d * (h ? 12 : 15), sin(0.019 * s.tick) * min(3, dist * 0.24), p.energy > 0.34)
  }
  if (b.owner === -1) {
    if (b.type === 'pass' && b.target === p.id) return moveTo(p, b.x + b.vx * 0.12, b.z + b.vz * 0.12)
    if (b.type === 'shot' && h) {
      const basket = target(s, s.offense)
      if (t !== s.offense && gap(p, b) < 1.75 && b.age < 9 && !p.cool && level > 0) return shoot
      return moveTo(p, basket.x - d * 0.73, (p.id < 2 ? 1 : -1) * 1.1, true)
    }
    if (selected || s.active[t] !== focus(s, t, b).id || gap(p, b) < 2.6)
      return moveTo(p, b.x + b.vx * 0.115, b.z + b.vz * 0.115, true)
  }
  if (s.offense === t) {
    // Stagger the two lanes. A passer immediately cuts for a return pass.
    const wide = p.cut > 0 ? 1.68 : h ? 4.55 : 5.65
    const lane = abs(b.z) < 0.7 ? (p.id < 2 ? d : -d) : b.z > 0 ? -1 : 1
    const forward = clamp(b.x * d + (p.cut > 0 ? 8 : 4.1), -3, h ? 11.1 : 14)
    return moveTo(p, forward * d, wide * lane, p.cut > 0)
  }
  const go = focus(s, t, b).id === p.id
  if (go && owner && !owner.gk) {
    const dist = gap(p, b)
    const delay = [93, 53, 28][level]
    const ability = s.tick + 17 * p.id
    if (!p.cool && !owner.grace && dist < 1.47 && ability % delay < 4 && (!h || owner.charge < 9))
      return h ? skill : shoot
    if (h && !p.cool && dist < 2.2 && owner.charge > 13 + level * 3 && ability % 13 < 7 && level > 0)
      return shoot
    const space = level === 0 ? 1.59 : 1.04
    return moveTo(
      p,
      owner.x - d * space + owner.vx * 0.095,
      owner.z + owner.vz * 0.1,
      dist > 4.1 || level === 2,
    )
  }
  const other = owner && !owner.gk ? s.players[owner.id ^ 2] : b
  return moveTo(p, clamp(other.x - d * 1.2, -12, 12), other.z * 0.81, abs(p.x - other.x) > 5)
}
function advancePlayer(s, p, bits, edge, human) {
  const b = s.ball,
    c = grounds[s.sport],
    t = p.team,
    d = side(t),
    h = s.hoop
  for (const k of ['grace', 'cool', 'stun', 'cut']) if (p[k] > 0) p[k]--
  if (p.frames > 0 && !--p.frames) p.action = ''
  const has = b.owner === p.id
  let dx = Number(!!(bits & right)) - Number(!!(bits & left)),
    dz = Number(!!(bits & down)) - Number(!!(bits & up))
  if (p.gk && has && b.age >= 36) feed(s, p)
  // A stationary receiver steps into the pass. Manual movement always wins.
  if (human && b.target === p.id && !dx && !dz) {
    const dt = max(0, b.passTime - b.age / 60)
    dx = clamp(b.x + b.vx * dt - p.x, -1, 1)
    dz = clamp(b.z + b.vz * dt - p.z, -1, 1)
  }
  const ready = !p.gk && !p.stun && !p.frames
  if (ready && has) {
    if (edge & pass) feed(s, p, !!(bits & sprint))
    else if (edge & skill && !p.cool && p.energy >= 0.13) {
      p.charge = 0
      p.hand *= -1
      p.dir = dz || -Math.sign(p.z) || p.hand
      p.cool = 48
      p.grace = 15
      p.energy -= 0.13
      motion(p, 'cut', 20)
    } else {
      if (p.charge === 0 && edge & shoot) p.charge = 1
      if (p.charge) {
        if (!h) p.aim = dz
        if (!(bits & shoot) || p.charge >= 62) shootBall(s, p, bits)
        else p.charge++
      }
    }
  } else if (ready && s.offense !== t) {
    if (!p.cool && edge & shoot) {
      p.cool = h ? 46 : 36
      motion(p, h ? 'block' : 'tackle', h ? 35 : 23)
    } else if (h && !p.cool && edge & skill) {
      p.cool = 39
      motion(p, 'steal', 19)
    }
    if (!h && human && bits & skill && !dx && !dz) {
      dx = b.x - p.x - d * 0.61
      dz = b.z - p.z
    }
  } else if (ready && h && b.type === 'miss' && edge & shoot && !p.cool) {
    p.cool = 40
    motion(p, 'block', 32)
  }
  const aiScale = !human && s.mode === 'cpu' && t === 1 ? [0.8, 0.95, 1.06][s.level] : 1
  const running = bits & sprint && p.energy > 0.045 && !p.charge && (dx || dz)
  const speed = (h ? 4.88 : 5.37) * aiScale
  let top = p.gk ? 3.45 : speed * (has ? 0.91 : 1) * (running ? 1.46 : 1)
  p.energy = clamp(p.energy + (running ? -0.00305 : 0.00205), 0, 1)
  if (p.charge) {
    const goal = target(s, t)
    p.yaw = atan2(goal.x - p.x, goal.z - p.z)
    top *= h ? 0.035 : 0.18
    if (!h) dz *= 0.25
  }
  const len = max(1, hypot(dx, dz))
  dx /= len
  dz /= len
  if (p.action === 'cut') {
    dx = d * 0.51
    dz = p.dir * 0.81
    top = p.frames > 7 ? 9.95 : 5.65
  } else if (p.action === 'dive') {
    dx = 0
    dz = p.dir
    top = p.frames > 16 ? 5.7 : 0
  } else if (p.action === 'tackle' || p.action === 'steal') {
    if (p.frames === p.total) p.yaw = atan2(b.x - p.x, b.z - p.z)
    dx = sin(p.yaw)
    dz = cos(p.yaw)
    top = p.frames > p.total - 9 ? (h ? 3.8 : 6.35) : 1
  } else if (p.action === 'dunk' || p.action === 'lay') {
    dx = sin(p.yaw)
    dz = cos(p.yaw)
    top = p.frames > 13 ? min(6, max(0, (court.rim - p.x * d - 0.22) * 6)) : 0
  } else if (p.action === 'block') top *= 0.38
  else if (p.action === 'shoot' || p.action === 'kick') top *= 0.1
  if (p.stun) top = 0
  const accel = p.action === 'cut' || p.gk ? 0.45 : 0.24
  p.vx += (dx * top - p.vx) * accel
  p.vz += (dz * top - p.vz) * accel
  if (!p.charge && (!p.action || p.action === 'cut')) {
    let heading = p.yaw
    if (p.gk || (!has && s.offense !== t && gap(p, b) < 4.4)) heading = atan2(b.x - p.x, b.z - p.z)
    else if (dx || dz) heading = atan2(dx, dz)
    else if (has) heading = atan2(d * c.x - p.x, -p.z)
    p.yaw += atan2(sin(heading - p.yaw), cos(heading - p.yaw)) * 0.32
  }
  p.phase = (p.phase + hypot(p.vx, p.vz) * 0.043) % (2 * PI)
  p.x += p.vx / 60
  p.z += p.vz / 60
}
function separate(s) {
  const c = grounds[s.sport]
  for (const p of s.players) {
    if (p.out) continue
    for (let j = 0; j < p.id; j++) {
      const q = s.players[j]
      if (q.out) continue
      const d = gap(p, q)
      if (d >= 0.755) continue
      const k = ((0.755 - d) * 0.5) / max(0.0001, d)
      const dx = d ? (p.x - q.x) * k : 0.378,
        dz = (p.z - q.z) * k
      p.x += dx
      p.z += dz
      q.x -= dx
      q.z -= dz
    }
  }
  for (const p of s.players) {
    if (p.out) continue
    p.x = clamp(p.x, -c.x + 0.42, c.x - 0.42)
    p.z = clamp(p.z, -c.z + 0.38, c.z - 0.38)
    if (p.gk) {
      p.z = clamp(p.z, -2.85, 2.85)
      p.x = clamp(p.x * side(p.team), -16.28, -15.18) * side(p.team)
    }
  }
}
function challenge(s, p) {
  const b = s.ball,
    t = p.team
  const q = s.players[b.owner]
  if (!q || q.gk || q.team === t || q.grace || p.stun || p.out) return
  const tackle = p.action === 'tackle' || p.action === 'steal'
  const active = tackle && p.total - p.frames >= 3 && p.total - p.frames <= 11
  if ((!active && !p.gk) || gap(p, b) > (p.gk ? 1.02 : s.hoop ? 1.22 : 1.43)) return
  if (s.hoop && q.charge > 10) return
  q.stun = 16
  q.charge = 0
  motion(q, 'lost', 15)
  motion(p, '', 0)
  take(s, p, 30)
  s.stats[t].steals++
  event(s, t, 'steal', p.gk ? '门将没收' : '抢断成功')
}

// The ball is free between kicks. Resolve the crossings within a tick so
// even a 28 m/s strike cannot skip the goal line, iron or a defender.
function loose(b, kind = 'loose') {
  b.type = kind
  b.target = -1
  b.spin = 0
  b.age = 0
}
function floorBounce(b, r, h) {
  if (b.y <= r && b.vy <= 0) {
    b.y = r
    b.vy = abs(b.vy) < 0.87 ? 0 : -b.vy * (h ? 0.66 : 0.45)
    b.vx *= h ? 0.97 : 0.978
    b.vz *= h ? 0.97 : 0.978
  }
}
function footballPhysics(s, x, y, z) {
  const b = s.ball,
    d = Math.sign(b.x)
  if (abs(x) < field.x && abs(b.x) >= field.x) {
    const k = (d * field.x - x) / (b.x - x)
    const cross = z + (b.z - z) * k,
      height = y + (b.y - y) * k
    const post = abs(abs(cross) - field.goal) < 0.17 && height < field.bar + 0.17
    const bar = abs(height - field.bar) < 0.17 && abs(cross) < field.goal + 0.17
    if (post || bar) {
      b.x = d * (field.x - 0.18)
      b.vx *= -0.65
      b.vz *= 0.7
      b.vy = bar ? -abs(b.vy) * 0.52 : b.vy
      loose(b)
      event(s, s.offense, 'iron', bar ? '击中横梁' : '击中门柱')
      return
    }
    if (abs(cross) < field.goal && height < field.bar) {
      const team = d > 0 ? 0 : 1
      point(s, team, 1, team === s.offense ? '进球！' : '乌龙球')
      return
    }
  }
  // Short-sided campus rules use rebound boards, including behind the goal.
  if (abs(b.x) >= field.x) {
    b.x = d * (field.x - 0.03)
    b.vx *= -0.54
    b.vz *= 0.68
    loose(b)
    event(s, s.offense, 'miss', '偏出球门')
  }
  if (abs(b.z) >= field.z) {
    b.z = Math.sign(b.z) * (field.z - 0.02)
    b.vz *= -0.68
    loose(b)
  }
}
function basketPhysics(s, x, y, z) {
  const b = s.ball,
    d = side(s.offense),
    rim = court.rim * d
  if (y >= court.h && b.y < court.h && b.type === 'shot') {
    const u = (y - court.h) / (y - b.y)
    const dx = x + u * (b.x - x) - rim,
      dz = z + u * (b.z - z)
    const r = hypot(dx, dz)
    if (r <= 0.128) {
      b.x = rim + dx * 0.45
      b.z = dz * 0.45
      point(
        s,
        s.offense,
        b.value,
        b.bank ? '打板命中' : b.dunk ? '双手扣篮' : b.value === 3 ? '三分命中' : b.style + '命中',
      )
      return
    }
    if (r < 0.397) {
      // A legal release that hits the rim keeps a last-second rebound live.
      s.clock = shotClock
      b.vx = (dx / r) * 3.45
      b.vz = (dz / r) * 3.45 + (abs(dz) < 0.04 ? 0.64 : 0)
      b.vy = 2.65
      b.y = court.h + 0.08
      event(s, s.offense, 'iron', '弹框 · 抢篮板')
    } else event(s, s.offense, 'miss', '未中 · 抢篮板')
    loose(b, 'miss')
  }
  if (b.type === 'shot' && b.y < court.h && b.vy < 0 && b.age > 22) loose(b, 'miss')
  // Board front is 37.5 cm behind the rim; subtract ball radius on contact.
  const glass = court.rim + 0.255
  if (x * d <= glass && b.x * d > glass && b.y > 2.93 && b.y < 4.16 && abs(b.z) < 1) {
    b.x = glass * d
    b.vx *= -0.51
    b.vz *= 0.74
    b.bank = true
    event(s, s.offense, 'glass', '打板')
  }
  if (abs(b.x) > court.x || abs(b.z) > court.z) restart(s, 1 - s.offense, '球出界 · 交换球权')
}
function rebound(s, p) {
  const b = s.ball,
    def = p.team !== s.offense
  const passPlay = b.type === 'pass'
  if (passPlay) {
    if (def) s.stats[p.team].steals++
    else if (p.id !== b.last) s.stats[p.team].passes++
    event(s, p.team, def ? 'steal' : 'catch', def ? '截断传球' : '')
  } else if (b.type === 'miss') {
    s.stats[p.team].boards++
    event(s, p.team, 'catch', def ? '防守篮板' : '前场篮板')
  } else if (p.gk || b.type === 'shot') {
    s.stats[p.team].blocks++
    event(s, p.team, 'block', p.gk ? '门将扑救' : '封堵')
  }
  take(s, p, passPlay ? 20 : 14)
}
function flight(s) {
  const b = s.ball
  const { x, y, z } = b
  const h = s.hoop,
    c = grounds[s.sport]
  const a = b.type === 'pass' ? b.air : gravity
  b.vz += b.spin / 60
  b.x += b.vx / 60
  b.z += b.vz / 60
  b.y += b.vy / 60 - a / 7200
  b.vy -= a / 60
  floorBounce(b, c.r, h)
  if (s.stage === 'point') {
    if (!h) {
      b.x = clamp(b.x, -18.22, 18.22)
      b.z = clamp(b.z, -2.94, 2.94)
      b.y = min(2.35, b.y)
    }
    return
  }
  if (h) basketPhysics(s, x, y, z)
  else footballPhysics(s, x, y, z)
  if (s.stage !== 'play') return
  if (b.type === 'pass' && b.age > round(b.passTime * 60) + 9) {
    b.vx *= 0.48
    b.vz *= 0.48
    loose(b)
  }
  let best = Infinity,
    who
  for (const p of s.players) {
    if (p.out || p.stun || (p.id === b.last && b.age < 14)) continue
    const dist = gap(p, b)
    const jump = p.action === 'block' ? sin((PI * p.frames) / p.total) : 0
    if (b.type === 'shot' && h) {
      if (p.team !== s.offense && jump > 0.24 && dist < 0.9 && b.vy > 0 && b.y < 2.17 + 0.88 * jump) {
        b.vx *= -0.54
        b.vz *= 0.47
        b.vy = -2.2
        p.cool = 38
        s.stats[p.team].blocks++
        loose(b, 'miss')
        event(s, p.team, 'block', '盖帽！')
        return
      }
      continue
    }
    if (b.type === 'shot' && p.team === s.offense) continue
    if (p.gk) {
      const dive = p.action === 'dive' ? sin(((32 - p.frames) * PI) / 32) : 0
      const reach = 0.72 + 0.42 * dive
      if (hypot(b.x - p.x, b.z - p.z - p.dir * dive * 0.36) < reach && b.y < 1.97 + 0.19 * dive) {
        rebound(s, p)
        return
      }
      continue
    }
    if (b.y > (h ? 1.99 + jump * 0.91 : 1.64)) continue
    const radius = b.type === 'shot' ? 0.51 : p.id === b.target ? 1.21 : b.type === 'pass' ? 0.74 : 0.96
    if (dist > radius) continue
    const rank = dist - jump * 0.43
    if (rank < best) {
      best = rank
      who = p
    }
  }
  if (who) return rebound(s, who)
  if (!h && b.type === 'shot' && b.age > 110 && b.y <= 0.17) loose(b)
  if (s.mode === 'practice' && b.age > 89) restart(s, 0, '再试一次')
  else if (b.age > 235 && b.type !== 'shot') restart(s, 1 - s.offense, '争球 · 重新发球')
}
export function ballStep(s, held, edges = [0, 0]) {
  if (s.stage === 'end') return
  s.tick++
  const b = s.ball
  if (s.stage !== 'play') {
    if (s.stage === 'point') flight(s)
    if (--s.wait > 0) return
    if (s.stage === 'point' && s.decided) return expire(s)
    if (s.stage !== 'intro')
      reset(s, s.mode === 'practice' ? 0 : s.stage === 'point' ? 1 - s.scorer : s.next)
    s.stage = 'play'
    if (!s.left && !s.extra) expire(s)
    else event(s, s.offense, 'go', '开球')
    return
  }
  const practice = s.mode === 'practice'
  if (!practice && !s.extra && s.left > 0) s.left--
  if (s.hoop && !practice && s.clock > 0) s.clock--
  s.run++
  b.age++
  const current = s.active.slice()
  const inputs = s.players.map((p) => {
    if (p.out) return [0, 0, false]
    const owner = s.controllers?.indexOf(p.id) ?? p.team
    const manual = s.controllers
      ? owner >= 0
      : p.id === current[p.team] && !(s.mode === 'cpu' && p.team === 1)
    const bits = manual ? held[owner] : autoKeys(s, p)
    let edge = manual ? edges[owner] | (bits & ~s.last[owner]) : bits & ~p.prev
    p.prev = bits
    if (!s.controllers && manual && s.offense !== p.team && edge & pass) {
      s.active[p.team] = p.id ^ 2
      edge = 0
    }
    return [bits, edge, manual]
  })
  s.last = held.slice()
  for (const p of s.players) if (!p.out) advancePlayer(s, p, ...inputs[p.id])
  separate(s)
  if (b.owner >= 0) {
    ballAt(s, s.players[b.owner])
    for (const p of s.players) challenge(s, p)
    if (practice && s.offense === 1) restart(s, 0, '扑救 · 再试一次')
  } else flight(s)
  if (s.stage === 'point') return
  const airborne = b.type === 'shot'
  if (!practice && !s.extra && s.left === 0 && !airborne) expire(s)
  if (s.stage === 'play' && s.hoop && !practice && s.clock === 0 && !airborne)
    restart(s, 1 - s.offense, '进攻超时 · 交换球权')
}
