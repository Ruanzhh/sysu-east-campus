import { Raycaster, Vector3 } from 'three'
const raycaster = new Raycaster()
const point = new Vector3()
export const isRanged = (gear) => gear === 'sniper' || gear === 'spark'

// A chase camera sits behind the muzzle. Converge on the body under the
// pointer when possible, otherwise project to the weapon's maximum range.
export function shotAngles(camera, cursor, shooter, bodies, gear) {
  raycaster.setFromCamera(cursor, camera)
  const ray = raycaster.ray
  const { origin, direction } = ray
  const horizontal = direction.x ** 2 + direction.z ** 2
  let depth =
    origin.distanceTo(point.set(shooter.x, shooter.y + 1.21, shooter.z)) + (gear === 'sniper' ? 120 : 26)
  for (const p of bodies) {
    const t = ((p.x - origin.x) * direction.x + (p.z - origin.z) * direction.z) / horizontal
    if (!(t > 0 && t < depth)) continue
    ray.at(t, point)
    if (point.y >= p.y - 0.1 && point.y <= p.y + 2 && Math.hypot(point.x - p.x, point.z - p.z) < 0.6)
      depth = t
  }
  ray.at(depth, point)
  const x = point.x - shooter.x,
    z = point.z - shooter.z
  return [Math.atan2(x, z), Math.atan2(point.y - shooter.y - 1.21, Math.hypot(x, z))]
}
export function verticalHit(shooter, player, pitch, gear) {
  const distance = Math.hypot(player.x - shooter.x, player.z - shooter.z)
  const height = shooter.y + 1.21 + Math.tan(pitch) * distance - player.y
  const pad = gear === 'spark' ? 0.32 : 0.08
  return height >= -pad && height <= 1.86 + pad
}
