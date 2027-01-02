import { buttons, gridCar, hz, historyTicks, raceLimit, rival, stepCar } from './skyDrive.js'
import { battleMask, queueBattleKey, startBattle, stepBattle, skipBattle, botInput } from './skyItems.js'

export function practice(now, track = 'sky', items = false, seed = Math.random() * 2 ** 32) {
  const drivers = ['你', '赤道风', '榕叶', '飞鱼'].map((name, seat) => ({
    id: String(seat),
    name,
    seat,
    car: gridCar(seat, track),
    out: false,
  }))
  return {
    id: null,
    me: '0',
    mine: drivers[0],
    battle: items ? startBattle(drivers, seed) : null,
    drivers,
    start: now + 3200,
    limit: raceLimit,
    done: false,
  }
}
const ticks = (ms) => Math.max(0, Math.floor((ms * hz) / 1000))
const correctionMs = 160

// Apply small corrections to the rendered pose only. Input, hit tests and
// standings always use the replayed car, even on the very first frame.
export function displayCar({ car, correction }, elapsed) {
  if (!correction || car.air || car.recovery || car.finish || car.road !== correction.road) return car
  const left = Math.min(1, (correction.until - elapsed) / correctionMs)
  if (left <= 0) return car
  return {
    ...car,
    distance: car.distance + correction.distance * left,
    lane: car.lane + correction.lane * left,
    direction: car.direction + correction.direction * left,
  }
}

function smooth(driver, old, elapsed) {
  const c = driver.car
  if (!old || old.car.tick !== c.tick || old.car.road !== c.road || old.car.resets !== c.resets) return
  if (c.air || c.recovery || c.finish || old.car.air || old.car.recovery) return
  if (c.distance === old.car.distance && c.lane === old.car.lane && c.direction === old.car.direction) {
    if (old.correction?.until > elapsed) driver.correction = old.correction
    return
  }
  const previous = displayCar(old, elapsed)
  const distance = previous.distance - c.distance
  const lane = previous.lane - c.lane
  const direction = previous.direction - c.direction
  // Large corrections may cross a fork or a barrier and must snap.
  const delta = Math.hypot(distance, lane, direction)
  if (delta > 0.001 && delta < 6)
    driver.correction = { road: c.road, distance, lane, direction, until: elapsed + correctionMs }
}

