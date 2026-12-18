import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { kindAt, supplies } from '../src/supplies.js'
import {
  absorb,
  activeThrows,
  arcPoint,
  behindCover,
  cloudSize,
  duration,
  flight,
  inSmoke,
  maxThrow,
  smokeRadius,
  trajectory,
} from '../src/ordnance.js'

const flat = { floorAt: () => 0, roadHeight: () => 0, collision: () => false }
const actor = [0, 0, 0, 0, 0]
test('28 组物资均保留三件基本补给，装备轮换不改稀有点位', () => {
  for (const t of [1, 2, 3, 1797566530291]) {
    const list = supplies.map((p) => kindAt(p.id, t))
    for (let i = 0; i < list.length; i += 4)
      assert.deepEqual(list.slice(i, i + 3).sort(), ['glove', 'kit', 'spark'])
    const qty = (key) => list.filter((k) => k === key).length
    assert.deepEqual([qty('car'), qty('sniper'), qty('bike')], [4, 3, 7])
    for (const kind of ['smoke', 'frag', 'armor']) assert.ok(qty(kind) >= 4 && qty(kind) <= 5)
  }
})
test('轨迹跟随朝向和坡度，墙和楼层切换会截断落点', () => {
  const road = { ...flat, floorAt: (x, z) => z * 0.1 }
  const tap = trajectory(actor, 'smoke', 0, road)
  assert.equal(tap.z, 3)
  assert.ok(Math.abs(tap.y - 0.3) < 1e-6)
  const far = trajectory([0, 0, Math.PI / 2, 0, 0], 'frag', 2, road)
  assert.equal(far.x, maxThrow)
  assert.ok(Math.abs(far.z) < 1e-6)
  assert.ok(arcPoint(far, 0.5).y > arcPoint(far, 0).y)
  assert.deepEqual(arcPoint(tap, 1), { x: tap.x, y: tap.y + 0.12, z: tap.z })
  const wall = { ...flat, collision: (x, z) => z >= 4 }
  const cut = trajectory(actor, 'frag', 1, wall)
  assert.ok(cut.z < 4 && cut.z >= 3.7)
  assert.equal(behindCover(cut, [0, 6, 0, 0, 0], wall), true)
  assert.equal(behindCover(cut, [0, 1, 0, 0, 0], wall), false)
  const stair = { ...flat, floorAt: (x, z) => (z > 6 ? 4 : 0) }
  const lower = trajectory(actor, 'frag', 0, stair)
  assert.ok(lower.z <= 6)
  assert.equal(behindCover(lower, [0, 7, 0, 0, 0, 4], stair), true)
  assert.equal(behindCover(lower, [0, 6, 0, 0, 2], { ...flat, roadHeight: () => 4 }), true)
})
test('烟雾从落地后扩散并消退，遮住穿过烟幕的视线，保留同侧和楼上视线', () => {
  const e = { ...trajectory(actor, 'smoke', 0, flat), at: 400 }
  const start = e.at + flight(e),
    end = e.at + duration(e)
  const events = { t2_1: e, s0: 1, d1: {}, night: 0 }
  assert.equal(activeThrows(events, 300).length, 0)
  assert.equal(activeThrows(events, 450)[0].id, 't2_1')
  assert.equal(activeThrows(events, end).length, 0)
  assert.equal(cloudSize(e, start - 1), 0)
  assert.equal(cloudSize(e, start + 700), 1)
  assert.equal(cloudSize(e, end), 0)
  const eye = (z, y = 0, x = 0) => ({ x, y, z })
  assert.equal(inSmoke(eye(-10), eye(12), e, 1), true)
  assert.equal(inSmoke(eye(12), eye(-10), e, 1), true)
  assert.equal(inSmoke(e, e, e, 1), true)
  assert.equal(inSmoke(eye(-10), eye(-5), e, 1), false)
  assert.equal(inSmoke(eye(-10, 4), eye(12, 4), e, 1), false)
  assert.equal(inSmoke(eye(-9, 0, smokeRadius + 0.1), eye(14, 0, smokeRadius + 0.1), e, 1), false)
  assert.equal(inSmoke(eye(0), eye(-10), e, cloudSize(e, end - 150)), false)
})
test('护甲从本地预测和服务器回包中的原始伤害扣除，破甲后才扣生命', () => {
  const player = { armor: 50, hp: 32 }
  absorb(player, 14)
  assert.deepEqual(player, { armor: 36, hp: 32 })
  absorb(player, 65)
  assert.deepEqual(player, { armor: 0, hp: 3 })
  absorb(player, 12)
  assert.deepEqual(player, { armor: 0, hp: 0 })
})
