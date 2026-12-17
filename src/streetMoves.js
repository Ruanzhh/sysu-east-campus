import { moves } from './duel.js'

// The first three numbers are also understood by older roaming clients.
// Keep the short, rhythmic three-hit string. The two deliberate kicks have
// longer recovery, so a missed sweep leaves an opening for a counter.
const forms = [null, 'jab', 'cross', 'kick', 'spin', 'sweep']
// A heavily loaded client may spend a whole sync waiting on a WebGL frame.
// Keep only the latest contact, never a backlog to replay after reconnect.
export const streetWindow = 2500
export function streetMove(form) {
  return Number.isInteger(form) && forms[form] ? forms[form] : ''
}
export function streetStrike(form) {
  const move = streetMove(form)
  if (!move) return null
  return {
    kind: 'punch',
    move,
    side: form === 1 || form === 3 ? -1 : 1,
    kick: form >= 3,
    seconds: form <= 3 ? 0.435 : moves[move].total / 60,
    reach: form <= 3 ? 1.42 : moves[move].reach + 0.16,
  }
}
