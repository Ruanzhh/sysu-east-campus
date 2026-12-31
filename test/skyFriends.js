import assert from 'node:assert/strict'
import { withFriends } from './friends.js'
import { traffic, waitPacket } from './roomTraffic.js'

await withFriends('F8', async ({ host, guest, photo }) => {
  const battle = process.argv.includes('--items')
  const track = process.env.SKY_TRACK || 'river'
  const river = track === 'river'
  const trackName = { campus: '东校街道赛', river: '谷河回旋', sky: '云上东环', wind: '风起谷河' }[track]
  const both = async (fn) => Promise.all([host, guest].map(fn))
  const stats = [0, 0],
    snapshots = [0, 0],
    issues = [],
    progress = [0, 0]
  await both(async (p, i) => {
    traffic(p).on('reply', (reply, status) => {
      if (status !== 200) {
        issues.push(status)
        return
      }
      const s = reply?.circuit
      if (!s) return
      if (s.error) issues.push(s.error)
      if (s.id && s.track !== track) issues.push('赛道不一致')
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
  // Enter with different courses selected. The first registration decides for both.
  if (track !== 'sky') {
    await guest.keyboard.press('o')
    await guest.locator('#skySwitch').tap()
    await guest.locator('#skySwitch').tap()
    assert.equal(await guest.locator('#skyTrackName').textContent(), '云上东环')
    await guest.locator('#skyBack').tap()
  }
  await host.keyboard.press('o')
  for (let i = 0; i < ['campus', 'river', 'sky', 'wind'].indexOf(track); i++)
    await host.locator('#skySwitch').click()
  if (battle) await host.locator('#skyModeItems').click()
  await host.locator('#skyX1').click()
  await host.locator('#skyFriends').click()
  await host.locator('#skyReady').filter({ hasText: '1 / 6' }).waitFor()
  assert.ok(await host.locator('#skyStart').isDisabled())
  await guest.locator('#onlineBtn').tap()
  await guest.locator(battle ? '#itemParty' : '#flightParty').tap()
  await both(async (p) => p.locator('#skyReady').filter({ hasText: '2 / 6' }).waitFor())
  await both(async (p) => {
    assert.deepEqual(await p.locator('#skyRoster small').allTextContents(), ['X1', 'GT'])
    assert.equal(await p.locator('#skyTrackName').textContent(), trackName)
    assert.ok(await p.locator('#skySwitch').isHidden())
    assert.equal(await p.locator('#circuit').getAttribute('data-mode'), battle ? 'items' : 'race')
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
  if (battle) await guest.keyboard.press('n')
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
  if (battle) {
    await host.locator('#skySlot0[data-item=missile]').waitFor({ timeout: 12000 })
    await guest.locator('#skySlot0[data-item=peel]').waitFor({ timeout: 12000 })
    await host.locator('#skyItemNote').filter({ hasText: '瞄准' }).waitFor({ timeout: 6000 })
    await host.keyboard.press('q')
    await guest.locator('#skySlot0').tap()
    await guest.locator('#skyItemNote').filter({ hasText: '导弹' }).waitFor({ timeout: 4500 })
    await photo(guest, 'items-alert')
    await host
      .locator('#skyItemNote')
      .filter({ hasText: track !== 'sky' ? '命中' : '躲过' })
      .waitFor({ timeout: 6500 })
    await photo(host, 'items-friends')
    // HUD prediction can lead the referee. Await both authoritative replies.
    if (track !== 'sky')
      await both((p) =>
        waitPacket(p, (r) => {
          const grid = r?.circuit?.drivers
          return grid?.[0]?.car?.kit?.hits === 1 && grid[1]?.car?.kit?.used === 1
        }),
      )
    console.log('两端统一赛制，导弹锁定、香蕉皮、手机预警与服务端裁定通过')
  }
  if (process.env.SKY_FULL) {
    if (river) {
      const cue = (word) =>
        host.waitForFunction((s) => document.querySelector('#skyGuide').textContent.includes(s), word, {
          timeout: 9500,
        })
      await cue('A + Shift')
      await host.keyboard.down('a')
      await host.keyboard.down('Shift')
      await cue('松 Shift')
      await host.keyboard.up('a')
      await host.keyboard.up('Shift')
      await host.keyboard.press('x')
      await cue('小喷 × 1')
      await host.keyboard.press('x')
      await cue('双喷成功')
      await photo(host, 'friends-spray')
    }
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
    if (river) {
      const score = await host.locator('#skySummary').textContent()
      assert.match(score, /有效漂移 1.*双喷 1/)
      assert.match(await guest.locator('#skySummary').textContent(), /有效漂移 0/)
      console.log('联机首弯', score)
    }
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
    if (battle) {
      await host.locator('#skyFriends').click()
      await host.locator('#skyGuide').filter({ hasText: '观战' }).waitFor()
      assert.ok(await host.locator('#skyItems').isHidden())
      assert.ok(await host.locator('#skyKeys').isHidden())
      await host.keyboard.press('q')
      await photo(host, 'items-spectate')
    }
    await guest.locator('#skyPause').tap()
    await guest.locator('#skyRetire').tap()
    if (battle) {
      await host.locator('#skyTitle').filter({ hasText: '比赛结束' }).waitFor()
      assert.doesNotMatch(await host.locator('#skyTable').innerText(), /· 我/)
      assert.equal(
        await host.evaluate(
          (key) => localStorage.getItem(key),
          {
            campus: 'east_sky_campus_01_items',
            sky: 'east_sky_circuit_02_items',
            river: 'east_sky_river_02_items',
            wind: 'east_sky_wind_01_items',
          }[track],
        ),
        null,
      )
      await host.locator('#skyAgain').click()
      await host.locator('#skyReady').filter({ hasText: '1 / 6' }).waitFor()
      assert.equal(await host.locator('#circuit').getAttribute('data-mode'), 'items')
      await host.locator('#skyLeave').click()
      console.log('退赛后进入观战，结算后以车手身份重赛通过')
    }
  }
  await both(async (p) => p.locator('#skyBack').click())
  await both(async (p) => p.locator('#mapBtn').waitFor())
  assert.deepEqual(issues, [])
  assert.ok(stats.every((n) => n > 0))
  console.log('两位车手返回同一房间，联机竞速通过')
})
