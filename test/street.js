import assert from 'node:assert/strict'
import { withFriends } from './friends.js'
import { waitPacket } from './roomTraffic.js'

const close = (a, b) =>
  a.fight && b.fight && Math.hypot(a.pose[0] - b.pose[0], a.pose[1] - b.pose[1]) < 1.91
await withFriends('v', async ({ host, guest, wait, photo }) => {
  await guest.locator('#onlineBtn').tap()
  await guest.getByRole('button', { name: '去会合' }).tap()
  await Promise.all([wait(host, close), wait(guest, close)])
  for (const p of [host, guest]) {
    assert.equal(await p.locator('#ring').isVisible(), false)
    assert.equal(await p.locator('#pvp').count(), 0)
  }
  console.log('邀请入房后直接在校园会合，无需开关或应战')

  await host.keyboard.down('Space')
  await wait(guest, (_, other) => other.fight?.action === 'block')
  await photo(guest, 'guard')
  const block = wait(
    guest,
    (me, other) =>
      other.fight?.hp === 3 &&
      other.fight.receipt?.to === me.id &&
      other.fight.receipt.result === 'block',
  )
  const direct = waitPacket(host, (e) => !!e.hit, ['combat'])
  const reply = waitPacket(guest, (e) => e.ack?.result === 'block', ['combat'])
  await guest.locator('[data-key="KeyK"]').tap()
  const [hit, ack] = await Promise.all([direct, reply, block])
  assert.equal(hit.hit.at, ack.ack.at)
  assert.equal(hit.from, ack.ack.to)
  console.log('手机旋风腿被正面格挡，双方确认未扣体力')
  await wait(guest, (me) => !me.strike)
  const sweep = wait(
    host,
    (me, other) =>
      me.fight?.hp === 2 && me.fight.receipt?.result === 'hit' && me.fight.receipt.to === other.id,
  )
  await guest.keyboard.down('s')
  await guest.keyboard.press('k')
  await guest.keyboard.up('s')
  await sweep
  await wait(host, (me) => me.fight?.action === 'block')
  await host.keyboard.up('Space')
  console.log('扫堂腿突破格挡并扣一格体力')
  const down = wait(host, (_, other) => other.fight?.action === 'down' && other.fight.hp === 0)
  await host.keyboard.down('f')
  try {
    await down
  } finally {
    await host.keyboard.up('f')
  }
  await photo(host, 'ko')
  await wait(host, (_, other) => other.fight?.hp === 3)
  await photo(guest, 'recovered')
  for (const p of [host, guest]) {
    assert.equal(await p.locator('#ring').isVisible(), false)
    assert.equal(await p.locator('#mode').textContent(), '步行')
  }
  console.log('反打连击、倒地、原地恢复和继续同游通过')
})
