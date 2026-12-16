import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  inspectStub,
  inspectCuts,
  traceLight,
  placeTag,
  correctRow,
  symbols,
  scope,
  restore,
  GATE,
  CALL,
  LIGHT,
  SOUND,
  FOLD,
  PLAY,
  ROW,
  BOX,
  SYNC,
  END,
  full,
  playShadows,
  mixAligned,
} from '../src/seventhRules.js'

function sequences(alphabet, n, repeat = false) {
  if (!n) return [[]]
  return alphabet.flatMap((symbol, index) =>
    sequences(repeat ? alphabet : alphabet.filter((_, i) => i !== index), n - 1, repeat).map((tail) => [
      symbol,
      ...tail,
    ]),
  )
}
test('验票切角、实际排数和孔版必须同时成立', () => {
  const candidates = []
  for (let rows = 1; rows <= 8; rows++)
    for (let angle = 0; angle < 4; angle++)
      for (const seal of sequences([...symbols], 3, true)) {
        if (!inspectStub(rows, angle, seal.join(''))) candidates.push([rows, angle, seal.join('')])
      }
  assert.deepEqual(candidates, [[6, 0, '月伞铃']])
})
test('过三铜环的八镜光路、四段公演和五张名牌各有唯一解', () => {
  const solutions = Array.from({ length: 256 }, (_, i) => i).filter((mask) => traceLight(mask).ok)
  assert.deepEqual(solutions, [20])
  assert.ok(!traceLight(restore(null).mask).ok)
  assert.deepEqual(
    sequences([0, 1, 2, 3, 4], 4).filter((seq) => !inspectCuts(seq)),
    [[2, 4, 0, 3]],
  )
  assert.deepEqual(
    sequences([...symbols], 5)
      .map((seq) => seq.join(''))
      .filter(correctRow),
    ['舟铃月鸟伞'],
  )
})
test('名牌可从任意座位开始，隔位存档、交换和取下后都可完成', () => {
  let line = placeTag('', '鸟', 3)
  assert.equal(line, '___鸟')
  line = placeTag(line, '舟')
  assert.equal(restore({ seats: line }).seats, '舟__鸟')
  line = placeTag(placeTag(placeTag(line, '月'), '铃'), '伞')
  assert.equal(line, '舟月铃鸟伞')
  line = placeTag(line, '铃', 1)
  assert.ok(correctRow(line))
  assert.equal(placeTag(line, '_', 3), '舟铃月_伞')
  assert.equal(placeTag(line, '_', 4), '舟铃月鸟')
  assert.equal(restore({ seats: '鸟__鸟' }).seats, '')
})
test('走台记录与幕后左右相反，纸影五景和声轨对位各只有一种解释', () => {
  assert.deepEqual(sequences([0, 1, 2, 3, 4], 3, true).filter(playShadows), [[1, 2, 4]])
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].filter(mixAligned), [3])
})
test('存档和共享里程碑不接受跳关、重复碎片或任意网页文字', () => {
  assert.equal(scope(END), 0)
  assert.equal(scope(GATE | END | CALL | LIGHT), GATE | CALL | LIGHT)
  assert.equal(scope(GATE | CALL | SOUND | LIGHT | FOLD | PLAY | ROW | BOX | END), 255)
  assert.equal(scope(full), full)
  for (let i = 0; i <= full; i++) assert.equal(scope(scope(i)), scope(i))
  const s = restore({
    done: SYNC,
    rows: -1,
    order: '<i>',
    seats: '鸟鸟',
    strip: [4, 4],
    hints: { mix: 55 },
  })
  assert.deepEqual(s, restore(null))
})
