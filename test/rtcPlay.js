import assert from 'node:assert/strict'
import { withFriends } from './friends.js'
import { traffic, waitPacket } from './roomTraffic.js'

// Observe the native channel, not the game's transport label. No SDP,
// addresses, invitations or session credentials are captured.
function observe(page) {
  return page.addInitScript(() => {
    const state = (window.linkTest = { open: 0, received: 0, sent: 0, drop: false, swings: [] })
    const push = WebSocket.prototype.send
    WebSocket.prototype.send = function (data) {
      if (state.hold && JSON.parse(data)[1]?.op === 'sync') {
        state.resume = () => {
          state.hold = false
          push.call(this, data)
        }
        return
      }
      push.call(this, data)
    }
    const create = RTCPeerConnection.prototype.createDataChannel
    RTCPeerConnection.prototype.createDataChannel = function (...args) {
      const channel = create.apply(this, args)
      channel.addEventListener('open', () => state.open++)
      channel.addEventListener('close', () => state.open--)
      channel.addEventListener('message', ({ data }) => {
        const [type, n, , , pose, stamp] = JSON.parse(data)
        if (type === 'move') {
          state.received++
          if (pose[4] === 0 && pose[8] != null && pose[9] > 0) state.jumped = true
          if (state.jumped && pose[4] === 0 && pose[8] == null) state.landed = true
          if (pose[3] && Number.isSafeInteger(stamp)) state.running = true
          if (!pose[3] && state.running) state.stopped = true
        }
        if (type === 'swing') state.swings.push(n)
      })
      const send = channel.send.bind(channel)
      channel.send = (data) => {
        if (state.drop) return
        const [type, , , , pose] = JSON.parse(data)
        if (type === 'move') {
          state.sent++
          if (pose[3]) state.walked = true
          else if (state.loseStop && state.walked) {
            state.loseStop = false
            return
          }
        }
        send(data)
      }
      return channel
    }
  })
}

const show = async (page) => {
  if (!(await page.locator('#party').isVisible())) await page.locator('#onlineBtn').click()
}
const measured = (page, type) =>
  page
    .locator('.memberLink[data-link="' + type + '"]')
    .filter({ hasText: /\d+ ms/ })
    .first()
    .waitFor()
