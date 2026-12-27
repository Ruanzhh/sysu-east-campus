import { guns, gun, battleHealth, roundHealth } from '../src/arsenal.js'
import {
  atStation,
  autoExit,
  glideMs,
  cargoTime,
  routeForBattle,
  battleArrival,
  classicStages,
  zonePeriod,
  zoneRates,
} from '../src/battleRules.js'
import { newShift, difficultyIndex } from '../src/shift/rules.js'
import { occupied } from './teams.js'
import { enterStation, claimStation } from './stations.js'
import { replaySeconds } from '../src/absence/chapters.js'
import {introState} from '../src/absence/story.js'
import { nightMove } from './night.js'
import { combatTick, launch } from './equipment.js'
import { deadline } from '../src/nightRules.js'
import { tank, speedLimit, capacity, dropSlots, supplies, kindAt, heal } from '../src/supplies.js'
// All case expressions use static weapon definitions. Never interpolate a packet.
export function weaponSQL(prop, fallback = 0, field = 'gear') {
  return (
    'CASE ' +
    field +
    Object.entries(guns)
      .map(([k, w]) => " WHEN '" + k + "' THEN " + w[prop])
      .join('') +
    ' ELSE ' +
    fallback +
    ' END'
  )
}
const magSize = weaponSQL('mag')
const reloadMs = weaponSQL('reload')
// Charge every completed interval, including packets delayed across a phase
// change. Each rate increase affects only ticks at or after its boundary.
// All operands are integer milliseconds on the same pause-adjusted clock.
const ticks = `cast((clock-exposure)/${zonePeriod} AS INTEGER)`
const lastTick = `(elapsed-(clock-exposure)%${zonePeriod})`
const burn = zoneRates
  .map(({ damage, tactical, classic }, i) => {
    if (!i) return `${damage}*${ticks}`
    const boundary = `(CASE WHEN air THEN ${tactical} ELSE ${classic} END)`
    const count = `min(${ticks},max(0,cast((${lastTick}+${zonePeriod}-${boundary})/${zonePeriod} AS INTEGER)))`
    return `${damage - zoneRates[i - 1].damage}*${count}`
  })
  .join('+')
const zoneLoss = `CASE WHEN outside AND exposure>0 AND clock-exposure>=${zonePeriod} THEN ${burn} ELSE 0 END`

