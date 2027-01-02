// Shared item-race simulation. Distances are measured along the main ribbon,
// including for cars on a shortcut. Effects only use 60 Hz race ticks.
import { course, courseDistance, gapAt, leftAt, widthAt, clamp } from './skyTrack.js'
import { buttons, hz, position, stepCar, order, rival, loseControl } from './skyDrive.js'

export const items = {
  peel: '香蕉皮',
  missile: '追踪导弹',
  shield: '护盾',
  magnet: '磁铁',
  turbo: '涡轮',
  pulse: '脉冲',
}
export const slotKeys = [buttons.item1, buttons.item2]
export const pulseRange = 28
export const peelRadius = 2.15
export const shieldTime = 150
export const spinTime = 39
export const launchTime = 51
export const pulseTime = 32
const supplyCache = new Map()

// Place crates away from jumps, landings, narrowing gates and fork seams.
// Each row is personal. One driver crossing it never deletes a rival's box.
export function supplies(track) {
  if (supplyCache.has(track)) return supplyCache.get(track)
  const { routes } = course(track)
  const main =
    track === 'wind'
      ? [
          54, 128, 192, 345, 431, 650, 781, 932, 1095, 1222, 1332, 1553, 1636, 1747, 1957, 2105, 2232,
          2481, 2630, 2798, 3003, 3091, 3208, 3330, 3492, 3618, 3740, 3872,
        ]
      : track === 'campus'
        ? [
            54, 185, 303, 421, 571, 659, 792, 909, 1031, 1150, 1259, 1366, 1509, 1627, 1822, 1922, 2175,
            2317, 2472, 2691, 2850,
          ]
        : track === 'river'
          ? [
              54, 222, 372, 558, 763, 941, 1234, 1412, 1557, 1695, 1889, 2058, 2175, 2312, 2452, 2615,
              2820, 3029, 3158,
            ]
          : [
              22, 246, 425, 562, 692, 958, 1112, 1270, 1460, 1608, 1758, 2022, 2187, 2361, 2520, 2690,
              2886, 3060, 3227,
            ]
  const sides =
    track === 'wind'
      ? [[42], [47], [149], [94]]
      : track === 'campus'
        ? [[151], [46]]
        : track === 'river'
          ? [[190]]
          : [
              [62, 294],
              [87, 395],
            ]
  const rows = routes.map((road, i) =>
    (i ? sides[i - 1] : main).map((d, index) => {
      const side = track === 'campus' ? 4.15 : track === 'river' || track === 'wind' ? 5.25 : 6.25
      const lanes = i ? [0] : [side, 0, -side]
      return { d, s: courseDistance(road, d), lanes, index }
    }),
  )
  supplyCache.set(track, rows)
  return rows
}

export function startBattle(drivers, seed) {
  for (const { car } of drivers) {
    car.kit = {
      slots: [null, null],
      passed: -1,
      picked: 0,
      used: 0,
      hits: 0,
      blocks: 0,
      shield: 0,
      safe: 0,
      stun: 0,
      drag: 0,
      boost: 0,
      pulse: 0,
      pull: 0,
      event: null,
    }
  }
  return { tick: 0, seed: seed >>> 0, peels: [], shots: [] }
}

export function skipBattle(battle, drivers, tick) {
  battle.tick = tick
  for (const d of drivers) if (!d.out && !d.car.finish) d.car.tick = tick
  battle.shots = battle.shots.filter((s) => s.end >= tick)
  battle.peels = battle.peels.filter((p) => p.end >= tick)
}

// Keep the original input timestamps for retransmission. A press that missed
// the shared tick still gets its own tick, including its following release.
export function queueBattleKey(keys, tick, at, mask, ceiling = Infinity) {
  const when = Math.max(tick, at, (keys.at(-1)?.[0] ?? -1) + 1)
  if (when > ceiling) return false
  keys.push([when, mask])
  return true
}

