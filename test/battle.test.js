import { test } from 'node:test'
import assert from 'node:assert/strict'
import { memoryDB } from '../online/preview.js'
import { roomAPI } from '../online/room.js'
import { freshToken } from '../src/room-protocol.js'
import { guns, impact, decay, spreadAngles, damageAt, aimedFov, hitEstimate } from '../src/arsenal.js'
import { battleFootwork, turnRate, sideSpeed } from '../src/battleControls.js'
import { PerspectiveCamera, Vector3 } from 'three'
import { scopeAngles } from '../src/rangedAim.js'
import { kindAt, supplies } from '../src/supplies.js'
import {
  routeForBattle,
  battleArrival,
  battleZone,
  battleFrame,
  reconTarget,
  airplane,
  descent,
  glideMs,
  autoExit,
  cargoTime,
  zoneDamage,
  zonePeriod,
  stationRadius,
  captureMs,
} from '../src/battleRules.js'

test('七条航线均可达，偏心缩圈完全嵌套，画面与圈伤边界逐毫秒一致', () => {
  const names = new Set()
  for (let i = 0; i < 250; i++) {
    const plan = routeForBattle(1788040000000 + i)
    names.add(plan.name)
    assert.equal(plan.circles[0].start, 90000)
    const [recon, aid] = plan.stations
    assert.ok(recon.start >= autoExit + glideMs && recon.start + captureMs < cargoTime)
    assert.ok(recon.end < aid.start && aid.start + captureMs < aid.end)
    for (const p of plan.stations) {
      const safe = battleZone(plan, p.end + 8000)
      assert.ok(
        Math.hypot(p.x - safe.x, p.z - safe.z) + stationRadius <= safe.radius,
        plan.name + p.place,
      )
      for (const q of [plan.box, ...plan.sites]) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 45)
    }
    assert.equal(plan.circles.at(-1).end, 480000)
    assert.equal(new Set(plan.sites.map((p) => kindAt(p.id, 1788040000000 + i, true))).size, 3)
    for (const [index, p] of plan.sites.entries()) {
      assert.equal(p.level, undefined)
      const from = airplane(plan, 5500)
      const pos = descent(plan, index, 5500, 5500)
      assert.equal(pos.x, from.x)
      const end = descent(plan, index, 5500, 5500 + glideMs)
      assert.ok(Math.hypot(p.x - end.x, p.z - end.z, end.y) < 0.001)
      assert.ok(battleArrival(plan, p.x, p.z) > 90000)
    }
    assert.ok(battleArrival(plan, plan.box.x, plan.box.z) > cargoTime + 75000)
    for (const { start, end, from, target } of plan.circles) {
      const shift = Math.hypot(from.x - target.x, from.z - target.z)
      assert.ok(shift + target.radius <= from.radius)
      assert.ok(((shift + from.radius - target.radius) * 1000) / (end - start) < 3.5)
    }
    for (const { x, z } of [...plan.sites, ...supplies.slice(0, 12)]) {
      const at = battleArrival(plan, x, z)
      const out = (ms) => {
        const c = battleZone(plan, ms)
        return c.phase === 'closed' || Math.hypot(c.x - x, c.z - z) > c.radius
      }
      if (at > 0) assert.equal(out(at - 1), false)
      assert.equal(out(at), true)
    }
  }
  assert.equal(names.size, 7)
})