// Run these statements inside the room batch, before replacing the previous pose.
export function survival(batch, sql, id, member, msg, now, expiry) {
  const { sequence, pose, match } = msg
  const fresh = 'room=? AND member=? AND sequence<? AND updated>?'
  const args = [id, member, sequence, expiry]
  const night = match?.night === true,
    shift = night && match.shift === true,
    mode = shift ? 3 : night ? 2 : 1
  // All difficulty choices belong to the same shift queue. Keep the
  // original signup order when the captain changes the difficulty.
  const difficulty = difficultyIndex(match?.difficulty)
  const top = shift ? 5 : mode
  const ready = match?.ready === true ? mode + (shift ? difficulty : 0) : 0
  if (ready) {
    batch.push(
      sql(
        `UPDATE players SET ready=?,signup=CASE WHEN min(ready,3)=? THEN signup
        ELSE (SELECT coalesce(max(signup),0)+1 FROM players WHERE room=?) END
       WHERE ${fresh} AND ready<>? AND NOT EXISTS(
         SELECT 1 FROM matches WHERE room=players.room AND finished=0 AND
         (mode=? OR started=players.entered))
         AND substr(member,1,16) NOT IN (${occupied('match')})`,
        ready,
        mode,
        id,
        ...args,
        ready,
        mode,
        id,
        now,
      ),
    )
  } else batch.push(sql('UPDATE players SET ready=0 WHERE ' + fresh + ' AND ready<>0', ...args))
  if (ready && match.start === true) {
    const tactical = !night && match.tactical === true
    // Different teams can start during the same millisecond. Pick a free
    // clock origin in this transaction, using that same seed for the map.
    const candidates = [now, now + 1, now + 2, now + 3].flatMap((seed) => [
      seed,
      shift
        ? JSON.stringify(newShift(seed, 0, 0, null, difficulty))
        : night
          ? match.story?JSON.stringify(introState()):'{"night":1,"done":0,"escaped":0}'
          : tactical
            ? '{"air":1}'
            : '{}',
    ])
    batch.push(
      sql(
        `WITH clocks(seed,state) AS (VALUES (?,?),(?,?),(?,?),(?,?))
        INSERT INTO matches(room,mode,started,captain,loot)
        SELECT ?,?,seed,?,state FROM clocks
        WHERE NOT EXISTS(SELECT 1 FROM matches WHERE room=? AND started=seed)
          AND EXISTS(SELECT 1 FROM rooms WHERE id=? AND expires>?)
          AND EXISTS(SELECT 1 FROM players WHERE ${fresh} AND ready BETWEEN ? AND ?)
          AND ?=(SELECT member FROM players WHERE room=? AND ready BETWEEN ? AND ? AND updated>?
            ORDER BY signup,seat LIMIT 1)
          AND (SELECT count(*) FROM players WHERE room=? AND ready BETWEEN ? AND ? AND updated>?)>=?
        ORDER BY seed LIMIT 1
        ON CONFLICT(room,mode) DO UPDATE SET started=excluded.started,captain=excluded.captain,
          loot=CASE WHEN matches.mode=2 AND (json_extract(matches.loot,'$.cleared')=1 OR
            (json_extract(matches.loot,'$.story')=1 AND json_extract(matches.loot,'$.escaped')>0))
            THEN json_patch(excluded.loot,CASE WHEN json_extract(excluded.loot,'$.story')=1
              THEN json_object('cleared',1,'until',${replaySeconds * 1000})
              ELSE json_object('cleared',1) END)
            ELSE excluded.loot END,
          paused_at=0,paused_ms=0,finished=0,winner=NULL WHERE matches.finished>0`,
        ...candidates,
        id,
        mode,
        member,
        id,
        id,
        now,
        ...args,
        mode,
        top,
        member,
        id,
        mode,
        top,
        expiry,
        id,
        mode,
        top,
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
        `UPDATE players SET entered=(SELECT started FROM matches WHERE room=players.room AND mode=?),pose=${shift ? "json_set(pose,'$[4]',0,'$[3]',0,'$[5]',0)" : night ? "json_set(pose,'$[4]',0,'$[3]',0)" : 'pose'},spawn=json_extract(?, '$['||seat||']'),
     reserve=0,spare_reserve=0,reload_until=0,drop_at=?,strike_at=0,
     eliminated=0,exposure=0,ready=0,health=${roundHealth(night)},wounds=0,kits=?,smoke=?,frag=?,armor=0,throw_seq=0,throw_at=0,blast_ms=0,
     scooter=0,car_fuel=0,ram_at=0,gear='hand',ammo=0,spare='hand',spare_ammo=0,weapon_slot=1,fight=NULL,strike_pose=NULL,trip=NULL
     WHERE room=? AND ready BETWEEN ? AND ? AND updated>? AND changes()=1`,
        mode,
        JSON.stringify(tactical ? slots.slice(0, 6).map((_, i) => (i + slots[0]) % 3) : slots),
        tactical ? autoExit : 0,
        night ? 1 : 0,
        night ? 0 : 1,
        night ? 0 : 1,
        id,
        mode,
        top,
        expiry,
      ),
    )
    if(night&&!shift&&match.story)batch.push(sql(`UPDATE matches SET loot=json_set(loot,'$.cast',json((SELECT json_group_array(json_object('seat',seat,'name',nickname,'look',coalesce(json_extract(pose,'$[6]'),0),'outfit',coalesce(json_extract(pose,'$[7]'),0))) FROM (SELECT seat,nickname,pose FROM players WHERE room=matches.room AND entered=matches.started ORDER BY seat)))) WHERE room=? AND mode=2 AND started BETWEEN ? AND ? AND json_extract(loot,'$.cast') IS NULL AND changes()>0`,id,now,now+3))
  }
  if (Number.isSafeInteger(match?.round) && match.round > 0) {
    // Only the current captain with a fresh command can stop the round clock.
    // Keep wall time for heartbeats, invitation expiry and disconnect detection.
    if (match.pause === true) {
      batch.push(
        sql(
          `UPDATE matches SET paused_at=? WHERE room=? AND captain=? AND started=?
        AND paused_at=0 AND finished=0 AND EXISTS(SELECT 1 FROM players WHERE ${fresh})`,
          now,
          id,
          member,
          match.round,
          ...args,
        ),
      )
    }
    if (match.pause === false)
      batch.push(
        sql(
          `UPDATE matches SET paused_ms=paused_ms+max(0,?-paused_at),paused_at=0
         WHERE room=? AND started=? AND paused_at>0 AND finished=0 AND captain=?
         AND EXISTS(SELECT 1 FROM players WHERE ${fresh})`,
          now,
          id,
          match.round,
          member,
          ...args,
        ),
      )
    // The same round clock drives the circle and partial exposure intervals.
    const distance = Math.hypot(pose[0], pose[1] + 90)
    const wounds =
      Number.isSafeInteger(match.wounds) && match.wounds >= 0 && match.wounds <= 5000 ? match.wounds : 0
    const filter =
      fresh +
      " AND entered=? AND eliminated=0 AND EXISTS(SELECT 1 FROM matches WHERE room=players.room AND mode=1 AND started=players.entered AND paused_at=0 AND finished=0 AND json_extract(loot,'$.night') IS NULL)"
    const binding = [...args, match.round]
    if (night && match.out === true)
      batch.push(
        sql(`UPDATE players SET eliminated=1 WHERE ${fresh} AND entered=? AND eliminated=0`, ...binding),
      )
    if (night) {
      if (!shift)
        nightMove(
          batch,
          sql,
          id,
          match,
          pose,
          now,
          fresh,
          binding,
          wounds,
          match.unrestricted === true,
        )
    } else {
      const plan = routeForBattle(match.round)
      // During insertion the server owns the clock. No early pickups, attacks
      // or damage, even if an outdated client sends an ordinary sync.
      if (Number.isInteger(match.land) && match.land >= 0 && match.land < 3) {
        batch.push(
          sql(
            `UPDATE players SET spawn=?,drop_at=CASE WHEN ? THEN max(1,elapsed) ELSE drop_at END
          FROM (SELECT ?-paused_ms-started AS elapsed FROM matches WHERE room=? AND mode=1)
          WHERE ${filter} AND drop_at=? AND elapsed<?`,
            match.land,
            match.jump === true ? 1 : 0,
            now,
            id,
            ...binding,
            autoExit,
            autoExit,
          ),
        )
      }
      batch.push(
        sql(
          `UPDATE players SET updated=?,sequence=?,fight=NULL,strike_pose=NULL,eliminated=?
        WHERE ${filter} AND drop_at>0 AND EXISTS(SELECT 1 FROM matches WHERE room=players.room AND mode=1
        AND ?-paused_ms-started<players.drop_at+${glideMs})`,
          now,
          sequence,
          match.out === true ? 1 : 0,
          ...binding,
          now,
        ),
      )
      const site =
        !match.out && plan.stations.find((p) => now - match.round >= p.start && atStation(pose, p))
      if (site) enterStation(batch, sql, site, now, filter, binding)
      const tick = combatTick(pose, match, now, id, member)
      batch.push(
        sql(
          `UPDATE players SET pose=CASE WHEN ${pose[4] === 2 ? 'car_fuel>0' : pose[4] === 1 ? 'scooter>0' : '1'} THEN ? ELSE pose END,
      health=max(0,health-max(0,max(0,?-wounds)+blast-armor)-(${zoneLoss})),
      armor=max(0,armor-max(0,?-wounds)-blast),blast_ms=max(blast_ms,elapsed),
      ammo=CASE WHEN reload_until>0 AND reload_until<=elapsed THEN min(${magSize},ammo+reserve) ELSE ammo END,
      reserve=CASE WHEN reload_until>0 AND reload_until<=elapsed THEN max(0,ammo+reserve-${magSize}) ELSE reserve END,
      reload_until=CASE WHEN reload_until<=elapsed THEN 0 ELSE reload_until END,
      wounds=max(wounds,?),exposure=CASE WHEN NOT outside THEN 0 WHEN exposure=0 THEN clock ELSE exposure+${zonePeriod}*max(0,${ticks}) END,
      eliminated=?
      FROM (SELECT *,elapsed>=CASE WHEN air THEN ? ELSE ? END AS outside FROM (${tick.query})) AS timer
      WHERE ${filter}`,
          JSON.stringify(pose),
          wounds,
          wounds,
          wounds,
          match.out === true ? 1 : 0,
          battleArrival(plan, pose[0], pose[1]),
          zoneArrival(distance),
          ...tick.params,
          ...binding,
        ),
      )
      launch(batch, sql, filter, binding, pose, match.throw, now)
      if (match.slot === 1 || match.slot === 2) {
        batch.push(
          sql(
            `UPDATE players SET gear=spare,ammo=spare_ammo,reserve=spare_reserve,spare=gear,spare_ammo=ammo,spare_reserve=reserve,reload_until=0,weapon_slot=?
          WHERE ${filter} AND health>0 AND spare<>'hand' AND weapon_slot<>?`,
            match.slot,
            ...binding,
            match.slot,
          ),
        )
      }
      const vehicle = pose[4] === 2 ? 'car' : pose[4] === 1 ? 'bike' : null
      if (vehicle) {
        const column = vehicle === 'car' ? 'car_fuel' : 'scooter'
        const speed = Math.abs(pose[3])
        if (vehicle === 'car' && speed >= 7 && speed <= speedLimit.car) {
          // Project onto the car axes. The victim owns the impact cooldown.
          const dx = "(json_extract(pose,'$[0]')-?)"
          const dz = "(json_extract(pose,'$[1]')-?)"
          const c = Math.cos(pose[2]),
            h = Math.sin(pose[2])
          batch.push(
            sql(
              `UPDATE players SET health=max(0,health-max(0,?-armor)),armor=max(0,armor-?),ram_at=?
            WHERE room=? AND member<>? AND entered=? AND eliminated=0 AND health>0 AND ram_at<? AND updated>?
            AND coalesce(json_extract(pose,'$[5]'),0)=0 AND coalesce(json_extract(pose,'$[10]'),0)=?
            AND abs(${dx}*?-${dz}*?)<=1.25 AND abs(${dx}*?+${dz}*?)<=2.75
            AND EXISTS(SELECT 1 FROM players WHERE ${filter} AND car_fuel>0 AND health>0)`,
              Math.round(speed * 2),
              Math.round(speed * 2),
              now,
              id,
              member,
              match.round,
              now - 1500,
              expiry,
              pose[10] ?? 0,
              pose[0],
              c,
              pose[1],
              h,
              pose[0],
              h,
              pose[1],
              c,
              ...binding,
            ),
          )
        }
        if (speed > 0.1)
          batch.push(
            sql(
              `UPDATE players SET ${column}=max(0,${column}-max(0,?-updated)) WHERE ${filter} AND ${column}>0`,
              now,
              ...binding,
            ),
          )
      }
      const item = Number.isInteger(match.pick) ? supplies[match.pick] : null
      const dropped =
        typeof match.pick === 'string' &&
        /^d[0-5].$/.test(match.pick) &&
        dropSlots.includes(match.pick[2])
      const cargo = match.pick === 'cargo'
      if (!pose[4] && pose[8] == null && (dropped || item || cargo)) {
        const path = dropped ? '$.' + match.pick.slice(0, 2) : cargo ? '$.cargo' : '$.s' + item.id
        const slot = dropped ? path + '.' + match.pick[2] : path
        const location = cargo ? plan.box : item
        function bundle(air) {
          const kind = cargo ? 'dmr' : kindAt(item.id, match.round, air)
          const w = gun(kind)
          return JSON.stringify([
            kind,
            w?.mag ?? tank[kind] ?? capacity[kind] ?? (kind === 'kit' ? 1 : 0),
            air && w ? w.reserve : 0,
          ])
        }
        const source = dropped
          ? 'json_extract(loot,?) AS bundle,json_extract(loot,?) AS x,json_extract(loot,?) AS z,json_extract(loot,?) AS level'
          : "CASE WHEN json_extract(loot,'$.air') THEN ? ELSE ? END AS bundle,? AS x,? AS z,? AS level"
        const params = dropped
          ? [slot, path + '.x', path + '.z', path + '.level']
          : [bundle(true), bundle(false), location.x, location.z, location.level ?? 0]
        const weapon =
          "kind IN ('glove','spark'," +
          Object.keys(guns)
            .map((k) => "'" + k + "'")
            .join(',') +
          ')'
        const fill = weapon + " AND gear<>'hand' AND spare='hand'"
        batch.push(
          sql(
            `UPDATE players SET
          scooter=CASE WHEN kind='bike' THEN amount ELSE scooter END,
          car_fuel=CASE WHEN kind='car' THEN amount ELSE car_fuel END,
          kits=kits+CASE WHEN kind='kit' THEN amount ELSE 0 END + ${cargo ? 1 : 0},
          smoke=smoke+CASE WHEN kind='smoke' THEN amount ELSE 0 END,
          frag=frag+CASE WHEN kind='frag' THEN amount ELSE 0 END,
          armor=CASE WHEN kind='armor' THEN amount ELSE ${cargo ? capacity.armor : 'armor'} END,
          reload_until=CASE WHEN ${weapon} THEN 0 ELSE reload_until END,
          spare_reserve=CASE WHEN ${fill} THEN reserve ELSE spare_reserve END,
          reserve=CASE WHEN ${weapon} THEN stock ELSE reserve END,
          spare=CASE WHEN ${fill} THEN gear ELSE spare END,
          spare_ammo=CASE WHEN ${fill} THEN ammo ELSE spare_ammo END,
          weapon_slot=CASE WHEN ${fill} THEN 3-weapon_slot ELSE weapon_slot END,
          gear=CASE WHEN ${weapon} THEN kind ELSE gear END,
          ammo=CASE WHEN ${weapon} THEN amount ELSE ammo END
          FROM (SELECT json_extract(bundle,'$[0]') AS kind,json_extract(bundle,'$[1]') AS amount,coalesce(json_extract(bundle,'$[2]'),0) AS stock,x,z,level
          FROM (SELECT ${source} FROM matches WHERE room=? AND mode=1 AND json_extract(loot,?) IS ${dropped ? 'NOT ' : ''}NULL ${cargo ? "AND json_extract(loot,'$.air') AND ?-paused_ms-started>=?" : ''}))
          WHERE ${filter} AND health>0 AND kind<>'hand' AND (amount>0 OR stock>0 OR kind='glove')
          AND (kind<>'bike' OR scooter=0) AND (kind<>'car' OR car_fuel=0)
          AND (kind<>'armor' OR armor<amount)
          AND abs(level-?)<0.5 AND (x-?)*(x-?)+(z-?)*(z-?)<=9`,
            ...params,
            id,
            slot,
            ...(cargo ? [now, cargoTime] : []),
            ...binding,
            pose[5] ?? 0,
            pose[0],
            pose[0],
            pose[1],
            pose[1],
          ),
        )
        batch.push(
          sql(
            `UPDATE matches SET loot=${dropped ? 'json_remove(loot,?)' : 'json_set(loot,?,1)'} WHERE room=? AND mode=1 AND changes()=1`,
            slot,
            id,
          ),
        )
      }
      if (match.reload === true && !pose[4] && !match.pick && !match.slot) {
        batch.push(
          sql(
            `UPDATE players SET reload_until=elapsed+${reloadMs}
          FROM (SELECT ?-paused_ms-started AS elapsed FROM matches WHERE room=? AND mode=1)
          WHERE ${filter} AND health>0 AND reserve>0 AND ammo<${magSize} AND reload_until=0`,
            now,
            id,
            ...binding,
          ),
        )
      }
      if (match.heal === true)
        batch.push(
          sql(
            `UPDATE players SET kits=kits-1,health=min(${battleHealth},health+?) WHERE ${filter} AND kits>0 AND health>0 AND health<${battleHealth}`,
            heal,
            ...binding,
          ),
        )
      if (site) claimStation(batch, sql, site, now, filter, binding)
    }
  }
  // A disconnected participant cannot come back to life when a seat is reused.
  batch.push(
    sql(
      `UPDATE players SET eliminated=1 WHERE room=? AND entered>0 AND eliminated=0
   AND (updated<=? OR (health<=0 AND NOT EXISTS(
     SELECT 1 FROM matches r WHERE r.room=players.room AND r.started=players.entered AND json_extract(r.loot,'$.night')
     AND (json_extract(r.loot,'$.film.id') IS NOT NULL OR (CASE WHEN r.paused_at>0 THEN r.paused_at ELSE ? END)-r.paused_ms-players.exposure<20000)
     AND EXISTS(SELECT 1 FROM players helper WHERE helper.room=r.room AND helper.entered=r.started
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
      `UPDATE matches SET finished=?,winner=CASE WHEN json_extract(loot,'$.night') THEN NULL ELSE (SELECT substr(member,1,16) FROM players
   WHERE room=matches.room AND entered=matches.started AND eliminated=0 LIMIT 1) END
   WHERE room=? AND finished=0
   AND NOT (mode=2 AND coalesce(json_extract(loot,'$.story'),0)=1
     AND coalesce(json_extract(loot,'$.stage'),0)>=1 AND json_extract(loot,'$.escaped')=0
     AND EXISTS(SELECT 1 FROM players p WHERE p.room=matches.room AND p.entered=matches.started
       AND p.updated>? AND p.health=0 AND p.eliminated=1))
   AND (
   (SELECT count(*) FROM players WHERE room=matches.room AND entered=matches.started AND eliminated=0)<= CASE WHEN json_extract(loot,'$.night') THEN 0 ELSE 1 END
   OR (json_extract(loot,'$.night') AND json_extract(loot,'$.story') IS NULL AND (CASE WHEN paused_at>0 THEN paused_at ELSE ? END)-paused_ms-started>=${deadline}))`,
      now,
      id,
      expiry,
      now,
    ),
  )
}

const initialRadius = 1160
const stages = classicStages.map(([start, end, target], i) => ({
  start: start * 1000,
  end: end * 1000,
  from: i ? classicStages[i - 1][2] : initialRadius,
  target,
}))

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
