import { durations, replaySeconds } from '../src/absence/chapters.js'
import { outageLeft, relayLine } from '../src/nightPower.js'
import { shortRoute, fullRoute, tour, orderedClocks } from './shiftRoute.js'
import {
  hub,
  lab,
  district,
  mirrorSteps,
  landing,
  layout,
  point,
  reflection,
  spawn,
} from '../src/shift/layout.js'
import { checked, pump, campusPose } from '../src/shift/rules.js'
import { gridCar, rival, order, stepCar } from '../src/skyDrive.js'
import { botInput, startBattle, stepBattle } from '../src/skyItems.js'
import { advance, command, reconcile } from '../src/skySession.js'
import { routeForBattle } from '../src/battleRules.js'
import { zoneAt, zoneArrival } from '../online/survival.js'
import { supplies, kindAt } from '../src/supplies.js'
import { fuse, throwCooldown, duration } from '../src/ordnance.js'
import { test } from 'node:test'
import { matchState, fightStep } from '../src/duel.js'
import { playKey } from '../src/ballGame.js'
import assert from 'node:assert/strict'
import { memoryDB } from '../online/preview.js'
import { roomAPI, lifetime, silence } from '../online/room.js'
import { freshToken, inviteFormat, rideTimeout, seats } from '../src/room-protocol.js'

const origin = 'https://campus.example'
const participant = (room) => ({
  op: room ? 'join' : 'create',
  room,
  session: freshToken(),
  sequence: 1,
  pose: [0, -90, 0, 0, 1],
})
async function service(t, db) {
  db ??= await memoryDB()
  t.after(() => db.close())
  return async function send(body, status = 200, now = 1000, source = origin) {
    const request = new Request(origin + '/api/room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: source },
      body: JSON.stringify(body),
    })
    const res = await roomAPI(request, db, now)
    assert.equal(res.status, status)
    assert.equal(res.headers.get('Cache-Control'), 'no-store')
    const reply = await res.json()
    assert.ok(!JSON.stringify(reply).includes(body.session))
    if (body.room) assert.ok(!JSON.stringify(reply).includes(body.room))
    return reply
  }
}
async function partyFixture(t, poses = Array(6).fill([0, -90, 0, 0, 0])) {
  const send = await service(t)
  const people = [],
    ids = []
  let room
  for (const pose of poses) {
    const p = { ...participant(room), pose }
    const r = await send(p)
    room ??= r.room
    people.push(p)
    ids.push(r.self)
  }
  const act = (i, op, fields = {}, now = 2000, status = 200) =>
    send({ ...people[i], room, op, ...fields }, status, now)
  const sync = (i, fields = {}, now) =>
    act(i, 'sync', { sequence: ++people[i].sequence, ...fields }, now)
  const play = (i, match, now) => sync(i, { match }, now)
  return { ids, act, sync, play }
}

test('同房分组 · 三种全图玩法同毫秒开局，按报名顺序选队长，各自暂停、受伤和结算', async (t) => {
  const { ids, act, play } = await partyFixture(t)
  const modes = [{}, { night: true }, { night: true, shift: true, difficulty: 2 }]
  for (const [i, type] of modes.entries()) {
    await play(2 * i + 1, { ...type, ready: true })
    await play(2 * i, { ...type, ready: true })
    const denied = await play(2 * i, { ...type, ready: true, start: true })
    assert.equal(denied.match.round, 0)
  }
  const packets = await Promise.all(
    modes.map((type, i) => play(2 * i + 1, { ...type, ready: true, start: true }, 2500)),
  )
  const [battle, night, shift] = packets.map((r) => r.match.round)
  assert.equal(new Set([battle, night, shift]).size, 3)
  assert.ok([battle, night, shift].every(Boolean))
  const state = await play(0, { round: battle }, 2600)
  assert.deepEqual(
    state.players.map((p) => p.game),
    ['battle', 'battle', 'night', 'night', 'shift', 'shift'],
  )
  assert.deepEqual(
    state.players.filter((p) => p.captain).map((p) => p.id),
    [ids[1], ids[3], ids[5]],
  )
  assert.ok(state.players[0].host && !state.players[0].captain)
  assert.equal((await play(0, { round: battle, pause: true }, 2700)).match.paused, false)
  assert.ok((await play(1, { round: battle, pause: true }, 2800)).match.paused)
  const paused = await play(3, { round: night, night: true, pause: true }, 2850)
  assert.ok(paused.match.paused)
  const independent = await play(5, { round: shift, ...modes[2] }, 3000)
  assert.equal(independent.match.paused, false)
  assert.equal(independent.match.night.difficulty, 2)
  assert.equal(independent.match.night.shift, 1)
  // A captain can't resume another team, replace a running round or close the invite.
  await play(3, { round: battle, pause: false }, 3100)
  await act(3, 'close', {}, 3150, 403)
  const other = await play(1, { round: battle, wounds: 45 }, 3200)
  assert.equal(other.match.paused, true)
  assert.equal(other.match.health, 150)
  const resume = await play(1, { round: battle, pause: false }, 3300)
  assert.equal(resume.match.paused, false)
  const over = await play(0, { round: battle, out: true }, 3400)
  assert.equal(over.match.round, 0)
  assert.equal(over.match.winner, ids[1])
  const nightAfter = await play(2, { round: night, night: true }, 3500)
  assert.equal(nightAfter.match.round, night)
  assert.equal(nightAfter.match.elapsed, paused.match.elapsed)
  assert.ok(nightAfter.match.paused)
  const again = await play(0, { night: true, ready: true, start: true }, 3600)
  assert.ok(!again.players[0].playing && !again.players[0].nightReady)
  assert.equal((await play(5, { ...modes[2], round: shift }, 3700)).match.round, shift)
})

test('同房分组 · 只有本局落地的玩家能争夺，旁观、漫游与异闻录不触发警报或共享情报', async (t) => {
  const { sync, play } = await partyFixture(t)
  const air = { ready: true, tactical: true }
  const dark = { ready: true, night: true }
  await play(0, air)
  await play(1, air)
  await play(2, dark)
  await play(3, dark)
  const night = (await play(2, { ...dark, start: true }, 3000)).match.round
  const round = (await play(0, { ...air, start: true }, 3000)).match.round
  assert.ok(round && night && night !== round)
  const [site] = routeForBattle(round).stations
  const pose = [site.x, site.z, 0, 0, 0]
  const actors = [
    { round },
    { round },
    { round: night, night: true },
    { round: night, night: true },
    { view: 'battle', watch: true },
    {},
  ]
  for (const ms of [12000, 24000]) {
    for (const [i, match] of actors.entries()) await play(i, match, round + ms)
  }
  for (const ms of [0, 2000, 4000, 6000]) {
    const now = round + site.start + ms
    for (const i of [2, 4, 5]) {
      const other = await sync(i, { pose, match: actors[i] }, now)
      assert.equal(other.match.stations, undefined)
      if (i === 2) assert.equal(other.match.round, night)
    }
    const mine = await sync(0, { pose, match: { round } }, now)
    const opponent = await play(1, { round }, now)
    if (ms < 6000) assert.deepEqual(mine.match.stations.recon, { since: site.start, mine: true })
    else {
      assert.deepEqual(mine.match.stations.recon, { won: true, mine: true })
      assert.deepEqual(opponent.match.stations.recon, { won: true, mine: false })
      assert.deepEqual([mine.match.smoke, opponent.match.smoke], [2, 1])
    }
  }
})

test('同房分组 · 取消报名、换难度、队长退出和断线后由组内下一位接手，房主不变', async (t) => {
  const { ids, act, play } = await partyFixture(t)
  const type = { night: true, shift: true, ready: true }
  await play(5, type)
  await play(4, type)
  const changed = await play(5, { ...type, difficulty: 0 })
  assert.ok(changed.players[5].captain)
  await play(5, {})
  await play(3, type)
  await play(2, type)
  const start = await play(4, { ...type, start: true }, 2100)
  const round = start.match.round
  assert.ok(round)
  const playing = { night: true, shift: true, round }
  await play(4, { ...playing, pause: true }, 2200)
  await act(4, 'leave', {}, 2300)
  const next = await play(3, playing, 2400)
  assert.ok(next.players.find((p) => p.id === ids[3]).captain)
  assert.equal(next.match.paused, false)
  await play(3, { ...playing, pause: true }, 2450)
  for (const i of [0, 2]) await play(i, i === 2 ? playing : {}, 10000)
  const late = await play(2, playing, 2500 + silence)
  assert.deepEqual(
    late.players.filter((p) => p.captain).map((p) => p.id),
    [ids[2]],
  )
  assert.equal(late.match.paused, false)
  assert.equal(late.players.find((p) => p.host).id, ids[0])
  assert.ok((await play(2, { ...playing, pause: true }, 2600 + silence)).match.paused)
})

test('同房分组 · 竞速与道具战独立发车，不能同时报名两组或操控另一组', async (t) => {
  const { sync, play, ids } = await partyFixture(t)
  const race = async (i, circuit, now) => (await sync(i, { circuit }, now)).circuit
  const first = await race(0, { cmd: 'join', mode: 'race', track: 'campus' })
  await race(1, { cmd: 'join', mode: 'race' })
  await race(0, { cmd: 'start', id: first.id })
  assert.equal((await race(0, { cmd: 'join', mode: 'items' })).error, 'busy')
  const second = await race(2, { cmd: 'join', mode: 'items', track: 'river' })
  assert.notEqual(second.id, first.id)
  await race(3, { cmd: 'join', mode: 'items' })
  const active = await sync(2, { circuit: { cmd: 'start', id: second.id } })
  assert.equal(active.circuit.phase, 'race')
  assert.equal(active.otherCircuit.phase, 'race')
  assert.deepEqual(
    active.circuit.drivers.map((p) => p.id),
    ids.slice(2, 4),
  )
  assert.deepEqual(
    active.otherCircuit.drivers.map((p) => p.id),
    ids.slice(0, 2),
  )
  assert.ok(active.circuit.battle)
  assert.equal(active.otherCircuit.track, 'campus')
  assert.ok(active.otherCircuit.drivers.every((d) => !d.car))
  assert.equal((await race(4, { cmd: 'join', mode: 'race' })).error, 'running')
  assert.equal((await race(1, { cmd: 'quit', id: second.id })).error, 'stale')
  await play(5, { ready: true })
  await play(4, { ready: true })
  const game = await play(5, { ready: true, start: true }, 2100)
  assert.ok(game.match.round)
  assert.equal((await race(5, { cmd: 'join', mode: 'race' }, 2200)).error, 'busy')
  await race(0, { cmd: 'quit', id: first.id }, 2300)
  await race(1, { cmd: 'quit', id: first.id }, 2300)
  const still = await sync(2, {}, 2400)
  assert.equal(still.circuit.id, second.id)
  assert.equal(still.circuit.phase, 'race')
  assert.equal(still.otherCircuit.phase, 'result')
  assert.equal((await play(5, { round: game.match.round }, 2600)).match.round, game.match.round)
})

test('同房分组 · 足球、篮球和擂台可同时约战，旁观与退出只影响指定场次', async (t) => {
  const football = [200, 190, 0, 0, 0],
    basketball = [-93, 170, 0, 0, 0],
    arena = [0, -90, 0, 0, 0]
  const { act, sync, ids } = await partyFixture(t, [
    football,
    football,
    basketball,
    basketball,
    arena,
    arena,
  ])
  const duel = (i, cmd, fields) => act(i, 'duel', { cmd, ...fields })
  const games = []
  for (const [n, sport] of ['football', 'basketball', undefined].entries()) {
    const i = 2 * n
    const { id } = await duel(i, 'offer', { peer: ids[i + 1], sport })
    assert.ok(id)
    const accepted = await duel(i + 1, 'accept', { id, sport })
    assert.equal(accepted.phase, 'live')
    games.push(id)
    if (!n) assert.equal((await duel(4, 'offer', { peer: ids[0] })).error, 'busy')
  }
  const frame = await sync(3)
  assert.equal(frame.duel.id, games[1])
  assert.equal(frame.duels.length, 3)
  assert.equal((await duel(3, 'quit', { id: games[0] })).error, 'denied')
  assert.equal((await duel(1, 'quit', { id: games[0] })).phase, 'result')
  assert.equal((await duel(1, 'watch', { id: games[1] })).game.sport, 'basketball')
  assert.equal((await duel(4, 'state', { id: games[2] })).phase, 'live')
})

test('同房分组 · 同一席位不能同时占用两组，其他人可观战后另开一局', async (t) => {
  const { sync, play, act, ids } = await partyFixture(t)
  await Promise.all(['race', 'items'].map((mode) => sync(0, { circuit: { cmd: 'join', mode } })))
  const { circuit, otherCircuit } = await sync(0)
  assert.ok(circuit?.drivers.some((d) => d.id === ids[0]))
  assert.ok(!otherCircuit?.drivers.some((d) => d.id === ids[0]))
  assert.equal((await play(0, { night: true, ready: true, start: true })).match.refused, true)
  assert.equal((await act(1, 'duel', { cmd: 'offer', peer: ids[0] })).error, 'busy')
  const duel = await act(1, 'duel', { cmd: 'offer', peer: ids[2] })
  await act(2, 'duel', { cmd: 'accept', id: duel.id })
  assert.equal((await play(2, { ready: true })).match.refused, true)
  assert.equal((await sync(1, { circuit: { cmd: 'join', mode: circuit.mode } })).circuit.error, 'busy')
  const night = await play(3, { night: true, ready: true, start: true }, 3000)
  const outside = await play(4, { view: 'night' }, 3100)
  assert.equal(outside.match.round, 0)
  assert.equal(outside.match.night, null)
  const viewer = await play(4, { view: 'night', watch: true }, 3200)
  assert.equal(viewer.match.round, night.match.round)
  assert.equal(viewer.players[4].playing, false)
  await play(4, { ready: true }, 3300)
  await play(5, { ready: true }, 3400)
  const battle = await play(4, { ready: true, start: true }, 3500)
  assert.ok(battle.match.round && !battle.match.night)
  assert.equal(battle.circuit.id, circuit.id)
  assert.equal(battle.duel.id, duel.id)
  assert.equal(battle.players[3].round, night.match.round)
})

for (const sport of ['football', 'basketball']) {
  test(sport + ' · 两台设备按不同间隔发送移动与蓄力，进球和重新开球同步', async (t) => {
    const send = await service(t)
    const pose = sport === 'football' ? [200, 190, 0, 0, 0] : [-93, 170, 0, 0, 0]
    const a = { ...participant(), pose },
      { room } = await send(a)
    const b = { ...participant(room), pose }
    const peer = (await send(b)).self
    const duel = (p, cmd, fields, tick = 0) =>
      send(
        { op: 'duel', room, session: p.session, cmd, ...fields },
        200,
        1000 + Math.ceil((tick * 1000) / 60),
      )
    const { id } = await duel(a, 'offer', { peer, sport })
    await duel(b, 'accept', { id, sport })
    const drive = playKey.sprint | playKey.right
    const hoop = sport === 'basketball'
    // Use the open lane, straighten out, then release in the green interval.
    const inputs = hoop
      ? [
          [101, drive | playKey.down],
          [135, drive],
          [211, playKey.shoot],
          [245, 0],
        ]
      : [
          [201, drive | playKey.down],
          [238, drive],
          [304, playKey.shoot],
          [336, 0],
        ]
    const keys = (player, step, through) => {
      const changes = player === a ? inputs.filter(([t]) => t > through - step && t <= through) : []
      const held = player === a ? inputs.findLast(([t]) => t <= through)?.[1] || 0 : 0
      return duel(
        player,
        'keys',
        { id, seq: 1 + through / step, through, changes, held, press: 0 },
        through,
      )
    }
    for (let tick = 0; tick <= 504; tick += 6) {
      if (tick % 12 === 0) await keys(a, 12, tick)
      if (tick % 18 === 0) await keys(b, 18, tick)
      if (tick !== 360 && tick !== 504) continue
      const first = (await duel(a, 'state', { id }, tick)).game
      const second = (await duel(b, 'state', { id }, tick)).game
      assert.deepEqual(first, second)
      assert.deepEqual(first.score, [hoop ? 2 : 1, 0])
      assert.equal(first.stats[0].shots, 1)
      assert.equal(first.stats[0].made, 1)
      if (tick === 360) assert.equal(first.stage, 'point')
      else {
        assert.equal(first.stage, 'play')
        assert.equal(first.offense, 1)
        assert.equal(first.ball.owner, 1)
      }
    }
  })
  test(sport + ' · 约球项目不可替换，裁判统一推进两端，旁观者不能控制、虚报进球或认输', async (t) => {
    const send = await service(t)
    const pose = sport === 'football' ? [200, 190, 0, 0, 0] : [-93, 170, 0, 0, 0]
    const a = { ...participant(), pose },
      { room } = await send(a)
    const b = { ...participant(room), pose },
      c = participant(room)
    const peer = (await send(b)).self
    await send(c)
    const duel = (p, cmd, fields = {}, now = 1000) =>
      send({ op: 'duel', room, session: p.session, cmd, ...fields }, 200, now)
    assert.equal((await duel(a, 'offer', { peer, sport: 'not-a-mode' })).error, 'invalid')
    const { id } = await duel(a, 'offer', { peer, sport })
    const snapshot = await send({ ...b, op: 'sync', sequence: 2 })
    assert.equal(snapshot.duel.sport, sport)
    assert.equal((await duel(b, 'accept', { id })).error, 'invalid')
    assert.equal((await duel(c, 'accept', { id, sport })).error, 'denied')
    const start = await duel(b, 'accept', { id, sport })
    assert.equal(start.game.sport, sport)
    assert.equal(start.game.players.length, sport === 'football' ? 6 : 4)
    const keys = (p, seq, held, ms) =>
      duel(p, 'keys', { id, seq, held, press: held, score: [999, 999] }, ms)
    assert.equal((await keys(c, 1, 2, 1000)).error, 'denied')
    assert.equal((await keys(b, 1, 512, 1000)).error, 'invalid')
    await keys(a, 1, 0, 1000)
    await keys(b, 1, 0, 1000)
    await keys(a, 2, 2, 2650)
    const running = await keys(a, 3, 0, 3050)
    assert.ok(running.game.players[0].x > start.game.players[0].x)
    const peerView = await duel(b, 'state', { id }, 3050)
    assert.deepEqual(running.game, peerView.game)
    assert.deepEqual(peerView.game.score, [0, 0])
    assert.equal((await duel(c, 'quit', { id }, 3100)).error, 'denied')
    const result = await duel(b, 'quit', { id }, 3120)
    assert.equal(result.game.winner, 0)
    assert.equal(result.game.stage, 'end')
    assert.equal((await duel(a, 'state', { id }, 3200)).game.reason, '认输')
  })
}
test('擂台只允许同房指定玩家应战和输入，邀请可撤回、过期，不能与报名混用', async (t) => {
  const send = await service(t)
  const a = participant(),
    first = await send(a)
  const { room } = first
  const b = participant(room),
    second = await send(b)
  const c = participant(room)
  await send(c)
  const game = (p, cmd, args = {}, ts = 1000) =>
    send({ room, session: p.session, op: 'duel', cmd, ...args }, 200, ts)
  const offer = await game(a, 'offer', { peer: second.self })
  const id = offer.id
  assert.equal(offer.phase, 'offer')
  assert.equal((await game(a, 'accept', { id })).error, 'denied')
  assert.equal((await game(c, 'accept', { id })).error, 'denied')
  assert.equal((await game(c, 'keys', { id, seq: 1, held: 16, press: 16 })).error, 'denied')
  assert.equal((await game(c, 'offer', { peer: first.self })).error, 'busy')
  assert.equal((await game(participant(room), 'state', { id })).error, 'expired')
  const waiting = await send({ ...b, op: 'sync', sequence: 2 })
  assert.deepEqual(waiting.duel.ids, [first.self, second.self])
  assert.ok(!waiting.duel.game)
  assert.equal((await game(b, 'cancel', { id })).closed, true)
  assert.equal((await game(b, 'accept', { id })).error, 'stale')
  await send({ ...b, op: 'sync', sequence: 3, match: { ready: true } })
  assert.equal((await game(a, 'offer', { peer: second.self })).error, 'busy')
  await send({ ...b, op: 'sync', sequence: 4 })
  const pending = await game(a, 'offer', { peer: second.self })
  for (const p of [a, b]) await send({ ...p, room, op: 'sync', sequence: 5 }, 200, 21000)
  assert.equal((await game(b, 'accept', { id: pending.id }, 32000)).error, 'stale')
})
test('两个玩家并发更新仍共享一个判定，重放、伪造血量、认输和失联均按服务端状态处理', async (t) => {
  const send = await service(t)
  const a = participant(),
    first = await send(a)
  const { room } = first
  const b = participant(room),
    second = await send(b)
  const call = (p, cmd, args = {}, now = 1000) =>
    send({ room, session: p.session, op: 'duel', cmd, ...args }, 200, now)
  const { id } = await call(a, 'offer', { peer: second.self })
  await call(b, 'accept', { id })
  const press = (p, seq, held, now, extra = {}) =>
    call(p, 'keys', { id, seq, held, press: 0, ...extra }, now)
  await Promise.all([press(a, 1, 0, 1001), press(b, 1, 0, 1001)])
  assert.equal((await press(a, 2, 1024, 1200)).error, 'invalid')
  let s = await press(a, 2, 2, 3110, { hp: 0, wins: [2, 0] })
  assert.deepEqual(s.game.wins, [0, 0])
  assert.equal(s.game.stage, 'fight')
  await press(a, 3, 2, 3480)
  await Promise.all([press(a, 4, 16, 3830), press(b, 2, 0, 3830)])
  const stale = await press(a, 2, 0, 3840)
  assert.equal(stale.held[0], 16)
  const both = await Promise.all([press(a, 5, 0, 4050), press(b, 3, 0, 4050)])
  assert.deepEqual(both[0].game, both[1].game)
  assert.ok(both[1].game.players[1].hp < 100)
  const ended = await call(b, 'quit', { id }, 4200)
  assert.equal(ended.game.winner, 0)
  assert.equal(ended.phase, 'result')
  assert.deepEqual((await press(a, 6, 16, 4250)).game, ended.game)
  const next = await call(b, 'offer', { peer: first.self }, 5000)
  await call(a, 'accept', { id: next.id }, 5000)
  await call(b, 'keys', { id: next.id, seq: 1, held: 0, press: 0 }, 15000)
  s = await call(b, 'keys', { id: next.id, seq: 2, held: 0, press: 0 }, 20300)
  assert.equal(s.game.reason, '对手离线')
  assert.equal(s.game.winner, 0)
})

