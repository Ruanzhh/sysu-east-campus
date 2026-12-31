import { gearbox, driveGT, useNitro, spray, skidDistance, hitBarrier } from './gtDrive.js'
import {
  course,
  upcoming,
  insideLine,
  localMetres,
  courseDistance,
  deck,
  gapAt,
  widthAt,
  section,
  clamp,
  splitLane,
  branchCentre,
  leftAt,
} from './skyTrack.js'

// A run is a stream of button masks, at 60 Hz on client and referee alike.
// Only the referee can generate distances, landings, lap times and finishes.
export const buttons = {
  gas: 1,
  brake: 2,
  left: 4,
  right: 8,
  drift: 16,
  nitro: 32,
  spray: 64,
  recover: 128,
  item1: 256,
  item2: 512,
}
export const hz = 60
// Long enough for a throttled tab or a network retry, always bounded per sync.
export const historyTicks = hz * 12
export const raceLimit = 330000
export const finishWindow = 35000
const dt = 1 / hz
const { abs, cos, sin, exp, max, min, atan, floor } = Math
export function gridCar(index, track = 'sky') {
  // A three-wide staggered grid, clear of the finish line and first pad.
  return {
    tick: 0,
    track,
    line: course(track).routes[0].bends
      ? {
          last: -1,
          clip: 0,
          clean: 0,
          perfect: 0,
          chain: 0,
          longest: 0,
          twins: 0,
          twin: false,
          flash: 0,
          tight: false,
        }
      : null,
    distance: -6 * floor(index / 3),
    lane: [0, 4.4, -4.4][index % 3],
    direction: 0,
    speed: 0,
    road: 0,
    gear: gearbox(),
    mask: 0,
    air: 0,
    y: 0,
    vy: 0,
    land: 0,
    rush: 0,
    hit: 0,
    recovery: 0,
    launches: 0,
    pads: 0,
    cuts: 0,
    resets: 0,
    splits: [],
    times: [],
    finish: 0,
  }
}
export function along(c) {
  return c.distance < 0 ? c.distance : c.distance % course(c.track).lapLength
}
export function position(c) {
  const { routes, lapLength } = course(c.track)
  const road = routes[c.road],
    s = along(c)
  const d = localMetres(road, s)
  return { road, s, d, p: d < 0 ? deck(routes[0], lapLength + d) : deck(road, d) }
}
// All clients can reproduce the pose from the race clock and local road geometry.
// This is cosmetic only. A low frame rate or a late snapshot cannot delay touchdown.
export function raceJoints(c, elapsed, { road, d, p }, celebrate = false) {
  if (elapsed === null || c.finish) return { rise: 1, wing: 0, dance: celebrate || c.finish ? 1 : 0 }
  if (elapsed < 0) return { rise: min(1, -elapsed / 1100), wing: 0, dance: 0 }
  let wing = 0
  if (c.air) {
    const above = c.y - (p.y + c.lane * p.bank)
    wing = c.vy >= 0 ? 1 : clamp(above / 7, 0, 1)
  } else if (!c.recovery) {
    const ramp = road.jumps.find((j) => d <= j.s && d > j.s - j.run)
    if (ramp) wing = 1 - (ramp.s - d) / ramp.run
  }
  return { rise: 0, wing, dance: 0 }
}
export function order(a, b) {
  const x = a.car,
    y = b.car
  if (!!x.finish !== !!y.finish) return x.finish ? -1 : 1
  if (x.finish) return x.finish - y.finish || a.seat - b.seat
  return Number(!!a.out) - Number(!!b.out) || y.distance - x.distance || a.seat - b.seat
}
// A reset never grants progress. Failed jumps return far enough back to
// accelerate and use the pad again. Recovery consumes race time.
function reset(c, road, jump) {
  const { gates, lapLength } = course(c.track)
  const checkpoint = section(along(c), gates)
  spoil(c)
  const lap = max(0, floor(c.distance / lapLength))
  const retryFork = road.id && c.line
  if (retryFork && road.wind) c.retryFork = road.id
  if (retryFork) c.road = 0
  const back = retryFork ? road.entry - 51 : jump ? courseDistance(road, jump.s - 94) : along(c) - 9
  // A timing line can be in mid-flight or inside the lake shortcut. Keep
  // its first split, but always retry from solid ground before the obstacle.
  const limit = road.id && !retryFork ? road.entry + 0.1 : retryFork || jump ? 0 : gates[checkpoint].s
  c.distance = min(c.distance, lap * lapLength + max(limit, back))
  c.recovery = 1.35
  c.speed = c.direction = c.lane = c.land = c.air = c.vy = c.rush = c.hit = 0
  hitBarrier(c.gear)
  c.resets++
}
// The river course has no automatic apex steering. Grip is limited by
// lateral acceleration, a slide trades top speed for a tighter turning circle.
// Feathering the steering while holding Shift opens the radius again.
function riverMotion(c, steer, gas, grade, speed) {
  const g = c.gear
  if (g.drift && gas && !c.rush) {
    const cruise = 29 + (g.nitro ? 5 : 0) + (g.boost ? 3 : 0) - grade * 20
    speed = c.speed + clamp(cruise - c.speed, -15 * dt, 10 * dt)
  }
  const grip = min(speed / 16.5, 20 / max(1, speed))
  const spin = g.drift ? g.drift * min(1.76, speed / 20.5) * (steer ? 1 : 0.5) : g.steer * grip
  const yaw = spin * dt
  return { speed, yaw }
}

