import { headline, btn, icon, note, row } from './ui.js'
import { names, samples, typeNames, allowed } from './rules.js'
import { signals } from './audio.js'
import { notes } from './text.js'

function diagram(id, volume) {
  let path = ''
  for (let i = 0; i < 121; i++) {
    const t = i * 0.005
    let force = 0
    for (const [pitch, offset, length] of signals[id].tones) {
      if (t < offset) continue
      force += Math.exp((-5 * (t - offset)) / length) * Math.abs(Math.sin(pitch * 0.317 * i))
    }
    if (id === 2) force += 1.6 * Math.exp(-28 * t) + 0.28 * (t > 0.16 ? Math.exp(-13 * (t - 0.16)) : 0)
    const y = volume * Math.min(14.6, force * 15)
    path += `M${i * 2} ${(16 - y).toFixed(1)}v${(y * 2).toFixed(1)}`
  }
  return `<svg aria-hidden="true" viewBox="0 0 242 32"><path stroke="#a9a174" d="M0 16H242"/><path stroke="#e7cf8b" stroke-width="1.5" d="${path}"/></svg>`
}
function wave(s) {
  const e = signals[s.sample]
  return `<div class="cylinder" aria-label="夜展试音">
   <div class="reeds">${samples.map((name, i) => btn('listen-' + i, name, 'reed', `aria-pressed="${s.sample === i}"`)).join('')}</div>
   ${e.hear.map((v, i) => `<div class="wave"><span>${i ? '屋外' : '门边'}</span>${diagram(s.sample, v)}<b>${v > 0.3 ? '听见' : v ? '微弱' : '无声'}</b></div>`).join('')}
   <div class="caption">${e.label} · <span>${s.muted ? '静音图示' : '展具试音'}</span></div>
 </div>`
}
export function soundPanel(s) {
  if (!allowed(s, 'sound'))
    return headline('比较筒', '先找两处弹着点') + row(btn('visit-stone', '去床头几', 'primary'))
  if (s.done.includes('sound')) {
    const bed = s.done.includes('bed')
    return (
      headline('庭审  /  两份口供', notes.voices[0]) +
      note('voices', false) +
      row(
        btn('pair', '再听一次'),
        btn(bed ? 'visit-press' : 'visit-bed', bed ? '去校印台' : '核对床底', 'primary'),
      )
    )
  }
  return (
    headline('比较筒  /  第 XI 章', '门外的两声') +
    note('roll', false) +
    wave(s) +
    `<div class="sound-pair">${['第一声', '第二声']
      .map((l, i) =>
        s.sounds[i] === undefined
          ? `<span>${l}</span>`
          : btn('remove-' + i, samples[s.sounds[i]] + ' ×', '', `aria-label="移除${l}"`),
      )
      .join('<i></i>')}</div>` +
    row(
      btn('load', '装入' + samples[s.sample], '', s.sounds.length === 2 ? 'disabled' : ''),
      btn('compare', '复听核对', 'primary'),
    ) +
    '<div class="byline centered">点样本试听，按顺序装入。点已装样本可取下。</div>'
  )
}
function compose(s) {
  const empty = (i) => `<span class="slot">${['壹', '贰', '叁'][i % 3]}</span>`
  const line = (label, n) => `<div class="blockline"><b>${label}</b><div class="line">
 ${[n, n + 1, n + 2]
   .map((i) =>
     s.lines[i]
       ? btn('pull-' + i, typeNames[s.lines[i]], 'in-type', `aria-label="取下${typeNames[s.lines[i]]}"`)
       : empty(i),
   )
   .join('')}</div></div>`
  return (
    headline('校印台  /  两行铅字', '重排案发经过') +
    `<p>挑六枚铅字，按发生顺序排两行。点已排的字可撤下。</p>
   <div class="chase">${line('傍晚', 0)}${line('午夜起', 3)}</div>
   <div class="sorts">${Object.keys(typeNames)
     .map((id) => btn('type-' + id, typeNames[id], 'type', s.lines.includes(id) ? 'disabled' : ''))
     .join('')}</div>` +
    row(btn('clear', '退排'), btn('undo', '撤一枚'), btn('print', '压印', 'primary'))
  )
}
export function pressPanel(s) {
  if (!allowed(s, 'press')) {
    const id = s.done.includes('sound') ? 'bed' : 'sound'
    return (
      headline('校印台  /  尚缺证词', id === 'bed' ? '核对老雅克的猜测' : '核对两声响动') +
      row(btn('visit-' + id, '去' + names[id], 'primary'), btn('book', '翻手记'))
    )
  }
  if (!s.done.includes('press')) return compose(s)
  return (
    headline('已经付印  /  第 XXVII 章', notes.print[0]) +
    note('print', false) +
    `<div class="keytray">${icon('key')}${s.key ? '钥匙已取走' : '黄屋出口'}</div>` +
    row(s.key ? btn('visit-door', '去房门', 'primary') : btn('key', '取出钥匙', 'primary'))
  )
}
export function exitPanel(s) {
  if (s.done.includes('exit'))
    return (
      headline('终章  /  第 XXVII 章', notes.coda[0]) +
      note('coda', false) +
      '<div class="fin">黄屋奇案　·　全剧终</div>' +
      row(btn('book', '回读手记'), btn('reset', '重玩'), btn('leave', '返回校园', 'primary'))
    )
  if (!s.key)
    return (
      headline('门内  /  钥匙孔', '印台上还有一把钥匙') + row(btn('visit-press', '去取钥匙', 'primary'))
    )
  return (
    headline('门内  /  出口', s.unlocked ? '门闩开了' : '黄铜钥匙') +
    `<div class="lock ${s.unlocked ? 'turned' : ''}">${icon('key')}</div>` +
    row(s.unlocked ? btn('push', '推门出去', 'primary') : btn('unlock', '转动钥匙', 'primary'))
  )
}
