import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  deck,
  gates,
  lapLength,
  finishDistance,
  laps,
  routes,
  sample,
  turn,
  branchCentre,
  splitLane,
  leftAt,
  widthAt,
} from '../src/skyTrack.js'
import { practice, advance, reconcile, command } from '../src/skySession.js'
import {
  gridCar,
  rival,
  buttons,
  stepCar,
  order,
  hz,
  raceLimit,
  position,
  raceJoints,
} from '../src/skyDrive.js'

test('飞车 · 连续主线、岔路等高并线和真实的路程差', () => {
  const r = routes[0]
  assert.ok(lapLength > 3200 && lapLength < 3400)
  assert.ok(sample(r, 0).every((v, k) => Math.abs(v - sample(r, r.length)[k]) < 1e-8))
  for (const path of routes) {
    if (path.id) {
      assert.ok(path.exit - path.entry - path.length > 80)
      assert.ok(!gates.some((g) => g.s > path.entry && g.s < path.exit))
      for (const [s, d] of [
        [path.entry, 0],
        [path.exit, path.length],
      ]) {
        const a = deck(r, s),
          b = deck(path, d)
        const edge = sample(r, s, branchCentre)
        assert.ok(edge.every((v, i) => Math.abs(v - sample(path, d)[i]) < 0.04))
        assert.ok(Math.abs(leftAt(r, s) - splitLane) < 0.002)
        assert.ok(Math.abs(widthAt(path, d) + splitLane - branchCentre) < 0.002)
        assert.ok(Math.abs(a.bank - b.bank) < 0.01)
        assert.ok(Math.abs(turn(a.yaw - b.yaw)) < 0.1)
      }
    }
    assert.ok(Math.max(...path.rows.map((r) => Math.abs(r[4]))) < 0.04)
    // Base grade excludes the separate, deliberately steeper jump lips.
    assert.ok(path.rows.slice(1).every((v, i) => Math.abs(v[2] - path.rows[i][2]) < 0.4))
  }
})
test('白鹭 · 按赛钟收腿，五处跳台展翼，触地前放下车轮，换车不改变比赛物理', () => {
  const car = gridCar(0)
  const sample = (ms) => raceJoints(car, ms, position(car))
  assert.equal(sample(-1700).rise, 1)
  assert.equal(sample(-550).rise, 0.5)
  assert.equal(sample(0).rise, 0)
  const twin = gridCar(0)
  let launches = 0,
    landings = 0
  while (!car.finish && car.tick < (raceLimit * hz) / 1000) {
    const input = rival(car, 0)
    const air = car.air
    const before = sample((1000 * car.tick) / hz)
    stepCar(car, input)
    stepCar(twin, input)
    const now = sample((1000 * car.tick) / hz)
    if (!air && car.air) {
      assert.ok(before.wing > 0.94)
      assert.equal(now.wing, 1)
      launches++
    }
    if (air && !car.air) {
      assert.ok(before.wing < 0.16)
      assert.equal(now.wing, 0)
      landings++
    }
  }
  assert.equal(launches, 10)
  assert.equal(landings, launches)
  assert.equal(sample(car.finish).dance, 1)
  assert.deepEqual(car, twin)
})
test('飞车 · 练习车逐帧跑完两圈，覆盖五个跳台、所有捷径和八个分段', () => {
  const cars = [0, 1, 2].map((i) => gridCar(i))
  const passed = new Set()
  for (const [i, c] of cars.entries()) {
    const last = (raceLimit * hz) / 1000
    while (!c.finish && c.tick < last) {
      const { distance, air, road } = c
      stepCar(c, rival(c, i))
      if (!air && c.air)
        passed.add(road + ':' + Math.round((distance / 20) % Math.round(lapLength / 20)))
      assert.ok(c.distance - distance < 1.95)
      assert.ok(c.lane < 13 && c.lane > -13)
      if (c.air) assert.ok(c.y > 0 && c.y < 115)
    }
    assert.equal(c.resets, 0)
    assert.equal(c.distance, finishDistance)
    assert.equal(c.splits.length, gates.length * laps)
    assert.equal(
      c.times.reduce((a, b) => a + b),
      c.finish,
    )
    assert.equal(c.times.length, laps)
    assert.ok(c.pads >= 14)
    assert.ok(c.finish > 100000)
    assert.ok(c.finish < 205000)
    assert.equal(c.cuts, [4, 2, 0][i])
    assert.equal(c.launches, [10, 8, 6][i])
  }
  assert.ok(passed.size >= 5)
  assert.ok(cars[0].finish < cars[1].finish && cars[1].finish < cars[2].finish)
})
test('飞车 · 低速坠下跳台回到加速带之前，复位不增圈，空中不集气', () => {
  const c = gridCar(0)
  c.distance = routes[0].jumps[0].s - 0.08
  c.speed = 8
  stepCar(c, buttons.gas)
  assert.ok(c.air)
  const charge = c.gear.charge
  for (let i = 0; i < 160 && !c.resets; i++) stepCar(c, buttons.gas | buttons.drift | buttons.left)
  assert.equal(c.gear.charge, charge)
  assert.equal(c.resets, 1)
  assert.ok(c.distance < routes[0].pads[0].s)
  for (let i = 0; i < 550; i++) stepCar(c, buttons.gas)
  assert.equal(c.resets, 1)
  assert.equal(c.launches, 2)
  assert.ok(c.distance > 160)
  assert.equal(c.times.length, 0)
  const at = c.distance
  stepCar(c, buttons.recover)
  assert.ok(c.distance <= at && c.recovery > 0)
  assert.equal(c.resets, 2)
})
test('飞车 · 排名先比较完赛时间，同毫秒用席位稳定排序，再区分在场与退赛', () => {
  const drivers = [0, 1, 2, 3, 4].map((seat) => ({ seat, car: gridCar(seat) }))
  drivers[2].car.finish = drivers[4].car.finish = 119900
  drivers[3].car.finish = 119899
  drivers[0].car.distance = 6500
  drivers[0].out = true
  assert.deepEqual(
    drivers.sort(order).map((d) => d.seat),
    [3, 2, 4, 1, 0],
  )
})

