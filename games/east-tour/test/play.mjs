import { chromium } from 'playwright-core'
import { existsSync, mkdirSync, copyFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { fresh, Game, options } from '../src/engine.js'
import { deck } from '../src/catalog.js'
const root = fileURLToPath(new URL('../', import.meta.url))
const htmlPath = resolve(root, '东校环游.html')
const loose = resolve(root, 'checks', '离线验收', '东校环游.html')
const verify = process.argv[2] === 'verify'
if (verify) {
  mkdirSync(resolve(root, 'checks', '离线验收'), { recursive: true })
  copyFileSync(htmlPath, loose)
}
const gameUrl = pathToFileURL(verify ? loose : htmlPath).href
const exe =
  process.env.CHROME_PATH ||
  [
    chromium.executablePath(),
    '/Applications/Google Chrome 2.app/Contents/MacOS/Google Chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find((p) => existsSync(p))
const browser = await chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : {}) })
const folder = resolve(root, 'checks')
mkdirSync(folder, { recursive: true })
const errors = [],
  connections = []
const assertNoErrors = () => {
  assert.deepEqual(errors, [])
  assert.deepEqual(connections, [])
}
async function create(width, height) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    offline: true,
    hasTouch: width <= 896,
  })
  const p = await context.newPage()
  p.setDefaultTimeout(12000)
  p.on('console', (m) => {
    if (m.type() === 'error') {
      const detail = m.text().slice(-240)
      errors.push(detail)
      console.error(detail)
    }
  })
  p.on('pageerror', (e) => {
    errors.push(String(e).slice(-250))
    console.error(String(e).slice(-250))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url()) || (r.url().startsWith('file:') && r.url() !== gameUrl))
      connections.push(r.url().slice(-200))
  })
  await p.goto(gameUrl)
  const click = (action) =>
    p
      .locator('[data-act="' + action + '"]:visible')
      .first()
      .click()
  const shot = async (filename) => {
    await p.waitForTimeout(400)
    await p.screenshot({ path: resolve(folder, filename + '.png') })
  }
  const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('east-tour.single.v1')))
  const load = async (s, speed = 4) => {
    if (await p.locator('#match').isVisible()) await p.reload()
    await p.evaluate(
      ({ s, speed }) => {
        localStorage.setItem('east-tour.single.v1', JSON.stringify(s))
        localStorage.setItem('east-tour.single.v1.prefs', JSON.stringify({ speed, sound: false }))
      },
      { s, speed }
    )
    await p.reload()
    await click('continue')
  }
  const go = () => p.locator('[data-act=roll]').waitFor()
  await p.locator('#home [data-act=new]').waitFor()
  return { context, p, click, shot, read, load, go }
}
async function visual(width, height, name) {
  const { context, p, click, shot, read, load, go } = await create(width, height)
  await shot(name + '-home')
  await click('new')
  await shot(name + '-setup')
  await click('count:8')
  await click('face:2')
  await p.locator('#playerName').fill('东校玩家')
  await click('launch')
  await p.locator('#match').waitFor()
  const saved = await read()
  assert.equal(saved.players.length, 8)
  assert.equal(saved.players[0].name, '东校玩家')
  const s = fresh({ count: 8, days: 30, avatar: 0, seed: 38409 })
  s.order = s.players.map((a) => a.id)
  s.players[0].hand = ['pick', 'cone', 'car', 'star', 'steal', 'rocket']
  s.players.forEach((a, i) => {
    a.pos = (5 * i) % 40
    a.cash = 4200 + i * 136
  })
  for (const i of [1, 2, 5, 7, 8, 11, 12, 13, 15, 17, 19, 21, 23, 25, 26, 27, 31, 33, 35, 36]) {
    s.tiles[i].level = [8, 19, 35].includes(i) ? 1 : (i % 4) + 1
    s.tiles[i].owner = [25, 26, 27].includes(i) ? 1 : i % 8
  }
  s.tiles[6].trap = 'cone'
  await load(s)
  await go()
  await shot(name + '-board')
  await click('n:2')
  await click('card:pick')
  await shot(name + '-card')
  await click('close')
  await click('profile:0')
  await shot(name + '-assets')
  await click('close')
  await click('menu')
  await shot(name + '-menu')
  if (width >= 890 && height >= 565) await click('close')
  await click('rank')
  await shot(name + '-rank')
  await click('close')
  assertNoErrors()
  await context.close()
  console.log('✓', name, width, height)
}
async function fullMatch(automated = false) {
  const prefix = automated ? 'classic' : 'quick'
  const { context, p, click, shot, read } = await create(automated ? 844 : 1440, automated ? 390 : 900)
  const seeEnd = async () => {
    await p.locator('#sheet.result[open]').waitFor({ timeout: 320000 })
    await shot(prefix + '-finish')
    assert.equal(await read(), null)
    assert.equal(await p.locator('.rankrows .person').count(), automated ? 8 : 4)
    console.log(prefix, await p.locator('.podium').innerText())
    await click('home')
    assert.equal(await p.locator('[data-act=continue]').count(), 0)
    assertNoErrors()
    await context.close()
  }
  await click('new')
  await click('count:' + (automated ? 8 : 4))
  await click('days:' + (automated ? 30 : 12))
  await click('level:' + (automated ? 2 : 1))
  await click('launch')
  const start = await read()
  console.log(prefix, '开始', start.seed, '顺序', start.order.join(' '))
  await click('menu')
  await click('speed:8')
  if (automated) {
    await click('auto')
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('east-tour.single.v1'))?.day >= 2,
      {},
      { timeout: 27000 }
    )
    await click('take')
    await p.locator('[data-act="roll"],#sheet[open]').first().waitFor({ timeout: 30000 })
    await shot('classic-take')
    if (await p.locator('#sheet[open]').isVisible()) await click('close')
    await click('menu')
    await click('auto')
    return seeEnd()
  }
  await click('close')
  const seen = new Set()
  let resume = false,
    manual = 0
  for (let k = 0; k < 190; k++) {
    const info = await p.evaluate(() => {
      const sel = document.querySelector('#sheet[open]') || document.getElementById('deck')
      return {
        cmd: [...sel.querySelectorAll('[data-act]:enabled')].map((e) => e.dataset.act),
        result: sel.classList.contains('result'),
        modal: sel.tagName === 'DIALOG',
      }
    })
    if (info.result) break
    const { cmd } = info
    const has = (x) => cmd.includes(x)
    if (has('fastend')) {
      await click('fastend')
      break
    }
    if (has('fast')) {
      await p.evaluate(() => document.querySelector('#deck [data-act=fast]')?.click())
      await p.waitForTimeout(45)
      continue
    }
    const s = await read()
    if (!s) break
    if (!seen.has(s.phase)) {
      seen.add(s.phase)
      await shot(prefix + '-' + s.phase)
    }
    if (has('decide')) {
      await click('decide')
      continue
    }
    if (has('roll')) {
      manual++
      if (s.day === 6 || s.day === 11) await shot('real-day-' + s.day)
      if (!s.used && s.players[0].hand.length) {
        const hot = p.locator('.cardbtn.hot').first()
        if (await hot.count()) {
          await hot.click()
          await p.locator('#sheet [data-act^="use:"]').first().click()
          continue
        }
      }
      if (has('n:2') && s.day % 2 === 1) await click('n:2')
      await click('roll')
      continue
    }
    if (info.modal && !resume) {
      await p.reload()
      await click('continue')
      assert.deepEqual(await read(), s)
      resume = true
    }
    if (has('play')) {
      await playArcade(p, click, s.prompt)
      continue
    }
    const next = ['buy:2', 'buy:1', 'quiz:1', 'fly:1', 'oracle:1', 'bail', 'pair', 'buyStock:1', 'pass'].find(
      has
    )
    if (!next) throw Error('没有可操作的按钮 ' + JSON.stringify(cmd))
    await click(next)
  }
  console.log(prefix, '手动操作', manual, '遇到', ...seen, '暂停恢复', resume)
  assert.ok(manual > 0)
  return seeEnd()
}
async function playArcade(p, click, kind, shot) {
  await click('play')
  await p.waitForTimeout(225)
  if (kind === 'duck') {
    if (shot) await shot('arcade-duck')
    for (let i = 0; i < 12; i++) await p.locator('.hole.lit').click()
  } else {
    await p.keyboard.press('ArrowLeft')
    assert.equal(await p.locator('.lane.lit').textContent(), '1')
    if (shot) await shot('arcade-coin')
    await p.waitForFunction(
      () => {
        if (!document.querySelector('#sheet[open] .lanes')) return true
        const lowest = [...document.querySelectorAll('.drop:not([hidden])')].sort(
          (a, b) => parseFloat(b.style.top) - parseFloat(a.style.top)
        )[0]
        if (lowest && parseFloat(lowest.style.top) > 32 && !lowest.parentElement.classList.contains('lit'))
          lowest.parentElement.click()
        return false
      },
      {},
      { timeout: 13000 }
    )
  }
}
function spot() {
  const s = fresh({ count: 4, seed: 432819 })
  s.tiles.forEach((t) => (t.god = null))
  s.order = [0, 1, 2, 3]
  return s
}
async function interactions(miniOnly = false) {
  const { p, read, context, load, click, shot, go } = await create(390, 844)
  const idle = async () => {
    // The skip command only skips playback. The next human decision always has to be made through the UI.
    await p.evaluate(() => document.querySelector('#deck [data-act=fast]')?.click())
    await p.waitForFunction(() => document.querySelector('#sheet[open],#deck [data-act=roll]'))
  }
  if (!miniOnly) {
    for (const c of deck) {
      const s = spot(),
        key = c.key
      s.players[0].hand = [key]
      s.players[1].pos = 7
      s.players[1].god = 4
      s.players[1].grace = 2
      Object.assign(s.tiles[2], { owner: 1, level: 2 })
      s.tiles[5].trap = 'cone'
      await load(s, 8)
      await go()
      await click('card:' + key)
      const targets = options(s, key)
      assert(targets.length, key + ' 需有可选目标')
      let target = targets[0]
      if (key === 'rocket') target = 7
      if (key === 'pick') target = 3
      if (c.target === 'trap' || c.target === 'group') {
        await click('aim:' + key)
        assert(await p.locator('#target').isVisible())
        if (key === 'cone') {
          await shot('aim-phone')
          await click('all')
          // 手机端切到全图，点第一个格子，在确认页取消后再次点选。
          const pos = { x: 195 + (54 * 390) / 1364, y: 145 + (844 - 145 - 164) / 2 + (243 * 390) / 1364 }
          await p.waitForTimeout(630)
          await p.touchscreen.tap(pos.x, pos.y)
          await p.locator('[data-act="use:cone:1"]').waitFor()
          await click('close')
        }
        await click('listTarget')
      }
      const action = 'use:' + key + (target === null ? '' : ':' + target)
      const wanted = structuredClone(s)
      new Game(wanted).run({ type: 'card', key, target })
      await click(action)
      const actual = await read()
      assert.equal(actual.players[0].stats.cards, 1, key)
      assert.equal(actual.players[0].cash, wanted.players[0].cash, key)
      assert.equal(actual.players[0].pos, wanted.players[0].pos, key)
      if (wanted.order[wanted.cursor] === 0) assert.deepEqual(actual, wanted)
      assertNoErrors()
    }
    console.log('✓ 17 张道具的真实按钮、手机地图点选与列表选择')
    for (const [i, cmd] of [
      [1, 'buy:2'],
      [8, 'buy:1'],
      [14, 'quiz:1'],
      [18, 'tickets'],
      [22, 'shop'],
      [30, 'fly:1'],
      [34, 'oracle:1'],
      [39, 'buyStock:1'],
      [10, 'bail'],
    ]) {
      const s = spot(),
        a = s.players[0]
      a.pos = i
      if (i === 10) {
        a.jail = 2
        s.phase = 'jail'
      } else new Game(s).land(false)
      await load(s, 8)
      await p.locator('#sheet[open]').waitFor()
      if (cmd === 'tickets') {
        await click('number:3')
        await click('number:5')
      }
      await shot('choice-' + s.phase)
      if (i === 1) {
        await click('close')
        await click('decide')
        await click('close')
        await click('menu')
        await click('home')
        await click('continue')
        assert.deepEqual(await read(), s)
      }
      await click(cmd === 'shop' ? 'shop:' + s.prompt[0] : cmd)
      const out = await read()
      if (i === 1 || i === 8) assert.equal(out.tiles[i].owner, 0)
      if (i === 18) assert.equal(out.tickets.length, 2)
      if (i === 30) assert.equal(out.players[0].pos, 1)
      if (i === 39) assert.equal(out.players[0].shares[1], 1)
      if (i === 10) assert.equal(out.players[0].jail, 0)
      if (i === 14) assert.equal(out.players[0].cash, 4560)
      assertNoErrors()
    }
    console.log('✓ 建造、认领岛屿、测验、彩票、道具店、热气球、占卜、交易所、出狱')
  }
  for (const type of ['coin', 'duck']) {
    const s = spot()
    s.players[0].pos = 20
    s.phase = 'arcade'
    s.prompt = type
    await load(s, 8)
    await playArcade(p, click, type, shot)
    assert.equal((await read()).players[0].cash, 4800, '接满 12 个应得 600')
    assertNoErrors()
  }
  console.log('✓ 两种小游戏均完成 12 次操作获得满额奖金')
  const base = spot()
  base.players[0].name = '<b>&"我'
  await load(base, 8)
  await go()
  assert.ok((await p.locator('#scores').textContent()).includes(base.players[0].name))
  await click('menu')
  await click('guide:0')
  for (const k of [1, 2, 3, 0]) {
    await p.locator('#sheet [data-act="guide:' + k + '"]').click()
    assert((await p.locator('#sheet').innerText()).length > 140)
  }
  await click('close')
  await click('menu')
  await click('index')
  assert.equal(await p.locator('[data-act^="inspect:"]').count(), 40)
  await click('inspect:26')
  await click('close')
  await click('close')
  await click('n:2')
  await p.keyboard.press('Space')
  await idle()
  assert((await read()).players[0].stats.steps > 0)
  assertNoErrors()
  await context.close()
  console.log('✓ 玩家称呼转义、四页手册、40 格地图、双骰快捷键')
}
try {
  const arg = verify ? 'all' : process.argv[2] || 'all'
  if (arg === 'film') await (await import('./record.mjs')).record(browser, gameUrl, folder, root)
  if (['interactions', 'mini'].includes(arg)) await interactions(arg === 'mini')
  if (['quick', 'full'].includes(arg)) await fullMatch(false)
  if (['classic', 'full'].includes(arg)) await fullMatch(true)
  if (['all', 'wide'].includes(arg)) await visual(1366, 800, 'wide')
  if (['all', 'phone'].includes(arg)) await visual(390, 844, 'phone')
  if (['all', 'horizontal'].includes(arg)) await visual(844, 390, 'horizontal')
  if (['all', 'small'].includes(arg)) await visual(320, 568, 'small')
  if (verify) {
    await interactions()
    await fullMatch(false)
    await fullMatch(true)
  }
} finally {
  await browser.close()
}
