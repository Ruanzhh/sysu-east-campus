import { launchGameBrowser } from './browser.js'
import { preview } from '../online/preview.js'
import { traffic } from './roomTraffic.js'
import assert from 'node:assert/strict'

const server = await preview()
const browser = await launchGameBrowser()
const errors = []
let latest
async function page(name, url) {
  const p = await browser.newPage({ viewport: { width: 820, height: 610 } })
  p.setDefaultTimeout(45000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  await p.addInitScript((n) => localStorage.setItem('east_nickname', n), name)
  traffic(p).on('reply', (r) => {
    if (name === 'administer' && r?.match?.night) latest = r
  })
  await p.goto(url, { timeout: 90000 })
  return p
}
async function wait(p, check) {
  for (let i = 0; i < 160; ++i) {
    if (latest && check(latest)) return
    await p.waitForTimeout(125)
  }
  console.log(
    latest?.players.map((u) => [u.seat, u.pose, u.entities, u.nightGear]),
    latest?.match.night.chasePool,
  )
  assert.fail(String(check))
}
try {
  const a = await page('administer', server.origin)
  await a.click('#onlineBtn')
  await a.click('#createRoom')
  await a.locator('#roomPlayers').waitFor()
  const b = await page('队友', await a.inputValue('#invite'))
  for (const p of [a, b]) {
    if (!(await p.isVisible('#party'))) await p.click('#onlineBtn')
    await p.selectOption('#roomMode', 'night')
    await p.click('#joinNight')
  }
  await a
    .locator('#nightInfo')
    .filter({ hasText: /2\s*\/6/ })
    .waitFor()
  console.log('两人报名完成')
  await a.click('#startNight')
  await Promise.all([a, b].map((p) => p.getByText('跳过开场 · 全员同意后跳过', { exact: true }).click()))
  console.log('跳过开场')
  await a.locator('iframe').waitFor({ state: 'detached' })
  await a.click('#onlineBtn')
  await a.click('#adminOpen')
  await a.click('#skipToExit')
  await wait(a, (r) => Object.keys(r.match.night.chasePool || {}).length === 4)
  console.log('麻将房双人共享四个名额')
  await wait(a, (r) => r.players.every((p) => p.entities?.length))
  const ids = latest.players.flatMap((p) => p.entities.map((row) => row[11]))
  assert.equal(new Set(ids).size, ids.length)
  for (const p of latest.players)
    for (const row of p.entities) assert.equal(latest.match.night.chasePool[row[11]], p.seat)
  console.log('两端追兵名额无重复', ids)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