test('分段伤害、八弹丸边缘命中、开镜与后坐恢复使用武器库同一份数据', () => {
  for (const [key, w] of Object.entries(guns)) {
    const factor = Math.tan((65 * Math.PI) / 360) / Math.tan((aimedFov(w) * Math.PI) / 360)
    assert.ok(Math.abs(factor - w.zoom) < 1e-8)
    assert.equal(damageAt(key, w.fade), w.damage)
    assert.equal(damageAt(key, w.reach), w.low)
    assert.equal(impact(key, w.reach + 1, 0, 1), 0)
    assert.equal(impact(key, 4, 0, 1), w.damage)
    assert.equal(impact(key, 4, Math.PI, 1), 0)
    const spread = (ads, speed = 0) => Math.hypot(...spreadAngles([0, 0], w, ads, speed, 0, () => 0.75))
    assert.ok(spread(false) > spread(true))
    assert.ok(spread(true, 6) > spread(true))
    assert.ok(decay(w, w.kick, w.recovery * 3) < w.kick * 0.06)
  }
  assert.ok(impact('rifle', 10, 0, 1.6) > impact('rifle', 10, 0, 1.2))
  assert.ok(impact('smg', 10, 0, 0.45) < impact('smg', 10, 0, 1.1))
  assert.equal(impact('sniper', 80, 0, 1.6), 91)
  assert.deepEqual(hitEstimate('rifle', 10), { damage: 23, shots: 7, ms: 1230 })
  assert.deepEqual(hitEstimate('rifle', 10, 50), { damage: 23, shots: 9, ms: 1640 })
  // Armour gives every gun at least one extra centre-mass hit at close range.
  for (const [kind, bare, armored] of [
    ['smg', 9, 12],
    ['rifle', 7, 9],
    ['pump', 2, 3],
    ['dmr', 4, 5],
    ['sniper', 3, 4],
  ]) {
    assert.equal(hitEstimate(kind, 4).shots, bare)
    assert.equal(hitEstimate(kind, 4, 50).shots, armored)
    assert.ok(hitEstimate(kind, 4).ms >= 820)
  }
  assert.equal(hitEstimate('sniper', 121), null)
  assert.equal(hitEstimate('pump', 21, 50).ms, undefined)
  assert.equal(hitEstimate('pump', 14, 0).damage, impact('pump', 14, 0, 1.21))
  const edge = impact('pump', 8, 0.06, 1)
  assert.ok(edge > 0 && edge < damageAt('pump', 8))
})

test('持枪斜跑不叠速，开镜降速，探身转头后仍回到原地，撞墙后不会传送', () => {
  for (const hz of [20, 60, 120]) {
    const control = battleFootwork()
    let x = 0,
      z = 0,
      v = 0,
      fuel = 1
    function move(keys, frames, yaw = 0, wall = Infinity) {
      for (let i = 0; i < frames; i++) {
        ;({ v, fuel } = control.advance(keys, x, z, yaw, v, fuel, false, 1 / hz))
        x = Math.min(wall, x + (Math.sin(yaw) * v + Math.cos(yaw) * control.side) / hz)
        z += (Math.cos(yaw) * v - Math.sin(yaw) * control.side) / hz
      }
    }
    move({ KeyQ: true }, hz / 2)
    assert.ok(Math.abs(x - 0.84) < 1e-6)
    move({}, hz / 2, 1.3)
    assert.ok(Math.hypot(x, z) < 0.001)
    move({ KeyQ: true, KeyZ: true }, hz / 2, 0, 0.28)
    assert.equal(x, 0.28)
    move({}, hz / 2)
    assert.ok(Math.hypot(x, z) < 0.001)
    move({ KeyE: true }, hz / 2)
    move({ KeyD: true }, hz / 2)
    move({}, hz / 2)
    assert.ok(x < -2.5)
    move({ KeyW: true, KeyA: true }, hz)
    assert.ok(Math.hypot(v, control.side) <= 5)
    move({ KeyZ: true, KeyW: true, KeyA: true, ShiftLeft: true }, hz)
    assert.ok(Math.hypot(v, control.side) <= 3.1)
    assert.equal(fuel, 1)
    move({ KeyD: true, ShiftLeft: true }, hz)
    assert.equal(control.side, -6.4)
    assert.ok(fuel < 0.86)
    control.reset()
    assert.equal(control.side, 0)
  }
  assert.ok(turnRate(3, 100) < turnRate(1, 100))
  assert.equal(turnRate(2, 120, true), turnRate(1, 60, true))
  for (const fov of [60, 72, 88]) {
    const scoped = aimedFov(guns.sniper, fov)
    assert.ok(Math.abs(Math.tan((fov * Math.PI) / 360) / Math.tan((scoped * Math.PI) / 360) - 3) < 1e-6)
  }
})

