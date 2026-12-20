import { finishWindow, raceLimit } from '../src/skyDrive.js'

export const courts = ['duel', 'football', 'basketball']
export const grids = ['circuit', 'item_race']

// Called only when a seat changes hands. Check other games' current
// participants in the same write, without comparing their moving clocks,
// car positions or scores. The caller binds the room and server time.
export function occupied(except) {
  const checks = []
  if (except !== 'match')
    checks.push(
      'p.ready>0 OR EXISTS (SELECT 1 FROM matches m WHERE m.room=p.room AND m.started=p.entered AND m.finished=0)',
    )
  for (const key of courts)
    if (key !== except)
      checks.push(
        `(json_extract(r.${key},'$.until')>stamp AND json_extract(r.${key},'$.phase')<>'result'
      AND substr(p.member,1,16) IN (SELECT value FROM json_each(r.${key},'$.ids')))`,
      )
  for (const key of grids)
    if (key !== except)
      checks.push(
        `(r.${key} IS NOT NULL AND EXISTS (
      SELECT 1 FROM json_each(r.${key},'$.drivers') d
       WHERE json_extract(d.value,'$.id')=substr(p.member,1,16)
         AND NOT json_extract(d.value,'$.out') AND NOT json_extract(d.value,'$.car.finish')
         AND (json_extract(r.${key},'$.start')=0 OR
           stamp-json_extract(r.${key},'$.start') < min(${raceLimit},coalesce((
             SELECT min(nullif(json_extract(value,'$.car.finish'),0)) + ${finishWindow}
             FROM json_each(r.${key},'$.drivers')), ${raceLimit})))))`,
      )
  return `SELECT substr(p.member,1,16) AS uid FROM rooms r JOIN players p ON p.room=r.id
     CROSS JOIN (SELECT ? AS target,? AS stamp) WHERE r.id=target AND (${checks.join(' OR ')})`
}

const modes = ['', 'battle', 'night', 'shift']

// The invite owner and the captains have separate lifetimes. A missing
// captain can't leave the remaining team stuck behind a pause screen.
export function handover(sql, id, now, cutoff) {
  return sql(
    `UPDATE matches SET captain=coalesce((
        SELECT member FROM players WHERE room=matches.room AND entered=matches.started
          AND updated>? AND eliminated=0 ORDER BY signup,seat LIMIT 1),''),
      paused_ms=paused_ms+CASE WHEN paused_at>0 THEN max(0,?-paused_at) ELSE 0 END,paused_at=0
     WHERE room=? AND finished=0 AND NOT EXISTS(
        SELECT 1 FROM players WHERE room=matches.room AND member=matches.captain
          AND entered=matches.started AND updated>? AND eliminated=0)`,
    cutoff,
    now,
    id,
    cutoff,
  )
}

// Show a single game's detailed state. The rest of the lobby only needs
// public roster labels, so it never merges another team's clock or loot.
export function partyView(matches, rows, self, request) {
  const running = matches.filter((game) => !game.finished)
  const queues = new Map()
  for (const p of rows) {
    const active = running.find((g) => g.started === p.entered)
    p.round = active?.started || 0
    p.game = modes[active?.mode || Math.min(p.ready, 3)]
    p.captain = active?.leader === p.uid
    if (!p.ready) continue
    const first = queues.get(p.game)
    if (!first || first.signup > p.signup) queues.set(p.game, p)
  }
  for (const first of queues.values()) first.captain = true
  const selected = self.game || request?.view
  if (modes.includes(selected) && selected) {
    const game = matches.find((g) => modes[g.mode] === selected)
    if (!self.game && !request.watch && !game?.finished) return
    return game
  }
  return (
    matches.find((g) => g.started === request?.round) ??
    running[0] ??
    matches.find((g) => g.started === self.entered)
  )
}
