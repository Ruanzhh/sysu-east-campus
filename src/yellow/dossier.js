import { fresh, recover, names, files, arrange } from './rules.js'

// Only submitted answers cross the wire. No camera, hint, sound preference,
// unsubmitted notes, solo save or local ending is part of the room contract.
const columns = {
  door: [],
  bed: [],
  lamp: ['match', 'seen'],
  shutter: ['flipped', 'dial'],
  plate: ['mapped', 'tiles', 'casement'],
  survey: ['inspected', 'holes'],
  trail: ['route'],
  dust: ['marks', 'parcel'],
  stone: ['wipe'],
  table: ['x', 'y', 'r'],
  proof: ['pairs'],
  copy: ['reports', 'gun', 'citation'],
  sound: ['sounds'],
  watch: ['times'],
  press: ['lines', 'breaks', 'clips'],
}
export const places = ['home', ...Object.keys(names), ...Object.keys(files), 'ear0', 'ear1', 'ear2']
export const pagesFor = (done) => [
  'memo',
  'intro',
  ...arrange.filter(([id]) => done.includes(id)).flatMap(([, ...keys]) => keys),
]
export function blankCase() {
  return { rev: 0, answers: {}, authors: {}, notes: [], heard: 0, draft: null }
}
export const pack = (s, part) => columns[part].map((k) => (Array.isArray(s[k]) ? s[k].slice() : s[k]))
export function applyEntry(s, part, data) {
  columns[part].forEach((k, i) => {
    s[k] = Array.isArray(data[i]) ? data[i].slice() : data[i]
  })
  if (part === 'sound') s.needle = true
  if (part === 'press') s.clip = -1
  if (!s.done.includes(part)) s.done.push(part)
}
export function mergeCase(s, board) {
  s.heard |= board.heard
  const additions = []
  for (const [part, data] of Object.entries(board.answers)) {
    if (!Object.hasOwn(columns, part) || s.done.includes(part)) continue
    applyEntry(s, part, data)
    additions.push(part)
  }
  return additions
}
export function roomState(board) {
  const s = { ...fresh(), started: true }
  mergeCase(s, board)
  return s
}
// Validate puzzle dependencies as well as the shape of each field. Do not
// accept a peer's done flags or any of the compatibility flags of old saves.
export function verified(board, part, data) {
  if (
    typeof part !== 'string' ||
    !Object.hasOwn(columns, part) ||
    !Array.isArray(data) ||
    data.length !== columns[part].length
  )
    return false
  const s = roomState(board)
  applyEntry(s, part, data)
  const clean = recover(s)
  return clean.done.includes(part) && JSON.stringify(pack(clean, part)) === JSON.stringify(data)
}
