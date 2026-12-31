import { test } from 'node:test'
import assert from 'node:assert/strict'
import { course, gapAt, leftAt, widthAt } from '../src/skyTrack.js'
import { gridCar, buttons as key, hz, raceLimit, order } from '../src/skyDrive.js'
import { practice, advance, reconcile, command } from '../src/skySession.js'
import {
  botInput,
  hazardAhead,
  incoming,
  items,
  nextBox,
  opening,
  shieldTime,
  startBattle,
  stepBattle,
  supplies,
  targetOf,
} from '../src/skyItems.js'

function grid(n = 3, track = 'river', seed = 137) {
  const drivers = Array.from({ length: n }, (_, seat) => ({
    seat,
    id: String(seat),
    car: gridCar(seat, track),
  }))
  const battle = startBattle(drivers, seed)
  const step = (...keys) =>
    stepBattle(
      battle,
      drivers,
      drivers.map((_, i) => keys[i] || 0),
    )
  return { drivers, battle, cars: drivers.map((d) => d.car), step }
}

test('道具战 · 四张图的主路、近道均有可达补给，首排三选一，两槽满后不覆盖', () => {
  for (const track of ['river', 'sky', 'campus', 'wind']) {
    const rows = supplies(track)
    for (const road of course(track).routes) {
      assert.ok(rows[road.id].length)
      for (const row of rows[road.id]) {
        assert.ok(row.d > 0 && row.d < road.length && !gapAt(road, row.d))
        for (const lane of row.lanes) {
          assert.ok(lane < leftAt(road, row.d) - 1 && lane > 1 - widthAt(road, row.d))
        }
      }
    }
    const { cars, step } = grid(3, track)
    for (let i = 0; i < 190; i++) step(key.gas, key.gas, key.gas)
    assert.deepEqual(
      cars.map((c) => c.kit.slots[0]),
      [opening[1], opening[0], opening[2]],
    )
    const c = cars[0]
    const row = rows[0][1]
    c.distance = row.s - 0.1
    c.lane = 0
    c.speed = 18
    c.air = 0
    step(key.gas)
    assert.equal(c.kit.picked, 2)
    const held = c.kit.slots.slice()
    assert.ok(held.every((kind) => items[kind]) && held[0] !== held[1])
    c.distance = rows[0][2].s - 0.1
    c.lane = 0
    step(key.gas)
    assert.deepEqual(c.kit.slots, held)
    c.kit.slots[1] = null
    step(key.recover)
    assert.ok(c.recovery > 0)
    assert.ok(nextBox(c).at > rows[0][2].s)
    c.road = 1
    c.distance = rows[1][0].s - 0.1
    c.lane = c.air = c.recovery = 0
    c.speed = 19
    step(key.gas)
    assert.equal(c.kit.picked, 3)
  }
})

test('道具战 · 滑过陷阱才失控，不跨线、不穿越架空支路、不伤自己，命中只算一次', () => {
  const {
    drivers,
    step,
    battle,
    cars: [a, b, c, d],
  } = grid(4)
  a.distance = 39
  a.kit.slots = ['peel', 'peel']
  b.distance = c.distance = d.distance = 34
  b.lane = 4
  c.lane = d.lane = 0
  b.speed = c.speed = d.speed = 18
  step(key.item1)
  assert.equal(battle.peels.length, 1)
  assert.equal(hazardAhead(battle, drivers[0]), undefined)
  assert.equal(hazardAhead(battle, drivers[1]), undefined)
  assert.ok(hazardAhead(battle, drivers[2]))
  assert.equal(hazardAhead(battle, { seat: 4, car: { ...c, road: 1 } }), undefined)
  for (let i = 0; i < 8; i++) step(key.item1, key.gas, key.gas, key.gas)
  assert.equal(a.kit.used, 1)
  assert.equal(a.kit.hits, 1)
  assert.equal(c.kit.impact, 'peel')
  assert.ok(c.kit.stun > battle.tick && c.speed < 10)
  assert.equal(b.kit.stun + d.kit.stun, 0)
  assert.equal(battle.peels.length, 0)
  step(key.item2)
  assert.equal(a.kit.used, 2)
  for (let i = 0; i <= hz * 18; i++) step()
  assert.equal(battle.peels.length, 0)
})

