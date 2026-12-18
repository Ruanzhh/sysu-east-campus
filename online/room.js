import { isForm } from '../src/egret.js'
import { isHeli, ceiling } from '../src/flight.js'
import { droppedItems, speedLimit } from '../src/supplies.js'
import { upperFloorAllowed } from '../src/campusSites.js'
import { activeThrows } from '../src/ordnance.js'
import { circuitSync } from './skyRace.js'
import { yellowSync } from './yellow.js'
import { places as yellowPlaces } from '../src/yellow/dossier.js'
import { duelRequest, duelSummary } from './duel.js'
import { looks, validOutfit } from '../src/looks.js'
import { tableRequest } from './mahjong.js'
import { survival, zoneAt } from './survival.js'
import { scope } from '../src/seventhRules.js'
import {
  boardingRadius,
  boardingSpeed,
  freshToken,
  inviteFormat,
  rideTimeout,
  seats,
  validName,
} from '../src/room-protocol.js'
import { streetMove, streetWindow } from '../src/streetMoves.js'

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
export function validPose(p) {
  if (!Array.isArray(p) || !p.every(Number.isFinite)) return false
  const [x, z, yaw, speed, vehicle, level, look, slip, effect, steer] = p
  if (Math.abs(x) > 1000 || z < -800 || z > 1300 || Math.abs(yaw) > 3.142) return false
  // Cars retain the shared floor and outfit fields, then add slide, boost and steering.
  // Accept the retired ID from older clients. lookFor renders it as default.
  const validLook = look === 1 || looks.some((item) => item.id === look)
  if (isHeli(p)) {
    return (
      p.length === 14 &&
      vehicle === 2 &&
      validLook &&
      level === 0 &&
      speed >= -8 &&
      speed <= 46 &&
      Math.abs(slip) <= 0.55 &&
      effect >= 0 &&
      effect <= 1 &&
      Math.abs(steer) <= 0.4 &&
      p[10] === 0 &&
      p[12] >= -10 &&
      p[12] <= ceiling &&
      // West Bank has a walkable 15.72 m summit. A parked craft must be still.
      (p[13] === 1 || (p[13] === 0 && p[12] <= 16 && speed === 0))
    )
  }
  if (vehicle === 2)
    return (
      (p.length === 10 ||
        (p.length === 11 && p[10] === 1) ||
        (p.length === 12 && (p[10] === 0 || p[10] === 1) && isForm(p[11]))) &&
      validLook &&
      level === 0 &&
      speed >= -8 &&
      speed <= 52 &&
      Math.abs(slip) <= 0.7 &&
      Number.isInteger(effect) &&
      effect >= -1 &&
      effect <= 3 &&
      Math.abs(steer) <= 1
    )
  if (Math.abs(speed) > 35 || (vehicle !== 0 && vehicle !== 1)) return false
  if (p.length === 5) return true
  return (
    ((p.length === 6 && vehicle === 0) ||
      ((p.length === 7 || (vehicle === 0 && p.length === 8 && validOutfit(p[7]))) &&
        validLook &&
        (vehicle === 0 || level === 0))) &&
    level >= 0 &&
    (level <= 10 || upperFloorAllowed(x, z, level))
  )
}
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

