import { symbols, plate, holes, END, mirrors, rings, traceLight } from './seventhRules.js'
import { scraps, cuts } from './seventhScript.js'
const paths = {
  key: 'M15 17a7 7 0 1 1 2-5l12 12-3 4-4-4-2 2-4-4 2-2Z M8 10a1 1 0 1 0 .1 0',
  月: 'M26 20A11.6 11.6 0 0 1 12 4 12.5 12.5 0 1 0 26 20ZM23 5v8m-4-4h8',
  铃: 'M5 23h22l-3-4v-6a8 8 0 0 0-16 0v6ZM13 26q3 6 6 0M16 3v2M4 14q-1-5 3-9m21 9q1-5-3-9',
  伞: 'M3 17a13 12 0 0 1 26 0q-4-4-8 0q-5-4-10 0-4-4-8 0ZM16 3v2m0 11v9c0 6 7 5 7 0M11 16q0-8 5-11 5 3 5 11',
  舟: 'M2 22h28l-6 6H8ZM16 3v19m-3-15L4 19h9Zm6-1 9 13h-9Z',
  鸟: 'M2 8l15 5L29 4l-4 11-9 8-1 6-4-9ZM4 10l10 9 11-5M16 14l-2 5',
  ticket: 'M3 7h26v6a3 3 0 0 0 0 6v6H3v-6a3 3 0 0 0 0-6ZM21 8v2m0 5v2m0 5v2M8 13h9m-9 5h6',
  close: 'M7 7l18 18M7 25 25 7',
  lamp: 'M10 22h12c0-6 4-6 4-11A10 10 0 0 0 6 11c0 5 4 5 4 11Zm2 4h8m-6 4h4',
  book: 'M16 8Q11 4 3 6v20q7-2 13 1 6-3 13-1V6Q21 4 16 8Zm0 0v19',
  audio: 'M4 12h6l7-6v20l-7-6H4Zm18-1q5 5 0 10m4-14q8 9 0 18',
  muted: 'M4 12h6l7-6v20l-7-6H4Zm18 0 7 8m-7 0 7-8',
  back: 'M14 5 3 16l11 11M4 16h24',
  rotate: 'M5 12A12 12 0 1 1 6 23M5 4v9h9',
  arrow: 'M4 16h24M18 6l10 10-10 10',
}
export function icon(key) {
  return `<svg class="act-icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`
}
export const button = (id, title, cls = '', attrs = '') =>
  `<button type="button" class="${cls}" data-act="${id}" ${attrs}>${title}</button>`
export function controls(entries) {
  return (
    '<div class="act-actions">' + entries.map(([id, t, k, a]) => button(id, t, k, a)).join('') + '</div>'
  )
}
const rainPrint = `<svg class="act-print" viewBox="0 0 300 200" aria-hidden="true">
 <defs><pattern id="drizzle" width="19" height="31" patternUnits="userSpaceOnUse" patternTransform="rotate(16)"><path d="M5 1v11M15 17v6" stroke="#323931" opacity=".56"/></pattern></defs>
 <circle cx="159" cy="90" r="76" fill="#a53f2e"/>
 <path d="M8 138h284v3H8zm22 13h237v2H30zm30 10h181v2H60zM116 77q16 10 20 2l6-8-16-15 21 9 10-7-2 9 6 4-9 1-7 9-9 8z" fill="#263630"/>
 <path d="M13 0h277v171H13z" fill="url(#drizzle)"/>
 <g fill="#192e2c"><path d="M148 41C79 48 68 100 68 100q20-13 39 0 22-16 43 0 18-16 39 0 20-13 44 0-19-53-81-59l-2-9Z"/>
 <path d="M147 89h6v51c1 13 13 12 13 1h4c0 21-25 17-23-1Z"/></g>
 <path d="M108 94q7-41 42-52-21 18-24 49m25-49q33 12 39 52m-42-50Q91 58 74 91" stroke="#d4b986" stroke-width="1.3" fill="none"/>
 <path d="M174 111h71l-3 34h-68zM177 146h6v22h-6zm54 0h6v22h-6z" fill="#a43c29"/><text x="208" y="135" font-size="19" text-anchor="middle" fill="#eee2bd" font-family="serif">07</text>
 </svg>`
