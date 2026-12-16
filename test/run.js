import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { offlineHtml } from '../scripts/bundle.js'
await mkdir('dist', { recursive: true })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  for (const test of [true, false]) {
    const file = test ? 'dist/scenarios.html' : 'dist/东校漫游.html'
    await writeFile(file, await offlineHtml({ test }))
    const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.stack))
    if (!test)
      await page.addInitScript(() => {
        if (!localStorage.getItem('east_routes_v2'))
          localStorage.setItem(
            'east_routes_v2',
            JSON.stringify({ best: 125, found: [2, 7], sound: false, step: 1 }),
          )
      })
    await page.goto(pathToFileURL(file).href)
    assert.deepEqual(errors, [])
    if (test) {
      const result = await page.evaluate(() => window.testResults)
      assert.ok(result)
      const { roadCount, samples, errors: blocked, steps, stops, legs } = result
      assert.deepEqual(blocked, [])
      assert.ok(samples > 0 && stops >= 12 && legs >= 29)
      console.log({
        roadCount,
        samples,
        stops,
        legs,
        steps,
        southHeight: result.southHeight,
        ...result.surroundings,
        ...result.living,
        movement: result.movement,
      })
    } else {
      await page.locator('#game canvas').waitFor()
      await page.keyboard.press('m')
      await page.locator('#panel').waitFor({ timeout: 5000 })
      // Text, markers and block outlines can survive a cleared atlas.
      // Require actual water and lawn pixels in the rendered map as well.
      const layers = await page.locator('#chart').evaluate((canvas) => {
        const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
        let green = 0,
          water = 0
        for (let k = 0; k < data.length; k += 32) {
          if (data[k] === 154 && data[k + 1] === 201 && data[k + 2] === 138) green++
          if (data[k] === 101 && data[k + 1] === 190 && data[k + 2] === 205) water++
        }
        return { green, water }
      })
      assert.ok(
        layers.green > 2000 && layers.water > 300,
        '地图草地或水系缺失 ' + JSON.stringify(layers),
      )
      await page.locator('#visit').click()
      await page.waitForFunction(
        () => document.getElementById('mode').textContent.includes('步行'),
        null,
        { timeout: 5000 },
      )
      await page.keyboard.press('l')
      await page.locator('#place').filter({ hasText: '图书馆北门 · 台阶' }).waitFor({ timeout: 5000 })
      await page.keyboard.press('g')
      await page.locator('#place').filter({ hasText: '图书馆南门' }).waitFor({ timeout: 5000 })
      await page.keyboard.press('l')
      await page.locator('#place').filter({ hasText: '公教楼' }).waitFor({ timeout: 5000 })
      await page.keyboard.press('m')
      await page.locator('#scenery').selectOption({ label: '北门牌坊' })
      await page.locator('#place').filter({ hasText: '北门牌坊' }).waitFor({ timeout: 5000 })
      for (const [label, place] of [
        ['隧道内', '中环路隧道'],
        ['一饭里面', '就餐区'],
        ['天桥上看明德园', '跨路天桥'],
        ['教学区侧梯', '教学区侧梯'],
        ['生活区侧梯', '生活区侧梯'],
      ]) {
        await page.keyboard.press('m')
        await page.locator('#scenery').selectOption({ label })
        await page.locator('#place').filter({ hasText: place }).waitFor({ timeout: 5000 })
      }
      assert.equal(await page.locator('#mode').textContent(), '步行')
      await page.keyboard.press('r')
      await page.waitForFunction(
        () => document.getElementById('mode').textContent.includes('小电驴'),
        null,
        { timeout: 5000 },
      )
      // Progress is written lazily. Trigger a real save instead of relying
      // on a visit marker landing within the radius of an uncollected POI.
      await page.keyboard.press('m')
      await page.locator('#sound').click()
      await page.locator('#sound').click()
      await page.keyboard.press('m')
      const migrated = await page.evaluate(() => [
        JSON.parse(localStorage.getItem('east_routes_v2')),
        JSON.parse(localStorage.getItem('east_routes_v3')),
      ])
      assert.equal(migrated[0].best, 125)
      assert.equal(migrated[1].best, 0)
      assert.ok(migrated[1].found.includes(2) && migrated[1].found.includes(7))
      assert.equal(migrated[1].sound, false)
      const link = pathToFileURL(file).href + '#view='
      await page.goto(link + encodeURIComponent('贝岗村大街西段'))
      await page.locator('#place').filter({ hasText: '施工绕行' }).waitFor({ timeout: 5000 })
      await page.goto(link + encodeURIComponent('一饭里面'))
      await page.reload()
      await page.locator('#place').filter({ hasText: '第一食堂 · 就餐区' }).waitFor({ timeout: 5000 })
      assert.equal(await page.locator('#mode').textContent(), '步行')
      assert.equal(await page.evaluate(() => 'testResults' in window), false)
      console.log('离线启动、地图、取景、复位、场景直达和刷新通过')
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
