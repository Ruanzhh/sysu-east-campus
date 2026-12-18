import { strict as assert } from 'node:assert'
import { withFriends } from './friends.js'
import { supplies, kindAt } from '../src/supplies.js'
import { maxThrow, throwCooldown } from '../src/ordnance.js'

const local = !process.env.CAMPUS_URL
const response = (p, check) =>
  p
    .waitForResponse(async (r) => {
      if (!r.ok() || !r.url().endsWith('/api/room')) return false
      const m = (await r.json().catch(() => null))?.match
      return m?.round && check(m)
    })
    .then(async (r) => (await r.json()).match)

await withFriends('v', async ({ host: a, guest: b, photo }) => {
  for (const p of [b, a]) {
    p.setDefaultTimeout(85000)
    // Only the in-memory fixture places both players at the north gate.
    // They walk apart with the normal controls. A live game keeps random spawns.
    if (local) {
      let placed = false
      await p.route('**/api/room', async (route) => {
        if (placed || route.request().postDataJSON().op !== 'sync') return route.continue()
        const res = await route.fetch()
        const data = await res.json()
        if (data.match?.round) {
          data.match.spawn = 3
          placed = true
        }
        await route.fulfill({ response: res, json: data })
      })
    }
    await p.locator('#onlineBtn').click()
    await p.selectOption('#roomMode', 'battle')
    await p.locator('#joinMatch').click()
    if (p === b) await p.locator('#backToGame').click()
  }
  await a.locator('#startMatch').click()
  for (const p of [a, b]) {
    await p.locator('#matchHud').filter({ hasText: '存活 2' }).waitFor()
    for (const key of ['#throwSmoke', '#throwFrag'])
      assert.equal(await p.locator(key + ' b').innerText(), '×1')
    assert.equal(await p.locator('#weapons button').count(), 2)
  }
  console.log('两端初始装备正确')
  if (local) {
    const { round } = await response(b, (m) => m.frag === 1)
    const item = supplies.find((p) => kindAt(p.id, round) === 'armor')
    // As in the dual-weapon regression, bring one sync to the desired pickup.
    await b.route(
      '**/api/room',
      (route) => {
        const body = route.request().postDataJSON()
        body.match.pick = item.id
        body.pose = [item.x, item.z, 0, 0, 0]
        return route.continue({ postData: JSON.stringify(body) })
      },
      { times: 1 },
    )
    await b.locator('#matchHud').filter({ hasText: '50/50' }).waitFor()
    const moved = b.waitForRequest((r) => {
      if (!r.url().endsWith('/api/room')) return false
      const body = r.postDataJSON()
      return body.op === 'sync' && body.pose[1] > -431 && body.pose[1] < -405
    })
    await b.keyboard.down('w')
    await moved
    await b.keyboard.up('w')
    await a.locator('#names .nametag').waitFor()
    console.log('实际步行至对手前方，名牌可见，手机拾取防弹衣')
  }
  await photo(a, 'ready')
  await photo(b, 'mobile')
  if (local) {
    await b.locator('#mapBtn').tap()
    await b.locator('[data-supply="smoke"]').tap()
    await b.locator('#lootDirection').filter({ hasText: '烟雾弹' }).waitFor()
    await photo(b, 'mobile-map')
    await b.locator('#close').tap()
    await b.setViewportSize({ width: 844, height: 390 })
    await photo(b, 'landscape')
    const [hud, belt] = await Promise.all(
      ['#matchHud', '#battleBelt'].map((id) => b.locator(id).boundingBox()),
    )
    assert.ok(hud.y + hud.height <= belt.y, '横屏装备栏不遮挡血量')
    await b.setViewportSize({ width: 390, height: 744 })
  }
  await a.keyboard.down('4')
  await a
    .locator('#throwHint')
    .filter({ hasText: local ? '24.0 m' : '手雷' })
    .waitFor()
  await photo(a, 'aim')
  await a.keyboard.press('Escape')
  await a.keyboard.up('4')
  await a.locator('#throwHint').waitFor({ state: 'hidden' })
  await a.keyboard.down('3')
  await a.keyboard.press('m')
  await a.keyboard.up('3')
  await a.locator('#shade').waitFor()
  assert.equal(await a.locator('#battleBelt').isVisible(), false)
  await a.locator('[data-supply="armor"]').click()
  await a.locator('#lootDirection').filter({ hasText: '防弹衣' }).waitFor()
  await photo(a, 'equipment-map')
  await a.locator('#allLoot').click()
  await a.locator('#lootDirection').filter({ hasText: '选择一种物资' }).waitFor()
  await a.keyboard.press('m')
  await a.locator('#battleBelt').waitFor()
  await a.keyboard.down('4')
  await a.keyboard.press('p')
  await a.locator('#roomPause').waitFor()
  await a.keyboard.up('4')
  await a.locator('#resumeMatch').click()
  const intact = await response(a, (m) => !m.paused)
  assert.equal(intact.throwSeq, 0)
  console.log('取消、地图和房主暂停没有消耗库存')
  const smokeSeen = [a, b].map((p) => response(p, (m) => m.throws.some((e) => e.kind === 'smoke')))
  await a.keyboard.press('3')
  const [launched, seen] = await Promise.all(smokeSeen)
  assert.deepEqual(launched.throws, seen.throws)
  assert.equal(launched.smoke, 0)
  assert.equal(launched.frag, 1)
  if (local) {
    await a.locator('#smokeVeil').waitFor({ timeout: 12000 })
    await a.locator('#names .nametag').waitFor({ state: 'hidden', timeout: 6500 })
    assert.equal(await a.locator('#smokeVeil').isVisible(), true)
    await photo(a, 'smoke-inside')
    await a.locator('#smokeVeil').waitFor({ state: 'hidden' })
    await a.locator('#names .nametag').waitFor()
    console.log('烟内人物名牌隐藏，烟散后恢复')
  } else await response(a, (m) => m.elapsed - m.throwAt >= throwCooldown)
  const same = [a, b].map((p) => response(p, (m) => m.throws.some((e) => e.kind === 'frag')))
  await a.keyboard.press('4')
  const [frag, observer] = await Promise.all(same)
  const firstFrag = (m) => m.throws.find((e) => e.kind === 'frag')
  assert.deepEqual(firstFrag(frag), firstFrag(observer))
  assert.equal(frag.frag, 0)
  assert.equal(frag.throwSeq, 2)
  if (local) {
    const changed = response(b, (m) => m.health < 100 || m.armor < 50)
    await b.locator('#blastWarning').waitFor({ timeout: 6500 })
    await photo(b, 'warning')
    const { health, armor } = await changed
    assert.equal(armor, 0)
    assert.ok(health >= 70 && health < 100)
    assert.equal((await response(b, () => true)).health, health)
    console.log('手雷两端落点一致，防弹衣吸收 50 后生命剩余', health)
    await photo(b, 'damage')
  } else console.log('公网房间烟雾弹、手雷在两端的落点及时间戳完全一致')
  const next = [b, a].map((p) =>
    response(p, (m) => m.throws.some((e) => e.kind === 'smoke' && e.id !== launched.throws[0].id)),
  )
  const mobile = b.locator('#throwSmoke')
  if (local) {
    const box = await mobile.boundingBox()
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2
    const touch = await b.context().newCDPSession(b)
    const down = () =>
      touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    const up = () => touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await down()
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 100 }] })
    await up()
    assert.equal((await response(b, () => true)).throwSeq, 0)
    await down()
    await b.locator('#throwHint').filter({ hasText: '24.0 m' }).waitFor()
    await photo(b, 'mobile-aim')
    await up()
  } else await mobile.tap()
  const [thrown, remote] = await Promise.all(next)
  const cloud = (m) => m.throws.find((e) => e.kind === 'smoke' && e.id !== launched.throws[0].id)
  assert.deepEqual(cloud(thrown), cloud(remote))
  if (local) assert.equal(cloud(thrown).distance, maxThrow)
  assert.equal(thrown.smoke, 0)
  console.log('触屏投掷已同步', cloud(thrown).distance, '米')
  await b.waitForTimeout(1600)
  await photo(a, 'smoke-outside')
  await photo(b, 'mobile-cloud')
  await a.keyboard.press('j')
  await a.locator('#joinMatch').click()
  await a.locator('#matchHud').waitFor({ state: 'hidden' })
  await a.locator('#backToGame').click()
  for (const p of [a, b]) {
    await p.locator('#battleBelt').waitFor({ state: 'hidden' })
    assert.equal(await p.locator('#smokeVeil').isVisible(), false)
    assert.equal(await p.locator('body.inBattle').count(), 0)
  }
  console.log('回到漫游后双方已清除装备和效果')
})
