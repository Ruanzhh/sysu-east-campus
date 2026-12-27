import { outageMs, relayLine } from '../src/nightPower.js'
import { puzzleFor, replay } from '../src/nightPuzzles.js'
import { deadline, routeFor, inReach } from '../src/nightRules.js'

// A grant belongs to the member in this seat and expires with the match.
export const freePlayer = `(nickname='administer' OR EXISTS (
  SELECT 1 FROM matches g WHERE g.room=players.room AND g.started=players.entered AND g.mode=2 AND g.finished=0
    AND json_extract(g.loot,'$.supervision.'||players.seat||'.id')=substr(players.member,1,16)
    AND json_extract(g.loot,'$.supervision.'||players.seat||'.free')=1))`

// The room's round-specific loot document also holds the shared case progress.
// Claim bits and the escape count change in the same D1 batch as the player's pose.
export function nightMove(batch, sql, id, match, pose, now, fresh, binding, wounds, unrestricted) {
  const live = fresh + ' AND entered=? AND eliminated=0 AND health>0'
  const clock =
    "started=? AND finished=0 AND paused_at=0 AND json_extract(loot,'$.night')=1 AND json_extract(loot,'$.shift') IS NULL AND (json_extract(loot,'$.story')=1 OR ?-started-paused_ms<?)"
  const args = [match.round, now, deadline]
  const immune = `?=1 AND ${freePlayer}`
  batch.push(
    sql(
      `UPDATE players SET health=CASE WHEN ${immune} THEN health ELSE max(0,health-max(0,?-wounds)) END,wounds=max(wounds,?),
 exposure=CASE WHEN ${immune} THEN exposure WHEN health<=max(0,?-wounds) THEN ?-(SELECT paused_ms FROM matches WHERE room=players.room AND mode=2) ELSE exposure END
 WHERE ${live} AND EXISTS(SELECT 1 FROM matches WHERE room=? AND mode=2 AND ${clock}
 AND coalesce(json_extract(loot,'$.attempt'),0)=?)`,
      Number(unrestricted),
      wounds,
      wounds,
      Number(unrestricted),
      wounds,
      now,
      ...binding,
      id,
      ...args,
      Number.isSafeInteger(match.attempt) ? match.attempt : 0,
    ),
  )
  const legacy=clock+" AND json_extract(loot,'$.story') IS NULL"
  // Save the transition once, in the same transaction as the second clue.
  function tripBreaker() {
    batch.push(
      sql(
        `UPDATE matches SET loot=json_set(loot,'$.powerAt',?-started-paused_ms)
      WHERE room=? AND mode=2 AND ${legacy} AND changes()=1
      AND json_extract(loot,'$.done') IN (7,11,13) AND json_extract(loot,'$.powerAt') IS NULL`,
        now,
        id,
        ...args,
      ),
    )
  }
  if (
    !match.out &&
    Number.isInteger(match.relay) &&
    (match.relay === -1 || match.relay === relayLine(match.round))
  ) {
    const first = match.relay === -1
    // An acknowledgement must come from a different, live seat in this very round.
    batch.push(
      sql(
        `UPDATE matches SET loot=json_set(loot,
      ${first ? "'$.caller',(SELECT seat FROM players WHERE room=matches.room AND member=?)" : "'$.powerBack',1"})
      WHERE room=? AND mode=2 AND ${legacy}
      AND json_extract(loot,'$.done') IN (7,11,13)
      AND ?-started-paused_ms < json_extract(loot,'$.powerAt')+?
      AND json_extract(loot,'$.powerBack') IS NULL
      AND json_extract(loot,'$.caller') IS ${first ? '' : 'NOT '}NULL
      AND (SELECT count(*) FROM players WHERE room=matches.room AND entered=matches.started
        AND updated>? AND eliminated=0 AND health>0)>=2
      AND EXISTS(SELECT 1 FROM players WHERE ${live}
        ${first ? '' : "AND seat<>json_extract(matches.loot,'$.caller')"})`,
        ...(first ? [binding[1]] : []),
        id,
        ...args,
        now,
        outageMs,
        binding[3],
        ...binding,
      ),
    )
  }
  const exit = match.skipToExit === true
  if ((exit || match.skipFirst === true) && !match.out) {
    // Keep an already solved third clue and leave exactly one investigation open.
    batch.push(
      sql(
        `UPDATE matches SET loot=json_set(loot,'$.done',
      CASE WHEN ?=1 THEN 15 WHEN json_extract(loot,'$.done')=9 THEN 11 ELSE 7 END)
      WHERE room=? AND mode=2 AND ${legacy} AND json_extract(loot,'$.done')<15
      AND (?=1 OR json_extract(loot,'$.done') IN (0,1,3,5,9))
      AND EXISTS(SELECT 1 FROM players WHERE ${live} AND nickname='administer')`,
        Number(exit),
        id,
        ...args,
        Number(exit),
        ...binding,
      ),
    )
    if (!exit) tripBreaker()
    return
  }
  if (Number.isInteger(match.rescue) && !pose[4]) {
    // Both sides must be in this round and on the same floor. A rescue costs the helper's kit.
    batch.push(
      sql(
        `UPDATE players SET health=50,exposure=0
   WHERE room=? AND entered=? AND seat=? AND eliminated=0 AND health=0 AND exposure>0 AND updated>?
   AND abs(coalesce(json_extract(pose,'$[5]'),0)-?)<1
   AND (json_extract(pose,'$[0]')-?)*(json_extract(pose,'$[0]')-?)+(json_extract(pose,'$[1]')-?)*(json_extract(pose,'$[1]')-?)<=16
   AND EXISTS(SELECT 1 FROM matches WHERE room=? AND mode=2 AND ${clock} AND ?-paused_ms-players.exposure<20000)
   AND EXISTS(SELECT 1 FROM players WHERE ${live} AND kits=1)`,
        id,
        match.round,
        match.rescue,
        binding[3],
        pose[5] || 0,
        pose[0],
        pose[0],
        pose[1],
        pose[1],
        id,
        ...args,
        now,
        ...binding,
      ),
    )
    batch.push(sql(`UPDATE players SET kits=0 WHERE ${live} AND changes()=1`, ...binding))
  }
  if (!Number.isInteger(match.clue) || match.out) return
  const point = routeFor(match.round)[match.clue]
  if (!point || !inReach(point, pose)) return
  if (point.game && !replay(puzzleFor(match.round, point), match.inputs)?.solved) return
  if (point.i === 4) {
    batch.push(
      sql(
        `UPDATE players SET eliminated=2 WHERE ${live} AND EXISTS
   (SELECT 1 FROM matches WHERE room=? AND mode=2 AND ${legacy} AND json_extract(loot,'$.done')=15)`,
        ...binding,
        id,
        ...args,
      ),
    )
    batch.push(
      sql(
        "UPDATE matches SET loot=json_set(loot,'$.escaped',json_extract(loot,'$.escaped')+1) WHERE room=? AND mode=2 AND changes()=1",
        id,
      ),
    )
  } else {
    batch.push(
      sql(
        `UPDATE matches SET loot=json_set(loot,'$.done',json_extract(loot,'$.done') | ?)
   WHERE room=? AND mode=2 AND ${legacy} AND (?=0 OR json_extract(loot,'$.done')>0)
   AND EXISTS(SELECT 1 FROM players WHERE ${live})`,
        1 << point.i,
        id,
        ...args,
        point.i,
        ...binding,
      ),
    )
    if (point.game) tripBreaker()
  }
}
