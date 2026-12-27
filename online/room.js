import { chasePool } from '../src/absence/chasePool.js'
import { freePlayer } from './night.js'
import { readMessage } from './message.js'
import { shiftMove } from './shift.js'
import { encodeEntities, sharedEntities } from './entities.js'
import { validPose, validAim, isDrop } from '../src/room-motion.js'
import { maxShotAge, shotWindow } from '../src/shotHistory.js'
import { droppedItems, speedLimit } from '../src/supplies.js'
import { activeThrows } from '../src/ordnance.js'
import { circuitSync } from './skyRace.js'
import { yellowSync } from './yellow.js'
import { places as yellowPlaces } from '../src/yellow/dossier.js'
import { duelRequest, duelList } from './duel.js'
import { tableRequest, tableOps } from './mahjong.js'
import { handover, partyView } from './teams.js'
import {storyMove, wipeLeader} from './absence.js'
import { survival, zoneAt, weaponSQL } from './survival.js'
import { guns, roundHealth } from '../src/arsenal.js'
import { stationStatus } from './stations.js'
import { battleZone, routeForBattle, glideMs } from '../src/battleRules.js'
import { scope } from '../src/seventhRules.js'
import {
  boardingRadius,
  boardingSpeed,
  freshToken,
  inviteFormat,
  jumpHeight,
  rideTimeout,
  seats,
  validName,
} from '../src/room-protocol.js'
import { streetMove, streetWindow } from '../src/streetMoves.js'

// Swapping doesn't inherit the new gun's full post-shot cycle. Keep a
// common draw delay, including when returning to a gun via the spare slot.
const drawMs = 350
const battleCooldown =
  "CASE WHEN json_extract(strike_pose,'$.gear')<>gear THEN " +
  drawMs +
  ' ELSE ' +
  weaponSQL('interval', 350) +
  ' END'
const rangedKinds = ["'spark'", ...Object.keys(guns).map((k) => "'" + k + "'")].join(',')

export const lifetime = 6 * 60 * 60 * 1000
export const silence = 24000
const encoder = new TextEncoder()
async function digest(value) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function response(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
}

// A room has one unlisted invitation. Members have independent write secrets.
// Persist only digests, never put either secret in URLs, access logs or rosters.
const validKey = (s) => typeof s === 'string' && inviteFormat.test(s)
const invalid = () => response({ error: 'invalid' }, 400)
const gone = () => response({ error: 'expired' }, 410)

const isMember = (id) => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id)
// Claim one seat in the same conditional UPDATE as the passenger's sequence.
// Only boarding requires a stationary car close by. Once aboard, navigation
// comes exclusively from the driver, including high speeds and drifting.
const claimSeat = `(SELECT d.trip FROM players d
    WHERE d.room=players.room AND d.member<>players.member AND d.trip=? AND d.updated>?
      AND json_extract(d.pose,'$[4]')=2 AND d.ready=0
      AND ((players.trip=d.trip AND players.updated>?) OR (
        coalesce(json_extract(d.pose,'$[10]'),0)=? AND
        coalesce(json_extract(d.pose,'$[13]'),0)=0 AND
        abs(json_extract(d.pose,'$[3]'))<=? AND
        (json_extract(d.pose,'$[0]')-?)*(json_extract(d.pose,'$[0]')-?)+
        (json_extract(d.pose,'$[1]')-?)*(json_extract(d.pose,'$[1]')-?)<=?))
      AND NOT EXISTS (SELECT 1 FROM players s WHERE s.room=d.room AND s.trip=d.trip
        AND s.member<>d.member AND s.member<>players.member AND s.updated>?))`

function linkSeats(players, rows, cutoff) {
  for (const [i, driver] of players.entries()) {
    const row = rows[i]
    if (
      !row.trip ||
      driver.pose[4] !== 2 ||
      row.updated <= cutoff ||
      driver.playing ||
      driver.ready ||
      driver.nightReady
    )
      continue
    driver.trip = row.trip
    const j = rows.findIndex(
      (other) => other !== row && other.trip === row.trip && other.updated > cutoff,
    )
    const guest = players[j]
    if (!guest || guest.playing || guest.ready || guest.nightReady) continue
    driver.passenger = guest.id
    guest.driver = driver.id
    const look = guest.pose[6] || 0
    guest.pose = [...driver.pose]
    guest.pose[4] = 3
    guest.pose[6] = look
    guest.fight = guest.strike = null
  }
}

