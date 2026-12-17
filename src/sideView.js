// Keep the signed offset separate from wrapped world headings. At 180°
// both endpoints coincide, but the two keys must take opposite paths.
export function sideView(keys, offset, dt) {
  const target = (Number(!!keys.KeyQ) - Number(!!keys.KeyE)) * Math.PI
  const step = (Math.PI * dt) / (target ? 0.64 : 0.4)
  return offset + Math.max(-step, Math.min(step, target - offset))
}
