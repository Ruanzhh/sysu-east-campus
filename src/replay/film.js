import { activeFilm, alignOpening, openingWindows } from './filmTiming.js'
import { filmDocument } from '../absence/cinema.js'
import { cue as types } from './cues.js'
import { atTime } from './archive.js'

// Only the local, bundled movie player runs. No HTML, URLs, names or scripts
// from the imported replay can enter the iframe.
export function movieTrack(parent) {
  const bySeat = new Map()
  let host, pauses
  let rows = [],
    screen,
    current,
    clock = 0
  function close() {
    screen?.remove()
    screen = current = null
  }
  function load(tape) {
    close()
    pauses = []
    let lost = 0
    for (const [t, state] of tape.states) {
      const last = pauses.at(-1)
      if (!!last?.[1] === !!state.paused) continue
      if (last?.[1]) lost += t - last[0]
      pauses.push([t, !!state.paused, lost])
    }
    host = tape.host
    bySeat.clear()
    rows = tape.events.filter((r) => r[3] && Object.hasOwn(r[3], 'film'))
    bySeat.set(tape.host, rows)
    for (const [t, seat, k, film, offset, replay] of tape.cues) {
      if (k !== types.movie || seat === tape.host) continue
      const match = tape.states[atTime(tape.states, t)]?.[1]
      if (!bySeat.has(seat)) bySeat.set(seat, [])
      bySeat.get(seat).push([
        t,
        null,
        seat,
        {
          film: film < 0 ? null : film,
          cue: {
            cast: match?.night?.cast
              ?.slice()
              .sort((a, b) => Number(b.seat === seat) - Number(a.seat === seat)),
            boarded: match?.night?.boarded,
            seed: match?.round,
            offset: offset / 1000,
            replay,
          },
        },
      ])
    }
    const windows = openingWindows(tape.states)
    for (const track of bySeat.values()) alignOpening(track, windows)
  }
  function filmTime(t) {
    const row = pauses[atTime(pauses, t)]
    return row ? (row[1] ? row[0] : t) - row[2] : t
  }
  function active(ms) {
    return activeFilm(rows, ms, filmTime)
  }
  function show(ms, running, enabled, seat) {
    rows = bySeat.get(seat) || bySeat.get(host)
    const row = enabled ? active(ms) : null
    if (!row) {
      if (screen) close()
      return false
    }
    const { film: id, cue = {} } = row[3]
    const paused = pauses[atTime(pauses, ms)]?.[1]
    const time =
      (Number.isFinite(cue.offset) ? cue.offset : 0) + (filmTime(ms) - filmTime(row[0])) / 1000
    if (current !== row || (!running && Math.abs(clock - time) > 0.001)) {
      close()
      current = row
      clock = time
      const cast = (Array.isArray(cue.cast) ? cue.cast : []).slice(0, 6).map((p) => ({
        seat: p?.seat | 0,
        look: p?.look | 0,
        outfit: p?.outfit | 0,
      }))
      if (!cast.length) cast.push({ seat: 0, look: 0, outfit: 0 })
      const boarded = Array.isArray(cue.boarded) ? cue.boarded.filter(Number.isInteger) : []
      screen = document.createElement('iframe')
      screen.tabIndex = -1
      screen.roomTime = () => clock
      screen.srcdoc = filmDocument({
        id,
        cast,
        boarded,
        offset: time,
        seed: Number.isSafeInteger(cue.seed) ? cue.seed : 1003,
        replay: !!cue.replay,
        muted: true,
      })
      parent.prepend(screen)
    }
    clock = time
    screen.roomPaused = !running || !!paused
    return true
  }
  return {
    load,
    show,
    // Split at pauses as well as cuts so that a seek can start inside a movie.
    spans(seat, start, end) {
      rows = bySeat.get(seat) || bySeat.get(host)
      const cuts = [start, end]
      for (const list of [rows, pauses])
        for (let i = atTime(list, start) + 1; i < list.length && list[i][0] < end; i++)
          cuts.push(list[i][0])
      cuts.sort((a, b) => a - b)
      return cuts.slice(0, -1).map((t, i) => {
        const row = active(t)
        const offset = row?.[3].cue?.offset
        return {
          start: t,
          end: cuts[i + 1],
          row,
          paused: pauses[atTime(pauses, t)]?.[1],
          clock: row
            ? (Number.isFinite(offset) ? offset : 0) + (filmTime(t) - filmTime(row[0])) / 1000
            : 0,
        }
      })
    },
    async frame(ms, enabled, seat) {
      if (!show(ms, true, enabled, seat)) return null
      if (!screen.contentWindow.preview) {
        await new Promise((resolve) => screen.addEventListener('load', resolve, { once: true }))
      }
      // The preview hook cancels the wall-clock loop and draws at the supplied time.
      screen.contentWindow.preview(current[3].film, clock)
      return screen.contentDocument
    },
    get audio() {
      return current ? { row: current, clock, paused: screen.roomPaused } : null
    },
    intersects: (a, b) => !!active(a) || rows.some((r) => r[0] >= a && r[0] < b && r[3].film != null),
  }
}
