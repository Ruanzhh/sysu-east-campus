// A late network update can put two centres inside the same radius.
// Allow either player to move out, without snapping the local camera.
export function closesGap(from, x, z, other, gap) {
  const dx = x - other.x,
    dz = z - other.z
  if (Math.abs(dx) >= gap || Math.abs(dz) >= gap || Math.abs(from.y - other.y) > 0.54) return false
  const next = dx * dx + dz * dz
  return next < gap * gap && next < (from.x - other.x) ** 2 + (from.z - other.z) ** 2 - 1e-7
}

// Sweep the GT footprint along the actual displacement, including reverse
// and drift. Project into the car's local axes, not its velocity direction.
export function carContact(from, to, n) {
  const dx = to.x - from.x,
    dz = to.z - from.z
  const length = Math.hypot(dx, dz)
  if (
    length < 1e-6 ||
    Math.abs(to.y - n.y) > 0.54 ||
    Math.abs(to.x - n.x) > length + 3 ||
    Math.abs(to.z - n.z) > length + 3
  )
    return false
  const c = Math.cos(to.yaw),
    s = Math.sin(to.yaw)
  const a = n.x - from.x,
    b = n.z - from.z
  const lateral = a * c - b * s,
    longitudinal = a * s + b * c
  const vx = dx * c - dz * s,
    vz = dx * s + dz * c
  let start = 0,
    end = 1
  for (const [p, v, r] of [
    [lateral, vx, 1.25],
    [longitudinal, vz, 2.48],
  ]) {
    if (Math.abs(v) < 1e-8) {
      if (Math.abs(p) > r) return false
    } else {
      const t1 = (p - r) / v,
        t2 = (p + r) / v
      start = Math.max(start, Math.min(t1, t2))
      end = Math.min(end, Math.max(t1, t2))
    }
  }
  return start <= end
}
