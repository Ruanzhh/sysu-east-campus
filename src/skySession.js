import { buttons, gridCar, hz, historyTicks, raceLimit, rival, stepCar } from './skyDrive.js'
import { startBattle, stepBattle, skipBattle, botInput } from './skyItems.js'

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

// Blend the room's monotonic stopwatch estimate, never the finishing times.
// Rebuild the predicted local car from the last confirmed state and the
// still-unacknowledged button edges (including short taps within one RTT).
export function reconcile(run, packet, me, now, oneWay) {
  const { id, drivers, limit, elapsed } = packet
  const estimate = now - elapsed - oneWay
  if (run?.id !== id) run = { start: estimate, edges: [] }
  const error = estimate - run.start
  run.start += Math.abs(error) > 420 ? error : error * 0.18
  const mine = drivers.find((d) => d.id === me)
  const car = mine.car
  if (packet.battle) {
    const end = run.battle?.tick || 0
    const battle = packet.battle,
      done = packet.phase === 'result'
    run.edges = run.edges.filter(([t]) => t >= battle.tick)
    Object.assign(run, { id, drivers, me, mine, limit, done, battle })
    if (!done) {
      if (end - battle.tick > historyTicks) skipBattle(battle, drivers, end - historyTicks)
      let i = 0,
        key = car.mask
      while (battle.tick < end) {
        while (run.edges[i]?.[0] <= battle.tick) key = run.edges[i++][1]
        stepBattle(
          battle,
          drivers,
          drivers.map((d) => (d === mine ? key : d.car.mask)),
        )
      }
    }
    return run
  }
  const done = packet.phase === 'result'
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
  for (const d of drivers) d.snapshot = d.car.tick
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
      const release = tap & mine.mask & (buttons.spray | buttons.item1 | buttons.item2)
      const input = (mask | (tap & 1023)) & ~release
      if (run.id && !mine.finish && !run.mine.out && (resuming || input !== mine.mask))
        run.edges.push([battle.tick, input])
      resuming = false
      stepBattle(
        battle,
        drivers,
        drivers.map((d) =>
          d === run.mine ? input : run.id ? d.car.mask : botInput(battle, drivers, d),
        ),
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
    } else {
      const next = Math.min(end, d.snapshot + Math.ceil(hz * 0.38))
      while (d.car.tick < next && !d.car.finish) stepCar(d.car, d.car.mask)
    }
  }
  if (!run.id && (mine.finish || end >= ticks(run.limit))) {
    for (const d of run.drivers) d.out = !d.car.finish
    run.done = true
  }
  return tap
}
