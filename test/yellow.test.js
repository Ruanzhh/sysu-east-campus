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
  passages,
  supplement,
  atEnding,
  typeNames,
  samples,
} from '../src/yellow/rules.js'
import { mark, recollections } from '../src/yellow/inquest.js'
import { notes, sources, tips, questions, claims, rebuttals } from '../src/yellow/text.js'
import { signals } from '../src/yellow/audio.js'
import { objection } from '../src/yellow/fieldwork.js'
import { typeset, incomplete, rejection } from '../src/yellow/press.js'

function example() {
  return {
    ...fresh(),
    started: true,
    station: 'door',
    match: 1,
    seen: 37,
    route: [2, 0, 5, 3],
    marks: 9,
    parcel: 1,
    pairs: [1, 2, 0],
    times: [1, 3],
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
    inspected: 15,
    holes: 10,
    gun: false,
    citation: 1,
    needle: true,
    heard: 7,
    breaks: [1, -1, -1, 3, -1, -1],
    clips: ['trace', 'fall'],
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
    if (!['memo', 'gauge', 'field', 'corrected', 'cylinder'].includes(id))
      assert.match(sources[id][0], /^(I|III|VI|VII|VIII|IX|XI|XXVII)$/)
  }
  assert.equal(Object.keys(sources).length, 30)
  assert.equal(new Set(Object.values(sources).map(([c]) => c)).size, 8)
  assert.deepEqual(
    Object.keys(questions),
    passages.filter((id) => id !== 'survey' && id !== 'copy'),
  )
  for (const id of Object.keys(questions)) assert.equal(questions[id][0], sources[recollections[id]][0])
  for (const [, , id] of rebuttals) assert.ok(sources[id])
  assert.equal(claims.length, rebuttals.length)
  for (const id of stages) assert.equal(tips[id].length, 3)
  assert.equal(Object.keys(names).length, 7)
  const plan = readFileSync(new URL('../src/yellow/plan-1910.jpg', import.meta.url))
  assert.equal(
    createHash('sha256').update(plan).digest('hex'),
    'aad72f8b8a698b6bf741a67aa9ba70d2191e407fba7364bf7bae5991ee6aedc6',
  )
})
test('受闩结构约束的 64 种刻度均可恢复，只有一组能开窗', () => {
  const s = { ...fresh(), match: 1, seen: 37 }
  record(s, 'door')
  record(s, 'lamp')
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
    [
      'door',
      'lamp',
      'shutter',
      'plate',
      'stone',
      'table',
      'survey',
      'copy',
      'sound',
      'proof',
      'bed',
      'dust',
      'trail',
      'watch',
      'press',
      'exit',
    ],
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
    assert.equal(s.done.length, 16)
  }
  const s = { ...example(), done: stages.filter((k) => k !== 'bed') }
  assert.equal(recover(s).key, false)
  assert.equal(recover(s).done.includes('press'), false)
})
test('提示跟随正在调查的实物，损坏存档不能把内部状态作为证据', () => {
  const s = { ...example(), done: ['door', 'lamp'], station: 'shutter' }
  assert.equal(next(s), 'bed')
  assert.equal(hintFor(s), 'shutter')
  for (const broken of [null, [], 0, 'bad', false]) assert.deepEqual(recover(broken), fresh())
  const bad = recover({
    ...example(),
    station: ['door'],
    dial: [2, 2, 2, 2],
    seen: 64,
    match: Infinity,
    marks: 16,
    parcel: 3,
    route: [2, 0, 3, 3],
    pairs: [0, 0, 2],
    times: [1, 6],
    tiles: [0],
    wipe: 999,
    done: stages,
    lines: ['hidden', 'hidden'],
    hint: { press: -1 },
    sounds: [4, 1],
  })
  assert.deepEqual(bad.done, ['door', 'bed'])
  for (const k of ['seen', 'match', 'marks', 'parcel', 'route', 'pairs', 'times'])
    assert.deepEqual(bad[k], fresh()[k])
  assert.deepEqual(bad.dial, fresh().dial)
  assert.equal(bad.mapped, false)
  assert.equal(bad.station, 'home')
  assert.equal(bad.key, false)
  assert.deepEqual([bad.sounds, bad.lines, bad.wipe, bad.hint], [[], [], 0, {}])
})