export function battleMask({ keys, car }, tick, fallback = car.mask) {
  let mask = fallback
  while (keys?.length && keys[0][0] <= tick) mask = keys.shift()[1]
  return mask
}

export function nextBox(c) {
  const lap = Math.max(0, Math.floor(c.distance / course(c.track).lapLength)) * course(c.track).lapLength
  const row = supplies(c.track)[c.road].find((box) => lap + box.s > Math.max(c.kit.passed, c.distance))
  return row && { row, at: lap + row.s }
}

// A visible choice on the grid. Later rows contain mystery crates. The
// same race seed, seat, lane and lap give the same draw during reconciliation.
export const opening = ['peel', 'missile', 'shield']
function draw(battle, drivers, driver, box, lane) {
  const c = driver.car
  if (box.at === box.row.s && !c.road && !box.row.index) return opening[lane]
  const ahead = drivers.filter((d) => d !== driver && !d.out && order(d, driver) < 0)
  const pool = !ahead.length
    ? ['peel', 'peel', 'shield', 'pulse', 'turbo']
    : ahead.some((d) => d.car.distance - c.distance > 90)
      ? ['turbo', 'turbo', 'magnet', 'magnet', 'missile', 'missile', 'shield']
      : ['missile', 'missile', 'peel', 'magnet', 'turbo', 'shield', 'pulse']
  const available = pool.filter(
    (kind) =>
      !c.kit.slots.includes(kind) &&
      (!['missile', 'magnet'].includes(kind) ||
        !c.kit.slots.some((x) => x === 'magnet' || x === 'missile')),
  )
  let x = battle.seed ^ Math.imul((driver.seat + 1) * 7 + lane, 0x85ebca6b) ^ Math.floor(box.at * 100)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  return available[((x ^ (x >>> 16)) >>> 0) % available.length]
}

function event(d, kind, other) {
  d.car.kit.event = { kind, at: d.car.tick, other: other?.seat }
}

function collect(battle, drivers, driver, box) {
  const c = driver.car,
    k = c.kit
  if (!box || c.distance < box.at) return
  k.passed = box.at
  if (c.air || c.recovery || c.finish || k.stun > c.tick) return
  const lane = box.row.lanes.findIndex((x) => Math.abs(c.lane - x) <= 2.32)
  if (lane < 0) return
  const slot = k.slots.indexOf(null)
  if (slot < 0) return
  const item = draw(battle, drivers, driver, box, lane)
  k.slots[slot] = item
  k.picked++
  event(driver, item)
}

function racing(d) {
  return d && !d.out && !d.car.finish && !d.car.recovery
}

export function targetOf(drivers, driver) {
  let first
  for (const d of drivers) {
    if (!racing(d) || d === driver || order(d, driver) >= 0) continue
    if (!first || order(d, first) > 0) first = d
  }
  return first
}

export function incoming(battle, seat) {
  let next
  for (const s of battle.shots) if (s.to === seat && (!next || s.end < next.end)) next = s
  return next
}

export function hazardAhead(battle, d, range = 52) {
  const c = d.car
  const scale = course(c.track).routes[c.road].scale
  let next
  for (const p of battle.peels) {
    const delta = (p.at - c.distance) * scale
    if (
      p.owner === d.seat ||
      p.road !== c.road ||
      delta < 0 ||
      delta > range ||
      Math.abs(p.lane - c.lane) > peelRadius + 0.6
    )
      continue
    if (!next || next.at > p.at) next = p
  }
  return next
}

