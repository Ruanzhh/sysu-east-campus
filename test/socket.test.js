import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { preview } from '../online/preview.js'
import { applyMotion, freshToken, socketProtocol } from '../src/room-protocol.js'
import { nextDelay } from '../src/roomTiming.js'

const pose = [3, -90, 0, 0, 0]
async function fixture(t, url) {
  const server = url ? null : await preview(0, 'socket test')
  const origin = server?.origin ?? new URL(url).origin
  const sockets = []
  let owner
  async function post(data) {
    const response = await fetch(origin + '/api/room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(12000),
    })
    assert.equal(response.status, 200)
    return response.json()
  }
  t.after(async () => {
    for (const socket of sockets) socket.terminate()
    try {
      if (owner) await post({ op: 'close', room: owner.room, session: owner.session })
    } finally {
      await server?.close()
    }
  })
  async function enter() {
    const session = freshToken()
    const room = owner?.room
    const reply = await post({ op: room ? 'join' : 'create', room, session, pose, sequence: 1 })
    const seat = { room: room || reply.room, session, channel: reply.channel, id: reply.self }
    owner ??= seat
    assert.match(reply.channel, /^[a-f0-9]{64}$/)
    return seat
  }
  async function connect(seat, source = origin) {
    const ws = new WebSocket(
      origin.replace(/^http/, 'ws') + '/api/room/ws',
      socketProtocol + seat.channel,
      { origin: source, handshakeTimeout: 12000 },
    )
    sockets.push(ws)
    const inbox = []
    ws.on('message', (v) => inbox.push(JSON.parse(v)))
    await once(ws, 'open')
    const send = (...packet) => ws.send(JSON.stringify(packet))
    async function receive(key) {
      const signal = AbortSignal.timeout(12000)
      for (;;) {
        const i = inbox.findIndex(([k]) => k === key)
        if (i >= 0) return inbox.splice(i, 1)[0]
        await once(ws, 'message', { signal })
      }
    }
    let n = 1
    async function command(data, status = 200) {
      const id = ++n
      send(id, data)
      const [, result, body] = await receive(id)
      assert.equal(result, status)
      assert.ok(!JSON.stringify(body).includes(seat.session))
      return body
    }
    return {
      ws,
      inbox,
      send,
      receive,
      command,
      async auth() {
        send('auth', seat.room, seat.session)
        await receive('ready')
      },
      sync: (overrides) => command({ op: 'sync', sequence: n + 1, pose, ...overrides }),
    }
  }
  return {
    enter,
    connect,
    post,
    closed: () => {
      owner = null
    },
  }
}

test('邀请入座后走 WebSocket，静止端无需轮询即可看到运动，移动帧不写数据库', async (t) => {
  const f = await fixture(t, process.env.CAMPUS_URL)
  const a = await f.enter(),
    b = await f.enter()
  assert.equal(a.channel, b.channel)
  const host = await f.connect(a)
  await host.auth()
  const guest = await f.connect(b)
  await guest.auth()
  await host.receive('refresh')
  await Promise.all([host.sync(), guest.sync()])
  const p = [4, -89, 1.5, 6, 0]
  const start = performance.now()
  host.send('move', p)
  const [, id, tick, at] = await guest.receive('move')
  assert.equal(id, a.id)
  assert.ok(tick > 0)
  assert.deepEqual(at, p)
  t.diagnostic('发送到另一客户端收到移动推送耗时 ' + Math.round(performance.now() - start) + ' ms')
  const old = (await guest.sync()).players.find((u) => u.id === id)
  assert.deepEqual(old.pose, pose)
  await host.sync({ pose: p })
  assert.deepEqual((await guest.sync()).players.find((u) => u.id === id).pose, p)
  const end = once(guest.ws, 'close')
  await host.command({ op: 'close' })
  f.closed()
  assert.equal((await end)[0], 4003)
})

