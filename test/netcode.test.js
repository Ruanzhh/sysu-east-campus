import { test } from 'node:test'
import assert from 'node:assert/strict'
import { motionTrack } from '../src/motionTrack.js'
import { canMove, validPose } from '../src/room-motion.js'
import { jumpHeight } from '../src/room-protocol.js'
import { maxRewind, rewindDelay, shotHistory } from '../src/shotHistory.js'

test('射击时钟只用同一时钟域内的耗时，旧端保守估计，近战和无准星攻击不回溯', () => {
  const shot = { gear: 'sniper', aim: [0, 0], at: 902000, age: 94 }
  for (const gear of ['smg', 'rifle', 'pump', 'dmr', 'sniper'])
    assert.equal(rewindDelay({ ...shot, gear }, 902080, 94), 268)
  assert.equal(rewindDelay({ ...shot, gear: 'spark', age: undefined }, 902080, 40), 160)
  assert.equal(rewindDelay({ ...shot, age: 9999999 }, 902000, 0), 240)
  assert.equal(rewindDelay(shot, 903000, 400), maxRewind)
  assert.equal(rewindDelay({ ...shot, age: -10 }, 901900, 0), 0)
  assert.equal(rewindDelay({ ...shot, gear: 'glove' }, 902080, 94), 0)
  assert.equal(rewindDelay({ ...shot, aim: null }, 902080, 94), 0)
})

test('本地轨迹按帧间位置和当时闪避取样，不跨越传送、上下车、断流和楼层变化', () => {
  const a = { x: 3, y: 1, z: -30, level: 0, riding: false, car: false }
  const trail = shotHistory()
  for (const change of [{ x: 4.9 }, { level: 3 }, { y: 2 }, { riding: true }, { car: true }]) {
    trail.clear()
    trail.record(100, a, false)
    trail.record(120, { ...a, x: 3.2 }, true)
    assert.equal(trail.pose(130, 20).x, 3.1)
    assert.equal(trail.pose(130, 20).guarded, false)
    assert.equal(trail.pose(130, 10).guarded, true)
    trail.record(140, { ...a, ...change }, false)
    assert.equal(trail.pose(145, 25), undefined)
  }
  for (let i = 0; i <= 60; i++) trail.record(1000 + i * 10, { ...a, x: i / 10 }, false)
  assert.equal(trail.pose(1600, 800).x, 2.8)
  assert.equal(trail.pose(1800, 300), undefined)
  trail.record(1800, a, false)
  assert.equal(trail.pose(1800, 250), undefined)
  trail.clear()
  assert.equal(trail.pose(1810, 10), undefined)
})

test('远端预测沿最短角度旋转，逆行、漂移、失联、换乘和大跳变有界', () => {
  const track = motionTrack()
  const step = (now, p) => track.sample(now, 1 / 60, p.x, p.z, p.yaw)
  let p = { x: 0, z: 0, yaw: 3.12 }
  track.push([0, 0, 3.12, 0, 0], 0, 60, 1000, true)
  p = step(0, p)
  track.push([0, 0, -3.12, 0, 0], 50, 60, 1050, true)
  p = step(66, p)
  assert.ok(Math.abs(p.yaw - Math.PI) < 0.03)
  track.push([0, 0, 0, -4, 0], 100, 60, 1100, true)
  p = step(133, p)
  assert.ok(p.z < 0)
  track.push([60, -70, 0, 0, 0], 150, 60, 1150, true)
  p = step(151, p)
  assert.equal(p.x, 60)
  assert.equal(p.z, -70)
  track.push([61, -71, 0, 0, 0, 4], 200, 60, 1200, true)
  p = step(201, p)
  assert.equal(p.x, 61)
  const car = [0, 0, 0, 50, 2, 0, 2, 0.45]
  track.push(car, 240, 70, 1240, true)
  for (let t = 240; t < 2500; t += 16) p = step(t, p)
  assert.ok(p.x < 0 && p.z > 0)
  assert.ok(Math.hypot(p.x, p.z) <= 9.001)
  assert.equal(p.v, 0)
  assert.deepEqual(car, [0, 0, 0, 50, 2, 0, 2, 0.45])
  track.reset()
  track.push([0, 0, 0, 50, 2, 0, 2, 0.45, 1, 0, 0, 5, 10, 1], 3000, 60, 1300, true)
  assert.equal(step(3001, p).x, 0)
})

