// Photograph the actual rigs, including skinned animation and the rider's seat transform.
// node test/peopleViews.js students [lineup face motion ...]
import { launchGameBrowser } from './browser.js'
import { build } from 'esbuild'
import { options } from '../scripts/bundle.js'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const [label = 'students', ...requested] = process.argv.slice(2)
assert.match(label, /^[a-z0-9_-]+$/i)
const dir = 'dist/views/' + label
await mkdir(dir, { recursive: true })
const src = (process.env.VIEW_ROOT || '.') + '/src'
// Height of frame, eye level, then (style, horizontal position, turn, phase, speed).
const lenses = {
  distant: [
    2.04,
    0.9,
    [0, -1.12, 0.29],
    [1, -0.39, -0.21],
    [2, 0.36, 0.91, 1.23, 1.55],
    [0, 1.12, 3.32],
  ],
  lineup: [2.04, 0.9, [0, -1.12, 0.29], [1, -0.39, -0.21], [2, 0.36, 0.91, 1.23, 1.55], [0, 1.12, 3.32]],
  backs: [2.02, 0.91, [3, -1.13, -2.34], [4, -0.38, 0.45], [5, 0.37, 3.36], [6, 1.12, -0.57]],
  face: [0.555, 1.525, [0, -0.222, 0.22], [1, 0.222, -0.56]],
  blink: [0.51, 1.538, [0, -0.208, 0.16, -3.37], [0, 0.208, 0.16, -3.62]],
  specs: [0.585, 1.51, [2, -0.229, 0.46], [4, 0.229, -0.31]],
  head: [0.36, 1.608, [0, 0, 0.37]],
  profile: [0.423, 1.595, [6, -0.16, 1.21], [5, 0.16, -0.79]],
  run: [2.5, 0.94, ...[0, 0.74, 1.57, 2.31].map((v, i) => [0, (i - 1.5) * 1, 1.24, v, 5.8])],
  motion: [2.18, 0.905, [1, -1.09, 0.39, 2.1, 1.6], [0, 0.015, 1.31, 1.34, 6], [3, 1.16, 2.59, 4, 2]],
  custom: [2.46, 0.916, ...[7, 8, 9, 10, 11].map((id, i) => [id, (i - 2) * 0.75, 0.6 - i * 0.29])],
  named: [0.59, 1.52, [7, -0.227, 0.18], [10, 0.227, -0.57]],
  rider: [2.13, 0.88, ['bike', 0, -1.01]],
  sport: [
    2.1,
    0.9,
    [0, -1.13, 0.38, 0, 0, 0, 'basketball'],
    [3, -0.36, -0.2, 0, 0, 1, 'soccer'],
    [1, 0.42, -0.45, 0, 0, 0, 'keeper'],
    [2, 1.17, -0.64, 0, 0, 1],
  ],
}
const capture = await readFile(new URL('./peopleStudio.js', import.meta.url), 'utf8')
const { outputFiles } = await build({
  ...options,
  stdin: { contents: capture, resolveDir: src },
  write: false,
})
const browser = await launchGameBrowser()
try {
  const width = Number(process.env.VIEW_WIDTH || 1152)
  const page = await browser.newPage({ viewport: { width, height: Math.round(width * 0.625) } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.setContent('<div id="game"></div>')
  await page.addScriptTag({ content: outputFiles[0].text })
  assert.deepEqual(errors, [])
  const stats = { width }
  if (!requested.length || requested.includes('run')) {
    const steps = await page.evaluate(() => window.checkSteps())
    stats.motionSamples = steps
    console.log(steps.map((row) => row.map((x) => +x.toFixed(3))))
    if (!process.env.VIEW_ROOT || process.env.VIEW_ROOT === '.') {
      const [, , , standingMin, standingMax] = steps[0]
      assert.ok(standingMin >= 1.73 && standingMax <= 1.77, 'standing height throughout idle cycle')
      for (const [speed, minY, maxY] of steps) {
        assert.ok(
          minY > -0.012 && maxY < (speed < 2 ? 0.025 : 0.082),
          'sole height at ' + speed + ' m/s',
        )
      }
    }
  }
  for (const name of requested.length ? requested : Object.keys(lenses)) {
    assert.ok(Object.hasOwn(lenses, name))
    const { pixels, tris } = await page.evaluate((v) => window.renderView(v), {
      lens: lenses[name],
      far: name === 'distant',
    })
    assert.deepEqual(errors, [])
    assert.ok(pixels.length > width * 10)
    await writeFile(dir + '/' + name + '.jpg', Buffer.from(pixels.split(',')[1], 'base64'))
    stats[name] = { triangles: tris }
    console.log(name, tris)
  }
  await writeFile(dir + '/people.json', JSON.stringify(stats, null, 2))
} finally {
  await browser.close()
}
