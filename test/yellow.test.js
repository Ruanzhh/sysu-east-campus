import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import {
  fresh,
  rotate,
  next,
  allowed,
  fits,
  recover,
  hintFor,
  record,
  names,
  arrange,
  typeNames,
  samples,
} from '../src/yellow/rules.js'
import { notes, sources, tips } from '../src/yellow/text.js'
import { signals } from '../src/yellow/audio.js'

function example() {
  return {
    ...fresh(),
    started: true,
    station: 'door',
    flipped: true,
    dial: [2, 0, 3, 1],
    mapped: true,
    tiles: [0, 0, 0, 0],
    casement: 3,
    board: true,
    wipe: 255,
    x: 0,
    y: 1,
    r: 0,
    sounds: [1, 2],
    lines: ['palm', 'trace', 'left', 'bolt', 'fall', 'ceiling'],
    key: true,
    unlocked: true,
  }
}
const stages = arrange.map(([id]) => id)
test('每个线索能回读，章节、原书图和各级提示有来源', () => {
  const ids = ['memo', 'intro', ...arrange.flatMap(([, ...leaves]) => leaves)]
  assert.equal(new Set(ids).size, ids.length)
  assert.deepEqual(ids.sort(), Object.keys(notes).sort())
  for (const id of ids) {
    assert.ok(notes[id].length >= 2)
    if (!['memo', 'gauge'].includes(id)) assert.match(sources[id][0], /^(I|III|VI|VII|XI|XXVII)$/)
  }
  for (const id of stages) assert.equal(tips[id].length, 3)
  assert.equal(Object.keys(names).length, 7)
  const plan = readFileSync(new URL('../src/yellow/plan-1910.jpg', import.meta.url))
  assert.equal(
    createHash('sha256').update(plan).digest('hex'),
    'aad72f8b8a698b6bf741a67aa9ba70d2191e407fba7364bf7bae5991ee6aedc6',
  )
})
test('受闩结构约束的 64 种刻度均可恢复，只有一组能开窗', () => {
  const s = fresh()
  record(s, 'door')
  const queue = [s.dial],
    seen = new Set()
  let count = 0
  for (const dial of queue) {
    if (seen.has(dial.join())) continue
    seen.add(dial.join())
    for (const state of [false, true]) count += +fits({ ...s, dial, flipped: state }, 'shutter')
    for (let i = 0; i < 3; i++) {
      const moved = rotate(dial, i, 1)
      assert.deepEqual(rotate(moved, i, -1), dial)
      queue.push(moved)
    }
    assert.deepEqual(recover({ started: true, dial }).dial, dial)
  }
  assert.equal(seen.size, 64)
  assert.equal(count, 1)
  let d = s.dial
  for (const i of [0, 0, 1]) d = rotate(d, i, 1)
  assert.deepEqual(d, example().dial)
})
test('锁图、复原板、双声与八选六排字均有唯一可过配置', () => {
  const s = { ...example(), done: stages }
  let maps = 0,
    tables = 0,
    pairs = 0,
    proofs = 0,
    total = 0
  for (let a = 0; a < 256; a++)
    for (let casement = 1; casement <= 3; casement++) {
      const tiles = [0, 2, 4, 6].map((bit) => (a >> bit) & 3)
      maps += +fits({ ...s, tiles, casement }, 'plate')
    }
  assert.equal(fits({ ...s, mapped: false }, 'plate'), false)
  for (let x = 0; x < 3; x++)
    for (let y = 0; y < 3; y++) for (let r = 0; r < 4; r++) tables += +fits({ ...s, x, y, r }, 'table')
  assert.equal(samples.length, signals.length)
  for (let i = 0; i < samples.length; i++)
    for (let j = 0; j < samples.length; j++) pairs += +fits({ ...s, sounds: [i, j] }, 'sound')
  function tryLine(lines) {
    if (lines.length === 6) {
      proofs += +fits({ ...s, lines }, 'press')
      total++
      return
    }
    for (const letter of Object.keys(typeNames)) if (!lines.includes(letter)) tryLine([...lines, letter])
  }
  tryLine([])
  assert.deepEqual(
    { maps, tables, pairs, proofs, total },
    { maps: 1, tables: 1, pairs: 1, proofs: 1, total: 20160 },
  )
})
test('允许先查床底和后查床底。重载后不能越过物证、钥匙和门闩', () => {
  for (const order of [
    stages,
    ['bed', 'door', ...stages.slice(2)],
    ['door', 'shutter', 'plate', 'stone', 'table', 'sound', 'bed', 'press', 'exit'],
  ]) {
    const s = example()
    for (const part of order) {
      if (part === 'bed' && s.done.includes('sound')) assert.equal(allowed(s, 'press'), false)
      if (part === 'exit') {
        for (const [key, unlocked] of [
          [false, false],
          [false, true],
          [true, false],
        ])
          assert.equal(record({ ...s, key, unlocked }, 'exit'), false)
      }
      assert.equal(record(s, part), true)
      assert.equal(record(s, part), true)
      const copy = recover(JSON.parse(JSON.stringify(s)))
      assert.deepEqual(copy.done, s.done)
      assert.equal(copy.key, s.done.includes('press'))
      assert.equal(copy.unlocked, copy.key)
    }
    assert.equal(next(s), 'clear')
    assert.equal(s.done.length, 9)
  }
  const s = { ...example(), done: stages.filter((k) => k !== 'bed') }
  assert.equal(recover(s).key, false)
  assert.equal(recover(s).done.includes('press'), false)
})
test('提示跟随正在调查的实物，损坏存档不能把内部状态作为证据', () => {
  const s = { ...example(), done: ['door'], station: 'shutter' }
  assert.equal(next(s), 'bed')
  assert.equal(hintFor(s), 'shutter')
  for (const broken of [null, [], 0, 'bad', false]) assert.deepEqual(recover(broken), fresh())
  const bad = recover({
    ...example(),
    station: ['door'],
    dial: [2, 2, 2, 2],
    tiles: [0],
    wipe: 999,
    done: stages,
    lines: ['hidden', 'hidden'],
    hint: { press: -1 },
    sounds: [4, 1],
  })
  assert.deepEqual(bad.done, ['door', 'bed'])
  assert.deepEqual(bad.dial, fresh().dial)
  assert.equal(bad.mapped, false)
  assert.equal(bad.station, 'home')
  assert.equal(bad.key, false)
  assert.deepEqual([bad.sounds, bad.lines, bad.wipe, bad.hint], [[], [], 0, {}])
})
