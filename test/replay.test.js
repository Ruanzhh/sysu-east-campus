import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  atTime,
  clip,
  contextOf,
  decodeTape,
  encodeTape,
  newTape,
  person,
} from '../src/replay/archive.js'
import { attenuation, encodeVoice, voiceBuffer } from '../src/replay/speech.js'

const player = person({
  id: 'a',
  seat: 0,
  name: '阿榕',
  pose: [10, 20, 0, 5, 0],
  session: 'private',
  hand: [1, 2],
})
test('回放只导出公开角色和所需状态，跨批次压缩后能按局跳转', async () => {
  const tape = newTape(0)
  tape.frames = Array.from({ length: 520 }, (_, i) => [i * 100, [player], {}])
  tape.states = [
    [0, contextOf({ round: 5, channel: 'secret' })],
    [30100, { round: 6 }],
  ]
  tape.events = [
    [100, '准备'],
    [30050, '第二局'],
    [48000, '第三局'],
  ]
  tape.voice = [[30100, 0, encodeVoice(new Int16Array(1280))]]
  const restored = await decodeTape(await encodeTape(tape))
  assert.deepEqual(restored, tape)
  assert.doesNotMatch(JSON.stringify(tape), /private|secret|hand/)
  const selection = clip(restored, 30050, 48000)
  assert.deepEqual(selection.events, [[0, '第二局']])
  assert.equal(selection.voice[0][0], 50)
  assert.equal(selection.frames[0][0], 0)
  assert.equal(selection.frames.at(-1)[0], 17850)
  assert.equal(atTime(selection.states, 49), 0)
  assert.equal(atTime(selection.states, 50), 1)
  assert.equal(atTime(selection.states, -1), -1)
})
test('异常文件、逆序、损坏的语音包拒绝读取', async () => {
  const tape = newTape(0)
  tape.frames = [[10, [player], {}]]
  for (const o of [
    { format: 'other' },
    { frames: [] },
    {
      events: [
        [2, 'a'],
        [1, 'b'],
      ],
    },
    { voice: [[0, 1, 'a']] },
  ]) {
    await assert.rejects(decodeTape(await encodeTape({ ...tape, ...o })))
  }
})
test('80 毫秒语音独立解码，附近语音随距离衰减', () => {
  const data = encodeVoice(new Int16Array(1280).fill(16384))
  assert.equal(data.length, 1708)
  const ctx = {
    createBuffer(channels, count, rate) {
      const values = new Float32Array(count)
      return { sampleRate: rate, duration: count / rate, getChannelData: () => values }
    },
  }
  for (const [packet, rate] of [
    [data, 16000],
    [Buffer.alloc(640, 239).toString('base64'), 8000],
  ]) {
    const buffer = voiceBuffer(ctx, packet)
    assert.equal(buffer.sampleRate, rate)
    assert.equal(buffer.duration, 0.08)
    assert.ok(Math.abs(buffer.getChannelData(0)[100] - 0.5) < 0.02)
  }
  const alternating = Int16Array.from({ length: 1280 }, (_, i) => (i % 2 ? -16384 : 16384))
  const samples = voiceBuffer(ctx, encodeVoice(alternating)).getChannelData(0)
  assert.ok(samples[0] > 0.48 && samples[1] < -0.48)
  assert.equal(attenuation([0, 0], [3, 4]), 1)
  assert.equal(attenuation([0, 0], [0, 30]), 0)
})

test('按席位裁剪数字事件，兼容旧文件并拒绝未知音效与越界座位', async () => {
  const tape = newTape(0)
  tape.frames = [[0, [player], {}]]
  tape.cues = [
    [1, 0, 5, 3],
    [22, 1, 6, 3, 0, 1],
    [60, 0, 4, 2],
  ]
  assert.deepEqual(clip(await decodeTape(await encodeTape(tape)), 20, 60).cues, [[2, 1, 6, 3, 0, 1]])
  for (const invalid of [
    [1, 6, 4, 1],
    [1, 0, 2, 99, 0, 1],
    [1, 0, 5, 'text'],
  ]) {
    tape.cues = [invalid]
    await assert.rejects(decodeTape(await encodeTape(tape)))
  }
  delete tape.cues
  assert.deepEqual((await decodeTape(new Blob([JSON.stringify(tape)]))).cues, [])
})

test('两小时分段时间轴支持前后跨段跳转和截取单局', async () => {
  const { packageReplay, openTimeline } = await import('../src/replay/segments.js')
  const parts = []
  for (let i = 0; i <= 360; i++) {
    const t = i * 20000,
      part = newTape(0)
    part.frames = [[t, [player], {}]]
    part.states = [[t, { round: i }, 0]]
    part.events = [[t, 'checkpoint']]
    parts.push(await encodeTape(part))
  }
  const track = await openTimeline(await packageReplay(parts))
  assert.equal(track.end, 7200000)
  for (const ms of [0, 7200000, 3600000, 0]) {
    let page
    for (let i = 0; i < 200 && !page; i++) {
      page = track.page(ms)
      if (!page) await new Promise((r) => setTimeout(r, 5))
    }
    assert.equal(page.frames[0][0], ms)
  }
  const section = await openTimeline(await packageReplay(parts, 3600000, 3700000))
  assert.equal(section.events.length, 5)
  assert.equal(section.events[0][0], 0)
})

