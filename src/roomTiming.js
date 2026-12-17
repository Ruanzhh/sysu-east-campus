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
export function nextDelay(hidden, group, active, elapsed) {
  const period = hidden ? 3600 : group === 1 ? 1300 : active ? activePeriod : 580
  return Math.max(12, period - elapsed)
}

// Limit both elapsed prediction time and distance so a fast car cannot jump
// across a street when packets are delayed.
export function leadDistance(speed, age, lag) {
  const seconds = Math.max(0, age) + lag / 1000
  return Math.sign(speed) * Math.min(9, Math.abs(speed) * Math.min(0.34, seconds))
}

export function snapshotLag(tick, remoteTick, oneWay = 0) {
  const age = tick - remoteTick
  return age >= 0 && age < 750 ? Math.min(240, age + oneWay) : 0
}
