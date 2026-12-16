import { scope } from '../src/seventhRules.js'
import { freshToken, inviteFormat, seats, validName } from '../src/room-protocol.js'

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
const validPose = (p) =>
  Array.isArray(p) &&
  (p.length === 5 || (p.length === 6 && p[4] === 0 && p[5] >= 0 && p[5] <= 10)) &&
  p.every(Number.isFinite) &&
  Math.abs(p[0]) <= 1000 &&
  p[1] >= -800 &&
  p[1] <= 1300 &&
  Math.abs(p[2]) <= 3.142 &&
  Math.abs(p[3]) <= 35 &&
  (p[4] === 1 || p[4] === 0)
const invalid = () => response({ error: 'invalid' }, 400)
const gone = () => response({ error: 'expired' }, 410)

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
  if (request.method !== 'POST') return response({ error: 'method' }, 405)
  const origin = request.headers.get('Origin')
  if (
    (origin && origin !== new URL(request.url).origin) ||
    request.headers.get('Sec-Fetch-Site') === 'cross-site'
  )
    return response({ error: 'origin' }, 403)
  const msg = await readMessage(request).catch(() => null)
  if (!msg || !validKey(msg.session)) return invalid()
  const { op, sequence, pose, nickname = '', theatre = 0 } = msg
  if (theatre !== scope(theatre)) return invalid()
  const room = op === 'create' ? freshToken() : msg.room
  if (!validKey(room) || !['create', 'join', 'sync', 'leave', 'close'].includes(op)) return invalid()
  const [id, member] = await Promise.all([digest(room), digest(room + '|' + msg.session)])
  const sql = (s, ...values) => db.prepare(s).bind(...values)
  if (op === 'leave') {
    await sql('DELETE FROM players WHERE room=? AND member=?', id, member).run()
    return response({ ok: true })
  }
  if (op === 'close') {
    const r = await sql('DELETE FROM rooms WHERE id=? AND owner=?', id, member).run()
    return r.meta.changes ? response({ ok: true }) : response({ error: 'denied' }, 403)
  }
  if (!validName(nickname) || !validPose(pose) || !Number.isSafeInteger(sequence) || sequence < 1)
    return invalid()
  const data = JSON.stringify(pose)
  const batch = []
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
    batch.push(
      sql(
        `
      WITH seats(n) AS (VALUES (0),(1),(2),(3),(4),(5))
      INSERT OR IGNORE INTO players(room,member,seat,nickname,pose,updated,sequence)
      SELECT ?,?,n,?,?,?,? FROM seats
      WHERE EXISTS (SELECT 1 FROM rooms WHERE id=? AND expires>?)
        AND n NOT IN (SELECT seat FROM players WHERE room=?)
      ORDER BY n LIMIT 1`,
        id,
        member,
        nickname,
        data,
        now,
        sequence,
        id,
        now,
        id,
      ),
    )
  } else {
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
    batch.push(
      sql(
        `UPDATE players SET pose=?,nickname=?,updated=?,sequence=?
      WHERE room=? AND member=? AND sequence<? AND updated>?
        AND EXISTS (SELECT 1 FROM rooms WHERE id=? AND expires>?)`,
        data,
        nickname,
        now,
        sequence,
        id,
        member,
        sequence,
        now - silence,
        id,
        now,
      ),
    )
  }
  batch.push(
    sql(
      `SELECT p.seat,p.nickname,p.pose,p.updated,p.member=? AS mine,
     substr(p.member,1,16) AS uid, r.owner=p.member AS host, r.theatre
     FROM rooms r LEFT JOIN players p ON p.room=r.id AND p.updated>?
     WHERE r.id=? AND r.expires>? ORDER BY p.seat`,
      member,
      now - silence,
      id,
      now,
    ),
  )
  const rows = (await db.batch(batch)).at(-1).results
  if (!rows.length) return gone()
  const self = rows.find((p) => p.mine)
  if (!self) return op === 'sync' ? response({ error: 'rejoin' }, 409) : response({ error: 'full' }, 409)
  const players = rows.map((p) => ({
    id: p.uid,
    seat: p.seat,
    name: p.nickname || seats[p.seat],
    pose: JSON.parse(p.pose),
    tick: p.updated,
    host: !!p.host,
  }))
  return response({
    room: op === 'create' ? room : undefined,
    self: self.uid,
    players,
    theatre: self.theatre,
  })
}