test('高延迟约战还原两次回包间的指令，乱序输入被拒绝，客户端不能调快比赛', async (t) => {
  const send = await service(t)
  const a = participant(),
    { room } = await send(a),
    b = participant(room),
    peer = await send(b)
  const call = (player, cmd, fields, now) =>
    send({ room, session: player.session, op: 'duel', cmd, ...fields }, 200, now)
  const { id } = await call(a, 'offer', { peer: peer.self }, 1000)
  await call(b, 'accept', { id }, 1000)
  const submit = (player, seq, tick, changes = [], now = 1300 + Math.round((tick * 1000) / 60)) =>
    call(
      player,
      'keys',
      { id, seq, through: tick, changes, held: changes.at(-1)?.[1] || 0, press: 0 },
      now,
    )
  const both = async (seq, tick, changes, now) => {
    await submit(a, seq, tick, changes, now)
    return submit(b, seq, tick, [], now)
  }
  await both(1, 0, [], 1000)
  await both(2, 128)
  await both(3, 164, [
    [129, 2],
    [164, 0],
  ])
  const changes = [
    [167, 8],
    [170, 0],
    [174, 2],
    [179, 18],
    [181, 0],
  ]
  assert.equal(
    (
      await submit(a, 4, 200, [
        [174, 2],
        [167, 8],
      ])
    ).error,
    'invalid',
  )
  assert.equal((await submit(a, 4, 200, [[174, 1024]])).error, 'invalid')
  const s = await both(4, 200, changes)
  const replay = matchState()
  const inputs = new Map([[129, 2], [164, 0], ...changes])
  let held = 0
  for (let f = 1; f <= 200; f++) {
    if (inputs.has(f)) held = inputs.get(f)
    fightStep(replay, [held, 0])
  }
  assert.equal(s.game.tick, 200)
  assert.equal(s.game.players[1].hp, 86)
  assert.deepEqual(s.game, replay)
  assert.deepEqual((await submit(a, 4, 200, changes)).game, replay)
  const ahead = await both(5, 9999999, [], 4900)
  assert.equal(ahead.game.tick, 234)
  const stalled = await submit(a, 6, 0, [], 7600)
  assert.ok(stalled.game.tick >= 306)
})

test('连续两局仅发送按键，双方收到同一个 KO 和胜负，结算前无法被下一次约战覆盖', async (t) => {
  const send = await service(t)
  const a = participant(),
    { room, self } = await send(a)
  const b = participant(room),
    peer = await send(b)
  let now = 1000
  const call = (p, cmd, args = {}) =>
    send({ room, session: p.session, op: 'duel', cmd, ...args }, 200, now)
  const { id } = await call(a, 'offer', { peer: peer.self })
  let reply = await call(b, 'accept', { id })
  const rounds = new Set()
  let seq = 0
  for (; now < 56000; now += 100) {
    if ((now - 1000) % 5000 === 0) {
      for (const p of [a, b]) await send({ ...p, room, op: 'sync', sequence: ++p.sequence }, 200, now)
    }
    const [left, right] = reply.game.players
    const held = Math.abs(right.x - left.x) > 1.06 ? (left.face > 0 ? 2 : 1) : 16
    const keys = { id, seq: ++seq, press: 0 }
    reply = await call(a, 'keys', { ...keys, held })
    if (reply.phase === 'result') break
    if (reply.game.stage === 'break') {
      assert.equal(reply.game.reason, 'KO')
      rounds.add(reply.game.round)
    }
    const remote = await call(b, 'keys', { ...keys, held: 0 })
    assert.deepEqual(remote.game, reply.game)
  }
  assert.deepEqual([...rounds], [1, 2])
  assert.equal(reply.phase, 'result')
  assert.deepEqual(reply.game.wins, [2, 0])
  assert.equal(reply.game.winner, 0)
  assert.equal((await call(a, 'offer', { peer: peer.self })).error, 'settling')
  assert.deepEqual((await call(b, 'state', { id })).game, reply.game)
  assert.equal((await call(b, 'offer', { peer: self })).phase, 'offer')
})

test('两人抢同一副驾只有一人成功，司机决定位置和漂移，第三人能看到同乘', async (t) => {
  const send = await service(t)
  const car = { ...participant(), trip: 'ab'.repeat(8), pose: [0, -90, 0, 0, 2, 0, 3, 0, 0, 0] }
  const { room, self, players } = await send(car)
  const ride = players[0].trip
  const guests = [participant(room), participant(room)]
  for (const guest of guests) await send(guest)
  const sync = (p, sequence, extras) =>
    send({ ...p, room, op: 'sync', sequence, ...extras }, 200, 1000 + sequence * 100)
  const join = { ride, pose: [1.87, -90, 0, 0, 0, 0, 4], fight: { hp: 3, punch: true } }
  await Promise.all(guests.map((p) => sync(p, 2, join)))
  const moving = [9, -12, 1, 48, 2, 0, 3, 0.37, 2, -0.75]
  const all = (await sync(car, 3, { pose: moving })).players
  const index = all.findIndex((p) => p.driver === self)
  assert.ok(index > 0)
  assert.equal(all.filter((p) => p.driver).length, 1)
  assert.equal(all[0].passenger, all[index].id)
  const guest = guests[index - 1],
    third = guests[2 - index]
  const expected = [...moving]
  expected[4] = 3
  expected[6] = 4
  for (const u of [third, guest]) {
    const reply = await sync(u, 4, join)
    assert.deepEqual(reply.players[index].pose, expected)
    assert.equal(reply.players[index].fight, null)
    assert.equal(reply.players[index].strike, null)
  }
  // An out-of-order walking heartbeat cannot drop the confirmed passenger.
  assert.equal((await sync(guest, 3, {})).players[index].driver, self)
  assert.equal((await sync(guest, 5, {})).players[0].passenger, undefined)
  await sync(car, 6, {})
  assert.equal((await sync(third, 7, join)).players[0].passenger, all[3 - index].id)
  await send({ ...car, op: 'leave', room }, 200, 1800)
  assert.ok((await sync(third, 9, join)).players.every((p) => !p.driver))
})

test('副驾拒绝跨房、远程、楼内、高速和比赛中上车，租期和重新召唤会清座', async (t) => {
  const send = await service(t)
  const car = { ...participant(), pose: [0, -90, 0, 0, 2, 0, 0, 0, 0, 0], trip: '12'.repeat(8) }
  const { room, self, players } = await send(car)
  const b = participant(room),
    c = participant(room)
  await send(b)
  await send(c)
  const ride = players[0].trip
  const foreign = participant((await send(participant())).room)
  await send(foreign)
  let n = 1
  const sync = (p, extra = {}, now = 1100) =>
    send({ ...p, op: 'sync', sequence: ++n, ...extra }, 200, now)
  const driver = (extra = {}, now) => sync({ ...car, room }, extra, now)
  const board = async (p, extra, now) => {
    const r = await sync(p, { ride, ...extra }, now)
    return r.players.find((u) => u.id === r.self).driver
  }
  assert.equal(await board(foreign), undefined)
  assert.equal(await board(b, { pose: [0, -86, 0, 0, 0] }), undefined)
  assert.equal(await board(b, { pose: [1, -90, 0, 0, 0, 4] }), undefined)
  assert.equal(await board(b, { match: { ready: true } }), undefined)
  await driver({ pose: [...car.pose, 1] })
  assert.equal(await board(b), undefined)
  assert.equal(await board(b, { deck: true }), self)
  await sync(b)
  await driver({ pose: [0, -90, 0, 10, 2, 0, 0, 0, 0, 0] })
  assert.equal(await board(b), undefined)
  await driver()
  assert.equal(await board(b), self)
  const late = 1101 + rideTimeout
  await driver({}, late)
  assert.equal(await board(c, {}, late), self)
  assert.equal(await board(b, {}, late), undefined)
  const next = await driver({ trip: '34'.repeat(8) }, late)
  assert.ok(next.players.every((p) => !p.driver && !p.passenger))
  assert.equal(await board(c, {}, late), undefined)
  assert.equal(await board(b, { ride: next.players[0].trip }, late + rideTimeout), undefined)
})

test('跑车的速度、漂移、喷气和方向独立同步，不能套用到室内或生存赛', async (t) => {
  const send = await service(t)
  const host = participant()
  const pose = [0, -90, 0.81, 52, 2, 0, 1, 0.69, 3, -1]
  const { room } = await send({ ...host, pose })
  const guest = await send(participant(room))
  assert.deepEqual(guest.players.find((p) => p.host).pose, pose)
  for (const [i, bad] of [
    [3, 52.01],
    [3, -9],
    [4, 1],
    [5, 3.84],
    [6, 99],
    [7, 1],
    [8, 4],
    [8, 0.25],
    [9, 1.1],
    [10, 2],
  ]) {
    const invalid = pose.slice()
    invalid[i] = bad
    await send({ ...participant(), pose: invalid }, 400)
  }
  await send({ ...participant(), pose: pose.slice(0, 5) }, 400)
  await send({ ...participant(), pose, match: { round: 123 } }, 400)
})

test('白鹭 · 变形保留同一副驾与桥层，非法形态及比赛内伪造被拒绝', async (t) => {
  const send = await service(t)
  const base = [0, -90, 0, 0, 2, 0, 3, 0, 0, 0]
  const car = { ...participant(), trip: 'a2'.repeat(8), pose: [...base, 0, 1] }
  const { room, players, self } = await send(car)
  const guest = participant(room)
  await send(guest)
  const ride = players[0].trip
  const seat = await send({ ...guest, op: 'sync', sequence: 2, ride, pose: [1.8, -90, 0, 0, 0, 0, 2] })
  assert.equal(seat.players[1].driver, self)
  for (const n of [1, 2, 3, 4]) {
    const pose = [...base, n % 2, n]
    const {
      players: [driver, passenger],
    } = await send({ ...car, room, op: 'sync', sequence: n + 1, pose })
    assert.equal(driver.trip, ride)
    assert.deepEqual(driver.pose, pose)
    assert.equal(passenger.driver, self)
    assert.deepEqual(passenger.pose.slice(10), pose.slice(10))
    assert.equal(passenger.pose[6], 2)
  }
  for (const extra of [
    [0, 0],
    [1, 5],
    [0, 1.5],
    [0, -1],
    [2, 2],
    [0, 2, 0],
  ]) {
    await send({ ...participant(), pose: [...base, ...extra] }, 400)
  }
  await send({ ...participant(), pose: car.pose, match: { round: 123 } }, 400)
})

test('云雀 · 只允许落地时登机，起飞后保持座位，同步高度和姿态', async (t) => {
  const send = await service(t)
  const parked = [0, -90, 0, 0, 2, 0, 3, 0, 0.58, 0, 0, 5, 5.2, 0]
  const flying = [0, -90, 0, 0, 2, 0, 3, 0.14, 1, 0.08, 0, 5, 58, 1]
  const pilot = { ...participant(), pose: flying, trip: 'a5'.repeat(8) }
  const { room, players, self } = await send(pilot)
  const visitor = participant(room)
  await send(visitor)
  const ride = players[0].trip
  const board = (sequence) =>
    send({ ...visitor, op: 'sync', sequence, ride, pose: [1.8, -90, 0, 0, 0, 0, 2] })
  const move = (sequence, pose) => send({ ...pilot, room, op: 'sync', sequence, pose })
  assert.equal((await board(2)).players[1].driver, undefined)
  const hill = [-591.515, 481.212, ...parked.slice(2, 12), 15.72, 0]
  assert.deepEqual((await send({ ...participant(), pose: hill })).players[0].pose, hill)
  await move(2, parked)
  assert.equal((await board(3)).players[1].driver, self)
  await move(3, flying)
  const {
    players: [driver, guest],
  } = await board(4)
  assert.equal(guest.driver, self)
  assert.equal(driver.trip, ride)
  assert.equal(guest.pose[4], 3)
  assert.equal(guest.pose[6], 2)
  assert.deepEqual(guest.pose.slice(7), flying.slice(7))

  for (const [i, value] of [
    [3, 47],
    [4, 0],
    [7, -0.6],
    [8, 1.01],
    [9, 0.51],
    [10, 1],
    [12, 121],
    [13, 0],
    [13, 2],
  ]) {
    const pose = flying.slice()
    pose[i] = value
    await send({ ...participant(), pose }, 400)
  }
  await send({ ...participant(), pose: flying.slice(0, 13) }, 400)
  await send({ ...participant(), pose: flying, match: { round: 123 } }, 400)
})

test('筱园五楼同步高度只允许步行且限制在楼群内', async (t) => {
  const send = await service(t)
  const a = participant()
  const first = await send({ ...a, pose: [-161, 47, 0, 0, 0, 19.82] })
  assert.equal(first.players[0].pose[5], 19.82)
  await send({ ...participant(), pose: [-161, 47, 0, 0, 0, 23.66] })
  for (const pose of [
    [-161, 47, 0, 0, 1, 19.82],
    [-161, 47, 0, 0, 0, 24.66],
    [0, -90, 0, 0, 0, 19.82],
  ])
    await send({ ...participant(), pose }, 400)
})
test('新增室内楼层按建筑高度同步，楼外及骑行时不能沿用室内高度', async (t) => {
  const send = await service(t)
  const point = (u, w) => [((u - 730) * 200) / 165, ((w - 570) * 200) / 165]
  for (const [x, z, y] of [
    [0, 34, 28.4],
    [...point(842, 366), 20.7],
    [...point(805.5, 420), 20.7],
    [...point(610, 265), 24.64],
    [...point(940, 230), 21.5],
    [...point(1033, 296), 16.2],
    [...point(640, 951), 18.58],
    [...point(810, 1391), 18.58],
    [...point(627, 1376), 18.58],
  ]) {
    const pose = [x, z, 0, 0, 0, y]
    const frame = await send({ ...participant(), pose })
    assert.deepEqual(frame.players[0].pose, pose)
    await send({ ...participant(), pose: [x, z, 0, 0, 0, y + 16] }, 400)
    await send({ ...participant(), pose: [x, z, 0, 0, 1, y] }, 400)
  }
  for (const [x, z] of [
    [0, 80],
    [50, 35],
    point(615, 951),
    point(940, 270),
    point(751, 1444),
    point(840, 420),
  ])
    await send({ ...participant(), pose: [x, z, 0, 0, 0, 18.58] }, 400)
})
test('创建、独立邀请、凭证隔离、成员上限、释放座位', async (t) => {
  const send = await service(t)
  const a = participant()
  const first = await send(a)
  assert.match(first.room, inviteFormat)
  assert.equal(first.players.length, 1)
  assert.equal(first.players[0].host, true)
  const b = participant(first.room)
  const second = await send(b)
  assert.equal(second.players.length, 2)
  assert.equal(second.players[1].seat, 1)
  assert.notEqual(first.self, second.self)
  assert.equal((await send(b)).players.length, 2)
  assert.equal((await send(participant())).players.length, 1)
  assert.equal((await send({ ...b, op: 'close' }, 403)).error, 'denied')
  await send({ ...b, op: 'sync', session: freshToken() }, 409)
  const invalid = await send(participant(freshToken()), 410)
  assert.ok(!invalid.players)
  for (let i = 2; i < seats.length; i++) await send(participant(first.room))
  assert.equal((await send(participant(first.room), 409)).error, 'full')
  await send({ ...b, op: 'leave' })
  assert.equal((await send(participant(first.room))).players.at(1).seat, 1)
  await send({ ...a, op: 'close', room: first.room })
  await send(b, 410)
})
test('位置同步、称呼、拒绝乱序、离线清理、重连与过期', async (t) => {
  const send = await service(t)
  const host = participant()
  const { room } = await send(host)
  const b = participant(room)
  await send(b)
  const pose = [-370, 578, 2.13, 4, 0]
  const sync = { ...b, op: 'sync', sequence: 3, pose, nickname: '同学8' }
  await send(sync, 200, 1200)
  await send({ ...b, op: 'sync', sequence: 2 }, 200, 1400)
  const hostSync = { ...host, op: 'sync', room, sequence: 2 }
  const result = await send(hostSync, 200, 3100)
  assert.deepEqual(result.players[1].pose, pose)
  assert.equal(result.players[1].name, '同学8')
  assert.equal((await send({ ...hostSync, sequence: 3 }, 200, silence + 2000)).players.length, 1)
  assert.equal((await send({ ...sync, sequence: 4 }, 409, silence + 2100)).error, 'rejoin')
  assert.equal((await send(b, 200, silence + 2500)).players.length, 2)
  await send(b, 410, 1000 + lifetime)
  await send(participant(), 200, 2000 + lifetime)
  await send(hostSync, 410, 3000 + lifetime)
})
test('同楼不同层的步行位置向下兼容五项坐标', async (t) => {
  const send = await service(t)
  const a = participant()
  const { room } = await send(a)
  const pose = [-172.18, 743.51, 2.13, 4, 0, 9.45]
  const b = { ...participant(room), pose }
  await send(b)
  const result = await send({ ...a, op: 'sync', room, sequence: 2 })
  assert.deepEqual(result.players[1].pose, pose)
  assert.deepEqual(result.players[0].pose, a.pose)
})
test('拒绝跨站、超长、异常坐标和标签注入', async (t) => {
  const send = await service(t)
  const a = participant()
  await send(a, 403, 1000, 'https://other.example')
  for (const bad of [
    { session: 'x' },
    { nickname: '<b>foo' },
    { nickname: 'X'.repeat(2000) },
    { sequence: 1.2 },
    { pose: [0, 0, NaN, 0, 0] },
    { pose: [0, 0, 0, 99, 1] },
    { pose: [0, 1, 0, 0, 2] },
    { pose: [0, 1, 0, 0, 1, 4.95] },
    { pose: [0, 1, 0, 0, 0, 50] },
    { pose: [2e8, 0, 0, 0, 0] },
    { op: 'list' },
  ])
    await send({ ...a, ...bad }, 400)
})

