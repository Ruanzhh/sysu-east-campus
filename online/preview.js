import {localReplays} from './localReplays.js'
import {replayLimit,cleanReplays} from './replay.js'
// The local adapter uses the exact same queries and migrations as the hosted
// D1 Worker. It never binds to an external interface or reads private files.
import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { pathToFileURL } from 'node:url'
import { WebSocketServer } from 'ws'
import { offlineHtml } from '../scripts/bundle.js'
import { gameApp } from './app.js'
import { RoomHub, socketChannel, signalLimit } from './socket.js'

export async function memoryDB() {
  const sql = new DatabaseSync(':memory:')
  sql.exec('PRAGMA foreign_keys=ON')
  const dir = new URL('./drizzle/', import.meta.url)
  for (const name of (await readdir(dir)).filter((n) => n.endsWith('.sql')).sort())
    sql.exec(await readFile(new URL(name, dir), 'utf8'))
  return adapter(sql)
}

function adapter(sql) {
  return {
    prepare(text) {
      const s = sql.prepare(text)
      return {
        bind(...args) {
          return {
            all: () => ({ results: s.all(...args) }),
            run: () => ({ meta: s.run(...args) }),
          }
        },
      }
    },
    batch(statements) {
      sql.exec('BEGIN')
      try {
        const out = statements.map((s) => s.all())
        sql.exec('COMMIT')
        return out
      } catch (e) {
        sql.exec('ROLLBACK')
        throw e
      }
    },
    close() {
      sql.close()
    },
  }
}
// CLI previews retain feedback across restarts. Automated tests stay isolated.
export async function preview(port = 0, html, feedbackFile, replayCode=process.env.REPLAY_ACCESS_CODE) {
  let feedbackDB
  if (feedbackFile) {
    const sql = new DatabaseSync(feedbackFile)
    sql.exec(await readFile(new URL('./drizzle/0020_feedback.sql', import.meta.url), 'utf8'))
    sql.exec(await readFile(new URL('./drizzle/0021_replays.sql', import.meta.url), 'utf8'))
    feedbackDB = adapter(sql)
  }
  const REPLAYS=localReplays(feedbackFile?'.local-replays':null)
  const db = await memoryDB()
  const env={ DB:db, feedbackDB, REPLAY_DB:feedbackDB??db, REPLAYS, REPLAY_ACCESS_CODE:replayCode }
  if(feedbackFile) await cleanReplays(env)
  const cleanup=feedbackFile && setInterval(()=>cleanReplays(env).catch(()=>console.warn('回放清理失败')),600000).unref()
  const app = gameApp(html ?? (await offlineHtml({ online: true })))
  const server = createServer(async (req, res) => {
    try {
      const data = []
      let length = 0
      for await (const chunk of req) {
        length += chunk.length
        if (length > (req.url === '/api/replays'?replayLimit:req.url === '/api/feedback' ? 8192 : 1024)) {
          res.writeHead(413).end()
          return
        }
        data.push(chunk)
      }
      const r = await app.fetch(
        new Request(origin + req.url, {
          method: req.method,
          headers: req.headers,
          body: data.length ? Buffer.concat(data) : undefined,
        }),
        env,
      )
      res.writeHead(r.status, Object.fromEntries(r.headers))
      res.end(Buffer.from(await r.arrayBuffer()))
    } catch (e) {
      console.error(e.message)
      res.writeHead(500).end()
    }
  })
  const rooms = new Map()
  const sockets = new WebSocketServer({ noServer: true, maxPayload: signalLimit })
  server.on('upgrade', (req, socket, head) => {
    const request = new Request(origin + req.url, { method: req.method, headers: req.headers })
    const channel = socketChannel(request)
    if (!channel) return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    sockets.handleUpgrade(req, socket, head, (ws) => {
      let room = rooms.get(channel)
      if (!room) {
        const players = new Set()
        room = { players, hub: new RoomHub(db, () => players) }
        rooms.set(channel, room)
      }
      let state = { channel }
      ws.serializeAttachment = (value) => {
        state = structuredClone(value)
      }
      ws.deserializeAttachment = () => structuredClone(state)
      room.players.add(ws)
      ws.on('message', (data, binary) => {
        room.hub.message(ws, binary ? data : data.toString()).catch(() => ws.close(1011, 'unavailable'))
      })
      ws.on('error', () => ws.terminate())
      ws.on('close', () => {
        room.players.delete(ws)
        if (!room.players.size) rooms.delete(channel)
      })
    })
  })
  await new Promise((ok, fail) => server.on('error', fail).listen(port, '127.0.0.1', ok))
  const origin = 'http://127.0.0.1:' + server.address().port
  return {
    origin,
    close: () =>
      new Promise((done) => {
        for (const ws of sockets.clients) ws.terminate()
        sockets.close()
        server.close(() => {
          clearInterval(cleanup)
          feedbackDB?.close()
          db.close()
          done()
        })
      }),
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await preview(Number(process.env.PORT || 5174), undefined, 'feedback.sqlite')
  console.log('东校漫游 · 联机预览 ' + server.origin)
}