// A shot or melee contact may wait behind a room sync. Accept the original
// position only within a short distance of the submitted player on this floor.
function contactPose(pose, f) {
  const at = f.atPose
  const close =
    validPose(at) &&
    !at[4] &&
    jumpHeight(at) == null &&
    Math.hypot(at[0] - pose[0], at[1] - pose[1]) <= 3 &&
    Math.abs((at[5] || 0) - (pose[5] || 0)) <= 0.54
  return close ? at : pose
}
function streetContact(pose, f, seq) {
  return JSON.stringify({
    seq,
    pose: contactPose(pose, f),
    form: streetMove(f.form) ? f.form : undefined,
    target: isMember(f.target) ? f.target : undefined,
  })
}
function strikeFor(p, inMatch) {
  // Survival and pre-update rooms store a bare pose in the same column.
  const data = JSON.parse(p.strike_pose)
  const hit = Array.isArray(data) ? { pose: data } : data
  return { at: p.strike_at, ...hit, gear: inMatch ? (hit.gear ?? 'hand') : 'hand' }
}
function combatReceipt(receipt, now, round) {
  if (
    isMember(receipt?.to) &&
    Number.isSafeInteger(receipt.at) &&
    receipt.at <= now &&
    now - receipt.at < 2 * (round ? shotWindow : streetWindow) &&
    (!round || receipt.result !== 'block') &&
    ['hit', 'block', 'down'].includes(receipt.result)
  ) {
    // Cosmetic only. The shooter's confirmation cannot change anyone's HP.
    const loss =
      round && Number.isInteger(receipt.loss) && receipt.loss > 0 && receipt.loss <= 150
        ? receipt.loss
        : undefined
    const armor =
      loss && Number.isInteger(receipt.armor) && receipt.armor > 0 && receipt.armor <= Math.min(loss, 50)
        ? receipt.armor
        : undefined
    return { to: receipt.to, at: receipt.at, result: receipt.result, loss, armor }
  }
}

export async function roomAPI(request, db, now = Date.now()) {
  const began = Date.now()
  if (request.method !== 'POST') return response({ error: 'method' }, 405)
  const origin = request.headers.get('Origin')
  if (
    (origin && origin !== new URL(request.url).origin) ||
    request.headers.get('Sec-Fetch-Site') === 'cross-site'
  )
    return response({ error: 'origin' }, 403)
  const msg = await readMessage(request).catch(() => null)
  const room = msg?.op === 'create' ? freshToken() : msg?.room
  const identity = await identify(room, msg?.session)
  if (!identity) return invalid()
  return roomCommand(msg, db, identity, now, began, room)
}

export async function identify(room, session) {
  if (!validKey(room) || !validKey(session)) return null
  const [id, member] = await Promise.all([digest(room), digest(room + '|' + session)])
  return { id, member }
}

