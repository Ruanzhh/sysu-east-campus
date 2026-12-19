export const seats = ['木棉', '榕树', '紫荆', '凤凰木', '玉兰', '风铃木']
export const colors = ['#54e0c6', '#7abaff', '#ee9bde', '#ff9662', '#d1b4ff', '#f3da62']
// Metres, metres per second, and time without a room heartbeat.
export const boardingRadius = 3.8
export const boardingSpeed = 1.5
export const rideTimeout = 8000
export const inviteFormat = /^[0-9a-f]{32}$/
export const socketProtocol = 'east.v1.'
// Walkers append absolute foot height and vertical velocity while airborne.
// Slot 5 remains the floor hint. Vehicles already use slots 8–9 for controls.
export const jumpHeight = (pose) => (pose?.[4] === 0 ? pose[8] : undefined)
export const jumpGravity = 20
export const jumpSpeed = 7.8
// The cheap motion lane cannot change an avatar, outfit or vehicle class.
export function sameBody(a, b) {
  return (
    a[4] === b[4] &&
    (a[6] ?? 0) === (b[6] ?? 0) &&
    a[11] === b[11] &&
    (a[4] !== 0 || (a[7] ?? 0) === (b[7] ?? 0))
  )
}

// Allow a few seconds of outstanding snapshots at the 120 ms combat cadence.
// A peer cannot reserve arbitrarily distant future updates.
export function recentSequence(base, seq) {
  return Number.isSafeInteger(base) && Number.isSafeInteger(seq) && seq >= base && seq - base <= 64
}

// WebSocket frames have a server tick. Direct frames instead reference the
// sender's last submitted sync sequence, never another browser's wall clock.
// A later committed sequence always supersedes the transient pose.
export function applyMotion(players, player, tick, pose, seq) {
  if (
    !player ||
    player.driver ||
    player.ghost ||
    player.down ||
    !sameBody(player.pose, pose) ||
    (seq == null
      ? !Number.isFinite(tick) || tick <= (player.motionAt ?? player.tick)
      : !recentSequence(player.seq, seq) || seq < player.motionSeq)
  )
    return false
  player.pose = pose
  player.motionAt = tick
  player.motionSeq = seq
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
export const validName = (s) => typeof s === 'string' && /^[\p{L}\p{N}_-]{0,10}$/u.test(s)
export const freshToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