// A roaming contact may wait behind a room sync. Preserve the position,
// direction and move as a unit, even if the next sample is already a block.
function streetContact(pose, f) {
  const at = f.atPose
  const close =
    validPose(at) &&
    !at[4] &&
    Math.hypot(at[0] - pose[0], at[1] - pose[1]) <= 3 &&
    Math.abs((at[5] || 0) - (pose[5] || 0)) <= 0.54
  return JSON.stringify({
    pose: close ? at : pose,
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
function streetReceipt(receipt, now) {
  if (
    isMember(receipt?.to) &&
    Number.isSafeInteger(receipt.at) &&
    receipt.at <= now &&
    now - receipt.at < 2 * streetWindow &&
    ['hit', 'block', 'down'].includes(receipt.result)
  ) {
    return { to: receipt.to, at: receipt.at, result: receipt.result }
  }
}

async function readMessage(request) {
  if (
    !request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json') ||
    Number(request.headers.get('Content-Length')) > 768 ||
    !request.body
  )
    return
  const reader = request.body.getReader()
  const buf = new Uint8Array(768)
  let offset = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (offset + value.length > buf.length) {
      await reader.cancel()
      return
    }
    buf.set(value, offset)
    offset += value.length
  }
  return JSON.parse(new TextDecoder().decode(buf.subarray(0, offset)))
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
    ![
      'create',
      'join',
      'sync',
      'leave',
      'close',
      'mahjong',
      'poker',
      'estate',
      'council',
      'duel',
    ].includes(op)
  )
    return invalid()
  const sql = (s, ...values) => db.prepare(s).bind(...values)
  if (op === 'duel') return response(await duelRequest(sql, id, member, msg, now, now - silence))
  if (['mahjong', 'poker', 'estate', 'council'].includes(op))
    return response(await tableRequest(sql, id, member, msg, now, now - silence, seats))
  // Choose exactly one live successor in the same transaction as departure
  // or expiry. Prefer current participants so the pause controls remain usable.
  const elect = () =>
    sql(
      `UPDATE rooms SET owner=coalesce((
    SELECT member FROM players WHERE room=rooms.id AND updated>?
    ORDER BY (entered>0 AND entered=(SELECT started FROM rooms WHERE id=players.room)) DESC,seat LIMIT 1),'')
    WHERE id=? AND expires>? AND NOT EXISTS(
      SELECT 1 FROM players WHERE room=rooms.id AND member=rooms.owner AND updated>?)`,
      now - silence,
      id,
      now,
      now - silence,
    )
  if (op === 'leave') {
    await db.batch([sql('DELETE FROM players WHERE room=? AND member=?', id, member), elect()])
    return response({ ok: true })
  }
  if (op === 'close') {
    const r = await sql('DELETE FROM rooms WHERE id=? AND owner=?', id, member).run()
    return r.meta.changes ? response({ ok: true }) : response({ error: 'denied' }, 403)
  }
  if (
    !validName(nickname) ||
    !validPose(pose) ||
    (msg.match?.round &&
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
    f.hp <= (msg.match?.round ? 100 : 3)
      ? JSON.stringify({
          hp: f.hp,
          form: !msg.match?.round && streetMove(f.form) ? f.form : undefined,
          action:
            ['hurt', 'down', 'dodge'].includes(f.action) ||
            (!msg.match?.round && ['block', 'roll'].includes(f.action))
              ? f.action
              : null,
          receipt: !msg.match?.round ? streetReceipt(f.receipt, now) : undefined,
        })
      : null
  const strike = fight && !pose[4] && f.hp && f.punch === true ? now : 0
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
    survival(batch, sql, id, member, msg, now, now - silence)
    // Advance the sequence without changing frozen positions or retaining attacks.
    batch.push(
      sql(
        `UPDATE players SET updated=?,sequence=?,strike_pose=NULL
      WHERE room=? AND member=? AND sequence<? AND updated>? AND entered>0 AND EXISTS
      (SELECT 1 FROM rooms WHERE id=players.room AND started=players.entered AND paused_at>0 AND finished=0)`,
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
        ? "?>strike_at+CASE WHEN gear='sniper' THEN 1200 ELSE 350 END"
        : '?>strike_at+350'
    const ranged = !!(strike && msg.match?.round)
    const aim =
      ranged &&
      Array.isArray(f.aim) &&
      f.aim.length === 2 &&
      f.aim.every(Number.isFinite) &&
      Math.abs(f.aim[0]) <= Math.PI &&
      Math.abs(f.aim[1]) <= Math.PI / 2
        ? f.aim
        : null
    batch.push(
      sql(
        `UPDATE players SET pose=${
          pose[4]
            ? `CASE WHEN EXISTS (
          SELECT 1 FROM rooms WHERE id=players.room AND started=players.entered AND started>0
          AND finished=0 AND (json_extract(loot,'$.night')=1 OR ${pose[4] === 2 ? 'car_fuel' : 'scooter'}<=0)
        ) THEN pose ELSE ? END`
            : '?'
        },nickname=?,updated=?,sequence=?,reading=?,fight=?,trip=${riding ? claimSeat : '?'},
        strike_pose=CASE WHEN ? IS NULL THEN NULL WHEN ${shot} THEN ${ranged ? "json_object('pose',json(?),'gear',gear,'aim',json(?))" : '?'} ELSE strike_pose END,
        ${
          ranged
            ? `ammo=CASE WHEN ${shot} THEN max(0,ammo-1) ELSE ammo END,
        gear=CASE WHEN ${shot} AND ammo=1 THEN 'hand' ELSE gear END,`
            : ''
        }
        strike_at=CASE WHEN ${shot} THEN ? ELSE strike_at END
      WHERE room=? AND member=? AND sequence<? AND updated>?
        AND EXISTS (SELECT 1 FROM rooms WHERE id=? AND expires>?)`,
        data,
        nickname,
        now,
        sequence,
        inquiry?.at ?? null,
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
        strike && !msg.match?.round ? streetContact(pose, f) : data,
        ...(ranged ? [JSON.stringify(aim), strike, strike] : []),
        strike,
        strike,
        id,
        member,
        sequence,
        now - silence,
        id,
        now,
      ),
    )
    if (ranged)
      batch.push(
        sql(
          `UPDATE players SET gear=spare,ammo=spare_ammo,spare='hand',spare_ammo=0,weapon_slot=3-weapon_slot
      WHERE room=? AND member=? AND sequence=? AND gear='hand' AND spare<>'hand'`,
          id,
          member,
          sequence,
        ),
      )
  }
  batch.push(
    elect(),
    sql(
      `SELECT p.sequence,r.paused_at,r.paused_ms,r.loot,p.health,p.wounds,p.kits,p.smoke,p.frag,p.armor,p.throw_seq,p.throw_at,
       p.ammo,p.spare,p.spare_ammo,p.weapon_slot,p.gear,p.car_fuel,p.scooter,r.started,r.finished,r.winner,p.ready,p.entered,p.spawn,p.eliminated,p.exposure,p.fight,p.strike_at,p.strike_pose,p.seat,p.nickname,p.pose,p.updated,p.member=? AS mine,
     p.trip, substr(p.member,1,16) AS uid, r.owner=p.member AS host, r.theatre, CASE WHEN p.member=? THEN r.duel END AS duel,
      CASE WHEN p.member=? THEN r.circuit END AS circuit,
      p.reading, CASE WHEN p.member=? AND p.reading IS NOT NULL THEN r.yellow END AS yellow
     FROM rooms r LEFT JOIN players p ON p.room=r.id AND p.updated>?
     WHERE r.id=? AND r.expires>? ORDER BY p.seat`,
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
  const loot = JSON.parse(self.loot)
  const round = self.started && !self.finished ? self.started : 0
  const clock = (self.paused_at || now) - self.paused_ms
  const participating = (p) => round && p.entered === round
  const visible = (p) =>
    !round ||
    (!participating(self) && !participating(p)) ||
    (participating(self) && participating(p) && !self.eliminated && !p.eliminated)
  const players = rows.map((p) => ({
    id: p.uid,
    ready: p.ready === 1,
    nightReady: p.ready === 2,
    escaped: p.eliminated === 2,
    down: !!(loot.night && participating(p) && !p.eliminated && !p.health),
    playing: !!participating(p),
    ghost: !!(participating(p) && p.eliminated),
    seat: p.seat,
    name: p.nickname || seats[p.seat],
    pose: JSON.parse(p.pose),
    fight:
      visible(p) && p.fight && now - p.updated < (participating(p) ? 2000 : streetWindow)
        ? {
            ...JSON.parse(p.fight),
            ...(participating(p)
              ? { hp: p.health, gear: p.gear, armored: p.armor > 0 || undefined }
              : {}),
          }
        : null,
    strike:
      visible(p) &&
      !(participating(p) && self.paused_at) &&
      self.fight &&
      p.fight &&
      p.strike_pose &&
      now - p.strike_at < (participating(p) ? 950 : streetWindow)
        ? strikeFor(p, participating(p))
        : null,
    tick: p.updated,
    host: !!p.host,
  }))
  linkSeats(players, rows, cutoff)
  const circuit = await circuitSync(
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
    yellow,
    serverMs: Math.max(0, Date.now() - began),
    room: op === 'create' ? room : undefined,
    channel: op !== 'sync' ? id : undefined,
    match: {
      round,
      night: loot.night ? loot : null,
      finished: self.finished,
      winner: self.winner,
      paused: !!(round && self.paused_at),
      elapsed: clock - round,
      ...zoneAt(clock - round),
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
              .filter((k) => k.startsWith('s'))
              .map((k) => Number(k.slice(1)))
          : [],
    },
    duel: duelSummary(self.duel, now),
    self: self.uid,
    sequence: self.sequence,
    players,
    theatre: self.theatre,
  })
}
