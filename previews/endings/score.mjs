// Recut the supplied Kevin MacLeod recordings with FFMPEG=/path/to/ffmpeg node previews/endings/build.mjs
import { execFileSync } from 'node:child_process'
import { sceneSeconds as durations } from '../../src/absence/chapters.js'

const alone = 'Heartbreaking', rest = 'At Rest'
const fog = 'Long Note Two', dread = 'Unseen Horrors', pressure = 'Oppressive Gloom'
// Recording, in-point, film start/end, gain in dB, fade in/out in seconds.
// Match the cafeteria opening exactly, then overlap the piano around each disappearance.
const memory = (id, turn, seek, gain = 3) => [
  [rest, 130, 2, turn + 2, -7, 2.8, 4],
  [alone, seek, turn - 2, durations[id] - .2, gain, 4, 1.6],
]
const edits = [
  [], // Opening retains its existing sound.
  // A continuous piano phrase with a falling tail under the final tile sound.
  [[alone, 20, 0, 20.8, 4, .9, 2.1]],
  [[alone, 12, 0, 12, 8, 1, 2], [fog, 32, 11, 23.9, 0, 1.8, 1]],
  [[dread, 88, 0, 8, 3, .5, 1], [fog, 102, 9, 22, -5, 2, 1.4]],
  // Silence after the invitation. Let the same recording open up as the lights return.
  [[fog, 24, 0, 13, 1, 2, 1.2], [alone, 0, 13, 33, 8, 1.4, 2],
   [rest, 85, 38, 78, 1, 4, 4]],
  [[fog, 21, 0, 19, 1, 1, 3], [dread, 45, 15.5, 24, 5, 2.4, .7]],
  [[fog, 47, 0, 24, 1, 1.5, 2], [dread, 141, 23, 34, 0, 2, 1]],
  // Keep the unease through every seat change. The swell at 151s lands
  // on the silhouettes at 16s, then the pulse peaks as the group runs.
  [[fog, 24, 0, 10, 1, 1, 4], [dread, 135, 0, 23, 0, 6, 2.5],
   [pressure, 52, 12.5, 24, -7, 5.5, 2]],
  // End on the falling piano tails at 33.6, 40.8, 47.4 and 40.8 seconds.
  memory(8, 10.7, 20),
  memory(9, 9, 23, 4),
  memory(10, 11.4, 33),
  memory(11, 13, 28),
  // One uninterrupted take. Enter just before the phrase and end on its low, quiet tail.
  [[alone, 62.2, 0, durations[12] - .2, 2, .8, 1.3]],
]

export function renderScores() {
  return edits.map((cuts,id) => {
    if (!cuts.length) return null
    const inputs = [], layers = []
    const trim = id >= 5 && id <= 7 ? -2 : 0
    for (const [title,seek,a,b,db,attack,release] of cuts) {
      const i = layers.length
      const path = 'docs/music/' + encodeURIComponent(title) + '.mp3'
      inputs.push('-ss', String(seek), '-t', String(b-a), '-i', path)
      layers.push(`[${i}:a]asetpts=PTS-STARTPTS,volume=${db + trim}dB,afade=in:d=${attack},afade=out:st=${b-a-release}:d=${release},adelay=${Math.round(a*1000)}:all=1[s${i}]`)
    }
    const mix = layers.map((_,i)=>`[s${i}]`).join('') +
      `amix=inputs=${layers.length}:normalize=0,apad=whole_dur=${durations[id]}`
    return execFileSync(process.env.FFMPEG || 'ffmpeg', [
      '-v','error',...inputs,'-filter_complex',[...layers,mix].join(';'),
      '-t',String(durations[id]),'-vn','-id3v2_version','0','-map_metadata','-1','-ar','44100','-c:a','libmp3lame',
      '-b:a','112k','-f','mp3','pipe:1',
    ],{maxBuffer: 2_000_000}).toString('base64')
  })
}