test('飞车 · 排队超过 18 次输入时无丢键、无重复氮气，校时后仍逐帧一致', () => {
  const ref = gridCar(0)
  const received = gridCar(0)
  const snap = () => ({
    id: 'shared',
    elapsed: reference,
    limit: raceLimit,
    phase: 'race',
    drivers: [
      { id: 'a', seat: 0, car: structuredClone(received) },
      { id: 'b', seat: 1, car: gridCar(1) },
    ],
  })
  let reference = 0
  const start = 12000
  let run = reconcile(null, snap(), 'a', start, 0)
  for (let k = 0; k < 74; k++) {
    const input = buttons.gas | (k % 2 ? buttons.left : buttons.right) | (k === 5 ? buttons.nitro : 0)
    reference = Math.ceil(((k + 1) * 1000) / hz)
    stepCar(ref, input)
    advance(run, start + reference, input)
  }
  assert.equal(run.edges.length, 74)
  assert.equal(run.drivers[1].car.tick, Math.ceil(hz * 0.38))
  const claim = command(run)
  assert.equal(claim.keys.length, 18)
  assert.equal(claim.through, 18)
  while (run.edges.length) {
    const packet = command(run)
    assert.ok(packet.through > received.tick)
    const changes = new Map(packet.keys)
    while (received.tick < packet.through) stepCar(received, changes.get(received.tick) ?? received.mask)
    run = reconcile(run, snap(), 'a', start + reference + 75, 75)
    assert.deepEqual(run.mine.car, ref)
  }
  assert.deepEqual(received, ref)
  assert.equal(ref.gear.charge, 0)
  assert.ok(ref.gear.nitro > 0)
})
test('飞车 · 断桥后缘复位和起跑前输入都不会越过空段', () => {
  const run = practice(0)
  advance(run, 2100, buttons.gas)
  assert.equal(run.mine.car.tick, 0)
  for (const r of routes)
    for (const j of r.jumps) {
      const c = gridCar(0)
      c.road = r.id
      c.distance = r.entry + (j.s + j.gap + 4) / r.scale
      c.air = 1
      c.y = 100
      stepCar(c, buttons.recover)
      const { d } = position(c)
      assert.ok(d < j.s - j.run)
      assert.equal(c.recovery, 1.35)
      assert.equal(c.air, 0)
      assert.equal(c.splits.length, 0)
    }
})
test('飞车 · 只踩油门会在弯道失速，漂移和路线选择能明显缩短圈速', () => {
  const lazy = gridCar(0),
    quick = gridCar(0)
  let touched = 0,
    drift = 0
  for (let i = 0; i < (raceLimit * hz) / 1000 && !lazy.finish; i++) {
    stepCar(lazy, buttons.gas)
    if (Math.abs(lazy.lane) > 9.5) touched++
    if (!quick.finish) {
      stepCar(quick, rival(quick, 0))
      if (quick.gear.drift) drift++
    }
  }
  assert.ok(touched > 0 && drift > 0)
  assert.ok(quick.finish && lazy.finish > quick.finish * 1.35)
})

test('飞车 · 低帧率和长时间切到后台后，恢复时不重复按键，补算有上限', () => {
  const snap = (elapsed) => ({
    phase: 'race',
    id: 'r',
    limit: raceLimit,
    elapsed,
    drivers: [{ id: 'a', seat: 0, car: gridCar(0) }],
  })
  const smooth = practice(0)
  const run = reconcile(null, snap(0), 'a', 0, 0)
  for (let i = 1; i <= 480; i++) advance(smooth, 3200 + Math.ceil((i * 1000) / hz), buttons.gas)
  advance(run, 8000, buttons.gas)
  assert.deepEqual(run.mine.car, smooth.mine.car)
  advance(run, 100000, 0)
  assert.equal(run.mine.car.tick, 6000)
  assert.ok(run.mine.car.distance < 700)
  assert.deepEqual(command(run).keys, [[5280, 0]])
  const before = run.mine.car.tick
  reconcile(run, snap(100000), 'a', 100000, 0)
  assert.equal(run.mine.car.tick, before)
  assert.equal(run.mine.car.mask, 0)
})
