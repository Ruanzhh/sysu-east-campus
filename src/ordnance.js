import { jumpHeight } from './room-protocol.js'
// Coordinates are metres. All event timestamps use the pausable round clock.
export const maxThrow = 24
export const throwCooldown = 1100
export const fuse = 2400
export const blastRadius = 7.5
export const smokeRadius = 5.8
export const smokeLife = 11500
export const blastLife = 950
export const flight = (e) => 360 + 28 * e.distance
export const duration = (e) => (e.kind === 'frag' ? fuse + blastLife : flight(e) + smokeLife)
export const validId = /^t[0-5]_\d{1,3}$/
export function activeThrows(loot, clock) {
  const events = []
  for (const [id, e] of Object.entries(loot))
    if (validId.test(id) && clock >= e.at && clock < e.at + duration(e)) events.push({ id, ...e })
  return events
}

export function arcPoint(e, t) {
  const rise = Math.min(e.level ? 1.35 : 4, 0.32 + e.distance * 0.15)
  return {
    x: e.fromX + (e.x - e.fromX) * t,
    y: (e.fromY + 1.48) * (1 - t) + (e.y + 0.12) * t + 4 * t * (1 - t) * rise,
    z: e.fromZ + (e.z - e.fromZ) * t,
  }
}

// Use the same footprint as the walkable map. Stop on this side of a wall
// or a change of storey even if the top of the flight could clear it.
export function trajectory(pose, kind, power, ground) {
  const [fromX, fromZ, yaw, , , level = 0] = pose
  const fromY = ground.floorAt(fromX, fromZ, level)
  const min = kind === 'smoke' ? 3 : 11
  const goal = min + (maxThrow - min) * Math.min(1, Math.max(0, power))
  const path = { kind, fromX, fromZ, fromY, level, x: fromX, z: fromZ, y: fromY, distance: 0 }
  const steps = Math.ceil(goal / 0.28)
  for (let i = 1; i <= steps; i++) {
    const d = goal * (i / steps)
    const x = fromX + Math.sin(yaw) * d,
      z = fromZ + Math.cos(yaw) * d
    const y = ground.floorAt(x, z, level)
    if (Math.abs(y - path.y) > 0.6 || Math.abs(y - fromY) > 3 || ground.collision(x, z, 0, -0.27, level))
      break
    Object.assign(path, { x, z, y, distance: d })
  }
  return path
}

// Like a shot, cover uses the client's campus meshes. Only the server
// decides proximity, clock, damage and whether the event was already spent.
export function behindCover(e, pose, ground) {
  const [x, z, , , ride, level = 0] = pose
  const dx = x - e.x,
    dz = z - e.z
  const distance = Math.hypot(dx, dz)
  if (distance > blastRadius) return false
  const y = ride
    ? ground.roadHeight(x, z, !!pose[10])
    : (jumpHeight(pose) ?? ground.floorAt(x, z, level))
  if (Math.abs(y - e.y) > 2.3) return true
  const steps = Math.ceil(distance / 0.25)
  for (let i = 1; i < steps; i++) {
    const t = i / steps
    if (ground.collision(e.x + dx * t, e.z + dz * t, 0, -0.34, level)) return true
  }
  return false
}

export function cloudSize(e, ms) {
  const age = ms - e.at - flight(e)
  return Math.max(0, Math.min(1, age / 520, (smokeLife - age) / 1400))
}

// Intersect the sight line between two bodies with an oblate cloud.
// Using the hero's eyes also keeps the chase camera from seeing around it.
export function inSmoke(a, b, e, size) {
  const dx = b.x - a.x,
    dy = (b.y - a.y) * 2.1,
    dz = b.z - a.z
  const x = e.x - a.x,
    y = (e.y - a.y) * 2.1,
    z = e.z - a.z
  const t = Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz || 1)))
  return Math.hypot(x - dx * t, y - dy * t, z - dz * t) < smokeRadius * size
}

// Local predictions keep the full wound counter so the server can absorb
// the exact same hit once, including while a previous packet is in flight.
export function absorb(hero, damage) {
  const shield = Math.min(hero.armor || 0, damage)
  hero.armor = (hero.armor || 0) - shield
  hero.hp = Math.max(0, hero.hp - (damage - shield))
}
