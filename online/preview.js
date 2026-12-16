// The local adapter uses the exact same queries and migrations as the hosted
// D1 Worker. It never binds to an external interface or reads private files.
import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { DatabaseSync } from 'node:sqlite'
import { pathToFileURL } from 'node:url'
import { offlineHtml } from '../scripts/bundle.js'
import { gameApp } from './app.js'

export async function memoryDB() {
  const sql = new DatabaseSync(':memory:')
  sql.exec('PRAGMA foreign_keys=ON')
  const dir = new URL('./drizzle/', import.meta.url)
  for (const name of (await readdir(dir)).filter((n) => n.endsWith('.sql')).sort())
    sql.exec(await readFile(new URL(name, dir), 'utf8'))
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
export async function preview(port = 0, html) {
  const db = await memoryDB()
  const app = gameApp(html ?? (await offlineHtml({ online: true })))
  const server = createServer(async (req, res) => {
    try {
      const data = []
      let length = 0
      for await (const chunk of req) {
        length += chunk.length
        if (length > 1024) {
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
        { DB: db },
      )
      res.writeHead(r.status, Object.fromEntries(r.headers))
      res.end(Buffer.from(await r.arrayBuffer()))
    } catch (e) {
      console.error(e.message)
      res.writeHead(500).end()
    }
  })
  await new Promise((ok, fail) => server.on('error', fail).listen(port, '127.0.0.1', ok))
  const origin = 'http://127.0.0.1:' + server.address().port
  return {
    origin,
    close: () =>
      new Promise((done) =>
        server.close(() => {
          db.close()
          done()
        }),
      ),
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await preview(Number(process.env.PORT || 5174))
  console.log('东校漫游 · 联机预览 ' + server.origin)
}
