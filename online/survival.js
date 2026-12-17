import { nightMove } from './night.js'
import { deadline } from '../src/nightRules.js'
import { capacity, supplies, kindAt, zonePeriod, zoneDamage, heal } from '../src/supplies.js'
// Run these statements inside the room batch, before replacing the previous pose.
export function survival(batch, sql, id, member, msg, now, expiry) {
  const { sequence, pose, match } = msg
  const fresh = 'room=? AND member=? AND sequence<? AND updated>?'
  const args = [id, member, sequence, expiry]
  const night = match?.night === true,
    mode = night ? 2 : 1
  const ready = match?.ready === true ? mode : 0
  batch.push(sql('UPDATE players SET ready=? WHERE ' + fresh + ' AND ready<>?', ready, ...args, ready))
  if (match?.start === true) {
    batch.push(
      sql(
        `UPDATE rooms SET started=?,paused_at=0,paused_ms=0,finished=0,winner=NULL,loot=?
    WHERE id=? AND owner=? AND expires>? AND (started=0 OR finished>0)
    AND EXISTS(SELECT 1 FROM players WHERE ${fresh} AND ready=?)
    AND (SELECT count(*) FROM players WHERE room=? AND ready=? AND updated>?)>=?`,
        now,
        night ? JSON.stringify({ night: 1, done: 0, escaped: 0 }) : '{}',
        id,
        member,
        now,
        ...args,
        mode,
        id,
        mode,
        expiry,
        night ? 1 : 2,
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
        `UPDATE players SET entered=?,pose=${night ? "json_set(pose,'$[4]',0,'$[3]',0)" : 'pose'},spawn=json_extract(?, '$['||seat||']'),
     eliminated=0,exposure=0,ready=0,health=100,wounds=0,kits=?,scooter=0,gear='hand',ammo=0,spare='hand',spare_ammo=0,weapon_slot=1,fight=NULL,strike_pose=NULL,trip=NULL
     WHERE room=? AND ready=? AND updated>? AND EXISTS
     (SELECT 1 FROM rooms WHERE id=? AND owner=? AND started=?)`,
        now,
        JSON.stringify(slots),
        night ? 1 : 0,
        id,
        mode,
        expiry,
        id,
        member,
        now,
      ),
    )
  }
  if (Number.isSafeInteger(match?.round) && match.round > 0) {
    // Only an authenticated host with a fresh command can stop the round clock.
    // Keep wall time for heartbeats, invitation expiry and disconnect detection.
    if (match.pause === true) {
      batch.push(
        sql(
          `UPDATE rooms SET paused_at=? WHERE id=? AND owner=? AND started=?
        AND paused_at=0 AND finished=0 AND EXISTS(SELECT 1 FROM players WHERE ${fresh})`,
          now,
          id,
          member,
          match.round,
          ...args,
        ),
      )
    }
    batch.push(
      sql(
        `UPDATE rooms SET paused_ms=paused_ms+max(0,?-paused_at),paused_at=0
      WHERE id=? AND started=? AND paused_at>0 AND finished=0 AND
      ((? AND owner=? AND EXISTS(SELECT 1 FROM players WHERE ${fresh})) OR
       NOT EXISTS(SELECT 1 FROM players WHERE room=rooms.id AND member=rooms.owner AND updated>?))`,
        now,
        id,
        match.round,
        match.pause === false ? 1 : 0,
        member,
        ...args,
        expiry,
      ),
    )
    // The same round clock drives the circle and partial exposure intervals.
    const distance = Math.hypot(pose[0], pose[1] + 90)
    const wounds =
      Number.isSafeInteger(match.wounds) && match.wounds >= 0 && match.wounds <= 5000 ? match.wounds : 0
    const filter =
      fresh +
      " AND entered=? AND eliminated=0 AND EXISTS(SELECT 1 FROM rooms WHERE id=players.room AND started=players.entered AND paused_at=0 AND finished=0 AND json_extract(loot,'$.night') IS NULL)"
    const binding = [...args, match.round]
    if (match.out === true)
      batch.push(
        sql(`UPDATE players SET eliminated=1 WHERE ${fresh} AND entered=? AND eliminated=0`, ...binding),
      )
    if (night) nightMove(batch, sql, id, match, pose, now, fresh, binding, wounds)
    else {
      const ticks = `CASE WHEN exposure>0 AND outside THEN max(0,cast((clock-exposure)/${zonePeriod} AS INTEGER)) ELSE 0 END`
      batch.push(
        sql(
          `UPDATE players SET health=max(0,health-max(0,?-wounds)-${zoneDamage}*(${ticks})),
      wounds=max(wounds,?),exposure=CASE WHEN NOT outside THEN 0 WHEN exposure=0 THEN clock ELSE exposure+${zonePeriod}*(${ticks}) END,
      eliminated=?
      FROM (SELECT ?-paused_ms AS clock, ?-paused_ms-started>=? AS outside FROM rooms WHERE id=?) AS timer
      WHERE ${filter}`,
          wounds,
          wounds,
          match.out === true ? 1 : 0,
          now,
          now,
          zoneArrival(distance),
          id,
          ...binding,
        ),
      )
      if (match.slot === 1 || match.slot === 2) {
        batch.push(
          sql(
            `UPDATE players SET gear=spare,ammo=spare_ammo,spare=gear,spare_ammo=ammo,weapon_slot=?
          WHERE ${filter} AND health>0 AND spare<>'hand' AND weapon_slot<>?`,
            match.slot,
            ...binding,
            match.slot,
          ),
        )
      }
      const item = Number.isInteger(match.pick) ? supplies[match.pick] : null
      if (item && !pose[4] && !pose[5] && Math.hypot(item.x - pose[0], item.z - pose[1]) <= 3) {
        const kind = kindAt(item.id, match.round)
        const path = '$.s' + item.id
        // Fill the empty slot first. With two occupied slots only replace the equipped one.
        const fill = "gear<>'hand' AND spare='hand'"
        const effect =
          kind === 'bike'
            ? 'scooter=1'
            : kind === 'kit'
              ? 'kits=kits+1'
              : `spare=CASE WHEN ${fill} THEN gear ELSE spare END,
           spare_ammo=CASE WHEN ${fill} THEN ammo ELSE spare_ammo END,
           weapon_slot=CASE WHEN ${fill} THEN 3-weapon_slot ELSE weapon_slot END,
           gear='${kind}',ammo=${capacity[kind] ?? 0}`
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
  }
  // A disconnected participant cannot come back to life when a seat is reused.
  batch.push(
    sql(
      `UPDATE players SET eliminated=1 WHERE room=? AND entered>0 AND eliminated=0
   AND (updated<=? OR (health<=0 AND NOT EXISTS(
     SELECT 1 FROM rooms r WHERE r.id=players.room AND r.started=players.entered AND json_extract(r.loot,'$.night')
     AND (CASE WHEN r.paused_at>0 THEN r.paused_at ELSE ? END)-r.paused_ms-players.exposure<20000
     AND EXISTS(SELECT 1 FROM players helper WHERE helper.room=r.id AND helper.entered=r.started
     AND helper.health>0 AND helper.eliminated=0 AND helper.kits>0 AND helper.updated>?)
   )))`,
      id,
      expiry,
      now,
      expiry,
    ),
  )
  batch.push(
    sql(
      `UPDATE rooms SET finished=?,winner=CASE WHEN json_extract(loot,'$.night') THEN NULL ELSE (SELECT substr(member,1,16) FROM players
   WHERE room=rooms.id AND entered=rooms.started AND eliminated=0 LIMIT 1) END
   WHERE id=? AND started>0 AND finished=0 AND (
   (SELECT count(*) FROM players WHERE room=rooms.id AND entered=rooms.started AND eliminated=0)<= CASE WHEN json_extract(loot,'$.night') THEN 0 ELSE 1 END
   OR (json_extract(loot,'$.night') AND (CASE WHEN paused_at>0 THEN paused_at ELSE ? END)-paused_ms-started>=${deadline}))`,
      now,
      id,
      now,
    ),
  )
}

// Waiting time (s), contraction time (s), target radius (m).
const phases = [
  [60, 60, 700],
  [45, 45, 400],
  [30, 40, 200],
  [25, 30, 80],
  [20, 20, 25],
  [15, 20, 0],
]
const initialRadius = 1160
const stages = []
for (const [wait, duration, target] of phases) {
  const last = stages.at(-1)
  const start = (last?.end ?? 0) + wait * 1000
  stages.push({ start, end: start + duration * 1000, from: last?.target ?? initialRadius, target })
}

// First millisecond outside. A player on a circle's edge remains safe
// for the entire hold. The last closure also removes the centre point.
export function zoneArrival(distance) {
  if (distance > initialRadius) return 0
  for (const { start, end, from, target } of stages) {
    if (distance > target)
      return start + Math.floor(((end - start) * (from - distance)) / (from - target)) + 1
  }
  return stages.at(-1).end
}

export function zoneAt(ms) {
  const i = stages.findIndex((s) => ms < s.end)
  if (i < 0) return { stage: stages.length, phase: 'closed', remaining: 0, radius: 0, nextRadius: 0 }
  const { start, end, from, target } = stages[i]
  const waiting = ms < start
  return {
    stage: i + 1,
    phase: waiting ? 'wait' : 'shrink',
    remaining: (waiting ? start : end) - ms,
    radius: waiting ? from : from - ((from - target) * (ms - start)) / (end - start),
    nextRadius: target,
  }
}
