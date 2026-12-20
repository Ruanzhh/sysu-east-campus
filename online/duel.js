import { courts as columns, occupied } from './teams.js'
import { sportAt } from '../src/venues.js'
import { playUntil, queueInput, maxChanges, maxLag } from '../src/duelTimeline.js'
import { matchState, forfeit, inputMask } from '../src/duel.js'
import { ballMatch, isSport, leaveBallMatch } from '../src/ballGame.js'
import { freshToken, seats } from '../src/room-protocol.js'

const invitation = 30000,
  grace = 15000,
  resultTTL = 25000
const valid = (m, mask) => Number.isInteger(m) && m >= 0 && m <= mask
const frame = (t) => Number.isSafeInteger(t) && t >= 0
function validBatch(msg, mask) {
  if (msg.through === undefined) return msg.changes === undefined
  return (
    frame(msg.through) &&
    Array.isArray(msg.changes) &&
    msg.changes.length <= maxChanges &&
    msg.changes.every(
      (item, index) =>
        Array.isArray(item) &&
        item.length === 2 &&
        frame(item[0]) &&
        item[0] <= msg.through + 1 &&
        (!index || item[0] >= msg.changes[index - 1][0]) &&
        valid(item[1], mask),
    )
  )
}
function advance(s, now) {
  if (!s.start || s.game.stage === 'end') return
  const clock = (s.clock = Math.max(s.clock, Math.floor((now - s.start) * 0.06)))
  const confirmed = Math.min(...s.through.map((t) => t ?? clock))
  // Neither player can advance past server time or stall a match indefinitely.
  const target = Math.max(clock - maxLag, Math.min(clock, confirmed))
  const expiry = s.through.map((t, i) => (t ?? Math.floor((s.seen[i] - s.start) * 0.06)) + 30)
  playUntil(s, target, expiry)
}
function acceptInput(s, i, msg) {
  if (msg.through === undefined) {
    // Clients with the original single-mask protocol still work.
    s.through[i] = null
    queueInput(s, i, s.clock + 1, msg.held, msg.press)
    return
  }
  const floor = Math.max(s.game.tick, s.through[i] ?? 0)
  const end = Math.max(floor, Math.min(s.clock, msg.through))
  for (const [t, bits] of msg.changes) queueInput(s, i, Math.max(floor + 1, Math.min(end + 1, t)), bits)
  queueInput(s, i, end + 1, msg.held)
  s.through[i] = end
}
function finish(s, now, loser, reason) {
  if (s.phase !== 'live') return
  if (loser !== undefined)
    (s.sport ? leaveBallMatch : forfeit)(s.game, s.teams?.[loser] ?? loser, reason)
  s.phase = 'result'
  s.received = s.ids.map(() => false)
  s.until = now + resultTTL
}
function absent(s, rows, now) {
  return s.ids.findIndex(
    (uid, i) => !rows.some((p) => p.uid === uid) || (s.phase === 'live' && now - s.seen[i] >= grace),
  )
}
export function duelList(row, now) {
  return columns.map((name) => duelSummary(row[name], now)).filter(Boolean)
}
function duelSummary(raw, now) {
  if (!raw) return null
  const s = JSON.parse(raw)
  if (now >= s.until) return null
  return {
    id: s.id,
    ids: s.ids,
    teams: s.teams,
    sport: s.sport,
    phase: s.phase,
    rev: s.rev,
    ms: s.until - now,
  }
}
const display = (s, who) => ({
  id: s.id,
  ids: s.ids,
  teams: s.teams,
  sport: s.sport,
  phase: s.phase,
  rev: s.rev,
  people: s.people,
  game: s.game,
  clock: s.clock,
  queue: s.queue,
  held: s.held,
  edges: s.edges,
  seq: s.seq?.[who],
  running: !!s.start,
})
function transition(old, rows, me, msg, now) {
  const self = me.uid
  let s = old
  const peer = rows.find((p) => p.uid === msg.peer)
  const eligible = (p) => p && !p.ready && !p.round && !p.busy
  const busy = { error: 'busy' }
  const invalid = { error: 'invalid' }
  if (s) {
    const lost = absent(s, rows, now)
    if (s.phase === 'live') {
      if (!s.queue) Object.assign(s, { clock: s.game.tick, queue: [[], []], through: [null, null] })
      if (lost >= 0) finish(s, now, lost, '对手离线')
      else {
        advance(s, now)
        if (s.game.stage === 'end') finish(s, now)
      }
    } else if (now >= s.until || (s.phase === 'offer' && lost >= 0)) s = null
  }
  if (s?.phase === 'lineup') {
    for (let j = s.ids.length - 1; j >= 0; j--) {
      const p = rows.find((r) => r.uid === s.ids[j])
      if (!eligible(p) || sportAt(JSON.parse(p.pose)) !== s.sport) {
        s.ids.splice(j, 1)
        s.teams.splice(j, 1)
      }
    }
    if (!s.ids.length) s = null
  }
  if (msg.cmd === 'signup') {
    if (!isSport(msg.sport) || !valid(msg.team, 1)) return invalid
    if (!eligible(me) || sportAt(JSON.parse(me.pose)) !== msg.sport) return { error: 'venue' }
    if (!s || s.phase === 'result')
      s = { id: freshToken(), phase: 'lineup', ids: [], teams: [], sport: msg.sport, rev: 0 }
    if (s.phase !== 'lineup' || s.sport !== msg.sport) return busy
    let j = s.ids.indexOf(self)
    if (s.teams.filter((t, k) => t === msg.team && k !== j).length >= (s.sport === 'football' ? 3 : 2))
      return busy
    if (j < 0) j = s.ids.push(self) - 1
    s.teams[j] = msg.team
    s.until = now + 120000
    s.rev++
    return { state: s, reply: display(s, j) }
  }
  if (msg.cmd === 'offer') {
    if (msg.sport !== undefined && !isSport(msg.sport)) return invalid
    if (!peer || peer === me) return invalid
    if (!eligible(me) || !eligible(peer)) return busy
    if (msg.sport && [me, peer].some((p) => sportAt(JSON.parse(p.pose)) !== msg.sport))
      return { error: 'venue' }
    if (s && s.phase !== 'result') {
      if (s.phase === 'offer' && s.ids[0] === self && s.ids[1] === msg.peer && s.sport === msg.sport)
        return { reply: display(s, 0) }
      return busy
    }
    // Leave a short window for both screens to read the final score.
    if (s?.phase === 'result' && !s.received.every(Boolean) && s.until - now > resultTTL - 2000)
      return { state: s, reply: { error: 'settling' } }
    s = {
      id: freshToken(),
      phase: 'offer',
      sport: msg.sport,
      ids: [self, peer.uid],
      until: now + invitation,
      rev: 1,
    }
    return { state: s, reply: display(s, 0) }
  }
  if (!s || s.id !== msg.id) return { error: 'stale' }
  const i = s.ids.indexOf(self)
  if (msg.cmd === 'watch' && i < 0 && eligible(me) && s.game) return { reply: display(s, -1) }
  if (s.phase === 'lineup') {
    if (i < 0) return { error: 'denied' }
    if (msg.cmd === 'withdraw') {
      s.ids.splice(i, 1)
      s.teams.splice(i, 1)
      s.rev++
      return { state: s.ids.length ? s : null, reply: { closed: true } }
    }
    if (msg.cmd !== 'kickoff' || i !== 0 || new Set(s.teams).size !== 2) return invalid
  }
  if (i < 0) return { error: 'denied' }
  if (msg.cmd === 'cancel' && s.phase === 'offer') return { state: null, reply: { closed: true } }
  if (msg.cmd === 'accept' || msg.cmd === 'kickoff') {
    if (s.phase !== 'lineup' && (i !== 1 || msg.cmd !== 'accept')) return { error: 'denied' }
    if (msg.sport !== s.sport) return invalid
    if (s.phase === 'offer' || s.phase === 'lineup') {
      const pair = s.ids.map((id) => rows.find((p) => p.uid === id))
      if (!pair.every(eligible)) return busy
      if (s.sport && pair.some((p) => sportAt(JSON.parse(p.pose)) !== s.sport)) return { error: 'venue' }
      const people = pair.map((p) => ({
        name: p.nickname || seats[p.seat],
        look: JSON.parse(p.pose)[6] || 0,
      }))
      Object.assign(s, {
        phase: 'live',
        people,
        game: s.sport ? ballMatch(s.sport) : matchState(),
        start: 0,
        clock: 0,
        through: pair.map(() => null),
        queue: pair.map(() => []),
        seen: pair.map(() => now),
        seq: pair.map(() => 0),
        held: pair.map(() => 0),
        edges: pair.map(() => 0),
        until: now + grace,
      })
      if (s.teams)
        s.game.controllers = s.teams.map(
          (t, j) => t + 2 * s.teams.slice(0, j).filter((v) => v === t).length,
        )
    }
  } else if (msg.cmd === 'quit' || msg.cmd === 'cancel') {
    finish(s, now, i, '认输')
  } else if (msg.cmd === 'keys') {
    const mask = s.sport ? 255 : inputMask
    if (
      s.phase === 'offer' ||
      !valid(msg.held, mask) ||
      !valid(msg.press, mask) ||
      !validBatch(msg, mask) ||
      !Number.isSafeInteger(msg.seq) ||
      msg.seq < 1
    )
      return invalid
    if (s.phase === 'live') {
      if (msg.seq > s.seq[i]) {
        s.seq[i] = msg.seq
        acceptInput(s, i, msg)
        s.seen[i] = now
        if (!s.start && s.seq.every(Boolean)) s.start = now
        s.until = Math.max(...s.seen) + grace
        advance(s, now)
        if (s.game.stage === 'end') finish(s, now)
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
      `SELECT CASE WHEN p.member=? THEN r.duel END AS duel,
        CASE WHEN p.member=? THEN r.football END AS football,
        CASE WHEN p.member=? THEN r.basketball END AS basketball,
        m.started AS round,p.ready,
      p.member=? AS mine,substr(p.member,1,16) AS uid,p.nickname,p.seat,p.pose
      FROM rooms r JOIN players p ON p.room=r.id
      LEFT JOIN matches m ON m.room=r.id AND m.started=p.entered AND m.finished=0
      WHERE r.id=? AND r.expires>? AND p.updated>?`,
      member,
      member,
      member,
      member,
      id,
      now,
      cutoff,
    ).all()
    const me = rows.find((p) => p.mine)
    if (!me) return { error: 'expired' }
    // Offers name a sport. All subsequent inputs and spectator requests
    // address the original game by id, even if the user has moved courts.
    const opening = msg.cmd === 'offer' || msg.cmd === 'signup'
    const slots = columns.map((name) => me[name] && JSON.parse(me[name]))
    const index = opening
      ? columns.indexOf(msg.sport === undefined ? 'duel' : msg.sport)
      : slots.findIndex((s) => s && s.id === msg.id)
    if (index < 0) return { error: opening ? 'invalid' : 'stale' }
    const column = columns[index]
    for (const p of rows)
      p.busy = slots.some(
        (s, i) => i !== index && s && s.until > now && s.phase !== 'result' && s.ids.includes(p.uid),
      )
    const out = transition(slots[index], rows, me, msg, now)
    if (out.error) return out
    if (!('state' in out)) return out.reply
    const value = out.state ? JSON.stringify(out.state) : null
    const admitting = opening || msg.cmd === 'accept' || msg.cmd === 'kickoff'
    const guard = admitting ? occupied(column) : ''
    const invitees = admitting ? [id, now, JSON.stringify(out.state.ids)] : []
    const denied = admitting
      ? `EXISTS (SELECT 1 FROM (${guard}) WHERE uid IN (SELECT value FROM json_each(?)))`
      : ''
    const r = await sql(
      `UPDATE rooms SET ${column}=? WHERE id=? AND expires>? AND ${column} IS ?
        ${admitting ? 'AND NOT ' + denied : ''}`,
      value,
      id,
      now,
      me[column],
      ...invitees,
    ).run()
    if (r.meta.changes) return out.reply
    if (admitting && (await sql(`SELECT 1 WHERE ${denied}`, ...invitees).all()).results.length)
      return { error: 'busy' }
  }
  return { error: 'retry' }
}
