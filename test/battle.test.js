import { test } from 'node:test'
import assert from 'node:assert/strict'
import { memoryDB } from '../online/preview.js'
import { roomAPI } from '../online/room.js'
import { freshToken } from '../src/room-protocol.js'
import { guns, impact, decay, spreadAngles, damageAt, aimedFov, hitEstimate } from '../src/arsenal.js'
import { kindAt, supplies } from '../src/supplies.js'
import {
  routeForBattle,
  battleArrival,
  battleZone,
  airplane,
  descent,
  glideMs,
  autoExit,
  cargoTime,
} from '../src/battleRules.js'

test('七条航线均可达，偏心缩圈完全嵌套，画面与圈伤边界逐毫秒一致', () => {
  const names = new Set()
  for (let i = 0; i < 250; i++) {
    const plan = routeForBattle(1788040000000 + i)
    names.add(plan.name)
    assert.equal(new Set(plan.sites.map((p) => kindAt(p.id, 1788040000000 + i, true))).size, 3)
    for (const [index, p] of plan.sites.entries()) {
      assert.equal(p.level, undefined)
      const from = airplane(plan, 5500)
      const pos = descent(plan, index, 5500, 5500)
      assert.equal(pos.x, from.x)
      const end = descent(plan, index, 5500, 5500 + glideMs)
      assert.ok(Math.hypot(p.x - end.x, p.z - end.z, end.y) < 0.001)
      assert.ok(battleArrival(plan, p.x, p.z) > 46000)
    }
    assert.ok(battleArrival(plan, plan.box.x, plan.box.z) > cargoTime + 30000)
    for (const { from, target } of plan.circles)
      assert.ok(Math.hypot(from.x - target.x, from.z - target.z) + target.radius <= from.radius)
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
  assert.deepEqual(hitEstimate('rifle', 10, 50), { damage: 23, shots: 7, ms: 1230 })
  assert.equal(hitEstimate('sniper', 121), null)
  assert.equal(hitEstimate('pump', 21, 50).ms, undefined)
  assert.equal(hitEstimate('pump', 14, 0).damage, impact('pump', 14, 0, 1.21))
  const edge = impact('pump', 8, 0.06, 1)
  assert.ok(edge > 0 && edge < damageAt('pump', 8))
})

const round = 1000000
async function match(t) {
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
  const a = await send(0, 0, { op: 'sync', match: { start: true, ready: true, tactical: true } })
  assert.equal(a.match.tactical, true)
  assert.equal(a.match.round, round)
  return async (i, time, cmd = {}, point, fire = false) => {
    const data = await send(i, time, {
      op: 'sync',
      pose: point ? [point.x, point.z, 0, 0, 0, point.level ?? 0] : pose,
      fight: { hp: 100, aim: [0, 0], punch: fire },
      match: { round, ...cmd },
    })
    return { ...data.match, me: data.players.find((p) => p.id === data.self) }
  }
}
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
  for (let ms = 8000; ms <= 238000; ms += 10000) {
    for (const i of [0, 1, 2]) {
      const m = await sync(i, ms, {}, center)
      const expected = battleZone(plan, ms)
      assert.deepEqual(
        [m.radius, m.x, m.z, m.stage, m.health],
        [expected.radius, expected.x, expected.z, expected.stage, 100],
      )
    }
  }
  await sync(1, 239000, {}, outside)
  assert.equal((await sync(1, 242000, {}, outside)).health, 90)
  assert.equal((await sync(1, 243000, {}, center)).exposure, 0)
  const closed = await sync(0, 247000, {}, center)
  assert.equal(closed.phase, 'closed')
  for (const i of [0, 1, 2]) await sync(i, 247001, {}, center)
  for (const i of [0, 1, 2]) await sync(i, 258000, {}, center)
  const end = await sync(0, 258500, { out: true }, center)
  assert.equal(end.me.ghost, true)
  assert.equal((await sync(2, 274001, {}, center)).health, 10)
  await sync(1, 274002, {}, center)
  const result = await sync(2, 274003, {}, center)
  assert.equal(result.winner, result.me.id)
  assert.equal(result.round, 0)
})
