import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { preview } from '../online/preview.js'
import { applyMotion, freshToken, socketProtocol } from '../src/room-protocol.js'
import { nextDelay } from '../src/roomTiming.js'
import { advance, reconcile } from '../src/skySession.js'

const pose = [3, -90, 0, 0, 0]
const replayCode=freshToken()
async function fixture(t, url) {
  const server = url ? null : await preview(0, 'socket test',undefined,replayCode)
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
      async auth(link, combat = false) {
        send('auth', seat.room, seat.session, ...(link ? [link] : []), ...(combat ? ['combat.v1'] : []))
        await receive('ready')
      },
      sync: (overrides) => command({ op: 'sync', sequence: n + 1, pose, ...overrides }),
    }
  }
  return {
    origin,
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
  host.send('move', p, [], 2050)
  const [, id, tick, at, stamp] = await guest.receive('move')
  assert.equal(stamp, 2050)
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

test('飞车道具战 · 同场可在下次回包前预警，重发不重复广播，不泄露未来按键和房间信息', async (t) => {
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const f = await fixture(t)
  const host = await f.connect(await f.enter())
  const b = await f.enter()
  const guest = await f.connect(b)
  const outside = await f.connect(await f.enter())
  for (const ws of [host, guest, outside]) await ws.auth('ws')
  const join = { circuit: { cmd: 'join', mode: 'items', track: 'river' } }
  const { id } = (await host.sync(join)).circuit
  await guest.sync(join)
  const start = (await host.sync({ circuit: { cmd: 'start', id } })).circuit
  const green = now - start.elapsed
  const drive = (through, keys = []) => ({ circuit: { cmd: 'drive', id, through, keys } })
  let reply
  for (const tick of [60, 120, 169]) {
    now = green + Math.ceil((tick * 1000) / 60)
    await host.sync(drive(tick, tick === 60 ? [[0, 1]] : []))
    reply = await guest.sync(drive(tick, tick === 60 ? [[0, 33], [1, 1]] : []))
  }
  const run = reconcile(null, structuredClone(reply.circuit), b.id, now, 0)
  now = green + 3100
  advance(run, now, 1)
  const shot = drive(200, [[180, 257], [181, 1], [195, 5]])
  const accepted = (await host.sync(shot)).circuit
  assert.equal(accepted.itemPress, true)
  assert.equal(accepted.drivers[0].keys.length, 3)
  const [, frame] = await guest.receive('items')
  assert.equal(frame.id, id)
  assert.deepEqual(frame.drivers[0].keys, [[180, 257], [181, 1]])
  assert.ok(!frame.room && !frame.players && !frame.self && !frame.match)
  assert.equal(run.battle.shots.length, 0)
  reconcile(run, frame, b.id, now)
  assert.equal(run.battle.shots[0].to, run.mine.seat)
  assert.equal(run.drivers[0].car.kit.used, 1)
  reconcile(run, reply.circuit, b.id, now)
  assert.equal(run.battle.shots.length, 1)
  assert.equal((await host.sync(shot)).circuit.itemPress, undefined)
  for (const ws of [host, guest, outside]) {
    ws.send('ping')
    await ws.receive('pong')
    assert.ok(!ws.inbox.some(([op]) => op === 'items'))
  }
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

test('出招与回执无需对方拉取，旧端刷新，旁观者、重试和冷却期不会收到额外战斗事件', async (t) => {
  const f = await fixture(t, process.env.CAMPUS_URL)
  const a = await f.enter(),
    b = await f.enter(),
    c = await f.enter(),
    d = await f.enter()
  const host = await f.connect(a),
    guest = await f.connect(b)
  const observer = await f.connect(c),
    legacy = await f.connect(d)
  const seats = [host, guest, observer, legacy]
  const fight = { hp: 3 }
  async function drain() {
    for (const ws of seats) ws.send('ping')
    await Promise.all(seats.map((ws) => ws.receive('pong')))
    for (const ws of seats) {
      assert.equal(
        ws.inbox.some(([op]) => op === 'combat'),
        false,
      )
      ws.inbox.length = 0
    }
  }
  for (const ws of seats) {
    await ws.auth('ws', ws !== legacy)
    await ws.sync({ fight })
  }
  await drain()
  const attack = { fight: { ...fight, punch: true, form: 4, target: b.id } }
  const reply = await host.sync(attack)
  const [, event] = await guest.receive('combat')
  assert.equal(event.from, a.id)
  assert.equal(event.round, 0)
  assert.ok(event.sent >= event.hit.at)
  assert.deepEqual(event.hit, reply.players.find((p) => p.id === a.id).strike)
  assert.equal(event.hit.target, b.id)
  await legacy.receive('refresh')
  assert.deepEqual(guest.inbox, [])
  await host.sync({ ...attack, sequence: reply.sequence })
  if (!process.env.CAMPUS_URL) {
    const cooldown = await host.sync(attack)
    assert.equal(cooldown.players.find((p) => p.id === a.id).strike.at, event.hit.at)
  }
  await drain()
  const receipt = { to: a.id, at: event.hit.at, result: 'block' }
  await guest.sync({ fight: { ...fight, receipt } })
  const [, ack] = await host.receive('combat')
  assert.equal(ack.from, b.id)
  assert.deepEqual(ack.ack, receipt)
  assert.equal(ack.hit, undefined)
  await guest.sync({ fight: { ...fight, receipt } })
  const state = await observer.sync({ fight })
  assert.equal(state.players.find((p) => p.id === b.id).fight.receipt, undefined)
  await drain()
  const closed = once(observer.ws, 'close')
  observer.send('combat', event)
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

test('RTC 协商和往返探测只送达同房指定成员，混合房移动不重复转发', async (t) => {
  const f = await fixture(t, process.env.CAMPUS_URL)
  const seats = [await f.enter(), await f.enter(), await f.enter(), await f.enter()]
  const [a, b, c, old] = seats
  const users = await Promise.all(seats.map((s) => f.connect(s)))
  const [host, guest, observer] = users
  await Promise.all(users.map((ws, i) => ws.auth(['rtc', 'rtc', 'ws'][i])))
  const [view, , , legacy] = await Promise.all(users.map((ws) => ws.sync()))
  assert.deepEqual(view.links, { [b.id]: 'rtc', [c.id]: 'ws', [old.id]: 'legacy' })
  assert.equal(legacy.links, undefined)
  const key = freshToken().slice(0, 16)
  const sdp = 'v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\na=x:' + '0'.repeat(1300)
  const kind = a.id < b.id ? 'offer' : 'answer'
  for (const bad of [
    ['offer', a.session, sdp],
    ['not-a-signal', key, 'value'],
    ['ice', key, 'candidate:x\r\nfoo'],
    [kind, key, sdp + '\r\nm=audio 9 RTP/AVP 0'],
    ['ping', 7, c.id],
    ['move', pose],
  ])
    host.send('peer', b.id, bad)
  const signal = [kind, key, sdp]
  host.send('peer', b.id, signal)
  assert.deepEqual(await guest.receive('peer'), ['peer', a.id, signal])
  host.send('peer', c.id, [a.id < c.id ? 'offer' : 'answer', key, sdp])
  host.send('peer', c.id, ['ping', 7])
  assert.deepEqual(await observer.receive('peer'), ['peer', a.id, ['ping', 7]])
  observer.send('peer', a.id, ['pong', 7])
  assert.deepEqual(await host.receive('peer'), ['peer', c.id, ['pong', 7]])
  host.send('move', pose, [b.id])
  assert.equal((await observer.receive('move'))[1], a.id)
  await Promise.all(users.map((ws) => ws.sync()))
  assert.ok(!guest.inbox.some(([k]) => k === 'move'))
  assert.ok(users.every((ws) => !ws.inbox.some(([k]) => k === 'peer')))
})

test('直连位置按发送者的本局序号合并，晚到的旧帧和未来序号不能钉住位置', () => {
  const base = { tick: 1000, seq: 15, pose }
  const p = { ...base }
  const next = [17, -90, 0, 6, 0]
  assert.ok(applyMotion([p], p, undefined, next, 16))
  assert.ok(!applyMotion([p], p, undefined, pose, 15))
  assert.ok(!applyMotion([p], p, undefined, pose, 1e12))
  assert.equal(p.tick, 1000)
  assert.deepEqual(p.pose, next)
  const later = { ...base, seq: 17 }
  assert.ok(!applyMotion([later], later, undefined, next, p.motionSeq))
  assert.ok(applyMotion([p], p, 1100, pose))
  assert.equal(p.motionSeq, undefined)
})

test('房间对话按连接署名，只有房主能改语音范围并接收镜头',async t=>{
 const f=await fixture(t)
 const host=await f.connect(await f.enter()), guest=await f.connect(await f.enter())
 await host.auth()
 await guest.auth()
 await host.sync()
 const {self}=await guest.sync()
 guest.send('talk',['record',true])
 guest.send('talk',['range',true])
 guest.send('talk',['text','x'.repeat(161)])
 guest.send('talk',['text','一起走'])
 assert.deepEqual(await host.receive('talk'),['talk',self,['text','一起走']])
 assert.equal((await guest.receive('talk'))[1],self)
 host.send('talk',['range',true])
 assert.deepEqual((await guest.receive('talk'))[2],['range',true])
 await host.receive('talk')
 assert.equal((await guest.sync()).talkRange,true)
 host.send('talk',['record',true])
 assert.deepEqual((await guest.receive('talk'))[2],['record',true])
 await host.receive('talk')
 assert.ok((await guest.sync()).recording)
 host.send('talk',['record',false])
 await host.receive('talk')
 await guest.receive('talk')
 assert.equal((await guest.sync()).recording,false)
 guest.send('talk',['view',[1,2,3,0,0,0,1,65,100]])
 assert.equal((await host.receive('talk'))[2][0],'view')
 guest.send('talk',['effects',[[5,'bad']]])
 guest.send('talk',['effects',[[5,1],[6,3,2,0]]])
 assert.deepEqual(await host.receive('talk'),['talk',self,['effects',[[5,1],[6,3,2,0]]]])
 for(const bytes of [640,1280]){
   const samples=Buffer.alloc(bytes).toString('base64')
   guest.send('talk',['mic',samples])
   assert.deepEqual(await host.receive('talk'),['talk',self,['mic',samples]])
 }
 assert.ok(!guest.inbox.find(r=>r[0]==='talk'))
})

test('服务器回放仅房主可写，结束房间后原凭证仍可下载',async t=>{
  const f=await fixture(t)
  const host=await f.enter(),guest=await f.enter(),key=freshToken()
  function request(seat,part,secret=key){
    const headers={'X-Replay-Key':secret,'X-Replay-Part':String(part)}
    if(seat)Object.assign(headers,{'X-Room':seat.room,'X-Session':seat.session})
    return fetch(f.origin+'/api/replays',{method:seat?'POST':'GET',headers,body:seat?'example':undefined})
  }
  function verify(seat,body){
    return fetch(f.origin+'/api/replays',{method:'POST',body,headers:{'X-Room':seat.room,'X-Session':seat.session,'X-Replay-Action':'verify'}})
  }
  assert.equal((await verify(guest,replayCode)).status,403)
  assert.equal((await request(host,0)).status,403)
  assert.equal((await verify(host,freshToken())).status,401)
  assert.equal((await verify(host,replayCode)).status,204)
  for(let i=0;i<5;i++)assert.equal((await verify(host,freshToken())).status,401)
  assert.equal((await verify(host,replayCode)).status,429)
  assert.equal((await request(guest,0)).status,403)
  assert.equal((await request(host,1)).status,409)
  assert.equal((await request(host,0)).status,204)
  assert.equal((await request(host,1)).status,204)
  assert.equal((await request(null,0,host.room)).status,404)
  await f.post({op:'close',room:host.room,session:host.session})
  f.closed()
  assert.equal((await request(host,2)).status,403)
  assert.equal(await (await request(null,1)).text(),'example')
})