async function yellowRoom(t) {
  const send = await service(t)
  const a = participant()
  a.room = (await send(a)).room
  const b = participant(a.room)
  await send(b)
  const sync = (p, yellow, now) => send({ ...p, op: 'sync', sequence: ++p.sequence, yellow }, 200, now)
  const read = async (p, cmd, at = 'home', now) => {
    const action = cmd ? { key: 'r' + p.sequence, ...cmd } : undefined
    const yellow = { at, rev: -1, action }
    const result = (await sync(p, yellow, now)).yellow
    return result.ack === 'retry' ? (await sync(p, yellow, now)).yellow : result
  }
  return { a, b, send, sync, read }
}
test('黄屋 · 自愿入卷、并发记录、断线补取、旁批隔离和重复投递', async (t) => {
  const { a, b, send, sync, read } = await yellowRoom(t)
  const c = participant(a.room)
  await send(c)
  const first = await read(a)
  assert.equal(first.group.length, 1)
  assert.equal((await read(b)).group.length, 2)
  const record = (part) => ({ op: 'record', part, data: [] })
  const results = await Promise.all([read(a, record('door')), read(b, record('bed'))])
  assert.deepEqual(
    results.map((r) => r.ack),
    ['ok', 'ok'],
  )
  const note = { op: 'note', key: 'post1', part: 'stub', data: '听'.repeat(56) }
  const filed = await read(b, note)
  assert.deepEqual(filed.board.answers, { door: [], bed: [] })
  assert.equal(filed.board.notes.length, 1)
  const replay = await send({
    ...b,
    op: 'sync',
    sequence: b.sequence,
    yellow: { at: 'home', rev: -1, action: note },
  })
  assert.equal(replay.yellow.ack, 'ok')
  assert.deepEqual(replay.yellow.board, filed.board)
  assert.deepEqual((await read(b, note)).board, filed.board)
  assert.equal((await sync(a, { at: 'bed', rev: filed.board.rev })).yellow.board, undefined)
  assert.equal((await sync(c)).yellow, undefined)
  assert.equal((await sync(c, { at: 'x', rev: -1 })).yellow, undefined)
  assert.equal((await read(a)).group.length, 2)
  const d = participant()
  d.room = (await send(d)).room
  assert.deepEqual((await read(d)).board.notes, [])
  for (const cmd of [
    { op: 'note', part: 'print', data: '尚未开卷' },
    { op: 'note', part: 'stub', data: '<br>' },
    { op: 'note', part: 'stub', data: 'x'.repeat(57) },
    record('__proto__'),
    record('exit'),
    record('press'),
    { op: 'record', part: 'shutter', data: [true, [2, 0, 3, 1]] },
    { op: 'record', part: 'lamp', data: [1, 38] },
    { op: 'listen' },
    { op: 'sign', draft: 1 },
  ]) {
    const reply = await read(a, cmd)
    assert.equal(reply.ack, 'invalid')
    assert.deepEqual(reply.board, filed.board)
  }
  // A stale position packet cannot add a record to the current manuscript.
  const old = await send({
    ...a,
    op: 'sync',
    sequence: a.sequence - 1,
    yellow: { at: 'bed', rev: -1, action: { key: 'late', op: 'note', part: 'stub', data: '晚到' } },
  })
  assert.equal(old.yellow.ack, 'invalid')
  await sync(b)
  assert.equal((await read(a)).group.length, 1)
  const later = 1000 + silence + 1
  const reader = participant(a.room)
  await send(reader, 200, later)
  const reopened = await read(reader, undefined, 'home', later + 1)
  assert.equal(reopened.group.length, 1)
  assert.deepEqual(reopened.board, filed.board)
  await send(
    { ...reader, op: 'sync', sequence: ++reader.sequence, yellow: { at: 'home' } },
    410,
    1000 + lifetime + 1,
  )
})
test('黄屋 · 各处听音按站位合并，落款绑定清样，退出的人不阻塞付印', async (t) => {
  const { a, b, sync, read } = await yellowRoom(t)
  const record = (part, data) => read(a, { op: 'record', part, data })
  await read(b)
  const steps = {
    door: [],
    bed: [],
    lamp: [1, 37],
    shutter: [true, [2, 0, 3, 1]],
    plate: [true, [0, 0, 0, 0], 3],
    survey: [15, 10],
    trail: [[2, 0, 5, 3]],
    dust: [9, 1],
    stone: [255],
    table: [0, 1, 0],
    proof: [[1, 2, 0]],
    copy: [2, false, 1],
  }
  for (const [part, data] of Object.entries(steps))
    assert.equal((await record(part, data)).ack, 'ok', part)
  assert.equal((await read(a, { op: 'listen' }, 'press')).ack, 'invalid')
  await read(b, undefined, 'ear2')
  const chorus = (await read(a, { op: 'chorus' }, 'ear0')).board
  assert.equal(chorus.heard, 5)
  assert.deepEqual(Object.values(chorus.broadcast.heard).sort(), [0, 2])
  assert.equal((await record('sound', [[1, 2]])).ack, 'invalid')
  assert.equal((await read(b, { op: 'listen' }, 'ear1')).board.heard, 7)
  assert.equal((await record('sound', [[1, 2]])).ack, 'ok')
  assert.equal((await record('watch', [[1, 3]])).ack, 'ok')
  const lines = ['palm', 'trace', 'left', 'bolt', 'fall', 'ceiling']
  const data = [lines, [1, -1, -1, 3, -1, -1], ['trace', 'fall']]
  const submit = { op: 'draft', draft: 0, data }
  assert.equal((await read(a, { ...submit, data: [lines, [1], []] })).ack, 'invalid')
  const draft = (await read(a, submit)).board.draft.id
  assert.equal((await read(b, submit)).ack, 'changed')
  const rewrite = (await read(a, { ...submit, draft })).board.draft
  assert.notEqual(rewrite.id, draft)
  const stale = await read(b, { op: 'sign', draft })
  assert.equal(stale.ack, 'changed')
  assert.equal(stale.board.answers.press, undefined)
  assert.equal(stale.board.draft.votes.length, 1)
  await sync(b)
  const final = await read(a, { op: 'sign', draft: rewrite.id })
  assert.deepEqual(final.board.answers.press, data)
  assert.equal((await read(b, submit)).ack, 'finished')
})
test('纸影调查只接受有效成员的新进度，可并行合并，跨房间不互通', async (t) => {
  const send = await service(t)
  const a = participant(),
    first = await send(a),
    room = first.room
  const b = participant(room)
  assert.equal(first.theatre, 0)
  await send(b)
  const sync = (p, theatre, sequence = 2) => ({ ...p, room, op: 'sync', theatre, sequence })
  assert.equal((await send(sync(a, 7))).theatre, 7)
  assert.equal((await send(sync(b, 11))).theatre, 15)
  assert.equal((await send(sync(a, 1023))).theatre, 15)
  await send(sync(participant(room), 1023), 409)
  await send(sync(b, 512, 3), 400)
  await send(sync(b, 15.1, 3), 400)
  assert.equal((await send(participant(room))).theatre, 15)
  assert.equal((await send(participant())).theatre, 0)
  assert.equal((await send(sync(b, 1023, 4))).theatre, 1023)
  await send(sync(a, 1023, 7), 409, 1001 + silence)
  assert.equal((await send(participant(room), 200, 1001 + silence)).theatre, 1023)
})

test('漫游出拳冷却、非战斗界面隔离及骑行保护', async (t) => {
  const send = await service(t)
  const a = participant(),
    { room } = await send(a),
    b = participant(room)
  await send(b)
  const sync = async (user, sequence, fight, time, ride = 0) =>
    (await send({ ...user, op: 'sync', room, sequence, fight, pose: [0, -90, 0, 0, ride] }, 200, time))
      .players[0]
  const on = { hp: 3 },
    punch = { ...on, punch: true }
  await sync(a, 2, punch, 1100)
  assert.equal((await sync(b, 2, null, 1200)).strike, null)
  await sync(b, 3, on, 1800)
  await sync(a, 3, { ...punch, form: 3 }, 1900)
  assert.equal((await sync(b, 4, on, 1920)).fight.form, 3)
  await sync(a, 4, { ...punch, form: 9 }, 1950)
  const other = await sync(b, 5, on, 2000)
  assert.equal(other.strike.at, 1900)
  assert.equal(other.fight.form, undefined)
  await sync(a, 5, null, 2010)
  assert.equal((await sync(b, 6, on, 2020)).strike, null)
  await sync(a, 6, punch, 2500, 1)
  assert.equal((await sync(b, 7, on, 2600)).fight, null)
})

test('原地交手固定出招瞬间的位置和招式，格挡回执只携带结果，超时不重播', async (t) => {
  const send = await service(t)
  const a = participant(),
    { room } = await send(a),
    b = participant(room)
  const { self: target } = await send(b)
  const pose = [0, -90, 0, 0, 0]
  const atPose = [0, -91, 0.15, 0, 0]
  const sync = (user, sequence, fight, now) =>
    send({ ...user, op: 'sync', room, sequence, pose, fight: { hp: 3, ...fight } }, 200, now)
  await sync(b, 2, {}, 1100)
  const { self: to } = await sync(a, 2, { punch: true, atPose, target, form: 4 }, 1200)
  await sync(a, 3, { action: 'block', form: 5 }, 1500)
  const [other] = (await sync(b, 3, {}, 1860)).players
  assert.equal(other.fight.action, 'block')
  assert.deepEqual(other.strike, { at: 1200, seq: 2, pose: atPose, form: 4, target, gear: 'hand' })
  const receipt = { to, at: 1200, result: 'block' }
  const observed = await sync(b, 4, { receipt: { ...receipt, damage: 1000 } }, 1900)
  assert.deepEqual(observed.players[1].fight.receipt, receipt)
  assert.equal((await sync(b, 5, {}, 3200)).players[0].strike.at, 1200)
  assert.equal((await sync(b, 6, {}, 3700)).players[0].strike, null)
  const [again] = (
    await sync(
      a,
      4,
      {
        punch: true,
        form: 9,
        action: 'super',
        atPose: [0, -10, 0, 0, 0],
        receipt: { ...receipt, result: 'bad' },
      },
      3800,
    )
  ).players
  assert.deepEqual(again.strike, { at: 3800, seq: 4, pose, gear: 'hand' })
  assert.deepEqual(again.fight, { hp: 3, action: null })
})

test('大逃杀仅队长能开局，随机分配、缩圈、淘汰、观战和结算', async (t) => {
  const send = await service(t)
  const a = participant(),
    { room } = await send(a),
    b = participant(room),
    c = participant(room)
  await send(b)
  await send(c)
  let seq = 1,
    now = 1100
  const sync = (u, match, pose = [0, -90, 0, 0, 0]) =>
    send({ ...u, room, op: 'sync', sequence: ++seq, match, pose }, 200, now++)
  const ready = { ready: true },
    start = { ...ready, start: true }
  assert.equal((await sync(a, start)).match.round, 0)
  await sync(b, ready)
  assert.equal((await sync(c, start)).match.round, 0)
  const game = await sync(a, start)
  const round = game.match.round
  assert.ok(round)
  const slots = [
    game.match.spawn,
    (await sync(b, { round })).match.spawn,
    (await sync(c, { round })).match.spawn,
  ]
  assert.equal(new Set(slots).size, 3)
  assert.ok(slots.every((i) => i >= 0 && i < 12 && i !== 2))
  const late = participant(room)
  assert.equal((await send(late, 200, now)).players.at(-1).playing, false)
  for (let i = 0; i < 17; i++) {
    now += 10000
    await sync(a, { round })
    await sync(b, { round })
    await sync(c, { round })
  }
  const far = [0, 1000, 0, 0, 0]
  const burn = await sync(b, { round }, far)
  assert.ok(
    burn.match.phase === 'shrink' &&
      burn.match.radius > 966 &&
      burn.match.radius < 970 &&
      burn.match.health === 150,
  )
  now += 2200
  assert.equal((await sync(b, { round })).match.exposure, 0)
  await sync(b, { round }, far)
  now += 4998
  assert.equal((await sync(b, { round }, far)).match.health, 150)
  assert.equal((await sync(b, { round }, far)).match.health, 144)
  now += 10100
  assert.equal((await sync(b, { round }, far)).match.health, 132)
  for (let i = 0; i < 10; i++) {
    await sync(a, { round })
    await sync(c, { round })
    now += 10000
    await sync(b, { round }, far)
  }
  await sync(a, { round })
  await sync(c, { round })
  now += 10000
  const ghost = await sync(b, { round }, far)
  assert.ok(ghost.players[1].ghost)
  assert.ok((await sync(b, { round })).players[1].ghost)
  const end = await sync(c, { round, out: true })
  assert.equal(end.match.round, 0)
  assert.equal(end.match.winner, game.self)
})

test('物资距离、唯一归属、装备、受击去重、治疗上限和车辆', async (t) => {
  const send = await service(t)
  const a = participant(),
    { room } = await send(a),
    b = participant(room)
  await send(b)
  let seq = 1
  const sync = (u, match, pose = [0, -90, 0, 0, 0]) =>
    send({ ...u, room, op: 'sync', sequence: ++seq, match, pose }, 200, 1100 + seq)
  await sync(a, { ready: true })
  await sync(b, { ready: true })
  const {
    match: { round },
  } = await sync(a, { ready: true, start: true })
  const item = (kind) => supplies.find((p) => kindAt(p.id, round) === kind)
  const take = async (u, kind) => {
    const { x, z, id } = item(kind)
    return (await sync(u, { round, pick: id }, [x, z, 0, 0, 0])).match
  }
  assert.deepEqual((await sync(a, { round, pick: item('kit').id })).match.taken, [])
  const indoor = supplies.find((p) => p.floor === 2 && kindAt(p.id, round) === 'kit')
  const below = [indoor.x, indoor.z, 0, 0, 0, indoor.level - 4]
  assert.equal((await sync(b, { round, pick: indoor.id }, below)).match.kits, 0)
  assert.equal((await take(a, 'kit')).kits, 1)
  assert.equal((await take(b, 'kit')).kits, 0)
  assert.equal(
    (await sync(b, { round, pick: indoor.id }, [...below.slice(0, 5), indoor.level])).match.kits,
    1,
  )
  assert.equal((await take(a, 'glove')).gear, 'glove')
  assert.equal((await take(a, 'spark')).gear, 'spark')
  assert.equal((await take(a, 'bike')).scooter, true)
  assert.equal((await sync(a, { round, heal: true })).match.kits, 1)
  assert.equal((await sync(a, { round, wounds: 24 })).match.health, 126)
  const healed = (await sync(a, { round, wounds: 24, heal: true })).match
  assert.equal(healed.health, 150)
  assert.equal(healed.kits, 0)
  assert.equal((await sync(a, { round, wounds: 38 })).match.health, 136)
  assert.equal((await sync(b, { round, wounds: 65, heal: true })).match.health, 130)
})

test('仅队长可暂停，期间冻结比赛时钟、圈伤、拾取和位移，恢复后接续计时', async (t) => {
  const send = await service(t)
  const a = participant(),
    { room } = await send(a),
    b = participant(room)
  await send(b)
  let seq = 1
  const sync = (u, now, match, pose = [0, -90, 0, 0, 0]) =>
    send({ ...u, room, op: 'sync', sequence: ++seq, match, pose }, 200, now)
  await sync(a, 1050, { ready: true })
  await sync(b, 1100, { ready: true })
  const {
    match: { round },
  } = await sync(a, 1200, { ready: true, start: true })
  const far = [0, 1200, 0, 0, 0]
  assert.equal((await sync(b, 1300, { round, pause: true }, far)).match.paused, false)
  const pause = await sync(a, 2300, { round, pause: true })
  assert.ok(pause.match.paused)
  const p = supplies[0]
  const locked = await sync(b, 12000, { round, pause: false, wounds: 50, pick: 0 }, [p.x, p.z, 0, 0, 0])
  assert.ok(locked.match.paused)
  assert.deepEqual(locked.players[1].pose, far)
  assert.equal(locked.match.elapsed, pause.match.elapsed)
  assert.equal(locked.match.exposure, 1000)
  assert.equal(locked.match.health, 150)
  assert.deepEqual(locked.match.taken, [])
  const resume = await sync(a, 13000, { round, pause: false })
  assert.equal(resume.match.paused, false)
  assert.equal(resume.match.elapsed, pause.match.elapsed)
  assert.equal((await sync(b, 16999, { round }, far)).match.health, 150)
  assert.equal((await sync(b, 17000, { round }, far)).match.health, 144)
})

test('六段缩圈的等待、匀速收缩、边界安全与最终闭圈一致', () => {
  let from = 1160,
    previous = 0
  for (const [i, [start, end, target]] of [
    [120, 240, 700],
    [285, 375, 400],
    [405, 465, 200],
    [495, 540, 80],
    [565, 600, 25],
    [620, 650, 0],
  ].entries()) {
    const wait = zoneAt(previous * 1000)
    assert.equal(wait.phase, 'wait')
    assert.equal(wait.stage, i + 1)
    assert.equal(wait.nextRadius, target)
    assert.equal(wait.remaining, (start - previous) * 1000)
    assert.equal(zoneAt(start * 1000 - 1).radius, from)
    const mid = (start + end) * 500
    assert.equal(zoneAt(mid).phase, 'shrink')
    assert.equal(zoneAt(mid).radius, (from + target) / 2)
    assert.ok((from - target) / (end - start) < 4)
    assert.equal(zoneArrival(from), start * 1000 + 1)
    assert.equal(zoneArrival((from + target) / 2), mid + 1)
    assert.equal(zoneAt(end * 1000).radius, target)
    previous = end
    from = target
  }
  assert.equal(zoneArrival(0), 650000)
  assert.equal(zoneAt(650000).phase, 'closed')
  assert.equal(zoneAt(700000).radius, 0)
})

import { puzzleFor, replay } from '../src/nightPuzzles.js'
import { solve } from './nightPuzzleMoves.js'
test('五种调查谜题可解且拒绝空操作、越界和错误答案', () => {
  for (const game of ['card', 'panel', 'echo', 'radio', 'key'])
    for (let i = 1; i < 60; i++) {
      const p = puzzleFor(1770000000000 + i, { game, i })
      assert.ok(!replay(p, [])?.solved)
      assert.equal(replay(p, [9]), null)
      const moves = solve(p)
      assert.ok(replay(p, moves)?.solved)
      assert.ok(!replay(p, moves.slice(0, -1))?.solved)
    }
})
import { routeFor, deadline, encounterSites, inReach } from '../src/nightRules.js'

test('校园异闻录 · 同局同路线，室内外混合，起点、三条线索与出口彼此分散', () => {
  const sites = new Set()
  for (let seed = 0; seed < 1000; seed++) {
    const round = 1797722662000 + seed
    const route = routeFor(round)
    assert.deepEqual(route, routeFor(round))
    const clues = route.slice(1, 4)
    assert.equal(new Set(clues.map(p => p.game)).size, 3)
    assert.ok(clues.some(p => p.level > 0) && clues.some(p => !p.level))
    for (const p of route) {
      for (const q of route.slice(p.i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) >= 180)
      assert.ok(inReach(p, [p.x, p.z, 0, 0, 0, p.level]))
      if (p.game) {
        sites.add(p.name)
        assert.ok(p.story)
        if (p.level) assert.ok(!inReach(p, [p.x, p.z, 0, 0, 0, 0]))
      }
    }
  }
  assert.equal(sites.size, 12)
})

test('校园异闻录 · 室内小空间向内寻找空位，无有效落点就延后', () => {
  const sites = encounterSites(0, 0, 0, 1, 3, true, (x, z) => Math.hypot(x, z) > 8)
  assert.equal(sites.length, 1)
  assert.equal(encounterSites(0, 0, 0, 1, 3, false, () => false).length, 3)
  assert.ok(sites.every(p => Math.hypot(p.x, p.z) >= 5 && Math.hypot(p.x, p.z) <= 8))
  assert.deepEqual(encounterSites(0, 0, 0, 3, 1, false, () => true), [])
})

