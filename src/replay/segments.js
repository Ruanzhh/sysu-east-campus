import { monsterMotion } from './monsterMotion.js'
import { atTime, clip, decodeTape, encodeTape, newTape } from './archive.js'

// Each checkpoint is a complete, individually validated gzip stream. All
// checkpoints in one download use the same millisecond clock.
const magic = 'SYSURPL2'
const keys = ['frames', 'states', 'events', 'cues', 'voice']
export async function packageReplay(parts, start = 0, end = Infinity) {
  const blobs = []
  let combined,
    total = 0
  for (const part of parts) {
    const chunk = await part
    if (!chunk) throw Error('片段缺失')
    let data
    if (start || end !== Infinity) {
      data = await decodeTape(chunk)
      if (data.frames[0][0] >= end) continue
      if (data.frames.at(-1)[0] < start) continue
      data = clip(data, start, end)
      if (!data.frames.length) continue
    }
    blobs.push(data ? await encodeTape(data) : chunk)
    total += chunk.size
  }
  if (!blobs.length) throw Error('没有可导出的片段')
  if (blobs.length === 1) return blobs[0]
  // Preserve compatibility with earlier viewers for short recordings.
  if (total < 1024 * 1024 && blobs.length < 5) {
    for (const blob of blobs) {
      const data = await decodeTape(blob)
      if (!combined) combined = data
      else for (const k of keys) combined[k] = combined[k].concat(data[k])
    }
    return encodeTape(combined)
  }
  const header = new DataView(new ArrayBuffer(4 + 4 * blobs.length))
  header.setUint32(0, blobs.length)
  blobs.forEach((b, i) => header.setUint32(4 + i * 4, b.size))
  return new Blob([magic, header, ...blobs])
}

// Keep only lightweight timeline data, the current section and a prefetched
// neighbor. Voice packets and high-frequency pose frames dominate long games.
export async function openTimeline(file, progress) {
  const motion = monsterMotion()
  if ((await file.slice(0, 8).text()) !== magic) {
    const tape = await decodeTape(file)
    motion.scan(tape)
    return motion.apply(tape)
  }
  const n = new DataView(await file.slice(8, 12).arrayBuffer()).getUint32(0)
  if (!n || n > 4096) throw Error('回放分段数量异常')
  let offset = 12 + 4 * n
  const header = new DataView(await file.slice(12, offset).arrayBuffer())
  const parts = [],
    names = new Map()
  let index,
    previous,
    first,
    bytes = 0
  for (let i = 0; i < n; i++) {
    const size = header.getUint32(i * 4)
    if (size > 12 * 1024 * 1024 || offset + size > file.size) throw Error('回放分段损坏')
    const blob = file.slice(offset, offset + size)
    offset += size
    const data = await decodeTape(blob)
    motion.scan(data)
    if (!i) {
      index = newTape(data.host)
      index.created = data.created
      first = data
    }
    if (data.host !== index.host || data.frames[0][0] < index.end) throw Error('回放分段顺序异常')
    const at = Math.min(...['frames', 'voice', 'cues', 'events'].map((k) => data[k][0]?.[0] ?? Infinity))
    parts.push([at, blob, data.voice[0]?.[0], data.voice.at(-1)?.[0]])
    for (const [, people] of data.frames) for (const p of people) names.set(p.seat, p.name)
    for (const k of ['events', 'cues']) {
      bytes += JSON.stringify(data[k]).length
      if (bytes > 128 * 1024 * 1024) throw Error('回放索引过大')
      for (const r of data[k]) index[k].push(r)
    }
    for (const [t, m, elapsed] of data.states) {
      const slim = {
        round: m.round,
        paused: m.paused,
        night: { mode: m.night?.mode, cast: m.night?.cast, boarded: m.night?.boarded },
      }
      const id = JSON.stringify(slim)
      if (id !== previous) index.states.push([t, slim, elapsed])
      previous = id
    }
    index.end = data.frames.at(-1)[0]
    index.audioEnd = Math.max(index.audioEnd || 0, (data.voice.at(-1)?.[0] ?? -80) + 80)
    progress?.(i + 1, n)
  }
  if (offset !== file.size) throw Error('回放文件损坏')
  index.names = names
  index.frames = motion.apply(first).frames
  // Stream voice separately. A packet can overlap a page or clip boundary.
  index.voiceBetween = async function* (start, end) {
    for (const [, blob, a, b] of parts) {
      if (a == null || b + 80 <= start || a >= end) continue
      for (const row of (await decodeTape(blob)).voice)
        if (row[0] + 80 > start && row[0] < end) yield row
    }
  }
  let pos = 0,
    current = first,
    pending,
    loaded
  function prepare(i) {
    if (!parts[i] || pending === i) return
    pending = i
    loaded = undefined
    return decodeTape(parts[i][1])
      .then((data) => {
        if (pending === i) loaded = motion.apply(data)
      })
      .catch(() => {
        if (pending === i) loaded = false
      })
  }
  let loading
  index.page = (ms) => {
    const i = Math.max(0, atTime(parts, ms))
    if (i !== pos) {
      loading = prepare(i) ?? loading
      if (loaded === false) throw Error('回放片段读取失败')
      if (!loaded) return null
      current = loaded
      pos = i
      pending = loaded = undefined
    }
    loading = prepare(i + 1) ?? loading
    current.nextFrame = loaded?.frames?.[0]
    return current
  }
  // Offline frames cannot skip a pending seek or interpolate without the next pose.
  index.pageAsync = async (ms) => {
    if (!index.page(ms)) {
      await loading
      if (!index.page(ms)) throw Error('回放片段读取失败')
    }
    await loading
    return index.page(ms)
  }
  return index
}
