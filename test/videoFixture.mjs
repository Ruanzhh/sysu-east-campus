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
  parts.push(await encodeTape(tape))
}
await writeFile(process.argv[2], new Uint8Array(await (await packageReplay(parts)).arrayBuffer()), {
  flag: 'wx',
})
