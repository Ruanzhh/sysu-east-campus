import { build } from 'esbuild'
import { cp, mkdir } from 'node:fs/promises'
import { offlineHtml } from './bundle.js'

const html = await offlineHtml({ online: true })
await mkdir('dist/online/worker', { recursive: true })
await cp('online/drizzle', 'dist/online/drizzle', { recursive: true })
await build({
  stdin: {
    contents: `import {gameApp} from './online/app.js';export default gameApp(${JSON.stringify(html)})`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  charset: 'utf8',
  outfile: 'dist/online/worker/index.js',
})
console.log('已生成联机 Worker 和数据库迁移文件 · dist/online')
