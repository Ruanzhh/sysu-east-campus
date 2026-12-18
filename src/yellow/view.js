import { soundPanel, pressPanel, exitPanel } from './finale.js'
import { inquest, pending, recollections } from './inquest.js'
import { evidence } from './evidence.js'
import { fieldPanel, copyPanel } from './fieldwork.js'
import { liveLabel, teamPanel, marginalia } from './cooperate.js'
import { notes, tips, sources, edition, questions } from './text.js'
import {
  arrange,
  names,
  next,
  runes,
  hintFor,
  location,
  passages,
  files,
  supplement,
  atEnding,
} from './rules.js'

import { icon, tool, btn, ornament, headline, note, row } from './ui.js'
export function cover(s, online, connected) {
  const [, a, b, c] = notes.intro
  const remaining = supplement(s)
  return `<div class="cover">
    <div class="imprint">格朗迪埃别馆 <i></i> 一八九二年十月</div>
    <div class="title"><div class="fleur">${ornament}</div><h1>黄屋奇案</h1>
      <div class="subtitle">第 二 声</div></div>
    <div class="excerpt"><p>${a}</p><p>${b}<br/><em>${c}</em></p></div>
    ${row(btn('start', s.started ? (s.done.includes('exit') ? '重读结局' : '继续调查') : '推门入室', 'primary'), remaining ? btn('visit-' + remaining, '补查新卷', 'link') : s.started ? btn('reset', '从头开始', 'link') : btn('more', '卷首说明', 'link'))}
    ${online ? `<div class="invitation">${btn(connected ? 'join' : 'invite', connected ? '同游合查' : '邀请好友合查', 'join-case')}<small>${connected ? '另立房间卷，不动单人存档。' : '建房后，和朋友各自按 Y 入场。'}</small></div>` : ''}
    <div class="credit">加斯通·勒鲁《黄屋奇案》 <i>◆</i> 1910 年版</div>
  </div>`
}
export const bar = (s, intro, overlay, inspect, desk) => `<header>
  ${overlay || (inspect && !atEnding(s)) ? btn('back', icon('home') + (overlay ? '返回' : s.done.includes('exit') ? '结局' : '环视'), 'tool') : '<span></span>'}
  <div class="tools">
  ${desk ? btn('casebook', liveLabel(desk), 'tool team-badge', 'aria-label="合查簿"') : ''}
  ${intro ? '' : tool('book', 'book', '手记', false) + (atEnding(s) ? '' : tool('hint', 'lamp', '提示', false))}
  ${tool('mute', s.muted ? 'muted' : 'audio', s.muted ? '打开声音' : '关闭声音')}
  ${intro ? tool('leave', 'close', '返回校园') : tool('menu', 'menu', '菜单')}</div></header>`

const tasks = {
  door: '房门上钉着一张十月二十六日的《晨报》。',
  bed: '“你们一进屋，就看了床底下么？”',
  lamp: '雅克要推开百叶。鲁尔塔比耶拦住他，“等一等！”',
  shutter: '“够了！您可以打开百叶窗了。”',
  plate: '鲁尔塔比耶画的图摊在梳妆台上。',
  trail: '“你怎么知道他上池塘那儿去了？”',
  dust: '盥洗室门槛上，法官也跪了下来。',
  stone: '床头几翻倒了。大理石上有一点红。',
  table: '假使把这张小几放回床边呢？',
  proof: '“可是，那些痕迹呢？”',
  sound: '“法官先生，我们只听见第二声。”',
  survey: '镜子里，门旁多了一只手。',
  copy: '排字房一直等着那条夜讯。',
  watch: '父女俩从园子回来，一同进的门么？',
  press: '《晨报》上的两声枪响，还能照原样印么？',
  exit: '一把钥匙滑到了清样底下。',
}
export function panorama(s) {
  const part = next(s)
  const target = location(s, part)
  const action = (id) => 'visit-' + (target === id && files[part] ? part : id)
  const stations = Object.keys(names)
  return `<div class="pan" data-pan></div>
   <div class="pins">${stations.map((id) => btn(action(id), `<i></i><span>${names[id]}</span>`, 'pin' + (id === target ? ' current' : ''), `data-pin="${id}" hidden`)).join('')}</div>
  <footer><div class="cue">${s.key ? '钥匙在手。门还关着。' : tasks[part]}</div>
  <nav aria-label="走近调查">${stations.map((id) => btn(action(id), icon(id) + `<span>${names[id]}</span>`, id === target ? 'current' : s.done.includes(id) ? 'seen' : '')).join('')}</nav></footer>`
}