test('换肩后右键开镜保留原来对准的点，侧向速度不受朝向或刷新率影响', () => {
  const shooter = { x: 0, y: 0, z: 0 }
  for (const side of [-1, 1])
    for (const d of [2, 8, 36, 90]) {
      const body = { x: 0.35, y: 0, z: d }
      const cam = new PerspectiveCamera(d < 10 ? 88 : 60, 1.6, 0.08, 490)
      cam.position.set(side * 0.96, 2.2, -3.1)
      cam.lookAt(0, 1.5, 16)
      cam.updateMatrixWorld()
      const cursor = new Vector3(body.x, 1.23, d).project(cam)
      const [yaw, pitch] = scopeAngles(cam, cursor, shooter, [body], 0, 0)
      assert.ok(Math.abs(Math.tan(yaw) * d - body.x) < 0.0001)
      assert.ok(Math.abs(1.5 + Math.tan(pitch) * Math.hypot(body.x, d) - 1.23) < 0.0001)
      const [center] = scopeAngles(cam, { x: 0, y: 0 }, shooter, [], 0.42, 0)
      assert.equal(center, 0.42)
    }
  for (const yaw of [0, 0.9, Math.PI])
    for (const dt of [1 / 120, 0.05, 0.25]) {
      const vx = 4.65 * Math.cos(yaw) + 2 * Math.sin(yaw)
      const vz = -4.65 * Math.sin(yaw) + 2 * Math.cos(yaw)
      assert.ok(Math.abs(sideSpeed(vx * dt, vz * dt, yaw, dt) - 4.65) < 1e-6)
    }
  assert.equal(sideSpeed(40, 0, 0, 0.1), 0)
  assert.equal(sideSpeed(0, 0, 0, 0), 0)
})

const round = 1000000
async function match(t, tactical = true) {
  const db = await memoryDB()
  t.after(() => db.close())
  const keys = Array.from({ length: 3 }, freshToken)
  const seq = [0, 0, 0]
  const pose = [0, -90, 0, 0, 0]
  let room
  async function send(i, time, data) {
    const r = await roomAPI(
      new Request('https://campus.example/api/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://campus.example' },
        body: JSON.stringify({ room, session: keys[i], sequence: ++seq[i], pose, ...data }),
      }),
      db,
      round + time,
    )
    const reply = await r.json()
    assert.equal(r.status, 200, JSON.stringify(reply.error))
    room ??= reply.room
    return reply
  }
  for (const i of [0, 1, 2]) {
    await send(i, -100, { op: i ? 'join' : 'create' })
    await send(i, -50, { op: 'sync', match: { ready: true } })
  }
  const a = await send(0, 0, { op: 'sync', match: { start: true, ready: true, tactical } })
  assert.equal(!!a.match.tactical, tactical)
  assert.equal(a.match.round, round)
  return async (i, time, cmd = {}, point, fire = false) => {
    const data = await send(i, time, {
      op: 'sync',
      pose: Array.isArray(point) ? point : point ? [point.x, point.z, 0, 0, 0, point.level ?? 0] : pose,
      fight: { hp: 150, aim: [0, 0], punch: fire },
      match: { round, ...cmd },
    })
    return { ...data.match, me: data.players.find((p) => p.id === data.self) }
  }
}
async function arrive(t, time, tactical = true) {
  const sync = await match(t, tactical)
  const center = routeForBattle(round).sites[1]
  for (let ms = 12000; ms < time; ms += 12000) {
    for (const i of [0, 1, 2]) await sync(i, ms, {}, center)
  }
  return sync
}
test('侦察站公开争夺状态，不传姓名或位置，敌人进圈清零，胜者独享奖励', async (t) => {
  const [p] = routeForBattle(round).stations
  const sync = await arrive(t, p.start)
  const at = (i, ms, point = p) => sync(i, p.start + ms, {}, point)
  assert.deepEqual((await at(0, -1)).stations, {})
  assert.deepEqual((await at(0, 0)).stations.recon, { since: p.start, mine: true })
  assert.deepEqual((await at(1, 500, { ...p, x: p.x + stationRadius + 0.01 })).stations.recon, {
    since: p.start,
    mine: false,
  })
  await at(0, 2000)
  await at(0, 4000)
  const edge = { ...p, x: p.x + stationRadius }
  assert.deepEqual((await at(1, 5900, edge)).stations.recon, { contested: true })
  const stalled = await at(0, 6000)
  assert.deepEqual(stalled.stations.recon, { contested: true })
  assert.equal(stalled.smoke, 1)
  await at(1, 6100, { ...edge, x: edge.x + 1 })
  assert.equal((await at(0, 6200)).stations.recon.since, p.start + 6200)
  for (const ms of [8200, 10200, 12199]) assert.equal((await at(0, ms)).smoke, 1)
  const win = await at(0, 6200 + captureMs)
  assert.deepEqual(win.stations.recon, { won: true, mine: true })
  assert.equal(win.smoke, 2)
  assert.equal((await at(0, 12500)).smoke, 2)
  const other = await at(2, 12600)
  assert.deepEqual(other.stations.recon, { won: true, mine: false })
  assert.equal(other.smoke, 1)
})

