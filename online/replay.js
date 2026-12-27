import { identify } from './room.js'

export const replayLimit = 8 * 1024 * 1024
const day = 86400000
const path = (id, part) => 'replays/' + id + '/' + String(part).padStart(4, '0')
async function row(db, sql, ...args) {
  return (
    await db
      .prepare(sql)
      .bind(...args)
      .all()
  ).results[0]
}

// Count attempts before accessing storage, including retries.
async function allow(db, scope, now, limit, expires) {
  return row(
    db,
    `INSERT INTO replay_rates VALUES(?,1,?)
    ON CONFLICT(scope) DO UPDATE SET uses=CASE WHEN expires<=? THEN 1 ELSE uses+1 END,
    expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END
    WHERE expires<=? OR uses<? RETURNING uses`,
    scope,
    expires,
    now,
    now,
    now,
    limit,
  )
}

async function verify(request, db, auth, code, now) {
  const size = Number(request.headers.get('Content-Length'))
  if (!(size > 0 && size <= 256)) return 400
  const ip = request.headers.get('CF-Connecting-IP') || 'local'
  const hash = async (value) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))
  const scope = 'verify-' + (await hash(ip)).join('.')
  if (!(await allow(db, scope, now, 5, now + 600000))) return 429
  const actual = await hash(await request.text()),
    expected = await hash(code)
  const matches = crypto.subtle.timingSafeEqual
    ? crypto.subtle.timingSafeEqual(actual, expected)
    : actual.reduce((diff, b, i) => diff | (b ^ expected[i]), 0) === 0
  if (!matches) return 401
  await db.batch([
    db.prepare('DELETE FROM replay_rates WHERE scope=?').bind(scope),
    db
      .prepare('INSERT OR REPLACE INTO replay_access VALUES(?,?,?)')
      .bind(auth.id, auth.member, now + day),
  ])
  return 204
}

// A pending part is charged before PUT. The same part can be retried without
// charging twice, even if a Worker stopped after PUT but before confirmation.
async function reserve(db, id, owner, part, length, now) {
  const file = await row(db, 'SELECT * FROM replay_files WHERE id=?', id)
  if (file && file.owner !== owner) return 403
  if (file && now - file.started >= 9000000) return 410
  if (part < (file?.parts ?? 0)) return 204
  if (part !== (file?.parts ?? 0)) return 409
  if (file?.pending) return file.pending === length ? 0 : 409
  const available = '(SELECT bytes FROM replay_storage WHERE id=1)+?<=7000000000'
  const reserved = file
    ? await row(
        db,
        `UPDATE replay_files SET bytes=bytes+?,pending=? WHERE id=? AND parts=? AND pending=0
        AND bytes+?<=1000000000 AND ${available} RETURNING id`,
        length,
        length,
        id,
        part,
        length,
        length,
      )
    : await row(
        db,
        `INSERT OR IGNORE INTO replay_files(id,owner,started,bytes,pending)
        SELECT ?,?,?,?,? WHERE ${available} RETURNING id`,
        id,
        owner,
        now,
        length,
        length,
        length,
      )
  return reserved ? 0 : 413
}

export async function replayRequest(request, env, now = Date.now()) {
  const { DB, REPLAYS, REPLAY_ACCESS_CODE: code, REPLAY_DB: db = DB } = env
  const reply = (status, body = null) =>
    new Response(body, {
      status,
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Type': 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  if (!REPLAYS) return reply(501)
  const headers = request.headers
  if (
    (headers.has('Origin') && headers.get('Origin') !== new URL(request.url).origin) ||
    headers.get('Sec-Fetch-Site') === 'cross-site'
  )
    return reply(403)
  let auth
  if (request.method === 'POST') {
    if (!code) return reply(501)
    auth = await identify(headers.get('X-Room'), headers.get('X-Session'))
    if (
      !auth ||
      !(await row(
        DB,
        'SELECT expires FROM rooms WHERE id=? AND owner=? AND expires>?',
        auth.id,
        auth.member,
        now,
      ))
    )
      return reply(403)
    if (headers.get('X-Replay-Action') === 'verify')
      return reply(await verify(request, db, auth, code, now))
    if (
      !(await row(
        db,
        'SELECT expires FROM replay_access WHERE room=? AND member=? AND expires>?',
        auth.id,
        auth.member,
        now,
      ))
    )
      return reply(403)
  } else if (request.method !== 'GET') return reply(405)
  const key = headers.get('X-Replay-Key'),
    raw = headers.get('X-Replay-Part')
  if (!/^[a-f0-9]{32}$/.test(key)) return reply(403)
  if (!/^\d{1,4}$/.test(raw) || Number(raw) >= 1800) return reply(400)
  const { member: id } = await identify(key, key),
    part = Number(raw)
  const reset = now - (now % day) + day
  if (!auth) {
    const file = await row(db, 'SELECT started,parts FROM replay_files WHERE id=?', id)
    if (!file || part >= file.parts) return reply(404)
    if (now - file.started >= day) return reply(410)
    if (!(await allow(db, 'get', now, 120000, reset))) return reply(429)
    const obj = await REPLAYS.get(path(id, part))
    return obj ? reply(200, obj.body) : reply(404)
  }
  const length = Number(headers.get('Content-Length'))
  if (!Number.isSafeInteger(length) || length < 1 || length > replayLimit) return reply(413)
  if (!(await allow(db, 'put', now, 20000, reset))) return reply(429)
  const body = await request.arrayBuffer()
  if (body.byteLength !== length) return reply(400)
  const status = await reserve(db, id, auth.member, part, length, now)
  if (status) return reply(status)
  await REPLAYS.put(path(id, part), body, {
    customMetadata: { until: String(now + day) },
    onlyIf: { etagDoesNotMatch: '*' },
  })
  await db
    .prepare('UPDATE replay_files SET parts=parts+1,pending=0 WHERE id=? AND parts=?')
    .bind(id, part)
    .run()
  return reply(204)
}

export async function cleanReplays({ DB, REPLAYS, REPLAY_DB: db = DB }, now = Date.now()) {
  if (!REPLAYS) return
  for (const table of ['replay_access', 'replay_rates'])
    await db
      .prepare('DELETE FROM ' + table + ' WHERE expires<=?')
      .bind(now)
      .run()
  const { results } = await db
    .prepare('SELECT * FROM replay_files WHERE started<=? ORDER BY started LIMIT 20')
    .bind(now - day)
    .all()
  for (const file of results) {
    const keys = Array.from({ length: file.parts + Number(!!file.pending) }, (_, i) => path(file.id, i))
    while (keys.length) await REPLAYS.delete(keys.splice(0, 1000))
    await db
      .prepare('DELETE FROM replay_files WHERE id=? AND started=?')
      .bind(file.id, file.started)
      .run()
  }
}
