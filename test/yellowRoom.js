// Public player actions against the real entry points. No progress injection.
import { strict as assert } from 'node:assert'
import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { launchGameBrowser } from './browser.js'
import { offlineHtml } from '../scripts/bundle.js'
import { preview } from '../online/preview.js'
import { control } from './roomTraffic.js'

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
      // Even rapid scripted steps must hit a real, accessible control.
      // HTMLElement.click alone can bypass a covering modal or a clipped row.
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
      const rect = el.getBoundingClientRect()
      const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
      if (!el.contains(hit)) throw Error('被遮挡的操作 ' + k + ' / ' + hit?.outerHTML.slice(0, 90))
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
  const resume = async () => {
    const partial = await state(p)
    await p.reload({ waitUntil: 'domcontentloaded' })
    await enter()
    await click('start')
    assert.deepEqual(await state(p), partial)
  }
  const garden = async () => {
    await click('visit-trail')
    await check('园径')
    await p.locator('#yellow details summary').first().click()
    await click('path-4')
    assert.equal(await p.locator('#yellow details[open]').count(), 1)
    await p.locator('#yellow details summary').first().click()
    await step('path-0 path-5 path-3 answer-trail')
    assert.match(await packet(), /泥地/)
    await click('path-4')
    await click('path-2')
    await step('path-0 path-1 undo-path')
    if (mobile) await resume()
    assert.deepEqual((await state(p)).route, [2, 0])
    await step('path-5 path-3 answer-trail')
    assert.ok((await state(p)).done.includes('trail'))
  }
  const threshold = async () => {
    await click('visit-dust')
    await check('地上的灰')
    await step('mark-0 mark-1 parcel-2 answer-dust')
    assert.match(await packet(), /煤末/)
    await step('mark-1 mark-3 answer-dust')
    assert.match(await packet(), /细/)
    await click('parcel-1')
    await click('answer-dust')
    assert.ok((await state(p)).done.includes('dust'))
  }
  const margins = async () => {
    await click('visit-proof')
    await check('旁证')
    await step('reply-1 reply-0 reply-2 answer-proof')
    assert.match(await packet(), /额角/)
    await click('reply-0')
    await click('answer-proof')
    assert.ok((await state(p)).done.includes('proof'))
  }
  await p.goto(url + '#view=' + encodeURIComponent('黄屋'), {
    waitUntil: 'domcontentloaded',
    timeout: 90000,
  })
  await enter()
  const previous = await oldSave(p)
  await check('封面')
  await click('more')
  assert.equal(await p.locator('#yellow a').count(), 8)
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
  await check('火柴')
  await click('match-2')
  assert.equal(await button(p, 'see-0').count(), 0)
  await click('match-1')
  await step('see-1 see-0 see-5 answer-lamp')
  assert.match(await packet(), /火/)
  await click('see-1')
  await click('see-2')
  await click('answer-lamp')
  await click('visit-shutter')
  await click('check-shutter')
  assert.match(await packet(), /月牙/)
  await step('hint deeper')
  assert.equal(await p.locator('#yellow .hint').count(), 2)
  await step('deeper')
  assert.match(await p.locator('#yellow article').innerText(), /左轮两次/)
  await step('back flip dial-0')
  await resume()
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
  await click('visit-survey')
  await check('梳妆镜')
  assert.equal((await state(p)).shivers, 1)
  await step('inspect look-2 inspect hole-0 hole-2 answer-survey')
  assert.match(await packet(), /还没/)
  await step('look-3 inspect look-1 inspect answer-survey')
  assert.match(await packet(), /镜/)
  await step('hole-0 hole-2 hole-1 hole-3 answer-survey')
  await click('visit-copy')
  await check('夜讯校样')
  await step('word answer-copy')
  assert.match(await packet(), /笔录/)
  await step('sheet-1 cite-3 sheet-2 answer-copy')
  assert.match(await packet(), /多半/)
  assert.equal((await state(p)).citation, 3)
  await step('sheet-0 cite-0 answer-copy')
  assert.match(await packet(), /教授/)
  await step('cite-1 audition')
  if (mobile) await resume()
  await click('answer-copy')
  await step('book')
  if (mobile) await threshold()
  else await garden()
  await step('back visit-stone')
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
  if (!mobile) await margins()
  await click('visit-sound')
  await check('双声')
  assert.equal((await state(p)).shivers, 3)
  if (!mobile) await click('mute')
  await click('lift-needle')
  await step('replay ear-1 replay')
  assert.equal(await button(p, 'compare').count(), 0)
  await step('ear-2 replay')
  await check('园中听音')
  assert.equal((await state(p)).heard, 7)
  await step('ear-0')
  await step('listen-2 load listen-2 load compare')
  assert.equal((await state(p)).done.includes('sound'), false)
  await step('remove-1 remove-0 listen-1 load listen-2 load')
  await click('compare')
  if (!mobile) {
    assert.equal(await button(p, 'visit-press').count(), 0)
    await step('visit-bed take-bed')
    await threshold()
  } else {
    await step('book')
    await margins()
    await step('back visit-press')
    assert.equal(await button(p, 'print').count(), 0)
    await garden()
  }
  await click('visit-watch')
  await check('两枚书签')
  await p.locator('#yellow details summary').nth(1).click()
  assert.match(await p.locator('#yellow details[open]').innerText(), /抹布/)
  await p.locator('#yellow details summary').nth(1).click()
  await step('time-2 time-3 answer-watch')
  assert.match(await packet(), /煤末/)
  await click('bookmark-0')
  if (!mobile) await resume()
  await click('time-1')
  await click('answer-watch')
  await click('visit-press')
  assert.doesNotMatch(await p.locator('#yellow article').innerText(), /相隔几小时|两幕|傍晚|午夜起/)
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
  assert.match(await packet(), /时辰/)
  await p.locator('[data-time="0"]').selectOption('2')
  await p.locator('[data-time="3"]').selectOption('4')
  await step('clip-0 pull-1 clip-1 pull-5 print')
  assert.match(await packet(), /头发/)
  await step('clip-1 pull-4 move-1 move-1')
  await check('六枚铅字与旁证')
  await resume()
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
  assert.equal(finished.done.length, 16)
  assert.equal(finished.done.at(-1), 'exit')
  await step('book')
  assert.equal((await labels()).length, 35)
  assert.equal(await p.locator('#yellow [data-note] .chapter').count(), 30)
  assert.equal(await p.locator('#yellow [data-note][data-inquiry]').count(), 5)
  await step('back leave')
  await close()
  assert.equal(await oldSave(p), previous)
  assert.equal(await p.locator('main').isVisible(), true)
  // Narrow campus HUDs intentionally hide the place name.
  await p.locator('#introBtn').waitFor()
  await p.locator('#place').filter({ hasText: /./ }).waitFor({ state: 'attached' })
  const place = await p.locator('#place').textContent()
  await p.keyboard.press('y')
  await enter()
  await step('start')
  assert.ok(await p.locator('#yellow .fin').isVisible())
  await step('reset back')
  assert.equal((await state(p)).done.length, 16)
  await step('reset restart')
  assert.deepEqual((await state(p)).done, [])
  await step('menu leave')
  await close()
  assert.equal(await p.locator('#place').textContent(), place)
  await p.keyboard.press('m')
  await p.locator('#scenery').selectOption('yellow')
  await enter()
  await click('leave')
  await p.click('#mapBtn')
  await p.click('[data-venue="三楼礼堂"]')
  await p.click('#nightTicket')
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
// Both devices use the visible invitation and in-game controls. Wait for the
// other reader's evidence to actually appear, even on the background tab.
async function checkPartners(a, b) {
  const both = (fn) => Promise.all([a, b].map(fn))
  const saved = await both(state)
  const page = (p, id) => p.locator('#yellow [data-note="' + id + '"]').waitFor()
  const roster = (p) => p.locator('#yellow .case-members span').nth(1).waitFor()
  const review = (p, pattern) =>
    p.locator('#yellow .review-draft').filter({ hasText: pattern }).waitFor()
  const join = async (p) => {
    await p.bringToFront()
    if (await p.locator('#unpause').isVisible()) await p.click('#unpause')
    await p.keyboard.press('y')
    await button(p, 'join').click()
    await p.locator('#yellow .case-members').waitFor()
  }
  await join(a)
  await join(b)
  await both(roster)
  await both((p) => checkLayout(p, '合查簿'))
  await Promise.all([
    steps(a, 'back visit-door take-door casebook'),
    steps(b, 'back visit-bed take-bed casebook'),
  ])
  // Drop one acknowledgement, after the write landed. The client must
  // resend the same action id once, rather than post the note twice.
  const deliveries = []
  const wire = await control(b)
  const record = (body) => {
    const action = body.yellow?.action
    if (action?.op === 'note') deliveries.push(action.key)
  }
  const http = (r) => {
    if (r.url().endsWith('/api/room')) record(r.postDataJSON())
  }
  b.on('request', http)
  wire.send = record
  wire.receive = (_, request) => {
    if (request.yellow?.action?.op !== 'note') return
    delete wire.receive
    wire.disconnect()
    return false
  }
  await b.locator('[data-leaf]').selectOption('stub')
  await b.locator('#yellow input[type=text]').fill('门闩是谁上的？' + '试'.repeat(49))
  await button(b, 'pin-note').tap()
  await a.locator('#yellow .case-note').filter({ hasText: '门闩是谁上的？' }).waitFor()
  await b.locator('#yellow .case-editor .annotation').waitFor()
  await b.locator('#yellow .case-editor input:placeholder-shown').waitFor()
  b.off('request', http)
  delete wire.send
  assert.deepEqual(deliveries, [deliveries[0], deliveries[0]])
  assert.equal(await b.locator('#yellow .case-note').count(), 1)
  await steps(b, 'menu leave')
  await a.locator('.team-badge').filter({ hasText: '合查 1' }).waitFor()
  await join(b)
  await roster(b)
  await b.locator('#yellow .case-note').filter({ hasText: '门闩是谁上的？' }).waitFor()
  await steps(a, 'read-stub')
  await a.locator('[data-note="stub"][open] .case-note').filter({ hasText: '门闩是谁上的？' }).waitFor()
  await steps(a, 'discuss-stub')
  assert.equal(await a.locator('[data-leaf]').inputValue(), 'stub')
  await steps(a, 'book')
  await page(a, 'cloth')
  await steps(b, 'book')
  console.log('同游合查 · 分头取证、手机夹批、回执丢失后重试与重入通过')
  await steps(
    a,
    'back visit-shutter match-1 see-0 see-2 see-5 answer-lamp visit-shutter flip dial-0 dial-0 dial-1 check-shutter visit-plate tile-0 tile-0 tile-0 tile-1 tile-2 tile-2 tile-3 tile-3 tile-3 lock-map window-3',
  )
  await page(b, 'plate')
  await Promise.all([
    steps(
      a,
      'visit-trail path-2 path-0 path-5 path-3 answer-trail visit-dust mark-0 mark-3 parcel-1 answer-dust back visit-stone wipe-0 wipe-1 wipe-2 wipe-3 wipe-4 wipe-5 wipe-6 wipe-7 take-stone board place-3 rotate rotate rotate restore visit-proof reply-1 reply-2 reply-0 answer-proof book',
    ),
    steps(
      b,
      'visit-survey inspect look-1 inspect look-2 inspect look-3 inspect hole-1 hole-3 answer-survey visit-copy word cite-1 answer-copy book',
    ),
  ])
  await Promise.all([page(a, 'corrected'), page(b, 'corner')])
  await both(async (p) => {
    await steps(p, 'back')
    await p.keyboard.press('6')
    await steps(p, 'lift-needle')
  })
  await steps(b, 'ear-1')
  await steps(a, 'casebook')
  await a.locator('.case-members').filter({ hasText: '门外听音' }).waitFor()
  await steps(a, 'back chorus')
  await both((p) => p.locator('#yellow .sound-log').filter({ hasText: '闷 · 脆' }).waitFor())
  await steps(b, 'ear-2 replay')
  await both((p) => button(p, 'compare').waitFor())
  await steps(b, 'book')
  await steps(
    a,
    'listen-1 load listen-2 load compare visit-watch time-1 time-3 answer-watch visit-press',
  )
  await page(b, 'absence')
  console.log('同游合查 · 镜前与园径并查、三处合听、交叉核证通过')
  await steps(b, 'casebook')
  await steps(a, 'type-palm type-trace type-left type-bolt type-fall type-ceiling')
  await a.locator('[data-time="0"]').selectOption('2')
  await a.locator('[data-time="3"]').selectOption('3')
  await steps(a, 'clip-0 pull-1 clip-1 pull-4 print')
  await button(b, 'sign').waitFor()
  await both((p) => checkLayout(p, '合查审稿'))
  await steps(b, 'sign')
  await both((p) => review(p, /退稿/))
  await steps(b, 'adopt')
  await b.locator('[data-time="3"]').selectOption('4')
  await steps(b, 'print')
  await button(a, 'sign').waitFor()
  await steps(b, 'withdraw')
  await both((p) => review(p, /尚无人署名/))
  await steps(a, 'sign')
  await button(a, 'withdraw').waitFor()
  await steps(b, 'sign')
  await both((p) => review(p, /准印/))
  const finish = async (p) => {
    for (const key of ['key', 'visit-door', 'unlock', 'push']) {
      if (p === b) await button(p, key).tap()
      else await button(p, key).click()
    }
    await p.locator('#yellow .fin').waitFor()
    await steps(p, 'leave')
    await p.locator('#yellow').waitFor({ state: 'detached' })
  }
  await steps(a, 'visit-press')
  await finish(a)
  await a.bringToFront()
  if (await a.locator('#unpause').isVisible()) await a.click('#unpause')
  await a.click('#onlineBtn')
  await a.click('#endRoom')
  await a.click('#endRoom')
  await b.locator('.team-badge').filter({ hasText: '离线续查' }).waitFor()
  await b.bringToFront()
  assert.deepEqual(await b.locator('dialog[open]').evaluateAll((dialogs) => dialogs.map((d) => d.id)), [
    'yellow',
  ])
  await button(b, 'back').tap()
  await finish(b)
  assert.deepEqual(await both(state), saved)
  assert.deepEqual(problems, [])
  console.log('同游合查 · 退稿、改排、撤签、联署、房间关闭后离线通关与单人存档隔离通过')
}
// Joining a campus room never shares a solo investigation.
async function checkFriends(origin) {
  const a = await browser.newPage()
  const b = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  for (const p of [a, b]) p.on('pageerror', (e) => problems.push(e.message))
  await control(b)
  const ready = (p, n) =>
    p
      .locator('#onlineLabel')
      .filter({ hasText: '同游 ' + n + ' 人' })
      .waitFor({ state: 'attached' })
  try {
    await a.goto(origin)
    await a.keyboard.press('y')
    await button(a, 'invite').click()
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
    await steps(
      a,
      'visit-door take-door visit-shutter match-1 see-0 see-2 see-5 answer-lamp visit-shutter flip dial-0',
    )
    const held = await state(a)
    assert.deepEqual(held.done, ['door', 'lamp'])
    await b.bringToFront()
    if (await b.locator('#unpause').isVisible()) await b.tap('#unpause')
    await b.click('#mapBtn')
    await b.click('[data-venue="三楼礼堂"]')
    await b.click('#nightTicket')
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
    await checkPartners(a, b)
  } finally {
    await Promise.all([a.close(), b.close()])
  }
}
let server
try {
  if (!process.argv.includes('--partners')) await play(false, pathToFileURL(file).href)
  server = await preview()
  if (!process.argv.includes('--partners')) await play(true, server.origin + '/')
  await checkFriends(server.origin)
} finally {
  await browser.close()
  if (server) await server.close()
}