test('离圈、跳起、楼上、掉线和旧局不能累积占点时间，队长暂停冻结进度', async (t) => {
  const [p] = routeForBattle(round).stations
  const sync = await arrive(t, p.start)
  const at = (ms, cmd = {}, point = p) => sync(0, p.start + ms, cmd, point)
  await at(0)
  await at(1600, {}, { ...p, x: p.x + 8 })
  assert.equal((await at(1900)).stations.recon.since, p.start + 1900)
  assert.deepEqual((await at(2100, {}, [p.x, p.z, 0, 0, 0, 0, 1, 0, 1, 1])).stations, {})
  assert.equal((await at(2400)).stations.recon.since, p.start + 2400)
  assert.deepEqual((await at(2600, {}, { ...p, level: 4 })).stations, {})
  await at(2800)
  assert.equal((await at(9000)).stations.recon.since, p.start + 9000)
  assert.equal((await at(9200, { round: round - 1 })).smoke, 1)
  // Keep a second player online through the pause and the final sync.
  await sync(1, p.start + 9300)
  await at(10000, { pause: true })
  assert.equal((await at(12000)).elapsed, p.start + 10000)
  // More than the normal presence timeout passes with no paused heartbeat.
  const back = await at(15000, { pause: false })
  assert.equal(back.stations.recon.since, p.start + 9000)
  for (const ms of [17000, 19000, 19999]) assert.equal((await at(ms)).smoke, 1)
  assert.equal((await at(20000)).smoke, 2)
})

test('补给站单次补甲、加急救包和手雷，武器和烟雾弹不变，错过窗口不结算', async (t) => {
  const [, p] = routeForBattle(round).stations
  const sync = await arrive(t, p.start)
  const before = await sync(0, p.start - 1, { pick: 'cargo' }, routeForBattle(round).box)
  for (const offset of [0, 2000, 4000]) await sync(0, p.start + offset, { wounds: 34 }, p)
  const win = await sync(0, p.start + captureMs, { wounds: 34 }, p)
  assert.equal(win.armor, 50)
  assert.deepEqual(
    [win.kits, win.frag, win.gear, win.ammo, win.smoke],
    [before.kits + 1, before.frag + 1, before.gear, before.ammo, before.smoke],
  )
  assert.deepEqual(win.stations.aid, { won: true, mine: true })
  const again = await sync(0, p.start + captureMs + 50, { wounds: 45 }, p)
  assert.deepEqual([again.kits, again.frag, again.armor], [win.kits, win.frag, 39])
  const late = await arrive(t, p.end - captureMs)
  for (const offset of [-6000, -4000, -2000, 0]) {
    const m = await late(1, p.end + offset, {}, p)
    assert.equal(m.kits, 0)
    assert.deepEqual(m.stations, {})
  }
})

