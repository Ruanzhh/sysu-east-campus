import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  course,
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
import { grade, U, W } from '../src/campusGround.js'
import { practice, advance, reconcile, command, queueTap, displayCar } from '../src/skySession.js'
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

test('飞车 · 发车后变动的回包耗时不改变本地步频，乱序快照不会回滚已确认的输入', () => {
  const start = 5000
  const clock = (tick) => Math.ceil((tick * 1000) / hz)
  const ref = gridCar(0)
  const snapshot = (elapsed) => ({
    id: 'local-clock',
    phase: 'race',
    limit: raceLimit,
    elapsed,
    drivers: [{ id: 'a', seat: 0, car: structuredClone(ref) }],
  })
  const run = reconcile(null, snapshot(-4000), 'a', start - 3400, 300)
  reconcile(run, snapshot(-2600), 'a', start - 2560, 40)
  assert.equal(run.start, start)
  const packets = new Map()
  for (let i = 1; i <= 425; i++) {
    const now = start + clock(i)
    const reply = packets.get(i)
    if (reply) reconcile(run, reply, 'a', now, 180)
    const mask =
      buttons.gas | (i === 181 ? buttons.nitro : 0) | (i >= 192 && i < 200 ? buttons.right : 0)
    stepCar(ref, mask)
    advance(run, now, mask)
    assert.deepEqual(run.mine.car, ref, '本地第 ' + i + ' 帧')
    if (i % 30 === 0) packets.set(i + (i % 90 ? 18 : 51), snapshot(clock(i)))
  }
  reconcile(run, snapshot(clock(425)), 'a', start + clock(425), 0)
  assert.deepEqual(command(run).keys, [])
  const stale = snapshot(clock(150))
  stale.drivers[0].car = gridCar(0)
  reconcile(run, stale, 'a', start + clock(426), 0)
  assert.deepEqual(run.mine.car, ref)
})

