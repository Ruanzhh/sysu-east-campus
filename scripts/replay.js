import { createServer } from 'node:http'
import { offlineHtml } from './bundle.js'

const html = await offlineHtml({ replay: true })
const port = Number(process.env.PORT || 5190)
createServer((req, res) => {
  if (req.method !== 'GET' || req.url !== '/') return res.writeHead(404).end()
  res
    .writeHead(200, { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store' })
    .end(html)
}).listen(port, '127.0.0.1', () => console.log('东校回放 · http://127.0.0.1:' + port + '/'))
