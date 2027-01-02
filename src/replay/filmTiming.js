import { durations, replaySeconds } from '../absence/chapters.js'
import { atTime } from './archive.js'

// The opening runs on the room clock. A background tab can report its first
// camera sample late and its closing cue minutes after everyone skipped.
export function openingWindows(states) {
  const windows = []
  let current
  for (const [t, state, elapsed] of states) {
    if (current && (state.round !== current.round || state.night?.mode !== 'intro')) {
      current.end = t
      current = null
    }
    if (!current && state.night?.mode === 'intro') {
      current = { start: t, round: state.round, offset: (elapsed || 0) / 1000, end: Infinity }
      windows.push(current)
    }
  }
  return windows
}

export function alignOpening(rows, windows) {
  let index = 0
  for (const window of windows) {
    while (index < rows.length && rows[index][0] < window.start) index++
    const row = rows[index]
    if (!row || row[0] >= window.end || row[3].film !== 0) continue
    // Preserve the seat's own cast order and never modify the recorded event list.
    rows[index] = [
      window.start,
      row[1],
      row[2],
      { ...row[3], cue: { ...row[3].cue, offset: window.offset }, end: window.end },
    ]
  }
}

export function activeFilm(rows, ms, filmTime) {
  const row = rows[atTime(rows, ms)]
  const info = row?.[3]
  if (info?.film == null || ms >= info.end) return null
  const length = info.film === 0 && info.cue?.replay ? replaySeconds : durations[info.film]
  const offset = Number.isFinite(info.cue?.offset) ? info.cue.offset : 0
  return filmTime(ms) - filmTime(row[0]) < (length - offset) * 1000 ? row : null
}
