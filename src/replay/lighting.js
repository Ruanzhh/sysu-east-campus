// Append four numbers after the 9 camera fields and optional 5 apparition fields.
// This keeps short views below the legacy 14-field apparition threshold.
export function recordLighting(view, fog, sun, ambient, brightness) {
  view.push(...[fog, sun, ambient, brightness].map((n) => Math.round(n * 10000) / 10000))
}

function lightOffset(view) {
  return view?.length === 13 ? 9 : view?.length === 18 ? 14 : 0
}

export function replayLighting(view, next, blend, player, host, night, env) {
  const offset = lightOffset(view)
  if (offset) {
    const end = lightOffset(next)
    return [0.15, 1, 2, 250].map((limit, i) => {
      const value = view[offset + i]
      const target = end ? next[end + i] : value
      return Math.max(0, Math.min(limit, value + (target - value) * blend))
    })
  }
  // Older files only sampled the host's lights. Sun intensity tracks the doorway blend.
  if (player.seat === host && !player.ghost) {
    const inside = Math.max(0, Math.min(1, (0.09 - env[3]) / 0.081))
    return [env[1], env[3], env[4], 50 + 42 * inside]
  }
  const inside = !player.ghost && !!player.nightGear?.[2]
  const lit = player.ghost || !!player.nightGear?.[0]
  const early = night.done < 3
  const fog = early ? (lit ? 0.024 : 0.034) : lit ? 0.026 : 0.058
  const outdoor = early ? (lit ? 0.36 : 0.33) : lit ? 0.29 : 0.23
  return inside ? [fog, 0.009, early ? 0.045 : 0.032, 92] : [fog, 0.09, outdoor, 50]
}
