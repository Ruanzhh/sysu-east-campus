import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { launchGameBrowser } from './browser.js'
import { withFriends } from './friends.js'
import { waitPacket } from './roomTraffic.js'

const board = (page) => page.locator('#estate')
const act = (page, action) => board(page).locator(`[data-act="${action}"]`)
const visit = async (page, mobile = false) => {
  if (mobile) await page.tap('#mapBtn')
  else await page.keyboard.press('m')
  await page.click('[data-venue="校园大富翁"]')
  await page.locator('#mjDoor').filter({ hasText: '校园大富翁' }).waitFor()
  if (mobile) await page.tap('#mjDoor')
  else await page.keyboard.press('r')
  await board(page).waitFor()
}
const save = (page) => page.evaluate(() => localStorage.getItem('east-tour.single.v1'))

async function single() {
  if (process.env.GAME_SHOTS) await mkdir(process.env.GAME_SHOTS, { recursive: true })
  const browser = await launchGameBrowser()
  const page = await browser.newPage({ viewport: { width: 1240, height: 800 } })
  const errors = []
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err.message)
  })
  try {
    page.setDefaultTimeout(20000)
    await page.goto(pathToFileURL('dist/东校漫游.html').href)
    await page.locator('#game canvas').waitFor()
    await visit(page)
    await act(page, 'new').waitFor()
    assert.equal(
      await board(page)
        .getByText(/独立试玩/)
        .count(),
      0,
    )
    if (process.env.GAME_SHOTS) await page.screenshot({ path: process.env.GAME_SHOTS + '/solo.png' })
    await act(page, 'new').click()
    await act(page, 'count:2').click()
    await act(page, 'days:12').click()
    await act(page, 'launch').click()
    await board(page).locator('#world').waitFor()
    await act(page, 'roll').waitFor()
    assert.equal(JSON.parse(await save(page)).tiles.length, 40)
    assert.equal(JSON.parse(await save(page)).players.length, 2)
    if (process.env.GAME_SHOTS) await page.screenshot({ path: process.env.GAME_SHOTS + '/play.png' })
    await page.keyboard.press('2')
    assert.equal(await act(page, 'n:2').getAttribute('aria-pressed'), 'true')
    await page.keyboard.press('Space')
    await act(page, 'menu').click()
    await board(page).locator('#sheet [data-act="leave"]').click()
    await board(page).waitFor({ state: 'hidden' })
    const saved = JSON.parse(await save(page))
    assert.ok(saved.players[0].stats.steps > 0)
    await page.keyboard.press('r')
    await act(page, 'continue').click()
    assert.equal(JSON.parse(await save(page)).seed, saved.seed)
    await page.keyboard.press('Escape')
    if (!(await board(page).locator('#sheet [data-act="leave"]').isVisible()))
      await act(page, 'menu').click()
    await board(page).locator('#sheet [data-act="leave"]').click()
    await board(page).waitFor({ state: 'hidden' })
    await page.keyboard.press('m')
    await page.locator('#panel').waitFor()
    assert.deepEqual(errors, [])
    console.log('三饭三楼 · 离线地图直达、R 开局、掷骰、离桌续局和校园按键恢复通过')
  } catch (err) {
    await page.screenshot({ path: 'dist/estate-failure.png' }).catch(() => {})
    throw err
  } finally {
    await browser.close()
  }
}