// Only the HTTP entrance can create or claim seats. An authenticated socket
// passes its own bound digests here, never an identity from an action packet.
export async function roomCommand(msg, db, { id, member }, now = Date.now(), began = Date.now(), room) {
  const { op, sequence, pose, nickname = '', theatre = 0 } = msg
  if (theatre !== scope(theatre)) return invalid()
  if (
    (!room && (op === 'create' || op === 'join')) ||
    !['create', 'join', 'sync', 'leave', 'close', ...tableOps, 'duel'].includes(op)
  )
    return invalid()
  const sql = (s, ...values) => db.prepare(s).bind(...values)
  if (op === 'duel') return response(await duelRequest(sql, id, member, msg, now, now - silence))
  if (tableOps.includes(op))
    return response(await tableRequest(sql, id, member, msg, now, now - silence, seats))
  // Choose exactly one live successor in the same transaction as departure
  // or expiry. Match control is handed over separately.
  const elect = () =>
    sql(
      `UPDATE rooms SET owner=coalesce((
    SELECT member FROM players WHERE room=rooms.id AND updated>?
    ORDER BY seat LIMIT 1),'')
    WHERE id=? AND expires>? AND NOT EXISTS(
      SELECT 1 FROM players WHERE room=rooms.id AND member=rooms.owner AND updated>?)`,
      now - silence,
      id,
      now,
      now - silence,
    )
  if (op === 'leave') {
    await db.batch([
      sql('DELETE FROM players WHERE room=? AND member=?', id, member),
      elect(),
      handover(sql, id, now, now - silence),
    ])
    return response({ ok: true })
  }
  if (op === 'close') {
    const r = await sql('DELETE FROM rooms WHERE id=? AND owner=?', id, member).run()
    return r.meta.changes ? response({ ok: true }) : response({ error: 'denied' }, 403)
  }
  const adminTravel =
    msg.match?.night === true &&
    msg.match.unrestricted === true &&
    Number.isSafeInteger(msg.match.round) &&
    msg.match.round > 0
  if (
    !validName(nickname) ||
    !validPose(pose) ||
    (msg.match?.round && !adminTravel && isDrop(pose)) ||
    (msg.match?.round &&
      !adminTravel &&
      pose[4] &&
      (pose[11] || Math.abs(pose[3]) > speedLimit[pose[4] === 2 ? 'car' : 'bike'])) ||
    !Number.isSafeInteger(sequence) ||
    sequence < 1
  )
    return invalid()
  const data = JSON.stringify(pose)
  const free = !msg.match?.ready && !msg.match?.round
  const inquiry = op === 'sync' && free && yellowPlaces.includes(msg.yellow?.at) ? msg.yellow : null
  const trip = free && pose[4] === 2 && isMember(msg.trip) ? member.slice(0, 16) + ':' + msg.trip : null
  const riding =
    free &&
    pose[4] !== 2 &&
    !pose[5] &&
    jumpHeight(pose) == null &&
    typeof msg.ride === 'string' &&
    /^[0-9a-f]{16}:[0-9a-f]{16}$/.test(msg.ride)
  const cutoff = now - rideTimeout
  const f = msg.fight
  const fight =
    !riding &&
    f &&
    (!pose[4] || msg.match?.round) &&
    Number.isInteger(f.hp) &&
    f.hp >= 0 &&
    f.hp <= (msg.match?.round ? roundHealth(msg.match.night) : 3)
      ? JSON.stringify({
          hp: f.hp,
          form: !msg.match?.round && streetMove(f.form) ? f.form : undefined,
          action:
            ['hurt', 'down', 'dodge'].includes(f.action) ||
            (!msg.match?.round && ['block', 'roll'].includes(f.action))
              ? f.action
              : null,
          receipt: combatReceipt(f.receipt, now, msg.match?.round),
        })
      : null
  const strike = fight && !pose[4] && jumpHeight(pose) == null && f.hp && f.punch === true ? now : 0
  const batch = []
  if (inquiry?.action)
    batch.push(sql('SELECT sequence FROM players WHERE room=? AND member=?', id, member))
  if (op === 'create') {
    batch.push(
      sql('DELETE FROM rooms WHERE id IN (SELECT id FROM rooms WHERE expires<=? LIMIT 50)', now),
      sql('INSERT INTO rooms (id,owner,expires) VALUES(?,?,?)', id, member, now + lifetime),
    )
  }
  // Free seats and claim a new one within the same transaction. An interrupted
  // join can be retried with the same session without taking a second seat.
  if (op !== 'sync') {
    batch.push(sql('DELETE FROM players WHERE room=? AND updated<=?', id, now - silence))
    if (op === 'join') {
      batch.push(elect())
      batch.push(
        sql(
          'UPDATE players SET updated=?,trip=NULL,reading=NULL WHERE room=? AND member=?',
          now,
          id,
          member,
        ),
      )
    }
    batch.push(
      sql(
        `
      WITH seats(n) AS (VALUES (0),(1),(2),(3),(4),(5))
      INSERT OR IGNORE INTO players(room,member,seat,nickname,pose,updated,sequence,trip)
      SELECT ?,?,n,?,?,?,?,? FROM seats
      WHERE EXISTS (SELECT 1 FROM rooms WHERE id=? AND expires>?)
        AND n NOT IN (SELECT seat FROM players WHERE room=?)
      ORDER BY n LIMIT 1`,
        id,
        member,
        nickname,
        data,
        now,
        sequence,
        trip,
        id,
        now,
        id,
      ),
    )
  } else {
    await shiftMove(batch, sql, id, member, msg, now, now - silence)
    await storyMove(batch,sql,id,member,msg,now,now-silence)
    survival(batch, sql, id, member, msg, now, now - silence)
    // Advance the sequence without changing frozen positions or retaining attacks.
    batch.push(
      sql(
        `UPDATE players SET updated=?,sequence=?,strike_pose=NULL
      WHERE room=? AND member=? AND sequence<? AND updated>? AND entered>0 AND EXISTS
      (SELECT 1 FROM matches WHERE room=players.room AND started=players.entered AND paused_at>0 AND finished=0)`,
        now,
        sequence,
        id,
        member,
        sequence,
        now - silence,
      ),
    )
    // Only a new pose from an enrolled member may advance the room. Run the
    // check before updating that member's sequence, in the same transaction.
    if (theatre)
      batch.push(
        sql(
          `UPDATE rooms SET theatre=theatre | ?
       WHERE id=? AND expires>? AND (theatre | ?)<>theatre
       AND EXISTS (SELECT 1 FROM players WHERE room=? AND member=? AND sequence<? AND updated>?)`,
          theatre,
          id,
          now,
          theatre,
          id,
          member,
          sequence,
          now - silence,
        ),
      )
    // SQLite evaluates these assignments against the same pre-shot row, including the last round.
    const shot =
      strike && msg.match?.round
        ? `?>strike_at+(${battleCooldown})-1 AND reload_until=0 AND (ammo>0 OR gear IN ('hand','glove')) AND eliminated=0 AND health>0 AND entered>0 AND EXISTS (SELECT 1 FROM matches r WHERE r.room=players.room AND r.started=players.entered AND r.finished=0 AND r.paused_at=0 AND json_extract(r.loot,'$.night') IS NULL)`
        : '?>strike_at+350'
    const ranged = !!(strike && msg.match?.round)
    const aim = ranged && validAim(f.aim) ? f.aim : null
    // The pre-shot weapon in D1 decides whether to use the click origin.
    // Accept only a nearby point on this floor and a bounded elapsed time.
    const age =
      aim && Number.isSafeInteger(f.age) && f.age >= 0 ? Math.min(maxShotAge, f.age) : undefined
    const projectile =
      ranged &&
      JSON.stringify({
        pose: aim ? contactPose(pose, f) : pose,
        seq: sequence,
        aim,
        age,
      })
    batch.push(
      sql(
        `UPDATE players SET pose=${
          adminTravel && (pose[4] || isDrop(pose))
            ? `CASE WHEN ${freePlayer} AND eliminated=0 AND health>0 AND entered=? AND EXISTS
            (SELECT 1 FROM matches WHERE room=players.room AND started=players.entered AND finished=0
            AND paused_at=0 AND json_extract(loot,'$.night')=1 AND json_extract(loot,'$.shift') IS NULL) THEN ? ELSE pose END`
            : pose[4]
              ? `CASE WHEN EXISTS (
          SELECT 1 FROM matches WHERE room=players.room AND started=players.entered AND started>0
          AND finished=0 AND (json_extract(loot,'$.night')=1 OR ${pose[4] === 2 ? 'car_fuel' : 'scooter'}<=0)
        ) THEN pose ELSE ? END`
              : '?'
        },nickname=?,updated=?,sequence=?,reading=?,entities=?,fight=?,trip=${riding ? claimSeat : '?'},
        strike_pose=CASE WHEN ? IS NULL THEN NULL WHEN ${shot} THEN ${ranged ? `json_set(CASE WHEN gear IN (${rangedKinds}) THEN ? ELSE ? END,'$.gear',gear)` : '?'} ELSE strike_pose END,
        ${
          ranged
            ? `ammo=CASE WHEN ${shot} THEN max(0,ammo-1) ELSE ammo END,
        gear=CASE WHEN ${shot} AND ammo=1 AND reserve=0 THEN 'hand' ELSE gear END,`
            : ''
        }
        strike_at=CASE WHEN ${shot} THEN ? ELSE strike_at END
      WHERE room=? AND member=? AND sequence<? AND updated>?
        AND EXISTS (SELECT 1 FROM rooms WHERE id=? AND expires>?)
        ${ranged ? 'AND entered=?' : ''}`,
        ...(adminTravel && (pose[4] || isDrop(pose)) ? [msg.match.round] : []),
        data,
        nickname,
        now,
        sequence,
        inquiry?.at ?? null,
        encodeEntities(msg.entities),
        fight,
        ...(riding
          ? [
              msg.ride,
              cutoff,
              cutoff,
              msg.deck === true ? 1 : 0,
              boardingSpeed,
              pose[0],
              pose[0],
              pose[1],
              pose[1],
              boardingRadius ** 2,
              cutoff,
            ]
          : [trip]),
        fight,
        strike,
        strike && !msg.match?.round ? streetContact(pose, f, sequence) : projectile || data,
        ...(ranged ? [JSON.stringify({ pose, seq: sequence, aim: null }), strike, strike] : []),
        strike,
        strike,
        id,
        member,
        sequence,
        now - silence,
        id,
        now,
        ...(ranged ? [Number.isSafeInteger(msg.match.round) ? msg.match.round : -1] : []),
      ),
    )
    if (ranged)
      batch.push(
        sql(
          `UPDATE players SET gear=spare,ammo=spare_ammo,reserve=spare_reserve,spare='hand',spare_ammo=0,spare_reserve=0,reload_until=0,weapon_slot=3-weapon_slot
      WHERE room=? AND member=? AND sequence=? AND gear='hand' AND spare<>'hand'`,
          id,
          member,
          sequence,
        ),
      )
  }
  batch.push(
    elect(),
    handover(sql, id, now, now - silence),
    sql(
      `SELECT mode,started,paused_at,paused_ms,finished,winner,loot,substr(captain,1,16) AS leader
       FROM matches WHERE room=? ORDER BY started DESC`,
      id,
    ),
    sql(
      `SELECT p.entities,p.sequence,p.signup,p.health,p.wounds,p.kits,p.smoke,p.frag,p.armor,p.throw_seq,p.throw_at,p.blast_ms AS combat_ms,
       p.ammo,p.reserve,p.spare_reserve,p.reload_until,p.drop_at,p.spare,p.spare_ammo,p.weapon_slot,p.gear,p.car_fuel,p.scooter,p.ready,p.entered,p.spawn,p.eliminated,p.exposure,p.fight,p.strike_at,p.strike_pose,p.seat,p.nickname,p.pose,p.updated,p.member=? AS mine,
     p.trip, substr(p.member,1,16) AS uid, r.owner=p.member AS host, r.theatre, CASE WHEN p.member=? THEN r.duel END AS duel,
      CASE WHEN p.member=? THEN r.football END AS football,
      CASE WHEN p.member=? THEN r.basketball END AS basketball,
      CASE WHEN p.member=? THEN r.item_race END AS item_race,
      CASE WHEN p.member=? THEN r.circuit END AS circuit,
      p.reading, CASE WHEN p.member=? AND p.reading IS NOT NULL THEN r.yellow END AS yellow
     FROM rooms r LEFT JOIN players p ON p.room=r.id AND p.updated>?
     WHERE r.id=? AND r.expires>? ORDER BY p.seat`,
      member,
      member,
      member,
      member,
      member,
      member,
      member,
      now - silence,
      id,
      now,
    ),
  )
  const results = await db.batch(batch)
  const rows = results.at(-1).results
  if (!rows.length) return gone()
  const self = rows.find((p) => p.mine)
  if (!self) return op === 'sync' ? response({ error: 'rejoin' }, 409) : response({ error: 'full' }, 409)
  const match = partyView(results.at(-2).results, rows, self, msg.match)
  const loot = match ? JSON.parse(match.loot) : {}
  const round = match && !match.finished ? match.started : 0
  if (loot.story) {
    delete loot.checkpoints
    if (round) loot.wipeLeader = wipeLeader(loot, rows.filter(p => p.entered === round))
  }
  const clock = (match?.paused_at || now) - (match?.paused_ms || 0)
  const participating = (p) => round && p.round === round
  const visible = (p) => self.round === p.round && (!p.round || (!self.eliminated && !p.eliminated))
  const elapsed = Math.max(0, clock - round)
  const air = !!(round && loot.air)
  const plan = air && routeForBattle(round)
  const players = rows.map((p) => ({
    flight:
      air && participating(p) && !p.eliminated && p.drop_at && elapsed < p.drop_at + glideMs
        ? [p.spawn, p.drop_at]
        : undefined,
    id: p.uid,
    ...sharedEntities(p, now, round, loot.night),
    ready: p.ready === 1,
    nightReady: p.ready >= 2 && p.ready <= 5,
    shiftReady: (p.ready >= 3 && p.ready <= 5) || undefined,
    shiftDifficulty: p.ready >= 3 && p.ready <= 5 ? p.ready - 3 : undefined,
    escaped: p.eliminated === 2,
    down: !!(loot.night && participating(p) && !p.eliminated && !p.health),
    game: p.game || undefined,
    captain: p.captain || undefined,
    playing: !!p.round,
    round: p.round || undefined,
    ghost: !!(p.round && p.eliminated),
    seat: p.seat,
    name: p.nickname || seats[p.seat],
    pose: JSON.parse(p.pose),
    fight:
      visible(p) && p.fight && now - p.updated < (participating(p) ? 2000 : streetWindow)
        ? {
            ...JSON.parse(p.fight),
            ...(participating(p)
              ? {
                  hp: p.health,
                  maxHp: roundHealth(loot.night),
                  gear: p.gear,
                  armored: p.armor > 0 || undefined,
                  ...(air && p.reload_until > elapsed ? { reload: p.reload_until - elapsed } : {}),
                }
              : {}),
          }
        : null,
    strike:
      visible(p) &&
      !(participating(p) && match.paused_at) &&
      self.fight &&
      p.fight &&
      p.strike_pose &&
      now - p.strike_at < (participating(p) ? shotWindow : streetWindow)
        ? strikeFor(p, participating(p))
        : null,
    tick: p.updated,
    seq: p.sequence,
    host: !!p.host,
  }))
  if (round && loot.story && loot.stage === 4) {
    const runners = players.filter(p => participating(p) && !p.ghost && !p.down && p.tick > now - silence)
    loot.chasePool = chasePool(runners, loot.chaseTransfers, elapsed, loot.back)
    for (const p of players) {
      if (participating(p) && p.entities) p.entities = p.entities.filter(r => loot.chasePool[r[11]] === p.seat)
    }
  }
  for (const p of players) {
    const receipt = p.fight?.receipt
    if (receipt && p.id !== self.uid && receipt.to !== self.uid) delete p.fight.receipt
  }
  linkSeats(players, rows, cutoff)
  const duels = duelList(self, now)
  self.inDuel = duels.some((d) => d.phase !== 'result' && d.ids.includes(self.uid))
  const { circuit, otherCircuit } = await circuitSync(
    sql,
    id,
    rows,
    self,
    op === 'sync' && self.sequence === sequence ? msg.circuit : null,
    now,
    now - silence,
  )
  const yellow = await yellowSync(
    sql,
    id,
    member,
    self,
    rows,
    inquiry,
    self.sequence === sequence && results[0].results?.[0]?.sequence < sequence,
    now,
    now - silence,
  )
  return response({
    circuit,
    otherCircuit,
    yellow,
    serverMs: Math.max(0, Date.now() - began),
    room: op === 'create' ? room : undefined,
    channel: op !== 'sync' ? id : undefined,
    match: {
      round,
      refused:
        (op === 'sync' &&
          self.sequence === sequence &&
          msg.match?.ready === true &&
          !self.ready &&
          !self.round) ||
        undefined,
      night: loot.night ? loot : null,
      finished: match?.finished || 0,
      winner: match?.winner || null,
      paused: !!(round && match.paused_at),
      elapsed,
      swapDelay:
        self.strike_pose && self.strike_at + drawMs > now && strikeFor(self, true).gear !== self.gear
          ? self.strike_at + drawMs - now
          : undefined,
      ...(air
        ? {
            ...battleZone(plan, elapsed),
            stations: participating(self) ? stationStatus(plan, loot, rows, self, elapsed) : undefined,
            tactical: true,
            cargoTaken: !!loot.cargo,
            exit: self.drop_at,
            reserve: self.reserve,
            spareReserve: self.spare_reserve,
            reload: Math.max(0, self.reload_until - elapsed),
          }
        : zoneAt(elapsed)),
      spawn: self.spawn,
      exposure: self.exposure ? Math.max(0, clock - self.exposure) : 0,
      health: self.health,
      wounds: self.wounds,
      gear: self.gear,
      ammo: self.ammo,
      slot: self.weapon_slot,
      spare: self.spare,
      spareAmmo: self.spare_ammo,
      scooter: !!self.scooter,
      carFuel: self.car_fuel,
      bikeFuel: self.scooter,
      drops: participating(self) ? droppedItems(loot) : [],
      ...(!loot.night && participating(self)
        ? {
            armor: self.armor,
            smoke: self.smoke,
            frag: self.frag,
            throwSeq: self.throw_seq,
            throwAt: self.throw_at,
            throws: activeThrows(loot, clock - round),
          }
        : {}),
      kits: self.kits,
      taken:
        !loot.night && participating(self)
          ? Object.keys(loot)
              .filter((k) => /^s\d+$/.test(k))
              .map((k) => Number(k.slice(1)))
          : [],
    },
    duel: duels.find((d) => d.phase !== 'result' && d.ids.includes(self.uid)) ?? duels[0] ?? null,
    duels,
    self: self.uid,
    sequence: self.sequence,
    players,
    theatre: self.theatre,
  })
}
