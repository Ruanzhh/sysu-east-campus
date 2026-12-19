import { isHeli } from './flight.js'
import { leadDistance } from './roomTiming.js'
import { jumpHeight, jumpGravity } from './room-protocol.js'

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (x, bound) => Math.min(bound, Math.max(-bound, x))

// A track never edits the authoritative room pose. Each driver and remote
// player has their own interpolation clock.
export function motionTrack() {
  const frames = []
  let jitter = 0,
    lag = 0,
    cursor = -Infinity,
    snap = false
  function reset() {
    frames.length = 0
    cursor = -Infinity
    jitter = lag = 0
    snap = true
  }
  function push(pose, now, oneWay = 0, stamp, stream = false) {
    const [x, z, yaw, v, ride, level = 0] = pose
    const last = frames.at(-1)
    const elapsed = last && now - last.arrival
    if (last) {
      const p = last.pose
      if (
        ride !== p[4] ||
        pose[11] !== p[11] ||
        !!pose[10] !== !!p[10] ||
        (jumpHeight(p) == null && jumpHeight(pose) == null && Math.abs(level - (p[5] ?? 0)) > 0.54) ||
        Math.hypot(x - p[0], z - p[1]) > 12
      )
        reset()
      // The room response may repeat a pose just received on the fast lane.
      // A genuine stop still supersedes prediction if its final frame was lost.
      else if (
        !stream &&
        last.stream &&
        elapsed < 150 &&
        (v || !p[3]) &&
        (jumpHeight(p) == null) === (jumpHeight(pose) == null)
      )
        return
      else if (elapsed > 500) reset()
    } else reset()

    if (!Number.isSafeInteger(stamp) || stamp < 0) stamp = undefined
    let time = now
    if (frames.length) {
      const spacing = stamp - last.stamp
      if (stream && last.stream && spacing >= 8 && spacing <= 350) {
        // Use sender intervals, never subtract clocks on different machines.
        // Absorb bursts quickly and shrink the buffer slowly after recovery.
        const noise = Math.min(100, Math.abs(elapsed - spacing))
        jitter += (noise - jitter) * (noise > jitter ? 0.35 : 0.08)
        const expected = last.time + spacing
        time = now + clamp((expected - now) * 0.96, 100)
      } else jitter *= 0.9
      time = Math.max(time, last.time + 0.01)
    }
    lag += (oneWay - lag) * (frames.length && stream === last.stream ? 0.2 : 1)
    const slip = ride === 2 && !isHeli(pose) ? pose[7] : 0
    frames.push({ pose, arrival: now, stream, stamp, time, yaw, v, slip })
    if (frames.length > 10) frames.shift()
  }
  function sample(now, dt, x, z, yaw) {
    const last = frames.at(-1)
    if (!last) return { x, z, yaw, v: 0 }
    const delay = Math.min(100, 8 + 1.1 * jitter)
    cursor = Math.max(cursor, now - delay)
    while (frames.length > 1 && frames[1].time <= cursor) frames.shift()
    const [a, b] = frames
    const f = b ? Math.max(0, (cursor - a.time) / (b.time - a.time)) : 0
    let [tx, tz, heading, v, ride] = a.pose
    let slip = a.slip
    if (b) {
      tx += (b.pose[0] - tx) * f
      tz += (b.pose[1] - tz) * f
      heading += wrap(b.yaw - heading) * f
      v += (b.v - v) * f
      slip += (b.slip - slip) * f
    }
    // Include the actual buffered time once, both during interpolation and
    // beyond the latest sample. Do not let a dropped stop coast indefinitely.
    const age = (now - Math.min(cursor, last.time) - 8) / 1000
    const lead = leadDistance(v, age, lag, ride === 2 ? 9 : ride ? 5 : 2)
    tx += Math.sin(heading - slip) * lead
    tz += Math.cos(heading - slip) * lead
    const k = snap ? 1 : 1 - Math.exp(-dt * Math.max(20, 48 - jitter * 0.42))
    snap = false
    let y = jumpHeight(a.pose),
      vy
    if (y != null) {
      vy = a.pose[9]
      if (b && jumpHeight(b.pose) != null) {
        y += (b.pose[8] - y) * f
        vy += (b.pose[9] - vy) * f
      }
      const seconds = Math.max(0, Math.min(0.12, age + lag / 1000))
      y += (vy - (jumpGravity * seconds) / 2) * seconds
      vy -= jumpGravity * seconds
    }
    return {
      y,
      vy,
      x: x + (tx - x) * k,
      z: z + (tz - z) * k,
      yaw: yaw + wrap(heading - yaw) * k,
      v: now - last.arrival > 650 ? 0 : v,
    }
  }
  return { push, sample, reset }
}
