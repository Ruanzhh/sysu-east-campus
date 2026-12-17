// Two normal game clients. Only use player controls and observe room replies.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from '../online/preview.js'

const server = process.env.CAMPUS_URL ? null : await preview()
const origin = server?.origin ?? new URL(process.env.CAMPUS_URL).origin
const browser = await chromium.launch({
  args: [
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
const errors = []
const shots = process.env.GAME_SHOTS
async function photo(p, name) {
  if (!shots) return
  await mkdir(shots, { recursive: true })
  await p.screenshot({ path: shots + '/' + name + '.jpg', quality: 93, mask: [p.locator('#invite')] })
}
async function user(touch) {
  const p = await browser.newPage({
    viewport: touch ? { width: 390, height: 744 } : { width: 880, height: 548 },
    hasTouch: touch,
    isMobile: touch,
    locale: 'zh-CN',
  })
  p.setDefaultTimeout(30000)
  const side = touch ? '手机' : '电脑'
  p.on('pageerror', (e) => errors.push(side + ' ' + e.message))
  p.on('console', (m) => {
    if (/Context Lost|Shader Error/.test(m.text())) errors.push(side + ' ' + m.text().slice(0, 100))
  })
  if (process.env.STREET_LATENCY && server) {
    const delay = touch ? 300 : 130
    await p.route('**/api/room', async (route) => {
      if (route.request().postDataJSON()?.op !== 'sync') return route.continue()
      try {
        await p.waitForTimeout(delay)
        const response = await route.fetch()
        await p.waitForTimeout(delay)
        await route.fulfill({ response })
      } catch (e) {
        if (!p.isClosed()) throw e
      }
    })
  }
  return p
}
async function wait(p, check) {
  const r = await p.waitForResponse(async (res) => {
    if (!res.url().endsWith('/api/room') || !res.ok()) return false
    const reply = await res.json().catch(() => null)
    if (reply?.players?.length !== 2) return false
    const self = reply.players.find((u) => u.id === reply.self)
    const other = reply.players.find((u) => u.id !== reply.self)
    return check(self, other)
  })
  return (await r.json()).players
}
const close = (a, b) =>
  a.fight && b.fight && Math.hypot(a.pose[0] - b.pose[0], a.pose[1] - b.pose[1]) < 1.91
let host, guest
try {
  host = await user(false)
  await host.goto(origin)
  await host.locator('#game canvas').waitFor()
  await host.keyboard.press('v')
  await host.locator('#onlineBtn').click()
  await host.locator('#nickname').fill('阿榕')
  await host.locator('#createRoom').click()
  await host.locator('#roomPlayers').waitFor()
  const invite = await host.locator('#invite').inputValue()
  await host.locator('#backToGame').click()
  guest = await user(true)
  await guest.goto(invite)
  await guest.locator('#onlineLabel').filter({ hasText: '同游 2 人' }).waitFor()
  await guest.locator('#onlineBtn').tap()
  await guest.getByRole('button', { name: '去会合' }).tap()
  await Promise.all([wait(host, close), wait(guest, close)])
  for (const p of [host, guest]) {
    assert.equal(await p.locator('#ring').isVisible(), false)
    assert.equal(await p.locator('#pvp').count(), 0)
  }
  console.log('邀请入房后直接在校园会合，无需开关或应战')

  await host.keyboard.down('Space')
  await wait(guest, (_, other) => other.fight?.action === 'block')
  await photo(guest, 'guard')
  const block = wait(
    guest,
    (me, other) =>
      other.fight?.hp === 3 &&
      other.fight.receipt?.to === me.id &&
      other.fight.receipt.result === 'block',
  )
  await guest.locator('[data-key="KeyK"]').tap()
  await block
  console.log('手机旋风腿被正面格挡，双方确认未扣体力')
  await wait(guest, (me) => !me.strike)
  const sweep = wait(
    host,
    (me, other) =>
      me.fight?.hp === 2 && me.fight.receipt?.result === 'hit' && me.fight.receipt.to === other.id,
  )
  await guest.keyboard.down('s')
  await guest.keyboard.press('k')
  await guest.keyboard.up('s')
  await sweep
  await wait(host, (me) => me.fight?.action === 'block')
  await host.keyboard.up('Space')
  console.log('扫堂腿突破格挡并扣一格体力')
  const down = wait(host, (_, other) => other.fight?.action === 'down' && other.fight.hp === 0)
  await host.keyboard.down('f')
  try {
    await down
  } finally {
    await host.keyboard.up('f')
  }
  await photo(host, 'ko')
  await wait(host, (_, other) => other.fight?.hp === 3)
  await photo(guest, 'recovered')
  for (const p of [host, guest]) {
    assert.equal(await p.locator('#ring').isVisible(), false)
    assert.equal(await p.locator('#mode').textContent(), '步行')
    assert.ok(p.url() === invite, '恢复后应留在同一个邀请房间')
  }
  assert.deepEqual(errors, [])
  console.log('反打连击、倒地、原地恢复和继续同游通过')
} finally {
  try {
    if (host && !host.isClosed()) {
      if (!(await host.locator('#party').isVisible())) await host.keyboard.press('j')
      if (await host.locator('#endRoom').isVisible()) {
        await host.locator('#endRoom').click()
        await host.locator('#endRoom').click()
        await host.locator('#roomInfo').waitFor({ state: 'hidden' })
      }
    }
  } finally {
    await browser.close()
    await server?.close()
  }
}
