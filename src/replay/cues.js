// The wire contains numeric simulation cues only. Never relay arbitrary DOM,
// text fields, microphone buffers, resource URLs or executable markup here.
export const cue = {
  note: 1,
  mix: 2,
  danger: 3,
  scare: 4,
  page: 5,
  panel: 6,
  movie: 7,
  paper: 8,
  hush: 9,
  jolt: 10,
  menu: 11,
  hud: 12,
  pointer: 13,
  click: 14,
  interact: 15,
  collected: 16,
}
export const items = [
  null,
  'ticket1',
  'ticket2',
  'ticket3',
  'ticket4',
  'ticketFull',
  'water',
  'library',
  'card',
  'meal',
  'tile',
  1,
  2,
  3,
  5,
]
export const waves = ['sine', 'triangle', 'sawtooth', 'square']
export const devices = ['', 'radio', 'count', 'code', 'circuit']
export function validCue(a) {
  if (!Array.isArray(a) || a.length > 36 || !a.every(Number.isSafeInteger)) return false
  const [k, x, y, z, g, d, w, p] = a
  switch (k) {
    case cue.menu:
      return a.length === 3 && x >= 0 && x <= 4 && y >= 0 && y <= 9999
    case cue.hud:
      return (
        a.length === 7 &&
        x >= 0 &&
        x < items.length + 6 &&
        y >= 0 &&
        y <= 101 &&
        z >= 0 &&
        z <= 300 &&
        g >= 0 &&
        g <= 101 &&
        (d === 0 || d === 1) &&
        w >= 0 &&
        w <= 12
      )
    case cue.pointer:
    case cue.click:
      return a.length === 4 && x >= 0 && x <= 1000 && y >= 0 && y <= 1000 && z >= 0 && z <= 30
    case cue.collected:
      return a.length === 2 && x >= 5 && x < items.length + 6
    case cue.interact:
      return a.length === 2 && x >= 0 && x < items.length + 6
    case cue.note:
      return (
        a.length === 8 &&
        x > 0 &&
        x <= 20000 &&
        y > 0 &&
        y <= 20000 &&
        z >= 10 &&
        z <= 5000 &&
        g >= 0 &&
        g <= 20000 &&
        d >= 0 &&
        d <= 6000 &&
        !!waves[w] &&
        Math.abs(p) <= 100
      )
    case cue.mix:
      return a.length === 4 && x >= 0 && x < 5 && y >= -1 && y <= 1000 && (z === 0 || z === 1)
    case cue.danger:
      return a.length === 8 && a.slice(1).every((v) => v >= 0 && v <= 100)
    case cue.scare:
      return a.length === 2 && x >= 0 && x < 4
    case cue.page:
      return a.length === 2 && x >= 0 && x < items.length
    case cue.panel:
      return a.length >= 2 && x >= 0 && x < devices.length && a.slice(2).every((v) => v >= 0 && v <= 10)
    case cue.movie:
      return a.length === 4 && x >= -1 && x <= 12 && y >= 0 && y < 120000 && (z === 0 || z === 1)
    case cue.hush:
      return a.length === 2 && (x === 0 || x === 1)
    case cue.jolt:
    case cue.paper:
      return a.length === 1
    default:
      return false
  }
}
const playing = new Map()
export function currentMix() {
  for (const [track, volume] of playing) emit(cue.mix, track, volume, 1)
}
let sink
export function listenCues(handler) {
  sink = handler
}
export function emit(...values) {
  if (values[0] === cue.mix) {
    if (values[2] < 0) playing.delete(values[1])
    else playing.set(values[1], values[2])
  }
  sink?.(values)
}

export function observeNight(actions) {
  const last = new Map()
  function change(...data) {
    const key = data.join()
    if (last.get(data[0]) === key) return
    last.set(data[0], key)
    emit(...data)
  }
  let movie
  function sample() {
    actions?.sample(change)
    const layer = document.querySelector('#game .nightDanger')
    if (layer && !layer.hidden)
      change(
        cue.danger,
        +layer.classList.contains('urgent'),
        ...Array.from(layer.children, (el) => Math.round(100 * (+el.style.opacity || 0))),
      )
    else change(cue.danger, 0, 0, 0, 0, 0, 0, 0)
    const paper = document.querySelector('#nightPage:not([hidden]) canvas, #nightReader[open] > canvas')
    change(cue.page, Number(paper?.dataset.item) || 0)
    const box = document.querySelector(
      '#nightCooperation[open] .taskConsole,.radioMonitor:not([hidden]) .taskConsole',
    )
    const device = devices.indexOf(box?.dataset.device)
    const values =
      device === 2
        ? Array.from(box.querySelectorAll('select'), (s) => s.selectedIndex)
        : device === 3
          ? [...(box.querySelector('input')?.value || '')].map(Number)
          : device === 1
            ? [...(box.dataset.digits || '')].map(Number)
            : device === 4
              ? [+(box.querySelector('[aria-pressed=true]') != null)]
              : []
    change(cue.panel, Math.max(0, device), ...values)
    const screen = document.querySelector('iframe[data-scene]:not([hidden])')
    if (movie !== screen || movie === undefined) {
      movie = screen || null
      emit(
        cue.movie,
        screen ? +screen.dataset.scene : -1,
        Math.round(1000 * (screen?.roomTime?.() ?? screen?.cue.offset ?? 0)),
        +!!screen?.cue.replay,
      )
    }
  }
  return {
    sample,
    reset() {
      actions?.reset()
      last.clear()
      movie = undefined
    },
  }
}
