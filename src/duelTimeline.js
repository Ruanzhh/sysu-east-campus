import { fightStep } from './duel.js'
import { ballStep } from './ballGame.js'

// A timestamp is a 60 Hz match tick, never a client-provided wall clock.
// Bound the outstanding commands even when the other player disappears.
export const maxLag = 90
export const maxChanges = 28
export function queueInput(s, i, tick, held, press = 0) {
  const list = s.queue[i],
    tail = list.at(-1)
  const previous = tail ? tail[1] : s.held[i]
  if (held === previous && !press) return
  const at = Math.max(s.game.tick + 1, tail?.[0] || 0, tick)
  const tapped = press | (held & ~previous)
  if (at === tail?.[0]) {
    tail[1] = held
    tail[2] |= tapped
  } else list.push([at, held, tapped])
}
export function playUntil(s, tick, expiry) {
  const { game, held, edges, queue } = s
  const step = game.sport ? ballStep : fightStep
  while (game.tick < tick && game.stage !== 'end') {
    for (let i = 0; i < queue.length; i++) {
      const list = queue[i]
      while (list.length && list[0][0] <= game.tick + 1) {
        const [, bits, pressed] = list.shift()
        held[i] = bits
        edges[i] |= pressed
      }
      if (expiry && game.tick >= expiry[i]) held[i] = 0
    }
    step(game, held, edges)
    edges.fill(0)
  }
}

// Local inputs take effect on the next frame. After a reply, replay only the
// edits made since that request left. Commands in flight stay in the preview.
export function prediction(slot) {
  let packet,
    anchor = 0,
    since = 0,
    held = 0,
    changes = [],
    press = 0
  function frame(now) {
    if (!packet?.running) return 0
    return Math.max(
      packet.game.tick,
      Math.floor(anchor + Math.min(maxLag, Math.max(0, now - since) * 0.06)),
    )
  }
  return {
    receive(next, now, ping) {
      const prev = frame(now)
      const target = (next.clock ?? next.game.tick) + Math.min(36, ping * 0.03)
      // Damp small changes in one-way delay without carrying stale time
      // through a reconnect or replaying the round countdown.
      anchor = packet?.running && Math.abs(prev - target) < 14 ? prev + (target - prev) * 0.28 : target
      // A backward adjustment must move queued local events together.
      // Otherwise a tap just before the reply would wait in the future.
      const correction = Math.min(0, Math.floor(anchor) - prev)
      if (correction) for (const entry of changes) entry[0] = Math.max(1, entry[0] + correction)
      since = now
      packet = next
      packet.queue ??= [[], []]
      for (const [t, bits] of changes) queueInput(packet, slot, t, bits)
    },
    input(bits, taps, now) {
      const tick = frame(now) + 1
      held = bits
      press |= taps
      if (changes.length === maxChanges) changes.shift()
      changes.push([tick, bits])
      queueInput(packet, slot, tick, bits, taps)
    },
    take(now) {
      const cmd = { held, press, through: frame(now), changes }
      changes = []
      press = 0
      return cmd
    },
    get dirty() {
      return changes.length > 0
    },
    advance(now) {
      if (packet.running) playUntil(packet, frame(now))
    },
  }
}
