import assert from 'node:assert/strict'
import { launchGameBrowser } from './browser.js'
import { mkdir } from 'node:fs/promises'
import { offlineHtml } from '../scripts/bundle.js'
import { preview } from '../online/preview.js'

const site = await preview(0, await offlineHtml())
const b = await launchGameBrowser()
const errors = []
const shots = process.env.GAME_SHOTS
let p
try {
  p = await b.newPage({ viewport: { width: 1280, height: 720 }, locale: 'zh-CN' })
  p.setDefaultTimeout(10000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.stack?.slice(0, 650))
  })
  p.on('console', (m) => {
    if (/Shader Error|Context Lost/.test(m.text())) errors.push(m.text().slice(0, 140))
  })
  const base = Date.now()
  await p.clock.install({ time: new Date(base) })
  await p.clock.pauseAt(new Date(base + 5000))
  await p.goto(site.origin)
  const tick = async (ms) => {
    await p.clock.fastForward(ms)
    assert.deepEqual(errors, [])
  }
  // The browser dispatches resize independently of the paused game clock.
  // Wait for the renderer to resize its canvas before drawing the next frame.
  const resize = async (width, height) => {
    await p.setViewportSize({ width, height })
    await p.waitForFunction(() => {
      const { style } = document.querySelector('#game > canvas')
      return style.width === innerWidth + 'px' && style.height === innerHeight + 'px'
    })
    await tick(60)
  }
  const press = (k) => p.keyboard.press(k)
  const snap = async (name) => {
    if (!shots) return
    await mkdir(shots, { recursive: true })
    await p.screenshot({ path: shots + '/' + name + '.jpg', quality: 91 })
  }
  const click = async (selector) => {
    const loc = p.locator(selector)
    assert.ok(await loc.isVisible(), selector)
    await loc.click({ force: true })
  }
  const read = (id) => p.locator('#' + id).textContent()
  await tick(50)
  await press('m')
  await click('#flightOpen')
  await tick(80)
  await snap('01-front')
  assert.ok(await p.locator('#skyMenu').isVisible())
  await press('Escape')
  await tick(40)
  await press('Shift+g')
  await tick(50)
  assert.ok(await p.locator('#gtPanel').isVisible())
  await press('o')
  await tick(50)
  const x1 = p.locator('#skyX1')
  assert.equal(await p.locator('#skyGT').getAttribute('aria-pressed'), 'true')
  await click('#skyX1')
  await tick(80)
  assert.equal(await x1.getAttribute('aria-pressed'), 'true')
  await snap('01-egret')
  await click('#skySolo')
  await tick(100)
  await snap('02-grid')
  assert.match(await read('skyGuide'), /白鹭 X1/)
  await tick(2550)
  await snap('02-fold')
  await p.keyboard.down('w')
  await press('n')
  await tick(650)
  await tick(710)
  console.log('发车', await read('skyTime'), await read('skySpeed'))
  await snap('03-go')
  await tick(950)
  await snap('04-ramp')
  await tick(730)
  await snap('05-jump')
  await tick(520)
  await snap('06-air')
  assert.match(await read('skyGuide'), /掠翼飞行/)
  assert.ok(Number(await read('skySpeed')) > 90)
  await resize(390, 844)
  await snap('06-portrait')
  await resize(320, 568)
  const gauge = await p.locator('#skySpeedo').boundingBox()
  const steering = await p.locator('.sky-steer').boundingBox()
  assert.ok(gauge.x + gauge.width < 160 && gauge.y + gauge.height <= steering.y)
  await snap('06-compact')
  await resize(1280, 720)
  await press('m')
  await tick(750)
  await snap('07-map')
  assert.ok(await p.locator('#skyAtlas').isVisible())
  await press('Escape')
  await press('Escape')
  await tick(20)
  const old = await read('skyTime')
  await tick(1800)
  assert.equal(old, await read('skyTime'))
  await snap('08-paused')
  await p.keyboard.up('w')
  await press('Escape')
  await p.keyboard.down('w')
  await tick(4200)
  await snap('09-curve')
  await press('r')
  await tick(40)
  assert.match(await read('skyGuide'), /复位/)
  for (let i = 0; i < 32; i++) {
    await tick(10000)
    if (await p.locator('#skyResults').isVisible()) break
  }
  await p.keyboard.up('w')
  await tick(48)
  assert.ok(await p.locator('#skyResults').isVisible())
  const summary = await read('skySummary')
  console.log('完赛', await read('skyTable'), summary)
  assert.match(await read('skyTable'), /X1/)
  assert.match(summary, /复位 [1-9]\d* 次/)
  assert.equal(await p.locator('#skyTable>div').count(), 5)
  await snap('10-results')
  await resize(390, 744)
  await snap('10-mobile')
  await resize(1280, 720)
  await click('#skyAgain')
  await tick(130)
  assert.equal(await read('skySpeed'), '000')
  await press('Escape')
  await click('#skyRetire')
  await tick(48)
  await click('#skyBack')
  await tick(48)
  assert.ok(await p.locator('#gtPanel').isVisible())
  assert.equal(await p.locator('#circuit').isVisible(), false)
  await press('Shift+g')
  await tick(48)
  await press('Shift+u')
  await tick(50)
  await press('3')
  await tick(50)
  const mecha = p.locator('#x1Dock button').nth(2)
  assert.equal(await mecha.getAttribute('aria-pressed'), 'true')
  await press('o')
  await tick(50)
  assert.ok(await p.locator('#skyMenu').isVisible())
  assert.equal(await mecha.isVisible(), false)
  assert.equal(await x1.getAttribute('aria-pressed'), 'true')
  await click('#skyGT')
  assert.equal(await x1.getAttribute('aria-pressed'), 'false')
  await press('u')
  await press('1')
  await tick(50)
  assert.equal(await p.locator('#hangar').isVisible(), false)
  await press('Escape')
  await tick(50)
  assert.ok(await mecha.isVisible())
  assert.equal(await mecha.getAttribute('aria-pressed'), 'true')
  await press('Shift+u')
  await tick(50)
  await press('m')
  await p.locator('#scenery').selectOption({ label: '明德园阳台' })
  await tick(80)
  const room = await read('place')
  assert.match(room, /4F · 阳台/)
  await press('o')
  await tick(80)
  assert.ok(await p.locator('#skyMenu').isVisible())
  await press('Escape')
  await tick(80)
  assert.equal(await read('place'), room)
  assert.equal(await read('mode'), '步行')
  await p.goto(site.origin + '/#view=飞车')
  await tick(80)
  assert.ok(await p.locator('#skyMenu').isVisible())
  for (const [w, h] of [
    [390, 744],
    [844, 390],
    [880, 548],
    [320, 568],
    [640, 360],
    [768, 1024],
  ]) {
    await resize(w, h)
    await click('#skyX1')
    await tick(50)
    assert.equal(await x1.getAttribute('aria-pressed'), 'true')
    await snap('11-small' + w)
    await click('#skyGT')
  }
  assert.deepEqual(errors, [])
  console.log(
    '离线飞车、地图与快捷键入口、空中加速、暂停复位、结算重赛、恢复校园、保留机甲形态、恢复楼层和直达链接通过',
  )
} finally {
  await b.close()
  await site.close()
}
