import { launchGameBrowser } from './browser.js'
import { preview } from '../online/preview.js'
import { traffic, waitPacket } from './roomTraffic.js'
import assert from 'node:assert/strict'
const server = await preview()
const browser = await launchGameBrowser()
let snapshot
const errors = []
async function page(name, url) {
  const p = await browser.newPage({ viewport: { width: 820, height: 610 } })
  p.setDefaultTimeout(40000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  await p.addInitScript((n) => localStorage.setItem('east_nickname', n), name)
  traffic(p).on('reply', (r) => {
    if (r?.match?.night && name !== 'administer') snapshot = r
  })
  await p.goto(url, { timeout: 90000 })
  return p
}
async function open(p) {
  if (!(await p.isVisible('#party'))) await p.click('#onlineBtn')
}
try {
  const a = await page('乘客', server.origin)
  await open(a)
  await a.click('#createRoom')
  await a.locator('#roomPlayers').waitFor()
  const b = await page('administer', await a.inputValue('#invite'))
  await a.selectOption('#roomMode', 'night')
  await a.click('#joinNight')
  await a.click('#startNight')
  await a.getByText('跳过开场', { exact: true }).click()
  await a.locator('iframe').waitFor({ state: 'detached' })
  await open(b)
  await b.selectOption('#roomMode', 'night')
  await b.getByRole('button', { name: '进入观战', exact: true }).click()
  await b.locator('#matchHud').filter({ hasText: '正在观战' }).waitFor()
  await open(b)
  await b.click('#adminOpen')
  await b.locator('#adminSubject').filter({ hasText: '乘客' }).waitFor()
  await b.click('#adminFree')
  await a.waitForSelector('body.nightAdmin', { state: 'attached' })
  await b.waitForSelector('#adminFree:enabled[aria-pressed=true]')
  console.log('观战授权成功')
  await b.selectOption('#adminMonster', '1')
  const appeared = waitPacket(b, (r) => r?.players?.some(p => p.entities?.some(row => row[0] === 1)))
  await b.click('#spawnMonster')
  await appeared
  console.log('观战召唤晚归者并同步实体成功')
  await open(b)
  await b.click('#adminOpen')
  await b.click('#skipFirst')
  await a.waitForFunction(() => document.querySelector('#caseList').textContent.includes('第二阶段'))
  console.log('阶段切换成功')
  await open(b)
  await b.click('#adminOpen')
  await b.click('#adminAnswer summary')
  await b.locator('#adminAnswerText').filter({ hasText: /书架 \d+ · 长桌 \d+ · 盆栽 \d+/ }).waitFor()
  assert.equal(await a.textContent('#adminAnswerText'), '')
  await b.click('#adminClose')
  console.log('仅观战管理员显示当前清点答案')
  if (await b.isVisible('#party')) await b.click('#backToGame')
  await b.keyboard.press('m')
  await b.locator('#adminDestinations button').first().click()
  assert.equal(await a.locator('body.nightDirector').count(), 0)
  for (let i = 0; i < 100; i++) {
    const target = snapshot.match.night.supervision?.[0]?.move?.point
    const pose = snapshot.players[0].pose
    if (target && Math.hypot(target[0] - pose[0], target[1] - pose[1]) < 1) break
    await a.waitForTimeout(150)
  }
  const target = snapshot.match.night.supervision[0].move.point
  const pose = snapshot.players[0].pose
  assert.ok(Math.hypot(target[0] - pose[0], target[1] - pose[1]) < 1)
  console.log('被观战玩家转移成功')
  await open(b)
  await b.click('#adminOpen')
  await b.click('#adminFree')
  await a.waitForSelector('body.nightAdmin', { state: 'detached' })
  assert.deepEqual(errors, [])
  console.log('恢复限制成功')
} finally {
  await browser.close()
  await server.close()
}