test('跨站、错误房间、未入座和伪造房主均不能通过推送通道越权', async (t) => {
  const f = await fixture(t)
  const a = await f.enter(),
    b = await f.enter()
  await assert.rejects(f.connect(a, 'https://other.example'), /403/)
  const host = await f.connect(a)
  await host.auth()
  await host.sync()
  for (const [room, session] of [
    [freshToken(), a.session],
    [a.room, freshToken()],
  ]) {
    const bad = await f.connect(a)
    const closed = once(bad.ws, 'close')
    bad.send('auth', room, session)
    assert.equal((await closed)[0], 1008)
    assert.deepEqual(bad.inbox, [])
  }
  const listening = await f.connect(a)
  const guest = await f.connect(b)
  await guest.auth()
  const state = await guest.sync({ room: a.room, session: a.session })
  assert.equal(state.self, b.id)
  await guest.command({ op: 'close', room: a.room, session: a.session }, 403)
  await guest.command({ op: 'join', room: a.room, session: a.session, pose, sequence: 5 }, 400)
  host.send('move', [2e4, 3, 0, 5, 0])
  host.send('move', [6, 3, 0, 5, 1])
  host.send('move', pose)
  assert.deepEqual((await guest.receive('move'))[3], pose)
  assert.deepEqual(listening.inbox, [])
  const closed = once(listening.ws, 'close')
  listening.send('move', pose)
  assert.equal((await closed)[0], 1008)
})

test('新连接接管同一席位，断线前后不重复入座，超限帧关闭', async (t) => {
  const f = await fixture(t)
  const a = await f.enter()
  const old = await f.connect(a)
  await old.auth()
  await old.sync()
  const closed = once(old.ws, 'close')
  const next = await f.connect(a)
  await next.auth()
  assert.equal((await closed)[0], 4001)
  const state = await next.sync({ sequence: 3 })
  assert.equal(state.self, a.id)
  assert.equal(state.players.length, 1)
  const oversized = once(next.ws, 'close')
  next.send('x'.repeat(1024))
  assert.equal((await oversized)[0], 1009)
})

test('六位玩家同时移动只各收五份，其他邀请房间不受影响，混合连接保留兼容同步', async (t) => {
  const f = await fixture(t)
  const seats = [await f.enter()]
  for (let i = 1; i < 6; i++) seats.push(await f.enter())
  const members = await Promise.all(seats.map((seat) => f.connect(seat)))
  await members[0].auth()
  assert.equal((await members[0].sync()).streaming, false)
  await Promise.all(members.slice(1).map((s) => s.auth()))
  const snapshots = await Promise.all(members.map((s) => s.sync()))
  assert.ok(snapshots.every((s) => s.streaming && s.players.length === 6))
  const session = freshToken()
  const second = await f.post({ op: 'create', pose, session, sequence: 1 })
  const observer = await f.connect({ ...second, session })
  await observer.auth()
  await observer.sync()
  for (const [i, member] of members.entries()) member.send('move', [i, -90, 0, 1, 0])
  await Promise.all(
    members.map(async (ws, index) => {
      const ids = new Set()
      for (let i = 0; i < 5; i++) {
        const [, id, , p] = await ws.receive('move')
        assert.equal(id, seats[p[0]].id)
        assert.notEqual(id, seats[index].id)
        ids.add(id)
      }
      assert.equal(ids.size, 5)
    }),
  )
  await observer.sync()
  assert.equal(observer.inbox.length, 0)
  await observer.command({ op: 'close' })
  assert.equal(nextDelay(false, 2, true, 50, true), 800)
  assert.equal(nextDelay(false, 2, true, 50, false), 70)
  assert.equal(nextDelay(false, 2, true, 50, true, true), 70)
})

test('延迟的快照不倒退位置，副驾跟随驾驶员，不能自行移动或改变载具', () => {
  const car = { id: 'driver', passenger: 'guest', tick: 10, pose: [3, 2, 1, 0, 2, 0, 2, 0, 0, 0] }
  const guest = { id: 'guest', driver: 'driver', tick: 11, pose: [3, 2, 1, 0, 3, 0, 3, 0, 0, 0] }
  const players = [car, guest]
  const next = [5, 2, 1, 12, 2, 0, 2, 0, 1, 0]
  assert.ok(applyMotion(players, car, 30, next))
  assert.equal(car.tick, 10)
  assert.equal(guest.pose[0], 5)
  assert.equal(guest.pose[4], 3)
  assert.equal(guest.pose[6], 3)
  assert.ok(!applyMotion(players, car, 20, next))
  assert.ok(!applyMotion(players, guest, 31, guest.pose))
  assert.ok(!applyMotion(players, car, 32, pose))
  assert.ok(!applyMotion(players, { ...car, ghost: true }, 34, next))
})
