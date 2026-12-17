import { fightStep, matchState, forfeit, inputMask } from '../src/duel.js'
import { freshToken, seats } from '../src/room-protocol.js'

const invitation = 30000,
  grace = 15000,
  resultTTL = 25000
const valid = (m) => Number.isInteger(m) && m >= 0 && m <= inputMask
function advance(s, now) {
  if (!s.start || s.game.stage === 'end') return
  const tick = Math.floor((now - s.start) * 0.06)
  while (s.game.tick < tick && s.game.stage !== 'end') {
    const stamp = s.start + ((s.game.tick + 1) * 1000) / 60
    const buttons = s.held.map((m, i) => (stamp - s.seen[i] < 500 ? m : 0))
    fightStep(s.game, buttons, s.edges)
    s.edges[0] = s.edges[1] = 0
  }
}
function finish(s, now, loser, reason) {
  if (s.phase !== 'live') return
  if (loser !== undefined) forfeit(s.game, loser, reason)
  s.phase = 'result'
  s.received = [false, false]
  s.until = now + resultTTL
}
function absent(s, rows, now) {
  return s.ids.findIndex(
    (uid, i) => !rows.some((p) => p.uid === uid) || (s.phase === 'live' && now - s.seen[i] >= grace),
  )
}
export function duelSummary(raw, now) {
  if (!raw) return null
  const s = JSON.parse(raw)
  if (now >= s.until) return null
  return { id: s.id, ids: s.ids, phase: s.phase, rev: s.rev, ms: s.until - now }
}
const display = (s, who) => ({
  id: s.id,
  ids: s.ids,
  phase: s.phase,
  rev: s.rev,
  people: s.people,
  game: s.game,
  held: s.held,
  edges: s.edges,
  seq: s.seq?.[who],
  running: !!s.start,
})
function transition(old, rows, me, msg, now) {
  const self = me.uid
  let s = old
  const peer = rows.find((p) => p.uid === msg.peer)
  const eligible = (p) => p && !p.ready && !(p.started && !p.finished && p.entered === p.started)
  const busy = { error: 'busy' }
  const invalid = { error: 'invalid' }
  if (s) {
    const lost = absent(s, rows, now)
    if (s.phase === 'live') {
      if (lost >= 0) finish(s, now, lost, '对手离线')
      else {
        advance(s, now)
        if (s.game.stage === 'end') finish(s, now)
      }
    } else if (now >= s.until || (s.phase === 'offer' && lost >= 0)) s = null
  }
  if (msg.cmd === 'offer') {
    if (!peer || peer === me) return invalid
    if (!eligible(me) || !eligible(peer)) return busy
    if (s && s.phase !== 'result') {
      if (s.phase === 'offer' && s.ids[0] === self && s.ids[1] === msg.peer)
        return { reply: display(s, 0) }
      return busy
    }
    // Leave a short window for both screens to read the final score.
    if (s?.phase === 'result' && !s.received.every(Boolean) && s.until - now > resultTTL - 2000)
      return { state: s, reply: { error: 'settling' } }
    s = { id: freshToken(), phase: 'offer', ids: [self, peer.uid], until: now + invitation, rev: 1 }
    return { state: s, reply: display(s, 0) }
  }
  if (!s || s.id !== msg.id) return { error: 'stale' }
  const i = s.ids.indexOf(self)
  if (i < 0) return { error: 'denied' }
  if (msg.cmd === 'cancel' && s.phase === 'offer') return { state: null, reply: { closed: true } }
  if (msg.cmd === 'accept') {
    if (i !== 1) return { error: 'denied' }
    if (s.phase === 'offer') {
      const pair = s.ids.map((id) => rows.find((p) => p.uid === id))
      if (!pair.every(eligible)) return busy
      const people = pair.map((p) => ({
        name: p.nickname || seats[p.seat],
        look: JSON.parse(p.pose)[6] || 0,
      }))
      Object.assign(s, {
        phase: 'live',
        people,
        game: matchState(),
        start: 0,
        seen: [now, now],
        seq: [0, 0],
        held: [0, 0],
        edges: [0, 0],
        until: now + grace,
      })
    }
  } else if (msg.cmd === 'quit' || msg.cmd === 'cancel') {
    finish(s, now, i, '认输')
  } else if (msg.cmd === 'keys') {
    if (
      s.phase === 'offer' ||
      !valid(msg.held) ||
      !valid(msg.press) ||
      !Number.isSafeInteger(msg.seq) ||
      msg.seq < 1
    )
      return invalid
    if (s.phase === 'live') {
      if (msg.seq > s.seq[i]) {
        s.seq[i] = msg.seq
        s.edges[i] |= msg.press | (msg.held & ~s.held[i])
        s.held[i] = msg.held
        s.seen[i] = now
        if (!s.start && s.seq[0] && s.seq[1]) s.start = now
        s.until = Math.max(...s.seen) + grace
      }
    }
  } else if (msg.cmd !== 'state') return invalid
  if (s.phase === 'result') s.received[i] = true
  s.rev++
  return { state: s, reply: display(s, i) }
}
// Compare the exact previous snapshot, including its revision. Concurrent
// commands retry against the winner rather than overwriting an opponent's hit.
export async function duelRequest(sql, id, member, msg, now, cutoff) {
  for (let retry = 0; retry < 5; retry++) {
    const { results: rows } = await sql(
      `SELECT r.duel,r.started,r.finished,p.entered,p.ready,
      p.member=? AS mine,substr(p.member,1,16) AS uid,p.nickname,p.seat,p.pose
      FROM rooms r JOIN players p ON p.room=r.id WHERE r.id=? AND r.expires>? AND p.updated>?`,
      member,
      id,
      now,
      cutoff,
    ).all()
    const me = rows.find((p) => p.mine)
    if (!me) return { error: 'expired' }
    const out = transition(me.duel ? JSON.parse(me.duel) : null, rows, me, msg, now)
    if (out.error) return out
    if (!('state' in out)) return out.reply
    const value = out.state ? JSON.stringify(out.state) : null
    const r = await sql(
      'UPDATE rooms SET duel=? WHERE id=? AND expires>? AND duel IS ?',
      value,
      id,
      now,
      me.duel,
    ).run()
    if (r.meta.changes) return out.reply
  }
  return { error: 'retry' }
}
