import { blastRadius, fuse, maxThrow, throwCooldown, validId } from '../src/ordnance.js'

// A round has a finite pool of grenades. Each seat/sequence becomes one
// event in the existing room inventory, which is replaced at the next start.
export function launch(batch, sql, filter, binding, pose, cmd, now) {
  if (!cmd || pose[4]) return
  const { kind, seq, distance, fromY, y, yaw } = cmd
  if (
    !['frag', 'smoke'].includes(kind) ||
    !Number.isSafeInteger(seq) ||
    seq < 1 ||
    seq > 999 ||
    ![distance, fromY, y, yaw].every(Number.isFinite) ||
    distance < 0 ||
    distance > maxThrow ||
    Math.abs(yaw) > 3.142 ||
    Math.abs(fromY) > 45 ||
    Math.abs(y - fromY) > 3
  )
    return
  const [id, member] = binding
  const [fromX, fromZ, , , , level = 0] = pose
  const x = fromX + Math.sin(yaw) * distance,
    z = fromZ + Math.cos(yaw) * distance
  const event = JSON.stringify({ kind, fromX, fromZ, fromY, x, y, z, level, distance })
  batch.push(
    sql(
      `UPDATE players SET ${kind}=${kind}-1,throw_seq=?,throw_at=elapsed
       FROM (SELECT ?-paused_ms-started AS elapsed FROM matches WHERE room=? AND mode=1)
       WHERE ${filter} AND health>0 AND ${kind}>0 AND throw_seq=?
       AND (throw_seq=0 OR elapsed-throw_at>=${throwCooldown})`,
      seq,
      now,
      id,
      ...binding,
      seq - 1,
    ),
    sql(
      `UPDATE matches SET loot=json_set(loot,
       (SELECT '$.t'||seat||'_'||throw_seq FROM players WHERE room=? AND member=?),
       json_set(?, '$.at', ?-paused_ms-started)) WHERE room=? AND mode=1 AND changes()=1`,
      id,
      member,
      event,
      now,
      id,
    ),
  )
}

// Advance the damage cursor with the victim's pose in the same transaction.
// A slow heartbeat may span several detonations. Count each once, even
// after the visual effect has expired or the thrower has been eliminated.
export function combatTick(pose, match, now, id, member) {
  const cover = Array.isArray(match.cover)
    ? match.cover.filter((k) => typeof k === 'string' && validId.test(k)).slice(0, 24)
    : []
  const radius2 = blastRadius ** 2
  const dx = "(json_extract(e.value,'$.x')-px)"
  const dz = "(json_extract(e.value,'$.z')-pz)"
  const distance2 = `(${dx}*${dx}+${dz}*${dz})`
  const due = `(json_extract(e.value,'$.at')+${fuse})`
  return {
    query: `SELECT clock,elapsed,json_extract(events,'$.air') AS air,coalesce((
      SELECT sum(80-cast(70*${distance2}/${radius2} AS INTEGER))
      FROM json_each(events) e
      WHERE e.key GLOB 't[0-5]_*' AND json_extract(e.value,'$.kind')='frag'
      AND ${due}>previous AND ${due}<=elapsed
      AND abs(json_extract(e.value,'$.level')-floorLevel)<2.4
      AND ${distance2}<=${radius2}
      AND e.key NOT IN (SELECT value FROM json_each(?))
    ),0) AS blast FROM (
      SELECT ?-r.paused_ms AS clock,?-r.paused_ms-r.started AS elapsed,
        r.loot AS events,p.blast_ms AS previous,? AS px,? AS pz,? AS floorLevel
      FROM matches r JOIN players p ON p.room=r.room WHERE r.room=? AND r.mode=1 AND p.member=?
    )`,
    params: [JSON.stringify(cover), now, now, pose[0], pose[1], pose[5] ?? 0, id, member],
  }
}
