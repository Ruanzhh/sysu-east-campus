import { headline, btn, icon, note, row } from './ui.js'
import { follow, pending, resume } from './inquest.js'
import { next, samples, typeNames, allowed } from './rules.js'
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
  return `<div class="cylinder" aria-label="门里门外">
   <div class="reeds">${samples.map((name, i) => btn('listen-' + i, name, 'reed', `aria-pressed="${s.sample === i}"`)).join('')}</div>
   ${e.hear.map((v, i) => `<div class="wave"><span>${i ? '屋外' : '门边'}</span>${diagram(s.sample, v)}<b>${v > 0.3 ? '听见' : v ? '微弱' : '无声'}</b></div>`).join('')}
   <div class="caption">${e.label} · <span>${s.muted ? '静音图示' : '试听'}</span></div>
 </div>`
}
export function soundPanel(s) {
  if (!allowed(s, 'sound'))
    return (
      headline('留声机', '那两颗子弹，落在什么地方？') + row(btn('visit-stone', '去床头几', 'primary'))
    )
  if (s.done.includes('sound')) {
    const bed = s.done.includes('bed')
    return (
      headline('庭审  /  两份口供', notes.voices[0]) +
      note('voices', false) +
      row(btn('pair', '再听一次'), bed ? resume(s) : follow('bed', '去看床底', true))
    )
  }
  return (
    headline('书记员笔录　／　贝尔尼埃与教授', '门外的两声') +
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
      btn('load', '记下' + samples[s.sample], '', s.sounds.length === 2 ? 'disabled' : ''),
      btn('compare', '一起听听', 'primary'),
    ) +
    '<div class="byline centered">逐一试听，按先后记下两声。点已记下的声音可划去。</div>'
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
    headline('桑克莱尔的手记　／　付印前', '相隔几小时的两幕') +
    `<p>“我只得把这桩案子分成前后两幕。两幕之间，隔了好几个钟头。”</p><p class="annotation">照先后拣六枚铅字，每行三枚。点排好的字可以取下。</p>
   <div class="chase">${line('傍晚', 0)}${line('午夜起', 3)}</div>
   <div class="sorts">${Object.keys(typeNames)
     .map((id) => btn('type-' + id, typeNames[id], 'type', s.lines.includes(id) ? 'disabled' : ''))
     .join('')}</div>` +
    row(btn('clear', '退排'), btn('undo', '撤一枚'), btn('print', '压印', 'primary'))
  )
}
export function pressPanel(s) {
  if (!allowed(s, 'press')) {
    return (
      headline('桑克莱尔的手记　／　付印前', '“可是，那些痕迹呢？”') +
      '<p>审判长又问了这一句。稿子还缺几页。</p>' +
      pending(s, next(s)) +
      row(resume(s), btn('book', '翻手记'))
    )
  }
  if (!s.done.includes('press')) return compose(s)
  return (
    headline('庭审　／　鲁尔塔比耶', notes.print[0]) +
    note('print', false) +
    `<div class="keytray">${icon('key')}${s.key ? '钥匙已取走' : '清样下压着一把钥匙'}</div>` +
    row(s.key ? btn('visit-door', '去房门', 'primary') : btn('key', '取出钥匙', 'primary'))
  )
}
export function exitPanel(s) {
  if (s.done.includes('exit'))
    return (
      headline('庭审　／　鲁尔塔比耶', notes.coda[0]) +
      note('coda', false) +
      '<div class="fin">黄屋奇案　·　第二声　完</div>' +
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
