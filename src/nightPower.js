// Relative to the match clock, so pausing doesn't spend the emergency reserve.
export const outageMs = 30000
export function outageLeft(state, elapsed) {
  if (state?.powerAt == null || state.done === 15 || state.powerBack) return 0
  return Math.max(0, Math.ceil((state.powerAt + outageMs - elapsed) / 1000))
}
export function relayLine(round) {
  return (Math.imul(round, 1664525) >>> 8) % 3
}