async function friends({ host, guest, photo }) {
  const users = [host, guest]
  for (const p of users) {
    await visit(p, p === guest)
    await act(p, 'sit').waitFor()
    if (p === host) {
      await act(p, 'solo').click()
      await act(p, 'new').click()
      await act(p, 'launch').click()
      await act(p, 'menu').click()
      await board(p).locator('#sheet [data-act="leave"]').click()
      await board(p).waitFor({ state: 'hidden' })
      await p.keyboard.press('r')
    }
    await act(p, 'sit').click()
    await board(p).locator('.chair.mine').waitFor()
    await photo(p, p === host ? 'lobby' : 'mobile-lobby')
  }
  const prior = await save(host)
  await act(host, 'length:30').click()
  await act(host, 'length:12').click()
  const begin = users.map((p) => waitPacket(p, (r) => r?.table?.game?.phase === 'roll'))
  await act(host, 'start').click()
  const [a, b] = (await Promise.all(begin)).map((r) => r.table)
  assert.equal(a.game.days, 12)
  assert.equal(a.game.tiles.length, 40)
  assert.equal(a.turn, b.turn)
  assert.equal(a.me, 0)
  assert.equal(b.me, 1)
  for (const t of [a, b]) {
    assert.ok(t.game.players[t.me].hand.every(Boolean))
    assert.deepEqual(t.game.players[1 - t.me].hand, [null, null, null])
    assert.equal(t.game.rng, undefined)
  }
  for (const p of users) {
    await board(p).locator('#world').waitFor()
    assert.equal(await board(p).locator('.cardbtn').count(), 3)
    await board(p).locator('.cardbtn').first().click()
    await board(p).locator('#sheet [data-act="close"]').click()
    await photo(p, p === host ? 'friends' : 'mobile')
  }
  const full = !!process.env.ESTATE_FULL
  if (full) {
    for (const p of users) for (let i = 0; i < 3; i++) await act(p, 'pace').click()
  }
  let current = a
  const moved = new Set()
  const choices = {
    roll: 'roll',
    buy: 'buy:1',
    quiz: 'quiz:0',
    oracle: 'oracle:1',
    arcade: 'arcade:4',
    jail: 'pair',
  }
  async function next(action, p) {
    const reply = users.map((u) => waitPacket(u, (r) => r?.table?.rev === current.rev + 1))
    await act(p, action).click()
    const [x, y] = (await Promise.all(reply)).map((r) => r.table)
    assert.equal(x.turn, y.turn)
    assert.equal(x.phase, y.phase)
    assert.deepEqual(x.game.tiles, y.game.tiles)
    assert.deepEqual(
      x.game.players.map((p) => [p.pos, p.cash]),
      y.game.players.map((p) => [p.pos, p.cash]),
    )
    current = x
  }
  for (let i = 0; i < 120 && current.phase !== 'end'; i++) {
    const action = choices[current.phase] || 'pass'
    if (action === 'roll') moved.add(current.turn)
    await next(action, users[current.turn])
    if (!full && moved.size === 2) break
  }
  assert.equal(moved.size, 2)
  if (full) {
    assert.equal(current.phase, 'end')
    const standings = []
    for (const p of users) {
      await board(p).locator('#sheet .podium').waitFor()
      standings.push(await board(p).locator('.rankrows').textContent())
    }
    assert.equal(standings[0], standings[1])
    await photo(host, 'result')
    await next('rematch', host)
    assert.equal(current.game.day, 1)
    assert.equal(current.phase, 'roll')
    assert.ok(current.game.players.every((p) => p.cash === 4200))
    console.log('东校环游 · 双端完整 12 天快局、结算排名和再战通过')
  }
  const exiting = guest
  await act(exiting, 'menu').click()
  await board(exiting).locator('#sheet [data-act="leave"]').click()
  await act(exiting, 'leaveNow').click()
  await board(exiting).waitFor({ state: 'hidden' })
  const remaining = host
  await act(remaining, 'start').waitFor()
  await act(remaining, 'leave').click()
  await board(remaining).waitFor({ state: 'hidden' })
  assert.equal(await save(host), prior)
  assert.equal(await save(guest), null)
  console.log('三饭三楼 · 同房双端入座、40 格实局、私有手牌、双方掷骰、离桌重置和单人存档隔离通过')
}
if (!process.env.CAMPUS_URL && !process.argv.includes('--friends')) await single()
if (!process.argv.includes('--single')) await withFriends('Shift', friends)
