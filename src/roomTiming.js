// Measure the full sync path (including browser scheduling and the database).
// Never compare browser wall clocks with Worker timestamps.
export function roomTiming() {
  const samples = []
  return (elapsed, serverMs = 0) => {
    const rtt = Math.round(elapsed)
    samples.push(rtt)
    if (samples.length > 10) samples.shift()
    const mean = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length)
    const peak = Math.max(...samples)
    return {
      rtt,
      mean,
      peak,
      oneWay: Math.min(180, Math.max(0, rtt - serverMs) / 2),
      // Retain only the latest input, even when another request is in flight.
      attackWindow: Math.min(950, Math.max(450, peak + 120)),
    }
  }
}

export const activePeriod = 120
export function nextDelay(hidden, group, active, elapsed, socket = false, realtime = false) {
  // While the socket is carrying motion, only combat/race rules need fast
  // authoritative ticks. Explicit actions and roster changes wake immediately.
  let period
  if (hidden) period = 3600
  else if (group === 1) period = socket && !realtime ? 2600 : 1300
  else if (socket) period = realtime ? activePeriod : active ? 850 : 1300
  else period = active ? activePeriod : 580
  return Math.max(12, period - elapsed)
}

// Limit both elapsed prediction time and distance so a fast car cannot jump
// across a street when packets are delayed.
export function leadDistance(speed, age, lag, metres = 9) {
  const limit = Math.min(0.26, metres / Math.max(1, Math.abs(speed)))
  // Reserve a packet interval for motion between arrivals. Spending the
  // whole distance budget on ping alone makes a fast vehicle stop at 20 Hz.
  const transit = Math.min(lag / 1000, Math.max(0, limit - 0.055))
  return speed * Math.min(limit, transit + Math.max(0, age))
}

export function snapshotLag(tick, remoteTick, oneWay = 0) {
  const age = tick - remoteTick
  return age >= 0 && age < 750 ? Math.min(240, age + oneWay) : 0
}
