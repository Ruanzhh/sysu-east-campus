import { upperFloorAllowed } from './campusSites.js'
import { isForm } from './egret.js'
import { isHeli, ceiling } from './flight.js'
import { looks, validOutfit } from './looks.js'
import { sameBody, jumpGravity, jumpSpeed } from './room-protocol.js'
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

function validJump([x, z, , speed, , level, , , y, vy]) {
  if (Math.abs(speed) > 8.5 || y < (level || -10) - 0.04 || vy < -47 || vy > jumpSpeed) return false
  // Above the west bank summit, a jump must be within running distance
  // of a real upper floor. Never relax the check on the floor hint itself.
  const start = y + (vy ** 2 - jumpSpeed ** 2) / (2 * jumpGravity)
  const reach = 0.5 + (8.5 * (jumpSpeed - vy)) / jumpGravity
  return start <= 16 || upperFloorAllowed(x, z, start, reach)
}
// A helicopter exit starts with zero vertical velocity. Reconstruct the
// release height instead of requiring a nearby roof as for a walking jump.
export function isDrop(p) {
  return p[4] === 0 && p.length === 11 && p[10] === 0
}
function validDrop(p) {
  const y = p[8],
    vy = p[9]
  return (
    Math.abs(p[3]) <= 8.5 &&
    vy <= 0 &&
    y >= (p[5] || -10) - 0.04 &&
    y + (vy * vy) / (2 * jumpGravity) <= ceiling + 0.01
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
  const jumping = (p.length === 10 && vehicle === 0 && validJump(p)) || (isDrop(p) && validDrop(p))
  return (
    ((p.length === 6 && vehicle === 0) ||
      ((p.length === 7 || ((p.length === 8 || jumping) && validOutfit(p[7]))) &&
        validLook &&
        (vehicle === 0 || level === 0))) &&
    level >= 0 &&
    (level <= 10 || upperFloorAllowed(x, z, level))
  )
}

export function movement(player, match) {
  const locked =
    player.driver || player.flight || player.ghost || player.down || (player.playing && match.paused)
  const adminTravel =
    player.playing &&
    match.night &&
    (player.name === 'administer' ||
      (match.night.supervision?.[player.seat]?.id === player.id && match.night.supervision?.[player.seat]?.free)) &&
    (player.pose[4] || isDrop(player.pose))
  return {
    adminTravel: !!adminTravel,
    round: player.playing ? (player.round ?? match.round) : 0,
    pose: locked ? null : player.pose,
  }
}

// Only the transform is replaceable. Seats, outfits, vehicle changes, combat
// and match results must first have been confirmed by the room transaction.
export function canMove(state, pose) {
  const base = state.pose
  if (!base || !validPose(pose) || !sameBody(base, pose)) return false
  if (state.adminTravel && (base[4] || isDrop(base))) return true
  if (state.round && isDrop(pose)) return false
  if (state.round && pose[4]) {
    if (pose[11] || Math.abs(pose[3]) > speedLimit[pose[4] === 2 ? 'car' : 'bike']) return false
  }
  return true
}
