import assert from 'node:assert/strict'
import { withFriends } from './friends.js'

await withFriends('Shift+g', async ({ host, guest, wait, photo }) => {
  async function onFoot(page) {
    // Standing next to the former driver may activate the combat HUD,
    // which replaces the speedometer and its walking label with vitals.
    await page
      .locator('body.walking:not(.passenger) #mode')
      .filter({ hasText: '步行' })
      .waitFor({ state: 'attached' })
    await page.locator('#gauge:not(.engaged) #mode, #gauge.engaged #vitals').waitFor()
  }
  const onBoard = (p, d) => p.driver === d.id && d.passenger === p.id && p.pose[4] === 3
  const paired = (d, p) => onBoard(p, d)
  const together = async () => {
    await Promise.all([wait(host, paired), wait(guest, onBoard)])
    await guest.locator('#mode').filter({ hasText: '副驾驶' }).waitFor()
    await host.locator('#gtSeat').filter({ hasText: '副驾' }).waitFor()
    assert.match(await guest.locator('#gtSeat').textContent(), /阿榕/)
    assert.equal(await guest.locator('#gtN').isVisible(), false)
    assert.equal(await guest.locator('[data-key="KeyW"]').isVisible(), false)
    assert.equal(await guest.locator('#boardCar').isVisible(), false)
  }
  await guest.locator('#boardCar').waitFor()
  await photo(guest, 'door')
  await guest.locator('#mapBtn').tap()
  await guest.locator('#looksBtn').tap()
  await guest.locator('#wardrobe [data-key="qian"]').tap()
  await guest.locator('#wardrobe .wear').tap()
  await guest.locator('#close').tap()
  await guest.locator('#boardCar').tap()
  await together()
  console.log('手机上车、司机和副驾驶名牌、隐藏驾驶操作通过')
  await guest.keyboard.down('w')
  await guest.keyboard.press('n')
  await guest.keyboard.press('Shift+g')
  await guest.keyboard.press('f')
  await wait(host, (d, p) => paired(d, p) && p.pose[6] === 2 && p.pose[3] === 0 && !p.strike)
  await guest.keyboard.up('w')
  await guest.locator('#mapBtn').tap()
  for (const id of ['race', 'visit', 'reset'])
    assert.equal(await guest.locator('#' + id).isDisabled(), true)
  // A passenger can still choose and dismiss a personal route without moving the car.
  await guest.locator('#list button').filter({ hasText: '公共教学楼' }).tap()
  await guest.locator('#mission').waitFor()
  await guest.locator('#mapBtn').tap()
  assert.equal(await guest.locator('#aside').evaluate((el) => el.scrollTop), 0)
  await guest.locator('#stopRoute').tap()
  assert.equal(await guest.locator('#mission').isVisible(), false)
  await together()
  if (process.env.GAME_SHOTS) {
    await host.keyboard.down('q')
    for (let i = 0; i < 4; i++) await wait(host, paired)
    await photo(host, 'cab')
    await host.keyboard.up('q')
    await photo(guest, 'passenger')
  }
  console.log('换装保留、副驾无法操控车辆、出拳或传送通过')
  await guest.locator('#rideCamera').tap()
  await guest.locator('#rideView').filter({ hasText: '车外视角' }).waitFor()
  if (process.env.GAME_SHOTS) {
    await photo(guest, 'windshield')
    await guest.keyboard.down('q')
    for (let i = 0; i < 3; i++) await wait(guest, onBoard)
    await photo(guest, 'driver')
    await guest.keyboard.up('q')
  }
  await guest.keyboard.press('c')
  await guest.locator('#rideView').filter({ hasText: '车内视角' }).waitFor()
  console.log('触屏切进副驾驶视角、键盘切回车外通过')
  const moving = wait(guest, (p, d) => onBoard(p, d) && d.pose[3] > 0 && d.pose[8] === 2)
  await host.keyboard.press('n')
  const players = await moving
  const [driver, rider] = players
  for (const i of [0, 1, 2, 3, 7, 8, 9]) assert.equal(rider.pose[i], driver.pose[i])
  await host.keyboard.down('Space')
  await wait(guest, (p, d) => onBoard(p, d) && d.pose[3] === 0 && d.pose[8] === -1)
  await host.keyboard.up('Space')
  console.log('氮气加速和制动时两端坐标、速度及特效一致')
  await guest.locator('[data-key="KeyV"]').tap()
  const apart = await wait(
    host,
    (d, p) => d.pose[4] === 2 && !d.passenger && p.pose[4] === 0 && !p.driver,
  )
  const gap = Math.hypot(apart[0].pose[0] - apart[1].pose[0], apart[0].pose[1] - apart[1].pose[1])
  assert.ok(gap > 1.6 && gap < 3.2, '落在车门旁 ' + gap)
  await guest.locator('#boardCar').waitFor()
  await photo(guest, 'exit')
  await guest.keyboard.press('v')
  await together()
  await host.keyboard.press('v')
  await wait(guest, (p, d) => !d.passenger && !p.driver && p.pose[4] === 0 && d.pose[4] === 0)
  await onFoot(guest)
  assert.ok(await guest.locator('[data-key="KeyW"]').isVisible())
  console.log('主动下车、V 再次上车、司机停车后双方恢复步行通过')
  // Reverse roles without recreating the room. Use the actual rendezvous UI
  // to leave the former driver's parked GT and approach the new driver.
  await guest.keyboard.press('Shift+g')
  await wait(host, (p, d) => !!d.trip && !d.passenger && p.pose[4] === 0)
  await host.keyboard.press('j')
  await host.getByRole('button', { name: '去会合' }).click()
  await host.locator('#boardCar').waitFor()
  await host.keyboard.press('v')
  await Promise.all([wait(host, onBoard), wait(guest, paired)])
  await host.locator('#rideCamera').click()
  await host.locator('#rideView').filter({ hasText: '车外视角' }).waitFor()
  await photo(host, 'dashboard')
  await guest.keyboard.press('Shift+g')
  await wait(host, (p, d) => !p.driver && p.pose[4] === 0 && d.pose[4] === 1)
  await onFoot(host)
  assert.equal(await host.locator('#rideCamera').isVisible(), false)
  console.log('交换司机、会合上车、电脑车内视角、司机换车后安全下车通过')
})