// A spin interrupts the drift and current boosts, but leaves earned tanks,
// gate history and the car's position on the road intact.
export function loseControl(c) {
  spoil(c)
  hitBarrier(c.gear)
  c.direction *= 0.24
  c.speed = min(13, c.speed * 0.42)
  c.rush = c.land = 0
}
function spoil(c) {
  if (!c.line) return
  const l = c.line
  l.chain = l.clip = l.flash = 0
}

// One judgement per physical apex, even after a reset. Require a sustained
// slide in the correct direction through the apex, followed by a release.
function scoreCorner(c, road, d, nextD, oldDir, wall) {
  const line = c.line
  const g = c.gear
  if (wall) spoil(c)
  if (c.air || (road.id && !road.bends)) return
  const index = road.bends.findIndex((b) => d >= b.start - 1 && d < b.end + 14)
  if (index < 0) {
    if (line.clip) spoil(c)
    return
  }
  const b = road.bends[index]
  const main = course(c.track).routes[0]
  const serial =
    (b.slot ?? (road.id ? main.bends.findIndex((b) => b.apex > road.entry) : index)) +
    floor(max(0, c.distance) / main.length) * main.bends.length
  if (wall) {
    if (d >= b.start) line.last = max(line.last, serial)
    return
  }
  if (d < b.apex && nextD >= b.apex && serial > line.last) {
    if (serial - line.last > 1 || line.clip) spoil(c)
    line.last = serial
    if (g.drift === b.sign && g.skid > 3.5 && c.speed >= 15 && c.hit <= 0) {
      line.clip = c.lane * b.sign >= insideLine ? 2 : 1
    } else spoil(c)
  }
  if (!line.clip || line.last !== serial || !oldDir || g.drift) return
  if (g.brake || d < b.apex + (b.end - b.apex) * 0.27 || c.speed < 14 || (!g.sprays && !g.boost)) {
    spoil(c)
    return
  }
  line.clean++
  line.chain++
  line.longest = max(line.longest, line.chain)
  line.flash = 1.4
  line.twin = false
  line.tight = line.clip === 2
  line.clip = 0
  if (line.tight) {
    line.perfect++
    g.charge = min(2, g.charge + 0.46)
    if (g.sprays === 2) g.window = 1.5
  }
}

