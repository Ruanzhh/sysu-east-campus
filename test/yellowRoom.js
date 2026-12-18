// Public player actions against the real entry points. No progress injection.
import { strict as assert } from 'node:assert'
import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { launchGameBrowser } from './browser.js'
import { offlineHtml } from '../scripts/bundle.js'
import { preview } from '../online/preview.js'

await mkdir('dist', { recursive: true })
const file = 'dist/yellow-offline.html'
await writeFile(file, await offlineHtml())
const browser = await launchGameBrowser()
const problems = []
const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('east_yellow_v1')))
const oldSave = (p) => p.evaluate(() => localStorage.getItem('east_seventh_v1'))
const button = (p, k) => p.locator('#yellow [data-y="' + k + '"]:visible').last()
async function steps(p, sequence) {
  await p.evaluate((keys) => {
    for (const k of keys.split(' ')) {
      const targets = Array.from(document.querySelectorAll('#yellow [data-y="' + k + '"]'))
      const el = targets.findLast((b) => b.getClientRects().length && !b.disabled)
      if (!el)
        throw Error(
          '不可用的操作 ' + k + ' / ' + document.querySelector('#yellow').innerText.slice(-110),
        )
      el.click()
    }
  }, sequence)
}
async function checkLayout(p, id) {
  const result = await p.locator('#yellow').evaluate((el) => {
    const page = el.querySelector('article,.cover,nav')
    if (!page) return '没有页面'
    const rect = page.getBoundingClientRect()
    if (
      rect.x < -0.5 ||
      rect.right > innerWidth + 1 ||
      rect.y < -0.5 ||
      rect.bottom > innerHeight + 1 ||
      page.scrollWidth > page.clientWidth + 1
    )
      return [rect.toJSON(), page.scrollWidth, page.clientWidth]
    return null
  })
  assert.equal(result, null, id + ' 画面溢出 ' + JSON.stringify(result))
}
async function play(mobile, url) {
  const p = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1160, height: 724 },
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: mobile ? 'reduce' : 'no-preference',
  })
  p.setDefaultTimeout(30000)
  p.on('pageerror', (e) => problems.push(e.stack.slice(0, 360)))
  p.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text().slice(0, 160))
  })
  const click = async (k) => {
    const b = button(p, k)
    if (mobile) await b.tap()
    else await b.click()
  }
  const packet = () => p.locator('#yellow .notice').innerText()
  const step = (seq) => steps(p, seq)
  const check = (id) => checkLayout(p, id)
  const labels = async () =>
    p.locator('#yellow [data-note]:visible').evaluateAll((items) => items.map((el) => el.dataset.note))
  const enter = () => p.locator('#yellow[open]').waitFor()
  const close = () => p.locator('#yellow').waitFor({ state: 'detached' })
  await p.goto(url + '#view=' + encodeURIComponent('黄屋'), {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  })
  await enter()
  const previous = await oldSave(p)
  await check('封面')
  await click('more')
  assert.equal(await p.locator('#yellow a').count(), 6)
  await step('back start')
  await check('环视')
  await click('book')
  assert.deepEqual(await labels(), ['intro', 'memo'])
  await click('back')
  await click('visit-press')
  assert.equal(await button(p, 'print').count(), 0)
  await click('back')
  if (mobile) {
    await click('visit-bed')
    await click('take-bed')
    await click('visit-door')
  } else {
    await p.keyboard.press('1')
  }
  await check('剪报')
  await click('take-door')
  await click('visit-shutter')
  await click('check-shutter')
  assert.match(await packet(), /月牙/)
  await step('hint deeper')
  assert.equal(await p.locator('#yellow .hint').count(), 2)
  await step('deeper')
  assert.match(await p.locator('#yellow article').innerText(), /左轮两次/)
  await step('back flip dial-0')
  const partial = await state(p)
  await p.reload({ waitUntil: 'domcontentloaded' })
  await enter()
  await click('start')
  assert.deepEqual(await state(p), partial)
  await check('重载铜尺')
  await click('dial-0')
  await click('dial-1')
  await click('check-shutter')
  assert.ok((await state(p)).done.includes('shutter'))
  await click('visit-plate')
  await check('原书拼图')
  await step('lock-map')
  assert.match(await packet(), /角花/)
  await step('tile-0 tile-0 tile-0 tile-1 tile-2 tile-2 tile-3 tile-3 tile-3')
  await click('lock-map')
  await check('原书图例')
  await step('window-1')
  assert.match(await packet(), /铁栏/)
  await click('window-3')
  await click('visit-stone')
  if (mobile) {
    for (const n of [0, 4, 2, 5, 1, 3, 7, 6]) await click('wipe-' + n)
  } else {
    const area = await p.locator('#yellow .dust').boundingBox()
    await p.mouse.move(area.x + 15, area.y + 19)
    await p.mouse.down()
    await p.mouse.move(area.x + area.width - 15, area.y + 19, { steps: 12 })
    await p.mouse.up()
    assert.equal((await state(p)).wipe, 15)
    await button(p, 'polish').hover()
    await p.mouse.down()
    await button(p, 'take-stone').waitFor()
    await p.mouse.up()
  }
  assert.equal((await state(p)).wipe, 255)
  await click('take-stone')
  await click('board')
  await check('复原板')
  await step('restore')
  assert.match(await packet(), /凹点/)
  await click('place-3')
  await step('restore')
  assert.match(await packet(), /几角/)
  await step('rotate rotate rotate restore')
  await click('visit-sound')
  await check('双声')
  if (!mobile) await click('mute')
  await step('listen-2 load listen-2 load compare')
  assert.equal((await state(p)).done.includes('sound'), false)
  await step('remove-1 remove-0 listen-1 load listen-2 load')
  await click('compare')
  if (!mobile) {
    assert.equal(await button(p, 'visit-press').count(), 0)
    await step('visit-bed take-bed')
  }
  await click('visit-press')
  await step('book')
  const search = p.getByRole('searchbox', { name: '检索手记' })
  await search.fill('天花板')
  assert.deepEqual(await labels(), ['report'])
  await search.fill('不存在的字词123')
  assert.deepEqual(await labels(), [])
  await search.fill('平面图')
  assert.deepEqual(await labels(), ['plate'])
  await p.locator('[data-note="plate"] summary').click()
  await click('magnify')
  await click('mute')
  assert.equal(await search.inputValue(), '平面图')
  assert.equal(await p.locator('.map-copy.zoom').count(), 1)
  await click('mute')
  await search.fill('nh')
  assert.equal(await p.locator('#yellow input').inputValue(), 'nh')
  await p.keyboard.press('Escape')
  await check('校印台')
  await step('type-window type-trace type-left type-bolt type-fall type-ceiling print')
  assert.match(await packet(), /黄屋的窗/)
  await step('pull-0 clear type-palm type-trace type-left type-bolt type-fall type-window undo')
  await click('type-ceiling')
  await click('print')
  assert.equal((await state(p)).key, false)
  await click('key')
  await click('visit-door')
  await click('unlock')
  assert.equal((await state(p)).unlocked, true)
  await click('push')
  await check('原著结尾')
  assert.equal(await button(p, 'back').count(), 0)
  await p.keyboard.press('h')
  assert.ok(await p.locator('#yellow .fin').isVisible())
  const finished = await state(p)
  assert.equal(finished.done.length, 9)
  assert.equal(finished.done.at(-1), 'exit')
  await step('book')
  assert.equal((await labels()).length, 18)
  await step('back leave')
  await close()
  assert.equal(await oldSave(p), previous)
  assert.equal(await p.locator('main').isVisible(), true)
  // Narrow campus HUDs intentionally hide the place name.
  await p.locator('#nightTicket').waitFor()
  await p.locator('#place').filter({ hasText: /./ }).waitFor({ state: 'attached' })
  const place = await p.locator('#place').textContent()
  await p.keyboard.press('y')
  await enter()
  await step('start')
  assert.ok(await p.locator('#yellow .fin').isVisible())
  await step('reset back')
  assert.equal((await state(p)).done.length, 9)
  await step('reset restart')
  assert.deepEqual((await state(p)).done, [])
  await step('menu leave')
  await close()
  assert.equal(await p.locator('#place').textContent(), place)
  await p.keyboard.press('m')
  await p.locator('#scenery').selectOption('yellow')
  await enter()
  await click('leave')
  await p.locator('#nightTicket').click()
  await p.locator('[data-act="yellow"]').click()
  await enter()
  await click('leave')
  await close()
  assert.equal(await p.locator('#seventh').isVisible(), false)
  assert.equal(await p.locator('#yellowStyle').count(), 1)
  assert.deepEqual(problems, [])
  await p.close()
  console.log(
    (mobile ? '手机触控联机网页' : '桌面离线文件') +
      ' · 四种入口、断点恢复、失败重试、全部证物、通关、重开与校园返回通过',
  )
}
// One invitation, two browsers. The ticket supports co-op, but this
// exhibition must never send one player's discoveries to the other.
async function checkFriends(origin) {
  const a = await browser.newPage()
  const b = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  for (const p of [a, b]) p.on('pageerror', (e) => problems.push(e.message))
  const ready = (p, n) =>
    p
      .locator('#onlineLabel')
      .filter({ hasText: '同游 ' + n + ' 人' })
      .waitFor({ state: 'attached' })
  try {
    await a.goto(origin)
    await a.click('#onlineBtn')
    await a.click('#createRoom')
    await ready(a, 1)
    const invite = await a.inputValue('#invite')
    await a.click('#backToGame')
    await b.goto(invite)
    await Promise.all([ready(a, 2), ready(b, 2)])
    await a.bringToFront()
    if (await a.locator('#unpause').isVisible()) await a.click('#unpause')
    await a.keyboard.press('y')
    await button(a, 'start').click()
    await steps(a, 'visit-door take-door visit-shutter flip dial-0')
    const held = await state(a)
    assert.deepEqual(held.done, ['door'])
    await b.bringToFront()
    if (await b.locator('#unpause').isVisible()) await b.tap('#unpause')
    await b.tap('#nightTicket')
    await b.tap('[data-act=yellow]')
    await button(b, 'start').tap()
    assert.deepEqual((await state(b)).done, [])
    await steps(b, 'visit-bed take-bed menu leave')
    assert.deepEqual((await state(b)).done, ['bed'])
    await a.bringToFront()
    await steps(a, 'menu leave')
    assert.deepEqual(await state(a), held)
    await Promise.all([ready(a, 2), ready(b, 2)])
    assert.deepEqual(problems, [])
    console.log('同一邀请的桌面和手机各自调查、存档独立、回到原房间通过')
  } finally {
    await Promise.all([a.close(), b.close()])
  }
}
let server
try {
  await play(false, pathToFileURL(file).href)
  server = await preview()
  await play(true, server.origin + '/')
  await checkFriends(server.origin)
} finally {
  await browser.close()
  if (server) await server.close()
}
