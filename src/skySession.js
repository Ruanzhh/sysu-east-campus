import { buttons, gridCar, hz, historyTicks, raceLimit, rival, stepCar } from './skyDrive.js'

export function practice(now, track = 'sky') {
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
  const through = run.edges[18]?.[0] ?? run.mine.car.tick
  return { cmd: 'drive', id: run.id, keys, through }
}
function botTo(d, tick) {
  while (d.car.tick < tick && !d.car.finish) stepCar(d.car, rival(d.car, d.seat - 1))
}
// Two real taps can arrive between adjacent render frames. Keep one extra
// spray locally and replay a key-up between them. Only 8-bit masks go on
// the wire, so holding X can never manufacture a second input.
const extraSpray = 1 << 8
export function queueTap(taps, pressed) {
  return taps | pressed | (taps & pressed & buttons.spray ? extraSpray : 0)
}
export function advance(run, now, mask, tap = 0) {
  if (run.done) return
  const end = ticks(Math.min(run.limit, now - run.start))
  const mine = run.mine.car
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
      tap = release ? tap & (buttons.spray | extraSpray) : tap & extraSpray ? buttons.spray : 0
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
