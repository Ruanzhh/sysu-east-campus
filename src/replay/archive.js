import { validCue } from './cues.js'
// Only public game data belongs here. Never serialize the transport envelope,
// room invitation, reconnect credentials, private hands or admin commands.
export const format = 'sysu-east/replay/1'
const pick = (o, keys) =>
  Object.fromEntries(
    keys
      .split(' ')
      .filter((k) => o?.[k] != null)
      .map((k) => [k, o[k]]),
  )
export function contextOf(m) {
  const n = m.night
  return {
    ...pick(
      m,
      'round paused finished winner tactical drops stations throws cargoTaken taken gear ammo slot spare spareAmmo kits armor smoke frag health scooter carFuel bikeFuel',
    ),
    night: n
      ? pick(
          n,
          'story shift stage mode done since until inviteAt introEnd pendingMain firstKind side pages lamps cameras spots cast film memories reading boarded escaped hidden back attempt cleared countdownAt protectedUntil taskVersion team handoffs wipeLeader',
        )
      : null,
  }
}
export function person(p) {
  return pick(
    p,
    'id seat round name pose down ghost escaped playing game entities nightGear fight strike passenger driver flight',
  )
}
export function newTape(host) {
  return {
    format,
    created: new Date().toISOString(),
    host,
    frames: [],
    states: [],
    events: [],
    voice: [],
    cues: [],
  }
}
export function encodeTape(tape) {
  // Serialize in bounded batches, keeping the frozen export independent of
  // frames received while gzip is running.
  const { frames, states, events, voice, cues = [], ...header } = tape
  const parts = [JSON.stringify(header).slice(0, -1)]
  for (const [key, rows] of Object.entries({ frames, states, events, voice, cues })) {
    parts.push(',"' + key + '":[')
    for (let i = 0; i < rows.length; i += 256) {
      if (i) parts.push(',')
      parts.push(new Blob([JSON.stringify(rows.slice(i, i + 256)).slice(1, -1)]))
    }
    parts.push(']')
  }
  parts.push('}')
  const blob = new Blob(parts)
  return typeof CompressionStream === 'function'
    ? new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob()
    : Promise.resolve(blob)
}
export async function decodeTape(blob) {
  const signature = new Uint8Array(await blob.slice(0, 2).arrayBuffer())
  let stream = blob.stream()
  if (signature[0] === 31 && signature[1] === 139)
    stream = stream.pipeThrough(new DecompressionStream('gzip'))
  const reader = stream.getReader(),
    chunks = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > 160 * 1024 * 1024) {
      await reader.cancel()
      throw Error('文件解压后超过 160 MB')
    }
    chunks.push(value)
  }
  const tape = JSON.parse(await new Blob(chunks).text())
  const bad = () => {
    throw Error('回放文件格式或版本不受支持')
  }
  if (tape?.format !== format || !tape.frames?.length) bad()
  if (!Number.isInteger(tape.host) || tape.host < 0 || tape.host >= 6) bad()
  tape.cues ??= []
  for (const list of [tape.frames, tape.events, tape.states, tape.voice, tape.cues]) {
    if (!Array.isArray(list)) bad()
    let last = 0
    for (const row of list) {
      if (!Array.isArray(row) || !Number.isSafeInteger(row[0]) || row[0] < last || row[0] > 86400000)
        bad()
      last = row[0]
    }
  }
  for (const [, seat, ...row] of tape.cues)
    if (!Number.isInteger(seat) || seat < 0 || seat >= 6 || !validCue(row)) bad()
  for (const [, people, views] of tape.frames) {
    if (!Array.isArray(people) || !people.length || people.length > 6 || !views) bad()
    for (const p of people) {
      if (
        !Number.isInteger(p.seat) ||
        p.seat < 0 ||
        p.seat >= 6 ||
        typeof p.name !== 'string' ||
        !Array.isArray(p.pose) ||
        p.pose.length < 5 ||
        p.pose.length > 16 ||
        !p.pose.every((n) => Number.isFinite(n) && Math.abs(n) < 1e6)
      )
        bad()
      if (
        p.entities &&
        (!Array.isArray(p.entities) ||
          p.entities.length > 40 ||
          p.entities.some((r) => !Array.isArray(r) || !r.every(Number.isFinite)))
      )
        bad()
    }
    for (const v of Object.values(views))
      if (!Array.isArray(v) || v.length > 24 || !v.every(Number.isFinite)) bad()
  }
  for (const [, text, , details] of tape.events) {
    if (typeof text !== 'string') bad()
    if (
      details?.film != null &&
      (!Number.isInteger(details.film) || details.film < 0 || details.film > 12)
    )
      bad()
  }
  for (const [, s] of tape.states) {
    if (!s || typeof s !== 'object') bad()
    const n = s.night
    if (n?.cast != null && (!Array.isArray(n.cast) || n.cast.length > 6 || n.cast.some((p) => !p))) bad()
    const team = n?.team
    if (
      team &&
      (!Array.isArray(n.spots) ||
        !Array.isArray(team.seats) ||
        team.seats.length > 6 ||
        !team.ready ||
        (team.order != null && !Array.isArray(team.order)) ||
        (team.kind === 'circuit' &&
          (!Array.isArray(team.rooms) || team.rooms.length > 6 || !team.lights)) ||
        (team.kind === 'code' && !team.destination))
    )
      bad()
    if (
      s.night?.story &&
      (!Array.isArray(s.night.pages) ||
        s.night.pages.length > 128 ||
        !Number.isInteger(s.night.stage) ||
        s.night.stage < 0 ||
        s.night.stage > 4)
    )
      bad()
  }
  for (const [, seat, data] of tape.voice)
    if (!Number.isInteger(seat) || typeof data !== 'string' || !/^[A-Za-z0-9+/]{854}==$/.test(data))
      bad()
  return tape
}
// Last item at or before a time. Shared by arbitrary seeks and continuous play.
export function atTime(list, ms) {
  let l = 0,
    r = list.length
  while (l < r) {
    const mid = (l + r) >> 1
    if (list[mid][0] <= ms) l = mid + 1
    else r = mid
  }
  return l - 1
}

// The room can outlive a round. Keep the post-game film and conversation
// until the next start. Each exported clip has its own zero-based clock.
export function clip(tape, start, end = Infinity) {
  if (!start && end === Infinity) return tape
  const out = { ...tape, created: new Date(Date.parse(tape.created) + start).toISOString() }
  if (tape.truncatedAt >= start && tape.truncatedAt < end) out.truncatedAt = tape.truncatedAt - start
  else delete out.truncatedAt
  for (const key of ['events', 'states', 'frames', 'voice', 'cues']) {
    const rows = tape[key] || []
    let first = atTime(rows, start - 1) + 1
    if ((key === 'states' || key === 'frames') && first && rows[first]?.[0] !== start) first--
    out[key] = rows
      .slice(first, atTime(rows, end - 1) + 1)
      .map(([time, ...rest]) => [Math.max(0, time - start), ...rest])
  }
  return out
}
