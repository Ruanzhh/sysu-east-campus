import { EventEmitter } from 'node:events'
import { applyMotion } from '../src/room-protocol.js'

// Observe actual network frames, without exposing session keys or adding
// debug hooks to the game. Register before the page opens its first socket.
const logs = new WeakMap()
export function traffic(page) {
  if (logs.has(page)) return logs.get(page)
  const events = new EventEmitter()
  logs.set(page, events)
  let latest
  function reply(body, status) {
    if (body?.players) latest = body
    events.emit('reply', body, status)
  }
  page.on('response', async (r) => {
    if (!r.url().endsWith('/api/room')) return
    const body = await r.json().catch(() => null)
    if (body) reply(body, r.status())
  })
  page.on('websocket', (ws) => {
    if (!ws.url().endsWith('/api/room/ws')) return
    ws.on('framesent', ({ payload }) => {
      const [id, data] = JSON.parse(payload)
      if (typeof id === 'number') events.emit('command', data)
    })
    ws.on('framereceived', ({ payload }) => {
      const [id, status, body, pose] = JSON.parse(payload)
      if (typeof id === 'number') reply(body, status)
      if (id === 'combat') events.emit('combat', status)
      if (id === 'move') events.emit('relay', status)
      if (id === 'move' && latest) {
        const u = latest.players.find((p) => p.id === status)
        if (applyMotion(latest.players, u, body, pose)) events.emit('motion', latest)
      }
    })
  })
  return events
}

export function waitPacket(page, check, kinds = ['reply']) {
  const events = traffic(page)
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      done()
      reject(Error('未收到匹配的联机消息 · ' + check.toString().slice(0, 120)))
    }, 40000)
    const done = () => {
      clearTimeout(timer)
      for (const kind of kinds) events.off(kind, handle)
    }
    function handle(packet) {
      if (check(packet)) {
        done()
        resolve(packet)
      }
    }
    for (const kind of kinds) events.on(kind, handle)
  })
}

// Local scenarios only. Forward to the real server and let individual tests
// simulate travel, drops and asymmetric latency on a selected RPC.
const controls = new WeakMap()
export async function control(page) {
  if (controls.has(page)) return controls.get(page)
  const hooks = {}
  controls.set(page, hooks)
  await page.routeWebSocket('**/api/room/ws', (client) => {
    const server = client.connectToServer()
    hooks.disconnect = () => client.close({ code: 4000 })
    const inflight = new Map()
    client.onMessage((raw) => {
      const frame = JSON.parse(raw)
      const [id, data] = frame
      if (typeof id !== 'number') return server.send(raw)
      hooks.send?.(data)
      const delay = hooks.delay?.(data) || 0
      inflight.set(id, { data, delay })
      if (delay) setTimeout(() => server.send(JSON.stringify(frame)), delay)
      else server.send(JSON.stringify(frame))
    })
    server.onMessage((raw) => {
      const frame = JSON.parse(raw)
      const [id, , body] = frame
      if (
        id === 'combat' &&
        hooks.combat?.(frame[1], () => client.send(JSON.stringify(frame))) === false
      )
        return
      const pair = inflight.get(id)
      if (!pair) return client.send(raw)
      inflight.delete(id)
      if (hooks.receive?.(body, pair.data) === false) return
      if (pair.delay) setTimeout(() => client.send(JSON.stringify(frame)), pair.delay)
      else client.send(JSON.stringify(frame))
    })
  })
  return hooks
}
