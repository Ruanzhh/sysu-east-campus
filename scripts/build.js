import { context } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { offlineHtml, options } from './bundle.js'
if (process.argv.includes('--dev')) {
  const ctx = await context({
    ...options,
    entryPoints: ['src/main.js'],
    outfile: 'src/game.js',
    write: false,
    sourcemap: 'inline',
    banner: { js: "new EventSource('/esbuild').addEventListener('change', () => location.reload());" },
  })
  await ctx.watch()
  const { port } = await ctx.serve({ host: '127.0.0.1', port: 5173, servedir: 'src' })
  console.log('东校漫游已启动 http://127.0.0.1:' + port)
} else {
  await mkdir('dist', { recursive: true })
  await writeFile('dist/东校漫游.html', await offlineHtml())
  console.log('已生成 dist/东校漫游.html')
}
