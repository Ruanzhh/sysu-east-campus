export const seats = ['木棉', '榕树', '紫荆', '凤凰木', '玉兰', '风铃木']
export const colors = ['#54e0c6', '#7abaff', '#ee9bde', '#ff9662', '#d1b4ff', '#f3da62']
// Metres, metres per second, and time without a room heartbeat.
export const boardingRadius = 3.8
export const boardingSpeed = 1.5
export const rideTimeout = 8000
export const inviteFormat = /^[0-9a-f]{32}$/
export const socketProtocol = 'east.v1.'
// The cheap motion lane cannot change an avatar, outfit or vehicle class.
export function sameBody(a, b) {
  return a[4] === b[4] && a[6] === b[6] && a[11] === b[11] && (a[4] !== 0 || a[7] === b[7])
}

// Keep the database tick for gameplay events and a separate clock for motion.
// Older snapshots can still carry a new hit or passenger without rewinding a car.
export function applyMotion(players, player, tick, pose) {
  if (
    !player ||
    player.driver ||
    player.ghost ||
    player.down ||
    !sameBody(player.pose, pose) ||
    tick <= (player.motionAt ?? player.tick)
  )
    return false
  player.pose = pose
  player.motionAt = tick
  const passenger =
    player.passenger && players.find((p) => p.id === player.passenger && p.driver === player.id)
  if (passenger) {
    const look = passenger.pose[6]
    passenger.pose = [...pose]
    passenger.pose[4] = 3
    passenger.pose[6] = look
  }
  return true
}
export const validName = (s) => typeof s === 'string' && /^[\p{L}\p{N}_-]{0,8}$/u.test(s)
export const freshToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
