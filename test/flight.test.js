import test from 'node:test'
import assert from 'node:assert/strict'
import { ceiling, flightState, fly, readFlight, HELI } from '../src/flight.js'

const field = { ground: 5, pad: true, floor: 5 }
function simulation(probe = () => field, hz = 60) {
  const flight = flightState(field.ground)
  let pos = { x: 0, z: 0, yaw: 0, v: 0 }
  function run(seconds, keys = {}, steer = 0) {
    for (let i = 0; i < Math.round(seconds * hz); i++) {
      const { x, z, yaw, v } = pos
      pos = fly(flight, x, z, yaw, v, 1 / hz, keys, steer, probe)
    }
    return pos
  }
  return { flight, run }
}

test('云雀 · 地面不滑行，爬升有上限，松手悬停，按下降可着陆', () => {
  for (const hz of [30, 60, 120]) {
    const { flight: f, run } = simulation(undefined, hz)
    assert.equal(run(1, { KeyW: true }).z, 0)
    run(2, { Space: true })
    run(1)
    const y = f.y
    assert.ok(f.air && y > 25 && y < 30)
    run(4)
    assert.equal(f.y, y)
    run(15, { FlyUp: true })
    assert.equal(f.y, ceiling)
    run(16, { KeyX: true })
    assert.equal(f.y, field.ground)
    assert.ok(!f.air && !f.climb)
  }
})

test('云雀 · 驾驶、倾斜、刹停、倒飞和自动降落可随时接管', () => {
  const { flight: f, run } = simulation()
  run(3, { FlyUp: true })
  assert.equal(run(3, { KeyW: true }).v, 33)
  assert.equal(run(2, { KeyW: true, ShiftLeft: true }, 1).v, 46)
  assert.ok(f.bank < 0 && f.pitch > 0)
  assert.equal(run(2).v, 0)
  assert.equal(run(1, { KeyS: true }).v, -8)
  f.landing = true
  run(1)
  assert.ok(f.landing && f.climb < 0)
  run(1, { Space: true })
  assert.ok(!f.landing && f.climb > 0)
  f.landing = true
  run(10)
  assert.ok(!f.air && !f.landing)
  assert.equal(f.y, field.ground)
})

test('云雀 · 低空在障碍前停住，拉高通过，楼顶和边界不可降落或穿越', () => {
  const { flight: f, run } = simulation((x, z) =>
    z > 120 ? null : z > 8 ? { ground: 3, pad: false, floor: 34 } : field,
  )
  run(1, { Space: true })
  const pos = run(2, { KeyW: true })
  assert.ok(pos.z <= 8 && !pos.v)
  assert.match(f.warning, /障碍/)
  run(3, { Space: true })
  run(1)
  const y = f.y
  run(1.5, { TouchBoost: true })
  assert.equal(f.y, y)
  assert.ok(!f.pad)
  f.landing = true
  run(3, { KeyX: true })
  assert.ok(f.air && !f.landing)
  assert.equal(f.y, 34)
  const end = run(5, { TouchBoost: true })
  assert.ok(end.z <= 120 && end.z > 119 && end.v === 0)
  assert.match(f.warning, /边界/)
})

test('云雀 · 同乘视角平滑接收飞行高度，着陆立即贴地', () => {
  const p = [0, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, HELI, 12, 1]
  const f = readFlight(null, p, 1 / 60)
  p[12] = 18
  readFlight(f, p, 1 / 60)
  assert.ok(f.y > 12 && f.y < 18 && f.air)
  p[12] = 5
  p[13] = 0
  readFlight(f, p, 1 / 60)
  assert.ok(f.y === 5 && !f.air && f.climb === 0)
  assert.equal(readFlight(f, [0, 0, 0, 0, 1], 1 / 60), null)
})