function hit(source, d, kind, tick) {
  const c = d.car,
    k = c.kit
  if (!racing(d) || c.air || k.safe > tick) return false
  if (k.shield > tick) {
    k.shield = 0
    k.blocks++
    event(d, 'blocked', source)
    event(source, 'deflected', d)
    return false
  }
  k.safe = tick + hz * 2
  if (kind === 'magnet') {
    k.drag = tick + 87
    c.speed *= 0.79
  } else {
    k.stun = tick + (kind === 'missile' ? launchTime : spinTime)
    k.impact = kind
    k.boost = k.pull = 0
    loseControl(c)
  }
  source.car.kit.hits++
  event(d, 'struck', source)
  event(source, 'hit', d)
  return true
}
function use(battle, drivers, driver, slot) {
  const c = driver.car,
    k = c.kit
  const kind = k.slots[slot],
    now = battle.tick
  if (!kind || k.stun > now) return
  if (kind === 'shield') {
    if (k.shield > now) return
    k.shield = now + shieldTime
    event(driver, 'guard')
  } else if (kind === 'peel') {
    const { road, d } = position(c)
    const back = d - 3.5
    if (c.air || back < 0 || gapAt(road, back)) {
      event(driver, 'noRoad')
      return
    }
    const lane = clamp(c.lane, 1 - widthAt(road, back), leftAt(road, back) - 1)
    battle.peels.push({
      owner: driver.seat,
      road: c.road,
      at: c.distance - 3.5 / road.scale,
      lane,
      end: now + hz * 18,
    })
    event(driver, 'drop')
  } else if (kind === 'turbo') {
    k.boost = now + 129
    event(driver, 'rush')
  } else if (kind === 'pulse') {
    k.pulse = now + pulseTime
    const near = (road, at) =>
      road === c.road && Math.abs(at - c.distance) * course(c.track).routes[road].scale <= pulseRange
    battle.peels = battle.peels.filter((p) => !near(p.road, p.at))
    event(driver, 'wave')
    for (const d of drivers) {
      if (d !== driver && near(d.car.road, d.car.distance)) hit(driver, d, kind, now)
    }
  } else {
    const target = targetOf(drivers, driver)
    if (!target) {
      event(driver, 'noTarget')
      return
    }
    const distance = target.car.distance - c.distance
    if (kind === 'missile') {
      const flight = clamp(73 + Math.round(distance * 0.48), 73, 210)
      battle.shots.push({
        owner: driver.seat,
        to: target.seat,
        start: now,
        end: now + flight,
        at: c.distance,
        lane: c.lane,
        road: c.road,
      })
      event(driver, 'locked', target)
    } else {
      if (target.car.air || target.car.kit.safe > now) {
        event(driver, 'protected', target)
        return
      }
      if (hit(driver, target, kind, now)) {
        k.pull = now + 87
        k.to = target.seat
        event(driver, 'pull', target)
      }
    }
  }
  k.slots[slot] = null
  k.used++
}

function move(c, mask, tick) {
  const k = c.kit
  if (k.stun > tick && !(mask & buttons.recover)) {
    // Keep rolling and preserve the true held keys. A button held at impact
    // cannot fire again when the stun expires.
    stepCar(c, 0)
    c.mask = mask
    return
  }
  if (!c.recovery && !(mask & buttons.brake) && !c.air) {
    if (k.boost > tick || k.pull > tick) {
      const speed = k.boost > tick ? 51 : 44
      c.speed += clamp(speed - c.speed, 0, 38 / hz)
    }
    if (k.drag > tick) c.speed *= 0.978
  }
  const resets = c.resets
  stepCar(c, mask)
  if (c.resets !== resets) {
    k.stun = k.shield = k.drag = k.boost = k.pull = 0
    k.safe = tick + hz * 1.75
    k.event = null
  }
}

