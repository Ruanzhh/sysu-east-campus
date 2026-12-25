// A diagonal step along a rotated facade must be tested as a single move.
// Splitting it into world X/Z first makes the player stick on oblique walls.
export function walkSlide(x, z, dx, dz, pass, nearby) {
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.115))
  dx /= count
  dz /= count
  for (let n = 0; n < count; n++) {
    if (pass(x + dx, z + dz)) {
      x += dx
      z += dz
      continue
    }
    const candidates = []
    function project(c, s) {
      const along = dx * c + dz * s
      if (Math.abs(along) > 0.0001) candidates.push([along * c, along * s, Math.abs(along)])
    }
    // Use the building's local axes for interior partitions as well.
    for (const b of nearby(x, z)) {
      if (!b.a || !b.h) continue
      const u = x - b.x,
        v = z - b.z
      if (Math.abs(u * b.c - v * b.s) > b.w + 0.7 || Math.abs(u * b.s + v * b.c) > b.d + 0.7) continue
      project(b.c, -b.s)
      project(b.s, b.c)
    }
    project(1, 0)
    project(0, 1)
    const slide = candidates.sort((a, b) => b[2] - a[2]).find(([u, v]) => pass(x + u, z + v))
    if (!slide) break
    x += slide[0]
    z += slide[1]
  }
  return [x, z]
}

// Sweep from the character to the actual lens after the ceiling, floor and
// stair smoothing have all contributed to its height.
export function clearReach(reach, fromY, toY, blocked) {
  const steps = Math.max(1, Math.ceil(reach / 0.16))
  for (let i = 1; i <= steps; i++) {
    const d = (reach * i) / steps
    if (blocked(d, fromY + ((toY - fromY) * i) / steps)) return (reach * (i - 1)) / steps
  }
  return reach
}
