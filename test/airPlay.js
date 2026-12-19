// Normal clients only. Both sides sign up and interact through game controls.
import { strict as assert } from 'node:assert'
import { withFriends } from './friends.js'
import { waitPacket } from './roomTraffic.js'
import { gun } from '../src/arsenal.js'
const next = (p, ok) => waitPacket(p, (r) => r.match?.tactical && ok(r.match))
async function signUp(a, b) {
  for (const p of [b, a]) {
    await p.locator('#onlineBtn').click()
    await p.selectOption('#roomMode', 'battle')
    if (p === a) assert.equal(await p.inputValue('#battleMode'), 'air')
    await p.locator('#joinMatch').click()
    if (p === b) await p.locator('#backToGame').click()
  }
  await a.locator('#startMatch').click()
  await Promise.all([a, b].map((p) => p.locator('#flightCard').waitFor()))
  const getAuto = async (p) =>
    p
      .locator('#landingSites button')
      .evaluateAll((nodes) => nodes.findIndex((n) => /冲锋|突击/.test(n.textContent)))
  return getAuto(a)
}
await withFriends('v', async ({ host: a, guest: b, photo }) => {
  const slot = await signUp(a, b)
  assert.ok(slot >= 0)
  const other = (slot + 1) % 3
  await a.keyboard.press(String(slot + 1))
  await b.locator('#landingSites button').nth(other).tap()
  await photo(a, 'flight')
  await photo(b, 'flight-mobile')
  await a.keyboard.press('Space')
  await b.locator('#bail').tap()
  await a.locator('#approach').filter({ hasText: '滑翔' }).waitFor()
  await next(a, (m) => m.elapsed - m.exit > 1900)
  await photo(a, 'glide')
  await Promise.all([a, b].map((p) => p.locator('#pickup').waitFor()))
  await photo(b, 'ground-mobile')
  await a.keyboard.press('r')
  await b.locator('#pickup').tap()
  const { match: first } = await next(a, (m) => !!gun(m.gear))
  const w = gun(first.gear)
  assert.ok(w.auto)
  assert.equal(first.ammo, w.mag)
  await b.locator('#zoom').waitFor()
  await photo(a, 'equipped')
  await photo(b, 'equipped-mobile')
  console.log('跨端选点、跳伞与落地拾枪通过', w.name)
  await a.mouse.move(444, 246)
  await a.mouse.down({ button: 'right' })
  await a.locator('#scope').waitFor()
  await a.mouse.down({ button: 'left' })
  const fired = await next(a, (m) => m.ammo <= first.ammo - 2 && m.gear === first.gear)
  await a.mouse.up({ button: 'left' })
  await a.mouse.up({ button: 'right' })
  await a.locator('#scope').waitFor({ state: 'hidden' })
  await a.keyboard.press('t')
  await next(a, (m) => m.reload > 0)
  await photo(a, 'reload')
  const full = await next(a, (m) => !m.reload && m.ammo === w.mag)
  assert.ok(full.match.reserve <= w.reserve - 2)
  console.log('右键瞄准同时按住左键连射，备弹换入弹匣', fired.match.ammo, full.match.reserve)
  await a.keyboard.press('m')
  await a.locator('#chart').click({ position: { x: 120, y: 150 } })
  await a.locator('#clearPin').waitFor()
  const count = () =>
    a
      .locator('#lootKinds button small')
      .evaluateAll((ns) => ns.reduce((v, n) => v + Number(n.textContent), 0))
  const all = await count()
  await a.locator('#safeLoot').click()
  await a.locator('#lootDirection').filter({ hasText: '仅统计下一圈' }).waitFor()
  const safe = await count()
  assert.ok(safe > 0 && safe < all)
  await photo(a, 'map')
  await a.locator('#allLoot').click()
  assert.equal(await count(), all)
  await a.keyboard.press('m')
  await a.locator('#battleBearing').waitFor()
  await a.bringToFront()
  await a.keyboard.press('x')
  await a.locator('body.centerAim').waitFor({ state: 'attached' })
  const nativeLock = await a.evaluate(() => !!document.pointerLockElement)
  assert.equal(await a.locator('#reticle').evaluate((el) => el.style.left), '50%')
  const { pose: before } = await waitPacket(a, (r) => r.pose, ['command'])
  await a.keyboard.down('a')
  const { pose: side } = await waitPacket(
    a,
    (r) => r.pose && Math.hypot(r.pose[0] - before[0], r.pose[1] - before[1]) > 0.25,
    ['command'],
  )
  await a.keyboard.up('a')
  assert.ok(Math.abs(side[2] - before[2]) < 0.01)
  await a.mouse.move(618, 267, { steps: 6 })
  await waitPacket(a, (r) => r.pose && Math.abs(r.pose[2] - side[2]) > 0.05, ['command'])
  await a.keyboard.press('x')
  await a.waitForFunction(
    () => !document.pointerLockElement && !document.body.classList.contains('centerAim'),
  )
  console.log(nativeLock ? '原生鼠标锁定' : '窗口内鼠标转向', '居中准星、横移、转向和释放通过')
  await a.keyboard.press('p')
  await b.locator('#roomPause').waitFor()
  await a.locator('#resumeMatch').click()
  await b.locator('#roomPause').waitFor({ state: 'hidden' })
  await a.keyboard.press('j')
  await a.locator('#joinMatch').click()
  for (const p of [a, b]) await p.locator('body.inBattle').waitFor({ state: 'detached' })
  console.log('地图标点、双端暂停恢复、退出清理通过')
})

// Race for one weapon without rewriting coordinates or injecting inventory.
await withFriends('v', async ({ host, guest, photo }) => {
  const slot = await signUp(host, guest)
  await Promise.all(
    [host, guest].map(async (p) => {
      await p.locator('#landingSites button').nth(slot).click()
      await p.locator('#bail').click()
      await p.locator('#pickup').waitFor()
    }),
  )
  await host.keyboard.press('r')
  const { match: m } = await next(host, (r) => !!gun(r.gear))
  const w = gun(m.gear)
  assert.ok(w.auto)
  const { players } = await waitPacket(
    host,
    (r) => r.match?.tactical && r.players.every((p) => p.fight && !p.flight),
  )
  const [a, b] = players.map((u) => u.pose)
  assert.ok(Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1]) - 2.08) < 0.01)
  await host.mouse.move(440, 274)
  await host.mouse.down({ button: 'right' })
  await host.locator('#scope').waitFor()
  assert.equal(await host.locator('#names .nametag:visible').count(), 0)
  const impact = next(guest, (r) => r.wounds >= w.damage * 1.5)
  const shots = next(host, (r) => r.ammo <= w.mag - 2)
  await host.mouse.down({ button: 'left' })
  await shots
  await host.mouse.up({ button: 'left' })
  const { match: injured } = await impact
  await host
    .locator('#shotDamage')
    .filter({ hasText: /[0-9]+/ })
    .waitFor({ state: 'attached' })
  assert.equal(injured.health + injured.wounds, 100)
  await host.mouse.up({ button: 'right' })
  await photo(guest, 'injury')
  console.log('同落点站位分离、隐藏浮名、连续中弹与伤害回执通过', w.name, injured.health)
})
