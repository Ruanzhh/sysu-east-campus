import { cue, waves } from './cues.js'
import { atTime } from './archive.js'
import { tracks } from '../nightMusic.js'
import { playTone, playPaper } from '../nightAudio.js'
import { movieScore } from '../absence/cinema.js'
import { durations, replaySeconds } from '../absence/chapters.js'
import { foley } from '../../previews/endings/foley.js'
import { soundtrack } from '../../previews/endings/soundtrack.js'
import { chatLines } from '../../previews/opening/forum.js'

const decode = (ctx, data) =>
  ctx.decodeAudioData(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer)
// Render only the selected scene in memory. This keeps iframe audio off the
// speakers while letting the same track feed playback and the video encoder.
async function renderFilm({ film: id, cue: meta = {} }) {
  const rate = 24000
  const ctx = new OfflineAudioContext(2, rate * (id === 0 ? replaySeconds : durations[id]), rate)
  if (id >= 5) foley(id, 0, ctx, Math.min(6, meta.cast?.length || 3))
  else
    soundtrack(id, 0, chatLines(Array.isArray(meta.cast) ? meta.cast.slice(0, 6) : [], meta.seed), ctx)
  for (const k of id === 4 ? [12, 4] : [id]) {
    const data = movieScore(k)
    if (!data) continue
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = await decode(ctx, data)
    gain.gain.value = 0.79
    source.connect(gain).connect(ctx.destination)
    source.start(k === 4 ? durations[12] : 0, k === 4 ? 13 : 0)
  }
  return ctx.startRendering()
}

export function replaySound(ctx, out, controls) {
  const buses = ['环境配乐', '脚步与音效', '剧情原声'].map((name) => {
    const bus = ctx.createGain()
    bus.connect(ctx.destination)
    bus.connect(out)
    const label = document.createElement('label'),
      volume = document.createElement('input')
    volume.type = 'range'
    volume.min = 0
    volume.max = 1
    volume.step = 0.05
    volume.value = 1
    volume.oninput = () => (bus.gain.value = +volume.value)
    label.append(name, volume)
    controls.append(label)
    return bus
  })
  const effects = ctx.createGain()
  effects.connect(buses[1])
  const sounds = new Set(),
    loops = new Map(),
    assets = new Map()
  let current,
    film,
    notes = [],
    next = 0,
    layers = [],
    hush
  function stop() {
    for (const sound of sounds) sound.stop()
    sounds.clear()
    loops.clear()
    current = film = hush = undefined
    effects.gain.cancelScheduledValues(ctx.currentTime)
    effects.gain.value = 1
  }
  function keep(source) {
    sounds.add(source)
    source.onended = () => sounds.delete(source)
  }
  function asset(key) {
    if (!assets.has(key)) {
      if (typeof key === 'object') {
        const movies = [...assets.keys()].filter((k) => typeof k === 'object')
        if (movies.length >= 2) assets.delete(movies[0])
      }
      const entry = {}
      assets.set(key, entry)
      const work = typeof key === 'number' ? decode(ctx, tracks[key].split(',')[1]) : renderFilm(key[3])
      work
        .then((buffer) => (entry.buffer = buffer))
        .catch((err) => console.warn('回放声音加载失败', err))
    }
    return assets.get(key).buffer
  }
  function playBuffer(key, offset, volume, rate, loop) {
    const buffer = asset(key)
    if (!buffer || (!loop && offset >= buffer.duration)) return
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = buffer
    source.loop = loop
    source.playbackRate.value = rate
    gain.gain.value = volume
    source.connect(gain).connect(buses[loop ? 0 : 2])
    source.start(0, Math.max(0, offset) % buffer.duration)
    keep(source)
    return { source, gain, volume }
  }
  function update(rows, ms, rate, running, movie) {
    const row = movie?.row
    if (row) asset(row)
    else {
      const mix = rows.get(cue.mix) || []
      for (let i = Math.max(0, atTime(mix, ms)); i < mix.length && mix[i][0] <= ms + 1500; i++) {
        if (mix[i][4] > 0) asset(mix[i][3])
      }
    }
    if (movie?.paused && film) stop()
    if (!running || movie?.paused) return
    if (rows !== current || film !== row) {
      stop()
      current = rows
      film = row
      notes = [...(rows.get(cue.note) || []), ...(rows.get(cue.paper) || [])]
        .map((r) => [r[0] + (r[7] || 0), r])
        .sort((a, b) => a[0] - b[0])
      next = atTime(notes, ms - 100) + 1
      layers = tracks.map(() => [])
      for (const r of rows.get(cue.mix) || []) {
        const list = layers[r[3]]
        list.push([r[0], r[4], r[5] ? r[0] : (list.at(-1)?.[2] ?? r[0])])
      }
    }
    if (row) {
      if (!loops.has(row)) {
        const sound = playBuffer(row, movie.clock, 1, rate, false)
        if (sound) loops.set(row, sound)
      }
      return
    }
    layers.forEach((list, i) => {
      const r = list[atTime(list, ms)],
        playing = loops.get(i)
      if (!r || r[1] < 0) {
        playing?.source.stop()
        loops.delete(i)
      } else if (!playing) {
        const sound = playBuffer(i, (ms - r[2]) / 1000, r[1] / 1000, rate, true)
        if (sound) loops.set(i, sound)
      } else if (playing.volume !== r[1] / 1000) {
        playing.volume = r[1] / 1000
        playing.gain.gain.setTargetAtTime(playing.volume, ctx.currentTime, 0.45 / rate)
      }
    })
    const quiet = rows.get(cue.hush) || []
    const q = quiet[atTime(quiet, ms)]
    if (q && q !== hush) {
      hush = q
      const t = ctx.currentTime,
        remaining = ((q[3] ? 500 : 2000) + q[0] - ms) / 1000 / rate
      effects.gain.cancelScheduledValues(t)
      if (remaining > 0) effects.gain.setTargetAtTime(q[3] ? 0 : 0.3, t, 0.025)
      effects.gain.setTargetAtTime(1, t + Math.max(0, remaining), 0.12)
    }
    while (next < notes.length && notes[next][0] <= ms + 40 * rate) {
      const [time, r] = notes[next++]
      if (ms - time > 250 || sounds.size > 96) continue
      if (r[2] === cue.paper) keep(playPaper(ctx, effects))
      else
        keep(
          playTone(
            ctx,
            effects,
            r[3],
            r[4],
            r[5] / 1000 / rate,
            Math.max(0.0001, r[6] / 100000),
            Math.max(0, time - ms) / 1000 / rate,
            waves[r[8]],
            r[9] / 100,
          ),
        )
    }
  }
  return {
    stop,
    update,
    dispose() {
      stop()
      assets.clear()
      buses.forEach((b) => b.disconnect())
    },
  }
}