test('步行空中轨迹保留衣着与当前楼层，速度和高度有界，落地恢复短帧', () => {
  const feet = [-222, 128, 0, 5, 0, 12]
  const drop = [0, -90, 0, 5, 0, 0, 0, 0, 30, -60, 0]
  assert.ok(validPose(drop))
  assert.ok(!canMove({ pose: drop, round: 1 }, drop))
  assert.ok(!validPose([...drop.slice(0, 8), 31, -60, 0]))
  assert.ok(!validPose([...drop.slice(0, 8), 30, 1, 0]))
  const up = [...feet, 0, 0, 13.4, 2.2]
  const fall = [-222, 131, 0, 5, 0, 0, 0, 0, 12.6, -6]
  const ground = [-222, 136, 0, 5, 0]
  assert.ok(
    canMove({ pose: feet }, up) && canMove({ pose: up }, fall) && canMove({ pose: fall }, ground),
  )
  assert.ok(canMove({ pose: ground, round: 1 }, [-222, 136, 0, 0, 0, 0, 0, 0, 0, 7.8]))
  assert.equal(validPose([0, -90, 0, 5, 0, 0, 0, 0, 40, -8]), false)
  assert.equal(validPose([51, 41, 0, 5, 0, 0, 0, 0, 40, -8]), true)
  assert.equal(jumpHeight([0, 0, 0, 5, 2, 0, 0, 0, 3, 0]), undefined)
  assert.ok(!canMove({ pose: feet }, [...feet, 0, 1, 13.4, 2.2]))
  for (const tail of [[12], [11, 0], [13, 9], [12, -52], [44, 0], [12, Infinity], [12, 0, 1]]) {
    assert.equal(validPose([...feet, 0, 0, ...tail]), false)
  }
  const track = motionTrack()
  track.push(up, 100, 20, 0, true)
  track.push(fall, 150, 20, 50, true)
  const p = track.sample(170, 1 / 60, -222, 131, 0)
  assert.ok(p.y > 12 && p.y < 12.6 && p.vy < 0)
  track.push(ground, 200, 20, 100, true)
  assert.equal(track.sample(220, 1 / 60, -222, 135, 0).y, undefined)
  const history = shotHistory()
  const me = { x: 3, z: 1, y: 13, level: 12, riding: false, car: false, jumping: true }
  history.record(100, me, false)
  history.record(150, { ...me, level: 0, y: 12.1 }, false)
  assert.equal(history.pose(165, 40).y, 12.55)
})

test('高延迟下仍给氮气加速的跑车留出帧间位移，不按网络帧率走停', () => {
  const track = motionTrack()
  const speed = 47
  let z = 0
  for (let i = 0; i < 180; i++) {
    const now = (i * 1000) / 60
    if (i % 3 === 0)
      track.push([0, (speed * now) / 1000, 0, speed, 2, 0, 2, 0], now, 180, (i * 50) / 3, true)
    const next = track.sample(now, 1 / 60, 0, z, 0)
    if (i > 60) assert.ok(Math.abs((next.z - z) * 60 - speed) < 0.1)
    z = next.z
  }
})

// 20 Hz motion, a running target and different rendering clocks. A gap in
// the sequence is a loss. Older out-of-order packets are discarded by RTC.
test('20 Hz 移动在 30/60/120 帧回放，抵抗丢包乱序且不因迟到快照回跳', (t) => {
  for (const fps of [30, 60, 120]) {
    for (const lags of [[90], [110, 55, null, 100, 90, 130, 60, 90, 65, null, 95, 80]]) {
      const track = motionTrack()
      const dt = 1 / fps
      const stream = []
      for (let i = 0; i < 180; i++) {
        const lag = lags[i % lags.length]
        if (lag != null) stream.push({ sent: i * 50, at: i * 50 + lag })
      }
      stream.sort((a, b) => a.at - b.at)
      let last = -1,
        z = 0,
        sum = 0,
        n = 0,
        variation = 0
      for (let i = 0; i < fps * 9; i++) {
        const now = (i * 1000) / fps
        while (stream[0]?.at <= now) {
          const { sent, at } = stream.shift()
          if (sent < last) continue
          last = sent
          track.push([0, sent * 0.0085, 0, 8.5, 0], at, 90, 700000 + sent, true)
          track.push([0, sent * 0.0085 - 1, 0, 8.5, 0], at, 180)
        }
        const frame = track.sample(now, dt, 0, z, 0)
        if (now > 1000) {
          assert.ok(frame.z >= z)
          sum += Math.abs(frame.z - now * 0.0085)
          variation += ((frame.z - z) / dt - 8.5) ** 2
          n++
        }
        z = frame.z
      }
      t.diagnostic(
        fps +
          ' fps · ' +
          (lags.length === 1 ? '稳定' : '抖动丢包') +
          ' · 平均误差 ' +
          Math.round((sum / n) * 100) +
          ' cm',
      )
      assert.ok(sum / n < 0.35)
      assert.ok(Math.sqrt(variation / n) < 0.7)
    }
  }
})
