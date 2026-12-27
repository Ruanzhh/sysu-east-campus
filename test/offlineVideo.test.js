import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openTimeline } from '../src/replay/segments.js'
import { decodeVoice } from '../src/replay/speech.js'
import { settings, seatSettings } from '../scripts/offline-video.mjs'

test('按半开区间确定帧数，避免浮点误差多一帧', () => {
  const config = { fps: 60, quality: 18, size: '2160p' }
  const output = settings(config, 0.1, 0.4)
  assert.deepEqual([output.width, output.height, output.frames], [3840, 2160, 18])
  assert.equal(settings(config, 0.1, 0.401).frames, 19)
  for (const bad of [{ fps: 0 }, { fps: 29.5 }, { fps: 121 }, { quality: 52 }, { size: 'constructor' }])
    assert.throws(() => settings({ ...config, ...bad }, 0, 1))
})

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'sysu-video-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = join(dir, 'input.sysureplay')
  execFileSync(process.execPath, ['test/videoFixture.mjs', file, '--story'])
  return { dir, file }
}

test('离线跳转等待当前段与相邻段，语音按采样点裁切', async (t) => {
  const { file } = await fixture(t)
  const timeline = await openTimeline(new Blob([await readFile(file)]))
  for (const ms of [5950, 1950, 3950, 7950]) {
    const tape = await timeline.pageAsync(ms)
    assert.equal(tape.frames.at(-1)[0], ms - 50)
    assert.equal(tape.nextFrame[0], ms + 50)
  }
  const packets = []
  for await (const [time, , data] of timeline.voiceBetween(540, 2550)) {
    const start = (time - 540) * 16
    const packet = decodeVoice(data)
    packets.push([
      time,
      packet.slice(Math.max(0, -start), Math.min(packet.length, 32160 - start)).length,
    ])
  }
  assert.deepEqual(packets, [
    [500, 640],
    [2500, 800],
  ])
  for await (const _ of timeline.voiceBetween(580, 2500)) assert.fail('返回了区间外的音频')
})

test('按视频帧时长分配码率，预留 AAC 和容器开销', () => {
  const config = { fps: 30, quality: 18, size: '1080p', 'target-mb': 135 }
  const { bitrate, frames } = settings(config, 0, 403.765)
  assert.equal(frames, 12113)
  const perSeat = seatSettings({ ...config, 'target-mb': '135,65' }, 0, 403.765, 2)
  assert.equal(perSeat[0].bitrate, bitrate)
  assert.ok(perSeat[1].bitrate < bitrate / 2)
  assert.throws(() => seatSettings({ ...config, 'target-mb': '135,65' }, 0, 403.765, 3))
  assert.deepEqual(
    seatSettings(config, 0, 403.765, 2).map((c) => c.bitrate),
    [bitrate, bitrate],
  )
  assert.ok(bitrate > 2466000 && bitrate < 2467000)
  for (const bad of ['0', -1, NaN, '2mb', Infinity, 1])
    assert.throws(() => settings({ ...config, 'target-mb': bad }, 0, 403.765))
})

test('实际导出跨段 MP4 并校验帧数和 AAC 时长', { skip: !process.env.FFPROBE }, async (t) => {
  const { dir, file } = await fixture(t)
  const output = join(dir, 'movie.mp4')
  execFileSync(
    process.execPath,
    [
      'scripts/export-video.mjs',
      file,
      '--offline',
      '--target-mb',
      '0.6',
      '--from',
      '1.75',
      '--to',
      '2.75',
      '--fps',
      '30',
      '-o',
      output,
    ],
    { timeout: 120000 },
  )
  const { streams } = JSON.parse(
    execFileSync(process.env.FFPROBE, ['-v', 'error', '-show_streams', '-of', 'json', output]),
  )
  const [video, audio] = streams
  assert.deepEqual(
    [video.codec_name, video.width, video.height, video.color_space, +video.nb_frames],
    ['h264', 1920, 1080, 'bt709', 30],
  )
  assert.equal(audio.codec_name, 'aac')
  assert.equal(audio.channels, 2)
  assert.equal(+audio.sample_rate, 24000)
  assert.equal(+video.duration, 1)
  assert.ok(Math.abs(+audio.duration - 1) < 0.01)
})