test('战区图保留玩家、标点与下一圈，后期不被圈外空投拉远，侦察只额外预告两次', () => {
  for (let seed = 0; seed < 80; seed++) {
    const plan = routeForBattle(seed)
    for (const elapsed of [0, 90000, 170000, 269999, 270000, 400000, 479000, 480000]) {
      const m = { ...battleZone(plan, elapsed), elapsed, stations: {} }
      assert.equal(reconTarget(plan, m), undefined)
      m.stations.recon = { won: true, mine: false }
      assert.equal(reconTarget(plan, m), undefined)
      m.stations.recon.mine = true
      assert.deepEqual(reconTarget(plan, m), m.stage <= 2 ? plan.circles[m.stage].target : undefined)
      const player = { x: m.nextX + 240, z: m.nextZ - 185 }
      const pin = { x: m.nextX - 150, z: m.nextZ + 240 }
      const frame = battleFrame(plan, m, player, pin)
      for (const p of [
        player,
        pin,
        { x: m.nextX, z: m.nextZ, r: m.nextRadius },
        ...plan.stations.filter((s) => s.end > elapsed),
      ]) {
        assert.ok(Math.abs(p.x - frame.x) + (p.r || 0) < frame.width / 2)
        assert.ok(Math.abs(p.z - frame.z) + (p.r || 0) < frame.height / 2)
      }
      if (m.phase === 'closed') {
        const end = battleFrame(plan, m, { x: m.x, z: m.z })
        assert.deepEqual([end.width, end.height], [180, 180])
      }
    }
  }
})

test('车上不能防守或获奖，占领最后一刻被淘汰也拿不到奖励', async (t) => {
  const [p] = routeForBattle(round).stations
  const sync = await arrive(t, p.start)
  const bike = item('bike')
  const rider = [p.x, p.z, 0, 0, 1]
  assert.ok((await sync(1, p.start - 1, { pick: bike.id }, bike)).scooter)
  for (const dt of [0, 2000, 4000, 6000]) {
    const pass = await sync(1, p.start + dt, {}, rider)
    assert.equal(pass.smoke, 1)
    assert.ok(!pass.stations.recon?.mine)
    const m = await sync(0, p.start + dt, dt === 6000 ? { wounds: 150 } : {}, p)
    if (dt < 6000) assert.deepEqual(m.stations.recon, { since: p.start, mine: true })
    else assert.ok(m.me.ghost)
  }
  const take = await sync(2, p.start + 6100, {}, p)
  assert.deepEqual(take.stations.recon, { since: p.start + 6100, mine: true })
  assert.equal(take.drops.find((d) => d.kind === 'smoke')?.amount, 1)
})

test('经典模式不会进入同坐标的战术争夺点', async (t) => {
  const [p] = routeForBattle(round).stations
  const sync = await arrive(t, p.start, false)
  for (const offset of [0, 2000, 4000, 6000]) {
    const m = await sync(0, p.start + offset, {}, p)
    assert.equal(m.stations, undefined)
    assert.equal(m.smoke, 1)
  }
})

const item = (kind) => supplies.find((p) => kindAt(p.id, round, true) === kind)
test('跳机锁定落点、超时自动离机，空中不能提前抢枪或开火', async (t) => {
  const sync = await match(t),
    p = item('rifle')
  const a = await sync(0, 1000, { land: 1, jump: true, pick: p.id }, p, true)
  assert.deepEqual(a.me.flight, [1, 1000])
  assert.equal(a.gear, 'hand')
  assert.equal(a.me.strike, null)
  const b = await sync(0, 2000, { land: 2, jump: true })
  assert.equal(b.spawn, 1)
  const c = await sync(0, 1000 + glideMs, { pick: p.id }, p)
  assert.equal(c.gear, 'rifle')
  assert.equal(c.me.flight, undefined)
  assert.equal((await sync(1, 9000, { land: 3, jump: true })).exit, autoExit)
  await sync(2, 10000)
  assert.equal((await sync(1, autoExit + glideMs)).me.flight, undefined)
})