export function ticket(back = false, returned = false) {
  return `<div class="act-ticket ${back ? 'reverse' : ''}">
 <div class="act-paper">
 <div class="act-imprint"><b>雨 剧 社</b><span>东校园　·　毕业公演</span></div>
 ${
   back && returned
     ? `<div class="act-pencil">${scraps.guest}</div><div class="act-rule">${icon('key')}　雨剧社　 /　排练室</div><p class="act-signatures">${scraps.signatures.map((name) => '<span>' + name + '</span>').join('')}</p>`
     : back
       ? `<div class="act-pencil">${scraps.back}</div>
 <div class="act-rule">${icon('舟')} 舟　周渡　·　音控　 /　座号 01</div>
 <p>${scraps.stub}</p>`
       : `
 <div class="act-name"><div><h2>等雨停</h2><div>WHEN THE RAIN STOPS</div></div>${rainPrint}</div>
 <div class="act-rule">六月十七日　21 : 17　　至善园 · 学生活动中心</div>`
 }
 </div><div class="act-talon"><b>存　根</b><span>排 <em>07</em></span><span>座 <em>01</em></span>${icon('舟')}<small>№ 0160617</small></div></div>`
}
export function intro(state, back, resume, saved, party) {
  return `<div class="act-intro"><div class="act-label">${state.done & END ? '六月十八日　 /　 雨后' : '东校夜场　 /　 剧场密室'}</div>
 <h1>不存在的<span>第七排</span></h1>
 <p>${state.done & END ? '昨晚那张戏票已经晒干了。背面，多了五种笔迹。' : scraps.front}</p>
 ${ticket(back, !!(state.done & END))}
 ${controls([['flip', icon('rotate') + (back ? '看正面' : '翻到背面')], ...(back || resume ? [['enter', resume ? (state.done & END ? '重返排练室' : '继续调查') : '拿票去礼堂' + icon('arrow'), 'primary']] : []), ...(state.unlocked && !(state.done & END) && !party ? [['returnBase', '去排练室']] : [])])}
 <div class="act-settings">${button('soft', state.soft ? '轻悬疑 · 已减弱惊吓' : '沉浸模式 · 含惊吓', 'plain')}${button('audio', icon(state.muted ? 'muted' : 'audio') + (state.muted ? '静音' : '音效开'), 'plain')}</div>
 <small>虚构故事　·　全程文字线索　·　${party ? '组队共用机关进度' : saved ? '自动存档' : '本次无法保存，刷新将丢失进度'}</small>
 </div>`
}
export function gate(state) {
  const { turn, rows, order } = state
  const holesAt = holes(turn)
  const items = [...plate]
    .map((s, i) => {
      const k = holesAt.indexOf(i)
      return k < 0
        ? '<div class="act-blank"></div>'
        : `<div class="act-hole">${icon(s)}<b>${['Ⅰ', 'Ⅱ', 'Ⅲ'][k]}</b></div>`
    })
    .join('')
  const stamps = [...symbols].map((s) => button('stamp-' + s, icon(s) + s, 'act-stamp')).join('')
  return `<div class="act-bench">
 <div class="act-device">
  <div class="act-label">右 幕　/　验 票 灯</div>
  <div class="act-plate">
    <div class="act-grid turn-${turn}">${items}</div>
  </div>
  ${button('rotate', icon('rotate') + '转动票根')}
 </div>
 <div class="act-instruction">
 <div class="act-label">01　/　通往后台</div>
 <h2>检票须知</h2><p>蓝椅共几排？转动铜轮，拨到你刚才看到的排数。</p>
 <div class="act-counter">${button('less', '−', '', 'aria-label="减少排数"')}<strong>0${rows}</strong>排${button('more', '＋', '', 'aria-label="增加排数"')}</div>
 <p>票根与灯箱<b>切角重合</b>，按照透光孔 Ⅰ、Ⅱ、Ⅲ 的顺序盖印。</p>
 <div class="act-stamps">${stamps}</div>
 <div class="act-proof">${[0, 1, 2].map((i) => `<span>${order[i] ? icon(order[i]) + order[i] : ['Ⅰ', 'Ⅱ', 'Ⅲ'][i]}</span>`).join('')}${button('undo', '退一印', 'plain')}</div>
 ${controls([
   ['count', '回过道看椅子'],
   ['verify', '验票', 'primary'],
 ])}
 </div>
 </div>`
}

// The symbols on the lamp and on the seat tags are the same die cuts.
export function phone(line) {
  const end = line === scraps.call.length - 1
  const keyboard = Array.from(
    { length: 10 },
    (_, i) => `<i style="--a:${-110 + 27 * i}deg"><span>${(i + 1) % 10}</span></i>`,
  ).join('')
  return `<section class="act-bench act-call">
  <div class="act-device">
   <div class="act-label">值班分机　/　07</div>
   <div class="act-dial"><div class="act-numbers">${keyboard}<b>雨 剧 社<br>分机 07</b></div></div>
   <div class="act-timeline">${scraps.call.map((_, i) => `<i class="${i <= line ? 'on' : ''}"></i>`).join('')}</div>
  </div><div class="act-instruction">
   <div class="act-label">来 电　 /　 2016 · 06 · 17</div>
   <h2>谁在听？</h2>
   <p class="act-line" aria-live="polite">${scraps.call[line]}</p>
   ${controls([...(line ? [['lastLine', '上一句']] : []), ['relisten', '重听'], [end ? 'hang' : 'nextLine', end ? '放下听筒' : '听下去', 'primary']])}
   <small>挂断后，内容会留在夹页里。</small>
  </div></section>`
}

