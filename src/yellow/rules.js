// Only the sealed room is reconstructed. The archive is private to this
// exhibit. Nothing is written to the shared theatre chapter or to a room.
export const saveKey = 'east_yellow_v1'
export const runes = [2, 0, 3, 1]
export const opening = [0, 1, 0, 1]
export const angles = [1, 3, 2, 1]
export const names = {
  door: '房门',
  shutter: '百叶窗',
  bed: '铁床',
  plate: '梳妆台',
  stone: '床头几',
  sound: '留声机',
  press: '印台',
}
export const targets = ['palm', 'trace', 'left', 'bolt', 'fall', 'ceiling']
export const typeNames = {
  left: '闯入者离去',
  fall: '床头几倒地',
  window: '越黄屋窗',
  bolt: '独自落闩',
  palm: '右手受伤',
  ceiling: '子弹入天花',
  hidden: '破门后藏床下',
  trace: '墙上留印',
}
export const samples = ['闩舌', '石几', '枪声', '玻璃']
export const arrange = [
  ['door', 'stub', 'door', 'gauge'],
  ['bed', 'bed', 'cloth'],
  ['lamp', 'light', 'glimpse'],
  ['shutter', 'seal', 'bars'],
  ['plate', 'plate', 'lens'],
  ['trail', 'park', 'hedge', 'path'],
  ['dust', 'powder', 'bundle', 'wash'],
  ['stone', 'hair'],
  ['table', 'table', 'report'],
  ['proof', 'blood', 'braid', 'bone', 'corner'],
  ['sound', 'roll', 'voices'],
  ['watch', 'hat', 'absence'],
  ['press', 'print'],
  ['exit', 'coda'],
]
export const files = {
  lamp: ['shutter', '一根火柴'],
  trail: ['plate', '园中的脚印'],
  dust: ['bed', '门槛里的灰'],
  proof: ['stone', '三条旁批'],
  watch: ['press', '那一小时'],
}
export const passages = Object.keys(files)
const requires = {
  lamp: ['door'],
  shutter: ['lamp'],
  plate: ['shutter'],
  trail: ['plate'],
  dust: ['bed', 'plate'],
  stone: ['plate'],
  table: ['stone'],
  proof: ['table'],
  sound: ['table'],
  watch: ['lamp', 'trail', 'dust', 'proof', 'sound'],
  press: ['watch'],
  exit: ['press'],
}
export function allowed(s, part) {
  // A valid print or open shutter from the first edition keeps its exact
  // state. No new evidence is awarded. An unfinished file still needs the new investigation.
  if (part === 'shutter' && s.oldLatch) return s.done.includes('door')
  if (part === 'press' && s.oldPrint) return s.done.includes('bed') && s.done.includes('sound')
  return (requires[part] ?? []).every((k) => s.done.includes(k))
}
// A finished first-edition save may read the new case files without losing
// its ending or having to reset the original five mechanisms.
export const supplement = (s) =>
  s.oldPrint ? passages.find((k) => allowed(s, k) && !s.done.includes(k)) : undefined