test('逃亡需队长启动，进度共享，禁止远程调查或提前逃离，逃出者观战', async (t) => {
  const send = await service(t)
  const a = participant()
  a.room = (await send(a)).room
  const b = participant(a.room)
  await send(b)
  let now = 1100
  function sync(p, cmd = {}, point) {
    const pose = point ? [point.x, point.z, 0, 0, 0, point.level] : p.pose
    return send(
      { ...p, pose, op: 'sync', sequence: ++p.sequence, match: { night: true, ...cmd } },
      200,
      now++,
    )
  }
  await sync(a, { ready: true })
  assert.equal((await sync(b, { ready: true, start: true })).match.round, 0)
  const {
    match: { round },
  } = await sync(a, { ready: true, start: true })
  assert.ok(round)
  const r = routeFor(round)
  const duringNight = await sync(a, { round })
  assert.ok(duringNight.players.filter((p) => p.playing).every((p) => p.pose[4] === 0))
  assert.equal((await sync(a, { round, clue: 1 }, r[1])).match.night.done, 0)
  assert.equal((await sync(a, { round, clue: 0 })).match.night.done, 0)
  assert.equal((await sync(a, { round, clue: 0 }, r[0])).match.night.done, 1)
  assert.equal((await sync(b, { round, clue: 4 }, r[4])).match.night.escaped, 0)
  await sync(a, { round, pause: true })
  assert.equal((await sync(b, { round, clue: 1 }, r[1])).match.night.done, 1)
  await sync(a, { round, pause: false })
  assert.equal((await sync(a, { round, clue: 1 }, r[1])).match.night.done, 1)
  for (let i = 1; i < 3; i++)
    await sync(i === 2 ? b : a, { round, clue: i, inputs: solve(puzzleFor(round, r[i])) }, r[i])
  const outage = (await sync(a, { round, relay: -1 })).match
  assert.equal(outageLeft(outage.night, outage.elapsed), 30)
  assert.equal(outageLeft(outage.night, outage.elapsed + 30000), 0)
  const line = relayLine(round)
  assert.equal(outage.night.caller, duringNight.players.find((p) => p.id === duringNight.self).seat)
  assert.ok(!(await sync(a, { round, relay: line })).match.night.powerBack)
  assert.ok(!(await sync(b, { round, relay: (line + 1) % 3 })).match.night.powerBack)
  await sync(a, { round, pause: true })
  assert.ok(!(await sync(b, { round, relay: line })).match.night.powerBack)
  await sync(a, { round, pause: false })
  assert.equal((await sync(b, { round, relay: line })).match.night.powerBack, 1)
  await sync(a, { round, clue: 3, inputs: solve(puzzleFor(round, r[3])) }, r[3])
  const escaped = await sync(b, { round, clue: 4 }, r[4])
  assert.equal(escaped.match.night.escaped, 1)
  assert.ok(escaped.players.find((p) => p.id === escaped.self).ghost)
  assert.equal((await sync(b, { round, clue: 4 }, r[4])).match.night.escaped, 1)
  const end = await sync(a, { round, wounds: 105 })
  assert.equal(end.match.round, 0)
  assert.equal(end.match.night.escaped, 1)
})
test('单人逃亡按房间时间结束，不受毒圈伤害', async (t) => {
  const send = await service(t)
  const a = participant()
  a.room = (await send(a)).room
  const sync = (now, match) =>
    send({ ...a, op: 'sync', sequence: ++a.sequence, match: { night: true, ...match } }, 200, now)
  const {
    match: { round },
  } = await sync(2000, { ready: true, start: true })
  assert.equal(round, 2000)
  for (let ms = 20000; ms < deadline; ms += 20000) {
    const { match } = await sync(ms + round, { round })
    assert.equal(match.health, 100)
    assert.equal(match.round, round)
  }
  assert.equal((await sync(round + deadline, { round })).match.round, 0)
})
test('倒地后只允许同层近距离救援一次，保留已结算伤害', async (t) => {
  const send = await service(t)
  const a = participant()
  a.room = (await send(a)).room
  const b = participant(a.room)
  await send(b)
  let now = 1200
  const sync = (p, cmd, x = 0) =>
    send(
      {
        ...p,
        op: 'sync',
        sequence: ++p.sequence,
        pose: [x, 0, 0, 0, 0],
        match: { night: true, ...cmd },
      },
      200,
      now++,
    )
  await sync(a, { ready: true })
  await sync(b, { ready: true })
  const {
    match: { round },
  } = await sync(a, { ready: true, start: true })
  const hit = await sync(b, { round, wounds: 105 })
  const patient = hit.players.find((p) => p.id === hit.self)
  assert.equal(patient.down, true)
  assert.equal((await sync(a, { round, rescue: patient.seat }, 12)).match.kits, 1)
  assert.equal((await sync(a, { round, rescue: patient.seat })).match.kits, 0)
  assert.equal((await sync(b, { round, wounds: 105 })).match.health, 50)
  assert.equal(
    (await sync(b, { round, wounds: 175 })).players.find((p) => p.id === hit.self).ghost,
    true,
  )
})

import { clearLine, attackReady, encounterExpired, pursuitSpeed, encounterGrace, attackReach, impostorReach, impostorReveal, indoorPace } from '../src/nightRules.js'
test('鬼怪需要先现身，扑击中断和掉帧都不能跳过预警', () => {
  const m = { seen: 0, windup: 0 }
  for (let i = 0; i < 200; i++) assert.equal(attackReady(m, false, true, 0.1), false)
  assert.equal(attackReady(m, true, true, 10), false)
  for (let i = 0; i < 17; i++) assert.equal(attackReady(m, true, true, 0.1), false)
  assert.equal(attackReady(m, false, true, 0.1), false)
  assert.equal(m.windup, 0)
  for (let i = 0; i < 4; i++) assert.equal(attackReady(m, true, true, 0.1), false)
  assert.equal(attackReady(m, true, true, 0.1), true)
  assert.equal(attackReady(m, true, false, 0.1), false)
})
test('隔墙无法扑击，其他楼层的墙不阻挡视线', () => {
  const a = { x: -3, y: 1, z: 0 },
    b = { x: 3, y: 1, z: 0 }
  const wall = { x: 0.13, z: 0, w: 0.01, d: 2, c: Math.SQRT1_2, s: Math.SQRT1_2, base: 0, h: 3 }
  assert.equal(clearLine(a, b, [wall]), false)
  assert.equal(clearLine(a, b, [{ ...wall, base: 4, h: 7 }]), true)
  assert.equal(clearLine(a, b, [{ ...wall, z: 5 }]), true)
})
test('刷新保持座位和序号，退出即交接，原房主不能再解散', async (t) => {
  const send = await service(t)
  const a = participant()
  const first = await send(a)
  a.room = first.room
  const b = participant(a.room)
  const second = await send(b)
  await send({ ...a, op: 'sync', sequence: 54 })
  const refreshed = await send({ ...a, op: 'join' })
  assert.equal(refreshed.self, first.self)
  assert.equal(refreshed.sequence, 54)
  assert.equal(refreshed.players.length, 2)
  assert.equal(refreshed.players.find((p) => p.host).id, first.self)
  await send({ ...a, op: 'leave' })
  await send({ ...a, op: 'close' }, 403)
  const joined = await send({ ...a, op: 'join' })
  assert.equal(joined.players.find((p) => p.host).id, second.self)
  const start = await send({
    ...b,
    op: 'sync',
    sequence: 2,
    match: { night: true, ready: true, start: true },
  })
  assert.ok(start.match.round)
  await send({ ...b, op: 'close' })
})
test('超时由在线成员接任，空房间重进后仍可开局', async (t) => {
  const send = await service(t)
  const a = participant()
  a.room = (await send(a)).room
  const b = participant(a.room)
  await send(b, 200, 5000)
  const reply = await send({ ...b, op: 'sync', sequence: 2 }, 200, silence + 1001)
  assert.equal(reply.players.length, 1)
  assert.ok(reply.players[0].host)
  await send({ ...a, op: 'close' }, 403, silence + 1002)
  await send({ ...b, op: 'leave' }, 200, silence + 1003)
  const reopened = await send(participant(a.room), 200, silence + 1004)
  assert.ok(reopened.players[0].host)
})

test('筱园桌球校验房间、位置、轮次和重复出杆，旁观者只读，离席重置', async (t) => {
  const send = await service(t)
  const pose = [-223.394, 107.152, 0, 0, 0]
  const host = participant()
  const { room } = await send(host)
  const guest = { ...participant(room), pose }
  const visitor = { ...participant(room), pose }
  await send(guest)
  await send(visitor)
  const act = (u, action, rev, input) =>
    send({ op: 'pool', room, session: u.session, action, rev, ...input })
  assert.equal((await act(host, 'sit', 0)).error, 'venue')
  await send({ ...host, room, op: 'sync', sequence: 2, pose })
  assert.equal((await act(host, 'sit', 0)).table.me, 0)
  const joined = (await act(guest, 'sit', 1)).table
  assert.equal(joined.phase, 'play')
  assert.equal(joined.seats[0].id, undefined)
  assert.equal((await act(visitor, 'sit', 2)).error, 'illegal')
  const input = { angle: 0, power: 0.08, spin: 0, game: { winner: 1 }, balls: [], turn: 1 }
  for (const u of [visitor, guest]) assert.equal((await act(u, 'shoot', 2, input)).error, 'illegal')
  const a = (await act(host, 'shoot', 2, input)).table
  assert.equal(a.game.winner, -1)
  assert.equal(a.game.hand, true)
  assert.equal(a.game.turn, 1)
  assert.equal(a.game.balls.length, 16)
  assert.equal((await act(host, 'shoot', 2, input)).error, 'stale')
  assert.equal((await act(guest, 'shoot', 3, input)).error, 'illegal')
  const shot = { ...input, cue: { x: 320, y: 250 }, power: 1 }
  const b = (await act(guest, 'shoot', 3, shot)).table
  assert.equal(b.game.shots, 2)
  assert.deepEqual((await act(visitor)).table.game, b.game)
  assert.equal((await act(visitor)).table.me, -1)
  await send({ ...guest, op: 'sync', sequence: 2, pose: host.pose })
  const left = (await act(host)).table
  assert.equal(left.phase, 'lobby')
  assert.equal(left.game, null)
  assert.equal(left.seats.length, 1)
  assert.equal((await act(host, 'leave', left.rev)).table.seats.length, 0)
})

test('场外禁止加入牌桌和发起球赛，德州响应只给玩家本人的底牌', async (t) => {
  const send = await service(t)
  const a = participant(),
    { room } = await send(a),
    b = participant(room),
    peer = (await send(b)).self
  const play = (u, op, action, rev) => send({ op, room, session: u.session, action, rev })
  for (const op of ['poker', 'mahjong']) assert.equal((await play(a, op, 'sit', 0)).error, 'venue')
  assert.equal(
    (await send({ op: 'duel', room, session: a.session, peer, cmd: 'offer', sport: 'football' })).error,
    'venue',
  )
  for (const u of [a, b])
    await send({ ...u, room, op: 'sync', sequence: 2, pose: [-84.501, 900.688, 0, 0, 0, 9.45] })
  await play(a, 'poker', 'sit', 0)
  await play(b, 'poker', 'sit', 1)
  const { table } = await play(a, 'poker', 'start', 2)
  assert.equal(table.seats[0].cards.length, 2)
  assert.equal(table.seats[1].cards, undefined)
  assert.equal(table.deck, undefined)
  assert.equal((await play(a, 'poker', 'call', 2)).error, 'stale')
  assert.equal((await play(a, 'mahjong', 'sit', 0)).error, 'venue')
})
test('每局七辆电动车，远程空射扣弹，冷却内不重复扣弹，最后一发保留武器判定', async (t) => {
  const send = await service(t)
  const a = participant(),
    { room } = await send(a),
    b = participant(room)
  await send(b)
  let sequence = 1,
    now = 1500
  const sync = (u, match, pose = [0, -90, 0, 0, 0], punch = false) =>
    send(
      { ...u, room, op: 'sync', sequence: ++sequence, match, pose, fight: { hp: 100, punch } },
      200,
      now,
    )
  await sync(a, { ready: true })
  await sync(b, { ready: true })
  const {
    match: { round },
  } = await sync(a, { ready: true, start: true })
  assert.equal(supplies.filter((p) => kindAt(p.id, round) === 'bike').length, 7)
  for (const [gear, count] of [
    ['sniper', 5],
    ['spark', 12],
  ]) {
    const p = supplies.find((p) => kindAt(p.id, round) === gear)
    assert.equal((await sync(a, { round, pick: p.id }, [p.x, p.z, 0, 0, 0])).match.ammo, count)
    for (let left = count - 1; left >= 0; left--) {
      now += gear === 'sniper' ? 1300 : 450
      const r = await sync(a, { round }, undefined, true)
      assert.equal(r.match.ammo, left)
      assert.equal(r.match.gear, left ? gear : 'hand')
      assert.equal(r.players[0].strike.gear, gear)
      if (left) assert.equal((await sync(a, { round }, undefined, true)).match.ammo, left)
    }
  }
})

test('双武器独立弹药，切换、满槽替换、最后一发和瞄准方向同步', async (t) => {
  const send = await service(t)
  const a = participant(),
    { room } = await send(a),
    b = participant(room)
  await send(b)
  let sequence = 1,
    now = 1500
  const sync = (u, match, pose = [0, -90, 0, 0, 0], aim, input) =>
    send(
      {
        ...u,
        room,
        op: 'sync',
        sequence: ++sequence,
        match,
        pose,
        fight: { hp: 100, punch: !!aim, aim, ...input },
      },
      200,
      now,
    )
  await sync(a, { ready: true })
  await sync(b, { ready: true })
  const {
    match: { round },
  } = await sync(a, { ready: true, start: true })
  const take = async (kind) => {
    const p = supplies.find((p) => kindAt(p.id, round) === kind)
    return (await sync(a, { round, pick: p.id }, [p.x, p.z, 0, 0, 0])).match
  }
  const slot = async (slot) => (await sync(a, { round, slot })).match
  const shot = async (input) => {
    now += 1300
    return sync(a, { round }, undefined, [1.1, -0.15], input)
  }
  assert.equal((await take('sniper')).slot, 1)
  assert.equal((await slot(2)).slot, 1)
  const atPose = [1, -90, 0.5, 0, 0, 0]
  await shot({ atPose, age: 84 })
  const enemy = (await sync(b, { round })).players[0]
  assert.deepEqual(enemy.strike.aim, [1.1, -0.15])
  assert.deepEqual(enemy.strike.pose, atPose)
  assert.equal(enemy.strike.age, 84)
  assert.equal(enemy.pose[2], 0)
  const second = await take('spark')
  assert.deepEqual([second.slot, second.gear, second.spare, second.spareAmmo], [2, 'spark', 'sniper', 4])
  const invalid = (await shot({ atPose: [30, -90, 1, 0, 0], age: 999999 })).players[0]
  assert.deepEqual(invalid.strike.pose, invalid.pose)
  assert.equal(invalid.strike.age, 240)
  assert.equal((await slot(1)).ammo, 4)
  assert.equal((await slot(2)).ammo, 11)
  const third = await take('glove')
  assert.deepEqual([third.slot, third.gear, third.spare, third.spareAmmo], [2, 'glove', 'sniper', 4])
  assert.equal((await slot(1)).gear, 'sniper')
  const upstairs = (await shot({ atPose: [1, -90, 0, 0, 0, 3], age: -500 })).players[0]
  assert.deepEqual(upstairs.strike.pose, upstairs.pose)
  assert.equal(upstairs.strike.age, undefined)
  for (let i = 0; i < 2; i++) await shot()
  const last = await shot()
  assert.equal(last.players[0].strike.gear, 'sniper')
  assert.deepEqual(
    [last.match.slot, last.match.gear, last.match.spare, last.match.ammo],
    [2, 'glove', 'hand', 0],
  )
  const melee = (await shot({ atPose, age: 120 })).players[0]
  assert.deepEqual(melee.strike.pose, melee.pose)
  assert.equal(melee.strike.aim, null)
  assert.equal(melee.strike.age, undefined)
})

test('高延迟时限制攻击等待和移动预测，近期峰值随新样本过期', async () => {
  const { roomTiming, leadDistance, nextDelay } = await import('../src/roomTiming.js')
  const measure = roomTiming()
  const slow = measure(520, 120)
  assert.equal(slow.oneWay, 180)
  assert.ok(slow.attackWindow > 520)
  assert.equal(measure(3000).attackWindow, 950)
  for (let i = 0; i < 10; i++) measure(100, 40)
  const stable = measure(100, 40)
  assert.equal(stable.mean, 100)
  assert.equal(stable.peak, 100)
  assert.equal(stable.oneWay, 30)
  assert.equal(nextDelay(false, 2, true, 100), 20)
  assert.equal(nextDelay(false, 2, true, 500), 12)
  assert.equal(nextDelay(false, 2, false, 100), 480)
  assert.equal(leadDistance(0, 0.1, 180), 0)
  assert.equal(leadDistance(50, 3, 180), 9)
  assert.equal(leadDistance(-50, 3, 180), -9)
  assert.ok(leadDistance(5, 0.1, 180) > leadDistance(5, 0.1, 0))
})

test('稀有物资固定分区，跑车撞击冷却、油耗与淘汰掉落唯一归属', async (t) => {
  const send = await service(t)
  const a = participant(),
    { room } = await send(a),
    b = participant(room),
    c = participant(room)
  await send(b)
  await send(c)
  let now = 3000,
    sequence = 1,
    round = 0
  const sync = async (u, opts = {}, pose = [0, -90, 0, 0, 0], punch = false) =>
    (
      await send(
        {
          ...u,
          room,
          op: 'sync',
          sequence: ++sequence,
          match: { round, ...opts },
          pose,
          fight: { hp: 100, punch },
        },
        200,
        now,
      )
    ).match
  await sync(a, { ready: true })
  await sync(b, { ready: true })
  await sync(c, { ready: true })
  round = (await sync(a, { ready: true, start: true })).round
  const find = (kind, r = round) => supplies.filter((p) => kindAt(p.id, r) === kind)
  assert.equal(find('car').length, 4)
  assert.equal(find('sniper').length, 3)
  for (const kind of ['car', 'sniper']) assert.deepEqual(find(kind), find(kind, round + 37))
  for (const car of find('car'))
    for (const gun of find('sniper')) assert.ok(Math.hypot(car.x - gun.x, car.z - gun.z) > 100)
  for (const kind of ['sniper', 'glove', 'kit', 'car']) {
    const p = find(kind)[0]
    await sync(a, { pick: p.id }, [p.x, p.z, 0, 0, 0])
    if (kind === 'sniper') await sync(a, {}, undefined, true)
  }
  await sync(b)
  await sync(c, {}, [20, -90, 0, 0, 0])
  const drive = [0, -92, 0, 15, 2, 0, 0, 0, 0, 0]
  now += 1000
  assert.equal((await sync(a, {}, drive)).carFuel, 44000)
  assert.equal((await sync(b)).health, 120)
  now += 100
  await sync(a, {}, drive)
  assert.equal((await sync(b)).health, 120)
  const { drops } = await sync(a, { out: true, wounds: 100 })
  assert.equal(drops.length, 6)
  const pick = (kind) => drops.find((p) => p.kind === kind).id
  assert.equal((await sync(c, { pick: pick('kit') }, [20, -90, 0, 0, 0])).kits, 0)
  assert.equal((await sync(b, { pick: pick('kit') })).kits, 1)
  assert.equal((await sync(c, { pick: pick('kit') })).kits, 0)
  assert.equal((await sync(b, { pick: pick('sniper') })).ammo, 4)
  assert.equal((await sync(b, { pick: pick('glove') })).spare, 'sniper')
  assert.equal((await sync(b, { pick: pick('frag') })).frag, 2)
  assert.equal((await sync(c, { pick: pick('frag') })).frag, 1)
  assert.equal((await sync(c, { pick: pick('smoke') })).smoke, 2)
  const last = await sync(c, { pick: pick('car') })
  assert.equal(last.carFuel, 43900)
  assert.deepEqual(last.drops, [])
  for (let i = 0; i < 5; i++) {
    now += 10000
    await sync(b, {}, [20, -90, 0, 0, 0])
    const driving = await sync(c, {}, drive)
    assert.equal(driving.carFuel, Math.max(0, 43900 - 10000 * (i + 1)))
  }
  await sync(b)
  await sync(c, {}, drive)
  assert.equal((await sync(b)).health, 120)
})

