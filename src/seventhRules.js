// Completed actions form a small, joinable set. Loose pieces stay on each
// player's workbench. A friend can't erase work by submitting a stale frame.
export const GATE = 1,
  CALL = 2,
  LIGHT = 4,
  SOUND = 8,
  FOLD = 16,
  PLAY = 32,
  ROW = 64,
  BOX = 128,
  SYNC = 256,
  END = 512
export const both = LIGHT | SOUND
export const full = END * 2 - 1
export function scope(n) {
  if (!Number.isInteger(n) || n < 0 || n > full || !(n & GATE)) return 0
  let done = GATE | (n & FOLD)
  if (!(n & CALL)) return done
  done |= CALL | (n & both)
  if ((done & (both | FOLD)) !== (both | FOLD)) return done
  for (const step of [PLAY, ROW, BOX, SYNC, END]) {
    if (!(n & step)) break
    done |= step
  }
  return done
}
export function chapter(n) {
  if (!(n & GATE)) return 'stub'
  if (!(n & CALL)) return 'desk'
  if (!(n & LIGHT)) return 'lens'
  if (!(n & SOUND)) return 'tape'
  if (!(n & PLAY)) return 'shade'
  if (!(n & ROW)) return 'seats'
  if (!(n & BOX)) return 'chest'
  return n & SYNC ? 'cue' : 'mix'
}
export const places = '渡桥窗榕楼'
export function playShadows([umbrella, bird, bell]) {
  return (
    umbrella === places.indexOf('桥') &&
    bird === umbrella + 1 &&
    Math.abs(bell - bird) === 2 &&
    bell !== 0
  )
}
export function mixAligned(offset) {
  return offset === 3
}
export const symbols = '伞鸟月舟铃'
export const plate = '月鸟铃舟舟月伞鸟铃舟鸟月伞铃舟伞'
export function holes(turn) {
  return [0, 6, 13].map((i) => {
    for (let j = 0; j < turn; j++) i = (i % 4) * 4 + 3 - Math.floor(i / 4)
    return i
  })
}
export function inspectStub(n, turn, order) {
  if (n !== 6) return '铜轮空转。拨入礼堂里实际摆好的蓝椅排数。'
  if (turn !== 0) return '切角抵住铜片了。找灯箱右上角的斜口。'
  if (order.length < 3) return '还缺印记。依次按下三个孔里透出的图章。'
  if (
    order !==
    holes(0)
      .map((i) => plate[i])
      .join('')
  )
    return '印记顺序不合。看孔旁的小编号，按 Ⅰ、Ⅱ、Ⅲ 读。'
  return ''
}
export const mirrors = [11, 1, 3, 23, 20, 15, 19, 9]
export const rings = [2, 22, 17]
// Horizontal in from the left. A mirror swaps the axes and possibly
// inverts both. Terminate even for a damaged save containing a loop.
export function traceLight(mask) {
  let x = -1,
    y = 2,
    dx = 1,
    dy = 0
  const points = [[x, y]],
    lit = new Set()
  while (points.length <= 100) {
    x += dx
    y += dy
    points.push([x, y])
    if (x < 0 || y < 0 || x >= 5 || y >= 5) break
    const tile = x + y * 5,
      i = mirrors.indexOf(tile)
    if (rings.includes(tile)) lit.add(tile)
    if (i < 0) continue
    const sign = mask & (1 << i) ? 1 : -1
    ;[dx, dy] = [sign * dy, sign * dx]
  }
  return { points, lit, exit: x === 5 && y === 1, ok: x === 5 && y === 1 && lit.size === 3 }
}
export function inspectCuts(bits) {
  if (bits.includes(1)) return '有一段窗外没有雨。它属于下午的试音。'
  if (bits[0] !== 2) return '卷头没有白漆。先找原带的起点。'
  if (bits[3] !== 3) return '带尾要有红漆。还有一段没接到最后。'
  if (bits[1] !== 4 || bits[2] !== 0)
    return '接头处传来了两种不同的声音。把上一段的末尾跟下一段的开头对起来。'
  return ''
}
// Incomplete rows retain empty seats. Dragging a placed tag to an
// occupied chair trades the tags, so deduction needn't start at seat 01.
export function placeTag(line, tag, index) {
  if (tag !== '_' && !symbols.includes(tag)) return line
  const chairs = [...line.padEnd(5, '_')]
  const from = tag === '_' ? -1 : chairs.indexOf(tag)
  const dest = index ?? chairs.indexOf('_')
  if (!Number.isInteger(dest) || dest < 0 || dest > 4 || (index == null && from >= 0)) return line
  if (from >= 0) chairs[from] = chairs[dest]
  chairs[dest] = tag
  return chairs.join('').replace(/_+$/, '')
}
export function correctRow(line) {
  if (line.length !== 5 || ![...symbols].every((s) => line.includes(s))) return false
  const at = (s) => line.indexOf(s)
  return at('舟') === 0 && at('鸟') === 3 && at('月') * 2 === at('舟') + at('伞') && at('铃') < at('月')
}
export function fresh() {
  return {
    done: 0,
    lightRule: false,
    paper: false,
    unlocked: false,
    soft: false,
    lit: false,
    muted: false,
    rows: 1,
    turn: 2,
    order: '',
    mask: 89,
    strip: [],
    seats: '',
    offset: 0,
    slots: 0,
    poles: [3, 0, 1],
    rain: 0,
    hints: {},
    loops: 0,
  }
}
export function restore(raw) {
  const save = fresh()
  if (!raw || typeof raw !== 'object') return save
  save.done = scope(raw.done)
  for (const key of ['paper', 'lightRule', 'soft', 'lit', 'muted', 'unlocked'])
    save[key] = raw[key] === true
  if (save.done & END) save.unlocked = true
  for (const [k, l, h] of [
    ['rows', 1, 8],
    ['turn', 0, 3],
    ['mask', 0, 255],
    ['offset', 0, 6],
    ['slots', 0, 3],
    ['rain', 0, 2],
    ['loops', 0, 999],
  ]) {
    if (Number.isInteger(raw[k]) && raw[k] >= l && raw[k] <= h) save[k] = raw[k]
  }
  if (typeof raw.order === 'string' && /^[月伞舟铃鸟]{0,3}$/u.test(raw.order)) save.order = raw.order
  if (typeof raw.seats === 'string' && /^[月伞舟铃鸟_]{0,5}$/u.test(raw.seats)) {
    const placed = raw.seats.replaceAll('_', '')
    if (new Set(placed).size === placed.length) save.seats = raw.seats.replace(/_+$/, '')
  }
  if (
    Array.isArray(raw.strip) &&
    raw.strip.length <= 4 &&
    new Set(raw.strip).size === raw.strip.length &&
    raw.strip.every((n) => Number.isInteger(n) && n >= 0 && n <= 4)
  )
    save.strip = raw.strip
  if (
    Array.isArray(raw.poles) &&
    raw.poles.length === 3 &&
    raw.poles.every((n) => Number.isInteger(n) && n >= 0 && n <= 4)
  )
    save.poles = raw.poles
  if (!(save.done & BOX)) save.rain = 0
  save.slots &= (save.done & LIGHT ? 1 : 0) | (save.done & SOUND ? 2 : 0)
  for (const key of ['stub', 'desk', 'bird', 'lens', 'tape', 'shade', 'seats', 'chest', 'mix', 'cue']) {
    const n = raw.hints?.[key]
    if ([1, 2, 3].includes(n)) save.hints[key] = n
  }
  return save
}