function nextTick(c, mask) {
  const edge = mask & ~c.mask
  c.mask = mask
  if (c.recovery > 0) {
    c.recovery = max(0, c.recovery - dt)
    return
  }
  const { routes, gates, lapLength, finishDistance } = course(c.track)
  const { road, s, d, p } = position(c)
  if (edge & buttons.recover) {
    reset(
      c,
      road,
      road.jumps.find((j) => d > j.s - 22 && d < j.s + (c.air ? 175 : j.gap + 10)),
    )
    return
  }
  const gas = !!(mask & buttons.gas),
    brake = !!(mask & buttons.brake)
  const steer = Number(!!(mask & buttons.left)) - Number(!!(mask & buttons.right))
  const g = c.gear
  c.rush = brake ? 0 : max(0, c.rush - dt)
  c.land = max(0, c.land - dt)
  c.hit = max(0, c.hit - dt)
  const oldDir = g.drift
  if (c.line) c.line.flash = max(0, c.line.flash - dt)
  if (edge & buttons.nitro) useNitro(g, c.speed)
  if (edge & (buttons.spray | buttons.gas)) {
    const second = g.sprays === 1 && g.boost > 0
    if (spray(g) && second && c.line?.flash && !c.line.twin) {
      c.line.twins++
      c.line.twin = true
      if (c.line.tight) c.speed = min(52, c.speed + 4)
    }
  }
  const before = g.slip
  const lip = road.jumps.find((j) => d <= j.s && d > j.s - 1)
  const grade = c.air || d < 0 ? 0 : lip ? p.y - deck(road, d - 1).y : deck(road, d + 1).y - p.y
  let { speed, yaw } = driveGT(
    g,
    dt,
    c.speed,
    { KeyW: gas, Space: brake, ShiftLeft: !c.air && !!(mask & buttons.drift) },
    steer,
    false,
    -atan(grade),
  )
  if (c.line && !c.air) {
    const motion = riverMotion(c, steer, gas, grade, speed)
    speed = motion.speed
    yaw = motion.yaw
  }
  if (!c.air) {
    c.speed = c.rush ? min(g.nitro ? 59 : 52, max(speed, c.speed + dt * 16)) : speed
  } else {
    // Preserve momentum in flight. Air steering can trim the landing,
    // but it cannot create drift charge, brake to a halt or skip a bend.
    c.speed = max(0, c.speed + (g.nitro ? 5 : -0.7) * dt)
  }
  const travel = c.speed * dt
  const steerYaw = c.line && !c.air ? yaw : yaw - (g.slip - before)
  c.direction = clamp(
    c.direction * exp(-dt * (c.air ? 1.75 : 3.45)) +
      steerYaw * (c.air ? 0.35 : 1) -
      p.curve * travel * (c.air ? 0.56 : c.line ? 0.96 / clamp(1 - p.curve * c.lane, 0.76, 1.24) : 0.69),
    -0.86,
    0.86,
  )
  const inner = road.apron && d >= road.apron.start && d < road.apron.end
  const forward = max(
    0,
    (cos(c.direction) * travel) / clamp(1 - p.curve * c.lane, inner ? 0.64 : 0.78, 1.24),
  )
  const nextD = d + forward
  let lane = c.lane + sin(c.direction) * travel
  const left = leftAt(road, d) - 1.18
  const right = 1.18 - widthAt(road, road.street || road.wind ? d : nextD)
  const wall = !c.air && (lane > left || lane < right)
  if (wall) {
    const j = lane > left ? 1 : -1
    lane = clamp(lane, right, left)
    if (c.hit <= 0 && j * c.direction > 0.092) {
      c.speed *= 0.67
      c.rush = 0
      c.hit = 0.5
      hitBarrier(g)
    }
    if (j * c.direction > 0) c.direction = 0
    // Keep the impact penalty, but let a novice on the long descent pull
    // away from the rail once below the minimum speed for scoring a drift.
    const slowScrape = road.wind && gas && !brake && c.speed < 15
    c.speed *= exp(-dt * (c.line && !slowScrape ? 1.87 : 1.13))
  } else if (!c.air && (!c.line || g.drift * p.curve > 0)) {
    skidDistance(g, travel, c.line ? 44 : undefined)
  }
  const next = nextD < 0 ? deck(road, lapLength + nextD) : deck(road, nextD)
  const ground = next.y + lane * next.bank
  if (!c.air) {
    for (const pad of road.pads) {
      if (d < pad.s && nextD >= pad.s && abs(lane - pad.x) < pad.half) {
        c.rush = 1.7
        c.speed = max(42, c.speed)
        c.pads++
      }
    }
    const ramp = road.jumps.find((j) => d <= j.s && nextD > j.s)
    if (ramp) {
      c.y = deck(road, ramp.s).y
      c.vy = min(25, max(5, (c.speed * ramp.lift * 1.86) / ramp.run))
      c.air = 0.00001
      c.launches++
    }
  }
  if (c.air) {
    c.air += dt
    c.vy -= 26 * dt
    c.y += c.vy * dt
    const gap = gapAt(road, nextD)
    if (
      c.y < ground - 1.4 ||
      (c.vy < 0 && c.y <= ground && !gap && (lane > left + 1.8 || lane < right - 1.8))
    ) {
      reset(
        c,
        road,
        road.jumps.find((j) => d >= j.s - 1 && d < j.s + 170),
      )
      return
    }
    if (c.vy < 0 && !gap && c.y <= ground) {
      c.land = 0.51
      c.air = c.vy = 0
      lane = clamp(lane, right, left)
      g.window = 1.12
      g.sprays = max(g.sprays, 1)
    }
  }
  c.lane = lane
  if (c.line) {
    const clean = c.line.clean
    scoreCorner(c, road, d, nextD, oldDir, wall)
    // A partial slide still earns the normal recovery boost. Linking
    // two requires a clean release, including a tap queued on that frame.
    if (oldDir && !g.drift && clean === c.line.clean && !c.land)
      g.sprays = min(g.sprays, g.boost ? 0 : 1)
  }
  const previous = c.distance
  c.distance += forward / road.scale
  const nextS = s + forward / road.scale
  if (!road.id) {
    for (const r of routes.slice(1)) {
      if (r.id === c.retryFork && s < r.entry && nextS >= r.entry) c.retryFork = 0
      if (s < r.entry && nextS >= r.entry && lane * (r.side ?? 1) >= splitLane) {
        c.road = r.id
        c.lane -= r.centre ?? branchCentre
        if (!c.line) c.cuts++
      }
    }
  } else if (nextS >= road.exit) {
    c.road = 0
    c.lane += road.centre ?? branchCentre
    if (c.line) c.cuts++
  }
  // A finish or a gate can only be reached by traversing its preceding
  // ribbon. Intermediate splits use the same progress scale on both paths.
  const k = c.splits.length
  const end = floor(k / gates.length) * lapLength + (gates[(k + 1) % gates.length].s || lapLength)
  if (c.distance >= end) {
    const time = Math.round(((c.tick + (end - previous) / (c.distance - previous)) * 1000) / hz)
    c.splits.push(time)
    if (c.splits.length % gates.length === 0) {
      c.times.push(time - c.times.reduce((a, b) => a + b, 0))
      if (c.distance >= finishDistance) {
        c.finish = time
        c.distance = finishDistance
        c.speed = 0
        c.rush = c.air = 0
        hitBarrier(g)
      }
    }
  }
}
export function stepCar(c, mask) {
  if (!c.finish) {
    nextTick(c, mask)
    c.tick++
  }
}