async function walk(page, duration = 1700, key = 'w') {
  await page.locator('#backToGame').click()
  await page.bringToFront()
  if (await page.locator('#pause').isVisible()) await page.locator('#unpause').click()
  await page.keyboard.down(key)
  try {
    await page.waitForTimeout(duration)
  } finally {
    await page.keyboard.up(key)
  }
  await show(page)
}
async function panel(page) {
  const details = await page.locator('#memberList').evaluate((list) => ({
    size: list.children.length,
    overflow: list.scrollWidth > list.clientWidth + 1,
    cropped: [...list.querySelectorAll('.memberLink,button')].some(
      (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
    ),
    labels: [...list.querySelectorAll('.memberLink')].map((el) => el.textContent),
  }))
  assert.equal(details.size, 3)
  assert.equal(details.overflow || details.cropped, false)
  assert.equal(details.labels.filter((s) => s === '本机').length, 1)
  console.log('成员面板', details.labels.join(' / '))
}
await withFriends(
  'v',
  async ({ host, guest, photo, wait }) => {
    const peers = [host, guest]
    await Promise.all(peers.map(show))
    await Promise.all(peers.map((p) => measured(p, 'rtc')))
    const before = await waitPacket(host, (r) => r.players?.length === 2)
    for (const p of peers) await p.locator('#backToGame').click()
    await wait(guest, (me, other) => me.fight && other.fight)
    if (!process.env.CAMPUS_URL) {
      await guest.locator('#jump').tap()
      await host.waitForFunction(() => window.linkTest.landed)
      console.log('手机触屏起跳和落地通过 RTC 直连送达电脑')
    }
    const strike = wait(guest, (_, other) => other.strike?.seq)
    await host.keyboard.press('k')
    const players = await strike
    await guest.waitForFunction(() => window.linkTest.swings.length)
    assert.deepEqual(await guest.evaluate(() => window.linkTest.swings), [
      players.find((p) => p.host).strike.seq,
    ])
    console.log('直连出招动画与后续房间确认使用同一序号')
    await Promise.all(peers.map(show))
    // Hold the host's next database update. The other player's actual game
    // roster must advance from direct frames alone, even on a slow server.
    const distance = async () => {
      const detail = await guest
        .locator('.member')
        .filter({ hasText: '阿榕' })
        .locator('small')
        .first()
        .innerText()
      return Number(detail.match(/(\d+) m$/)[1])
    }
    await host.evaluate(() => {
      window.linkTest.hold = true
    })
    await host.waitForFunction(() => !!window.linkTest.resume)
    try {
      await guest.evaluate(() => {
        window.linkTest.stopped = window.linkTest.running = false
      })
      await host.evaluate(() => {
        window.linkTest.loseStop = true
        window.linkTest.walked = false
      })
      const start = await distance()
      // Back away from the NPC targeted by the previous kick. Walking
      // directly into that pedestrian can leave the rounded distance unchanged.
      await walk(host, 1250, 's')
      await guest.waitForFunction(() => window.linkTest.stopped, null, { timeout: 2000 })
      assert.equal(await host.evaluate(() => window.linkTest.loseStop), false)
      console.log('丢弃首个静止帧后，直连对端仍在房间快照恢复前收到刹停')
      const end = await distance()
      console.log('暂缓房间同步时，好友面板的实际距离从', start, '变为', end, '米')
      assert.notEqual(start, end)
    } finally {
      await host.evaluate(() => window.linkTest.resume())
    }
    const relay = await host
      .context()
      .browser()
      .newPage({ viewport: { width: 800, height: 640 } })
    const errors = []
    relay.on('pageerror', (e) => errors.push(e.message))
    traffic(relay)
    await relay.addInitScript(() => {
      window.RTCPeerConnection = undefined
      localStorage.setItem('east_nickname', '小桥')
      // Only this player's echoes are late. The room heartbeat is untouched.
      const send = WebSocket.prototype.send
      WebSocket.prototype.send = function (data) {
        const [type, , message] = JSON.parse(data)
        if (type === 'peer' && message[0] === 'pong')
          return setTimeout(() => {
            if (this.readyState === 1) send.call(this, data)
          }, 145)
        send.call(this, data)
      }
    })
    try {
      await relay.goto(host.url())
      await relay.locator('#onlineLabel').filter({ hasText: '同游 3 人' }).waitFor()
      await show(relay)
      await Promise.all(peers.map((p) => measured(p, 'ws')))
      await relay
        .locator('.memberLink[data-link="ws"]')
        .filter({ hasText: /\d+ ms/ })
        .nth(1)
        .waitFor()
      for (const page of peers) {
        await measured(page, 'rtc')
        const latency = await page.locator('.memberLink[data-link="ws"]').innerText()
        assert.ok(Number(latency.match(/(\d+) ms/)[1]) >= 135, latency)
        await panel(page)
        await page.locator('#memberList').scrollIntoViewIfNeeded()
        await photo(page, page === host ? 'links-desktop' : 'links-mobile')
      }
      await panel(relay)
      let directCopies = 0,
        relayed = 0
      traffic(guest).on('relay', (id) => {
        if (id === before.self) directCopies++
      })
      traffic(relay).on('relay', (id) => {
        if (id === before.self) relayed++
      })
      const count = () => guest.evaluate(() => window.linkTest.received)
      const start = await count()
      await walk(host)
      const received = (await count()) - start
      console.log('混合房移动帧 · 直连收到', received, '转发收到', relayed, '重复转发', directCopies)
      assert.ok(received >= 4 && relayed >= 4)
      assert.equal(directCopies, 0)
      await relay.locator('#leaveRoom').click()
      await host.locator('#onlineLabel').filter({ hasText: '同游 2 人' }).waitFor()
      await measured(host, 'rtc')
      assert.deepEqual(errors, [])
    } finally {
      await relay.close()
    }
    // Keep RTC in "open" state but black-hole one direction. WebSocket
    // delivery must recover even without an ICE error or channel close.
    await host.evaluate(() => {
      window.linkTest.drop = true
    })
    await Promise.all(peers.map((p) => measured(p, 'ws')))
    assert.equal(await guest.locator('.memberLink[data-link="rtc"]').count(), 0)
    let fallback = 0
    traffic(guest).on('motion', () => fallback++)
    await walk(host)
    assert.ok(fallback >= 4, '直连收不到回复时走 WebSocket')
    await host.evaluate(() => {
      window.linkTest.drop = false
    })
    await Promise.all(peers.map((p) => measured(p, 'rtc')))
    const after = await waitPacket(host, (r) => r.players?.length === 2)
    assert.equal(before.self, after.self)
    assert.deepEqual(
      before.players.map((u) => u.id),
      after.players.map((u) => u.id),
    )
    console.log('单向断流后恢复 WebSocket，重试直连成功，席位不变')
    for (const p of peers) assert.equal(await p.evaluate(() => window.linkTest.open), 1)
    await guest.reload()
    await guest.locator('#onlineLabel').filter({ hasText: '同游 2 人' }).waitFor()
    await show(guest)
    for (const p of peers) await measured(p, 'rtc')
    const restored = await waitPacket(guest, (r) => r.players?.length === 2)
    assert.equal(restored.self, before.players.find((u) => !u.host).id)
    console.log('页面刷新后同席位重新协商直连')
  },
  { prepare: observe },
)
