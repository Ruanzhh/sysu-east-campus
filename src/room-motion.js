import { upperFloorAllowed } from './campusSites.js'
import { isForm } from './egret.js'
import { isHeli, ceiling } from './flight.js'
import { looks, validOutfit } from './looks.js'
import { sameBody } from './room-protocol.js'
import { speedLimit } from './supplies.js'

export function validAim(aim) {
  return (
    Array.isArray(aim) &&
    aim.length === 2 &&
    aim.every(Number.isFinite) &&
    Math.abs(aim[0]) <= Math.PI &&
    Math.abs(aim[1]) <= Math.PI / 2
  )
}

export function validPose(p) {
  if (!Array.isArray(p) || !p.every(Number.isFinite)) return false
  const [x, z, yaw, speed, vehicle, level, look, slip, effect, steer] = p
  if (Math.abs(x) > 1000 || z < -800 || z > 1300 || Math.abs(yaw) > 3.142) return false
  // Cars retain the shared floor and outfit fields, then add slide, boost and steering.
  // Accept the retired ID from older clients. lookFor renders it as default.
  const validLook = look === 1 || looks.some((item) => item.id === look)
  if (isHeli(p)) {
    return (
      p.length === 14 &&
      vehicle === 2 &&
      validLook &&
      level === 0 &&
      speed >= -8 &&
      speed <= 46 &&
      Math.abs(slip) <= 0.55 &&
      effect >= 0 &&
      effect <= 1 &&
      Math.abs(steer) <= 0.4 &&
      p[10] === 0 &&
      p[12] >= -10 &&
      p[12] <= ceiling &&
      // West Bank has a walkable 15.72 m summit. A parked craft must be still.
      (p[13] === 1 || (p[13] === 0 && p[12] <= 16 && speed === 0))
    )
  }
  if (vehicle === 2)
    return (
      (p.length === 10 ||
        (p.length === 11 && p[10] === 1) ||
        (p.length === 12 && (p[10] === 0 || p[10] === 1) && isForm(p[11]))) &&
      validLook &&
      level === 0 &&
      speed >= -8 &&
      speed <= 52 &&
      Math.abs(slip) <= 0.7 &&
      Number.isInteger(effect) &&
      effect >= -1 &&
      effect <= 3 &&
      Math.abs(steer) <= 1
    )
  if (Math.abs(speed) > 35 || (vehicle !== 0 && vehicle !== 1)) return false
  if (p.length === 5) return true
  return (
    ((p.length === 6 && vehicle === 0) ||
      ((p.length === 7 || (vehicle === 0 && p.length === 8 && validOutfit(p[7]))) &&
        validLook &&
        (vehicle === 0 || level === 0))) &&
    level >= 0 &&
    (level <= 10 || upperFloorAllowed(x, z, level))
  )
}

export function movement(player, match) {
  const locked = player.driver || player.ghost || player.down || (player.playing && match.paused)
  return { round: player.playing ? match.round : 0, pose: locked ? null : player.pose }
}

// Only the transform is replaceable. Seats, outfits, vehicle changes, combat
// and match results must first have been confirmed by the room transaction.
export function canMove(state, pose) {
  const base = state.pose
  if (!base || !validPose(pose) || !sameBody(base, pose)) return false
  if (state.round && pose[4]) {
    if (pose[11] || Math.abs(pose[3]) > speedLimit[pose[4] === 2 ? 'car' : 'bike']) return false
  }
  return true
}
