// Local rendering policy only. Never use these values for simulation or room state.
export const profiles = {
  low: { label: '流畅', scale: 0.7, maxPixels: 950000, range: 135, detail: 36 },
  medium: { label: '均衡', scale: 0.86, maxPixels: 1750000, range: 165, detail: 51 },
  high: { label: '高清', scale: 1, maxPixels: 3000000, range: 190, detail: 69, shading: true },
}

export function pixelRatio(profile, width, height, dpr) {
  return Math.min(Math.min(dpr, 1.65) * profile.scale, Math.sqrt(profile.maxPixels / (width * height)))
}

export function adaptiveQuality(change) {
  const tiers = Object.keys(profiles)
  let level = 1,
    previous,
    start,
    frames,
    streak
  function reset() {
    previous = start = undefined
    frames = streak = 0
  }
  reset()
  return {
    reset,
    select(mode) {
      reset()
      level = mode === 'auto' ? 1 : tiers.indexOf(mode)
      change(profiles[tiers[level]])
    },
    // Count submitted campus frames, excluding background tabs and long interruptions.
    frame(now) {
      if (previous === undefined || now - previous > 500) {
        reset()
        previous = start = now
        return
      }
      previous = now
      frames++
      if (now - start < 2000) return
      const fps = (1000 * frames) / (now - start)
      start = now
      frames = 0
      if (fps < 35 && level > 0) streak = Math.min(0, streak) - 1
      else if (fps >= 54 && level < tiers.length - 1) streak = Math.max(0, streak) + 1
      else streak = 0
      if (streak <= -2 || streak >= 5) {
        level += Math.sign(streak)
        reset()
        change(profiles[tiers[level]])
      }
    },
  }
}