const roman = ['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ']
function ruler(s) {
  const faces = s.flipped ? runes : runes.slice().reverse()
  return `<div class="ruler" aria-label="月牙黄铜尺">
   <div class="rail"><i>☾</i><span style="left:${s.flipped ? 'auto' : '3px'}">☾</span></div>
   <div class="tines">${s.dial
     .map((v, i) => {
       const good = v === faces[i] && s.flipped
       return `<div class="tine ${good ? 'fit' : ''}">
     <div class="teeth" style="height:${(3 - faces[i]) * 22 + 12}px"><b>${roman[faces[i]]}</b></div>
     <div class="needle" style="height:${v * 22 + 26}px"><b>${roman[v]}</b></div></div>`
     })
     .join('')}</div>
   <div class="wheels">${['左', '中', '右'].map((n, i) => btn('dial-' + i, icon('turn') + n + '轮', 'gear', `aria-label="${n}轮，左升右降"`)).join('')}</div>
   </div>`
}
export function windowPuzzle(s) {
  return (
    headline('窗框内侧', '百叶窗') +
    `<p>两道月牙合在一头，四根铜针正好能托住尺齿。转一只轮，左针升，右针降。</p>` +
    ruler(s) +
    row(btn('flip', '翻尺'), btn('zero', '复位'), btn('check-shutter', '推开百叶', 'primary'))
  )
}
export function station(s, desk) {
  const shared = desk && !desk.offline
  const id = s.station,
    done = s.done.includes(id)
  if (id === 'survey') return fieldPanel(s)
  if (id === 'copy') return copyPanel(s)
  if (passages.includes(id)) return inquest(s)
  if (id === 'sound') return soundPanel(s, shared)
  if (id === 'press') return pressPanel(s, shared)
  if (id === 'door' && s.done.includes('press')) return exitPanel(s, !!desk)
  if (id === 'door') {
    if (done)
      return (
        headline('斯唐热松教授　／　笔录', notes.door[0]) +
        note('door', false) +
        '<details><summary>剪报背后的铜尺</summary>' +
        note('gauge', false) +
        '</details>' +
        row(btn('visit-shutter', s.done.includes('lamp') ? '走到窗前' : '跟雅克到窗边去', 'primary'))
      )
    return (
      headline('《晨报》  /  1892 年 10 月 26 日', notes.stub[0]) +
      note('stub', false) +
      `<div class="ink-stamp">剪 报</div>
       <div class="first-proof"><b>待校　·　夜讯</b>十二点半，黄屋里传出两声枪响。<small>排字房留条　这句话，烦请再核一遍。</small></div>` +
      row(btn('take-door', '揭下剪报', 'primary'))
    )
  }
  if (id === 'shutter') {
    if (done)
      return (
        headline('雅克　／　《晨报》', notes.seal[0]) +
        note('seal', false) +
        note('bars') +
        row(btn('visit-plate', '去梳妆台', 'primary'))
      )
    if (s.done.includes('door')) return windowPuzzle(s)
    return (
      headline('百叶窗内侧', '一弯月牙') +
      `<p>铜架上刻着一弯月牙。门上那张剪报底下也露出一弯来。</p>` +
      row(btn('visit-door', '去房门', 'primary'))
    )
  }
  return evidence(s)
}