test('回放限额、重试、过期与清理失败保护', async (t) => {
  const { memoryDB } = await import('../online/preview.js')
  const { replayRequest, cleanReplays } = await import('../online/replay.js')
  const { identify } = await import('../online/room.js')
  const { freshToken } = await import('../src/room-protocol.js')
  const DB = await memoryDB()
  t.after(() => DB.close())
  const room = freshToken(),
    session = freshToken(),
    key = freshToken()
  const { id, member } = await identify(room, session)
  const now = Date.now(),
    day = 86400000
  const run = (sql, ...args) =>
    DB.prepare(sql)
      .bind(...args)
      .run()
  run('INSERT INTO rooms(id,owner,expires) VALUES(?,?,?)', id, member, now + day)
  run('INSERT INTO replay_access VALUES(?,?,?)', id, member, now + day)
  let puts = 0
  const env = {
    DB,
    REPLAY_ACCESS_CODE: freshToken(),
    REPLAYS: {
      put() {
        puts++
      },
      delete() {
        throw Error('busy')
      },
    },
  }
  const post = (part, time = now) =>
    replayRequest(
      new Request('https://example.org/api/replays', {
        method: 'POST',
        headers: {
          'X-Room': room,
          'X-Session': session,
          'X-Replay-Key': key,
          'X-Replay-Part': String(part),
          'Content-Length': '3',
        },
        body: 'abc',
      }),
      env,
      time,
    )
  const bytes = () => DB.prepare('SELECT bytes FROM replay_storage').bind().all().results[0].bytes
  assert.equal((await post(0)).status, 204)
  assert.equal((await post(0)).status, 204)
  assert.equal(bytes(), 3)
  assert.equal((await post(1, now + 9000000)).status, 410)
  run('UPDATE replay_files SET bytes=999999999')
  assert.equal((await post(1)).status, 413)
  run('UPDATE replay_files SET bytes=3')
  run('UPDATE replay_storage SET bytes=6999999999')
  assert.equal((await post(1)).status, 413)
  assert.equal(puts, 1)
  run('UPDATE replay_storage SET bytes=3')
  assert.equal((await post(1)).status, 204)
  await assert.rejects(cleanReplays(env, now + day), /busy/)
  assert.equal(bytes(), 6)
  env.REPLAYS.delete = (keys) => assert.equal(keys.length, 2)
  await cleanReplays(env, now + day)
  assert.equal(bytes(), 0)
})

test('旧回放跨分段补齐追兵移动，保留停步、换位和实录坐标', async () => {
  const { monsterMotion } = await import('../src/replay/monsterMotion.js')
  const frame = (ms, x, gait = 2, slot = 0) => [
    ms,
    [{ seat: 0, entities: [[1, x, 0, 0, 0, -1, gait, 0, 100, 0, 0, slot]] }],
  ]
  const a = { frames: [frame(0, 0), frame(400, 0)] }
  const b = {
    frames: [
      frame(800, 0),
      frame(1200, 750),
      frame(1400, 750),
      frame(1600, 5000),
      frame(1700, 5000),
      frame(1800, 5150, 2, 1),
      frame(2000, 5150, 0, 1),
      frame(2300, 5150, 0, 1),
      frame(2500, 5350, 2, 1),
    ],
  }
  const motion = monsterMotion()
  motion.scan(a)
  motion.scan(b)
  const x = (f) => f[1][0].entities[0][1]
  assert.deepEqual(motion.apply(a).frames.map(x), [0, 250])
  assert.deepEqual(motion.apply(b).frames.map(x), [500, 750, 750, 5000, 5000, 5150, 5150, 5150, 5350])
  const live = { liveMonsters: true, frames: [frame(0, 0), frame(400, 0), frame(800, 500)] }
  assert.equal(x(motion.apply(live).frames[1]), 0)
})

import { recordLighting, replayLighting } from '../src/replay/lighting.js'

test('夜间回放按席位恢复灯光，兼容无个人采样和带鬼影的旧镜头', () => {
  const env = [0, 0.026, 0, 0.09, 0.29]
  const read = (view, next, seat = 1) =>
    replayLighting(view, next, 0.5, { seat, nightGear: [0, 0, 102] }, 0, { done: 3 }, env)
  const a = Array(9).fill(0)
  const b = Array(14).fill(0)
  assert.deepEqual(read(a, b), [0.058, 0.009, 0.032, 92])
  assert.deepEqual(read(b, a, 0), [0.026, 0.09, 0.29, 50])
  recordLighting(a, 0.034, 0.009, 0.045, 70)
  recordLighting(b, 0.024, 0.09, 0.36, 90)
  assert.equal(a.length, 13)
  assert.equal(b.length, 18)
  assert.equal(read(a, b)[3], 80)
  assert.equal(read(b, undefined)[0], 0.024)
})

import { activeFilm, alignOpening, openingWindows } from '../src/replay/filmTiming.js'

test('客机晚报开场、跳过和片尾时遵守房间时钟，保留独立结局', () => {
  const windows = openingWindows([
    [0, { round: 1, night: { mode: 'intro' } }, 0],
    [20482, { round: 1, night: { mode: 'task' } }, 20482],
  ])
  const rows = [
    [18344, null, 1, { film: 0, cue: { offset: 18.287 } }],
    [250503, null, 1, { film: null }],
    [262271, null, 1, { film: 1 }],
  ]
  alignOpening(rows, windows)
  const at = (ms) => activeFilm(rows, ms, (t) => t)?.[3].film
  assert.equal(at(500), 0)
  assert.equal(at(20481), 0)
  for (const t of [20482, 75000, 210000]) assert.equal(at(t), undefined)
  assert.equal(at(262272), 1)
  assert.equal(at(283271), undefined)
  assert.ok(activeFilm(rows, 284000, (t) => Math.min(t, 270000)))
})
