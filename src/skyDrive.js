import { gearbox, driveGT, useNitro, spray, skidDistance, hitBarrier } from './gtDrive.js'
import {
  routes,
  gates,
  finishDistance,
  lapLength,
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
}
export const hz = 60
// Long enough for a throttled tab or a network retry, always bounded per sync.
export const historyTicks = hz * 12
export const raceLimit = 330000
export const finishWindow = 35000
const dt = 1 / hz
const { abs, cos, sin, exp, max, min, atan, floor } = Math
export function gridCar(index) {
  // A three-wide staggered grid, clear of the finish line and first pad.
  return {
    tick: 0,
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
  return c.distance < 0 ? c.distance : c.distance % lapLength
}
export function position(c) {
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
  const checkpoint = section(along(c))
  const lap = max(0, floor(c.distance / lapLength))
  const back = jump ? courseDistance(road, jump.s - 94) : along(c) - 9
  const limit = road.id ? road.entry + 0.1 : gates[checkpoint].s
  c.distance = min(c.distance, lap * lapLength + max(limit, back))
  c.recovery = 1.35
  c.speed = c.direction = c.lane = c.land = c.air = c.vy = c.rush = c.hit = 0
  hitBarrier(c.gear)
  c.resets++
}
function nextTick(c, mask) {
  const edge = mask & ~c.mask
  c.mask = mask
  if (c.recovery > 0) {
    c.recovery = max(0, c.recovery - dt)
    return
  }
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
  if (edge & buttons.nitro) useNitro(g, c.speed)
  if (edge & (buttons.spray | buttons.gas)) spray(g)
  const before = g.slip
  const lip = road.jumps.find((j) => d <= j.s && d > j.s - 1)
  const grade = c.air || d < 0 ? 0 : lip ? p.y - deck(road, d - 1).y : deck(road, d + 1).y - p.y
  const { speed, yaw } = driveGT(
    g,
    dt,
    c.speed,
    { KeyW: gas, Space: brake, ShiftLeft: !c.air && !!(mask & buttons.drift) },
    steer,
    false,
    -atan(grade),
  )
  if (!c.air) {
    c.speed = c.rush ? min(g.nitro ? 59 : 52, max(speed, c.speed + dt * 16)) : speed
  } else {
    // Preserve momentum in flight. Air steering can trim the landing,
    // but it cannot create drift charge, brake to a halt or skip a bend.
    c.speed = max(0, c.speed + (g.nitro ? 5 : -0.7) * dt)
  }
  const travel = c.speed * dt
  const steerYaw = yaw - (g.slip - before)
  c.direction = clamp(
    c.direction * exp(-dt * (c.air ? 1.75 : 3.45)) +
      steerYaw * (c.air ? 0.35 : 1) -
      p.curve * travel * (c.air ? 0.56 : 0.69),
    -0.86,
    0.86,
  )
  const forward = max(0, (cos(c.direction) * travel) / clamp(1 - p.curve * c.lane, 0.78, 1.24))
  const nextD = d + forward
  let lane = c.lane + sin(c.direction) * travel
  const left = leftAt(road, d)
  const limit = (lane > 0 ? left : widthAt(road, nextD)) - 1.18
  if (!c.air && abs(lane) > limit) {
    const j = Math.sign(lane)
    lane = limit * j
    if (c.hit <= 0 && j * c.direction > 0.092) {
      c.speed *= 0.67
      c.rush = 0
      c.hit = 0.5
      hitBarrier(g)
    }
    if (j * c.direction > 0) c.direction = 0
    c.speed *= exp(-dt * 1.13)
  } else if (!c.air) {
    skidDistance(g, travel)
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
    if (c.y < ground - 1.4 || (c.vy < 0 && c.y <= ground && !gap && abs(lane) > limit + 1.8)) {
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
      lane = clamp(lane, -limit, limit)
      g.window = 1.12
      g.sprays = max(g.sprays, 1)
    }
  }
  c.lane = lane
  const previous = c.distance
  c.distance += forward / road.scale
  const nextS = s + forward / road.scale
  if (!road.id) {
    for (const r of routes.slice(1)) {
      if (s < r.entry && nextS >= r.entry && lane >= splitLane) {
        c.road = r.id
        c.lane -= branchCentre
        c.cuts++
      }
    }
  } else if (nextS >= road.exit) {
    c.road = 0
    c.lane += branchCentre
  }
  // A finish or a gate can only be reached by traversing its preceding
  // ribbon. Both paths reunite before the next mandatory split.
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
export function rival(car, style) {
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