test('飞车 · 弱网对手在回包间继续行驶，小误差只平滑画面，失联不无限外推', () => {
  const peer = gridCar(1)
  const snapshot = (elapsed) => ({
    id: 'peer',
    phase: 'race',
    elapsed,
    limit: raceLimit,
    drivers: [
      { id: 'a', car: gridCar(0) },
      { id: 'b', car: structuredClone(peer) },
    ],
  })
  const run = reconcile(null, snapshot(0), 'a', 0)
  for (let i = 0; i < 60; i++) stepCar(peer, buttons.gas)
  reconcile(run, snapshot(1000), 'a', 1300, 300)
  for (let t = 78; t <= 114; t++) {
    advance(run, Math.ceil((t * 1000) / hz), buttons.gas)
    assert.equal(run.drivers[1].car.tick, t)
  }
  const predicted = run.drivers[1].car.distance
  while (peer.tick < 96) stepCar(peer, buttons.gas)
  peer.distance -= 1
  const expected = structuredClone(peer)
  while (expected.tick < 114) stepCar(expected, buttons.gas)
  reconcile(run, snapshot(1600), 'a', 1900, 300)
  const other = run.drivers[1]
  assert.deepEqual(other.car, expected)
  assert.equal(displayCar(other, 1900).distance, predicted)
  assert.ok(Math.abs(displayCar(other, 1980).distance - (predicted + expected.distance) / 2) < 1e-6)
  assert.equal(displayCar(other, 2060), other.car)
  for (const now of [2600, 3200, 3800, 4400]) {
    reconcile(run, snapshot(now - 300), 'a', now, 300)
    advance(run, now, buttons.gas)
  }
  assert.ok(run.drivers[1].car.tick <= peer.tick + 90)
  assert.equal(run.mine.car.tick, 264)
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

test('谷河回旋 · 单圈连续换向，螺旋上下层分离，两处岔口位置和坡度衔接', () => {
  const race = course('river')
  const [m, r] = race.routes
  assert.equal(course().id, 'sky')
  assert.equal(course('unknown'), course('sky'))
  assert.equal(race.gates.length, 12)
  assert.equal(m.bends.length, 35)
  assert.equal(m.bends.filter((b) => Math.abs(b.degrees) === 180).length, 8)
  assert.ok(m.length / m.bends.length < 100)
  assert.ok(m.bends.filter((b, i) => i && b.start - m.bends[i - 1].end <= 30).length >= 20)
  assert.ok(m.bends.every((b) => b.start < b.apex && b.apex < b.release && b.release < b.end))
  assert.ok(sample(m, 0).every((v, i) => Math.abs(v - sample(m, m.length)[i]) < 1e-6))
  assert.ok(Math.abs(turn(deck(m, 0).yaw - deck(m, m.length).yaw)) < 1e-6)
  const upper = deck(m, m.overpass.end + 9)
  const lower = deck(m, m.overpass.start - 54)
  assert.ok(Math.hypot(upper.x - lower.x, upper.z - lower.z) < 2)
  assert.ok(upper.y - lower.y > 20)
  assert.ok(r.exit - r.entry - r.length > 40)
  assert.ok(!race.gates.some((g) => g.s > r.entry && g.s < r.exit))
  for (const [s, d] of [
    [r.entry, 0],
    [r.exit, r.length],
  ]) {
    assert.ok(sample(m, s, r.centre).every((v, i) => Math.abs(v - sample(r, d)[i]) < 0.01))
    assert.ok(Math.abs(turn(deck(m, s).yaw - deck(r, d).yaw)) < 0.03)
    assert.equal(leftAt(m, s), splitLane)
    assert.equal(widthAt(r, d) + splitLane, r.centre)
  }
  for (const { s, side } of m.chutes) {
    const left = leftAt(m, s),
      right = widthAt(m, s)
    assert.ok((side > 0 ? left : right) > 7 && (side > 0 ? right : left) < 1)
  }
})

test('谷河回旋 · 相同电脑车策略需收放漂移才能显著提速，双路线均完成全部分段', () => {
  function run(input) {
    const c = gridCar(0, 'river')
    while (!c.finish && c.tick < (raceLimit * hz) / 1000) stepCar(c, input(c))
    assert.ok(c.finish && c.times.length === laps)
    assert.equal(c.splits.length, course('river').gates.length * laps)
    assert.equal(c.resets, 0)
    return c
  }
  const fast = run((c) => rival(c, 0))
  const grip = run((c) => rival(c, 0) & ~buttons.drift)
  const held = run((c) => rival(c, 0) | buttons.drift)
  const bridge = run((c) => rival(c, 1))
  assert.ok(fast.finish < Math.min(grip.finish, held.finish) * 0.8)
  assert.equal(grip.line.clean, 0)
  assert.equal(held.line.clean, 0)
  assert.ok(fast.line.longest >= 30 && fast.line.twins >= 40 && fast.line.perfect > 10)
  assert.equal(fast.cuts, 0)
  assert.equal(bridge.cuts, laps)
  assert.equal(bridge.launches, 2 * laps)
})

test('谷河回旋 · 收漂时机和真实弯心决定双喷，直道、蹭墙和复位不能刷连漂', () => {
  const { gas, left, right, drift, spray, recover } = buttons
  const b = course('river').routes[0].bends[0]
  const slide = gas | left | drift
  const driveTo = (c, d, input) => {
    while (c.tick < 1200 && c.distance < d) stepCar(c, input)
    assert.ok(c.distance >= d)
  }
  const c = gridCar(0, 'river')
  driveTo(c, b.start - 6, gas)
  const straight = structuredClone(c)
  driveTo(straight, b.start - 1, slide)
  assert.equal(straight.gear.charge, 1)
  driveTo(c, b.apex + 1, slide)
  assert.equal(c.line.clip, 2)
  const early = structuredClone(c)
  stepCar(early, gas)
  assert.equal(early.line.clean, 0)
  assert.equal(early.gear.sprays, 1)
  const retry = structuredClone(c)
  stepCar(retry, recover)
  assert.ok(retry.distance < b.apex)
  driveTo(retry, b.release + 1, slide)
  stepCar(retry, gas)
  assert.equal(retry.line.clean, 0)
  const hit = structuredClone(c)
  hit.lane = 7.36
  hit.direction = 0.45
  stepCar(hit, slide)
  assert.ok(hit.hit > 0)
  assert.equal(hit.line.clip, 0)
  driveTo(c, b.release + 1, slide)
  stepCar(c, gas | right | drift)
  assert.equal(c.gear.sprays, 2)
  assert.equal(c.line.perfect, 1)
  for (const k of [spray, spray, 0, spray, 0, spray]) stepCar(c, gas | k)
  assert.equal(c.line.twins, 1)
  assert.equal(c.line.chain, 1)
  stepCar(c, recover)
  assert.equal(c.line.chain, 0)
  assert.equal(c.line.longest, 1)
})

test('谷河回旋 · 同速同位置选线，凌波桥对准落点能在并线后净省一秒以上', () => {
  const {
    routes: [, r],
    gates,
  } = course('river')
  function pass(style) {
    const c = gridCar(0, 'river')
    c.distance = r.entry - 70
    c.speed = 32
    c.lane = 0
    c.splits = gates
      .slice(1)
      .filter((g) => g.s < c.distance)
      .map((g) => Math.floor(g.s * 32))
    while (c.distance < r.exit + 30 && c.tick < hz * 15) stepCar(c, rival(c, style))
    assert.ok(c.distance >= r.exit + 30)
    assert.equal(c.resets, 0)
    return c
  }
  const main = pass(0),
    bridge = pass(1)
  assert.equal(main.cuts, 0)
  assert.equal(bridge.cuts, 1)
  assert.equal(bridge.pads, 1)
  assert.ok(main.tick - bridge.tick > hz)
})

test('谷河回旋 · 凌波桥要留氮气，错过起跳速度就退回分岔前，能改走主路', () => {
  const {
    routes: [, r],
    gates,
  } = course('river')
  for (const nitro of [true, false]) {
    const c = gridCar(0, 'river')
    c.distance = r.entry - 70
    c.splits = gates
      .slice(1)
      .filter((g) => g.s < c.distance)
      .map((g) => Math.floor(g.s * 32))
    const previous = c.splits.slice()
    c.tick = 3000
    c.speed = 32
    c.lane = r.centre
    while (!c.resets && c.distance < r.exit + 5 && c.tick < 4000) {
      const { road, d } = position(c)
      stepCar(c, buttons.gas | (nitro && road.id && d >= 40 ? buttons.nitro : 0))
    }
    assert.equal(c.launches, 1)
    assert.equal(c.road, 0)
    assert.deepEqual(c.splits, previous)
    assert.equal(c.cuts, nitro ? 1 : 0)
    if (nitro) assert.ok(c.distance > r.exit && !c.resets)
    else {
      assert.ok(c.distance < r.entry && c.resets === 1)
      while (c.distance < r.exit + 5 && c.tick < 5000) stepCar(c, buttons.gas)
      assert.ok(c.distance > r.exit)
      assert.equal(c.resets, 1)
      assert.deepEqual(c.splits, previous)
    }
  }
})

test('谷河回旋 · 低帧率时两次小喷按键逐次交给服务器，长按只喷一次', () => {
  const { gas, spray } = buttons
  for (const held of [false, true]) {
    const mine = gridCar(0, 'river')
    mine.gear.window = mine.line.flash = 1
    mine.gear.sprays = 2
    const packet = {
      id: 'short',
      phase: 'race',
      limit: raceLimit,
      elapsed: 0,
      drivers: [{ id: 'a', seat: 0, car: mine }],
    }
    const run = reconcile(null, packet, 'a', 0, 0)
    const taps = held ? spray : queueTap(spray, spray)
    let queued = advance(run, 17, held ? gas | spray : gas, taps)
    queued = advance(run, 34, held ? gas | spray : gas, queued)
    advance(run, 67, held ? gas | spray : gas, queued)
    const inputs = command(run).keys.map(([, mask]) => mask)
    assert.deepEqual(inputs, held ? [gas | spray] : [gas | spray, gas, gas | spray, gas])
    assert.equal(mine.line.twins, held ? 0 : 1)
  }
})

test('东校街道赛 · 原校道环线沿图书馆西降东升，经过体育馆和行政楼连廊，跨河后闭合', () => {
  const {
    routes: [r, pool, lake],
    gates,
  } = course('campus')
  assert.equal(gates.length, 12)
  assert.equal(r.bends.length, 25)
  const ground = r.rows.filter(([x, z, y]) => Math.abs(y - grade(z, x) - 0.14) < 0.05)
  assert.ok(ground.length > r.rows.length * 0.85)
  assert.ok(sample(r, 0).every((v, i) => Math.abs(v - sample(r, r.length)[i]) < 1e-8))
  const near = (u, w) => {
    const row = r.rows.find(([x, z]) => Math.hypot(x - U(u), z - W(w)) < 0.65)
    assert.ok(row, `偏离校园坐标 ${u},${w}`)
    return row[2]
  }
  assert.ok(near(674, 575) - near(674, 640) > 5)
  assert.ok(near(786, 575) - near(786, 640) > 5)
  assert.ok(near(774, 738) < 0.2)
  assert.ok(Math.abs(near(665, 423.3) - near(752, 419)) < 0.01)
  assert.deepEqual(
    r.jumps.map((j) => j.gap),
    [23, 32],
  )
  assert.ok(deck(r, r.jumps[1].s).y > 18)
  assert.equal(pool.jumps[0].gap, 39)
  assert.equal(lake.bends[0].degrees, -180)
  assert.ok(widthAt(lake, lake.bends[0].apex) > widthAt(lake, 0) * 2)
  assert.ok(widthAt(lake, lake.bends[0].end) >= 5)
  for (const branch of [pool, lake]) {
    const verge = branch === pool ? leftAt : widthAt
    assert.ok(branch.exit - branch.entry - branch.length > 50)
    for (const [s, d] of [
      [branch.entry, 0],
      [branch.exit, branch.length],
    ]) {
      assert.equal(verge(r, s), splitLane)
      const lane = sample(r, s, branch.centre)
      assert.ok(sample(branch, d).every((v, i) => Math.abs(v - lane[i]) < 1e-6))
      assert.ok(Math.abs(turn(deck(branch, d).yaw - deck(r, s).yaw)) < 0.05)
    }
  }
})

test('东校街道赛 · 在同一入弯状态分流，左侧飞跃和右侧回头弯都能抢先并线', () => {
  for (const branch of course('campus').routes.slice(1)) {
    const start = gridCar(0, 'campus')
    while (start.distance < branch.entry - 104 && start.tick < 120 * hz) stepCar(start, rival(start, 0))
    assert.ok(start.distance >= branch.entry - 104 && start.distance < branch.entry)
    function pass(style) {
      const c = structuredClone(start)
      while (c.distance < branch.exit + 24 && c.tick < start.tick + hz * 20) stepCar(c, rival(c, style))
      assert.ok(c.distance >= branch.exit + 24)
      assert.equal(c.road, 0)
      assert.equal(c.resets, 0)
      assert.equal(c.cuts, style)
      assert.equal(c.launches - start.launches, style * branch.jumps.length)
      return c.tick
    }
    assert.ok(pass(0) - pass(1) > 0.8 * hz, branch.name)
  }
})

test('东校街道赛 · 越过空中计时点和湖心弯后复位会退到实地，重跑不重复计时', () => {
  const { routes, gates, lapLength } = course('campus')
  for (const r of routes) {
    const retries = r.jumps.map((j) => [j.s + j.gap - 1, r.id ? r.entry : j.s - j.run])
    if (r.banked) retries.push([r.length - 1, r.entry])
    for (const [d, limit] of retries) {
      const c = gridCar(0, 'campus')
      c.road = r.id
      c.distance = r.entry + d / r.scale
      c.air = r.banked ? 0 : 1
      c.splits = gates
        .slice(1)
        .filter((g) => g.s < c.distance)
        .map((g) => Math.floor(g.s * 25))
      const times = c.splits.slice()
      c.tick = Math.floor((c.distance * hz) / 40)
      stepCar(c, buttons.recover)
      assert.equal(c.road, 0)
      assert.ok(c.distance < limit)
      while (c.distance < lapLength && c.tick < hz * 150) stepCar(c, rival(c, 0))
      assert.equal(c.resets, 1)
      assert.equal(c.times.length, 1)
      assert.equal(c.splits.length, gates.length)
      assert.deepEqual(c.splits.slice(0, times.length), times)
    }
  }
})

test('东校街道赛 · 图书馆前提前左漂可压到窄蓝带，普通走法仍能走西坡', () => {
  const { apron } = course('campus').routes[0]
  function drive(cut) {
    const c = gridCar(0, 'campus')
    while (c.distance < 330 && c.tick < hz * 20) {
      const clip = cut && c.distance >= apron.turnIn + 2 && c.distance < apron.end - 4
      stepCar(c, clip ? buttons.gas | buttons.left | buttons.drift : rival(c, 0))
    }
    assert.ok(c.distance >= 330 && !c.resets && c.line.clean >= 2)
    return c
  }
  const inside = drive(true),
    main = drive(false)
  assert.equal(inside.pads, 2)
  assert.equal(main.pads, 1)
  assert.ok(main.tick - inside.tick > hz * 0.25)
})

test('东校街道赛 · 六个发车位只踩油门都能落上谷河桥，漂移车能明显拉开差距', () => {
  const quick = gridCar(0, 'campus')
  const limit = (raceLimit * hz) / 1000
  while (!quick.finish && quick.tick < limit) stepCar(quick, rival(quick, 0))
  assert.ok(quick.finish && quick.line.clean > 30)
  for (let seat = 0; seat < 6; seat++) {
    const c = gridCar(seat, 'campus')
    while (!c.finish && c.tick < limit) stepCar(c, buttons.gas)
    assert.equal(c.resets, 0)
    assert.ok(c.finish > quick.finish * 1.3 && c.finish < raceLimit)
    assert.equal(c.launches, 4)
  }
})

test('风起谷河 · 桥上桥下同一处、低位木桥不没水、四条岔路贴合各自车道', () => {
  const { routes, lapLength, gates } = course('wind')
  const [main, ...cuts] = routes
  assert.equal(Math.round(lapLength), 3994)
  assert.equal(gates.length, 12)
  assert.equal(main.bends.length, 34)
  assert.equal(main.bends.filter((b) => Math.abs(b.degrees) >= 150).length, 7)
  // A half-metre of travel should roll the car by less than a degree,
  // even in a double-apex corner or where the ramp flattens the road.
  for (const r of routes) {
    for (let d = 0.5; d < r.length; d += 0.5)
      assert.ok(
        Math.abs(Math.atan(deck(r, d).bank) - Math.atan(deck(r, d - 0.5).bank)) < Math.PI / 180,
        r.name + ' ' + d,
      )
  }
  assert.deepEqual(
    main.jumps.map((j) => j.gap),
    [22, 53, 32, 13, 32],
  )
  assert.ok(Math.abs(Math.max(...main.jumps.map((j) => deck(main, j.s).y)) - 54) < 0.01)
  assert.ok(sample(main, 0).every((v, i) => Math.abs(v - sample(main, lapLength)[i]) < 1e-6))
  const bridge = deck(main, 145.35)
  const lower = main.rows
    .slice(2275, 2400)
    .find(([x, z]) => Math.hypot(bridge.x - x, bridge.z - z) < 0.55)
  assert.ok(lower && Math.abs(bridge.y - lower[2] - 34) < 0.05)
  for (let d = 1900; d <= 2465; d += 0.5)
    for (const side of [-widthAt(main, d), leftAt(main, d)]) assert.ok(sample(main, d, side)[1] > 0.54)
  assert.deepEqual(
    cuts.map((r) => r.side),
    [1, 1, 1, -1],
  )
  for (const r of cuts) {
    assert.ok(r.exit - r.entry - r.length > 30)
    for (const [s, d] of [
      [r.entry, 0],
      [r.exit, r.length],
    ]) {
      assert.ok(sample(main, s, r.centre).every((v, i) => Math.abs(v - sample(r, d)[i]) < 0.04))
      assert.ok(Math.abs(turn(deck(main, s).yaw - deck(r, d).yaw)) < 0.01)
      assert.ok(Math.abs((r.side === 1 ? leftAt : widthAt)(main, s) - splitLane) < 0.001)
      assert.ok(Math.abs(widthAt(r, d) + splitLane - Math.abs(r.centre)) < 0.001)
    }
  }
})

test('风起谷河 · 六个发车位跑双圈，主线连漂、捷径七跳和 24 次分段计时', () => {
  for (let seat = 0; seat < 6; seat++) {
    const c = gridCar(seat, 'wind'),
      style = seat % 3,
      cuts = []
    while (!c.finish && c.tick < (raceLimit * hz) / 1000) {
      const road = c.road
      stepCar(c, rival(c, style))
      if (c.road !== road && c.road) cuts.push(c.road)
    }
    assert.ok(c.finish)
    assert.deepEqual(cuts, style === 1 ? [1, 2, 3, 4, 1, 2, 3, 4] : [])
    assert.equal(c.launches, style === 1 ? 14 : 10)
    assert.equal(c.cuts, cuts.length)
    assert.equal(c.resets, 0)
    assert.equal(c.splits.length, 24)
    assert.ok(c.splits.every((t, i) => !i || t > c.splits[i - 1]))
    assert.equal(c.times[0] + c.times[1], c.finish)
    if (style === 0) assert.ok(c.line.clean >= 60 && c.line.longest >= 30)
  }
})

test('风起谷河 · 只踩油门也能在限时内冲线，但明显慢于连漂', () => {
  const quick = gridCar(0, 'wind')
  const limit = (raceLimit * hz) / 1000
  while (!quick.finish && quick.tick < limit) stepCar(quick, rival(quick, 0))
  assert.ok(quick.finish)
  for (let seat = 0; seat < 6; seat++) {
    const car = gridCar(seat, 'wind')
    while (!car.finish && car.tick < limit) stepCar(car, buttons.gas)
    assert.ok(car.finish > quick.finish * 1.4 && car.finish < raceLimit)
    assert.ok(car.resets <= 1)
    assert.equal(car.line.clean, 0)
  }
})

test('风起谷河 · 帆影浮排失速后回到实地，可重新选路且不重复计时', () => {
  const c = gridCar(0, 'wind')
  const { routes } = course(c.track)
  const raft = routes[3]
  while (c.road !== 3 && c.tick < hz * 100) stepCar(c, rival(c, 1))
  assert.equal(c.road, 3)
  const passed = c.splits.slice()
  while (!c.resets && c.tick < 110 * hz) stepCar(c, rival(c, 1) & ~buttons.nitro)
  assert.equal(c.resets, 1)
  assert.equal(c.road, 0)
  assert.ok(c.distance < raft.entry)
  assert.deepEqual(c.splits, passed)
  while (c.distance < raft.exit && c.tick < hz * 142) stepCar(c, rival(c, 1))
  assert.ok(c.distance >= raft.exit)
  assert.equal(c.resets, 1)
  assert.equal(c.cuts, 2)
  assert.deepEqual(c.splits, passed)
})
