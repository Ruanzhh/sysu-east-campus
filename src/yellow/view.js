import { soundPanel, pressPanel, exitPanel } from './finale.js'
import { evidence } from './evidence.js'
import { notes, tips, sources, edition } from './text.js'
import { arrange, names, next, runes, hintFor } from './rules.js'

import { icon, tool, btn, ornament, headline, note, row } from './ui.js'
export function cover(s) {
  const [, a, b, c] = notes.intro
  return `<div class="cover">
    <div class="imprint">东校图书馆 <i></i> 推理夜展</div>
    <div class="title"><div class="fleur">${ornament}</div><h1>黄屋奇案</h1>
      <div class="subtitle">第 二 声</div></div>
    <div class="excerpt"><p>${a}</p><p>${b}<br/><em>${c}</em></p></div>
    ${row(btn('start', s.started ? (s.done.includes('exit') ? '重读结局' : '继续调查') : '推门入室', 'primary'), s.started ? btn('reset', '从头开始', 'link') : btn('more', '夜展须知', 'link'))}
    <div class="credit">勒鲁《黄屋奇案》第一章节译 <i>◆</i> 1910 年版</div>
  </div>`
}
export const bar = (s, intro, overlay, inspect) => `<header>
  ${overlay || (inspect && !s.done.includes('exit')) ? btn('back', icon('home') + (overlay ? '返回' : '环视'), 'tool') : '<span></span>'}
  <div class="tools">
  ${intro ? '' : tool('book', 'book', '手记', false) + (s.done.includes('exit') ? '' : tool('hint', 'lamp', '提示', false))}
  ${tool('mute', s.muted ? 'muted' : 'audio', s.muted ? '打开声音' : '关闭声音')}
  ${intro ? tool('leave', 'close', '返回校园') : tool('menu', 'menu', '夜展菜单')}</div></header>`

const tasks = {
  door: '你是今晚的报社校对。先取下门上的剪报。',
  bed: '核对老雅克的说法。看看铁床底下。',
  shutter: '用剪报背后的铜尺打开百叶窗。',
  plate: '梳妆台的透光板亮了。把原书图纸拼起来。',
  stone: '拿上放大镜，查看翻倒的床头几。',
  table: '把铜样的两只脚对准复原板的凹点。',
  sound: '对照证词，在比较筒里重现当晚的两声响动。',
  press: '证物收齐了。去校印台重排两行铅字。',
  exit: '抽出校印台的钥匙，打开房门。',
}
export function panorama(s) {
  const part = next(s)
  const target = part === 'table' ? 'stone' : part === 'exit' ? (s.key ? 'door' : 'press') : part
  const stations = Object.keys(names)
  return `<div class="pan" data-pan></div>
   <div class="pins">${stations.map((id) => btn('visit-' + id, `<i></i><span>${names[id]}</span>`, 'pin' + (id === target ? ' current' : ''), `data-pin="${id}" hidden`)).join('')}</div>
  <footer><div class="cue">${s.key ? '去房门口。' : tasks[part]}</div>
  <nav aria-label="走近调查">${stations.map((id) => btn('visit-' + id, icon(id) + `<span>${names[id]}</span>`, id === target ? 'current' : s.done.includes(id) ? 'seen' : '')).join('')}</nav></footer>`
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
    headline('黄铜尺  /  四联闩', '百叶窗') +
    `<p>月牙对月牙，四针托齿尖。每拨一轮，左针升、右针降，过头就绕回。</p>` +
    ruler(s) +
    row(btn('flip', '翻尺'), btn('zero', '复位'), btn('check-shutter', '推开百叶', 'primary'))
  )
}
export function station(s) {
  const id = s.station,
    done = s.done.includes(id)
  if (id === 'sound') return soundPanel(s)
  if (id === 'press') return pressPanel(s)
  if (id === 'door' && s.done.includes('press')) return exitPanel(s)
  if (id === 'door') {
    if (done)
      return (
        headline('展具  /  剪报背面', '一把黄铜尺') +
        note('gauge', false) +
        note('door') +
        row(btn('visit-shutter', '走到百叶窗', 'primary'))
      )
    return (
      headline('《晨报》  /  1892 年 10 月 26 日', notes.stub[0]) +
      note('stub', false) +
      `<div class="ink-stamp">剪 报</div>` +
      row(btn('take-door', '取下剪报与铜尺', 'primary'))
    )
  }
  if (id === 'shutter') {
    if (done)
      return (
        headline('百叶之后  /  雅克的证词', notes.seal[0]) +
        note('seal', false) +
        note('bars') +
        row(btn('visit-plate', '去梳妆台', 'primary'))
      )
    if (s.done.includes('door')) return windowPuzzle(s)
    return (
      headline('窗框  /  暗扣', '少了一把尺') +
      `<p>铜架上刻着月牙，针脚被扣死了。门上的剪报下露出一条黄铜边。</p>` +
      row(btn('visit-door', '去房门', 'primary'))
    )
  }
  return evidence(s)
}

export function leaves(s) {
  return ['memo', 'intro', ...s.done.flatMap((id) => arrange.find(([part]) => id === part).slice(1))]
}
function filed(id) {
  const chapter = sources[id]?.[0]
  const cite = chapter
    ? `<a class="chapter" href="${edition}${chapter}" target="_blank" rel="noreferrer">查看本章法文原文（联网，含剧透）</a>`
    : ''
  const plan =
    id === 'plate'
      ? `<div class="map-copy"><div class="plan-view" role="img" aria-label="第六章原书平面图"></div></div>${btn('magnify', '放大原图', '', 'aria-pressed="false"')}`
      : ''
  return `<details data-note="${id}"><summary>${notes[id][0]}</summary>${plan}${note(id, false)}${cite}</details>`
}
export function overlayPage(s, page) {
  switch (page) {
    case 'menu':
      return (
        headline('东校图书馆  /  夜展', '黄屋奇案 · 第二声') +
        note('memo', false) +
        row(btn('motion', s.soft ? '恢复镜头移动' : '减少镜头移动'), btn('more', '夜展须知')) +
        row(
          btn('reset', '从头开始'),
          btn('leave', '返回校园'),
          btn('back', s.done.includes('exit') ? '重读结局' : '继续调查', 'primary'),
        )
      )
    case 'more':
      return (
        headline('入场须知  /  单人', '推理夜展') +
        note('memo', false) +
        `<p>拖动环视，点场景上的光标或下方物件走近。手记里可翻看证据。按 Esc 退回，数字键 1–7 选物件，N 翻手记，H 看提示。</p>
   <p>进度存在这台设备的当前浏览器。轻度惊悚，涉及受伤与梦魇。声音可关，所有试音都有图示。</p>` +
        row(btn('motion', s.soft ? '恢复镜头移动' : '减少镜头移动'), btn('back', '知道了', 'primary')) +
        '<details><summary>法文原书 · 含剧透，联网查看</summary>' +
        ['I', 'III', 'VI', 'VII', 'XI', 'XXVII']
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
        headline('展外帮助  /  ' + n + ' · 3', '一张便笺') +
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
        headline('夜展  /  私人记录', '校对手记') +
        `<input type="search" maxlength="36" aria-label="检索手记" placeholder="按字词检索已收录的纸页" />
     <div class="leaves">${leaves(s).reverse().map(filed).join('')}</div>
     <p data-empty hidden>尚无相符的纸页。</p>`
      )
  }
}
