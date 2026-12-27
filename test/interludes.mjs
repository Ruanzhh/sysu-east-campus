import assert from 'node:assert/strict'
import { launchGameBrowser } from './browser.js'
import { interludes } from '../src/absence/chapters.js'
const browser = await launchGameBrowser()
const errors = []
try {
  for (const [i, [name, ...cuts]] of interludes.entries()) {
    const id = 5 + i
    const page = await browser.newPage({ viewport: { width: 630, height: 300 } })
    page.on('pageerror', (e) => {
      errors.push(e.stack)
      console.error(e.message)
    })
    await page.goto(new URL('../previews/剧情过场.html?film=' + id, import.meta.url).href)
    await page.addStyleTag({ content: 'button{display:none}' })
    for (const cut of cuts) {
      const t = parseFloat(cut) + 0.85
      await page.evaluate(([id, t]) => window.preview(id, t), [id, t])
      await page.screenshot({ path: '/tmp/story-' + id + '-' + parseFloat(cut) + '.jpg' })
    }
    await page.close()
    console.log(name)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
