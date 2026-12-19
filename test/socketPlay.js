import assert from 'node:assert/strict'
import { withFriends } from './friends.js'
import { control, traffic, waitPacket } from './roomTraffic.js'

// Keep the peer stationary. A slow authoritative response must not gate
// movement or require the observer to submit any new input.
await withFriends(
  'v',
  async ({ host, guest, wait }) => {
    const local = !process.env.CAMPUS_URL
    const wire = local && (await control(host))
    if (wire) wire.delay = (p) => (p.op === 'sync' ? 300 : 0)
    const joined = await waitPacket(host, (p) => p.players?.length === 2)
    await host.bringToFront()
    if (local) {
      await host.keyboard.press('m')
      await host.locator('#scenery').selectOption({ label: '筱园四楼外廊' })
      await wait(guest, (_, other) => other.pose[5] === 12)
      const outside = wait(guest, (_, other) => {
        const p = other.pose
        return p[4] === 0 && p[5] === 0 && p[8] > 3 && p[9] < 0
      })
      await host.keyboard.down('w')
      try {
        await host.keyboard.press('Space')
        await outside
        await wait(guest, (_, other) => other.pose.length === 5 && other.pose[1] > 131)
      } finally {
        await host.keyboard.up('w')
      }
      console.log('同伴通过 WebSocket 看到四楼起跳、越过栏杆下落和室外着地')
    }
    let posts = 0,
      snapshots = 0,
      frames = 0,
      burst = 0,
      best = 0
    const watch = (r) => {
      if (r.url().endsWith('/api/room') && r.postDataJSON().op === 'sync') posts++
    }
    host.on('request', watch)
    traffic(host).on('command', (p) => {
      if (p.op === 'sync') {
        snapshots++
        burst = 0
      }
    })
    traffic(guest).on('motion', () => {
      frames++
      best = Math.max(++burst, best)
    })
    const start = performance.now()
    await host.keyboard.down('w')
    try {
      await host.waitForTimeout(3200)
    } finally {
      await host.keyboard.up('w')
    }
    const elapsed = (performance.now() - start) / 1000
    console.log(
      `${elapsed.toFixed(2)} 秒内接收 ${frames} 个移动帧，${snapshots} 次状态同步，${posts} 次 HTTP 同步`,
    )
    assert.equal(posts, 0)
    assert.ok(snapshots > 0 && frames > snapshots * 2 && best > 2)
    if (!local) return
    delete wire.delay
    // Network still works, but an intermediary terminates just the socket.
    // Recover through the original endpoint, then upgrade the same seat.
    const timing = host.locator('#roomTiming')
    await wire.disconnect()
    await timing.filter({ hasText: 'HTTP 回退' }).waitFor({ state: 'attached' })
    assert.ok(posts > 0)
    await timing.filter({ hasText: 'WebSocket' }).waitFor({ state: 'attached' })
    const resumed = await waitPacket(host, (p) => p.players?.length === 2)
    assert.equal(resumed.self, joined.self)
    assert.equal(resumed.players.find((u) => u.host).id, joined.self)
    console.log('单独切断 WebSocket 后自动回退 HTTP，恢复长连接时保留同一席位及房主权限')
  },
  {
    intercept: true,
    // Isolate the relay path even on browsers with working WebRTC.
    prepare: (p) =>
      p.addInitScript(() => {
        window.RTCPeerConnection = undefined
      }),
  },
)
