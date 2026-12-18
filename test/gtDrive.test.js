import { fold, joints, liftOf, dancing } from '../src/egret.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { driveGT, gearbox, hitBarrier, skidDistance, spray, useNitro } from '../src/gtDrive.js'

function session(fps = 60) {
  const car = gearbox()
  let v = 0,
    x = 0,
    z = 0,
    h = 0
  function run(seconds, keys, steer = 0, grass = false, blocked = false) {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      let time = 1 / fps
      while (time > 1e-8) {
        const dt = Math.min(time, 1 / 60)
        const next = driveGT(car, dt, v, keys, steer, grass, 0)
        h += next.yaw
        v = next.speed
        const distance = blocked ? 0 : v * dt
        x += distance * Math.sin(h - car.slip)
        z += distance * Math.cos(h - car.slip)
        skidDistance(car, Math.abs(distance))
        time -= dt
      }
    }
    return { x, z, v, h }
  }
  return { car, run }
}

const forward = { KeyW: true }
const held = { ArrowUp: true, ShiftLeft: true }

test('松油门会滑行，倒车反向转弯，草地、制动和静止转向不受帧率影响', () => {
  const { car, run } = session()
  assert.deepEqual(run(0.5, { ShiftLeft: true }, 1), { x: 0, z: 0, v: 0, h: 0 })
  assert.equal(run(2, forward).v, 32)
  const coast = run(0.5, {})
  assert.ok(coast.v > 24 && coast.v < 32)
  assert.equal(run(0.8, { Space: true, KeyW: true }).v, 0)
  assert.ok(run(1, { KeyS: true }, 1).h < 0)
  assert.ok(!useNitro(car, -8))
  assert.equal(run(2, { KeyW: true }, 0, true).v, 18)
  assert.equal(run(1, { KeyS: true, KeyW: true }).v, 0)
})

test('20、60、120 帧下真实侧滑轨迹可重复，反打收漂，不甩进反向漂移', () => {
  const positions = []
  for (const fps of [20, 60, 120]) {
    const { car, run } = session(fps)
    run(1, forward)
    const p = run(0.55, held, 1)
    assert.ok(car.drift === 1 && car.slip > 0.6 && p.x > 1 && p.z > 10)
    assert.ok(car.charge > 1.32 && car.charge < 2)
    const end = run(0.2, held, -1)
    assert.equal(car.drift, 0)
    assert.ok(Math.abs(car.slip) < 0.09 && car.sprays === 1)
    assert.ok(spray(car))
    assert.equal(spray(car), false)
    positions.push(end)
  }
  for (const p of positions) assert.ok(Math.hypot(p.x - positions[0].x, p.z - positions[0].z) < 0.22)
})

test('同一帧收漂和小喷不会漏按，提前太久或制动不会补喷', () => {
  for (const fps of [20, 60, 120]) {
    const { car, run } = session(fps)
    run(1, forward)
    const touch = { TouchDrift: true }
    run(0.55, touch, -1)
    assert.ok(spray(car))
    assert.equal(car.boost, 0)
    run(1 / fps, {})
    assert.ok(car.boost > 0 && car.sprays === 0 && car.queuedSpray === 0)
    run(0.9, touch, 1)
    spray(car)
    run(0.2, touch, 1)
    run(0.1, {})
    assert.equal(car.boost, 0)
    run(0.8, touch, -1)
    spray(car)
    run(0.1, { Space: true })
    assert.equal(car.boost + car.queuedSpray + car.sprays, 0)
  }
})

test('长漂双喷可以衔接氮气，不能空放、重复消耗或超过两瓶', () => {
  const { car, run } = session()
  run(1, forward)
  run(1.25, { TouchDrift: true }, -1)
  assert.equal(car.charge, 2)
  run(0.05, forward)
  assert.equal(car.sprays, 2)
  assert.ok(useNitro(car, 18))
  assert.equal(useNitro(car, 18), false)
  assert.equal(car.charge, 1)
  assert.ok(spray(car))
  run(0.4, forward)
  assert.ok(spray(car))
  assert.ok(!spray(car))
  const burst = run(0.55, forward)
  assert.equal(burst.v, 52)
  // Allow the burst to end and the car to coast back down to the nitro limit.
  assert.equal(run(0.6, forward).v, 47)
  run(1.2, forward)
  assert.ok(useNitro(car, 32))
  run(1.5, { Space: true })
  assert.equal(car.nitro, 0)
  assert.equal(car.charge, 0)
  assert.ok(!useNitro(car, 0))
})