async function equipmentRoom(t) {
  const send = await service(t)
  const a = participant(),
    { room } = await send(a),
    b = participant(room),
    c = participant(room)
  let now = 3000,
    round = 0,
    sequence = 1
  const sync = async (u, opts = {}, pose = [0, -90, 0, 0, 0]) =>
    (
      await send(
        { ...u, room, op: 'sync', sequence: ++sequence, match: { round, ...opts }, pose },
        200,
        now,
      )
    ).match
  const take = (u, kind, index = 0) => {
    const p = supplies.filter((p) => kindAt(p.id, round) === kind)[index]
    return sync(u, { pick: p.id }, [p.x, p.z, 0, 0, 0])
  }
  await sync(a, { ready: true })
  for (const u of [b, c]) {
    await send(u)
    await sync(u, { ready: true })
  }
  round = (await sync(a, { ready: true, start: true })).round
  return { a, b, c, round, sync, take, advance: (ms) => (now += ms) }
}

const grenade = { kind: 'frag', seq: 1, distance: 11, yaw: 0, fromY: 0, y: 0 }
const impact = [0, -79, 0, 0, 0]
test('防弹衣先抵消车辆撞击，圈伤绕过护甲，下一局重置库存和计时', async (t) => {
  const { a, b, c, round, sync, take, advance } = await equipmentRoom(t)
  await take(b, 'armor')
  await take(a, 'car')
  await sync(b)
  await sync(a, {}, [0, -92, 0, 15, 2, 0, 0, 0, 0, 0])
  const hit = await sync(b)
  assert.deepEqual([hit.armor, hit.health], [20, 150])
  const outside = [0, 1200, 0, 0, 0]
  await sync(b, {}, outside)
  advance(5000)
  const zone = await sync(b, {}, outside)
  assert.deepEqual([zone.armor, zone.health], [20, 144])
  await sync(b, { throw: { ...grenade, kind: 'smoke' } })
  await sync(c, { out: true })
  await sync(a, { out: true })
  advance(100)
  await sync(a, { ready: true })
  await sync(b, { ready: true })
  const next = await sync(a, { ready: true, start: true })
  assert.notEqual(next.round, round)
  const restart = await sync(b, { round: next.round })
  assert.deepEqual(
    [restart.health, restart.armor, restart.frag, restart.smoke, restart.throwSeq, restart.throws],
    [150, 0, 1, 1, 0, []],
  )
})

test('多次投掷 · 重发不会消耗第二枚，延迟上报时同一范围内的两次爆炸会累计', async (t) => {
  const { a, b, sync, take, advance } = await equipmentRoom(t)
  await take(a, 'frag')
  const first = await sync(a, { throw: grenade })
  assert.equal(first.frag, 1)
  advance(throwCooldown)
  const repeat = await sync(a, { throw: grenade })
  assert.equal(repeat.frag, 1)
  assert.deepEqual(repeat.throws, first.throws)
  const second = await sync(a, { throw: { ...grenade, seq: 2 } })
  assert.equal(second.frag, 0)
  assert.equal(second.throws.length, 2)
  advance(fuse + 900)
  const hit = await sync(b, {}, [7.5, -79, 0, 0, 0])
  assert.equal(hit.health, 130)
  assert.equal((await sync(b, {}, [7.5, -79, 0, 0, 0])).health, 130)
})

test('投掷物 · 共用落点，暂停冻结、冷却和重发去重，烟幕过期，隔墙免伤', async (t) => {
  const { a, b, c, sync, advance, round } = await equipmentRoom(t)
  const start = await sync(a)
  assert.deepEqual([start.smoke, start.frag, start.armor, start.throwSeq], [1, 1, 0, 0])
  const launch = (opts, pose) => sync(a, { throw: { ...grenade, ...opts } }, pose)
  for (const bad of [
    { kind: 'kit' },
    { seq: 2 },
    { distance: -1 },
    { distance: 24.1 },
    { yaw: 4 },
    { y: 8 },
    { distance: null },
  ]) {
    assert.equal((await launch(bad)).throws.length, 0)
  }
  assert.equal((await launch({}, [0, -90, 0, 0, 1])).frag, 1)
  assert.equal((await sync(a, { round: round - 1, throw: grenade })).frag, 1)
  const first = await launch({})
  assert.equal(first.frag, 0)
  const [event] = first.throws
  assert.equal(event.at, 0)
  assert.deepEqual([event.x, event.z, event.kind], [0, -79, 'frag'])
  assert.deepEqual((await sync(b, {}, impact)).throws, first.throws)
  const smoke = { kind: 'smoke', seq: 2 }
  advance(throwCooldown - 1)
  assert.equal((await launch(smoke)).smoke, 1)
  await sync(a, { pause: true })
  advance(6000)
  assert.equal((await sync(b, {}, impact)).health, 150)
  assert.equal((await launch(smoke)).smoke, 1)
  await sync(a, { pause: false })
  advance(1)
  const both = await launch(smoke)
  assert.equal(both.throws[1].at, throwCooldown)
  assert.equal(both.smoke, 0)
  advance(fuse - throwCooldown - 1)
  assert.equal((await sync(b, {}, impact)).health, 150)
  advance(1)
  assert.equal((await sync(b, {}, impact)).health, 70)
  assert.equal((await sync(b, {}, impact)).health, 70)
  assert.equal((await sync(c, { cover: [event.id] }, impact)).health, 150)
  assert.equal((await sync(c, {}, impact)).health, 150)
  assert.equal((await sync(a)).health, 150)
  advance(1200)
  assert.equal((await launch(smoke)).throws.length, 1)
  advance(duration(both.throws[1]))
  assert.deepEqual((await sync(b)).throws, [])
})

test('防弹衣 · 保留武器弹药、按剩余耐久转移，枪伤和延迟到达的爆炸只结算一次', async (t) => {
  const { a, b, c, sync, take, advance } = await equipmentRoom(t)
  await take(b, 'sniper')
  await take(b, 'glove')
  assert.equal((await take(b, 'armor')).armor, 50)
  assert.equal((await take(b, 'frag')).frag, 2)
  const equipped = await take(b, 'smoke')
  assert.deepEqual(
    [equipped.gear, equipped.spare, equipped.spareAmmo, equipped.smoke],
    ['glove', 'sniper', 5, 2],
  )
  assert.equal((await take(b, 'armor', 1)).taken.length, equipped.taken.length)
  const partial = await sync(b, { wounds: 14 })
  assert.deepEqual([partial.health, partial.armor], [150, 36])
  assert.equal((await sync(b, { wounds: 14 })).armor, 36)
  const bag = (await sync(b, { out: true, wounds: 14 })).drops
  const pick = bag.find((p) => p.kind === 'armor').id
  assert.equal((await sync(c, { pick })).armor, 36)
  assert.equal((await sync(a, { pick })).armor, 0)
  assert.equal((await sync(b, { throw: grenade })).throws.length, 0)
  const first = await sync(a, { throw: grenade })
  assert.equal(first.throws.length, 1)
  advance(6000)
  const late = await sync(c, { wounds: 12 }, impact)
  assert.deepEqual([late.armor, late.health, late.throws.length], [0, 94, 0])
  assert.equal((await sync(c, { wounds: 12 }, impact)).health, 94)
})

test('手雷 · 允许自伤、有距离衰减、不同楼层不穿透，投手出局仍会引爆', async (t) => {
  const { a, b, c, sync, advance } = await equipmentRoom(t)
  await sync(a, { throw: grenade })
  advance(fuse)
  assert.equal((await sync(a, {}, impact)).health, 70)
  assert.equal((await sync(b, {}, [0, -79, 0, 0, 0, 4])).health, 150)
  assert.equal((await sync(c, {}, [7.5, -79, 0, 0, 0])).health, 140)
  await sync(b, { throw: grenade })
  await sync(b, { out: true })
  advance(fuse)
  assert.equal((await sync(c, {}, impact)).health, 60)
})

import { PerspectiveCamera } from 'three'
import { shotAngles } from '../src/rangedAim.js'
test('狙击枪腰射有散布，开镜和流光球保持准星精度', (t) => {
  const camera = new PerspectiveCamera(65, 1, 0.1, 490)
  camera.position.set(0, 1.21, -2)
  camera.lookAt(0, 1.21, 20)
  camera.updateMatrixWorld()
  const aim = (gear, scoped) =>
    shotAngles(camera, { x: 0, y: 0 }, { x: 0, y: 0, z: 0 }, [], gear, scoped)
  t.mock.method(Math, 'random', () => 0.5)
  assert.ok(Math.abs(aim('sniper', false)[0]) > 0.1)
  assert.ok(Math.abs(aim('sniper', true)[0]) < 1e-6)
  assert.deepEqual(aim('spark', false), aim('spark', true))
})

test('步行形象同步宠物和头饰，拒绝非法组合并兼容旧版姿态', async (t) => {
  const send = await service(t)
  const owner = participant()
  const pose = [0, -90, 0, 0, 0, 0, 4, 75]
  const { room } = await send({ ...owner, pose })
  const guest = participant(room)
  const state = await send(guest)
  assert.deepEqual(state.players[0].pose, pose)
  for (const code of [76, -1, 1.5])
    await send({ ...owner, room, op: 'sync', sequence: 2, pose: [...pose.slice(0, 7), code] }, 400)
  const reset = await send({ ...owner, room, op: 'sync', sequence: 2, pose: pose.slice(0, 7) })
  assert.deepEqual(reset.players[0].pose, pose.slice(0, 7))
})

import { outfitParts, outfitCode, validOutfit } from '../src/looks.js'
import { petModel, follower } from '../src/accessories.js'
import { Scene } from 'three'
test('形象库 · 新旧衣服、颜色、头饰和宠物组合可无损还原', () => {
  const codes = new Set()
  for (let pet = 0; pet < 4; pet++)
    for (let hat = 0; hat < 8; hat++)
      for (let color = 0; color < (hat ? 6 : 1); color++)
        for (let shirt = 0; shirt < 4; shirt++)
          for (let dye = 0; dye < 8; dye++) {
            const id = outfitCode(pet, hat, color, shirt, dye)
            assert.ok(validOutfit(id) && !codes.has(id))
            assert.deepEqual(outfitParts(id), { pet, hat, color, shirt, dye })
            codes.add(id)
          }
  for (let id = 0; id <= 17000; id++) assert.equal(validOutfit(id), codes.has(id))
})

test('三种宠物可切换、落地跟随和收起，头饰搭配可还原', () => {
  for (let id = 0; id <= 75; id++) {
    const { pet, hat, color } = outfitParts(id)
    assert.ok(validOutfit(id))
    assert.equal(outfitCode(pet, hat, color), id)
  }
  const scene = new Scene(),
    buddy = follower(scene)
  for (const id of [1, 2, 3]) {
    assert.equal(petModel(id).children.filter((c) => c.name).length, 4)
    buddy.step(id, 0, 0, 0, () => 0, 0.016)
    assert.equal(scene.children.length, 1)
    const body = scene.children[0],
      start = body.position.z
    buddy.step(id, 0, 1, 0, () => 0, 0.016)
    assert.ok(body.visible && body.position.z > start)
  }
  buddy.step(0)
  assert.equal(scene.children.length, 0)
})

import { pursuit, escapeBatch, escapeGap, escapeRadius } from '../src/nightRules.js'
import { clubMove, clubView, emptyClub } from '../online/clubs.js'
import { teamSize } from '../src/clubRules.js'
test('异闻录按已完成的线索数进入群影阶段，查寝独立', () => {
  for (const mask of [0, 1, 3, 5, 9]) assert.equal(pursuit(mask).size, 1)
  for (const mask of [7, 11, 13]) {
    assert.equal(pursuit(mask).size, 2)
    assert.equal(pursuit(mask).delay, 15)
    assert.equal(pursuit(mask).jitter, 10)
  }
  assert.equal(pursuit(3).delay, 25)
  assert.equal(pursuit(3).jitter, 15)
  assert.equal(pursuit(15).size, 6)
  assert.equal(pursuit(15, true).size, 1)
})
function clubSession(kind, n) {
  const g = emptyClub(kind)
  const move = (i, action, amount) =>
    clubMove(g, { id: String(i), name: '同学' + i }, { action, amount })
  for (let i = 0; i < n; i++) move(i, 'sit')
  move(0, 'start')
  return { g, move }
}
test('东校环游 · 40 格按序经营，魔术骰子、租金和加盖由服务器结算', () => {
  const { g, move } = clubSession('estate', 2)
  const s = g.tour
  const a = g.turn,
    b = 1 - a
  const cmd = (i, type, data) => move(i, 'move', { type, ...data })
  assert.equal(s.tiles.length, 40)
  assert.equal(s.days, 30)
  assert.equal(s.players[a].cash, 4200)
  assert.equal(s.players[a].hand.length, 3)
  assert.equal(s.players[b].name, '同学' + b)
  assert.throws(() => cmd(b, 'roll', { n: 1 }))
  assert.throws(() => cmd(a, 'roll', { n: 9 }))
  assert.throws(() => cmd(a, 'card', { key: 'pick', target: 1 }))
  for (const t of s.tiles) t.god = null
  for (const p of s.players) p.hand = ['pick', 'pick', 'star']
  const toLibrary = (i) => cmd(i, 'card', { key: 'pick', target: 1 })
  assert.throws(() => cmd(a, 'card', { key: 'pick', target: 7 }))
  toLibrary(a)
  assert.equal(g.phase, 'buy')
  assert.throws(() => cmd(a, 'buy', { n: 3 }))
  cmd(a, 'buy', { n: 1 })
  assert.equal(s.players[a].cash, 3640)
  assert.equal(s.tiles[1].owner, a)
  toLibrary(b)
  assert.equal(s.players[a].cash, 3780)
  assert.equal(s.players[b].cash, 4060)
  assert.equal(g.turn, a)
  s.players[a].pos = 0
  toLibrary(a)
  cmd(a, 'buy', { n: 2 })
  assert.equal(s.tiles[1].level, 3)
  assert.ok(s.log.some((e) => e.bill?.includes('图书馆')))
  move(b, 'leave')
  assert.equal(g.phase, 'lobby')
  assert.equal(g.tour, undefined)
})
test('星湖议会隐藏身份和任务票，限制破坏权限，胜负后揭晓', () => {
  for (const n of [4, 5, 6]) {
    const { g, move } = clubSession('council', n)
    const spy = g.seats.findIndex((p) => p.spy)
    const loyal = g.seats.findIndex((p) => !p.spy)
    assert.equal(g.seats.filter((p) => p.spy).length, n === 4 ? 1 : 2)
    assert.equal(clubView(g, String(loyal)).seats[spy].spy, undefined)
    assert.equal(clubView(g, 'visitor').seats[spy].spy, undefined)
    for (let j = 0; j < 3; j++) {
      const list = [
        loyal,
        spy,
        ...g.seats.map((_, i) => i).filter((i) => i !== loyal && i !== spy),
      ].slice(0, teamSize(n, j))
      assert.throws(() =>
        move(
          g.turn,
          'propose',
          list.map(() => 0),
        ),
      )
      move(g.turn, 'propose', list)
      for (let i = 0; i < n; i++) move(i, 'vote', true)
      assert.throws(() => move(loyal, 'mission', false))
      move(loyal, 'mission', true)
      assert.throws(() => move(loyal, 'mission', true))
      assert.equal('answers' in clubView(g, String(spy)), false)
      for (const i of list.slice(1)) move(i, 'mission', i !== spy)
    }
    assert.equal(g.phase, 'end')
    assert.equal(g.result, '潜伏者获胜')
    assert.equal(clubView(g, String(loyal)).seats[spy].spy, true)
  }
})
test('新桌游校验活动中心坐标，接受同轮并发投票，离桌后重置', async (t) => {
  const db = await memoryDB()
  const send = await service(t, db)
  const a = (-85.35 * Math.PI) / 180
  const at = (u) => [
    ((671.65 - 730) * 200) / 165 + u * Math.cos(a) + 9 * Math.sin(a),
    ((1249.65 - 570) * 200) / 165 + 9 * Math.cos(a) - u * Math.sin(a),
    0,
    0,
    0,
    9.45,
  ]
  const users = [participant()]
  users[0].pose = at(74.21)
  const { room } = await send(users[0])
  for (let i = 1; i < 4; i++) {
    users.push({ ...participant(room), pose: at(74.21) })
    await send(users[i])
  }
  const act = (i, action, rev, amount, op = 'council') =>
    send({ session: users[i].session, room, action, op, rev, amount })
  assert.equal((await act(0, 'sit', 0, null, 'estate')).error, 'venue')
  for (let i = 0; i < 4; i++) assert.equal((await act(i, 'sit', i)).table.me, i)
  const g = (await act(0, 'start', 4)).table
  await act(g.turn, 'propose', 5, [0, 1])
  for (let i = 0; i < 4; i++) assert.equal((await act(i, 'vote', 6, true)).error, undefined)
  assert.equal((await act(0)).table.phase, 'mission')
  assert.equal((await act(2, 'leave', 10)).table.phase, 'lobby')
  await send({ ...users[0], room, op: 'sync', sequence: 2, pose: at(63.39) })
  assert.equal((await act(0, 'sit', 0, null, 'estate')).table.me, 0)
  for (const who of users.slice(1))
    await send({ ...who, room, op: 'sync', sequence: 2, pose: at(63.39) })
  const game = (i, action, rev, amount) => act(i, action, rev, amount, 'estate')
  await game(1, 'sit', 1)
  assert.equal((await game(1, 'start', 2, 12)).error, 'illegal')
  const start = (await game(0, 'start', 2, 12)).table
  assert.equal(start.game.days, 12)
  assert.equal((await game(2)).table.game.me, -1)
  assert.deepEqual(await game(2, undefined, start.rev), { unchanged: true })
  const roll = (i) => game(i, 'move', start.rev, { type: 'roll', n: 1 })
  assert.equal((await roll(2)).error, 'illegal')
  assert.equal((await roll(1 - start.turn)).error, 'illegal')
  const first = (await roll(start.turn)).table
  assert.equal(first.rev, start.rev + 1)
  const stale = await roll(start.turn)
  assert.equal(stale.error, 'stale')
  assert.deepEqual(stale.table, first)
  await send({ ...users[1], room, op: 'sync', sequence: 3, pose: at(74.21) })
  const reset = (await game(0, undefined, first.rev)).table
  assert.equal(reset.phase, 'lobby')
  assert.equal(reset.seats.length, 1)
  assert.equal(reset.game, undefined)
  // The previous 24-stop table also stored hands, but used a different economy.
  const old = JSON.parse(db.prepare('SELECT estate FROM rooms').bind().all().results[0].estate)
  old.tiles = Array(24).fill(null)
  old.phase = 'roll'
  old.seats[0].hand = ['pick', 'shield']
  db.prepare('UPDATE rooms SET estate=?').bind(JSON.stringify(old)).run()
  const upgraded = (await game(0, undefined, reset.rev)).table
  assert.equal(upgraded.rev, reset.rev + 1)
  assert.equal(upgraded.phase, 'lobby')
  assert.match(upgraded.log[0], /东校环游/)
  assert.deepEqual(upgraded.seats, reset.seats)
})

test('东校环游 · 对手和观众不能看到手牌、抽卡记录、彩号或随机数', () => {
  const { g, move } = clubSession('estate', 3)
  const s = g.tour,
    i = g.turn
  s.players[i].hand = ['pick', 'star']
  s.tiles[4].god = null
  s.tickets.push({ id: i, n: 8 })
  move(i, 'move', { type: 'card', key: 'pick', target: 4 })
  const mine = clubView(g, String(i))
  assert.ok(mine.events.some((e) => e.type === 'draw' && e.key))
  assert.ok(mine.game.log.some((row) => row.private))
  assert.equal(mine.game.players[i].hand.length, 2)
  assert.deepEqual(mine.game.tickets, [{ id: i, n: 8 }])
  for (const id of [String((i + 1) % 3), 'visitor']) {
    const other = clubView(g, id)
    assert.equal(other.game.rng, undefined)
    assert.equal(other.game.seed, undefined)
    assert.equal(other.game.drawPile, undefined)
    assert.ok(other.seats.every((p) => !('id' in p)))
    assert.deepEqual(other.game.players[i].hand, [null, null])
    assert.equal(other.game.ticketCount, 1)
    assert.equal(other.game.tickets.length, 0)
    assert.ok(!other.events.some((e) => e.type === 'draw'))
    assert.ok(other.game.log.some((row) => row.text.endsWith('获得一张道具卡')))
    assert.equal(
      other.game.log.some((row) => row.private),
      false,
    )
  }
  assert.throws(() => clubMove(g, { id: 'visitor' }, { action: 'move', amount: { type: 'roll', n: 1 } }))
  assert.throws(() => move(3, 'sit'))
  const t = g.turn
  s.players[t].hand = ['star', 'pick']
  move(t, 'move', { type: 'card', key: 'star' })
  assert.throws(() => move(t, 'move', { type: 'card', key: s.players[t].hand[0] }))
})

