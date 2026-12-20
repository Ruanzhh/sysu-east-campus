import { layout, field } from '../src/shift/layout.js'
import { advance, person } from '../src/shift/rules.js'
import { deadline } from '../src/nightRules.js'

// A single room clock drives one hunter for the entire party. Compare the
// revision inside the normal sync batch: concurrent senders may read the same
// world, but only one can apply it. Clients repeat an action until its ack.
export async function shiftMove(batch, sql, id, member, msg, now, expiry) {
  const { match, sequence } = msg
  if (
    match?.night !== true ||
    match.shift !== true ||
    !Number.isSafeInteger(match.round) ||
    match.round <= 0 ||
    match.out ||
    match.pause !== undefined
  )
    return
  const { results: rows } = await sql(
    `SELECT p.seat,p.pose,p.health,p.kits,p.member=? AS mine,p.sequence,
     CASE WHEN p.member=? THEN r.loot END AS state,r.paused_ms
     FROM matches r JOIN players p ON p.room=r.room AND p.entered=r.started
     WHERE r.room=? AND r.mode=3 AND r.started=? AND r.paused_at=0 AND r.finished=0
     AND json_extract(r.loot,'$.shift')=1 AND p.updated>? AND p.eliminated=0 ORDER BY p.seat`,
    member,
    member,
    id,
    match.round,
    expiry,
  ).all()
  const me = rows.find((p) => p.mine)
  if (!me || me.sequence >= sequence) return
  const elapsed = now - me.paused_ms - match.round
  if (elapsed < 0 || elapsed >= deadline) return
  const s = JSON.parse(me.state),
    version = s.rev
  const map = field(layout(match.round, s.level), s)
  const actors = rows.map((p) =>
    person(p.seat, p.mine ? msg.pose : JSON.parse(p.pose), map, p.health, p.kits),
  )
  const transmitter = actors.find((a) => a.seat === me.seat)
  const bag = s.people[me.seat]
  if (bag) {
    const live = transmitter.hp > 0 && transmitter.present && !bag.hidden && !bag.waiting
    // Only opt-in and a short-lived sound are replicated. Audio is direct-only.
    // 1-2 proximity, 3-6 also consent to same-round walkie-talkie.
    // T remains proximity-only, Y is the separate battery-powered press.
    const code = match.voice
    delete bag.tuned
    delete bag.tx
    if (live && Number.isInteger(code) && code >= 1 && code <= 6) {
      const t = elapsed / 1000
      bag.voice = t + 2.5
      if (code >= 3 && bag.power > 0) bag.tuned = true
      if (bag.tuned && (code === 4 || code === 5)) bag.tx = t + 0.55
      if (code === 2 || code === 6 || (code === 4 && bag.tuned)) bag.speech = t + 0.52
    } else delete bag.voice
  }
  const command = match.act && { ...match.act, seat: me.seat }
  const result = advance(s, match.round, actors, elapsed / 1000, command)
  batch.push(
    sql(
      `UPDATE matches SET loot=? WHERE room=? AND mode=3 AND started=? AND paused_at=0 AND finished=0
     AND json_extract(loot,'$.shift')=1 AND json_extract(loot,'$.rev')=?
     AND EXISTS(SELECT 1 FROM players WHERE room=matches.room AND member=? AND entered=matches.started
     AND eliminated=0 AND sequence<? AND updated>?)`,
      JSON.stringify(result),
      id,
      match.round,
      version,
      member,
      sequence,
      expiry,
    ),
  )
  const edits = []
  for (const [index, a] of actors.entries()) {
    const before = rows[index]
    if (a.hp !== before.health || a.kits !== before.kits || a.escaped)
      edits.push([a.seat, a.hp, a.kits, a.escaped ? 2 : 0])
  }
  if (!edits.length) return
  // changes() binds every change of health, kit or escape status to the
  // winning revision. No elapsed time or damage is supplied by the caller.
  batch.push(
    sql(
      `UPDATE players SET health=json_extract(e.value,'$[1]'),kits=json_extract(e.value,'$[2]'),
      exposure=CASE WHEN json_extract(e.value,'$[1]')>0 THEN 0 WHEN health>0 THEN ? ELSE exposure END,
      eliminated=json_extract(e.value,'$[3]')
     FROM json_each(?) e WHERE players.room=? AND players.entered=? AND players.eliminated=0
     AND players.seat=json_extract(e.value,'$[0]') AND changes()=1`,
      now - me.paused_ms,
      JSON.stringify(edits),
      id,
      match.round,
    ),
  )
}
