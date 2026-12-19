import assert from 'node:assert/strict'
import { withFriends } from './friends.js'

// Only use production player actions. The network assertions come from the
// server response, not the client's optimistic dashboard.
await withFriends('Shift+u', async ({ host, guest, wait, photo }) => {
  const paired = (r, d) => r.driver === d.id && d.passenger === r.id && r.pose[4] === 3
  const form = (n) => (r, d) => paired(r, d) && r.pose[11] === n && d.pose[11] === n
  const dock = host.locator('#x1Dock')
  await dock.waitFor()
  const controls = dock.getByRole('button')
  assert.equal(await controls.count(), 4)
  await guest.locator('#boardCar').tap()
  const players = await wait(guest, form(2))
  const trip = players.find((p) => p.passenger).trip
  await guest.locator('#rideCamera').tap()
  await guest.locator('#rideView').filter({ hasText: '车外视角' }).waitFor()
  await guest.keyboard.press('Shift+u')
  await guest.keyboard.press('1')
  await guest.keyboard.press('u')
  assert.equal(await guest.locator('#hangar').isVisible(), false)
  assert.equal(await guest.locator('#x1Dock').isVisible(), false)
  await photo(guest, 'mecha-cabin')
  for (const n of [3, 1, 4]) {
    await host.keyboard.press(String(n))
    const roster = await wait(guest, form(n))
    assert.equal(roster.find((p) => p.passenger).trip, trip)
    assert.equal(await controls.nth(n - 1).getAttribute('aria-pressed'), 'true')
  }
  await guest.locator('#rideCamera').tap()
  await wait(guest, form(4))
  await photo(guest, 'mecha-rhythm')
  await host.keyboard.down('a')
  try {
    await wait(guest, (r, d) => form(2)(r, d) && Math.abs(d.pose[2]) > 0.06 && d.pose[3] === 0)
  } finally {
    await host.keyboard.up('a')
  }
  await host.keyboard.press('Shift+g')
  await wait(guest, form(2))
  console.log('机甲原地转向、变形保留同一行程、副驾视角、驾驶打断律动通过')

  await guest.locator('#mobile [data-key="KeyV"]').tap()
  await wait(host, (d) => !d.passenger)
  await host.keyboard.press('v')
  await wait(guest, (r, d) => d.pose[4] === 0)
  await host.keyboard.press('v')
  await host.locator('[data-ride="2"]').click()
  await wait(host, (d) => d.pose[11] === 2 && d.trip && d.trip !== trip)
  await host.keyboard.press('u')
  await host.locator('#bayGT').click()
  await host.locator('#bayDeploy').click()
  await wait(host, (d) => d.pose[4] === 2 && !d.pose[11])
  assert.equal(await dock.isVisible(), false)
  await host.keyboard.press('Shift+g')
  await wait(host, (d) => d.pose[4] === 1)
  console.log('司机停车、重上车、车库更换木棉 GT 和恢复小电驴通过')

  await guest.locator('#mapBtn').tap()
  await guest.locator('#hangarOpen').tap()
  await guest.locator('#bayX1').tap()
  const options = guest.locator('#bayModes button')
  await options.nth(2).tap()
  await photo(guest, 'mecha-bay')
  await guest.locator('#bayDeploy').tap()
  await wait(guest, (d) => d.pose[11] === 3)
  const touch = guest.locator('#x1Dock button')
  for (const size of [
    [390, 744],
    [844, 390],
    [360, 640],
    [640, 360],
  ]) {
    await guest.setViewportSize({ width: size[0], height: size[1] })
    for (const selector of [
      '#x1Dock button',
      '#gtX',
      '#gtN',
      '[data-key="TouchBoost"]',
      '[data-key="KeyW"]',
    ]) {
      const open = await guest.locator(selector).evaluateAll((list) =>
        list.length > 0 && list.every((b) => {
          const a = b.getBoundingClientRect()
          return b.contains(document.elementFromPoint(a.x + a.width / 2, a.y + a.height / 2))
        }),
      )
      assert.ok(open, selector + ' 在 ' + size.join('×') + ' 下被遮挡')
    }
  }
  await touch.nth(0).tap()
  await wait(guest, (d) => d.pose[11] === 1)
  const nitro = wait(host, (h, d) => d.pose[8] === 2 && d.pose[3] > 0)
  await guest.locator('#gtN').tap()
  await nitro
  await photo(guest, 'mecha-driving')
  console.log('手机选择座驾、横竖屏按键可达、氮气推进与联机同步通过')
})