export const atEnding = (s) => s.station === 'door' && s.done.includes('exit')
export function next(s) {
  if (s.done.includes('exit')) return 'clear'
  if (s.done.includes('press')) return 'exit'
  for (const [k] of arrange) if (!s.done.includes(k) && allowed(s, k)) return k
  return 'clear'
}
export function location(s, part) {
  if (part === 'table') return 'stone'
  if (part === 'exit') return s.key ? 'door' : 'press'
  return files[part]?.[0] ?? part
}
export function hintFor(s) {
  let part = s.station
  if (part === 'stone' && s.done.includes('stone')) part = 'table'
  if (part === 'door' && s.done.includes('press')) part = 'exit'
  if (part !== 'home' && !s.done.includes(part) && allowed(s, part)) return part
  if (s.done.includes('press')) return supplement(s) ?? next(s)
  for (const id of passages)
    if (location(s, id) === part && allowed(s, id) && !s.done.includes(id)) return id
  return next(s)
}
export function fresh() {
  return {
    started: false,
    edition: 2,
    oldLatch: false,
    oldPrint: false,
    match: -1,
    seen: 0,
    route: [],
    marks: 0,
    parcel: -1,
    pairs: [-1, -1, -1],
    sentence: 0,
    times: [-1, -1],
    bookmark: 0,
    done: [],
    dial: opening.slice(),
    flipped: false,
    tiles: angles.slice(),
    mapped: false,
    casement: 0,
    wipe: 0,
    board: false,
    x: 1,
    y: 0,
    r: 1,
    sample: 0,
    sounds: [],
    lines: [],
    key: false,
    unlocked: false,
    muted: true,
    soft: false,
    hint: {},
    station: 'home',
  }
}
export function rotate(dial, wheel, dir) {
  const d = dial.slice()
  d[wheel] = (d[wheel] + dir + 4) % 4
  d[wheel + 1] = (d[wheel + 1] - dir + 4) % 4
  return d
}
export const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])
export function fits(s, part) {
  if (!allowed(s, part)) return false
  switch (part) {
    case 'door':
    case 'bed':
      return true
    case 'lamp':
      return s.match === 1 && s.seen === 37
    case 'trail':
      return same(s.route, [2, 0, 5, 3])
    case 'dust':
      return s.marks === 9 && s.parcel === 1
    case 'proof':
      return same(s.pairs, [1, 2, 0])
    case 'watch':
      return same(s.times, [1, 3])
    case 'shutter':
      return s.flipped && same(s.dial, runes)
    case 'plate':
      return s.mapped && s.tiles.every((v) => !v) && s.casement === 3
    case 'stone':
      return s.wipe === 255
    case 'table':
      return s.x === 0 && s.y === 1 && s.r === 0
    case 'sound':
      return same(s.sounds, [1, 2])
    case 'press':
      return same(s.lines, targets)
    case 'exit':
      return s.key && s.unlocked
    default:
      return false
  }
}
export function record(s, part) {
  if (!fits(s, part)) return false
  if (!s.done.includes(part)) s.done.push(part)
  return true
}
export function recover(raw) {
  const s = fresh()
  if (!raw || typeof raw !== 'object') return s
  for (const key of ['started', 'muted', 'soft', 'flipped'])
    if (typeof raw[key] === 'boolean') s[key] = raw[key]
  if (!s.started) return s
  if (
    typeof raw.station === 'string' &&
    (Object.hasOwn(names, raw.station) || passages.includes(raw.station))
  )
    s.station = raw.station
  const limit = (v, n) => Number.isInteger(v) && v >= 0 && v < n
  for (const [k, n] of Object.entries({
    match: 3,
    seen: 64,
    marks: 16,
    parcel: 3,
    sentence: 3,
    bookmark: 2,
  }))
    if (limit(raw[k], n)) s[k] = raw[k]
  if (
    Array.isArray(raw.route) &&
    raw.route.length <= 4 &&
    new Set(raw.route).size === raw.route.length &&
    raw.route.every((i) => limit(i, 6))
  )
    s.route = raw.route.slice()
  for (const [k, n] of [
    ['pairs', 3],
    ['times', 6],
  ]) {
    const v = raw[k]
    if (!Array.isArray(v) || v.length !== s[k].length || !v.every((i) => i === -1 || limit(i, n)))
      continue
    const filled = v.filter((i) => i !== -1)
    if (new Set(filled).size === filled.length) s[k] = v.slice()
  }
  for (const k of ['dial', 'tiles'])
    if (Array.isArray(raw[k]) && raw[k].length === 4 && raw[k].every((v) => limit(v, 4)))
      s[k] = raw[k].slice()
  if (raw.mapped === true && s.tiles.every((v) => !v)) {
    s.mapped = true
    if (limit(raw.casement, 4)) s.casement = raw.casement
  }
  if (s.dial.reduce((a, b) => a + b) % 4 !== 2) s.dial = opening.slice()
  for (const k of ['x', 'y', 'r', 'wipe'])
    if (limit(raw[k], k === 'wipe' ? 256 : k === 'r' ? 4 : 3)) s[k] = raw[k]
  if (limit(raw.sample, 4)) s.sample = raw.sample
  if (Array.isArray(raw.sounds) && raw.sounds.length <= 2 && raw.sounds.every((v) => limit(v, 4)))
    s.sounds = raw.sounds.slice()
  if (
    Array.isArray(raw.lines) &&
    raw.lines.length <= 6 &&
    new Set(raw.lines).size === raw.lines.length &&
    raw.lines.every((k) => typeof k === 'string' && Object.hasOwn(typeNames, k))
  )
    s.lines = raw.lines.slice()
  const done = new Set(Array.isArray(raw.done) ? raw.done : [])
  for (const [key] of arrange) {
    if (key === 'shutter' && done.has(key) && !s.done.includes('lamp'))
      s.oldLatch = raw.edition == null || raw.oldLatch === true
    if (key === 'press' && done.has(key) && !s.done.includes('watch'))
      s.oldPrint = raw.edition == null || raw.oldPrint === true
    if (limit(raw.hint?.[key], 4)) s.hint[key] = raw.hint[key]
    if (key === 'exit' && allowed(s, key)) {
      s.key = raw.key === true
      s.unlocked = s.key && raw.unlocked === true
    }
    if (done.has(key)) record(s, key)
  }
  // Validate dependencies in canonical order, then preserve discovery order.
  const valid = new Set(s.done)
  s.done = [...done].filter((part) => valid.has(part))
  if (!s.done.includes('shutter') || s.done.includes('lamp')) s.oldLatch = false
  if (!s.done.includes('press') || s.done.includes('watch')) s.oldPrint = false
  if (passages.includes(s.station) && !allowed(s, s.station)) s.station = 'home'
  if (s.station === 'shutter' && s.done.includes('door') && !s.done.includes('lamp') && !s.oldLatch)
    s.station = 'lamp'
  if (s.done.includes('exit')) s.station = 'door'
  s.board = s.done.includes('stone') && raw.board === true
  return s
}
