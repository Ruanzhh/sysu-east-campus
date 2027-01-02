import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { launchGameBrowser } from './browser.js'
import { offlineHtml } from '../scripts/bundle.js'
import { preview } from '../online/preview.js'
import { openTimeline } from '../src/replay/segments.js'
import { cue } from '../src/replay/cues.js'
const server = await preview()
const browser = await launchGameBrowser()
const a = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
a.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e)
})
a.setDefaultTimeout(15000)
try {
  await a.goto(server.origin)
  await a.click('#onlineBtn')
  await a.fill('#nickname', 'administer')
  await a.click('#createRoom')
  await a.click('#toggleRecording')
  await a.selectOption('#roomMode', 'night')
  await a.click('#joinNight')
  await a.click('#startNight')
  await a.getByText('跳过开场', { exact: true }).click()
  await a.locator('iframe').waitFor({ state: 'detached' })
  const badge = a.locator('#nightHint .pickupLabel')
  for (const name of ['末班校车票', '手电筒', '照相机']) {
    await badge.filter({ hasText: 'R 拾取' + name }).waitFor()
    await a.waitForTimeout(420)
    await a.keyboard.press('r')
    if (name === '末班校车票') {
      await a.locator('#nightPage canvas').waitFor()
      await a.waitForTimeout(350)
      await a.keyboard.press('Escape')
    }
  }
  await a.locator('#matchHud').filter({ hasText: 'C 拍照' }).waitFor()
  await a.keyboard.press('b')
  const lamp = a.locator('#nightBag section button').filter({ hasText: '手电筒' })
  await lamp.hover()
  await a.waitForTimeout(400)
  await lamp.click()
  await a.waitForTimeout(450)
  await a.keyboard.press('Escape')
  await a.keyboard.press('b')
  await a.keyboard.press('m')
  await a.locator('#chart').waitFor()
  await a.locator('#chart').hover()
  await a.waitForTimeout(500)
  await a.click('#close')
  await a.click('#onlineBtn')
  await a.click('#toggleRecording')
  const download = a.waitForEvent('download')
  await a.click('#roomRecord .saveReplay')
  const file = await (await download).path()
  const tape = await openTimeline(new Blob([await readFile(file)]))
  const lookup = (type, key) => tape.cues.find((r) => r[2] === type && r[3] === key)
  assert.ok(lookup(cue.hud, 5))
  assert.ok(lookup(cue.interact, 5))
  assert.ok(lookup(cue.collected, 5))
  assert.ok(lookup(cue.collected, 6))
  assert.ok(tape.cues.some((r) => r[2] === cue.click && r[5] === 2))
  assert.ok(tape.cues.some((r) => r[2] === cue.pointer && r[5] === 30))
  const html = await offlineHtml({ replay: true })
  await a.route('http://localhost:5190/', (r) =>
    r.fulfill({ contentType: 'text/html;charset=utf-8', body: html }),
  )
  await a.addInitScript(() => {
    window.sysuOffline = true
  })
  await a.goto('http://localhost:5190/')
  await a.setInputFiles('#replayUI input[type=file]', file)
  await a.locator('#play').waitFor()
  await a.selectOption('#view', 'original')
  await a.evaluate(() => document.querySelector('#replayUI').classList.add('clean'))
  for (const [name, row] of [
    ['pickup', lookup(cue.hud, 5)],
    ['map', lookup(cue.menu, 2)],
    ['bag', lookup(cue.menu, 1)],
    ['lamp', lookup(cue.menu, 3)],
  ]) {
    assert.ok(row, name)
    const drawn = await a.evaluate(async (time) => {
      const data = await window.sysuOffline.frame(time, 1 / 30)
      const hud = document.querySelector('.recordedHud')
      return (
        data.length > 0 && !hud.hidden && hud.getContext('2d').getImageData(95, 120, 1, 1).data[3] > 0
      )
    }, row[0] + 180)
    assert.ok(drawn, name)
    await a.locator('.recordedHud').screenshot({ path: '/tmp/replay-' + name + '.jpg' })
  }
  await a.evaluate(() => document.querySelector('#replayUI').classList.remove('clean'))
  await a.selectOption('#view', 'follow')
  await a.evaluate((t) => window.sysuOffline.frame(t, 1 / 30), lookup(cue.menu, 1)[0])
  assert.equal(await a.isVisible('.recordedHud'), false)
  assert.deepEqual(errors, [])
  console.log('实机录制和离线逐帧导出验证通过')
} finally {
  await browser.close()
  await server.close()
}