test('射速、换弹暂停、双槽余弹、死亡掉落由同一事务结算', async (t) => {
  const sync = await match(t)
  const p = item('rifle'),
    q = item('smg'),
    w = guns.rifle
  for (const i of [0, 1, 2]) await sync(i, 50, { jump: true, land: 0 })
  const first = await sync(0, 7000, { pick: p.id }, p)
  assert.equal(first.ammo, w.mag)
  assert.equal(first.reserve, w.reserve)
  assert.equal((await sync(1, 7001, { pick: p.id }, p)).gear, 'hand')
  assert.equal((await sync(0, 7100, {}, p, true)).ammo, w.mag - 1)
  assert.equal((await sync(0, 7101, {}, p, true)).ammo, w.mag - 1)
  assert.equal((await sync(0, 7100 + w.interval, {}, p, true)).ammo, w.mag - 2)
  assert.equal((await sync(0, 7500, { reload: true }, p)).reload, w.reload)
  assert.equal((await sync(0, 7900, {}, p, true)).ammo, w.mag - 2)
  await sync(0, 8000, { pause: true })
  assert.equal((await sync(1, 8400, { pause: false })).paused, true)
  assert.equal((await sync(0, 8500, { pause: false })).reload, w.reload - 500)
  const full = await sync(0, 8000 + w.reload)
  assert.deepEqual([full.ammo, full.reserve], [w.mag, w.reserve - 2])
  const pickup = await sync(0, 9900, { pick: q.id }, q)
  assert.equal(pickup.spareReserve, w.reserve - 2)
  const swapped = await sync(0, 10000, { slot: 1 })
  assert.equal(swapped.reserve, w.reserve - 2)
  await sync(0, 10001, { out: true }, p)
  const bag = await sync(2, 10002)
  const drop = bag.drops.find((it) => it.kind === 'rifle')
  assert.equal(drop.reserve, w.reserve - 2)
  assert.equal((await sync(2, 10003, { pick: drop.id }, p)).reserve, w.reserve - 2)
})
test('空投只在落地后领取一次，必须在近处同层，房主暂停同步冻结', async (t) => {
  const sync = await match(t)
  for (let time = 10000; time < cargoTime; time += 10000) for (const i of [0, 1, 2]) await sync(i, time)
  const p = routeForBattle(round).box
  const pick = { pick: 'cargo' }
  await sync(0, cargoTime - 100, { pause: true })
  assert.equal((await sync(0, cargoTime + 100, { pause: false, ...pick }, p)).cargoTaken, false)
  assert.equal((await sync(0, cargoTime + 200, pick, { ...p, level: 4 })).cargoTaken, false)
  assert.equal((await sync(1, cargoTime + 201, pick, { ...p, x: p.x + 4 })).cargoTaken, false)
  const bag = await sync(2, cargoTime + 205, pick, p)
  assert.deepEqual([bag.gear, bag.ammo, bag.reserve, bag.armor, bag.kits], ['dmr', 8, 24, 50, 1])
  const other = await sync(0, cargoTime + 206, pick, p)
  assert.equal(other.cargoTaken, true)
  assert.equal(other.gear, 'hand')
})

test('切枪取消换弹，收枪期间不扣弹，旧局指令不能开火', async (t) => {
  const sync = await match(t)
  const p = item('rifle'),
    q = item('pump')
  await sync(0, 10, { jump: true, land: 0 })
  await sync(0, 7000, { pick: p.id }, p)
  await sync(0, 7500, { pick: q.id }, q)
  await sync(0, 8000, {}, q, true)
  await sync(0, 8010, { reload: true }, q)
  const other = await sync(0, 8120, { slot: 1 }, q)
  assert.equal(other.reload, 0)
  assert.equal(other.swapDelay, 230)
  assert.equal((await sync(0, 8349, {}, q, true)).ammo, guns.rifle.mag)
  assert.equal((await sync(0, 8350, {}, q, true)).ammo, guns.rifle.mag - 1)
  assert.equal((await sync(0, 9000, { round: round - 1 }, q, true)).ammo, guns.rifle.mag - 1)
  const back = await sync(0, 10500, { slot: 2 }, q)
  assert.deepEqual([back.ammo, back.reserve], [guns.pump.mag - 1, guns.pump.reserve])
})

test('冲锋枪整套 72 发弹药逐发核算，空匣不能发射，末发正确切回备用武器', async (t) => {
  const sync = await match(t),
    p = item('smg'),
    q = item('rifle'),
    w = guns.smg
  for (const i of [0, 1, 2]) await sync(i, 1, { land: 0, jump: true })
  await sync(0, 7000, { pick: q.id }, q)
  await sync(0, 7400, { pick: p.id }, p)
  let now = 7550,
    bag
  for (let clip = 0; clip < 3; clip++) {
    for (let i = 0; i < w.mag; i++) {
      now += w.interval
      bag = await sync(0, now, {}, p, true)
      assert.equal(bag.me.strike.gear, 'smg')
      assert.equal(bag.me.strike.at, round + now)
      if (clip < 2 || i < w.mag - 1)
        assert.deepEqual([bag.ammo, bag.reserve], [w.mag - 1 - i, w.reserve - clip * w.mag])
    }
    if (clip === 2) break
    const empty = await sync(0, now + w.interval, {}, p, true)
    assert.equal(empty.ammo, 0)
    assert.equal(empty.me.strike.at, bag.me.strike.at)
    now += w.interval + 1
    assert.equal((await sync(0, now, { reload: true }, p)).reload, w.reload)
    now += w.reload
    assert.equal((await sync(0, now, {}, p)).ammo, w.mag)
  }
  assert.deepEqual(
    [bag.gear, bag.ammo, bag.reserve, bag.spare],
    ['rifle', guns.rifle.mag, guns.rifle.reserve, 'hand'],
  )
})

