import { atStation, captureMs, stationRadius, glideMs } from '../src/battleRules.js'
import { capacity } from '../src/supplies.js'

// A silent client cannot defend a site or finish a timer on reconnect.
const presenceMs = 2400

// Inspect the previous committed poses before moving this player. A missing
// previous pose in the disk means a new entry, even if the same player left
// and returned between two opponents' syncs. No station SQL away from a site.
export function enterStation(batch, sql, site, now, filter, binding) {
  const [id, member, , , round] = binding
  const { key, x, z, start, end } = site
  const dx = "(json_extract(pose,'$[0]') - (" + x + '))'
  const dz = "(json_extract(pose,'$[1]') - (" + z + '))'
  // The previous combat tick is stamped in game milliseconds (blast_ms),
  // unlike updated which includes lobby traffic and time spent paused.
  // 0 empty, 1 sender only, 2 opponent present. One timer suffices because
  // the windows never overlap. Only a transition writes the match row.
  const occupied = `SELECT coalesce(max(CASE WHEN member=? THEN 1 ELSE 2 END),0) FROM players
      WHERE room=? AND entered=? AND health>0 AND eliminated=0 AND blast_ms>=elapsed-${presenceMs}
      AND json_extract(pose,'$[4]')=0 AND coalesce(json_extract(pose,'$[5]'),0)=0
      AND json_extract(pose,'$[8]') IS NULL AND ${dx}*${dx}+${dz}*${dz}<=${stationRadius ** 2}`
  const cancel = `occupied=2 OR elapsed>=${end - captureMs}`
  const restart = `occupied<>1 OR json_extract(loot,'$.hold.by') IS NOT ? OR json_extract(loot,'$.hold.key') IS NOT '${key}'`
  batch.push(
    sql(
      `UPDATE matches SET loot=CASE WHEN ${cancel} THEN json_remove(loot,'$.hold')
       ELSE json_set(loot,'$.hold',json_object('key','${key}','by',?,'since',elapsed)) END
     FROM (SELECT elapsed,(${occupied}) AS occupied FROM (
       SELECT ?-paused_ms-started AS elapsed FROM matches WHERE room=? AND mode=1))
     WHERE room=? AND mode=1 AND started=? AND paused_at=0 AND finished=0 AND json_extract(loot,'$.air')
       AND elapsed BETWEEN ${start} AND ${end - 1} AND json_extract(loot,'$.${key}') IS NULL
       AND (${restart})
       AND (NOT (${cancel}) OR json_extract(loot,'$.hold') IS NOT NULL)
       AND EXISTS(SELECT 1 FROM players WHERE ${filter} AND health>0)`,
      member.slice(0, 16),
      member,
      id,
      round,
      now,
      id,
      id,
      round,
      member.slice(0, 16),
      ...binding,
    ),
  )
}

// Resolve only after this tick's damage. The grant and the winner are one
// atomic room batch, just like the single-use cargo pickup.
export function claimStation(batch, sql, site, now, filter, binding) {
  const [id, member, , , round] = binding
  const { key, end } = site
  const gain = key === 'recon' ? 'smoke=smoke+1' : `armor=${capacity.armor},kits=kits+1,frag=frag+1`
  batch.push(
    sql(
      `UPDATE players SET ${gain} WHERE ${filter} AND health>0 AND EXISTS(
      SELECT 1 FROM matches WHERE room=? AND mode=1 AND started=? AND json_extract(loot,'$.air')
      AND json_extract(loot,'$.${key}') IS NULL AND json_extract(loot,'$.hold.key')='${key}'
      AND json_extract(loot,'$.hold.by')=? AND ?-paused_ms-started
        BETWEEN json_extract(loot,'$.hold.since')+${captureMs} AND ${end - 1})`,
      ...binding,
      id,
      round,
      member.slice(0, 16),
      now,
    ),
    sql(
      `UPDATE matches SET loot=json_remove(json_set(loot,'$.${key}',?),'$.hold')
         WHERE room=? AND mode=1 AND started=? AND changes()=1`,
      member.slice(0, 16),
      id,
      round,
    ),
  )
}

export function stationStatus(plan, loot, rows, self, elapsed) {
  const result = {}
  for (const site of plan.stations) {
    const { key, start, end } = site
    if (loot[key]) {
      result[key] = { won: true, mine: loot[key] === self.uid }
    } else if (elapsed >= start && elapsed < end) {
      const present = rows.filter(
        (p) =>
          p.round === self.round &&
          !p.eliminated &&
          p.health > 0 &&
          elapsed - p.combat_ms <= presenceMs &&
          elapsed >= p.drop_at + glideMs &&
          atStation(JSON.parse(p.pose), site),
      )
      if (present.length > 1) result[key] = { contested: true }
      else if (present.length && loot.hold?.key === key && loot.hold.by === present[0].uid)
        result[key] = { since: loot.hold.since, mine: loot.hold.by === self.uid }
    }
  }
  return result
}
