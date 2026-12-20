// Four real clients on an ephemeral loopback server. No admin, injected
// inputs or special game hooks. Keep the same invite across all rounds.
import assert from 'node:assert/strict'
import { preview } from '../online/preview.js'
import { launchGameBrowser } from './browser.js'
import { traffic, waitPacket } from './roomTraffic.js'

const server = await preview()
const browser = await launchGameBrowser()
const errors = []
const pages = []
const ready = (p, text) => p.locator('#skyReady').filter({ hasText: text }).waitFor()
const open = async (p) => {
  if (!(await p.locator('#party').isVisible())) await p.locator('#onlineBtn').click()
}
const click = (page, id) => page.locator('#' + id).click()

async function player(url, phone = false) {
  const p = await browser.newPage({
    viewport: phone ? { width: 390, height: 780 } : { width: 860, height: 560 },
    hasTouch: phone,
    isMobile: phone,
    locale: 'zh-CN',
  })
  pages.push(p)
  p.setDefaultTimeout(40000)
  p.on('pageerror', (e) => errors.push(e.message))
  traffic(p).on('reply', (r, status) => {
    if (status !== 200 || r?.circuit?.error) errors.push([status, r?.circuit?.error])
  })
  await p.goto(url)
  await p.locator('#game canvas').waitFor()
  if (pages.length > 1)
    await p
      .locator('#onlineLabel')
      .filter({ hasText: '同游 ' + pages.length + ' 人' })
      .waitFor()
  return p
}
async function race(a, b, items) {
  await a.keyboard.press('o')
  if (items) {
    await click(a, 'skySwitch')
    await click(a, 'skyModeItems')
  }
  await click(a, 'skyFriends')
  await ready(a, '1 / 6')
  await open(b)
  await click(b, items ? 'itemParty' : 'flightParty')
  await ready(a, '2 / 6')
  await ready(b, '2 / 6')
  assert.ok(await b.locator('#skyStart').isDisabled())
  await click(a, 'skyStart')
  for (const p of [a, b]) {
    await p.locator('#skyTime').waitFor()
    assert.equal(await p.locator('#circuit').getAttribute('data-mode'), items ? 'items' : 'race')
  }
}
async function signup(a, b, night) {
  for (const p of [a, b]) {
    await open(p)
    await p.selectOption('#roomMode', night ? 'night' : 'battle')
    await click(p, night ? 'joinNight' : 'joinMatch')
    if (p === a) await p.locator(night ? '#startNight' : '#startMatch').waitFor()
    else {
      await p
        .locator(night ? '#nightInfo' : '#matchInfo')
        .filter({ hasText: '等待队长' })
        .waitFor()
      await click(p, 'backToGame')
    }
  }
  if (!night) await a.selectOption('#battleMode', 'classic')
  await click(a, night ? 'startNight' : 'startMatch')
  await Promise.all([a, b].map((p) => p.locator(night ? '#caseNote' : '#matchHud').waitFor()))
}
try {
  const a = await player(server.origin)
  await open(a)
  await click(a, 'createRoom')
  await a.locator('#roomPlayers').waitFor()
  const invite = await a.locator('#invite').inputValue()
  await click(a, 'backToGame')
  const b = await player(invite)
  const c = await player(invite)
  const d = await player(invite, true)
  await a.locator('#onlineLabel').filter({ hasText: '同游 4 人' }).waitFor()
  console.log('四端进入同一邀请房')
  await race(a, b, false)
  await race(c, d, true)
  const [one, two] = await Promise.all(
    [a, c].map((p) =>
      waitPacket(p, (r) => r?.circuit?.phase === 'race' && r.otherCircuit?.phase === 'race'),
    ),
  )
  assert.equal(one.circuit.track, 'campus')
  assert.equal(two.circuit.track, 'river')
  assert.equal(one.circuit.id, two.otherCircuit.id)
  assert.equal(two.circuit.id, one.otherCircuit.id)
  for (const state of [one, two]) {
    assert.equal(state.circuit.drivers.length, 2)
    assert.ok(state.circuit.drivers.every((driver) => driver.car))
    assert.ok(state.otherCircuit.drivers.every((driver) => !driver.car))
  }
  console.log('街道竞速和谷河道具战同时发车，各两辆车，赛道和计时独立')
  for (const p of pages) {
    await click(p, 'skyPause')
    await click(p, 'skyRetire')
    await click(p, 'skyBack')
    await p.locator('#mapBtn').waitFor()
  }
  await signup(a, b, true)
  for (const p of [a, b]) {
    await p.keyboard.press('r')
    await p.locator('#caseNote').waitFor({ state: 'hidden' })
  }
  await open(c)
  await c.selectOption('#roomMode', 'night')
  await c.getByRole('button', { name: '进入观战', exact: true }).click()
  await c.locator('#matchHud').filter({ hasText: '正在观战' }).waitFor()
  if (await c.locator('#caseNote').isVisible()) await c.keyboard.press('r')
  await open(c)
  await c.getByRole('button', { name: '退出观战', exact: true }).click()
  await c.locator('#matchHud').waitFor({ state: 'hidden' })
  console.log('未报名玩家观战异闻录后回到房间，不改变原队伍')
  await signup(c, d, false)
  const active = await waitPacket(c, (r) => r?.players?.every((u) => u.playing) && r.match?.round)
  const me = active.players.find((u) => u.id === active.self)
  assert.ok(me.captain && !me.host)
  assert.deepEqual(
    active.players.map((u) => u.game),
    ['night', 'night', 'battle', 'battle'],
  )
  await c.locator('#matchHud').filter({ hasText: '存活 2' }).waitFor()
  await c.keyboard.press('p')
  await d.locator('#roomPause').waitFor()
  assert.ok(await a.locator('#roomPause').isHidden())
  await a.keyboard.press('p')
  await b.locator('#roomPause').waitFor()
  await click(c, 'resumeMatch')
  await d.locator('#roomPause').waitFor({ state: 'hidden' })
  assert.ok(await b.locator('#roomPause').isVisible())
  await click(a, 'resumeMatch')
  await b.locator('#roomPause').waitFor({ state: 'hidden' })
  console.log('房主和队友在校园异闻录，另一名玩家带队开大逃杀，两组可独立暂停、继续')
  for (const p of pages) assert.ok(p.url() === invite)
  assert.deepEqual(errors, [])
} catch (e) {
  if (errors.length) console.error(errors.slice(0, 4))
  throw e
} finally {
  await browser.close()
  await server.close()
}