// The practice rivals use the same accelerator, steering and drift inputs
// as a human. They never receive a distance or grip advantage.
function riverRival(c, style) {
  const { road, d } = position(c)
  // Leave an observable gap between decisions rather than steering on every frame.
  if (c.tick % 6) return c.mask
  const b = upcoming(road, d)
  let input = buttons.gas
  const v = c.speed
  const turn = b && d >= b.start - Math.max(4, v * (b.radius <= 21 ? 0.26 : 0.19))
  const want =
    turn && style < 2 && (style === 0 || b.radius < (road.wind ? 38 : 31) || (road.street && v > 32))
  const bend = deck(road, d + clamp(v * 0.16, 1, 7))
  const anticipate = b && b.start - d < 70
  const q = b ? (d - b.start) / (b.end - b.start) : 0
  let target = turn ? b.sign * (1.65 + 1.6 * Math.sin(q * Math.PI)) : anticipate ? -b.sign * 2.1 : 0
  const gate = road.chutes?.find((g) => d > g.s - 69 && d < g.s + 5)
  if (gate && !turn) target = gate.side * 4.45
  const cut = road.branches?.find(
    (r) => d <= r.entry && d > r.entry - (road.wind ? 46 : road.street ? 36 : 240),
  )
  if (cut) {
    const enter =
      style === 1 &&
      cut.id !== c.retryFork &&
      (!cut.jumps.length || (road.wind && cut.id === 1) || c.gear.charge >= 1)
    target = enter ? cut.centre : -2.5 * (cut.side ?? 1)
  }
  if (
    road.id &&
    road.jumps.length &&
    d > (road.street || road.wind ? 14 : 35) &&
    d < 75 &&
    (!road.wind || road.id === 3)
  )
    input |= buttons.nitro
  // The raft forks immediately after the left-hander. Unwind before the split.
  const releaseEarly = road.wind && cut?.id === 3 && target < 0 && q > 0.68
  if (road.street && c.air && b) target = b.sign * 1.35
  const delta = (target - c.lane) * 0.072 - c.direction + (bend.curve * v * 0.96) / 3.45
  if (cut?.side === -1 && style === 1 && d >= cut.entry - 31 && c.lane > cut.centre + 0.2)
    input |= buttons.right
  else if (want && !releaseEarly && q < 0.94 && (!c.gear.locked || c.gear.drift)) {
    input |= buttons.drift
    if (!c.gear.drift || delta * b.sign > 0.23) input |= b.sign > 0 ? buttons.left : buttons.right
  } else if (Math.abs(delta) > 0.04) input |= delta > 0 ? buttons.left : buttons.right
  if (c.gear.sprays && (!c.gear.boost || c.gear.boost < 0.33)) input |= buttons.spray
  if (style === 0 && v > 17 && c.gear.charge >= 1 && !c.rush && b && b.start - d > 58)
    input |= buttons.nitro
  return input
}
export function rival(car, style) {
  if (car.line) return riverRival(car, style)
  const { routes } = course(car.track)
  const { road, d, s } = position(car)
  const aiming = routes.find((r) => r.id && r.entry > s && r.entry - s < 105)
  const cut = aiming && ((style === 1 && aiming.id === 1) || style === 0)
  let target = (style - 1) * 1.3
  if (aiming) target = cut ? 5 : -2
  if (road.id) target = 0
  const pad = road.pads.find((a) => a.s > d && a.s - d < 75)
  if (pad) target = pad.x
  const curve = deck(road, d + clamp(car.speed * 0.46, 6, 21)).curve
  const corner = curve * car.speed
  const goal = clamp((target - car.lane) * 0.043, -0.29, 0.29)
  const delta = goal - car.direction + (corner * 0.69) / 3.45
  let k = buttons.gas
  if (abs(delta) > 0.041 + style * 0.014) k |= delta > 0 ? buttons.left : buttons.right
  if (!car.air && !car.rush && abs(corner) > 0.43 && delta * corner > 0) k |= buttons.drift
  if (car.gear.sprays) k |= buttons.spray
  if (car.speed > 21 && car.gear.charge >= 1 && abs(curve) < 0.007 && !car.rush && style < 2)
    k |= buttons.nitro
  return k
}