test('东校环游 · 游戏城校验题目、用时和落点，拒绝直接上报高分', () => {
  const { g, move } = clubSession('estate', 2)
  const i = g.turn
  g.tour.phase = g.phase = 'arcade'
  g.tour.prompt = 'coin'
  const send = (cmd) => move(i, 'move', { type: 'arcade', ...cmd })
  assert.throws(() => send({ n: 12 }))
  move(i, 'mini')
  const { targets } = clubView(g, String(i)).game
  assert.equal(targets.length, 12)
  assert.equal(clubView(g, 'watch').game.targets, undefined)
  assert.throws(() => send({ numbers: targets }))
  g.mini.at -= 8000
  assert.throws(() => send({ n: 12 }))
  send({ numbers: [...targets.slice(0, 6), ...Array(6).fill(-1)], n: 12 })
  assert.equal(g.tour.players[i].cash, 4200 + 60 + 45 * 6)
  assert.equal(g.mini, undefined)
})

test('东校环游 · 2 至 6 人完整赛程、观战、结算和原座再战', async (t) => {
  const { decide } = await import('../games/east-tour/src/opponent.js')
  const ui = await import('../games/east-tour/src/screens.js')
  t.mock.method(crypto, 'getRandomValues', (a) => a.fill(100021))
  for (const n of [2, 3, 4, 5, 6]) {
    const { g, move } = clubSession('estate', n)
    for (let step = 0; step < 750 && g.phase !== 'end'; step++) {
      const { game } = clubView(g, String(g.turn))
      assert.equal(game.me, g.turn)
      assert.ok(ui.hand(game, { count: 1 }))
      if (game.phase !== 'roll') assert.ok(ui.promptPage(game))
      const cmd = decide(structuredClone(g.tour))
      if (cmd.type === 'arcade') cmd.n = 4
      if (cmd.type === 'quiz') cmd.n = game.prompt.order.indexOf(cmd.n)
      move(g.turn, 'move', cmd)
    }
    assert.equal(g.phase, 'end')
    assert.ok(g.tour.champions.length)
    const viewer = clubView(g, 'watch').game
    assert.ok(ui.hand(viewer, {}).includes('观战中'))
    assert.ok(!ui.menu(viewer, {}, false, true).includes('开启托管'))
    assert.ok(ui.result(viewer).includes('观战'))
    for (const p of g.tour.players)
      assert.ok(ui.result(clubView(g, String(p.id)).game).includes('你获得'))
    assert.throws(() => move(1, 'start', 12))
    move(0, 'start', 12)
    assert.equal(g.tour.days, 12)
    assert.equal(g.tour.day, 1)
    assert.equal(g.tour.players.length, n)
  }
})

test('飞车 · 同一房间异步输入、服务器计圈、冲线留档、再来一局', (t) => raceRoom(t, 'sky'))
test('谷河回旋 · 首位报名选图、服务器核算双喷和连漂、换图保留上一场成绩', (t) => raceRoom(t, 'river'))

test('东校街道赛 · 服务器按相同输入复算左右近道和两圈排名', (t) => raceRoom(t, 'campus'))
test('风起谷河 · 房间裁判独立复算四条捷径、飞跃、双圈计时和排名', (t) => raceRoom(t, 'wind'))
async function raceRoom(t, track) {
  const drift = track !== 'sky'
  const other = drift ? 'sky' : 'river'
  const send = await service(t)
  const a = participant(),
    first = await send(a),
    room = first.room
  const b = participant(room),
    second = await send(b)
  const c = participant(room)
  await send(c)
  const sync = async (p, circuit, now = 1200) => {
    const r = await send({ ...p, op: 'sync', room, sequence: ++p.sequence, circuit }, 200, now)
    return r.circuit
  }
  const result = await sync(a, { cmd: 'join', egret: true, track: drift ? track : undefined }),
    id = result.id
  assert.equal(result.drivers[0].id, first.self)
  assert.equal((await sync(a, { cmd: 'start', id })).error, 'alone')
  const grid = await sync(b, { cmd: 'join', egret: 'true', track: other })
  assert.equal(grid.track, track)
  assert.deepEqual(
    grid.drivers.map((d) => d.egret),
    [true, false],
  )
  assert.equal((await sync(b, { cmd: 'start', id })).error, 'leader')
  const start = await sync(a, { cmd: 'start', id }, 1500)
  assert.equal(start.phase, 'race')
  assert.ok(start.elapsed < -2500)
  const green = 1500 - start.elapsed
  const cheat = { cmd: 'drive', id, keys: [[0, 1]], through: 9700, finish: 1, distance: 9000 }
  const early = await sync(b, cheat, green - 100)
  assert.equal(early.drivers[1].car.tick, 0)
  assert.equal((await sync(b, cheat, green + 20)).error, 'input')
  assert.equal((await sync(c, { cmd: 'join' }, green + 25)).error, 'running')
  const rejoin = await sync(a, { cmd: 'join', egret: false }, green + 35)
  assert.equal(rejoin.drivers[0].egret, true)
  assert.equal(start.track, track)
  assert.ok(start.drivers.every((d) => d.car.track === track))
  const cars = [gridCar(0, track), gridCar(1, track)]
  const pending = [[], []]
  let final,
    waiting = false
  for (let clock = 1; clock < 60 * 330; clock++) {
    for (const [i, p] of [a, b].entries()) {
      const car = cars[i],
        input = rival(car, i === 0 ? (drift ? 1 : 2) : 0)
      if (car.mask !== input && !car.finish) pending[i].push([car.tick, input])
      stepCar(car, input)
      const cycle = i === 0 ? 17 : 11
      if (clock % cycle) continue
      final = await sync(
        p,
        { cmd: 'drive', id, through: car.tick, keys: pending[i], track: other, line: { clean: 99 } },
        green + Math.ceil((clock * 1000) / 60) + i * 9,
      )
      pending[i] = []
      assert.equal(final.error ?? null, null)
      assert.equal(final.drivers[i].car.tick, car.tick)
      if (final.drivers[1].car.finish && final.phase === 'race') waiting = true
      if (final.phase === 'result') break
    }
    if (final?.phase === 'result') break
  }
  assert.equal(final.phase, 'result')
  assert.ok(waiting)
  assert.deepEqual(
    final.drivers.map((d) => d.egret),
    [true, false],
  )
  assert.deepEqual(
    final.drivers.map((d) => d.car.finish),
    cars.map((car) => car.finish),
  )
  assert.equal(final.drivers.slice().sort(order)[0].id, second.self)
  assert.equal(final.track, track)
  if (track === 'wind')
    assert.deepEqual(
      final.drivers.map((d) => d.car.launches),
      [14, 10],
    )
  if (track === 'campus' || track === 'wind')
    assert.deepEqual(
      final.drivers.map((d) => d.car.cuts),
      [track === 'wind' ? 8 : 4, 0],
    )
  if (drift) {
    assert.ok(final.drivers[1].car.line.twins > 10)
    assert.deepEqual(
      final.drivers.map((d) => d.car.line),
      cars.map((car) => car.line),
    )
  }
  const at = green + final.elapsed + 100
  assert.deepEqual((await sync(b, null, at)).drivers, final.drivers)
  const rematch = await sync(b, { cmd: 'join', track: other }, at + 200)
  assert.equal(rematch.track, other)
  assert.notEqual(rematch.id, id)
  assert.equal(rematch.drivers.length, 1)
  const late = await sync(a, { cmd: 'drive', id, through: 10, keys: [] }, at + 400)
  assert.equal(late.phase, 'result')
  assert.equal(late.track, track)
  assert.deepEqual(late.drivers, final.drivers)
  assert.equal((await sync(a, { cmd: 'start', id }, at + 600)).error, 'stale')
  assert.equal((await sync(a, null, at + 800)).id, rematch.id)
}
test('飞车 · 六个席位、领队交接、掉线退赛和限时结算', async (t) => {
  const send = await service(t)
  const a = participant(),
    { room } = await send(a),
    drivers = [a]
  for (let i = 1; i < seats.length; i++) {
    const peer = participant(room)
    drivers.push(peer)
    await send(peer)
  }
  const sync = async (i, circuit, now = 1500) => {
    const p = drivers[i]
    return (await send({ ...p, op: 'sync', room, sequence: ++p.sequence, circuit }, 200, now)).circuit
  }
  let s
  for (let i = 0; i < 6; i++) s = await sync(i, { cmd: 'join' })
  const { id } = s
  assert.equal(s.drivers.length, 6)
  await sync(0, { cmd: 'quit', id })
  s = await sync(1, { cmd: 'start', id }, 1600)
  assert.equal(s.phase, 'race')
  assert.equal(s.drivers.length, 5)
  const green = 1600 - s.elapsed
  await sync(4, { cmd: 'quit', id }, green)
  await send({ room, op: 'leave', session: drivers[2].session }, 200, green)
  const after = await sync(1, { cmd: 'drive', id, through: 40, keys: [[0, 1]] }, green + 1000)
  assert.equal(after.drivers.filter((d) => d.out).length, 2)
  for (let i = 1; i <= 34; i++) s = await sync(1, null, green + i * 10000)
  assert.equal(s.phase, 'result')
  assert.ok(s.drivers.every((d) => d.out && !d.car.finish))
  assert.equal(s.drivers.filter((d) => d.retired).length, 4)
  assert.equal(s.drivers.filter((d) => !d.retired).length, 1)
})

test('飞车 · 六个客户端并发报名和慢速分包跑完两圈，所有名次和分段一致', async (t) => {
  const send = await service(t)
  const host = participant()
  const first = await send(host)
  const room = first.room
  const players = [host]
  const ids = [first.self]
  for (let i = 1; i < seats.length; i++) {
    const p = participant(room)
    players.push(p)
    ids.push((await send(p)).self)
  }
  async function sync(i, circuit, now) {
    const p = players[i]
    const reply = await send({ ...p, room, op: 'sync', sequence: ++p.sequence, circuit }, 200, now)
    assert.ok(!reply.circuit?.error, reply.circuit?.error)
    return reply.circuit
  }
  await Promise.all(players.map((_, i) => sync(i, { cmd: 'join' }, 2000)))
  const { id, drivers } = await sync(0, null, 2100)
  assert.equal(drivers.length, 6)
  const start = await sync(ids.indexOf(drivers[0].id), { cmd: 'start', id }, 2300)
  const green = 2300 - start.elapsed
  const expected = drivers.map((d, idx) => {
    const car = gridCar(idx)
    for (let i = 0; i < 60 * 320 && !car.finish; i++) stepCar(car, i === 0 && d.seat % 2 ? 33 : 1)
    assert.ok(car.finish)
    return { ...d, car }
  })
  for (let through = 480; through <= 60 * 300; through += 480) {
    const clocks = await Promise.all(
      players.map((_, i) =>
        sync(
          i,
          {
            cmd: 'drive',
            id,
            through,
            keys:
              through > 480
                ? []
                : i % 2
                  ? [
                      [0, 33],
                      [1, 1],
                    ]
                  : [[0, 1]],
          },
          green + (through * 1000) / 60,
        ),
      ),
    )
    if (clocks.some((s) => s.phase === 'result')) break
  }
  const results = await Promise.all(players.map((_, i) => sync(i, null, green + 305000)))
  const reference = expected.sort(order).map((d) => [d.id, d.car.finish, d.car.splits])
  for (const s of results) {
    assert.equal(s.phase, 'result')
    assert.ok(s.drivers.every((d) => !d.out))
    assert.deepEqual(
      s.drivers.sort(order).map((d) => [d.id, d.car.finish, d.car.splits]),
      reference,
    )
  }
})

test('队伍报名、换队、三人开球和中途只读观战', async (t) => {
  const send = await service(t)
  const pose = [200, 190, 0, 0, 0]
  const a = { ...participant(), pose }
  const { room } = await send(a)
  const players = [a]
  for (let i = 1; i < 4; i++) {
    const p = { ...participant(room), pose }
    await send(p)
    players.push(p)
  }
  const play = (i, cmd, more = {}, now = 1000) =>
    send({ room, session: players[i].session, op: 'duel', cmd, ...more }, 200, now)
  const signup = (i, team) => play(i, 'signup', { sport: 'football', team })
  const { id } = await signup(0, 0)
  await signup(1, 0)
  assert.ok((await play(0, 'kickoff', { id, sport: 'football' })).error)
  await signup(1, 1)
  await signup(2, 0)
  const packet = await play(0, 'kickoff', { id, sport: 'football' })
  assert.deepEqual(packet.game.controllers, [0, 1, 2])
  for (let i = 0; i < 3; i++) await play(i, 'keys', { id, seq: 1, held: 0, press: 0 })
  const view = await play(3, 'watch', { id }, 1300)
  assert.equal(view.running, true)
  assert.ok(view.game.tick > 0)
  assert.ok((await play(3, 'quit', { id })).error)
  assert.equal((await play(1, 'state', { id }, 1300)).phase, 'live')
})
test('中途入房可见房主 superfish 及异闻录追逐者', async (t) => {
  const send = await service(t)
  const a = participant()
  const { room } = await send(a)
  const fish = [[4, 120, 200, 300, 20, 100, 200, 0, 0, 0, 0, 0]]
  const sync = (entities, match) =>
    send({ ...a, op: 'sync', sequence: ++a.sequence, room, entities, match })
  await sync(fish)
  const b = participant(room)
  assert.deepEqual((await send(b)).players[0].entities, fish)
  const {
    match: { round },
  } = await sync(undefined, { night: true, ready: true, start: true })
  const ghosts = [
    [0, 100, 200, 300, 12],
    [2, -200, 400, 500, -30],
    [3, 200, 0, 500, 20, 0], // still disguised as seat zero
    [3, 220, 0, 520, 20], // revealed
    [1, 450, 0, 320, 10],
    [2, 510, 0, 640, -40],
  ]
  await sync([...ghosts, [5, 1, 310002]], { night: true, round })
  const equipped = (await send(b)).players[0]
  assert.deepEqual(equipped.nightGear, [1, 310002])
  assert.deepEqual(equipped.entities, ghosts)
  for (const turn of [-314, 314]) {
    await sync([...ghosts, [5, 1, 0, 101, turn]], { night: true, round })
    const peer = (await send(b)).players[0]
    assert.deepEqual(peer.nightGear, [1, 0, 101, turn])
    assert.deepEqual(peer.entities, ghosts)
  }
  await sync(ghosts, { night: true, round })
  assert.equal((await send(b)).players[0].nightGear, undefined)
  assert.deepEqual((await send(participant(room))).players[0].entities, ghosts)
  const animated = [
    [0, 100, 200, 300, 12, -1, 0, 0, 100, 0, 0],
    [1, 450, 0, 320, 10, -1, 2, 35, 100, 0, 0],
    [2, 510, 0, 640, -40, -1, 1, 90, 100, 0, 0],
    [3, 200, 0, 500, 20, 0, 1, 0, 48, 3, 7],
    [3, 220, 0, 520, 20, -1, 2, 100, 100, 3, 7],
  ]
  await sync(animated, { night: true, round })
  assert.deepEqual((await send(b)).players[0].entities, animated)
  await sync([[3, 200, 0, 500, 20, 0, 1, 0, 101, 3, 7]], { night: true, round })
  assert.equal((await send(b)).players[0].entities, undefined)
})

test('飞车道具战 · 同模式首位锁定赛道，三路乱序、重包、碰撞、挡弹、观战、掉线和再开竞速', async (t) => {
  const send = await service(t)
  const a = participant()
  const { room } = await send(a)
  const people = [a, participant(room), participant(room), participant(room)]
  for (const p of people.slice(1)) await send(p)
  const sync = async (i, circuit, now = 1400) => {
    const p = people[i]
    const r = await send({ ...p, op: 'sync', room, sequence: ++p.sequence, circuit }, 200, now)
    return r.circuit
  }
  const { id } = await sync(0, { cmd: 'join', mode: 'items', track: 'river' })
  const lobby = await sync(1, { cmd: 'join', mode: 'items', track: 'sky' })
  assert.equal(lobby.mode, 'items')
  assert.equal(lobby.track, 'river')
  await sync(2, { cmd: 'join' })
  const start = await sync(0, { cmd: 'start', id }, 1700)
  const green = 1700 - start.elapsed
  const drive = (i, through, keys, now = green + Math.ceil((through * 1000) / 60)) =>
    sync(
      i,
      {
        cmd: 'drive',
        id,
        through,
        keys,
        kit: { slots: ['missile', 'magnet'] },
        battle: { tick: 800, shots: [] },
      },
      now,
    )
  const bad = await drive(1, 1, [[0, 1024]])
  assert.equal(bad.error, 'input')
  assert.equal(bad.battle.tick, 0)
  const raw = [
    [
      [0, 1],
      [174, 257],
      [175, 1],
    ],
    [
      [0, 1],
      [180, 257],
      [181, 1],
    ],
    [
      [0, 33],
      [1, 1],
      [266, 257],
      [267, 1],
    ],
  ]
  for (let end = 15; end <= 300; end += 15) {
    const requests = raw.map(
      (edges, i) => () =>
        drive(
          i,
          end,
          edges.filter(([t]) => t >= end - 15 && t < end),
        ),
    )
    if (end % 2) requests.reverse()
    const replies = await Promise.all(requests.map((fn) => fn()))
    for (const s of replies) assert.equal(s.error, undefined)
    if (end === 210) {
      const now = green + 3500
      const replay = await drive(0, end, raw[0], now)
      assert.equal(replay.battle.tick, end)
      assert.equal(replay.battle.shots.length, 1)
      assert.equal(replay.battle.peels.length, 1)
      assert.equal(replay.drivers[0].car.kit.used, 1)
      const outside = await sync(3, null, now)
      assert.equal(outside.battle, undefined)
      assert.ok(outside.drivers.every((d) => !d.car))
      const view = await sync(3, { cmd: 'watch', id }, now)
      assert.deepEqual(view.battle, replay.battle)
      assert.equal(view.battle.shots[0].to, view.drivers[2].seat)
    }
  }
  const [s, other] = await Promise.all([sync(0, null, green + 5000), sync(1, null, green + 5000)])
  assert.deepEqual(s, other)
  assert.equal(s.battle.shots.length, 0)
  assert.equal(s.drivers[2].car.kit.blocks, 1)
  assert.equal(s.drivers[0].car.kit.hits, 0)
  assert.ok(s.drivers.every((d) => d.car.kit.used === 1))
  const late = await drive(0, 409, [])
  assert.equal(late.battle.tick, 409 - 24)
  assert.equal(late.drivers[1].car.mask, 0)
  for (let i = 2; i >= 0; i--) await sync(i, { cmd: 'quit', id }, green + 7000)
  const again = await sync(0, { cmd: 'join', mode: 'race' }, green + 7100)
  assert.equal(again.mode, 'race')
  await sync(1, { cmd: 'join', mode: 'race' }, green + 7110)
  const race = await sync(0, { cmd: 'start', id: again.id }, green + 7200)
  assert.equal(race.battle, undefined)
  assert.equal(race.drivers[0].car.kit, undefined)
  const stale = await drive(1, 440, [], green + 7300)
  assert.equal(stale.phase, 'result')
  assert.equal(stale.mode, 'items')
  const illegal = await sync(
    0,
    { cmd: 'drive', id: again.id, through: 1, keys: [[0, 257]] },
    green + 11300,
  )
  assert.equal(illegal.error, 'input')
})

