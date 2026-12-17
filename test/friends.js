// Two normal game clients. Only use player controls and observe room replies.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from '../online/preview.js'

export async function withFriends(startKey, play) {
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
    p.setDefaultTimeout(40000)
    const side = touch ? '手机' : '电脑'
    p.on('pageerror', (e) => errors.push(side + ' ' + e.message))
    p.on('console', (m) => {
      if (/WebGLRenderer: Context/.test(m.text())) console.log(side, m.text().slice(0, 100))
      if (/Context Lost|Shader Error/.test(m.text())) errors.push(side + ' ' + m.text().slice(0, 100))
    })
    if ((process.env.STREET_LATENCY || process.env.RIDE_LATENCY) && server) {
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
  let host, guest
  try {
    host = await user(false)
    await host.goto(origin)
    await host.locator('#game canvas').waitFor()
    await host.keyboard.press(startKey)
    await host.locator('#onlineBtn').click()
    await host.locator('#nickname').fill('阿榕')
    await host.locator('#createRoom').click()
    await host.locator('#roomPlayers').waitFor()
    const invite = await host.locator('#invite').inputValue()
    await host.locator('#backToGame').click()
    guest = await user(true)
    await guest.goto(invite)
    await guest.locator('#onlineLabel').filter({ hasText: '同游 2 人' }).waitFor()
    await play({ host, guest, wait, photo })
    for (const p of [host, guest]) assert.ok(p.url() === invite, '留在同一个邀请房间')
    assert.deepEqual(errors, [])
  } catch (error) {
    if (errors.length) console.error('浏览器异常', errors.slice(0, 3))
    if (host) await photo(host, 'host-error').catch(() => {})
    if (guest) await photo(guest, 'guest-error').catch(() => {})
    throw error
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
}