test('按房间时钟走完六圈，圈外受伤，回圈中止计时，最后一人获胜', async (t) => {
  const sync = await match(t)
  const plan = routeForBattle(round)
  const center = plan.circles.at(-1).target
  const outside = { x: center.x < 0 ? 420 : -550, z: center.z }
  for (const i of [0, 1, 2]) await sync(i, 1, { land: 0, jump: true })
  const end = plan.circles.at(-1).end
  for (let ms = 8000; ms < end - 10000; ms += 10000) {
    for (const i of [0, 1, 2]) {
      const m = await sync(i, ms, {}, center)
      const expected = battleZone(plan, ms)
      assert.deepEqual(
        [m.radius, m.x, m.z, m.stage, m.health],
        [expected.radius, expected.x, expected.z, expected.stage, 150],
      )
    }
  }
  await sync(1, end - 9000, {}, outside)
  assert.equal((await sync(1, end - 4001, {}, outside)).health, 150)
  assert.equal((await sync(1, end - 4000, {}, outside)).health, 138)
  assert.equal((await sync(1, end - 3000, {}, center)).exposure, 0)
  for (const i of [0, 1, 2]) assert.equal((await sync(i, end, {}, center)).phase, 'closed')
  assert.equal((await sync(0, end + 100, { out: true }, center)).me.ghost, true)
  for (const ms of [15000, 30000]) for (const i of [1, 2]) await sync(i, end + ms, {}, center)
  assert.equal((await sync(2, end + 45000, {}, center)).health, 15)
  assert.equal((await sync(1, end + 45000, {}, center)).health, 3)
  await sync(1, end + 50000, {}, center)
  const result = await sync(2, end + 50001, {}, center)
  assert.equal(result.winner, result.me.id)
  assert.equal(result.round, 0)
})

test('慢同步跨圈按每次扣血的实际时刻结算，包括恰好跨阶段和不足一跳的余量', async (t) => {
  assert.equal(zonePeriod, 5000)
  const sync = await match(t)
  const plan = routeForBattle(round)
  const center = plan.circles.at(-1).target
  const far = { x: center.x < 0 ? 500 : -550, z: center.z }
  for (const i of [0, 1, 2]) await sync(i, 1, { land: 0, jump: true })
  let time = 8000,
    hp = 150
  for (const [at, before, after] of [
    [270000, 6, 9],
    [400000, 9, 12],
    [480000, 12, 15],
  ]) {
    assert.equal(zoneDamage(true, at - 1), before)
    assert.equal(zoneDamage(true, at), after)
    while (time < at - 10000) {
      for (const i of [0, 1, 2]) await sync(i, time, {}, center)
      time += 10000
    }
    await sync(0, at - 10000, {}, far)
    // Three scheduled ticks at -5, 0 and +5 seconds. The server must not
    // retroactively charge the latest damage to the earlier tick.
    for (const i of [1, 2]) await sync(i, at, {}, center)
    const latest = await sync(0, at + 5123, {}, far)
    hp -= before + 2 * after
    assert.deepEqual([latest.health, latest.exposure], [hp, 123])
    assert.equal((await sync(0, at + 5124, {}, far)).health, hp)
    time = at + 6000
  }
  assert.equal(zoneDamage(false, 374999), 6)
  assert.equal(zoneDamage(false, 375000), 9)
  assert.equal(zoneDamage(false, 600000), 12)
  assert.equal(zoneDamage(false, 650000), 15)
})
