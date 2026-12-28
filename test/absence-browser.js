import { launchGameBrowser } from './browser.js'
import { preview } from '../online/preview.js'
import assert from 'node:assert/strict'
const server = await preview()
const browser = await launchGameBrowser()
const a = await browser.newPage({ viewport: { width: 1080, height: 720 } })
let errors = []
let snapshot
import { traffic } from './roomTraffic.js'
traffic(a).on('reply', (v) => {
  if (v?.match?.night) snapshot = v
})
function debug() {
  console.log(snapshot?.players[0].pose, snapshot?.match.elapsed, snapshot?.match.night)
}
a.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
try {
  await a.addInitScript(() => {
    const original = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      original.apply(this, args)
      if (this.loop && Math.abs(this.buffer?.duration - 24) < 0.1) window.walkMusic = this
    }
  })
  await a.goto(server.origin)
  await a.keyboard.press('m')
  await a.click('#looksBtn')
  await a.click('#wardrobe [data-key="qian"]')
  assert.equal(await a.locator('#wardrobe .gender button:disabled').count(), 2)
  await a.click('#wardrobe [data-key="default"]')
  await a.click('#wardrobe .gender button:last-child')
  await a.click('#wardrobe .shirts button:nth-child(3)')
  await a.click('#wardrobe .dyes button:nth-child(4)')
  await a.click('#wardrobe .hats button:nth-child(7)')
  await a.click('#wardrobe .wear')
  await a.click('#close')
  await a.click('#onlineBtn')
  await a.fill('#nickname', 'administer')
  await a.click('#createRoom')
  await a.click('#adminOpen')
  for (const [id, t] of [
    [3, 16],
    [2, 21.2],
    [4, 80],
    [5, 17],
    [6, 32],
    [7, 4],
    [4, 20],
  ]) {
    await a.selectOption('[aria-label="剧情"]', String(id))
    await a.selectOption('[aria-label="分镜"]', String(t))
    await a.getByText('试映', { exact: true }).click()
    await a.frameLocator('iframe').locator('canvas').first().waitFor()
    assert.equal(await a.frameLocator('iframe').locator('main button').count(), 0)
    assert.equal(await a.frameLocator('iframe').locator('canvas').count(), 1)
    await a.waitForTimeout(700)
    if (id >= 5) await a.screenshot({ path: '/tmp/online-cut-' + id + '.jpg' })
    console.log(id, await a.frameLocator('iframe').locator('aside').innerText())
    await a.getByText('结束试映', { exact: true }).click()
  }
  await a.click('#adminClose')
  await a.selectOption('#roomMode', 'night')
  await a.click('#joinNight')
  await a.click('#startNight')
  await a.frameLocator('iframe').locator('canvas').first().waitFor()
  assert.equal(await a.frames().at(-1).evaluate(() => window.screening.cast[0].look), 7)
  assert.equal(await a.frames().at(-1).evaluate(() => getComputedStyle(document.querySelector('main')).display), 'none')
  assert.equal(await a.frames().at(-1).evaluate(() => window.screening.cast[0].outfit), await a.evaluate(() => Number(localStorage.getItem('east_accessories_v1'))))
  await a.frameLocator('iframe').locator('#treeHole .feed').filter({hasText:'你们下次去的时候'}).waitFor()
  console.log('开场')
  const skipStyle = await a
    .getByText('跳过开场', { exact: true })
    .evaluate((b) => [getComputedStyle(b).color, parseFloat(getComputedStyle(b).fontSize)])
  assert.equal(skipStyle[0], 'rgb(255, 255, 255)')
  assert.ok(skipStyle[1] >= 18)
  const natural = !!process.env.WATCH_INTRO
  if (!natural) await a.getByText('跳过开场', { exact: true }).click()
  await a.locator('iframe').waitFor({ state: 'detached', timeout: natural ? 88000 : 9000 })
  await a.waitForFunction(() => document.getElementById('matchHud').textContent.includes('02:00'))
  await a.waitForFunction(() => document.getElementById('caseList').textContent.includes('拾取车票'))
  await a.waitForFunction(() => window.walkMusic?.context.state === 'running')
  await a.waitForFunction(() => !document.querySelector('dialog:modal'))
  await a.screenshot({ path: natural ? '/tmp/room-natural.jpg' : '/tmp/room-skip.jpg' })
  const badge = a.locator('#nightHint .pickupLabel')
  await badge.filter({ hasText: 'R 拾取末班校车票 · 1/4' }).waitFor()
  assert.ok(await badge.evaluate((el) => parseFloat(getComputedStyle(el).fontSize) >= 20))
  await a.keyboard.press('r')
  await a.locator('#nightPage').filter({ hasText: '末班校车票 · 1/4' }).waitFor()
  await a.waitForTimeout(7500)
  assert.ok(await a.locator('#nightPage').isVisible())
  await a.keyboard.press('Escape')
  await a.locator('#nightPage').waitFor({ state: 'hidden', timeout: 1500 })
  await a.waitForFunction(
    () => document.getElementById('caseList').textContent.includes('第一阶段'),
    null,
    { timeout: 12000 },
  )
  await badge.filter({ hasText: 'R 拾取手电筒' }).waitFor()
  await a.keyboard.press('r')
  await a.locator('#matchHud').filter({ hasText: '灯亮' }).waitFor()
  await a.keyboard.press('f')
  await a.locator('#matchHud').filter({ hasText: '灯灭' }).waitFor()
  await badge.filter({ hasText: 'R 拾取照相机' }).waitFor()
  await a.keyboard.press('r')
  await a.locator('#matchHud').filter({ hasText: 'C 拍照' }).waitFor()
  await a.keyboard.press('f')
  await a.keyboard.down('q')
  await a.waitForTimeout(900)
  await a.screenshot({path:'/tmp/night-torch.jpg'})
  await a.keyboard.press('c')
  await a.waitForTimeout(325)
  await a.screenshot({path:'/tmp/night-camera.jpg'})
  await a.keyboard.up('q')
  await a.locator('#matchHud').filter({hasText:/C \d+s/}).waitFor()
  await a.locator('#nightWhisper').filter({ hasText: '想回家的话' }).waitFor()
  await a.keyboard.press('Tab')
  await a.locator('#fieldBook[open]').waitFor()
  assert.equal(await a.locator('#fieldBook #nightBag').count(), 0)
  await a.keyboard.press('Tab')
  await a.keyboard.press('b')
  for (const [name, description] of [['手电筒', '微弱的光能穿透迷雾'], ['照相机', '它们似乎很怕那道光']]) {
    await a.locator('#nightBag section button').filter({ hasText: name }).click()
    const card = a.locator('#nightReader .gearCard')
    await card.locator('img').evaluate((image) => image.decode())
    assert.ok((await card.innerText()).includes(description))
    await a.keyboard.press('Escape')
    await a.locator('#nightBag[open]').waitFor()
  }
  await a.locator('#nightBag section button').filter({ hasText: '末班校车票' }).first().click()
  await a.locator('#nightReader canvas').first().waitFor()
  await a.screenshot({ path: '/tmp/nightBag.jpg' })
  await a.keyboard.press('Escape')
  await a.keyboard.press('b')
  await a.locator('#nightBag').waitFor({ state: 'hidden' })
  await a.keyboard.press('j')
  await a.click('#adminOpen')
  const indoors = a.locator('#indoorBrightness')
  const outdoors = a.locator('#outdoorBrightness')
  const filter = () => a.locator('#game canvas').first().evaluate(el=>getComputedStyle(el).filter)
  assert.equal(await filter(), 'brightness(0.92)')
  assert.equal(await outdoors.inputValue(), '50')
  await outdoors.fill('10')
  assert.equal(await filter(), 'brightness(0.92)')
  await indoors.fill('250')
  assert.equal(await filter(), 'brightness(2.5)')
  await indoors.fill('120')
  assert.equal(await filter(), 'brightness(1.2)')
  await a.click('#resetExposure')
  assert.equal(await outdoors.inputValue(), '50')
  assert.equal(await filter(), 'brightness(0.92)')
  const free = a.locator('#adminFree')
  assert.equal(await free.getAttribute('aria-pressed'), 'true')
  await free.click()
  await a.waitForTimeout(650)
  assert.equal(await free.getAttribute('aria-pressed'), 'false')
  await free.click()
  assert.equal(await free.getAttribute('aria-pressed'), 'true')
  await a.selectOption('[aria-label="进度"]', '5')
  await a.getByText('跳转', { exact: true }).click()
  await a.click('#backToGame')
  await a.locator('#caseList').filter({ hasText: '第三阶段' }).waitFor()
  await a.keyboard.press('m')
  await a.locator('#adminDestinations button').filter({ hasText: '718' }).click()
  const hint = a.locator('#nightHint')
  await hint.filter({ hasText: 'R 拾取日记 1' }).waitFor()
  await a.keyboard.press('r')
  const skipMemory = a.getByText('跳过动画', { exact: true })
  await skipMemory.waitFor()
  await a.frameLocator('iframe').locator('canvas').first().waitFor()
  assert.equal(
    await a
      .frames()
      .at(-1)
      .evaluate(() => window.screening.id),
    8,
  )
  await skipMemory.click()
  await a.locator('iframe').waitFor({ state: 'detached' })
  assert.ok(await a.locator('#nightPage').isHidden())
  await a.keyboard.press('b')
  await a.locator('#nightBag button').filter({hasText:'日记 1'}).click()
  await a.locator('#nightReader').waitFor()
  assert.equal(await a.locator('#nightReader button').count(), 1)
  await a.keyboard.press('b')
  await hint.filter({ hasText: 'R 拾取馆藏区域通行证' }).waitFor()
  assert.ok(await a.locator('#nightPage').isHidden())
  await a.keyboard.press('r')
  await a.locator('#nightPage button').click()
  await a.locator('#caseList').filter({ hasText: '秒后继续' }).waitFor()
  await a.locator('#caseList').filter({ hasText: 'R 查看' }).waitFor()
  console.log('718 日记与馆藏区域通行证手动拾取通过')
  await a.keyboard.press('m')
  await a.locator('#adminDestinations button').filter({ hasText: '校园卡' }).click()
  await badge.filter({ hasText: 'R 拾取日记 2' }).waitFor()
  await a.keyboard.press('r')
  await skipMemory.waitFor()
  assert.ok(await a.locator('#nightPage').isHidden())
  await skipMemory.click()
  await a.locator('iframe').waitFor({ state: 'detached' })
  await badge.waitFor()
  console.log('图书馆直接拾取通过')
  await a.keyboard.press('j')
  await a.click('#adminOpen')
  await a.selectOption('[aria-label="进度"]', '11')
  await a.getByText('跳转', { exact: true }).click()
  await a.click('#backToGame')
  await a.evaluate(() => {
    const page = document.getElementById('nightWhisper')
    window.countdown = []
    new MutationObserver(() => {
      const seconds = page.textContent.match(/还有 (\d+) 秒，它们将蜂拥而至/)
      if (!page.hidden && seconds && window.countdown.at(-1) !== seconds[1])
        window.countdown.push(seconds[1])
    }).observe(page, { childList: true, subtree: true, characterData: true })
  })
  await a.getByText('不行，得回去看看。', { exact: true }).click()
  await a.waitForFunction(() => window.countdown.length && document.getElementById('nightWhisper').hidden, null, {timeout: 12000})
  assert.deepEqual(await a.evaluate(() => window.countdown), ['10','9','8','7','6','5','4','3','2','1'])
  await a.locator('#caseList').filter({ hasText: '回到麻将房' }).waitFor()
  await a.keyboard.press('m')
  await a.locator('#adminDestinations button').filter({ hasText: '麻将房门口' }).click()
  await a.frameLocator('iframe').locator('canvas').first().waitFor()
  assert.equal(
    await a
      .frames()
      .at(-1)
      .evaluate(() => window.screening.id),
    4,
  )
  console.log('进入隐藏结局')
  await a.locator('#nightEnding[open]').waitFor({ timeout: 105000 })
  await a.click('#nightEnding [data-place=campus]')
  await a.locator('#fieldGuide').waitFor({ state: 'hidden' })
  assert.deepEqual(errors, [])
  console.log('隐藏结局播放结束，已返回校园')
} catch (e) {
  console.error(e)
  debug()
  throw e
} finally {
  await a.close().catch(() => {})
  await Promise.all([server.close(), browser.close()])
}
