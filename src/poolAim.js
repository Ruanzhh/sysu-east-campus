import { length as L, width as W, radius as R, pockets, targets, canPlace, mouth } from './poolGame.js'
const { abs, min, max, sin, cos, sqrt, atan2, hypot } = Math
const D = R * 2

// Sweep the centre of a moving ball against expanded object balls and
// the four inset cushion lines. Used by the aiming guide and CPU alike.
export function trace(balls, origin, angle, ignore = 0) {
  const u = cos(angle),
    v = sin(angle)
  const side = u > 0 ? (L - R - origin.x) / u : u < 0 ? (R - origin.x) / u : Infinity
  const end = v > 0 ? (W - R - origin.y) / v : v < 0 ? (R - origin.y) / v : Infinity
  let distance = min(side, end),
    n = 0
  for (let j = 1; j < balls.length; j++) {
    const b = balls[j]
    if (!b || j === ignore) continue
    const dx = b.x - origin.x,
      dy = b.y - origin.y
    const across = dx * v - dy * u,
      along = dx * u + dy * v
    if (along <= 0 || abs(across) >= D) continue
    const d = max(0, along - sqrt(D * D - across * across))
    if (d < distance) {
      n = j
      distance = d
    }
  }
  const x = origin.x + u * distance,
    y = origin.y + v * distance
  const normal = n ? atan2(balls[n].y - y, balls[n].x - x) : side < end ? atan2(v, -u) : atan2(-v, u)
  return { x, y, n, distance, normal, pocket: !n && mouth(x, y) }
}

const toward = (p, q) => atan2(q.y - p.y, q.x - p.x)

// Choose an unobstructed line through the ghost ball. In hand, try several
// positions on that same line instead of taking the default scratch spot.
export function suggest(g) {
  if (!g.shots) return { angle: 0, power: 1, spin: 0 }
  let best = Infinity,
    chosen
  const list = targets(g),
    bs = g.balls
  for (const n of list) {
    const b = bs[n]
    for (const [x, y] of pockets) {
      const t = atan2(y - b.y, x - b.x),
        u = cos(t),
        v = sin(t)
      const exit = trace(bs, b, t, n)
      if (!exit.pocket) continue
      const ghost = { x: b.x - u * D, y: b.y - v * D }
      if (ghost.x < R || ghost.x > L - R || ghost.y < R || ghost.y > W - R) continue
      for (const dist of g.hand ? [165, 75, 35, 0] : [0]) {
        const p = dist ? { x: ghost.x - dist * u, y: ghost.y - dist * v } : bs[0]
        if (g.hand && !canPlace(bs, p)) continue
        const a = toward(p, ghost),
          cut = cos(t - a)
        if (cut < 0.39) continue
        const contact = trace(bs, p, a)
        if (contact.n !== n || abs(contact.distance - hypot(ghost.x - p.x, ghost.y - p.y)) > 0.01)
          continue
        const d = contact.distance
        const score = (d + exit.distance * 1.35 + 80) / (cut * cut) + max(0, 100 - d)
        if (score >= best) continue
        best = score
        // Rolling resistance before and after the cut, with a margin so
        // the object ball still has some pace when reaching the pocket.
        const power = sqrt(485 * (d + (exit.distance + 120) / (cut * cut))) / 1500
        chosen = { angle: a, power: min(0.96, max(0.24, power)), spin: 0 }
        if (g.hand) chosen.cue = p
      }
    }
  }
  if (chosen) return chosen
  // Blocked pots: favour a full hit, including one-rail escape routes.
  const p = bs[0]
  let a = toward(p, bs[list[0]])
  for (const n of list) {
    const { x, y } = bs[n]
    for (const q of [
      { x, y },
      { x: -x, y },
      { x: 2 * L - x, y },
      { x, y: -y },
      { x, y: 2 * W - y },
    ]) {
      const angle = toward(p, q)
      let h = trace(bs, p, angle),
        cost = h.distance
      if (!h.n && !h.pocket) {
        h = trace(bs, h, h.normal)
        cost += h.distance + 800
      }
      if (h.n === n && cost < best) {
        a = angle
        best = cost
      }
    }
  }
  const shot = { angle: a, power: 0.69, spin: 0 }
  if (g.hand) shot.cue = p
  return shot
}