// All cars run on one tick. Resolve defence first even if the two inputs
// arrived in different packets, then move every car and sweep for contacts.
export function stepBattle(battle, drivers, masks) {
  const t = battle.tick
  if (battle.peels.length && drivers.some((d) => d.out)) {
    battle.peels = battle.peels.filter((p) => !drivers.some((d) => d.seat === p.owner && d.out))
  }
  for (const defend of [true, false]) {
    for (let i = 0; i < drivers.length; i++) {
      const driver = drivers[i],
        c = driver.car
      const edge = masks[i] & ~c.mask
      if (!racing(driver) || !(edge & (buttons.item1 | buttons.item2)) || edge & buttons.recover)
        continue
      for (let j = 0; j < 2; j++) {
        if (edge & slotKeys[j] && (c.kit.slots[j] === 'shield') === defend)
          use(battle, drivers, driver, j)
      }
    }
  }
  for (let i = 0; i < drivers.length; i++) {
    const driver = drivers[i],
      c = driver.car
    if (driver.out || c.finish) continue
    const before = c.distance,
      road = c.road
    const box = nextBox(c)
    move(c, masks[i], t)
    collect(battle, drivers, driver, box)
    if (!racing(driver) || c.air || before > c.distance || c.kit.safe > t) continue
    for (const p of battle.peels) {
      if (
        p.end <= t ||
        p.owner === driver.seat ||
        p.road !== road ||
        before > p.at + 1.2 ||
        c.distance < p.at - 1.2
      )
        continue
      if (Math.abs(c.lane - p.lane) > peelRadius) continue
      p.end = t
      const source = drivers.find((d) => d.seat === p.owner)
      if (source && !source.out) hit(source, driver, 'peel', t)
      break
    }
  }
  if (battle.peels.length) battle.peels = battle.peels.filter((p) => p.end > t)
  if (battle.shots.length)
    battle.shots = battle.shots.filter((s) => {
      const owner = drivers.find((d) => d.seat === s.owner),
        target = drivers.find((d) => d.seat === s.to)
      if (!owner || owner.out || !racing(target)) return false
      if (s.end > t) return true
      if (!hit(owner, target, 'missile', t) && (target.car.air || target.car.kit.safe > t))
        event(owner, 'evaded', target)
      return false
    })
  battle.tick++
}

// The bots only issue ordinary button presses, with time to react and a
// distinct preference for saving a shield, setting traps or chasing a rival.
export function botInput(battle, drivers, driver) {
  const c = driver.car,
    k = c.kit,
    t = battle.tick
  if (c.finish || driver.out) return 0
  const mask = rival(c, driver.seat - 1) & 255
  if (c.distance < supplies(c.track)[0][0].s)
    return mask & ~(buttons.left | buttons.right | buttons.drift)
  if (t % 8 || c.recovery || k.stun > t) return mask
  const shot = incoming(battle, driver.seat)
  const danger =
    (shot && shot.end - t < 54 && shot.end >= k.safe) || (k.safe <= t && hazardAhead(battle, driver, 22))
  if (danger && k.slots.includes('shield') && k.shield <= t)
    return mask | slotKeys[k.slots.indexOf('shield')]
  if ((k.event && t - k.event.at < 26 + driver.seat * 5) || c.air) return mask
  for (let j = 0; j < 2; j++) {
    const item = k.slots[j]
    if (!item) continue
    // Don't leave a trap on the run-up to the compulsory first jump.
    if (item === 'peel' && c.track === 'sky' && c.distance < 180) continue
    if (item === 'shield' && (!k.slots[1 - j] || k.shield > t)) continue
    if (item === 'magnet' || item === 'missile') {
      const ahead = targetOf(drivers, driver)
      if (!ahead || ahead.car.kit.safe > t || ahead.car.kit.shield > t || incoming(battle, ahead.seat))
        continue
    }
    if (
      item === 'pulse' &&
      !drivers.some(
        (d) =>
          d !== driver &&
          racing(d) &&
          d.car.road === c.road &&
          Math.abs(d.car.distance - c.distance) < pulseRange,
      ) &&
      !k.slots[1 - j]
    )
      continue
    if (item === 'turbo' && (c.gear.drift || k.boost > t || c.rush)) continue
    return mask | slotKeys[j]
  }
  return mask
}