// Use the best countdown sample. Once driving, a delayed response cannot
// move the start line in time and make the local physics wait for the network.
export function reconcile(run, packet, me, now, age = 0) {
  const { id, drivers, limit, elapsed } = packet
  const done = packet.phase === 'result'
  const estimate = now - elapsed - age
  if (run?.id !== id) run = { start: estimate, age, edges: [] }
  else {
    // An item push can overtake the receiver's in-flight room response.
    const stale = elapsed < run.elapsed || drivers.some((d, i) => d.through < run.drivers[i]?.through)
    if (run.done || (!done && stale)) return run
    if ((now + 200 < run.start && age < run.age) || elapsed > now - run.start + 1000) {
      // Some platforms suspend the monotonic clock during system sleep.
      run.start = estimate
      run.age = age
    }
  }
  run.elapsed = elapsed
  const mine = drivers.find((d) => d.id === me)
  const car = mine.car
  if (packet.battle) {
    const end = run.battle?.tick || 0
    const battle = packet.battle
    // A stalled seat can trail the shared tick. Only a receipt for our own
    // input stream can retire taps. Older referees only send the shared tick.
    const received = mine.through ?? battle.tick
    run.edges = run.edges.filter(([t]) => t >= received)
    if (!done) {
      if (end - battle.tick > historyTicks) skipBattle(battle, drivers, end - historyTicks)
      mine.keys ??= []
      for (const [at, mask] of run.edges) queueBattleKey(mine.keys, battle.tick, at, mask)
      while (battle.tick < end) {
        stepBattle(
          battle,
          drivers,
          drivers.map((d) => battleMask(d, battle.tick)),
        )
      }
      drivers.forEach((d, i) => smooth(d, run.drivers?.[i], now - run.start))
    }
    Object.assign(run, { id, drivers, me, mine, limit, done, battle })
    return run
  }
  const last = run.mine?.car.tick || 0
  run.edges = run.edges.filter((e) => e[0] >= car.tick)
  if (!done && !mine.out && !car.finish) {
    const end = last
    car.tick = Math.max(car.tick, last - historyTicks)
    const keys = run.edges
    let i = 0,
      mask = car.mask
    while (car.tick < end && !car.finish) {
      while (keys[i]?.[0] <= car.tick) mask = keys[i++][1]
      stepCar(car, mask)
    }
  }
  for (const [i, d] of drivers.entries()) {
    if (d === mine || d.out || done) continue
    const old = run.drivers?.[i]
    d.snapshot = d.car.tick
    // Budget a return trip for a moving rival. Repeated snapshots of a
    // disconnected seat must never extend this horizon.
    const horizon =
      Math.max(ticks(now - run.start), d.snapshot) + Math.ceil((Math.max(380, age * 2 + 50) * hz) / 1000)
    d.until = old?.snapshot === d.snapshot ? old.until : Math.min(d.snapshot + 1.5 * hz, horizon)
    if (old) {
      predictRival(d, old.car.tick)
      smooth(d, old, now - run.start)
    }
  }
  Object.assign(run, { id, drivers, me, mine, limit, done })
  return run
}
export function command(run) {
  const keys = run.edges.slice(0, 18)
  const through = run.edges[18]?.[0] ?? run.battle?.tick ?? run.mine.car.tick
  return { cmd: 'drive', id: run.id, keys, through }
}
function botTo(d, tick) {
  while (d.car.tick < tick && !d.car.finish) stepCar(d.car, rival(d.car, d.seat - 1))
}
function predictRival(d, tick) {
  const end = Math.min(tick, d.until)
  while (d.car.tick < end && !d.car.finish) stepCar(d.car, d.car.mask)
}
// Two real taps can arrive between adjacent render frames. Keep one extra
// spray locally and replay a key-up between them. The extra bit is never
// sent, including with the two additional item buttons.
const extraSpray = 1 << 10
export function queueTap(taps, pressed) {
  return taps | pressed | (taps & pressed & buttons.spray ? extraSpray : 0)
}
function nextTap(tap, release) {
  let next = release
  if (tap & extraSpray) next |= release & buttons.spray ? extraSpray : buttons.spray
  return next
}
export function advance(run, now, mask, tap = 0) {
  if (run.done) return 0
  const end = ticks(Math.min(run.limit, now - run.start))
  const mine = run.mine.car
  if (run.battle) {
    const { battle, drivers } = run
    const limit = ticks(run.limit)
    let resuming = run.id && end - battle.tick > historyTicks
    if (resuming) {
      skipBattle(battle, drivers, end - historyTicks)
      run.edges = run.edges.filter(([at]) => at >= battle.tick)
    }
    while (battle.tick < end) {
      const queued = run.mine.keys
      const previous = queued?.at(-1)?.[1] ?? mine.mask
      const release = tap & previous & (buttons.spray | buttons.item1 | buttons.item2)
      const input = (mask | (tap & 1023)) & ~release
      if (run.id && !mine.finish && !run.mine.out && (resuming || input !== previous)) {
        run.edges.push([battle.tick, input])
        if (queued.length) queueBattleKey(queued, battle.tick, battle.tick, input)
      }
      resuming = false
      stepBattle(
        battle,
        drivers,
        drivers.map((d) => {
          if (d === run.mine && !queued?.length) return input
          return run.id ? battleMask(d, battle.tick) : botInput(battle, drivers, d)
        }),
      )
      tap = nextTap(tap, release)
    }
    if (!run.id && (mine.finish || end >= limit)) {
      while (battle.tick < limit && drivers.some((d) => !d.car.finish)) {
        stepBattle(
          battle,
          drivers,
          drivers.map((d) => (d.car.finish ? 0 : botInput(battle, drivers, d))),
        )
      }
      for (const d of drivers) d.out = !d.car.finish
      run.done = true
    }
    return tap
  }
  if (!run.mine.out && !mine.finish) {
    let resuming = run.id && end - mine.tick > historyTicks
    if (resuming) {
      mine.tick = end - historyTicks
      // Drop unacknowledged history that the referee can no longer replay.
      run.edges = run.edges.filter(([at]) => at >= mine.tick)
    }
    while (mine.tick < end && !mine.finish) {
      const release = tap & mine.mask & buttons.spray
      const input = (mask | (tap & 255)) & ~release
      if (run.id && (resuming || input !== mine.mask)) run.edges.push([mine.tick, input])
      resuming = false
      stepCar(mine, input)
      tap = nextTap(tap, release)
    }
  }
  for (const d of run.drivers) {
    if (d === run.mine || d.out) continue
    if (!run.id) {
      // A solo driver never has to wait for the remaining bots to finish.
      botTo(d, mine.finish ? ticks(run.limit) : end)
    } else predictRival(d, end)
  }
  if (!run.id && (mine.finish || end >= ticks(run.limit))) {
    for (const d of run.drivers) d.out = !d.car.finish
    run.done = true
  }
  return tap
}