test('五份新调查分别只有一种能收进手记的组合', () => {
  const s = { ...example(), done: stages }
  const count = { lamp: 0, trail: 0, dust: 0, proof: 0, watch: 0 }
  for (let match = 0; match < 3; match++)
    for (let seen = 0; seen < 64; seen++) {
      count.lamp += +fits({ ...s, match, seen }, 'lamp')
    }
  for (let marks = 0; marks < 16; marks++)
    for (let parcel = 0; parcel < 3; parcel++) {
      count.dust += +fits({ ...s, marks, parcel }, 'dust')
    }
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 6; j++) {
      count.watch += +fits({ ...s, times: [i, j] }, 'watch')
      for (let k = 0; k < 6; k++) {
        if (Math.max(i, j, k) < 3) count.proof += +fits({ ...s, pairs: [i, j, k] }, 'proof')
        for (let l = 0; l < 6; l++) count.trail += +fits({ ...s, route: [i, j, k, l] }, 'trail')
      }
    }
  assert.deepEqual(count, { lamp: 1, trail: 1, dust: 1, proof: 1, watch: 1 })
  for (const part of passages) {
    const missing = recover({ ...s, done: stages.filter((k) => k !== part) })
    assert.ok(!missing.done.includes('press') && !missing.done.includes('exit') && !missing.key)
    assert.ok(allowed(missing, part), part)
    assert.equal(hintFor({ ...missing, station: part }), part)
  }
})
test('园径重画、换旁证和换书签可逆，半途重载不会补全未解的题', () => {
  const s = { ...example(), done: stages.slice(0, 5), station: 'trail', route: [] }
  const tap = (cmd, i) => assert.ok(mark(s, cmd, i))
  for (const point of [2, 0, 4, 3, 4]) tap('path', point)
  assert.deepEqual(s.route, [2, 0])
  tap('path', 5)
  tap('undo')
  assert.deepEqual(recover(s).route, [2, 0])
  assert.equal(mark(s, 'reply', 1), false)
  s.station = 'proof'
  s.done.push('stone', 'table')
  s.pairs = [-1, -1, -1]
  for (const i of [1, 0, 2]) tap('reply', i)
  assert.deepEqual(s.pairs, [1, 0, 2])
  tap('reply', 0)
  assert.deepEqual(s.pairs, example().pairs)
  tap('reply', 0)
  assert.deepEqual(recover(s).pairs, [1, 2, -1])
  s.station = 'watch'
  s.done = stages.slice(0, stages.indexOf('watch'))
  s.times = [3, 1]
  tap('time', 1)
  assert.deepEqual(recover(s).times, example().times)
  tap('time', 1)
  assert.deepEqual(recover(s).times, [-1, 3])
})
test('初版存档保留已开的窗和已印的清样，未付印者须自己调查新增内容', () => {
  const legacy = { ...example(), done: stages.filter((k) => !passages.includes(k)) }
  for (const k of [
    'edition',
    'oldPrint',
    'oldLatch',
    'seen',
    'match',
    'route',
    'marks',
    'parcel',
    'pairs',
    'times',
  ])
    delete legacy[k]
  const ending = recover(legacy)
  assert.ok(ending.oldPrint && ending.oldLatch)
  assert.deepEqual(recover(ending).done, legacy.done)
  assert.equal(next(ending), 'clear')
  assert.ok(atEnding(ending))
  assert.equal(supplement(ending), 'lamp')
  let replay = {
    ...example(),
    done: ending.done.slice(),
    oldPrint: true,
    oldLatch: true,
    oldSound: ending.oldSound,
  }
  for (const part of passages) {
    assert.equal(supplement(replay), part)
    assert.equal(record(replay, part), true)
    replay = recover(replay)
    assert.ok(replay.key && replay.unlocked && replay.done.includes('exit'))
  }
  assert.equal(replay.done.length, 16)
  assert.equal(supplement(replay), undefined)
  assert.ok(!replay.oldLatch && !replay.oldPrint)
  const midway = recover({ ...legacy, done: legacy.done.slice(0, -2) })
  assert.ok(midway.oldLatch && !midway.oldPrint)
  assert.equal(next(midway), 'lamp')
  assert.deepEqual(recover(midway).done, midway.done)
  assert.ok(!record(midway, 'press'))
  const wrong = recover({ ...legacy, dial: [0, 1, 0, 1] })
  assert.deepEqual(wrong.done, ['door', 'bed'])
  assert.ok(!wrong.oldPrint && !wrong.oldLatch)
  const tampered = recover({ ...legacy, edition: 2 })
  assert.deepEqual(tampered.done, ['door', 'bed'])
  const partial = recover({ ...legacy, done: ['door'], station: 'shutter' })
  assert.equal(partial.station, 'lamp')
})

