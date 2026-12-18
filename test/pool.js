// Real desktop + touch clients in a private test room, no debug state.
import assert from 'node:assert/strict'
import { withFriends } from './friends.js'
import { waitPacket } from './roomTraffic.js'
import { suggest } from '../src/poolAim.js'

// Use public positions to choose shots but play them with normal controls.
async function fullGame(players, photo) {
  const state = async (p, shots) =>
    (await waitPacket(p, (r) => r?.table?.game?.shots === shots)).table.game
  let g = await state(players[0], 2)
  while (g.winner === -1 && g.shots < 90) {
    const p = players[g.turn],
      a = suggest(g)
    await p.locator('#poolShoot:not(:disabled)').waitFor()
    const board = await p.locator('#poolCanvas').boundingBox()
    const { width: w, height: h } = board
    const s = Math.min(Math.max(w, h) / 1104, Math.min(w, h) / 604)
    const click = ({ x, y }) =>
      p.mouse.click(
        board.x + w / 2 + s * (w > h ? x - 500 : y - 250),
        board.y + h / 2 + s * (w > h ? y - 250 : 500 - x),
      )
    if (a.cue) {
      await click(a.cue)
      await p.click('#poolShoot')
    }
    const start = a.cue ?? g.balls[0]
    const dx = Math.cos(a.angle),
      dy = Math.sin(a.angle)
    const d = Math.min(
      (dx > 0 ? 1030 - start.x : start.x + 30) / Math.abs(dx),
      (dy > 0 ? 530 - start.y : start.y + 30) / Math.abs(dy),
    )
    await click({ x: start.x + d * dx, y: start.y + d * dy })
    await p.locator('#poolPower').fill(String(Math.round(a.power * 100)))
    const result = state(p, g.shots + 1)
    await p.click('#poolShoot')
    g = await result
  }
  assert.notEqual(g.winner, -1)
  for (const p of players) await p.locator('#poolResult').waitFor()
  assert.equal(
    await players[0].innerText('#poolResult h2'),
    await players[1].innerText('#poolResult h2'),
  )
  await photo(players[0], 'pool-finish')
  await players[0].click('#poolAgain')
  await players[1].locator('#poolAgain').filter({ hasText: '接受再战' }).click()
  for (const p of players) await p.locator('#poolCount').filter({ hasText: '第 1 杆' }).waitFor()
  assert.ok(await players[1 - g.winner].isEnabled('#poolShoot'))
  console.log('双端共打 ' + g.shots + ' 杆，胜负一致，双方同意再战、负方开球')
}

await withFriends('Shift', async ({ host, guest, photo }) => {
  const shoot = '#poolShoot'
  const venue = '[data-venue="筱园桌球"]'
  async function atTable(page, touch) {
    const press = (s) => (touch ? page.tap(s) : page.click(s))
    await press('#mapBtn')
    await press(venue)
    await page.locator('#mjDoor').filter({ hasText: '打桌球' }).waitFor()
    if (touch) await press('#mjDoor')
    else await page.keyboard.press('r')
    await press('#poolOnline')
    await press('#poolSit')
  }
  // Seat order also selects the opener.
  await atTable(host, false)
  await host.locator('#poolLobby p').filter({ hasText: '你已入座' }).waitFor()
  await atTable(guest, true)
  const both = [host, guest]
  for (const p of both) {
    await p.locator('#poolCount').filter({ hasText: '第 1 杆' }).waitFor()
    assert.match(await p.locator('#poolTurn').textContent(), /阿榕/)
  }
  assert.equal(await guest.locator(shoot).isEnabled(), false)
  await photo(host, 'pool-opener')
  await host.locator('#poolPower').fill('8')
  await host.keyboard.press('Space')
  for (const p of both) await p.locator('#poolNote').filter({ hasText: '未碰到球' }).waitFor()
  assert.equal(await host.locator(shoot).isEnabled(), false)
  await photo(guest, 'pool-hand')
  const board = await guest.locator('#poolCanvas').boundingBox()
  await guest.touchscreen.tap(board.x + board.width / 2, board.y + board.height / 2)
  await guest.tap(shoot)
  await guest.tap('[data-spin="-1"]')
  await guest.tap('#poolCW')
  await photo(guest, 'pool-aim')
  await guest.tap(shoot)
  for (const p of both) await p.locator('#poolCount').filter({ hasText: '第 3 杆' }).waitFor()
  for (const selector of ['#poolTurn', '#poolNote', '.pool-scores'])
    assert.equal(
      (await host.locator(selector).innerText()).replace(' · 你', ''),
      (await guest.locator(selector).innerText()).replace(' · 你', ''),
    )
  await photo(host, 'pool-shot')
  if (process.env.POOL_FULL) await fullGame(both, photo)
  await guest.tap('#poolExit')
  await guest.tap('#poolLeave')
  await guest.locator('#pool').waitFor({ state: 'hidden' })
  await host.locator('#poolLobby p').filter({ hasText: '你已入座' }).waitFor()
  await host.click('#poolExit')
  await host.locator('#pool').waitFor({ state: 'hidden' })
  console.log('筱园桌球 · 电脑开球犯规，手机自由球、微调、低杆，双端判罚和轮次一致，离桌回到校园')
})