export function leaves(s) {
  return ['memo', 'intro', ...s.done.flatMap((id) => arrange.find(([part]) => id === part).slice(1))]
}
function filed(id, desk) {
  const chapter = sources[id]?.[0]
  const focus = Object.keys(recollections).find((k) => recollections[k] === id)
  const question =
    focus && !notes[id].includes(questions[focus][1])
      ? '<p class="asked">' + questions[focus][1] + '</p>'
      : ''
  const cite = chapter
    ? `<a class="chapter" href="${edition}${chapter}" target="_blank" rel="noreferrer">查看本章法文原文（联网，含剧透）</a>`
    : ''
  const plan =
    id === 'plate'
      ? `<div class="map-copy"><div class="plan-view" role="img" aria-label="第六章原书平面图"></div></div>${btn('magnify', '放大原图', '', 'aria-pressed="false"')}`
      : ''
  return `<details data-note="${id}" ${focus ? 'data-inquiry="' + focus + '"' : ''}><summary>${notes[id][0]}</summary>${plan}${question}${note(id, false)}${cite}${marginalia(desk, id)}</details>`
}
export function overlayPage(s, page, desk) {
  switch (page) {
    case 'casebook':
      return teamPanel(desk, s)
    case 'leaving':
      return (
        headline('同游合查', '还有记录没有送到') +
        '<p>离开会丢弃尚未送达的操作，已经入卷的内容仍留在房间。</p>' +
        row(btn('leave-now', '放弃待送记录'), btn('back', '留下', 'primary'))
      )
    case 'menu':
      return (
        headline('格朗迪埃别馆　／　十月', '黄屋奇案 · 第二声') +
        note('memo', false) +
        pending(s) +
        row(btn('motion', s.soft ? '恢复镜头移动' : '减少镜头移动'), btn('more', '卷首说明')) +
        row(
          desk ? btn('casebook', '合查簿') : btn('reset', '从头开始'),
          btn('leave', '返回校园'),
          btn('back', atEnding(s) ? '重读结局' : '继续调查', 'primary'),
        )
      )
    case 'more':
      return (
        headline('东校图书馆　／　推理夜展', '卷首说明') +
        '<p>跟随桑克莱尔重查黄屋的案子。先看门上的《晨报》。现场的言谈和案情据勒鲁一九一〇年法文版节译。说话的人也会弄错。</p><p>手记列有每页的出处。铜尺、拓片、声响、书签和印台供你动手推演。园图按书中描写绘制，别馆图取自原书。</p>' +
        `<p>拖动环视，点场景上的光标或下方物件走近。手记里可翻看证据。按 Esc 退回，数字键 1–7 选物件，N 翻手记，H 看提示。</p>
   <p>十二处谜题。单人进度存在本机，合查另立一卷。轻度惊悚，涉及受伤与梦魇。镜框、试灯和蜡筒是夜展复原装置，声音可关，试音有图示。校样与红批为改编。</p>` +
        row(btn('motion', s.soft ? '恢复镜头移动' : '减少镜头移动'), btn('back', '合上', 'primary')) +
        '<details><summary>法文原书 · 含剧透，联网查看</summary>' +
        ['I', 'III', 'VI', 'VII', 'VIII', 'IX', 'XI', 'XXVII']
          .map(
            (c) => '<a href="' + edition + c + '" target="_blank" rel="noreferrer">第 ' + c + ' 章</a>',
          )
          .join(' · ') +
        '</details>'
      )
    case 'reset':
      return (
        headline('清除本展进度', '重新入室？') +
        `<p>这会抹掉本机《第二声》的手记和机关进度。校园和旧戏票存档不受影响。</p>` +
        row(btn('back', '保留进度'), btn('restart', '清除并入室', 'primary'))
      )
    case 'hint': {
      const part = hintFor(s)
      if (!tips[part]) return headline('笔记', '已经离开了黄屋') + row(btn('book', '回读手记'))
      const n = s.hint[part] || 1
      return (
        headline('提示　／　' + n + ' · 3', files[part]?.[1] ?? '一张便笺') +
        tips[part]
          .slice(0, n)
          .map((line, i) => `<p class="hint"><b>〇${i + 1}</b> ${line}</p>`)
          .join('') +
        row(
          btn('back', '自己试试'),
          n < 3 ? btn('deeper', n === 1 ? '再给一点提示' : '揭开这一步的答案', 'primary') : '',
        )
      )
    }
    case 'book':
      return (
        headline('格朗迪埃　／　十月', '桑克莱尔的手记') +
        pending(s) +
        `<input type="search" maxlength="36" aria-label="检索手记" placeholder="按字词检索已收录的纸页" />
     <div class="leaves">${leaves(s)
       .reverse()
       .map((id) => filed(id, desk))
       .join('')}</div>
     <p data-empty hidden>尚无相符的纸页。</p>`
      )
  }
}