test('镜面勘验、稿件和引证、三处听音都不能跳过', () => {
  const s = { ...example(), done: stages }
  for (let mask = 0; mask < 16; mask++) {
    for (let holes = 0; holes < 16; holes++)
      assert.equal(fits({ ...s, inspected: mask, holes }, 'survey'), mask === 15 && holes === 10)
  }
  let printed = 0
  const errors = new Set()
  for (const reports of [1, 2])
    for (const gun of [true, false])
      for (let citation = -1; citation < 6; citation++) {
        const copy = { ...s, reports, gun, citation }
        const ok = fits(copy, 'copy')
        if (ok) printed++
        else errors.add(objection(copy))
        assert.equal(ok, reports === 2 && !gun && citation === 1)
        assert.equal(recover(copy).done.includes('exit'), ok)
      }
  assert.equal(printed, 1)
  assert.ok(errors.size >= 12)
  for (let heard = 0; heard < 8; heard++)
    assert.equal(recover({ ...s, heard }).done.includes('sound'), heard === 7)
  assert.ok(!recover({ ...s, needle: false }).done.includes('press'))
  const bad = recover({
    ...s,
    lines: s.lines.slice(1),
    breaks: [-4, 4, null, 2.6, '2'],
    clips: ['__proto__', []],
  })
  assert.deepEqual(bad.clips, [null, null])
  assert.deepEqual(bad.breaks, [-1, -1, -1, -1, -1])
})
test('没有预先分幕，时辰和旁证须独立成立，调换铅字不挪旁证', () => {
  const s = { ...example(), done: stages.slice(0, -2) }
  let wins = 0
  for (let i = 0; i < 15625; i++) {
    const breaks = Array.from({ length: 6 }, (_, n) => (Math.floor(i / 5 ** n) % 5) - 1)
    if (fits({ ...s, breaks }, 'press')) wins++
  }
  assert.equal(wins, 1)
  for (const a of s.lines)
    for (const b of s.lines) {
      const draft = { ...s, clips: [a, b] }
      assert.equal(fits(draft, 'press'), a === 'trace' && b === 'fall')
      if (!fits(draft, 'press')) assert.ok(rejection(draft))
    }
  typeset(s, 'date-1-2')
  typeset(s, 'date-5-4')
  assert.deepEqual(s.breaks, [1, -1, -1, 3, -1, -1])
  typeset(s, 'move-1')
  assert.equal(s.lines[0], s.clips[0])
  typeset(s, 'pull-0')
  assert.equal(s.clips[0], null)
  assert.equal(s.breaks[0], 1)
  assert.ok(incomplete(s))
  typeset(s, 'clear')
  assert.deepEqual(s.breaks, [])
  assert.deepEqual(s.clips, [null, null])
  assert.doesNotMatch(JSON.stringify(questions), /头一幕/)
})

test('二版只保留确实解过的印台，旧结局可补查，新存档不能利用旧版判定', () => {
  const old = { ...example(), edition: 2, done: stages.filter((id) => id !== 'survey' && id !== 'copy') }
  for (const field of ['inspected', 'holes', 'gun', 'citation', 'needle', 'heard', 'breaks', 'clips'])
    delete old[field]
  const loaded = recover(old)
  assert.ok(atEnding(loaded))
  assert.deepEqual(recover(loaded).done, old.done)
  assert.equal(supplement(loaded), 'survey')
  const unfinished = recover({ ...old, done: old.done.slice(0, -2) })
  assert.ok(unfinished.done.includes('watch'))
  assert.equal(next(unfinished), 'survey')
  assert.ok(!allowed(unfinished, 'press'))
  assert.ok(!recover({ ...old, edition: 3 }).done.includes('press'))
})
