// Local SQLite adapter, two isolated browsers, real invitation and controls.
// Observe room replies only; no test-only game hooks or pose injection.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { preview } from '../online/preview.js'

const server = await preview()
const browser = await chromium.launch({
  args: [
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
const errors = [],
  snapshots = new Map()
const shots = process.env.GAME_SHOTS
async function photo(p, name) {
  if (!shots) return
  await mkdir(shots, { recursive: true })
  await p.screenshot({ path: shots + '/' + name + '.jpg', quality: 93, mask: [p.locator('#invite')] })
}
async function user(touch) {
  const page = await browser.newPage({
    viewport: touch ? { width: 390, height: 844 } : { width: 1080, height: 720 },
    hasTouch: touch,
    isMobile: touch,
    locale: 'zh-CN',
  })
  page.setDefaultTimeout(35000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (/Context Lost|Shader Error/.test(m.text())) errors.push(m.text().slice(0, 100))
  })
  page.on('response', async (res) => {
    if (!res.url().endsWith('/api/room')) return
    const s = await res.json().catch(() => null)
    if (s?.game && s.rev > (snapshots.get(page)?.rev || 0)) snapshots.set(page, s)
  })
  return page
}
const waitFor = async (p, check) => {
  const until = Date.now() + 18000
  while (Date.now() < until) {
    const g = snapshots.get(p)?.game
    if (g && check(g)) return g
    await p.waitForTimeout(60)
  }
  const g = snapshots.get(p)?.game
  throw Error(
    '未收到擂台状态 ' +
      JSON.stringify({
        stage: g?.stage,
        tick: g?.tick,
        players: g?.players.map((p) => [p.x, p.hp, p.move]),
      }),
  )
}
let a, b
try {
  a = await user(false)
  await a.goto(server.origin)
  await a.locator('#onlineBtn').click()
  await a.locator('#nickname').fill('南风')
  await a.locator('#createRoom').click()
  await a.locator('#roomPlayers').waitFor()
  const invite = await a.locator('#invite').inputValue()
  b = await user(true)
  await b.goto(invite)
  await a.locator('.duelChallenge').waitFor()
  await a.locator('.duelChallenge').click()
  await b.locator('#duelNo').tap()
  await a.locator('#duelOffer').waitFor({ state: 'hidden' })
  assert.equal(await a.locator('#ring').isVisible(), false)
  console.log('受邀人可拒绝，双方继续漫游')
  await a.locator('.duelChallenge').click()
  await b.locator('#duelYes').waitFor()
  await photo(b, 'invite')
  await b.locator('#duelYes').tap()
  for (const p of [a, b]) {
    await p.locator('#ringGame').waitFor()
    await waitFor(p, (g) => g.stage === 'fight')
    assert.equal(await p.locator('#corner0 b').textContent(), '南风')
  }
  assert.equal(await b.locator('#corner1 small').textContent(), '我')
  await photo(b, 'mobile')
  await photo(a, 'desktop')
  console.log('两端进入同一场擂台，席位一致')
  const match = snapshots.get(a).id
  await a.context().setOffline(true)
  try {
    await a.locator('#ringBanner b').filter({ hasText: '重连中' }).waitFor({ timeout: 7000 })
  } finally {
    await a.context().setOffline(false)
  }
  await a.locator('#ringBanner').waitFor({ state: 'hidden' })
  assert.equal(snapshots.get(a).id, match)
  assert.equal(snapshots.get(b).id, match)
  console.log('短时断网后自动回到原对局')
  // Exercise both clients with asymmetric real delays on top of loopback.
  if (process.env.DUEL_LATENCY) {
    for (const [page, delay] of [
      [a, 300],
      [b, 130],
    ]) {
      await page.route('**/api/room', async (route) => {
        if (route.request().postDataJSON().cmd !== 'keys') return route.continue()
        try {
          await page.waitForTimeout(delay)
          const response = await route.fetch()
          await page.waitForTimeout(delay)
          await route.fulfill({ response })
        } catch (error) {
          if (!page.isClosed()) errors.push(String(error))
        }
      })
    }
    console.log('为两端分别加入 600 和 260 毫秒往返延迟')
  }
  await a.keyboard.down('d')
  await waitFor(b, (g) => Math.abs(g.players[1].x - g.players[0].x) < 0.91)
  await a.keyboard.up('d')
  await b.locator('[data-action="kick"]').tap()
  const hurt = await waitFor(a, (g) => g.players[0].hp < 100)
  await waitFor(b, (g) => g.players[0].hp === hurt.players[0].hp)
  await a.keyboard.down('d')
  await waitFor(b, (g) => Math.abs(g.players[1].x - g.players[0].x) < 0.95)
  await a.keyboard.down('j')
  await waitFor(a, (g) => g.players[1].hp < 100)
  await waitFor(b, (g) => g.players[1].hp < 100)
  await a.keyboard.up('j')
  await a.keyboard.up('d')
  await photo(a, 'combo')
  console.log('手机踢击、键盘连拳双方血量同步')
  await b.locator('#ringOptions').tap()
  await b.locator('#ringChoices button').filter({ hasText: '认输' }).tap()
  await b.locator('#ring').waitFor({ state: 'hidden' })
  await a.locator('#ringHeadline').filter({ hasText: '胜利' }).waitFor()
  const end = await waitFor(a, (g) => g.stage === 'end')
  assert.deepEqual(end.wins, [2, 0])
  assert.equal(end.reason, '认输')
  await photo(a, 'result')
  await a.locator('#ringChoices button').filter({ hasText: '返回校园' }).click()
  for (const p of [a, b]) {
    await p.locator('#onlineLabel').filter({ hasText: '同游 2 人' }).waitFor()
    assert.equal(await p.locator('#ring').isVisible(), false)
  }
  assert.deepEqual(errors, [])
  console.log('认输、服务端结算、退出恢复校园和原同游房间通过')
  // Start a second match without reloading either browser. A continuously
  // held direction closes the gap. Release the punch when the kick connects.
  snapshots.clear()
  await a.keyboard.press('b')
  await a.locator('#ringFriends').click()
  await a.locator('.duelChallenge').click()
  await b.locator('#duelYes').tap()
  await a.locator('#ringGame').waitFor()
  await a.keyboard.down('d')
  for (let round = 1; round <= 2; round++) {
    await waitFor(a, (g) => g.round === round && g.stage === 'fight')
    const end = Date.now() + 60000
    while (Date.now() < end) {
      const ready = await waitFor(
        a,
        (g) =>
          g.stage !== 'fight' ||
          (Math.abs(g.players[0].x - g.players[1].x) < 1.04 && !g.players[1].stun && !g.players[1].inv),
      )
      if (ready.stage !== 'fight') break
      await a.keyboard.down('j')
      const hit = await waitFor(
        a,
        (g) => g.stage !== 'fight' || g.players[1].reaction === 'fall' || g.tick - ready.tick > 100,
      )
      await a.keyboard.up('j')
      if (hit.stage !== 'fight') break
    }
    for (const p of [a, b]) {
      const s = await waitFor(p, (g) => g.wins[0] === round)
      assert.equal(s.reason, 'KO')
    }
  }
  await a.keyboard.up('d')
  for (const [p, label] of [
    [a, '胜利'],
    [b, '惜败'],
  ]) {
    await p.locator('#ringHeadline').filter({ hasText: label }).waitFor()
    const g = await waitFor(p, (g) => g.stage === 'end')
    assert.deepEqual(g.wins, [2, 0])
    assert.equal(g.winner, 0)
    assert.notEqual(snapshots.get(p).id, match)
  }
  await photo(a, 'ko')
  assert.deepEqual(errors, [])
  console.log('原房间重新约战，仅用键盘两次 KO，双方显示 2∶0 和对应胜负')
} catch (e) {
  console.log(errors.slice(0, 2))
  for (const [i, p] of [a, b].entries())
    if (p) {
      console.log(
        i,
        await p.evaluate(() =>
          ['onlineLabel', 'notice', 'duelOffer', 'ringMode', 'ringTime', 'ringHeadline'].map(
            (k) => document.getElementById(k)?.textContent,
          ),
        ),
      )
      await photo(p, 'failure' + i).catch(() => {})
    }
  throw e
} finally {
  await browser.close()
  await server.close()
}
