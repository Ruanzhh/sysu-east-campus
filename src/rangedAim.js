import { gun, spreadAngles, shotRange } from './arsenal.js'
import { Raycaster, Vector3 } from 'three'
const raycaster = new Raycaster()
const point = new Vector3()
export const isRanged = (gear) => !!gun(gear) || gear === 'spark'

// Depth at the body under this exact pixel. Never move the ray toward a
// target's centre. Using the same depth for zooming keeps shoulder parallax
// from displacing an already lined-up shot.
function bodyDepth(camera, cursor, bodies, depth) {
  raycaster.setFromCamera(cursor, camera)
  const ray = raycaster.ray
  const { origin, direction } = ray
  const horizontal = direction.x ** 2 + direction.z ** 2
  for (const p of bodies) {
    const t = ((p.x - origin.x) * direction.x + (p.z - origin.z) * direction.z) / horizontal
    if (!(t > 0 && t < depth)) continue
    ray.at(t, point)
    if (point.y >= p.y - 0.1 && point.y <= p.y + 2 && Math.hypot(point.x - p.x, point.z - p.z) < 0.6)
      depth = t
  }
  return depth
}

export function scopeAngles(camera, cursor, shooter, bodies, heading, pitch) {
  const depth = bodyDepth(camera, cursor, bodies, Infinity)
  if (Number.isFinite(depth)) {
    raycaster.ray.at(depth, point)
    const x = point.x - shooter.x,
      z = point.z - shooter.z
    // Don't turn around to face someone between the avatar and chase camera.
    if (x * Math.sin(heading) + z * Math.cos(heading) > 0.35)
      return [Math.atan2(x, z), Math.atan2(point.y - shooter.y - 1.5, Math.hypot(x, z))]
  }
  const scale = Math.tan((camera.fov * Math.PI) / 360)
  const horizontal = cursor.x * scale * camera.aspect
  return [
    heading - Math.atan(horizontal),
    pitch + Math.atan2(cursor.y * scale, Math.hypot(1, horizontal)),
  ]
}

// A chase camera sits behind the muzzle. Converge on the body under the
// pointer when possible, otherwise project to the weapon's maximum range.
export function shotAngles(camera, cursor, shooter, bodies, gear, scoped = true, heat = 0) {
  const maxDepth =
    camera.position.distanceTo(point.set(shooter.x, shooter.y + 1.21, shooter.z)) + shotRange(gear)
  const hipfire = gear === 'sniper' && !scoped
  const depth = bodyDepth(camera, cursor, hipfire ? [] : bodies, maxDepth)
  raycaster.ray.at(depth, point)
  const x = point.x - shooter.x,
    z = point.z - shooter.z
  const yaw = Math.atan2(x, z),
    pitch = Math.atan2(point.y - shooter.y - 1.21, Math.hypot(x, z))
  const w = gun(gear)
  return w ? spreadAngles([yaw, pitch], w, scoped, shooter.speed || 0, heat) : [yaw, pitch]
}
export function verticalHit(shooter, player, pitch, gear) {
  const distance = Math.hypot(player.x - shooter.x, player.z - shooter.z)
  const height = shooter.y + 1.21 + Math.tan(pitch) * distance - player.y
  const pad = gear === 'spark' ? 0.32 : 0.08
  return height >= -pad && height <= 1.86 + pad
}
