import { headline, btn, icon, note, row } from './ui.js'
import { follow, pending, resume } from './inquest.js'
import { next, samples, allowed } from './rules.js'
import { signals, positions, strength } from './audio.js'
import { compose, proofLines } from './press.js'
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
function traces(s) {
  return `<div class="cylinder"><div class="picks">${positions.map((v, i) => btn('ear-' + i, (s.heard & (1 << i) ? '✓ ' : '') + v, 'reed', `aria-pressed="${s.ear === i}"`)).join('')}</div>
    <div class="sound-log">${positions
      .map((name, i) => {
        if (!(s.heard & (1 << i)))
          return `<div class="wave"><span>${name}</span><i></i><b>未听</b></div>`
        return `<div class="wave"><span>${name}</span><div class="strip">${[1, 2].map((id) => diagram(id, strength(id, i))).join('')}</div><b>${['重 · 脆', '闷 · 脆', '— · 脆'][i]}</b></div>`
      })
      .join(
        '',
      )}</div><div class="caption">蜡筒拟音 · <span>${s.muted ? '静音图示' : '试听'}</span></div></div>`
}
function wave(s) {
  const e = signals[s.sample]
  return `<div class="cylinder" aria-label="比对声源">
   <div class="reeds">${samples.map((name, i) => btn('listen-' + i, name, 'reed', `aria-pressed="${s.sample === i}"`)).join('')}</div>
   <div class="wave"><span>${positions[s.ear]}</span>${diagram(s.sample, strength(s.sample, s.ear))}<b>${strength(s.sample, s.ear) ? e.label : '听不见'}</b></div>
 </div>`
}
export function soundPanel(s, shared) {
  if (!allowed(s, 'sound')) {
    const missing = !s.done.includes('plate')
      ? 'plate'
      : !s.done.includes('survey')
        ? 'survey'
        : !s.done.includes('copy')
          ? 'copy'
          : 'stone'
    return (
      headline('留声机', '唱针卡在一道刻痕里') +
      row(
        follow(
          missing,
          { plate: '去梳妆台', survey: '去看镜子', copy: '去校样', stone: '去床头几' }[missing],
          true,
        ),
        resume(s),
      )
    )
  }
  const title = headline('留声机　／　夜展复原', '隔壁那一声')
  if (!s.needle)
    return (
      title +
      '<p>我一进来，隔壁又响了。不多不少，恰好是方才的间隔。</p><p>喇叭底下，唱针抖了一下，往后跳了一格。</p>' +
      row(btn('lift-needle', '提起唱针', 'primary'))
    )
  const player =
    traces(s) +
    row(
      btn('replay', '在' + positions[s.ear] + '落针', 'primary'),
      shared ? btn('chorus', '请同伴一起听') : '',
    )
  if (s.done.includes('sound'))
    return (
      title +
      player +
      note('cylinder', false) +
      row(
        btn('pair', '听我的配音'),
        !s.done.includes('bed') ? follow('bed', '去看床底', true) : resume(s),
      )
    )
  const prompt = `<details class="excerpt-note"><summary>再读教授和贝尔尼埃的口供</summary>${note('roll', false)}</details>`
  if (s.heard !== 7)
    return (
      title +
      '<p>唱针一抬，隔壁就静了。再放这段蜡筒，换个地方听。</p>' +
      player +
      `<p class="annotation">点地名换位置，落针记下声音。${shared ? '同伴可以分站三处，一起落针。' : ''}静音时可看波形。</p>` +
      prompt
    )
  return (
    title +
    player +
    prompt +
    '<p class="annotation">按先后还原两声。选一种声源，记下，再选下一种。点已记下的声音可划去。</p>' +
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
      btn('compare', '合起来听', 'primary'),
    )
  )
}
export function pressPanel(s, shared) {
  if (!allowed(s, 'press')) {
    return (
      headline('桑克莱尔的手记　／　付印前', '“可是，那些痕迹呢？”') +
      '<p>审判长又问了这一句。稿子还缺几页。</p>' +
      pending(s, next(s)) +
      row(resume(s), btn('book', '翻手记'))
    )
  }
  if (!s.done.includes('press')) return compose(s, shared)
  return (
    headline('庭审　／　鲁尔塔比耶', notes.print[0]) +
    (s.oldPrint ? '' : proofLines(s)) +
    note('print', false) +
    note('voices') +
    '<details class="excerpt-note"><summary>夜展记录　／　镜子与蜡筒</summary>' +
    note('field', false) +
    note('cylinder', false) +
    '</details>' +
    `<div class="keytray">${icon('key')}${s.key ? '钥匙已取走' : '清样下压着一把钥匙'}</div>` +
    row(s.key ? btn('visit-door', '去房门', 'primary') : btn('key', '取出钥匙', 'primary'))
  )
}
export function exitPanel(s, shared = false) {
  if (s.done.includes('exit'))
    return (
      headline('庭审　／　鲁尔塔比耶', notes.coda[0]) +
      note('coda', false) +
      '<div class="fin">黄屋奇案　·　第二声　完</div>' +
      row(
        btn('book', '回读手记'),
        shared ? btn('casebook', '合查簿') : btn('reset', '重玩'),
        btn('leave', '返回校园', 'primary'),
      )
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