export function optics(state) {
  const { points, lit, exit, ok } = traceLight(state.mask)
  const grid = Array.from({ length: 25 }, (_, i) => {
    const m = mirrors.indexOf(i)
    if (m >= 0) {
      const r = state.mask & (1 << m)
      return button(
        'mirror-' + m,
        '<i></i>',
        'act-mirror' + (r ? ' flipped' : ''),
        'aria-label="第' +
          (Math.floor(i / 5) + 1) +
          '行第' +
          ((i % 5) + 1) +
          '列镜片，' +
          (r ? '左上至右下' : '左下至右上') +
          '"',
      )
    }
    if (rings.includes(i))
      return '<div class="act-lensring ' + (lit.has(i) ? 'on' : '') + '"><b></b></div>'
    return '<div></div>'
  }).join('')
  const path = points.map(([x, y]) => 10 + 20 * x + ',' + (10 + 20 * y)).join(' ')
  return `<div class="act-bench">
   <div class="act-device">
   <div class="act-label">追 光 组　/　反 射 镜</div>
   <div class="act-optics">
    ${grid}
    <svg viewBox="0 0 100 100" class="act-rays" aria-hidden="true"><polyline points="${path}" fill="none" stroke="#ffd985" stroke-width="1.32"/><polyline points="${path}" fill="none" stroke="#fffae2" stroke-width=".49"/></svg>
    <i class="act-in"></i><i class="act-out ${exit ? 'active' : ''}"></i>
   </div>
   <div class="act-label" role="status">光圈　${lit.size} / 3　　 片窗　${exit ? '有光' : '暗'}</div>
   </div>
   <div class="act-instruction"><div class="act-label">02 A　/　光</div><h2>熄灭的追光</h2>
   <p>灯泡没坏，歪的是镜片。点一下铜座里的镜子，让它改变反射方向。</p>
   <p>同一束光，要穿过<b>全部三只铜环</b>，最后照进<b>右侧片窗</b>。</p>
   ${exit && !ok ? '<p>底片只亮了一角。还有铜环没亮。</p>' : ''}
   ${controls([
     ['resetLight', '复位镜片'],
     ['develop', ok ? '取出底片' : '检查片窗', ok ? 'primary' : ''],
   ])}
   </div></div>`
}
export function film(front) {
  return `<div class="act-film ${front ? '' : 'neg'}" role="img" aria-label="${front ? '座位从左到右为 01 至 05，纸鸟在左起第四张椅子' : '左起倒写的 05 到 01，纸鸟在左起第二张椅子'}">
  <div class="act-printseat">${[1, 2, 3, 4, 5].map((i) => `<div><em>${i === 4 ? icon('鸟') : ''}</em><b>0${i}</b><i></i></div>`).join('')}</div>
  <small>RAIN　 /　 IV　　 06 . 17　 ●</small></div>`
}
export function projection(front, owned) {
  return `<section class="act-bench"><div class="act-device">
 <div class="act-label">${front ? '正 面　 /　已 显 影' : '反 面　 /　乳 剂 朝 外'}</div>
 ${film(front)}${button('flipFilm', icon('rotate') + '翻转底片')}
 </div><div class="act-instruction">
 <div class="act-label">试片　　2016 / 06 / 17</div><h2>多出来的影子</h2>
 <p>${scraps.projection}</p>
 ${front ? '<p>' + scraps.etch + '</p>' : ''}
 ${controls([[owned ? 'back' : 'keepPhoto', owned ? '收起' : '取下透影片', 'primary']])}</div></section>`
}
export function deck(state, selected) {
  const current = cuts[selected]
  const strip = state.strip
  const reels = '<div class="act-reel"></div>'
  const tabs = cuts
    .map(([name], i) =>
      button(
        'cut-' + i,
        (strip.includes(i) ? '✓ ' : '') + name,
        selected === i ? 'current' : '',
        'aria-label="试听' + name + '" aria-pressed="' + (selected === i) + '"',
      ),
    )
    .join('')
  const lineup = [0, 1, 2, 3]
    .map((i) =>
      strip[i] === undefined
        ? '<span>0' + (i + 1) + '</span>'
        : button('remove-' + i, cuts[strip[i]][0] + ' ×', '', 'aria-label="取下第' + (i + 1) + '段"'),
    )
    .join('')
  return `<section class="act-bench">
 <div class="act-device">
 <div class="act-label">声 音 组　/　双 盘 开 盘 机</div>
 <div class="act-deck">${reels}${reels}<div class="act-heads"><i></i><i></i><i></i><i></i><i></i></div></div>
 <div class="act-picks">${tabs}</div>
 <div class="act-transcript" aria-live="polite"><small>试听　/　${current[0]}</small>
 <p>${current[1]}</p><p>${current[2]}</p><p>${current[3]}</p></div>
 </div><div class="act-instruction">
 <div class="act-label">02 B　/　声</div><h2>剪断的最后一分钟</h2>
 <p>${scraps.reel}</p>
 <div class="act-slot">${lineup}</div>
 <small>点带名试听，再接到末尾。点已接的片段可以取下。</small>
 ${controls([
   [
     'addCut',
     '接入「' + current[0] + '」',
     '',
     strip.includes(selected) || strip.length >= 4 ? 'disabled' : '',
   ],
   ['splice', '合带放音', 'primary'],
 ])}
 </div></section>`
}
export function restoredTape() {
  return `<section class="act-doc"><div class="act-label">晚场　/　录音抄本</div><h2>“最后一位。”</h2>
 <p class="act-line">${scraps.roll}</p>
 ${[4, 0, 3].map((i) => `<p><b>${cuts[i][0]}　</b>${cuts[i][2]}</p>`).join('')}
 <p><b>${scraps.spindle}</b></p><p><small>单独留下来的「栀」　/　${cuts[1][2]}</small></p>
 ${controls([['back', '取出纸影轴', 'primary']])}</section>`
}

