import { writeFile } from 'node:fs/promises'
import { newTape, encodeTape } from '../src/replay/archive.js'
import { encodeVoice } from '../src/replay/speech.js'
import { packageReplay } from '../src/replay/segments.js'

const parts = []
for (let j = 0; j < 5; j++) {
  const tape = newTape(0)
  const start = j * 2000
  tape.states = [[start, { round: 1 }]]
  for (let t = start; t < start + 2000; t += 100) {
    tape.frames.push([
      t,
      [{ seat: 0, id: 'a', name: '阿榕', pose: [10 + t / 500, 20, t / 1800, 5, 0] }],
      {},
      null,
      t,
    ])
  }
  tape.events = [[start + 500, '测试字幕', 0, { chat: true, name: '阿榕' }]]
  tape.voice = [
    [
      start + 500,
      0,
      encodeVoice(
        Int16Array.from({ length: 1280 }, (_, i) => 8000 * Math.sin((i * Math.PI * 880) / 16000)),
      ),
    ],
  ]
  if (process.argv.includes('--story')) {
    if (j === 0) tape.events.push([1800, '剧情', 0, { film: 1, cue: { offset: 3 } }])
    if (j === 1) {
      tape.events.unshift([2300, '剧情结束', 0, { film: null }])
      tape.cues.push([2350, 0, 1, 132, 70, 130, 2300, 0, 0, 0], [2400, 0, 8])
    }
  }
  parts.push(await encodeTape(tape))
}
await writeFile(process.argv[2], new Uint8Array(await (await packageReplay(parts)).arrayBuffer()), {
  flag: 'wx',
})
