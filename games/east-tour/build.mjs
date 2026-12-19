import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const result = await build({
  stdin: {
    contents: "import { mountTour } from './src/main.js'; mountTour(document)",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: ['safari16', 'chrome100', 'firefox103'],
  loader: { '.webp': 'dataurl' },
  legalComments: 'none',
  charset: 'utf8',
})
const css = await readFile('src/style.css', 'utf8')
const page = await readFile('src/frame.html', 'utf8')
const html = page.replace('/*CSS*/', () => css).replace('/*APP*/', () => result.outputFiles[0].text)
if (/<script[^>]* src=|https?:\/\/(?!www.w3.org)/.test(html)) throw new Error('游戏应完整离线运行')
await writeFile('东校环游.html', html)
console.log('东校环游.html · ' + (Buffer.byteLength(html) / 1024 / 1024).toFixed(2) + ' MB')
