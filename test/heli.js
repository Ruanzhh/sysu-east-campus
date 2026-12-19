import assert from 'node:assert/strict'
import { withFriends } from './friends.js'
import { HELI, airborne } from '../src/flight.js'

// Observe the authoritative room reply from both ends of a real invitation.
await withFriends('Shift+h', async ({ host, guest, wait, photo }) => {
  const together = (p, d) => p.driver === d.id && d.passenger === p.id && d.pose[11] === HELI
  await guest.locator('#boardCar').tap()
  const roster = await wait(guest, together)
  const trip = roster.find((p) => p.passenger).trip
  await host.keyboard.down('Space')
  try {
    await wait(
      guest,
      (p, d) => together(p, d) && airborne(d.pose) && p.pose[12] === d.pose[12] && p.pose[12] > 22,
    )
  } finally {
    await host.keyboard.up('Space')
  }
  await host.locator('#flightStatus').filter({ hasText: '悬停' }).waitFor()
  await guest.locator('#rideCamera').tap()
  await guest.locator('#rideView').filter({ hasText: '机外视角' }).waitFor()
  await host.keyboard.press('Shift+g')
  await host.keyboard.press('o')
  await host.keyboard.press('u')
  await wait(guest, (p, d) => together(p, d) && airborne(d.pose) && d.trip === trip)
  assert.equal(await host.locator('#hangar').isVisible(), false)
  assert.ok(await host.locator('#heliHeight').isVisible())
  await photo(guest, 'h2-passenger')
  await photo(host, 'h2-pilot')
  await host.keyboard.press('c')
  await wait(host, (d, p) => together(p, d) && airborne(d.pose))
  await photo(host, 'h2-cockpit')
  await host.keyboard.press('l')
  await wait(guest, (p, d) => together(p, d) && !airborne(d.pose))
  await guest.locator('#mobile [data-key="KeyV"]').tap()
  await wait(host, (d) => !d.passenger)
  await host.keyboard.press('v')
  await wait(guest, (p, d) => d.pose[4] === 0)
  await host.keyboard.press('v')
  await host.locator('[data-ride="5"]').click()
  await wait(host, (d) => d.pose[11] === HELI && d.trip && d.trip !== trip)
  console.log('双人起降、高度同步、空中防换乘、正常下机及停放后重新登机通过')

  await guest.locator('#mapBtn').tap()
  await guest.locator('#hangarOpen').tap()
  await guest.locator('#bayHeli').tap()
  await photo(guest, 'h2-garage')
  await guest.locator('#bayDeploy').tap()
  const pilots = await wait(guest, (p, d) => p.pose[11] === HELI && d.pose[11] === HELI)
  const [a, b] = pilots.map((p) => p.pose)
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 11, '同时出动的两架直升机必须错开旋翼')
  for (const [width, height] of [
    [390, 744],
    [844, 390],
    [360, 640],
    [640, 360],
    [320, 568],
  ]) {
    await guest.setViewportSize({ width, height })
    const missed = await guest.evaluate(() => {
      const buttons = [
        '#mapBtn',
        '#heliUp',
        '#heliDown',
        '#heliCam',
        ...['KeyV', 'TouchBoost', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].map(
          (k) => '#mobile [data-key="' + k + '"]',
        ),
      ]
      const map = document.querySelector('#mapBtn').getBoundingClientRect()
      const gas = document.querySelector('#mobile [data-key="TouchBoost"]').getBoundingClientRect()
      if (map.bottom > gas.top) return ['地图和加速键重叠']
      return buttons.filter((selector) => {
        const b = document.querySelector(selector)
        if (!b) return true
        const { x, y, width, height } = b.getBoundingClientRect()
        return !b.contains(document.elementFromPoint(x + width / 2, y + height / 2))
      })
    })
    await photo(guest, 'h2-controls-' + width)
    assert.deepEqual(missed, [], width + '×' + height + ' 操作被遮挡 ' + missed)
  }
  await guest.setViewportSize({ width: 390, height: 744 })
  const up = await guest.locator('#heliUp').boundingBox()
  await guest.mouse.move(up.x + up.width / 2, up.y + up.height / 2)
  await guest.mouse.down()
  try {
    await wait(host, (d, p) => airborne(p.pose) && p.pose[12] > 12)
  } finally {
    await guest.mouse.up()
  }
  await guest.locator('#heliCam').tap()
  await photo(guest, 'h2-mobile-cockpit')
  await guest.locator('#flightStatus').tap()
  await wait(host, (d, p) => p.pose[11] === HELI && !airborne(p.pose))
  console.log('手机车库召唤、横竖屏飞行键、视角及自动降落通过')

  await host.keyboard.press('o')
  await host.locator('#skyGT').waitFor()
  assert.equal(await host.locator('#skyGT').getAttribute('aria-pressed'), 'true')
  assert.equal(await host.locator('#flightKeys').isVisible(), false)
  await host.keyboard.press('Escape')
  await host.locator('#flightPanel').waitFor()
  assert.equal(await host.locator('#mode').textContent(), '云雀 H2')
  await host.keyboard.down('Space')
  await wait(guest, (p, d) => airborne(d.pose) && d.pose[12] > 30)
  await host.keyboard.up('Space')
  await host.keyboard.press('v')
  await wait(guest, (p, d) => d.pose[4] === 0 && d.pose[8] > 1)
  await wait(guest, (p, d) => d.pose[4] === 0 && d.pose[8] == null)
  console.log('V 跳机、同步下落和落地通过')
  console.log('降落后可进入飞车大厅，直升机不会被识别为白鹭，退出后恢复座舱')
})

for (const pilot of [false, true]) {
  await withFriends('Shift+h', async ({ host, guest, wait }) => {
    await guest.locator('#boardCar').tap()
    await wait(guest, (p, d) => p.driver === d.id)
    await host.keyboard.down('Space')
    await wait(guest, (p, d) => airborne(d.pose) && d.pose[12] > 55)
    await host.keyboard.up('Space')
    if (pilot) await host.keyboard.press('v')
    else await guest.locator('#mobile [data-key="KeyV"]').tap()
    await wait(
      host,
      (d, p) =>
        !p.driver && p.pose[4] === 0 && p.pose[8] > 1 && (pilot ? d.pose[4] === 0 : airborne(d.pose)),
    )
    await wait(host, (d, p) => p.pose[4] === 0 && p.pose[8] == null)
    console.log(pilot ? '机长跳机时副驾同步跳机通过' : '副驾单独跳机通过')
  })
}