test('道具战 · 导弹锁前一名，不随超车换目标，最后一帧开盾可格挡，摁住不会连发', () => {
  const {
    drivers,
    step,
    battle,
    cars: [a, b, c],
  } = grid()
  a.distance = 5
  b.distance = 22
  c.distance = 36
  a.kit.slots[1] = 'missile'
  b.kit.slots[0] = 'shield'
  assert.equal(targetOf(drivers, drivers[0]), drivers[1])
  step(key.item2)
  const shot = incoming(battle, 1)
  assert.equal(shot.owner, 0)
  c.distance = 13
  assert.equal(targetOf(drivers, drivers[0]), drivers[2])
  a.kit.slots[1] = 'missile'
  while (battle.tick < shot.end) step(key.item2)
  step(key.item2, key.item1)
  assert.equal(b.kit.blocks, 1)
  assert.equal(b.kit.shield, 0)
  assert.equal(a.kit.used, 1)
  assert.equal(a.kit.hits, 0)
  assert.equal(battle.shots.length, 0)
  assert.equal(a.kit.event.kind, 'deflected')
  step()
  step(key.item2)
  while (battle.shots.length) step()
  assert.equal(c.kit.impact, 'missile')
  assert.equal(a.kit.hits, 1)
  assert.ok(c.kit.stun > battle.tick)
  assert.ok(c.kit.safe > c.kit.stun)
})

test('道具战 · 飞跃、退赛、冲线可解除追踪，领先时保留道具，失去车手后没有残留攻击', () => {
  for (const reason of ['air', 'out', 'finish']) {
    const {
      drivers,
      step,
      battle,
      cars: [a, b],
    } = grid(2)
    a.kit.slots[0] = 'missile'
    step(key.item1)
    assert.equal(a.kit.event.kind, 'noTarget')
    assert.equal(a.kit.slots[0], 'missile')
    b.distance = 15
    step()
    step(key.item1)
    const shot = incoming(battle, 1)
    while (battle.tick < shot.end) step()
    if (reason === 'air') {
      b.air = 1
      b.y = 200
      b.vy = 10
    }
    if (reason === 'out') drivers[1].out = true
    if (reason === 'finish') b.finish = 100
    step()
    assert.equal(battle.shots.length, 0)
    assert.equal(a.kit.hits, 0)
    assert.equal(b.kit.stun, 0)
  }
})

test('道具战 · 脉冲只打同路近车、清陷阱，开盾优先，短暂无敌和护盾到期有效', () => {
  const {
    step,
    battle,
    cars: [a, b, c, d],
  } = grid(4)
  for (const [i, car] of [a, b, c, d].entries()) car.distance = 8 + 10 * i
  a.kit.slots = ['pulse', 'pulse']
  b.kit.slots = ['shield', 'shield']
  battle.peels.push({ at: 12, road: 0, end: 100, lane: 0, owner: 1 })
  step(key.item1, key.item1)
  assert.equal(a.kit.hits, 1)
  assert.equal(b.kit.blocks, 1)
  assert.equal(c.kit.impact, 'pulse')
  assert.equal(d.kit.stun, 0)
  assert.equal(battle.peels.length, 0)
  step(key.item2, key.item2)
  assert.equal(b.kit.blocks, 2)
  assert.equal(a.kit.hits, 1)
  step()
  b.kit.slots[0] = 'shield'
  step(0, key.item1)
  for (let i = 0; i < shieldTime; i++) step()
  a.kit.slots[1] = 'pulse'
  step(key.item2)
  assert.equal(b.kit.blocks, 2)
  assert.equal(a.kit.hits, 3)
})