// Gesture shortcuts mirror the tap controls. Delay capture until the pointer
// moves so quick taps and keyboard activation stay ordinary button clicks.
export function handleObjects(layer, board, drop) {
  let hand,
    swallow = false
  const targets = '.act-spot,.act-sockets button,.act-chair'
  function cleanup(restore = true) {
    if (!hand) return
    hand.copy?.remove()
    hand.over?.classList.remove('act-contact')
    hand.node.classList.remove('carried')
    if (restore && hand.pole != null) hand.node.style.left = hand.left
    hand = null
  }
  function begin(e) {
    if (!e.isPrimary || e.button !== 0) return
    cleanup()
    swallow = false
    const node = e.target.closest(
      '.act-puppet,.act-satchel button,.act-chair,[data-act^="tag-"],[data-act="spot-bird"]',
    )
    if (!node || node.disabled || node.dataset.act === 'item-slip') return
    if (node.matches('.act-chair') && !node.querySelector('svg')) return
    if (node.dataset.pole != null) e.preventDefault()
    hand = {
      node,
      pole: node.dataset.pole,
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      left: node.style.left,
    }
  }
  function move(e) {
    if (!hand || hand.id !== e.pointerId) return
    const { node, x, y, pole } = hand
    if (!node.isConnected) return cleanup()
    if (!hand.dragging) {
      if (Math.hypot(x - e.clientX, y - e.clientY) < 7) return
      hand.dragging = true
      board.setPointerCapture(e.pointerId)
      node.classList.add('carried')
      if (pole == null) {
        const copy = document.createElement('span')
        copy.className = 'act-carry'
        copy.setAttribute('aria-hidden', 'true')
        copy.innerHTML = node.matches('.act-chair')
          ? node.lastElementChild.innerHTML
          : node.dataset.act === 'spot-bird'
            ? icon('鸟') + '纸鸟'
            : node.innerHTML
        layer.append(copy)
        hand.copy = copy
      }
    }
    if (pole != null) {
      const box = node.parentElement.getBoundingClientRect()
      const pct = Math.max(12, Math.min(88, (100 * (e.clientX - box.left)) / box.width))
      node.style.left = pct + '%'
      hand.dest = Math.round((pct - 12) / 19)
      return
    }
    hand.copy.style.transform =
      'translate(' + e.clientX + 'px,' + e.clientY + 'px) translate(-50%, -115%)'
    hand.over?.classList.remove('act-contact')
    hand.over = document.elementFromPoint(e.clientX, e.clientY)?.closest(targets)
    hand.over?.classList.add('act-contact')
  }
  function end(e) {
    if (!hand || hand.id !== e.pointerId) return
    if (e.type === 'pointercancel' || !hand.dragging) return cleanup()
    const { node, pole, over, dest } = hand
    swallow = true
    cleanup()
    if (!node.isConnected) return
    if (pole != null) drop('pole-' + pole, dest)
    else if (over && node !== over) drop(node.dataset.act, over.dataset.act)
  }
  board.addEventListener('dragstart', (e) => {
    if (hand) e.preventDefault()
  })
  board.addEventListener('pointerdown', begin)
  board.addEventListener('pointermove', move)
  board.addEventListener('pointerup', end)
  board.addEventListener('pointercancel', end)
  board.addEventListener(
    'click',
    (e) => {
      if (swallow && e.detail) {
        e.preventDefault()
        e.stopPropagation()
      }
      swallow = false
    },
    true,
  )
  return cleanup
}
