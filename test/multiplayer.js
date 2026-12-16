import { strict as assert } from 'node:assert'
import { chromium } from 'playwright-core'
import { preview } from '../online/preview.js'
import { mkdir } from 'node:fs/promises'

// Optional target is the actual deployed game. Use separate storage, session
// secrets and page lifecycles, just like two friends following an invitation.
const prod = process.env.CAMPUS_URL
const server = prod ? null : await preview()
const origin = server?.origin || new URL(prod).origin
const browser = await chromium.launch({
  args: [
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
const errors = []
const frames = new Map()
const log = (...s) => console.log(...s)
const shots = process.env.GAME_SHOTS
async function photo(page, name) {
  if (!shots) return
  await mkdir(shots, { recursive: true })
  await page.screenshot({
    path: shots + '/' + name + '.jpg',
    quality: 91,
    mask: [page.locator('#invite')],
  })
}
async function user(width, height, touch = false) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
  page.setDefaultTimeout(30000)
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 140)))
  const history = []
  frames.set(page, history)
  page.on('response', async (r) => {
    if (!r.url().endsWith('/api/room')) return
    if (!r.ok()) log('room status', r.status())
    const packet = await r.json().catch(() => null)
    if (packet?.players) history.push(packet)
    else if (packet?.error) log('server', packet.error)
  })
  return page
}
const active = (p, n) =>
  p
    .locator('#onlineLabel')
    .filter({ hasText: '同游 ' + n + ' 人' })
    .waitFor()
const play = async (p) => {
  await p.bringToFront()
  if (await p.locator('#pause').isVisible()) await p.locator('#unpause').click()
}
async function waitPose(p, predicate) {
  const start = Date.now()
  while (Date.now() - start < 25000) {
    const packet = frames.get(p).at(-1)
    const other = packet?.players.find((u) => u.id !== packet.self)
    if (other && predicate(other.pose)) return other.pose
    await p.waitForTimeout(120)
  }
  throw Error('未同步同伴状态')
}
let a, b
try {
  a = await user(1080, 720)
  await a.goto(origin + '/', { waitUntil: 'domcontentloaded' })
  await a.locator('#game canvas').waitFor()
  assert.equal(frames.get(a).length, 0)
  await a.locator('#onlineBtn').click()
  await a.locator('#nickname').fill('阿榕')
  await a.locator('#createRoom').click()
  await active(a, 1)
  const invite = await a.locator('#invite').inputValue()
  assert.ok(invite.startsWith(origin + '/#room=') && /^#room=[0-9a-f]{32}$/.test(new URL(invite).hash))
  await photo(a, 'room')
  await a.locator('#backToGame').click()
  log('创建邀请通过，初始单机无联机请求')
  b = await user(390, 844, true)
  await b.goto(invite, { waitUntil: 'domcontentloaded' })
  await active(b, 2)
  await active(a, 2)
  await play(a)
  const pos = await waitPose(a, (p) => Math.hypot(p[0], p[1] + 90) > 1)
  await a.locator('#names .nametag').first().waitFor()
  await photo(a, 'together')
  await play(b)
  await b.locator('#onlineBtn').click()
  assert.equal(await b.locator('#endRoom').isVisible(), false)
  await b.locator('#nickname').fill('小南')
  await b.locator('#saveName').click()
  await b.locator('#memberList').filter({ hasText: '小南' }).waitFor()
  assert.equal(await b.locator('#memberList .member').count(), 2)
  assert.ok(await b.locator('#party').evaluate((e) => e.scrollWidth <= e.clientWidth + 1))
  await photo(b, 'mobile')
  await b.locator('#backToGame').click()
  await b.keyboard.down('w')
  try {
    await waitPose(a, (p) => Math.hypot(p[0] - pos[0], p[1] - pos[1]) > 0.65)
  } finally {
    await b.keyboard.up('w')
  }
  await b.keyboard.press('f')
  await waitPose(a, (p) => p[4] === 0)
  log('两端可见、取名、骑行位移与下车同步通过')
  await play(a)
  await a.keyboard.press('m')
  await a.locator('#scenery').selectOption({ label: '隧道内' })
  await waitPose(b, (p) => p[1] > 400)
  await play(b)
  await b.locator('#onlineBtn').click()
  await b.locator('#memberList button').first().click()
  await b.locator('#party').waitFor({ state: 'hidden' })
  await b.locator('#place').filter({ hasText: '隧道' }).waitFor({ state: 'attached' })
  await waitPose(a, (p) => p[1] > 400)
  await photo(b, 'meet')
  log('跨区域定位与会合通过')
  await b.context().setOffline(true)
  await b.locator('#onlineBtn[data-status=retry]').waitFor()
  await b.context().setOffline(false)
  await active(b, 2)
  await b.locator('#onlineBtn').click()
  await b.locator('#leaveRoom').click()
  await active(a, 1)
  assert.ok(!b.url().includes('#room='))
  await b.goto(invite)
  await active(b, 2)
  await play(a)
  await a.locator('#onlineBtn').click()
  await a.locator('#endRoom').click()
  await a.locator('#endRoom').click()
  await b.locator('#notice').filter({ hasText: '失效' }).waitFor()
  await a.locator('#notice').filter({ hasText: '失效' }).waitFor()
  assert.equal(await a.locator('#names .nametag').count(), 0)
  assert.deepEqual(errors, [])
  log('离线恢复、主动离开、重进、房主解散与失效链接通过')
} catch (e) {
  if (a && !a.isClosed()) await photo(a, 'error-a').catch(() => {})
  if (b && !b.isClosed()) await photo(b, 'error-b').catch(() => {})
  log('前端异常', errors.slice(0, 4))
  for (const p of [a, b].filter(Boolean))
    log(
      '界面',
      await p
        .evaluate(() =>
          ['onlineLabel', 'notice', 'place'].map((id) => document.getElementById(id)?.textContent),
        )
        .catch(() => []),
    )
  throw e
} finally {
  await browser.close()
  if (server) await server.close()
}
