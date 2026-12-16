import { supplies, kindAt, zonePeriod, zoneDamage, heal } from '../src/supplies.js'
// Run these statements inside the room batch, before replacing the previous pose.
export function survival(batch, sql, id, member, msg, now, expiry) {
  const { sequence, pose, match } = msg
  const fresh = 'room=? AND member=? AND sequence<? AND updated>?'
  const args = [id, member, sequence, expiry]
  const ready = match?.ready === true ? 1 : 0
  batch.push(sql('UPDATE players SET ready=? WHERE ' + fresh + ' AND ready<>?', ready, ...args, ready))
  if (match?.start === true) {
    batch.push(
      sql(
        `UPDATE rooms SET started=?,finished=0,winner=NULL,loot='{}'
    WHERE id=? AND owner=? AND expires>? AND (started=0 OR finished>0)
    AND EXISTS(SELECT 1 FROM players WHERE ${fresh} AND ready=1)
    AND (SELECT count(*) FROM players WHERE room=? AND ready=1 AND updated>?)>=2`,
        now,
        id,
        member,
        now,
        ...args,
        id,
        expiry,
      ),
    )
    // A random permutation gives every participant a distinct outdoor landmark.
    const slots = [0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    for (let i = slots.length - 1; i > 0; i--) {
      const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
      ;[slots[i], slots[j]] = [slots[j], slots[i]]
    }
    batch.push(
      sql(
        `UPDATE players SET entered=?,spawn=json_extract(?, '$['||seat||']'),
     eliminated=0,exposure=0,ready=0,health=100,wounds=0,kits=0,scooter=0,gear='hand',fight=NULL,strike_pose=NULL
     WHERE room=? AND ready=1 AND updated>? AND EXISTS
     (SELECT 1 FROM rooms WHERE id=? AND owner=? AND started=?)`,
        now,
        JSON.stringify(slots),
        id,
        expiry,
        id,
        member,
        now,
      ),
    )
  }
  if (Number.isSafeInteger(match?.round) && match.round > 0) {
    const elapsed = now - match.round
    const radius = radiusAt(elapsed)
    const outside = elapsed > 210000 || Math.hypot(pose[0], pose[1] + 90) > radius
    // exposure holds the start of the current incomplete outside interval.
    // Damage reported by the defender is monotone so retries cannot apply it twice.
    const wounds =
      Number.isSafeInteger(match.wounds) && match.wounds >= 0 && match.wounds <= 5000 ? match.wounds : 0
    const filter = fresh + ' AND entered=? AND eliminated=0'
    const binding = [...args, match.round]
    const ticks = outside
      ? 'CASE WHEN exposure>0 THEN max(0,cast((?-exposure)/' + zonePeriod + ' AS INTEGER)) ELSE 0 END'
      : '0'
    batch.push(
      sql(
        `UPDATE players SET health=max(0,health-max(0,?-wounds)-${zoneDamage}*(${ticks})),
      wounds=max(wounds,?),exposure=${outside ? 'CASE WHEN exposure=0 THEN ? ELSE exposure+' + zonePeriod + '*(' + ticks + ') END' : '0'},
      eliminated=? WHERE ${filter}`,
        wounds,
        ...(outside ? [now] : []),
        wounds,
        ...(outside ? [now, now] : []),
        match.out === true ? 1 : 0,
        ...binding,
      ),
    )
    const item = Number.isInteger(match.pick) ? supplies[match.pick] : null
    if (item && !pose[4] && !pose[5] && Math.hypot(item.x - pose[0], item.z - pose[1]) <= 3) {
      const kind = kindAt(item.id, match.round)
      const path = '$.s' + item.id
      const effect = {
        bike: 'scooter=1',
        kit: 'kits=kits+1',
        glove: "gear='glove'",
        spark: "gear='spark'",
      }[kind]
      // Both statements run in the room transaction, so only one player can claim a drop.
      batch.push(
        sql(
          `UPDATE players SET ${effect} WHERE ${filter} AND health>0
        AND EXISTS(SELECT 1 FROM rooms WHERE id=? AND started=? AND finished=0 AND json_extract(loot,?) IS NULL)`,
          ...binding,
          id,
          match.round,
          path,
        ),
      )
      batch.push(sql('UPDATE rooms SET loot=json_set(loot,?,1) WHERE id=? AND changes()=1', path, id))
    }
    if (match.heal === true)
      batch.push(
        sql(
          `UPDATE players SET kits=kits-1,health=min(100,health+?) WHERE ${filter} AND kits>0 AND health BETWEEN 1 AND 99`,
          heal,
          ...binding,
        ),
      )
  }
  // A disconnected participant cannot come back to life when a seat is reused.
  batch.push(
    sql(
      `UPDATE players SET eliminated=1 WHERE room=? AND entered>0 AND eliminated=0
   AND (health<=0 OR updated<=?)`,
      id,
      expiry,
    ),
  )
  batch.push(
    sql(
      `UPDATE rooms SET finished=?,winner=(SELECT substr(member,1,16) FROM players
   WHERE room=rooms.id AND entered=rooms.started AND eliminated=0 LIMIT 1)
   WHERE id=? AND started>0 AND finished=0 AND
   (SELECT count(*) FROM players WHERE room=rooms.id AND entered=rooms.started AND eliminated=0)<=1`,
      now,
      id,
    ),
  )
}
export function radiusAt(ms) {
  return Math.max(0, 1160 * (1 - Math.max(0, ms - 30000) / 180000))
}
