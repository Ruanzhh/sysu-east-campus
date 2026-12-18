import { btn, headline, row } from './ui.js'
import { periods, typeNames } from './rules.js'

// Timestamps belong to the start of a line. Clips stay attached to the
// physical piece of type when it is moved up or down in the galley.
const scraps = [
  ['甲', '扶起小姐的时候，她两只手上一滴血也没有。', '双手'],
  ['乙', '沾血的那根金发粘在大理石角上。', '金发'],
]
function takeOut(s, i) {
  const [id] = s.lines.splice(i, 1)
  if (!id) return
  const [time] = s.breaks.splice(i, 1)
  if (s.breaks[i] === -1) s.breaks[i] = time
  s.clips = s.clips.map((v) => (v === id ? null : v))
}
export function typeset(s, k) {
  const [cmd, a, b] = k.split('-')
  const i = +a
  if (cmd === 'clear') {
    s.lines = []
    s.breaks = []
    s.clips = [null, null]
    s.clip = -1
  } else if (
    cmd === 'type' &&
    s.lines.length < 6 &&
    Object.hasOwn(typeNames, a) &&
    !s.lines.includes(a)
  ) {
    s.lines.push(a)
    s.breaks.push(-1)
  } else if (cmd === 'pull') {
    if (s.clip < 0) takeOut(s, i)
    else {
      const prev = s.clips.indexOf(s.lines[i])
      if (prev !== -1) s.clips[prev] = null
      if (prev !== s.clip) s.clips[s.clip] = s.lines[i]
      s.clip = -1
    }
  } else if (cmd === 'clip') {
    s.clip = s.clip === i ? -1 : i
  } else if (cmd === 'undo') takeOut(s, s.lines.length - 1)
  else if (cmd === 'move' && i > 0 && i < s.lines.length) {
    const before = s.lines[i - 1]
    s.lines[i - 1] = s.lines[i]
    s.lines[i] = before
  } else if (cmd === 'date') {
    s.breaks[i] = +b - 1
    // Repeating the current timestamp is the same as continuing the line.
    // Keep one start marker even when dates are entered out of order.
    let last = -1
    for (const [row, stamp] of s.breaks.entries()) {
      if (stamp === -1) continue
      if (stamp === last) s.breaks[row] = -1
      last = stamp
    }
  } else return false
  return true
}

export function incomplete(s) {
  if (s.lines.length !== 6) return '字盘还没排满。八枚铅字，取六枚。'
  if (s.lines.includes('window')) return '再看平面图。黄屋的窗能走人吗？'
  if (s.lines.includes('hidden')) return '破门之后，雅克把床都推开了。'
  if (s.breaks[0] < 0) return '第一行还没记下时辰。'
  if (s.clips.includes(null)) return '两张旁证还没夹齐。点一下纸条，再点它所能说明的那枚铅字。'
  return ''
}
export function rejection(s) {
  const at = (key) => s.lines.indexOf(key)
  if (at('trace') < at('palm')) return '先有手上的伤，还是先有墙上的血？'
  if (at('left') < at('trace')) return '人已经出去了。手指怎么还在摸索着找锁？'
  if (at('bolt') < at('left')) return '门闩插好以后，他凭什么从门口出去？'
  if (at('fall') < at('bolt')) return '雅克先听见落闩，还是先听见家具翻倒？'
  if (at('ceiling') < at('fall')) return '听一遍教授的口供。先是闷响，还是脆响？'
  if (s.breaks[0] !== 1) return '哪一刻，父亲让守林人留住了？'
  if (s.breaks[1] !== -1 || s.breaks[2] !== -1) return '手指从墙上一直拖向门锁。中间隔得下这么久么？'
  if (s.breaks[3] !== 3) return '小姐说「晚安」那一句，你打算放在什么地方？'
  if (s.breaks[4] !== -1 || s.breaks[5] !== -1) return '听蜡筒。门闩落下以后，钟又报了几回时？'
  if (s.clips[0] !== 'trace') return '她的手干干净净。哪一处血迹就不能算在她头上？'
  return '那根头发粘在哪里？看看床脚的羊骨，再看看大理石。'
}

export function proofLines(s) {
  return `<ol class="read-proof">${s.lines
    .map((id, i) => {
      const clip = s.clips.indexOf(id)
      return `<li class="${s.breaks[i] !== -1 ? 'paragraph' : ''}"><small>${periods[s.breaks[i]] ?? '接上'}</small>
     <b>${typeNames[id]}</b><em>${clip === -1 ? '' : scraps[clip][2]}</em></li>`
    })
    .join('')}</ol>`
}
export function compose(s, shared = false) {
  const places = s.lines
    .map((id, i) => {
      const clip = s.clips.indexOf(id),
        date = s.breaks[i]
      const action = s.clip < 0 ? '取下' : '夹在'
      return `<div class="galley-row ${date !== -1 ? 'paragraph' : ''}">
    <select aria-label="第${i + 1}枚铅字的时辰" data-time="${i}">
    ${[i ? '接上文' : '定时辰', ...periods].map((p, j) => `<option value="${j}" ${j - 1 === date ? 'selected' : ''}>${p}</option>`).join('')}
    </select>
    ${btn('pull-' + i, typeNames[id] + (clip < 0 ? '' : `<b>${scraps[clip][0]}</b>`), 'in-type', `aria-label="${action}${typeNames[id]}${clip < 0 ? '' : '，已夹' + scraps[clip][2]}"`)}
    ${i ? btn('move-' + i, '↑', 'shift', `aria-label="上移${typeNames[id]}"`) : '<span></span>'}
   </div>`
    })
    .join('')
  return (
    headline('桑克莱尔的手记　／　付印前', '重排夜讯') +
    `<p class="annotation">取六枚铅字。时辰有变，就从那一枚另起一段。相同时辰自动接上文。点字取下，按 ↑ 调换。</p>
 <div class="sorts">${Object.keys(typeNames)
   .map((id) =>
     btn(
       'type-' + id,
       typeNames[id],
       'type',
       s.lines.includes(id) || s.lines.length === 6 ? 'disabled' : '',
     ),
   )
   .join('')}</div>
 <div class="galley ${s.clip !== -1 ? 'attaching' : ''}">${places}${s.lines.length < 6 ? `<div class="space">尚缺${6 - s.lines.length}枚</div>` : ''}</div>
 <p class="annotation">${s.clip === -1 ? '选一条旁证，夹到它能印证的铅字上。' : '点铅字夹上旁证，或再点纸条放回。'}</p>
 ${scraps.map(([tag, line], i) => btn('clip-' + i, `<b>${tag}</b><span>${line}</span><small>${typeNames[s.clips[i]] ?? '待夹'}</small>`, 'paperclip', `aria-pressed="${s.clip === i}"`)).join('')}` +
    row(
      btn('clear', '退排'),
      btn('undo', '撤一枚'),
      btn('print', shared ? '交同伴会签' : '压印', 'primary'),
    )
  )
}
