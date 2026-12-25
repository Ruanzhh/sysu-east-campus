import test from 'node:test'
import assert from 'node:assert/strict'
import { PointLight } from 'three'
import { roomUniforms, lightSource, lightFloor, illuminate } from '../src/roomLight.js'

const { uFloor, uRoomMap, uSunPatch } = roomUniforms
const field = uRoomMap.value
const shafts = uSunPatch.value
const center = uFloor.value

// Read at the centre of a texel in world coordinates, including after the
// floating origin moves. Tests use different levels to avoid shared fixtures.
function at(texture, x, z) {
  const { width, height, data } = texture.image
  const channels = data.length / width / height
  const col = Math.floor(((x - center.x) / 64 + 0.5) * width)
  const row = Math.floor(((z - center.z) / 64 + 0.5) * height)
  const start = (row * width + col) * channels
  return Array.from(data.subarray(start, start + channels))
}

test('走过光照贴图边界时灯具、窗格和桌面投影保持在原处', () => {
  const level = 4
  lightSource(4, 7.2, 0, 2.7, 0.04, 0.62, Math.PI / 2, level, true, 'lamp')
  lightSource(2, 5.7, -1, 5.7, 2.4, 0.03, 0, level, true, 'glass')
  lightSource(4, 4.79, 0, 1.65, 0.067, 0.86, 0.39, level, true, null)
  const capture = () => [
    at(field, 4, 0),
    at(field, 4, 1),
    at(field, 5, 0),
    at(shafts, 3.53, -0.225),
    at(shafts, 4.81, 0.42),
  ]
  lightFloor(3.8, level, 0, 3.84)
  const first = capture(),
    uploaded = field.version
  const [[contact, lamp, window], along, across, [sun], [, shadow]] = first
  assert.ok(contact > 0 && lamp > 0 && window > 0)
  assert.ok(along[3] > across[3], '旋转后的灯具沿 Z 轴延伸')
  assert.ok(sun > 0 && shadow > 0)
  lightFloor(3.9, level, 0.5, 3.84)
  assert.equal(field.version, uploaded)
  lightFloor(4.2, level, 0, 3.84)
  assert.ok(field.version > uploaded)
  assert.deepEqual(capture(), first)
})

test('重复楼层共享灯具，不影响相邻楼层', () => {
  lightSource(-3, 13, 6, 1.8, 0.034, 0.33, -0.48, 10, [10, 18], 'lamp')
  lightFloor(-4, 10, 5, 3.94)
  const first = at(field, -3, 6)
  assert.ok(first[1] > 0)
  lightFloor(-4, 14, 5, 3.94)
  assert.deepEqual(at(field, -3, 6), [0, 0, 0, 0])
  lightFloor(-4, 18, 5, 3.94)
  assert.deepEqual(at(field, -3, 6), first)
})

test('报告厅台阶不切换照明层，进入挑高区域、户外和夜局时更新正确', () => {
  const lamp = new PointLight()
  const hall = { y: 2.6, height: 7.68 }
  illuminate(lamp, { y: 2.6, height: 3.84 }, 0, 2.6, 0, false)
  assert.equal(center.w, 3.84)
  illuminate(lamp, hall, 0, 2.6, 0, false)
  assert.equal(center.w, hall.height)
  assert.ok(lamp.intensity > 0)
  const before = field.version
  illuminate(lamp, hall, 2, 4.36, 0, false)
  assert.equal(center.y, hall.y)
  assert.equal(field.version, before)
  illuminate(lamp, hall, 2, 4.36, 0, true)
  assert.equal(center.w, 0)
  assert.equal(lamp.intensity, 0)
  illuminate(lamp, hall, 2, 2.6, 0, false)
  assert.equal(center.w, hall.height)
  illuminate(lamp, null, 2, 1, 0, false)
  assert.equal(lamp.intensity, 0)
  assert.equal(center.w, 0)
})