test('飞车道具战 · 弱网下本地短按即时生效，迟到的回包和补发不吞键、不重复消耗', async (t) => {
  const ms = (tick) => Math.ceil((tick * 1000) / 60)
  for (const gap of [84, 120]) {
    const { ids, sync } = await partyFixture(t)
    const join = { cmd: 'join', mode: 'items', track: 'river' }
    const { id } = (await sync(0, { circuit: join })).circuit
    await sync(1, { circuit: join })
    const start = (await sync(0, { circuit: { cmd: 'start', id } })).circuit
    const green = 2000 - start.elapsed
    const send = async (i, circuit, tick) => {
      const s = (await sync(i, { circuit }, green + ms(tick))).circuit
      assert.equal(s.error, undefined)
      return s
    }
    const drive = (tick, keys = []) => ({ cmd: 'drive', id, through: tick, keys })
    const run = reconcile(null, structuredClone(start), ids[1], start.elapsed, 0)
    advance(run, ms(1), 33)
    for (const tick of [60, 120, 169]) {
      advance(run, ms(tick), 1)
      await send(0, drive(tick, tick === 60 ? [[0, 1]] : []), tick)
      reconcile(run, await send(1, command(run), tick), ids[1], ms(tick), 0)
    }
    const inFlight = command(run)
    const end = 169 + gap
    advance(run, ms(180), 1)
    advance(run, ms(181), 1, 256)
    assert.equal(run.mine.car.kit.used, 1)
    assert.equal(run.battle.peels.length, 1)
    advance(run, ms(end), 1)
    const press = [[180, 257], [181, 1]]
    const other = await send(0, drive(end, press), end)
    const late = await send(1, inFlight, end)
    assert.equal(late.drivers[1].through, 169)
    if (gap === 84) {
      assert.equal(late.battle.tick, 169)
      assert.deepEqual(late.drivers[0].keys, press)
      const outside = await send(2, null, end)
      assert.ok(outside.drivers.every((d) => !d.car && !d.keys && d.through === undefined))
      const peer = reconcile(null, other, ids[0], ms(end), 0)
      advance(peer, ms(end), 1)
      assert.equal(peer.mine.car.kit.used, 1)
      assert.deepEqual(command(peer).keys, [])
    } else {
      assert.equal(late.battle.tick, end - 24)
      assert.equal(late.drivers[1].car.mask, 0)
    }
    reconcile(run, late, ids[1], ms(end), 0)
    assert.equal(run.mine.car.kit.used, 1)
    assert.equal(run.drivers[0].car.kit.used, 1)
    const retry = command(run)
    assert.deepEqual(retry.keys, press)
    await send(1, retry, end) // Drop the first acknowledgement.
    const confirmed = await send(1, retry, end)
    assert.equal(confirmed.battle.tick, end)
    assert.deepEqual(confirmed.battle, run.battle)
    assert.deepEqual(confirmed.drivers[1].car, JSON.parse(JSON.stringify(run.mine.car)))
    reconcile(run, confirmed, ids[1], ms(end), 0)
    assert.deepEqual(command(run).keys, [])
    assert.equal(run.mine.car.kit.used, 1)
  }
})

test('飞车道具战 · 两圈对战只提交按键，远端道具统计与排名与逐帧模拟一致', async (t) => {
  const send = await service(t)
  const p = participant()
  const { room } = await send(p)
  const people = [p, participant(room)]
  await send(people[1])
  async function sync(i, circuit, now) {
    const player = people[i]
    const state = (
      await send({ ...player, room, op: 'sync', sequence: ++player.sequence, circuit }, 200, now)
    ).circuit
    assert.equal(state.error, undefined)
    return state
  }
  const { id } = await sync(0, { cmd: 'join', mode: 'items' }, 1200)
  await sync(1, { cmd: 'join' }, 1300)
  const start = await sync(0, { cmd: 'start', id }, 1600)
  const green = 1600 - start.elapsed
  const drivers = start.drivers
  const battle = startBattle(drivers, start.battle.seed)
  const pending = [[], []]
  let final
  for (let tick = 0; tick < 60 * 300; tick++) {
    const masks = drivers.map((d, i) => {
      const next = d.car.finish ? 0 : botInput(battle, drivers, d)
      if (!d.car.finish && next !== d.car.mask) pending[i].push([tick, next])
      return next
    })
    stepBattle(battle, drivers, masks)
    const through = battle.tick
    if (through % 15) continue
    const now = green + Math.ceil((through * 1000) / 60)
    for (const i of through % 2 ? [1, 0] : [0, 1]) {
      if (final?.phase === 'result') break
      final = await sync(i, { cmd: 'drive', id, through, keys: pending[i].splice(0) }, now)
    }
    if (final.phase === 'result') break
  }
  const scores = (ds) =>
    ds
      .slice()
      .sort(order)
      .map(({ seat, car: c }) => [
        seat,
        c.times,
        c.finish,
        c.kit.picked,
        c.kit.used,
        c.kit.blocks,
        c.kit.hits,
      ])
  assert.equal(final.phase, 'result')
  assert.ok(final.drivers.some((d) => d.car.kit.hits > 0))
  assert.deepEqual(scores(final.drivers), scores(drivers))
})

for (const direct of [true, false])
  test(
    '异闻录仅允许在场的 administer 跳至撤离，全房同步 · ' + (direct ? '直接撤离' : '先进入二阶段'),
    async (t) => {
      const send = await service(t)
      const a = participant()
      a.room = (await send(a)).room
      const b = participant(a.room)
      await send(b)
      let now = 1100
      function sync(p, nickname, cmd) {
        return send(
          { ...p, nickname, op: 'sync', sequence: ++p.sequence, match: { night: true, ...cmd } },
          200,
          now++,
        )
      }
      await sync(a, 'dolts', { ready: true })
      await sync(b, 'administer', { ready: true })
      const {
        match: { round },
      } = await sync(a, 'dolts', { ready: true, start: true })
      assert.ok(round)
      const cmd = { round, skipFirst: true }
      assert.equal((await sync(a, 'dolts', cmd)).match.night.done, 0)
      const exit = { round, skipToExit: true }
      assert.equal((await sync(a, 'dolts', exit)).match.night.done, 0)
      if (!direct) {
        assert.equal((await sync(b, 'administer', cmd)).match.night.done, 7)
        assert.equal((await sync(a, 'dolts', { round })).match.night.done, 7)
        assert.equal((await sync(b, 'administer', cmd)).match.night.done, 7)
      }
      assert.equal((await sync(b, 'administer', exit)).match.night.done, 15)
      assert.equal((await sync(a, 'dolts', { round })).match.night.done, 15)
      assert.equal((await sync(b, 'administer', cmd)).match.night.done, 15)
    },
  )

test('晚归者 · 缓冲期内不因冲刺加速，结束后持续冲刺仍被追上，步行可脱离', () => {
  for (const grace of Object.values(encounterGrace)) {
    const m = { seen: 0, windup: 0 }
    let distance = 19
    let hit = false
    for (let frame = 1; frame <= 1200; frame++) {
      const t = frame / 60
      const speed = pursuitSpeed(1, false, false, false, t < grace)
      assert.equal(speed, t < grace ? 2.1 : 12)
      distance = Math.max(2.8, distance + (8.5 - speed) / 60)
      const near = distance < attackReach(1)
      hit = attackReady(m, near, near && t > grace, 1 / 60)
      if (hit) {
        assert.ok(t > grace + 1)
        break
      }
    }
    assert.ok(hit)
    assert.ok(pursuitSpeed(1, false, true, false) < 5)
    assert.equal(pursuitSpeed(1, false, true, false, true), 2.1)
  }
})

test('普通阶段伪人从现形开始计时，追满八秒或拉开十五米即停止', () => {
  const m = {kind:3, start:0, disguise:0}
  assert.equal(encounterExpired(m, 10, 16), false)
  m.disguise = null
  m.revealed = 10
  assert.equal(encounterExpired(m, 17.99, 14.99), false)
  assert.equal(encounterExpired(m, 18, 4), true)
  assert.equal(encounterExpired(m, 12, 15), true)
  assert.equal(encounterExpired({kind:1,start:0}, 18, 20), false)
})

test('模仿者现形后追速为每秒 5.5 米', () => {
  assert.ok(impostorReach === 3.6 && impostorReach < attackReach(1) && impostorReach < impostorReveal)
  assert.equal(pursuitSpeed(3, false, false, true), 5)
  for (const obeying of [true, false]) {
    const speed = pursuitSpeed(3, false, obeying, false)
    assert.equal(speed, 5.5)
    assert.equal(pursuitSpeed(3, false, obeying, false, true), speed)
    assert.equal(indoorPace(speed, false), 4.125)
    assert.equal(pursuitSpeed(3, true, obeying, false), 5.5)
  }
})

test('异闻录违规追击快于冲刺，守规时晚归者仍会逼近、查寝人停步', () => {
  for (let kind = 0; kind < 4; kind++) {
    if (kind !== 3) assert.ok(pursuitSpeed(kind, false, false, false) > 8.5)
    const finalSpeed = pursuitSpeed(kind, true, false, false)
    assert.ok(finalSpeed > [5.2, 6.2, 5.5, 5.4][kind] && finalSpeed < 8.5)
    if (kind === 3) continue
    const slow = pursuitSpeed(kind, false, true, false)
    if (kind === 1) assert.ok(slow > 0 && slow < 2.9)
    else assert.equal(slow, 0)
  }
  for (let kind = 0; kind < 4; kind++) {
    assert.equal(pursuitSpeed(kind, true, false, false), pursuitSpeed(kind, true, true, false))
  }
})

test('异闻录解除限制仅对本局管理员生效，关闭后正常扣血', async (t) => {
  const send = await service(t)
  const a = participant()
  a.room = (await send(a)).room
  const b = participant(a.room)
  await send(b)
  let now = 1100
  function sync(p, nickname, cmd, pose = p.pose) {
    return send(
      { ...p, nickname, pose, op: 'sync', sequence: ++p.sequence, match: { night: true, ...cmd } },
      200,
      now++,
    )
  }
  await sync(a, 'administer', { ready: true })
  await sync(b, 'guest', { ready: true })
  const {
    match: { round },
  } = await sync(a, 'administer', { ready: true, start: true })
  const cmd = { round, unrestricted: true, wounds: 35 }
  const bike = [10, 20, 0, 5, 1]
  const guest = await sync(b, 'guest', cmd, bike)
  assert.equal(guest.match.health, 65)
  assert.equal(guest.players.find((p) => p.id === guest.self).pose[4], 0)
  const admin = await sync(a, 'administer', cmd, bike)
  assert.equal(admin.match.health, 100)
  assert.deepEqual(admin.players.find((p) => p.id === admin.self).pose, bike)
  const heli = [10, 20, 0, 20, 2, 0, 0, 0, 1, 0, 0, 5, 12, 1]
  const flight = await sync(a, 'administer', cmd, heli)
  assert.deepEqual(flight.players.find((p) => p.id === flight.self).pose, heli)
  assert.equal((await sync(a, 'administer', { round, wounds: 70 }, [0, 0, 0, 0, 0])).match.health, 65)
})

test('错层 · 独立报名、同场同步、按人防重放、暂停、换层和分别撤离', async (t) => {
  const send = await service(t)
  const a = participant()
  a.room = (await send(a)).room
  const b = participant(a.room),
    c = participant(a.room)
  await send(b)
  await send(c)
  let now = 2000,
    round = 0
  function update(p, options = {}) {
    return send(
      {
        ...p,
        nickname: p === c ? 'administer' : '',
        op: 'sync',
        sequence: ++p.sequence,
        match: { night: true, shift: true, round, ...options },
      },
      200,
      (now += 35),
    )
  }
  await update(c, { shift: false, ready: true })
  await update(a, { ready: true })
  await update(b, { ready: true })
  let r = await update(a, { ready: true, start: true, difficulty: 2 })
  round = r.match.round
  assert.equal(r.match.night.difficulty, 2)
  const roster = r.players.filter((p) => p.playing)
  assert.equal(roster.length, 2)
  assert.equal(r.match.night.shift, 1)
  const pos = (p, m, i) => {
    p.pose = campusPose(m, point(m, i))
  }
  let m = layout(round, 0)
  pos(a, m, m.start)
  pos(b, m, m.start)
  await update(a)
  r = await update(b)
  const state = () => r.match.night
  const cmd = (seat, n, answer) => ({
    level: m.level,
    type: 'use',
    id: state().people[seat].ack + 1,
    arg: { id: n.id, answer, lap: state().lap },
  })
  const supply = m.nodes.find((n) => n.i === m.start)
  const act = cmd(0, supply)
  r = await update(a, { act })
  assert.equal(state().people[0].bells, 2)
  r = await update(a, { act })
  assert.equal(state().people[0].bells, 2)
  const before = state().rev
  r = await update(c, { act, skipToExit: true })
  assert.equal(state().rev, before)
  r = await update(c, { shift: false, skipToExit: true })
  assert.equal(state().done, 0)
  await update(a, { pause: true })
  const light = { id: 1, level: 0, type: 'lamp' }
  now += 3000
  r = await update(b, { act: light })
  assert.equal(state().people[1].lamp, false)
  assert.equal(r.match.paused, true)
  await update(a, { pause: false })
  r = await update(b, { act: light })
  assert.equal(state().people[1].lamp, true)
  assert.ok(state().at < 2)
  for (const [step, level] of shortRoute.entries()) {
    m = layout(round, level)
    assert.equal(state().level, level)
    assert.equal(state().difficulty, 2)
    pos(a, m, m.start)
    pos(b, m, m.start)
    if (level === hub) {
      const n = m.tasks.find((t) => t.to === shortRoute[step + 1])
      for (const [i, player] of [a, b].entries()) {
        pos(player, m, n.i)
        r = await update(player, { act: cmd(i, n) })
        if (i === 0) assert.equal(state().people[0].board, n.id)
      }
      continue
    }
    if (level === landing) {
      for (let i = 0; i < mirrorSteps; i++) {
        const n = m.nodes[reflection(round, state().done).right]
        const p = i % 2 === 0 ? a : b
        pos(p, m, n.i)
        r = await update(p, { act: cmd(i % 2, n) })
      }
      continue
    }
    if (level < 3) {
      const tasks = level === 0 ? orderedClocks(m) : m.tasks
      for (const [i, n] of tasks.entries()) {
        const p = i % 2 ? b : a
        pos(p, m, n.i)
        let answer = ''
        if (level === 1) for (let j = 0; j < 3; j++) while (pump(round, n.index, answer)[j]) answer += j
        r = await update(p, { act: cmd(i % 2, n, answer) })
        assert.ok(checked(state(), n))
      }
    }
    pos(a, m, m.gate)
    r = await update(a, { act: cmd(0, m.exit, m.code) })
    assert.equal(state().level, level)
    if (level !== 3) assert.ok(state().people[0].waiting)
    else {
      assert.ok(r.players.find((p) => p.id === r.self).escaped)
      assert.equal(state().escaped, 1)
      assert.equal(r.match.round, round)
    }
    pos(b, m, m.gate)
    r = await update(b, { act: cmd(1, m.exit, m.code) })
  }
  assert.equal(state().escaped, 2)
  assert.equal(r.match.round, 0)
})

test('错层 · 六人分别领取补给，近讲标记按席位关闭和过期', async (t) => {
  const send = await service(t)
  const owner = participant()
  owner.room = (await send(owner)).room
  const team = [owner]
  while (team.length < seats.length) {
    const guest = participant(owner.room)
    await send(guest)
    team.push(guest)
  }
  let now = 1700,
    round = 0
  const sync = (p, fields = {}) =>
    send(
      {
        ...p,
        op: 'sync',
        sequence: ++p.sequence,
        match: { night: true, shift: true, round, ...fields },
      },
      200,
      (now += 21),
    )
  for (const p of team) await sync(p, { ready: true })
  const start = await sync(owner, { ready: true, start: true })
  round = start.match.round
  assert.equal(start.players.filter((p) => p.playing).length, 6)
  const m = layout(round, 0)
  const supply = m.nodes.find((n) => n.i === m.start)
  const act = { id: 1, level: 0, type: 'use', arg: { id: supply.id } }
  for (const [i, p] of team.entries()) {
    p.pose = campusPose(m, spawn(m, i))
    await sync(p)
  }
  // A burst of concurrent actions can contend on the revision. Retry the
  // unconfirmed idempotent action at the next sync, as the clients do.
  await Promise.all(team.map((p) => sync(p, { act })))
  for (const [seat, p] of team.entries())
    await sync(p, { act, voice: seat === 4 ? 2 : seat === 2 ? 1 : undefined })
  let state = (await sync(owner)).match.night
  assert.equal(Object.keys(state.people).length, 6)
  for (const [seat, p] of Object.entries(state.people)) {
    assert.equal(p.ack, 1)
    assert.equal(p.bells, 2)
    assert.equal(p.voice > state.at, seat === '4' || seat === '2')
    assert.equal(p.speech > state.at, seat === '4')
  }
  state = (await sync(team[2])).match.night
  assert.equal(state.people[2].voice, undefined)
  now += 650
  state = (await sync(owner)).match.night
  assert.ok(state.people[4].voice > state.at)
  assert.ok(!(state.people[4].speech > state.at))
  now += 2000
  state = (await sync(owner)).match.night
  assert.ok(!Object.values(state.people).some((p) => p.voice > state.at || p.speech > state.at))
})

test('最终追逐补位偏向玩家朝向，同时允许后方刷新', () => {
  let seed = 17
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const active = Array.from({ length: 5 }, () => ({ x: 0, z: 30 }))
  for (const yaw of [0, Math.PI]) {
    let ahead = 0
    for (let i = 0; i < 1000; i++) {
      const [m] = escapeBatch(active, 0, 0, 0, random, () => false, yaw)
      if (m.z * Math.cos(yaw) > 0) ahead++
    }
    assert.ok(ahead > 550 && ahead < 750)
  }
})

test('最终阶段从四周按距离补足六只，单只离开也立即补位', () => {
  let seed = 73
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const sectors = new Set()
  for (let i = 0; i < 120; i++) {
    const spawn = (active, blocked = () => false) => escapeBatch(active, 0, 0, i % 4, random, blocked)
    const first = spawn([])
    assert.equal(first.length, 6)
    assert.equal(new Set(first.map((m) => m.kind)).size, 4)
    const angles = first.map((m) => Math.atan2(m.x, m.z))
    assert.ok(escapeGap(angles) >= Math.PI / 2)
    for (const a of angles) sectors.add(Math.floor(((a + Math.PI) * 4) / Math.PI))
    assert.deepEqual(spawn(first), [])
    first[0].z = escapeRadius + 1
    const active = first.filter((m) => Math.hypot(m.x, m.z) <= escapeRadius)
    const added = spawn(active)
    assert.equal(added.length, 1)
    assert.ok(Math.hypot(added[0].x, added[0].z) >= 12)
    assert.deepEqual(
      spawn([], () => true),
      [],
    )
  }
  assert.equal(sectors.size, 8)
})

test('错层 · 双端积攒三枚线路章，跨区换乘、双台断电与重接、隐蔽出口和逐人上车', async (t) => {
  const send = await service(t),
    a = participant()
  a.room = (await send(a)).room
  const b = participant(a.room)
  await send(b)
  let now = 2000,
    round = 0,
    state,
    map,
    reply
  const sync = async (p, options = {}, delay = 50) => {
    reply = await send(
      {
        ...p,
        op: 'sync',
        sequence: ++p.sequence,
        match: { night: true, shift: true, round, ...options },
      },
      200,
      (now += delay),
    )
    state = reply.match.night
  }
  const shift = (p, i) => {
    p.pose = campusPose(map, point(map, i))
  }
  const input = (p, type, arg) =>
    sync(p, {
      act: { id: (state.people[p === a ? 0 : 1]?.ack || 0) + 1, type, level: state.level, arg },
    })
  const use = async (p, n, answer) => {
    shift(p, n.i)
    await input(p, 'use', { id: n.id, lap: state.lap, answer })
  }
  await sync(a, { ready: true })
  await sync(b, { ready: true })
  await sync(a, { ready: true, start: true, difficulty: 0 })
  round = reply.match.round
  const path = [...fullRoute.slice(0, -1), district]
  for (const [j, l] of path.entries()) {
    assert.equal(state.level, l)
    map = layout(round, l)
    shift(a, map.start)
    shift(b, map.east ?? map.start)
    await sync(a)
    await sync(b)
    if (l === hub) {
      const target = map.tasks.find((n) => n.to === path[j + 1])
      if (target.hidden) {
        assert.equal(state.stamps, 7)
        assert.equal(state.pass, true)
        await use(a, target)
        assert.equal(state.people[0].waiting, false)
        await input(a, 'scan')
      }
      await use(a, target)
      assert.equal(state.people[0].board, target.id)
      await use(
        b,
        map.tasks.find((n) => n.bit && n !== target),
      )
      assert.equal(state.people[1].waiting, false)
      await use(b, target)
      continue
    }
    if (l === lab) {
      assert.equal(state.east, 2)
      assert.equal(state.split, true)
      const [west, east] = map.tasks,
        answer = map.leads.map((i) => map.spectrum[i]).join('')
      await input(a, 'scan')
      await use(a, west)
      await use(a, west)
      assert.ok(state.sent > state.at)
      shift(a, map.start)
      await sync(a)
      await use(b, east, answer)
      assert.equal(state.done, 0)
      assert.equal(state.link, 0)
      await use(a, west)
      await use(b, east, answer)
      assert.equal(state.done, 1)
    } else {
      const targets = tour(round, map, path[j + 1]).filter(
        (n) => !['seam', 'gate', 'bus'].includes(n.type),
      )
      for (const [i, n] of targets.entries()) {
        let answer = ''
        if (n.type === 'valve')
          for (let d = 0; d < 3; d++) while (pump(round, n.index, answer)[d]) answer += d
        await use(i % 2 ? b : a, n, answer)
      }
      if (l === landing) continue
      if (l === district) {
        await use(a, map.exit)
        assert.equal(state.escaped, 0)
        for (let i = 0; i < 15; i++) await sync(i % 2 ? b : a, {}, 1000)
      }
    }
    await use(a, map.exit, map.code)
    assert.equal(state.level, l)
    if (l === district) assert.equal(state.escaped, 1)
    else assert.ok(state.people[0].waiting)
    await use(b, map.exit, map.code)
  }
  assert.equal(state.escaped, 2)
  assert.equal(reply.match.round, 0)
})