test('道具战 · 磁铁可被防住，成功后拉开速度差，涡轮独立于氮气，复位清效果', () => {
  const {
    step,
    battle,
    cars: [a, b, c],
  } = grid()
  b.distance = 10
  c.distance = 30
  a.kit.slots = ['magnet', 'magnet']
  b.kit.slots[0] = 'shield'
  c.kit.slots[0] = 'turbo'
  step(key.item1, key.item1)
  assert.equal(a.kit.pull, 0)
  const initial = c.gear.charge
  a.speed = b.speed = c.speed = 23
  step(key.item2 | key.gas, key.gas, key.item1 | key.gas)
  assert.ok(a.kit.pull > battle.tick && b.kit.drag > battle.tick)
  for (let t = 0; t < 60; t++) step(key.gas, key.gas, key.gas)
  assert.ok(a.speed > b.speed + 12 && c.speed > a.speed)
  assert.equal(c.gear.charge, initial)
  step(0, 0, key.recover)
  assert.equal(c.kit.boost, 0)
  assert.ok(c.recovery)
})

test('道具战 · 四图四辆车只用按键完成两圈，随机补给可重放，连漂和捷径仍有收益', () => {
  const seen = new Set()
  const drive = (track, seed) => {
    const { drivers, step, battle } = grid(4, track, seed)
    while (battle.tick < (raceLimit * hz) / 1000 && drivers.some((d) => !d.car.finish)) {
      const keys = drivers.map((d) => (d.car.finish ? 0 : botInput(battle, drivers, d)))
      step(...keys)
      for (const d of drivers) for (const kind of d.car.kit.slots) if (kind) seen.add(kind)
    }
    for (const { car: c } of drivers) {
      assert.ok(c.finish && c.times.length === 2)
      assert.ok(c.kit.picked >= 10 && c.kit.used >= 8)
    }
    assert.ok(drivers.some((d) => d.car.kit.hits))
    assert.ok(drivers.some((d) => d.car.kit.blocks))
    if (track === 'river') assert.ok(drivers.some((d) => d.car.line.clean > 36))
    else assert.ok(drivers.some((d) => d.car.cuts > 0))
    return drivers.sort(order).map(({ seat, car: c }) => [seat, c.finish, c.kit.hits, c.kit.blocks])
  }
  for (const track of ['river', 'sky', 'campus', 'wind']) {
    const run = drive(track, 43)
    assert.deepEqual(drive(track, 43), run)
    assert.notDeepEqual(drive(track, 941), run)
  }
  assert.deepEqual(seen, new Set(Object.keys(items)))
})

test('道具战 · 网络校时会重演短按和飞行中的弹道，同一快照重复送达不额外消耗', () => {
  const race = practice(0, 'river', true, 11)
  const packet = {
    id: 'race1',
    phase: 'race',
    battle: race.battle,
    drivers: race.drivers,
    limit: raceLimit,
    elapsed: 0,
  }
  const run = reconcile(null, structuredClone(packet), '0', 0, 0)
  for (let i = 0; i < 175; i++) stepBattle(packet.battle, packet.drivers, [1, 33, 1, 1])
  packet.elapsed = (175 * 1000) / hz
  reconcile(run, structuredClone(packet), '0', packet.elapsed, 0)
  assert.equal(run.mine.car.kit.slots[0], 'missile')
  advance(run, 3100, key.gas, key.item1)
  assert.ok(run.battle.shots.length === 1)
  assert.deepEqual(command(run).keys, [
    [175, 257],
    [176, 1],
  ])
  const shot = run.battle.shots[0]
  for (let i = 0; i < 3; i++) {
    reconcile(run, structuredClone(packet), '0', packet.elapsed, 0)
    assert.deepEqual(run.battle.shots, [shot])
    assert.equal(run.mine.car.kit.used, 1)
  }
  advance(run, 5100, key.gas)
  assert.equal(run.mine.car.kit.hits, 1)
  assert.equal(run.battle.shots.length, 0)
})
