import { readMessage } from './message.js'

// Best-effort burst limit per Worker instance. No addresses go into the database.
const recent = new Map()
function reply(status) {
  return Response.json({ ok: status < 300 }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function feedbackAPI(request, db) {
  if (request.method !== 'POST') return reply(405)
  if (request.headers.get('Origin') !== new URL(request.url).origin) return reply(403)
  const data = await readMessage(request, 8192).catch(() => null)
  if (
    typeof data?.id !== 'string' ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(data.id) ||
    !['建议', '问题', '其他'].includes(data.category) ||
    typeof data.message !== 'string' ||
    !data.message.trim() ||
    data.message.length > 1000 ||
    typeof data.nickname !== 'string' ||
    data.nickname.length > 20
  )
    return reply(400)

  const now = Date.now()
  const ip = request.headers.get('CF-Connecting-IP') || 'local'
  const attempts = (recent.get(ip) || []).filter((time) => now - time < 60000)
  if (attempts.length >= 10) return reply(429)
  if (recent.size >= 4096) recent.delete(recent.keys().next().value)
  recent.set(ip, [...attempts, now])
  // Retrying after a lost response must not create another entry.
  await db
    .prepare(
      'INSERT INTO feedback(id,created_at,category,nickname,message) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING',
    )
    .bind(data.id, now, data.category, data.nickname.trim() || null, data.message.trim())
    .run()
  return reply(200)
}