test('凌晨两点 · 开局快照、确认阅读、管理员回程与隐藏结局', async (t) => {
  const { sync } = await partyFixture(t, [[0, -90, 0, 0, 0]])
  const cmd = { night: true, story: true, ready: true }
  const play = async (time, match, pose) =>
    (await sync(0, { nickname: 'administer', match, ...(pose ? { pose } : {}) }, time)).match
  await play(2000, cmd)
  const { round, night } = await play(2300, { ...cmd, start: true })
  assert.ok(round)
  assert.equal(night.cast.length, 1)
  assert.equal(night.mode, 'intro')
  const tick = { round, night: true, storyTick: true }
  for (let i = 1; i * 4000 < night.until; i++) await play(round + 4000 * i, tick)
  const timeline = round + (durations[0] - 22) * 1000
  const act = (seq, stage, op, value) => ({ ...tick, storyAction: { seq, stage, op, value } })
  const r = await play(timeline + 22500, act(1, 0, 'take'), [-85.3, 891, 0, 0, 0, 9.45])
  assert.deepEqual(r.night.queue, ['ticket1'])
  const read = act(2, 0, 'read', r.night.readAt)
  read.storyAction.item = 'ticket1'
  await play(timeline + 26500, read)
  assert.equal((await play(timeline + 27499, tick)).night.stage, 0)
  assert.equal((await play(timeline + 27500, tick)).night.stage, 1)
  assert.equal((await play(timeline + 30000, act(3, 1, 'jump', 11))).night.mode, 'vote')
  assert.equal((await play(timeline + 34000, act(4, 4, 'vote', 1))).night.back, true)
  await play(timeline + 39000, tick)
  const end = await play(timeline + 44000, act(5, 4, 'exit'), [-83.2, 892.55, 0, 0, 0, 9.45])
  assert.equal(end.round, 0)
  assert.equal(end.night.hidden, 1)
  await play(timeline + 45000, cmd)
  const again = await play(timeline + 45500, { ...cmd, start: true })
  assert.equal(again.night.cleared, 1)
  assert.equal(again.night.until, replaySeconds * 1000)
  const retry = { night: true, round: again.round, storyTick:true }
  for (let i = 1; i * 4000 < again.night.until; i++) assert.equal((await play(again.round + i * 4000, retry)).night.mode, 'intro')
  assert.equal((await play(again.round + again.night.until, retry)).night.mode,'task')
})

test('凌晨两点 · 同游玩家先上车后观战，分开结算并保留装扮', async (t) => {
  const { sync } = await partyFixture(t, [
    [0, -90, 0, 0, 0, 0, 2, 0],
    [1, -90, 0, 0, 0, 0, 7, 1],
  ])
  const ready = { night: true, story: true, ready: true }
  const play = async (i, time, match, pose) =>
    (await sync(i, { nickname: i ? '乘客' : 'administer', match, ...(pose ? { pose } : {}) }, time))
      .match
  await play(0, 2000, ready)
  await play(1, 2050, ready)
  const { round, night } = await play(0, 2200, { ...ready, start: true })
  assert.deepEqual(
    night.cast.map((p) => p.look),
    [2, 7],
  )
  const tick = { night: true, round }
  const skip = { ...tick, storyAction: { op: 'jump', seq: 1, value: 4 } }
  assert.equal((await play(1, 2250, skip)).night.stage, 0)
  const result = await play(0, 2300, skip)
  assert.equal(result.night.stage, 4)
  const { storyRoute } = await import('../src/absence/story.js')
  const p = storyRoute(round)[4]
  await play(0, 7400, tick)
  await play(1, 7500, tick)
  const ride = await play(0, 12400, { ...tick, storyAction: { op: 'exit', seq: 2, stage: 4 } }, [
    p.x,
    p.z,
    0,
    0,
    0,
    p.level,
  ])
  assert.equal(ride.round, round)
  assert.deepEqual(ride.night.boarded, [0])
  const end = await play(1, 12500, { ...tick, wounds: 100 })
  assert.equal(end.round, 0)
  assert.equal(end.night.escaped, 1)
  assert.deepEqual(end.night.boarded, [0])
  assert.equal(end.night.cast[1].outfit, 1)
  const retry = await play(1, 13100, { ...ready, start: true })
  assert.equal(retry.night.until, replaySeconds * 1000)
  const lost = await play(1, 13900, { night: true, round: retry.round, wounds: 100 })
  assert.equal(lost.round, 0)
  const next = await play(1, 15000, { ...ready, start: true })
  assert.equal(next.night.cleared, 1)
  assert.equal(next.night.until, replaySeconds * 1000)
})

test('凌晨两点 · 首局全员失败不解锁花盆镜头', async (t) => {
  const { play } = await partyFixture(t, [[0, -90, 0, 0, 0]])
  const start = { night: true, story: true, ready: true, start: true }
  const { round, night } = (await play(0, start, 2000)).match
  assert.equal(night.until, durations[0] * 1000)
  const end = await play(0, { night: true, round, wounds: 100 }, 2900)
  assert.equal(end.match.round, 0)
  const retry = (await play(0, start, 3900)).match
  assert.equal(retry.night.cleared, undefined)
  assert.equal(retry.night.until, durations[0] * 1000)
})

test('凌晨两点 · 旁观管理按局和玩家授权，不占任务席位，恢复限制立即生效', async (t) => {
  const { ids, sync, play } = await partyFixture(t)
  const ready = { night: true, story: true, ready: true }
  await play(0, ready, 2000)
  await play(1, ready, 2010)
  const { round } = (await play(0, { ...ready, start: true }, 2200)).match
  const view = { view: 'night', watch: true }
  const tick = { round, night: true, unrestricted: true }
  let time = 2300
  const manage = async (op, value, target = ids[1], cmd = {}) =>
    (
      await sync(
        2,
        {
          nickname: 'administer',
          match: { ...view, direct: { round, seq: time, op, value, target, ...cmd } },
        },
        ++time,
      )
    ).match.night
  await sync(2, { nickname: 'administer', match: view }, ++time)
  const forged = await play(3, { ...view, direct: { round, seq: 1, op: 'jump', value: 3 } }, ++time)
  assert.equal(forged.match.night.stage, 0)
  assert.equal((await manage('jump', 3, undefined, { round: round - 1 })).stage, 0)
  const s = await manage('jump', 2)
  assert.equal(s.stage, 2)
  assert.deepEqual(s.team.seats, [0, 1])
  assert.equal((await manage('free', true, ids[2])).supervision, undefined)
  const granted = await manage('free', true)
  assert.deepEqual(granted.supervision[1], { id: ids[1], free: true })
  const point = [20, -110, 0, 1, 0.115]
  const moved = await manage('move', point)
  assert.deepEqual(moved.supervision[1].move.point, point)
  assert.equal(moved.supervision[0], undefined)
  assert.equal((await manage('move', [2000, 0, 0, 0, 0])).rev, moved.rev)
  assert.equal((await manage('move', point, ids[1], { seq: 1 })).rev, moved.rev)
  assert.equal((await manage('spawn', 4, ids[1], { stage: 2 })).rev, moved.rev)
  assert.equal((await manage('spawn', 0, ids[1], { stage: 1 })).rev, moved.rev)
  const order = await manage('spawn', 0, ids[1], { stage: 2 })
  assert.equal(order.supervision[1].spawn.kind, 0)
  assert.equal(order.supervision[1].spawn.rev, order.rev)
  assert.equal(order.supervision[1].free, true)
  assert.equal(order.supervision[0], undefined)
  const ride = [20, -110, 0, 1, 1]
  const allowed = await sync(1, { match: { ...tick, wounds: 1 }, pose: ride }, ++time)
  assert.equal(allowed.players.find((p) => p.id === ids[1]).pose[4], 1)
  const denied = await sync(0, { match: { ...tick, wounds: 1 }, pose: ride }, ++time)
  assert.equal(denied.players.find((p) => p.id === ids[0]).pose[4], 0)
  assert.equal(denied.match.health, allowed.match.health - 1)
  await manage('free', false)
  const restored = await play(1, { ...tick, wounds: 2 }, ++time)
  assert.equal(restored.match.health, allowed.match.health - 1)
  await play(0, { round, night: true, pause: true }, ++time)
  assert.equal((await manage('jump', 4)).stage, 2)
})

test('凌晨两点 · 淘汰后的管理员能观战管理，不能转移已淘汰玩家', async (t) => {
  const { sync, play, ids } = await partyFixture(t)
  const ready = { night: true, story: true, ready: true }
  await play(0, ready, 2000)
  await sync(1, { nickname: 'administer', match: ready }, 2020)
  const { round } = (await play(0, { ...ready, start: true }, 2100)).match
  const act = async (time, op, value, target) =>
    (
      await sync(
        1,
        {
          nickname: 'administer',
          match: { night: true, round, direct: { round, seq: time, op, value, target } },
        },
        time,
      )
    ).match.night
  assert.equal((await act(2150, 'free', true, ids[0])).supervision, undefined)
  await sync(1, { nickname: 'administer', match: { night: true, round, out: true } }, 2200)
  assert.equal((await act(2300, 'jump', 3)).stage, 3)
  assert.equal((await act(2350, 'move', [0, -90, 0, 0, 0], ids[1])).supervision, undefined)
  assert.equal((await act(2400, 'free', true, ids[0])).supervision[0].id, ids[0])
})

test('异闻录 · 晚归者和查寝人只转给同层违规玩家，重复请求不再次转移', async (t) => {
  const { sync, play } = await partyFixture(t)
  const ready = { night: true, story: true, ready: true }
  await play(0, ready, 2000)
  await play(1, ready, 2010)
  const { round } = (await play(0, { ...ready, start: true }, 2200)).match
  const match = { night: true, round }
  await sync(2, { nickname:'administer', match:{ view:'night',watch:true } }, 2250)
  await sync(2, { nickname:'administer', match:{ view:'night',watch:true,direct:{round,seq:1,op:'jump',value:2} } },2300)
  const pass = async (seq,kind,now,speed=0) => (await sync(0, {
    pose:[0,-90,0,speed,0], entities:[[kind,0,0,-8200,0]],
    match:{...match,storyAction:{seq,stage:2,op:'handoff', value:{target:1,kind,x:0,z:-82}}}
  },now)).match.night
  await sync(1,{match,pose:[3,-90,0,8,0]},2400)
  assert.equal((await pass(1,1,2450,8)).handoffs,undefined)
  assert.equal((await pass(2,0,2500)).handoffs,undefined)
  assert.equal((await pass(3,1,2550)).handoffs[0].target,1)
  assert.equal((await pass(3,1,2600)).handoffs[0].at,2550-round)
  await sync(1,{match,pose:[3,-90,0,0,0]},3700)
  assert.equal((await pass(4,2,3750)).handoffs[0].kind,1)
  await sync(1,{match,pose:[3,-90,0,0,0],entities:[[5,1,0]]},3800)
  assert.equal((await pass(5,2,3850)).handoffs[0].kind,2)
  await sync(1,{match,pose:[2,-82,0,0,0]},4900)
  assert.equal((await pass(6,0,5050)).handoffs[0].kind,0)
})

test('最终追逐 · 室外双人共享十二只，换人后过滤原主残留快照，分开后归还名额', async (t) => {
  const { sync, play } = await partyFixture(t)
  const ready = { night: true, story: true, ready: true }
  await play(0, ready, 2000)
  await play(1, ready, 2010)
  const { round } = (await play(0, { ...ready, start: true }, 2200)).match
  const match = { night: true, round }
  await sync(2, { nickname: 'administer', match: { view: 'night', watch: true } }, 2250)
  const jump = await sync(
    2,
    {
      nickname: 'administer',
      match: { view: 'night', watch: true, direct: { round, seq: 1, op: 'jump', value: 4 } },
    },
    2300,
  )
  assert.equal(Object.keys(jump.match.night.chasePool).length, 12)
  const row = [3, 1200, 0, -9000, 0, -1, 2, 0, 100, 0, 0, 0]
  const pass = (seq, at, slot = 0) =>
    sync(
      0,
      {
        pose: [0, -90, 0, 0, 0],
        entities: [row],
        match: {
          ...match,
          storyAction: {
            seq,
            stage: 4,
            op: 'handoff',
            value: { target: 1, kind: 3, x: 12, z: -90, slot },
          },
        },
      },
      at,
    )
  await sync(1, { match, pose: [8, -90, 0, 0, 0] }, 2400)
  assert.equal((await pass(1, 2500)).match.night.chasePool[0], 0)
  assert.equal((await pass(2, 15000, 2)).match.night.chaseTransfers, undefined)
  const moved = await pass(3, 15100)
  assert.equal(moved.match.night.chasePool[0], 1)
  assert.equal(moved.players[0].entities.length, 0)
  const joined = await sync(1, { match, pose: [8, -90, 0, 0, 0], entities: [row] }, 15200)
  assert.deepEqual(joined.players[1].entities, [row])
  const split = await sync(1, { match, pose: [80, -90, 0, 0, 0], entities: [row] }, 15300)
  assert.equal(split.match.night.chasePool[0], 0)
  assert.equal(split.players[1].entities.length, 0)
})

test('异闻录 · 房间裁定调查刷新，同层共享、异层独立，切换阶段清空旧名额', async (t) => {
  const { sync, play } = await partyFixture(t)
  const ready = { night: true, story: true, ready: true }
  await play(0, ready, 2000)
  await play(1, ready, 2010)
  const { round } = (await play(0, { ...ready, start: true }, 2200)).match
  const match = { night: true, round }
  const watch = { view: 'night', watch: true }
  await sync(2, { nickname: 'administer', match: watch }, 2250)
  const jump = (stage, now) =>
    sync(
      2,
      {
        nickname: 'administer',
        match: { ...watch, direct: { round, seq: stage, op: 'jump', value: stage } },
      },
      now,
    )
  const request = async (seat, stage, zone, now, count = 1) => {
    const storyAction = { stage, seq: now, op: 'encounter', value: { kind: 1, count } }
    const r = await sync(seat, { entities: [[5, 0, 0, zone]], match: { ...match, storyAction } }, now)
    return r.match.night.encounters?.[seat]?.seq === now
  }
  await jump(2, 2300)
  await sync(1, { match, entities: [[5, 0, 0, 102]] }, 2400)
  assert.equal(await request(0, 2, 102, 2500), true)
  assert.equal(await request(1, 2, 102, 2501), false)
  await sync(
    0,
    {
      match,
      entities: [
        [1, 0, 0, -8500, 0],
        [5, 0, 0, 102],
      ],
    },
    6400,
  )
  assert.equal(await request(1, 2, 102, 6600), false)
  assert.equal(await request(1, 2, 101, 6700), true)
  await jump(3, 6800)
  assert.equal(await request(0, 3, 102, 6900, 2), false)
  assert.equal(await request(0, 3, 0, 7000, 2), true)
  assert.equal(await request(1, 3, 0, 9499), false)
  assert.equal(await request(1, 3, 0, 9500), true)
})

test('六人分散时房间下发三十六个名额，最后一席的怪物和手电可同时同步', async (t) => {
  const poses = Array.from({ length: 6 }, (_, i) => [i * 50, -90, 0, 0, 0])
  const { sync, play } = await partyFixture(t, poses)
  const ready = { night: true, story: true, ready: true }
  for (let i = 0; i < 6; i++) await play(i, ready, 2000 + i)
  const { round } = (await play(0, { ...ready, start: true }, 2200)).match
  const match = { night: true, round }
  await sync(0, { nickname: 'administer', match }, 2300)
  await sync(
    0,
    { nickname: 'administer', match: { ...match, storyAction: { seq: 1, op: 'jump', value: 4 } } },
    2400,
  )
  for (let i = 0; i < 5; i++) await sync(i, { match, pose: poses[i] }, 12500 + i)
  const rows = Array.from({ length: 6 }, (_, i) => [1, 25000, 0, -8500, 0, -1, 2, 0, 100, 0, 0, 30 + i])
  const result = await sync(5, { match, pose: poses[5], entities: [...rows, [5, 1, 0]] }, 12600)
  assert.equal(Object.keys(result.match.night.chasePool).length, 36)
  assert.deepEqual(result.players[5].entities, rows)
  assert.deepEqual(result.players[5].nightGear, [1, 0])
  for (let i = 0; i < 6; i++) {
    const together = await sync(i, { match, pose: [i, -90, 0, 0, 0] }, 13000 + i)
    if (i === 5) assert.equal(Object.keys(together.match.night.chasePool).length, 12)
  }
})

test('凌晨两点 · 团灭由首位报名者决定，回退一章保留支线并隔离旧伤害', async t => {
  const { sync } = await partyFixture(t, [[0,-90,0,0,0], [0,-88,0,0,0]])
  const play = async (seat, match, time) => (await sync(seat, { nickname: seat ? '伙伴' : 'administer', match }, time)).match
  const ready = {night:true,story:true,ready:true}
  await play(0, ready, 2000)
  await play(1, ready, 2010)
  const { round } = await play(0, {...ready,start:true}, 2100)
  const tick = {round,night:true}
  const jump = async (seq, value) => play(0, {...tick,storyAction:{op:'jump',seq,value}},seq)
  assert.equal((await jump(2200,11)).night.stage,4)
  const death = {...tick,wounds:105}
  assert.equal((await play(0,death,2400)).night.wipeLeader,undefined)
  const wipe = await play(1,death,2500)
  assert.equal(wipe.round,round)
  assert.equal(wipe.night.wipeLeader,0)
  assert.equal((await play(1,{...tick,decision:'ending'},2600)).night.wipeLeader,0)
  const retry = await play(0,{...tick,decision:'retry'},2700)
  assert.equal(retry.round,round)
  assert.equal(retry.night.stage,3)
  assert.deepEqual(retry.night.restartPoint, retry.night.spots[0])
  assert.equal(retry.night.attempt,1)
  assert.equal(retry.night.wipeLeader,undefined)
  assert.equal(retry.health,100)
  assert.equal(retry.wounds,0)
  assert.equal(retry.kits,1)
  assert.ok(retry.night.pages.includes('water'))
  assert.ok(retry.night.pages.includes('ticket3'))
  assert.ok(!retry.night.pages.includes('ticket4'))
  assert.deepEqual(retry.night.team.seats,[0,1])
  assert.equal((await play(1,death,2800)).health,100)
  await play(1,{...death,attempt:1},2900)
  assert.equal((await play(0,{...death,attempt:1},3000)).night.wipeLeader,0)
  const end = await play(0,{...tick,attempt:1,decision:'ending'},3100)
  assert.equal(end.round,0)
  assert.equal(end.night.escaped,0)
  assert.equal((await play(1,tick,3200)).round,0)
})
