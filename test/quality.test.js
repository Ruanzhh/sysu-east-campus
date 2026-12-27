import { test } from 'node:test'
import assert from 'node:assert/strict'
import { profiles, pixelRatio, adaptiveQuality } from '../src/quality.js'

test('画质仅按本机的持续帧率变化，短暂停顿不触发降档', () => {
  const a = [],
    b = []
  const first = adaptiveQuality((profile) => a.push(profile))
  const second = adaptiveQuality((profile) => b.push(profile))
  first.select('auto')
  second.select('auto')
  function run(start, step, frames) {
    for (let i = 0; i <= frames; i++) first.frame(start + i * step)
  }
  run(0, 50, 40)
  run(8000, 50, 40)
  assert.deepEqual(a, [profiles.medium])
  run(10050, 50, 39)
  assert.equal(a.at(-1), profiles.low)
  run(12100, 16, 625)
  assert.equal(a.at(-1), profiles.medium)
  run(22116, 16, 625)
  assert.equal(a.at(-1), profiles.high)
  assert.deepEqual(b, [profiles.medium])
})
test('画质分档在高清屏和普通屏上均生效，高清保留原有像素限制', () => {
  for (const [w, h, dpr] of [
    [1280, 720, 1],
    [1920, 1080, 2],
    [390, 800, 3],
  ]) {
    const [low, mid, high] = Object.values(profiles).map((p) => pixelRatio(p, w, h, dpr))
    assert.ok(low < mid && mid < high)
    assert.equal(high, Math.min(dpr, 1.65, Math.sqrt(3000000 / (w * h))))
  }
})
