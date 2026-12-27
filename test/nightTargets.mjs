import { launchGameBrowser } from './browser.js'
import { preview } from '../online/preview.js'
import { traffic, control } from './roomTraffic.js'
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
  await p.addInitScript(() => {
    window.__THREE_DEVTOOLS__ = new EventTarget()
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => {
      if (detail.isScene && !window.campus) window.campus = detail
    })
  })
  await p.addInitScript((n) => localStorage.setItem('east_nickname', n), name)
  if (name !== 'administer') {
    // Simulate a nearby teammate keeping the flashlight on until targeted.
    const hooks = await control(p)
    hooks.send = (data) => {
      if (data.match?.round && !latest?.match.night.handoffs?.[0]) data.entities = [[5, 1, 0]]
    }
  }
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
    latest?.match.night.handoffs,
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
  await a.locator('#nightInfo').filter({hasText: /2\s*\/6/}).waitFor()
  console.log('两人报名完成')
  await a.click('#startNight')
  await Promise.all([a, b].map((p) => p.getByText('跳过开场 · 全员同意后跳过', { exact: true }).click()))
  console.log('跳过开场')
  await a.locator('iframe').waitFor({ state: 'detached' })
  await wait(a, (r) => r.players[1]?.nightGear?.[0])
  await a.waitForFunction(() => window.campus?.getObjectByName('teammateTorch')?.intensity > 0)
  const numbers = await a.evaluate(() => {
    const labels = new Set()
    window.campus.traverse(o => {
      const mat = o.material
      if (mat?.userData.roomLabel && mat.toneMapped === false) labels.add(mat.userData.roomLabel)
    })
    return [...labels]
  })
  assert.ok(numbers.includes('718') && numbers.includes('D301'))
  console.log('队友开灯，夜间门牌生效')
  await a.click('#onlineBtn')
  await a.click('#adminOpen')
  await a.selectOption('#adminMonster', '2')
  await a.click('#spawnMonster')
  await wait(a, (r) => r.players[0]?.entities?.[0]?.[0] === 2)
  await a.waitForFunction(() => window.campus?.children.some(o => o.name === 'inspectionGlow' && o.visible))
  const light = await a.evaluate(() => {
    const canvas = window.campus.children.find(o => o.name === 'inspectionGlow').material.map.image
    const ctx = canvas.getContext('2d')
    return [128, 180, 230, 255].map(x => ctx.getImageData(x, 128, 1, 1).data[3])
  })
  assert.ok(light[0] > light[1] && light[1] > light[2] && light[2] > light[3] && light[3] < 5)
  console.log('查寝人锁定管理员，脚下红光从中心向外渐隐', light)
  await wait(
    a,
    (r) =>
      r.match.night.handoffs?.[0]?.target === 1 &&
      !r.players[0].entities?.length &&
      r.players[1].entities?.[0]?.[0] === 2,
  )
  await b.waitForFunction(() => window.campus?.children.some(o => o.name === 'inspectionGlow' && o.visible))
  await a.waitForFunction(() => window.campus?.children.some(o => o.name === 'inspectionGlow' && !o.visible))
  await a.waitForFunction(() => !window.campus.getObjectByName('teammateTorch'))
  console.log('查寝人和红光转移至开灯的队友，队友关灯后光束消失')
  await wait(
    a,
    (r) => !r.players[1].entities?.length && r.match.night.handoffs?.[0]?.at + 7500 < r.match.elapsed,
  )
  await b.waitForFunction(() => window.campus?.children.some(o => o.name === 'inspectionGlow' && !o.visible))
  assert.deepEqual(errors, [])
  console.log('队友守规后查寝人消失')
} finally {
  await browser.close()
  await server.close()
}
