import assert from 'node:assert/strict'
import { withFriends } from './friends.js'

await withFriends('F8', async ({ host, guest, photo }) => {
  const both = async (fn) => Promise.all([host, guest].map(fn))
  const stats = [0, 0],
    snapshots = [0, 0],
    issues = [],
    progress = [0, 0]
  await both(async (p, i) => {
    p.on('response', async (res) => {
      if (!res.url().endsWith('/api/room')) return
      if (!res.ok()) {
        issues.push(res.status())
        return
      }
      const reply = await res.json().catch(() => null)
      const s = reply?.circuit
      if (!s) return
      if (s.error) issues.push(s.error)
      const own = s.drivers?.find((d) => d.car && d.id === reply.self)
      if (own) {
        stats[i] = Math.max(stats[i], own.car.tick)
        snapshots[i]++
        const { distance, speed, times, splits, mask, resets, tick } = own.car
        if (
          ((distance / 650) | 0) > progress[i] ||
          snapshots[i] % 45 === 0 ||
          (s.phase === 'result' && stats[i] === tick && progress[i] < 11)
        ) {
          console.log(
            '车手',
            i + 1,
            '赛时',
            Math.round(s.elapsed / 1000),
            '秒',
            '里程',
            Math.round(distance),
            '米',
            '完赛圈',
            times.length,
            '分段',
            splits.length,
            '速度',
            Math.round(speed * 3.6),
            '按键',
            mask,
            '复位',
            resets,
          )
          progress[i] = s.phase === 'result' ? 11 : (distance / 650) | 0
        }
      }
    })
  })
  await host.keyboard.press('o')
  await host.locator('#skyX1').click()
  await host.locator('#skyFriends').click()
  await host.locator('#skyReady').filter({ hasText: '1 / 6' }).waitFor()
  assert.ok(await host.locator('#skyStart').isDisabled())
  await guest.locator('#onlineBtn').tap()
  await guest.locator('#flightParty').tap()
  await both(async (p) => p.locator('#skyReady').filter({ hasText: '2 / 6' }).waitFor())
  await both(async (p) => {
    assert.deepEqual(await p.locator('#skyRoster small').allTextContents(), ['X1', 'GT'])
  })
  assert.ok(await guest.locator('#skyStart').isDisabled())
  console.log('主机和手机均已报名，准备发车')
  await photo(host, 'friends-lobby')
  await photo(guest, 'friends-phone')
  await host.locator('#skyStart').click()
  await both(async (p) => p.locator('#skyTime').waitFor())
  await host.keyboard.down('w')
  console.log('比赛计时器可见')
  const pedal = await guest.locator('[data-drive=gas]').boundingBox()
  await guest.mouse.move(pedal.x + pedal.width / 2, pedal.y + pedal.height / 2)
  await guest.mouse.down()
  console.log('两端发车，按住电脑和手机的油门')
  await both(async (p) =>
    p.waitForFunction(() => Number(document.querySelector('#skySpeed').textContent) > 55),
  )
  await photo(guest, 'friends-touch')
  await photo(host, 'friends-road')
  assert.ok(await host.locator('#skyLive').filter({ hasText: '榕树' }).isVisible())
  await host.keyboard.press('m')
  await host.locator('#skyAtlas').waitFor()
  await host.keyboard.press('m')
  if (process.env.SKY_FULL) {
    for (let i = 0; i < 6; i++) {
      const done = await Promise.all(
        [host, guest].map(async (p) =>
          p
            .locator('#skyResults')
            .waitFor({ timeout: 62000 })
            .then(
              () => true,
              () => false,
            ),
        ),
      )
      console.log('服务器确认帧', stats, '收到快照', snapshots, '异常', issues.slice(-3))
      if (done.every(Boolean)) break
    }
    await host.keyboard.up('w')
    await guest.mouse.up()
    const tables = await both(async (p) => {
      await p.locator('#skyResults').waitFor()
      return (await p.locator('#skyTable').innerText()).replaceAll(' · 我', '')
    })
    assert.equal(tables[0], tables[1])
    assert.match(tables[0], /X1/)
    assert.doesNotMatch(tables[0], /退赛|超时/)
    console.log('双端两圈用时与排名一致', tables[0].replaceAll('\n', ' '))
    await photo(host, 'friends-ranking')
    await photo(guest, 'friends-ranking-mobile')
    await host.locator('#skyAgain').click()
    await host.locator('#skyReady').filter({ hasText: '1 / 6' }).waitFor()
    await guest.locator('#skyAgain').tap()
    await host.locator('#skyReady').filter({ hasText: '2 / 6' }).waitFor()
    await both(async (p) => p.locator('#skyLeave').click())
  } else {
    await host.keyboard.up('w')
    await guest.mouse.up()
    await host.keyboard.press('Escape')
    await host.locator('#skyRetire').click()
    await guest.locator('#skyLive').filter({ hasText: '退赛' }).waitFor()
    await guest.locator('#skyPause').tap()
    await guest.locator('#skyRetire').tap()
  }
  await both(async (p) => p.locator('#skyBack').click())
  await both(async (p) => p.locator('#mapBtn').waitFor())
  assert.deepEqual(issues, [])
  assert.ok(stats.every((n) => n > 0))
  console.log('两位车手返回同一房间，联机竞速通过')
})
