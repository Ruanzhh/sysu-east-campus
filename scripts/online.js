import { build } from 'esbuild'
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { offlineHtml } from './bundle.js'

const html = await offlineHtml({ online: true, tourAssets: 'dist/online/assets' })
await mkdir('dist/online/worker', { recursive: true })
await cp('online/drizzle', 'dist/online/drizzle', { recursive: true })
await build({
  stdin: {
    contents: `import {gameApp} from './online/app.js';export { CampusRoom } from './online/durable.js';export default gameApp(${JSON.stringify(html)})`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  outfile: 'dist/online/worker/index.js',
})
// Keep account-specific identifiers in the ignored build directory. The
// zero UUID supports local emulation without provisioning a remote database.
const path = 'dist/online/apac.toml'
const previous = await readFile(path, 'utf8').catch((e) => {
  if (e.code !== 'ENOENT') throw e
  return ''
})
const local = '00000000-0000-0000-0000-000000000000'
const saved =
  previous.includes('database_name = "sysu-east-campus-db-apac"') &&
  previous.match(/^database_id\s*=\s*"([\da-f-]+)"/im)?.[1]
const id = process.env.APAC_D1_ID || saved || local
if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) throw Error('APAC_D1_ID 格式不正确')
const bucket=process.env.APAC_REPLAY_BUCKET||previous.match(/^bucket_name = "([a-z0-9-]+)"/m)?.[1]
if(bucket&&!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket))throw Error('回放桶名称无效')
await writeFile(
  path,
  `name = "sysu-east-campus-apac"
main = "worker/index.js"
compatibility_date = "2026-06-01"
workers_dev = true

[assets]
directory = "assets"

[[d1_databases]]
binding = "DB"
database_name = "sysu-east-campus-db-apac"
database_id = "${id}"
migrations_dir = "drizzle"

[[durable_objects.bindings]]
name = "ROOMS"
class_name = "CampusRoom"

[[migrations]]
tag = "campus-room-v1"
new_sqlite_classes = ["CampusRoom"]
${bucket?`
[triggers]
crons = ["*/10 * * * *"]

[[r2_buckets]]
binding = "REPLAYS"
bucket_name = "${bucket}"`:''}
`,
)
console.log('已生成联机 Worker、亚太配置和数据库迁移文件 · dist/online')
if (id === local) console.log('D1 仅供本地模拟。发布前请用已有亚太库的 APAC_D1_ID 重新构建。')