test('轻点、顶墙和过期窗口都不能白拿小喷，撞墙会中止推力', () => {
  const { car, run } = session()
  run(1, forward)
  run(0.05, held, -1)
  run(0.05, forward)
  assert.ok(!spray(car))
  const before = car.charge
  run(2, held, -1, false, true)
  assert.equal(car.charge, before)
  run(0.1, forward)
  assert.ok(!spray(car))
  run(0.6, held, 1)
  run(1.3, forward)
  assert.ok(!spray(car))
  assert.ok(useNitro(car, 20))
  const saved = car.charge
  hitBarrier(car)
  assert.equal(car.charge, saved)
  assert.equal(car.drift + car.slip + car.boost + car.nitro, 0)
})

import { closesGap, carContact } from '../src/bodyContact.js'

test('人物同层阻挡，重叠时可以走开', () => {
  const origin = { x: 0, y: 0, z: 0 }
  assert.ok(closesGap(origin, 0.4, 0, { ...origin, x: 1 }, 0.72))
  assert.ok(!closesGap(origin, 0.4, 0, { ...origin, x: 1, y: 4 }, 0.72))
  assert.ok(!closesGap(origin, 0.4, 0, origin, 0.72))
})

test('跑车扫过路人，包括倒车，排除静止、擦边未碰和不同楼层', () => {
  const a = { x: 0, y: 0, z: 0, yaw: 0 },
    b = { ...a, z: 12 },
    n = { ...a, z: 6 }
  assert.ok(carContact(a, b, n))
  assert.ok(carContact(b, a, n))
  assert.ok(!carContact(a, a, a))
  assert.ok(!carContact(a, b, { ...n, x: 1.4 }))
  assert.ok(!carContact(a, b, { ...n, y: 4 }))
})

test('白鹭 · 连续折叠允许半程反向，双腿和风扇不能同时展开', () => {
  for (const rate of [20, 60, 120]) {
    const pose = joints()
    for (const [target, time] of [
      [2, 0.48],
      [1, 0.26],
      [3, 2],
      [4, 2.4],
      [1, 1.4],
      [2, 1.3],
      [3, 2.2],
    ]) {
      for (let i = 0; i < rate * time; i++) {
        const before = liftOf(pose)
        fold(pose, target, 1 / rate)
        for (const n of Object.values(pose)) assert.ok(n >= 0 && n <= 1)
        assert.ok(Math.min(pose.wing, pose.rise) < 0.2)
        assert.ok(Math.abs(liftOf(pose) - before) < 2.6 / rate)
      }
      if (time >= 1.3) assert.deepEqual(pose, joints(target))
    }
  }
})
test('白鹭 · 竞速同 GT，机甲能原地调头，掠翼掠过草坪，律动由驾驶打断', () => {
  function advance(form, keys, steer = 0, grass = false) {
    const car = gearbox()
    let speed = 0,
      yaw = 0
    for (let i = 0; i < 180; i++) {
      const step = driveGT(car, 1 / 60, speed, keys, steer, grass, 0, form)
      yaw += step.yaw
      speed = step.speed
    }
    return { speed, yaw }
  }
  assert.deepEqual(advance(1, { KeyW: true }, 0.45), advance(undefined, { KeyW: true }, 0.45))
  assert.ok(advance(2, {}, 1).yaw > 6)
  assert.equal(advance(1, {}, 1).yaw, 0)
  assert.equal(advance(2, { KeyW: true }).speed, 25)
  assert.equal(advance(3, { KeyW: true }, 0, true).speed, 30)
  assert.equal(advance(1, { KeyW: true }, 0, true).speed, 18)
  assert.ok(advance(3, { KeyW: true }, 1).yaw < advance(1, { KeyW: true }, 1).yaw)
  assert.ok(dancing(4, 0, 0, {}, gearbox()))
  for (const k of ['KeyW', 'ArrowDown', 'TouchDrift'])
    assert.ok(!dancing(4, 0, 0, { [k]: true }, gearbox()))
  assert.ok(!dancing(4, 0, 1, {}, gearbox()))
  assert.ok(!dancing(4, 4, 0, {}, gearbox()))
})
