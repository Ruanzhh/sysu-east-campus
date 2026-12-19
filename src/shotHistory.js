import { gun } from './arsenal.js'
// All samples use this defender's monotonic clock. The sender cannot select
// a target position, set a wall clock or rewind beyond a short local window.
export const maxRewind = 320
export const maxShotAge = 240
export const shotWindow = 950
export function rewindDelay(hit, serverNow, oneWay) {
  if (!hit.aim || (!gun(hit.gear) && hit.gear !== 'spark')) return 0
  const hop = Math.min(180, Math.max(0, oneWay || 0))
  const before = Number.isSafeInteger(hit.age) ? Math.min(maxShotAge, Math.max(0, hit.age)) : hop
  return Math.min(maxRewind, before + Math.max(0, serverNow - hit.at) + hop)
}

export function shotHistory() {
  const samples = []
  function clear() {
    samples.length = 0
  }
  function record(at, me, guarded) {
    const last = samples.at(-1)
    const { x, z, y, level = 0, riding, car, jumping } = me
    if (last) {
      const elapsed = at - last.at
      const inFlight = last.jumping || jumping
      if (
        elapsed < 0 ||
        elapsed > 150 ||
        last.riding !== riding ||
        last.car !== car ||
        (!inFlight && Math.abs(last.level - level) > 0.54) ||
        Math.abs(last.y - y) > 0.65 + (inFlight ? elapsed * 0.047 : 0) ||
        Math.hypot(last.x - x, last.z - z) > 0.8 + elapsed * (riding ? 0.055 : 0.023)
      )
        clear()
      else if (elapsed < 8 && last.guarded === guarded) return
    }
    samples.push({ at, x, z, y, level, riding, car, guarded, jumping })
    while (samples.length > 2 && samples[1].at <= at - maxRewind) samples.shift()
  }
  function pose(now, delay) {
    const at = now - Math.min(maxRewind, delay)
    if (!samples.length || delay <= 0 || now - samples.at(-1).at > 150 || at < samples[0].at) return
    for (let i = samples.length - 1; i >= 0; i--) {
      const a = samples[i]
      if (a.at > at) continue
      const b = samples[i + 1]
      if (!b || a.at === at) return a
      const t = (at - a.at) / (b.at - a.at)
      return {
        ...a,
        at,
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        y: a.y + (b.y - a.y) * t,
      }
    }
  }
  return { clear, record, pose }
}
