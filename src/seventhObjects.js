import cast from './theatre/cast.webp'
import desk from './theatre/desk.webp'
import painted from './theatre/screen.webp'
import bell from './theatre/bell.webp'
import { CALL, LIGHT, SOUND, FOLD, PLAY, ROW, BOX, SYNC, END, places, symbols } from './seventhRules.js'
import { icon, button, controls, ticket, film } from './seventhProps.js'
import { scraps, players, cuts } from './seventhScript.js'

const tag = (name) => '<div class="act-label">' + name + '</div>'
export const items = {
  slip: ['ticket', '旧戏票'],
  paper: ['鸟', '纸鸟'],
  glass: ['月', '透影片'],
  spool: ['rotate', '纸影轴'],
  key: ['key', '铜钥匙'],
  blank: ['audio', '空白带'],
}
export function inventory(s, held) {
  const n = s.done
  const list = ['slip']
  if (s.paper && !(n & FOLD)) list.push('paper')
  if (n & LIGHT && !(n & PLAY) && !(s.slots & 1)) list.push('glass')
  if (n & SOUND && !(n & PLAY) && !(s.slots & 2)) list.push('spool')
  if (n & ROW && !(n & BOX)) list.push('key')
  if (s.rain === 1) list.push('blank')
  return (
    '<div class="act-satchel"><small>随身</small>' +
    list
      .map((key) =>
        button(
          'item-' + key,
          icon(items[key][0]) + items[key][1],
          key === held ? 'current' : '',
          'aria-pressed="' + (key === held) + '"',
        ),
      )
      .join('') +
    '</div>'
  )
}
export function table(s, held, glow) {
  const n = s.done
  const spots = [
    ['line', '红电话', 17, 56, 28, 42, !(n & CALL)],
    ['box', '水纹匣', 49, 59, 33, 29, !!(n & ROW) && !(n & BOX)],
    ['umbrella', '湿伞', 91, 26, 17, 43, !!(n & BOX) && !s.rain],
    ['bird', '纸鸟', 87, 73, 20, 20, !(n & FOLD) && !s.paper],
    ['lamp', '台灯', 73, 19, 22, 35, !!s.paper && !(n & FOLD)],
    ['shadow', '纸人', 34, 19, 18, 29, false],
  ]
  const scene = spots
    .map(([id, name, x, y, w, h, active]) =>
      button(
        'spot-' + id,
        '<i></i><span>' + name + '</span>',
        'act-spot' + (active ? ' live' : ''),
        'aria-label="' +
          name +
          '" style="left:' +
          x +
          '%;top:' +
          y +
          '%;width:' +
          w +
          '%;height:' +
          h +
          '%"',
      ),
    )
    .join('')
  return `<section class="act-tableau">
 ${tag('排演室　 /　 分 机 桌')}
 <div class="act-shot ${glow ? 'reveal' : ''}"><img src="${desk}" alt="剥落的青墙下，一张堆着旧物的木桌。纸人指向灯。">${scene}</div>
 <p>${held ? '手里拿着「' + items[held][1] + '」。点一下要使用的地方。' : n & CALL ? '桌旁有水滴落地的声音。点画中的物件，或把随身物拖到画里。' : '铃声很急。墙上那只手，刚才是不是还指着别的地方？'}</p>
 ${inventory(s, held)}
 ${controls([
   ['glow', glow ? '收起标记' : '查看可调查处'],
   ['back', '离开桌边', 'primary'],
 ])}
 </section>`
}
export function boxPage(s, index) {
  const pieces = [
    `<img class="act-cast" src="${cast}" alt="五人合影，音控、拟音、舞监、追光、道具"><p>${scraps.lock}</p>`,
    '<p class="act-letter">' + scraps.seat + '</p>',
    '<p class="act-letter">' + scraps.book + '</p>',
    '<p class="act-letter">' + scraps.note + '</p>',
  ]
  const titles = ['雨停之前', '给阿渡', '最后一分钟', '交班']
  return `<section class="act-doc act-archive">
 ${tag('水纹匣　 /　 ' + (index + 1) + ' · 4')}<h2>${titles[index]}</h2>
 <div class="act-tabs">${['合影', '便条', '舞监本', '交班条'].map((name, i) => button('page-' + i, name, i === index ? 'current' : '')).join('')}</div>
 ${pieces[index]}
 ${controls([['back', '回到桌边'], ...(index === 3 ? [['closeBox', '收进夹页', 'primary']] : [['page-' + (index + 1), '翻到下一件', 'primary']])])}</section>`
}
// Open the evidence the player came to compare, not an unrelated item
// discovered later. The rest of the journal stays available underneath.
const tabs = {
  gate: ['票根'],
  shade: ['走台单', '正片', '录音'],
  seats: ['票根', '正片', '录音'],
  mix: ['约定', '时间', '录音'],
  cue: ['时间', '留夜灯', '约定'],
  echo: ['时间', '留夜灯', '约定'],
}
export function bookPage(s, from) {
  const n = s.done
  const pages = [
    ['票根　·　舟', ticket(true)],
    ...(n & CALL ? [['分机　·　乔棠', '<p>' + scraps.call.join('\n') + '</p>']] : []),
    ...(n & FOLD ? [['走台单　·　纸鸟', '<p>' + scraps.bird + '</p>']] : []),
    ...(n & LIGHT
      ? [['正片　·　追光组', film(true) + '<p>' + scraps.projection + '</p><p>' + scraps.etch + '</p>']]
      : []),
    ...(n & SOUND
      ? [
          [
            '录音　·　公演和试音',
            '<p>' +
              scraps.roll +
              '</p><p>' +
              scraps.spindle +
              '</p>' +
              [2, 4, 0, 3, 1]
                .map((i) => '<p><b>' + cuts[i][0] + '　</b>' + cuts[i].slice(1).join('　') + '</p>')
                .join(''),
          ],
        ]
      : []),
    ...(n & PLAY
      ? [['影箱　·　幕前幕后', '<p>' + scraps.lamp + '</p><p>' + scraps.reveal + '</p>']]
      : []),
    ...(n & ROW
      ? [
          [
            '座次　·　折椅',
            '<p>' +
              scraps.chair +
              '</p><p>' +
              Object.entries(players)
                .map(([sym, name], i) => '0' + (i + 1) + '　' + sym + '　' + name)
                .join('\n') +
              '</p>',
          ],
        ]
      : []),
    ...(n & BOX
      ? [
          [
            '水纹匣　·　毕业照',
            '<img class="act-cast" src="' + cast + '" alt="毕业合影"><p>' + scraps.lock + '</p>',
          ],
          ['约定　·　沈禾的纸条', '<p>' + scraps.seat + '</p>'],
          ['时间　·　舞监本', '<p>' + scraps.book + '</p>'],
          ['交班　·　周渡', '<p>' + scraps.note + '</p>'],
        ]
      : []),
    ...(s.lightRule || n & SYNC ? [['留夜灯　·　刻字', '<p>' + scraps.rule + '</p>']] : []),
    ...(s.rain === 2 ? [['雨声　·　正面', '<p>' + scraps.oldVoice + '</p>']] : []),
    ...(n & END
      ? [['谢幕　·　换票', '<p>' + scraps.ending.join('\n') + '</p><p>' + scraps.after + '</p>']]
      : []),
    ...(s.rain === 2 && n & END ? [['雨声　·　背面', '<p>' + scraps.bside + '</p>']] : []),
  ]
  const relevant = tabs[from] || []
  const rank = ([title]) => {
    const hit = relevant.indexOf(title.split('　')[0])
    return hit < 0 ? relevant.length : hit
  }
  if (relevant.length) pages.sort((a, b) => rank(a) - rank(b))
  else pages.reverse()
  return `<section class="act-doc act-journal">${tag('私 人 夹 页　 /　 ' + pages.length + ' 件')}<h2>随身的证物</h2>
 ${pages.map(([label, body], i) => `<details ${i === 0 ? 'open' : ''}><summary>${label}</summary>${body}</details>`).join('')}
 ${controls([['back', '收好夹页', 'primary']])}</section>`
}
export function shadowStage(s, held) {
  const ready = s.slots === 3
  const layer = [...'伞鸟铃']
    .map(
      (name, i) =>
        `<span data-pole="${i}" class="act-puppet pp${i}" style="left:${[12, 31, 50, 69, 88][s.poles[i]]}%">${icon(name)}</span>`,
    )
    .join('')
  const lever = [...'伞鸟铃']
    .map(
      (name, i) =>
        `<div>${button('prevPole-' + i, '‹', '', 'aria-label="' + name + '向左"')}<b>${name} · ${places[s.poles[i]]}</b>${button('nextPole-' + i, '›', '', 'aria-label="' + name + '向右"')}</div>`,
    )
    .join('')
  return `<section class="act-tableau act-shadow">
 ${tag('留夜灯　/　等雨停 · 纸影尾声')}
 <div class="act-shot ${ready ? 'lit' : ''}"><img src="${painted}" alt="台下看去，从左到右是渡口、桥、窗、榕树和高楼">
 ${ready ? layer : ''}<div class="act-places">${[...places].map((p) => '<b>' + p + '</b>').join('')}</div></div>
 ${
   ready
     ? `<div class="act-levers">${lever}</div><p>你在台下。可以直接拖动纸影，或按左右拨杆。夹页里有走台单和另外两件证物。</p>
 ${controls([
   ['book', '对照夹页'],
   ['perform', '拉起幕布', 'primary'],
 ])}`
     : `<div class="act-sockets">${button('leftSocket', s.slots & 1 ? '✓ 已装片' : '左 · 片窗')}${button('rightSocket', s.slots & 2 ? '✓ 已装轴' : '右 · 轴座')}</div><p>${scraps.lamp}</p>
 ${inventory(s, held)}<small>把随身物拖进空槽，或先点随身物再点空槽。</small>`
 }
 </section>`
}
export function seatPage(s) {
  const line = s.seats
  const chairs = Array.from({ length: 5 }, (_, i) => {
    const tag = line[i] && line[i] !== '_' ? line[i] : ''
    return button(
      'chair-' + i,
      '<b>0' + (i + 1) + '</b><i>' + (tag ? icon(tag) + tag : '　') + '</i>',
      'act-chair',
      'aria-label="第' + (i + 1) + '座，' + (tag ? tag + '，点击取下' : '空') + '"',
    )
  }).join('')
  const labels = [...symbols]
    .map((sym) => button('tag-' + sym, icon(sym) + sym, '', line.includes(sym) ? 'disabled' : ''))
    .join('')
  return `<section class="act-doc act-seating">${tag('07　/　 最 后 一 排')}<h2>留给不上台的人</h2>
 <div class="act-chairs">${chairs}</div>
 <p>拖名牌到座位，或轻点名牌依次挂上。点椅背取下，拖动可交换。票根、试片和录音都在夹页里。</p>
 <div class="act-stamps">${labels}</div>
 ${controls([
   ['book', '对照夹页'],
   ['undoSeat', '退一块'],
   ['seat', '翻开椅垫', 'primary'],
 ])}</section>`
}
const playTrack = (i, kind) => {
  const heights = [
    [4, 9, 18, 23, 17, 6, 8, 19, 12, 7],
    [7, 19, 24, 12, 16, 21, 14, 23, 12, 8],
    [22, 19, 18, 24, 13, 11, 14, 14, 6, 4],
    [22, 21, 17, 14, 12, 10, 8, 6, 4, 2],
    [4, 4, 5, 6, 4, 3, 4, 6, 4, 5],
  ][i]
  return `<span class="act-soundbit kind-${i}"><i>${heights.map((h) => '<em style="height:' + h + 'px"></em>').join('')}</i>${kind}</span>`
}
export function mixPage(s) {
  const tracks = [
    [4, 4, 4, 0, 1, 2, 4, 4, 4],
    [4, 4, 4, 4, 4, 4, 4, 3, 3],
    Array.from({ length: 9 }, (_, i) => (i >= s.offset && i < s.offset + 3 ? i - s.offset : 4)),
  ]
  const display = ['广播', '现场', '备带']
    .map(
      (name, i) =>
        `<div class="act-channel">${button('solo-' + i, '▶ ' + name)}<div>${tracks[i].map((k) => playTrack(k, ['纸', '咳', '到', '铃', ''][k])).join('')}</div></div>`,
    )
    .join('')
  return `<section class="act-doc act-mixer">
 ${tag('音 控　/　 两 份 答 到')}<h2>谁先出了声？</h2>
 <p>把下午的备带拖到与晚场广播相同的声音下方。点左侧试听，对照匣里的纸条，选择要送回舞台的那一路。</p>
 <div class="act-tracks">${display}</div>
 <div class="act-shift">${button('earlier', '−', '', 'aria-label="提前一格"')}<label>备带起点　0${s.offset + 1}<input id="actOffset" aria-label="备带起点" type="range" min="0" max="6" step="1" value="${s.offset}"></label>${button('later', '＋', '', 'aria-label="后移一格"')}</div>
 <div class="act-times"><span>预备　·　广播应答</span><span>执行　·　现场收声</span></div>
 ${controls([
   ['book', '看便条'],
   ['line-2', '送备带'],
   ['line-1', '送现场'],
 ])}</section>`
}
export function stageCall(cue) {
  const prompt = [
    '灯亮了。舞监在等你就位。',
    '【舞监】最后一位，拟音，沈禾。音控 —— 预备。',
    '【舞监】现在，执行！',
    '【现场】一声铃。帘子后面还有人，在换气。',
    '【现场】第二声铃落下。她朝你点了点头。',
  ][cue.step]
  return `<section class="act-live"><div class="act-label">终 场　/　${cue.step ? '正 在 演 出' : '待 场'}</div>
 <p aria-live="polite">${prompt}</p>
 <div class="act-livebar">${button('lampSwitch', icon('lamp') + (cue.lamp ? '留夜灯 · 亮' : '留夜灯 · 暗'), cue.lamp ? 'current' : '')}${button('switchLine', cue.line === 1 ? '现场声' : '备带声', '')}${button('push', cue.step >= 3 ? '已推声' : '推声', '', cue.step >= 3 ? 'disabled' : '')}${button('curtain', '落幕')}</div>
 ${controls(
   cue.step === 0
     ? [
         ['book', '看舞监本'],
         ['standby', '示意就位', 'primary'],
       ]
     : cue.step === 1 || cue.step === 3
       ? [['waitCue', '等下一声' + icon('arrow')]]
       : [],
 )}
 </section>`
}
export function outcome(screen, state, index, reason) {
  if (screen === 'echo')
    return `<section class="act-live act-failure">${tag('第 ' + state.loops + ' 次回声　/　21 : 17')}<h2>你也没有离场</h2><p>${scraps.ghost}</p><p><b>${reason}</b></p>
 ${controls([
   ['book', '查证物'],
   ['retry', '回到谢幕前', 'primary'],
 ])}</section>`
  if (screen === 'curtain')
    return `<section class="act-tableau act-ending">${tag('谢 幕　/　沈 禾')}<img src="${bell}" alt="掌心里的铃终于响了"><p class="act-line">${scraps.ending[index]}</p>
 ${controls([...(index ? [['lastEnd', '上一句']] : []), ['nextEnd', index === 3 ? '天亮了' : '听下去', 'primary']])}</section>`
  return `<section class="act-doc act-archive">${tag('六月十八日　 /　 留夜灯熄灭了')}<h2>${state.rain === 2 ? '雨声的背面' : '等雨停'}</h2>
 <img class="act-cast" src="${cast}" alt="那年六月，五个人一起谢幕。">
 <p>${state.rain === 2 ? scraps.bside : scraps.after}</p>
 ${state.rain === 2 ? '<p>' + scraps.after + '</p>' : ''}
 <p><b>排练室已解锁</b>　以后凭旧票随时回来。</p>
 ${controls([
   ['leave', '回校园'],
   ['base', '推开排练室', 'primary'],
 ])}</section>`
}
