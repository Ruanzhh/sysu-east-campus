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
  sound: '比较筒',
  press: '校印台',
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
  ['shutter', 'seal', 'bars'],
  ['plate', 'plate', 'lens'],
  ['stone', 'hair'],
  ['table', 'table', 'report'],
  ['sound', 'roll', 'voices'],
  ['press', 'print'],
  ['exit', 'coda'],
]
const requires = {
  shutter: ['door'],
  plate: ['shutter'],
  stone: ['plate'],
  table: ['stone'],
  sound: ['table'],
  press: ['bed', 'sound'],
  exit: ['press'],
}
export function allowed(s, part) {
  return (requires[part] ?? []).every((k) => s.done.includes(k))
}
export function next(s) {
  for (const [part] of arrange) if (!s.done.includes(part)) return part
  return 'clear'
}
// A player may have skipped the bed to follow the window lead first.
export function hintFor(s) {
  let part = s.station
  if (part === 'stone' && s.done.includes('stone')) part = 'table'
  if (part === 'door' && s.done.includes('press')) part = 'exit'
  if (part !== 'home' && !s.done.includes(part) && allowed(s, part)) return part
  return next(s)
}
export function fresh() {
  return {
    started: false,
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
  if (typeof raw.station === 'string' && Object.hasOwn(names, raw.station)) s.station = raw.station
  const limit = (v, n) => Number.isInteger(v) && v >= 0 && v < n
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
  if (s.done.includes('exit')) s.station = 'door'
  s.board = s.done.includes('stone') && raw.board === true
  return s
}
