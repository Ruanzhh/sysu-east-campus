import { $ } from '../engine.js'
import {
  at,
  doorNames,
  landing,
  heading,
  distance,
  visible,
  lastFloor,
  tile,
  point,
  locations,
  itinerary,
  route,
} from './layout.js'
import {
  challenge,
  difficulties,
  checked,
  count,
  unlocked,
  voltage,
  isDry,
  margin,
  interactable,
  nearbyFriend,
  objective,
  maxTime,
  pump,
} from './rules.js'
import { colors } from '../room-protocol.js'
import css from './shift.css' with { type: 'text' }

const touch = matchMedia('(pointer: coarse)').matches
const pad = (n) => String(n).padStart(2, '0')
const mmss = (t) => pad(Math.floor(t / 60)) + ':' + pad(Math.floor(t % 60))
const words = (id, text) => {
  const el = $(id)
  if (el.textContent !== text) el.textContent = text
}
const digits = (map, s) =>
  map.tasks.map((n) => doorNames[n.index] + ' ' + (checked(s, n) ? n.digit : '?')).join('   ·   ')
// Original single-stroke pictograms. Keep the accessible names on each button,
// including when the controls are dimmed or the player uses the keyboard.
const paths = {
  note: 'M5 3h14v18H5zM8 3v18M11 8h5M11 12h4',
  room: 'M4 20v-1a6 6 0 0 1 12 0v1M10 4a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7M16 5a3 3 0 0 1 0 6m2 3q4 1 4 6',
  pause: 'M8 5v14M16 5v14',
  mic: 'M9 6a3 3 0 1 1 6 0v5a3 3 0 1 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v3',
  off: 'M3 3l18 18M9 5a3 3 0 0 1 6 1v5M9 9v2a3 3 0 0 0 3 3h1m-8-4v1a7 7 0 0 0 11 6m3-6v-1m-7 8v3',
  hp: 'M12 20L4 12C-1 5 7 1 12 7C17 1 25 5 20 12Z',
  air: 'M3 8h10a3 3 0 1 0-3-3M2 12h17a2 2 0 1 0-2-2m-12 6h9a2.5 2.5 0 1 1-2.5 2.5',
  eye: 'M2 12Q12 -2 22 12Q12 26 2 12ZM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  power: 'M2 7h17v10H2zM22 10v4M5 10v4m3-4v4m3-4v4',
  lamp: 'M6 3h12v5l-3 4v9H9v-9L6 8zM6 8h12M12 14v1',
  sonar: 'M12 12l7-7M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M11 12h2',
  bell: 'M6 11a6 6 0 0 1 12 0l1 4 1 2H4l1-2zM11 20h2M12 3v2M3 6L1.5 9M21 6l1.5 3',
  mark: 'M4 17L17 4l3 3L7 20H4zM15 6l3 3M10 20h10',
  drink: 'M9 3h6M10 3v4l-3 4v8q0 2 2 2h6q2 0 2-2v-8l-3-4V3M7 12h10M7 17h10',
  shock: 'M14 2L4 14h7l-1 8 10-12h-7z',
  threat: 'M12 3L2 20h20zM12 9v4M12 16v.5',
  sound: 'M4 10v4M8 6v12m4-15v18m4-14v10m4-7v4',
  run: 'M17 3a1.7 1.7 0 1 0 .01 0M5 11l3-4 6 1 3 4 4-1M14 8l-4 6 5 2-2 5M10 14l-3 4H2',
  crouch: 'M16 4a1.7 1.7 0 1 0 .01 0M6 13l5-5 3 1 2 4h5M6 13l8 1-1 6h3M6 13l3 7H4',
  hand: 'M8 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v6c0 5-3 8-7 8q-4 0-6-3l-4-6q-1-3 2-2l3 3z',
}
const icon = (name) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  paths[name] +
  '"/></svg>'
const controlButton = (key, name, label, id = '', extra = '') =>
  '<button ' +
  (id ? 'id="' + id + '" ' : '') +
  'data-shift="' +
  key +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(name) +
  extra +
  '</button>'
const instructions = [
  ['KeyF', '手电', 'F', 'lamp'],
  ['KeyQ', '听铃', 'Q', 'sonar'],
  ['KeyC', '掷铃', 'C', 'bell'],
  ['KeyE', '留箭头', 'E', 'mark'],
  ['Digit1', '凉茶', '1', 'drink'],
  ['Digit2', '电池', '2', 'power'],
]
const stats = [
  ['生命', 'hp'],
  ['体力', 'air'],
  ['清醒', 'eye'],
  ['电量', 'power'],
]
const choice = (key, text, id = '') =>
  '<button ' + (id ? 'id="' + id + '"' : '') + ' data-shift="' + key + '">' + text + '</button>'
function label(n, s, m) {
  if (!n) return ''
  switch (n.type) {
    case 'seam':
      return '穿过微光'
    case 'locker':
      return '躲进柜子'
    case 'supply':
      return '补给箱'
    case 'choice':
      return n.index ? '回头' : '前行'
    case 'gate':
      return s.level === lastFloor
        ? '登上末班车'
        : unlocked(s, m)
          ? '进入电梯'
          : s.done === 7
            ? '输入档案尾号'
            : '电梯未通电'
    case 'valve':
      return '水阀 ' + (n.index + 1)
    case 'clock':
      return '点名条'
    case 'file':
      return '档案 ' + doorNames[n.index]
  }
}
function dir(a, b) {
  const i = Math.round(((heading(a, b) - a.yaw) * 4) / Math.PI)
  return ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((i % 8) + 8) % 8]
}
// Only time-critical sounds and states get a visual cue. Puzzle solutions,
// objective text and navigation stay out of the play view.
function signal(s, m, p, a, crew, time, ghost) {
  if (ghost) return ['room', a.name, '观战']
  if (a.hp === 0) return ['hp', Math.max(0, 20 - Math.floor(a.downTime || 0)), '等待救援']
  if (p.waiting)
    return ['room', crew.filter((b) => s.people[b.seat]?.waiting).length + ' / ' + crew.length, '电梯内']
  if (p.hidden) return
  if (s.level === landing) return
  if (s.level === lastFloor) {
    if (s.at - s.born < 11) return ['run', Math.ceil(11 - s.at + s.born), '冲刺']
    if (margin(s, m, a) < 17) return ['threat', '↓', '封路潮']
    return
  }
  const h = s.hunter
  if (h.attack && h.victim === a.seat) return ['threat', dir(a, h), '攻击']
  const shock = voltage(s)
  if (shock <= 5) return ['shock', shock ? Math.ceil(shock) : '', isDry(m, a) ? '绝缘' : '放电']
  if (p.guide > s.at + 6) {
    const target = objective(s, m, a)
    const path = route(m, at(m, a), target.i)
    return ['sonar', dir(a, path.length > 1 ? point(m, path[1]) : target), '铃声']
  }
  if (h.victim === a.seat && h.mode === 'hunt')
    return [s.level === 2 ? 'eye' : 'sound', dir(a, h), '追逐']
  if (distance(a, h) < 9 && h.mode !== 'rest' && h.mode !== 'still')
    return ['sound', dir(a, h), ['脚步', '水声', '翻页'][s.level]]
  if (time < 5) return ['threat', Math.ceil(time), '即将结束']
}

function sketch(canvas, m, s, a, seen, crew) {
  const ctx = canvas.getContext('2d'),
    size = canvas.width
  const k = (size - 28) / Math.max(m.w, m.h)
  ctx.fillStyle = '#181f1d'
  ctx.fillRect(0, 0, size, size)
  ctx.save()
  ctx.translate((size - m.w * k) / 2, (size - m.h * k) / 2)
  ctx.scale(k, k)
  const dot = (i, col, r = 0.23) => {
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.arc((i % m.w) + 0.5, Math.floor(i / m.w) + 0.5, r, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const i of seen) {
    ctx.fillStyle = m.level === 1 && m.dry.has(i) ? '#ad8848' : '#506359'
    ctx.fillRect(i % m.w, Math.floor(i / m.w), 1.025, 1.025)
  }
  ctx.font = 'bold .67px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const n of m.nodes) {
    if (!seen.has(n.i)) continue
    const icon = {
      seam: '◊',
      locker: '柜',
      gate: '梯',
      file: doorNames[n.index],
      clock: '钟',
      valve: '阀',
      supply: '+',
      choice: '门',
    }[n.type]
    ctx.fillStyle = ['clock', 'file', 'valve'].includes(n.type) && checked(s, n) ? '#89a292' : '#ffe2a1'
    ctx.fillText(icon, (n.i % m.w) + 0.5, Math.floor(n.i / m.w) + 0.56)
  }
  for (const item of s.marks) {
    ctx.save()
    ctx.translate((item.i % m.w) + 0.5, Math.floor(item.i / m.w) + 0.5)
    ctx.rotate(item.yaw)
    ctx.fillStyle = colors[item.seat]
    ctx.fillText('↑', 0, 0)
    ctx.restore()
  }
  for (const b of crew) if (b.hp === 0) dot(at(m, b), '#ff725e', 0.43)
  ctx.translate(a.x / tile + 0.5, a.z / tile + 0.5)
  ctx.rotate(a.yaw)
  ctx.fillStyle = '#faf6e7'
  ctx.beginPath()
  ctx.moveTo(0, -0.62)
  ctx.lineTo(0.38, 0.34)
  ctx.lineTo(0, 0.17)
  ctx.lineTo(-0.38, 0.34)
  ctx.fill()
  ctx.restore()
}
export function headsUp(action, control, turn) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const root = document.createElement('section')
  root.id = 'shift'
  root.hidden = true
  root.innerHTML = `<div id="shiftLook"></div><div id="shiftVignette"></div>
  <div id="shiftPlay">
    <div class="sTop">
      <span id="shiftStage" class="sReader" role="status"></span>
      <strong id="shiftTime"></strong>
      <div class="sHead">
        ${controlButton('Tab', 'note', '手记 · Tab', 'shiftTab')}
        ${controlButton('KeyP', 'pause', '暂停 · P', 'shiftP')}
        ${controlButton('KeyJ', 'room', '房间 · J', 'shiftRoom')}
        <div id="shiftRadio" hidden>
          ${controlButton('voice', 'off', '开启近讲', 'shiftVoice')}
          <button id="shiftSay" hidden aria-keyshortcuts="T" title="按住说话，松开停止"></button>
          <span id="shiftSpeaker" hidden></span>
        </div>
      </div>
    </div>
    <div id="shiftMeters">${stats.map(([name, glyph], i) => '<div title="' + name + '"><span class="sReader">' + name + '</span>' + icon(glyph) + '<i><b id="sBar' + i + '"></b></i><em class="sReader" id="sVal' + i + '"></em></div>').join('')}</div>
    <div id="shiftAim"></div>
    <div id="shiftWarning" role="status" hidden></div>
    <div id="shiftHint" role="status"></div>
    <div id="shiftAction"><button data-shift="KeyR" id="shiftUse"></button></div>
    <div id="shiftItems">${instructions.map(([k, name, shortcut, glyph]) => controlButton(k, glyph, name + ' · ' + shortcut, '', '<small></small>')).join('')}</div>
    <div id="shiftPad"><i></i></div>
    <div id="shiftTouch">${controlButton('sprint', 'run', '冲刺')}${controlButton('crouch', 'crouch', '蹲行')}${controlButton('KeyR', 'hand', '调查')}</div>
  </div>
  <div id="shiftLayer" hidden></div>`
  document.body.append(root)
  const layer = $('shiftLayer')
  const seen = new Set()
  let gear = '',
    gearUntil = 0,
    panel = '',
    index = -1,
    notice = '',
    until = 0,
    puzzle,
    drag,
    stick
  const captured = (e, element) => {
    e.preventDefault()
    element.setPointerCapture(e.pointerId)
    return { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  const look = $('shiftLook'),
    pad = $('shiftPad')
  look.onpointerdown = (e) => {
    drag = captured(e, look)
  }
  look.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return
    turn(e.clientX - drag.x, e.clientY - drag.y, e.pointerType !== 'mouse')
    drag.x = e.clientX
    drag.y = e.clientY
  }
  look.onlostpointercapture = () => {
    drag = null
  }
  pad.onpointerdown = (e) => {
    stick = captured(e, pad)
    pad.onpointermove(e)
  }
  pad.onpointermove = (e) => {
    if (e.pointerId !== stick?.id) return
    const b = pad.getBoundingClientRect(),
      r = b.width * 0.38
    const x = e.clientX - b.left - b.width / 2,
      y = e.clientY - b.top - b.height / 2
    const d = Math.max(1, Math.hypot(x, y) / r)
    pad.firstElementChild.style.transform = 'translate(' + x / d + 'px,' + y / d + 'px)'
    control(x / r / d, -y / r / d)
  }
  pad.onlostpointercapture = () => {
    stick = null
    pad.firstElementChild.style.transform = ''
    control(0, 0)
  }
  const mic = $('shiftSay')
  let finger
  mic.onpointerdown = (e) => {
    if (e.button !== 0 || finger !== undefined) return
    finger = captured(e, mic).id
    action('KeyT')
  }
  mic.onpointerup =
    mic.onpointercancel =
    mic.onlostpointercapture =
      (e) => {
        if (finger !== e.pointerId) return
        finger = undefined
        action('releaseT')
      }
  mic.oncontextmenu = (e) => e.preventDefault()
  function consent() {
    open(
      'voice',
      `<article><small>好友直连　 /　仅本局有效</small>
      <h2>近距离语音</h2>
      <p>双方开启并直连，18 米内能听见彼此，隔墙 8 米。说话会引来追逐者。</p>
      <p>${touch ? '按住说话按钮' : '按住 T 键或说话按钮'}才请求麦克风，松开即停。游戏不录音，服务器不转发语音。可随时关闭。</p>
      <div class="sMenu">${choice('agree', '同意并开启', 'shiftConsent')}${choice('close', '保持关闭')}</div></article>`,
    )
  }
  function talk(show, radio) {
    $('shiftRadio').hidden = !show
    if (!show) return
    const button = $('shiftVoice')
    const title = radio.enabled ? '关闭近讲' : '开启近讲'
    if (button.title !== title) {
      button.title = title
      button.setAttribute('aria-label', title)
      button.classList.toggle('live', radio.enabled)
      button.innerHTML = icon(radio.enabled ? 'mic' : 'off')
    }
    mic.hidden = !radio.enabled
    const speakers = radio.speakers()
    $('shiftSpeaker').hidden = !speakers
    if (speakers) words('shiftSpeaker', speakers)
    if (radio.enabled) {
      words('shiftSay', radio.label(touch))
      mic.classList.toggle('on', radio.pressed)
    }
  }
  root.onclick = (e) => {
    const key = e.target.closest('[data-shift]')?.dataset.shift
    if (key) action(key)
  }
  function say(value, t, seconds = 1.7) {
    notice = value
    until = t + seconds
  }
  function open(type, html) {
    drag = null
    stick = null
    pad.onlostpointercapture()
    panel = type
    layer.hidden = !type
    layer.className = 's' + type
    layer.innerHTML = html || ''
    const intro = ['title', 'result'].includes(type)
    $('shiftPlay').hidden = intro
    root.classList.toggle('sModal', !!type)
    root.classList.toggle('sIntro', intro)
    if (type && type !== 'puzzle') puzzle = null
  }
  function reset() {
    index = -1
    gear = ''
    gearUntil = 0
    seen.clear()
    notice = ''
    until = 0
    open('')
  }
  function setDifficulty(index) {
    const d = difficulties[index]
    words('shiftPace', '难度　' + d.name + '　⇄')
    $('shiftPace').title = d.hint
    words('shiftPaceInfo', ['可补时', '分层存档', '单人不存档'][index])
  }
  function title(record, onlineAvailable) {
    const at = record.save,
      cleared = record.unlocked || 0
    open(
      'title',
      `<article class="sCover"><div class="sSub">东 校 异 闻 录　 /　 02:17</div>
      <h1>错层</h1>
      <div class="sPace">${choice('difficulty', '', 'shiftPace')}<small id="shiftPaceInfo"></small></div>
      <div class="sMenu">
      ${at ? choice('continue', '继续' + challenge(at).name + '　·　' + locations[at.level].title, 'shiftContinue') : ''}
      ${choice('start', '单人进入　↗', 'shiftStart')}
      ${cleared ? choice('practice', '分层练习　·　' + cleared + ' / ' + itinerary.length, 'shiftPractice') : ''}
      ${onlineAvailable ? choice('online', '好友联机　·　1–6 人', 'shiftOnline') : ''}
      ${choice('exit', '返回校园', 'shiftBack')}</div>
      <small>${touch ? '点手掌互动　·　书本查看手记' : 'R 互动　·　Tab 手记'}　/　20 分钟${record.endings ? '　·　结局 ' + (record.endings === 3 ? 2 : 1) + '/2' : ''}</small>
      </article>`,
    )
    setDifficulty(record.difficulty)
  }
  function practice(record) {
    open(
      'practice',
      '<article><small>重访已完成的区域</small><h2>分层练习</h2><p>使用新布局，练习不影响整局存档。</p><div class="sMenu">' +
        itinerary
          .slice(0, record.unlocked)
          .map((i) => choice('practice' + i, locations[i].number + '　' + locations[i].title))
          .join('') +
        choice('home', '返回') +
        '</div></article>',
    )
  }
  function result(s, won, why, practice) {
    const together = s.archive === 7
    const desc = practice ? '练习完成' : together ? '多出的一张票' : '末班车'
    const copy = practice
      ? '路线已走通。'
      : together
        ? '司机接过校卡，多撕了一张票。后排的空座上传来一声「何迟，到！」'
        : '车门合上了。司机问你有没有捡到一张校卡，后视镜里还有一张空座。'
    open(
      'result',
      `<article class="sCover"><div class="sSub">东 校 异 闻 录　/　${mmss(s.at)}　 ·　${locations[s.level].title}</div>
      <h2>${won ? desc : '仍在错层'}</h2><p>${won ? copy : why + '。' + locations[s.level].rule}</p>
      <div class="sMenu">${!won || practice ? choice('retry', practice ? '重试本层' : s.difficulty === 2 ? '从公教楼重新开始' : '从本层入口重试', 'shiftRetry') : ''}
        ${choice('home', '回到档案')}${choice('exit', '返回校园')}</div></article>`,
    )
  }

  function guide(s, m, online, practice) {
    const loc = locations[s.level]
    open(
      'guide',
      `<article>
      <div class="sStrip"><small>${challenge(s).name}　/　${online ? '计时中' : '暂停'}　<span id="sWatch"></span></small>${choice('close', '收起　×')}</div>
      <h2>${loc.number}　${loc.title}</h2>
      <div class="sSpread">
      <section><canvas id="shiftChart" width="500" height="500" aria-label="走过的路，白箭头是自己，红点是倒地队友"></canvas><div id="sReadings"></div></section>
      <section>
      <div id="shiftClues"></div>
      <div id="sPack">${instructions.map(([, name, key, glyph]) => '<div>' + icon(glyph) + '<span>' + name + '</span>' + (touch ? '' : '<kbd>' + key + '</kbd>') + '<b></b></div>').join('')}</div>
      ${online ? '<p id="shiftPeers"></p>' : ''}
      <details><summary>线索</summary><p id="shiftTask"></p><p>${loc.rule}</p><small id="sEvidence"></small></details>
      <details><summary>操作</summary>
      <p>${touch ? '拖动转身。点手掌调查、躲藏或救人。跑、蹲再点一次取消。' : 'WASD 移动，拖动转身。R 调查、躲藏或救人。Shift 冲刺，X 蹲行。'}</p>
      <p>听铃会指路，也会暴露位置。掷铃引开追逐者。粉笔留箭头，再用一次擦除。凉茶恢复清醒和生命。</p>
      ${online ? '<p>只有双方开启近讲且直连，才能按住说话。说话会暴露位置。</p>' : ''}</details>
      ${online ? choice('KeyJ', '房间') : choice('home', practice ? '退出练习' : s.difficulty === 2 ? '放弃本局' : '返回档案')}</section></div>
    </article>`,
    )
  }
  function pause() {
    open(
      'pause',
      '<article><small>单人调查　 /　暂停中</small><h2>暂时安全</h2><div class="sMenu">' +
        choice('close', touch ? '继续调查' : '继续调查　P') +
        choice('Tab', touch ? '随身手记' : '随身手记　Tab') +
        choice('home', '回到档案') +
        choice('exit', '返回校园') +
        '</div></article>',
    )
  }
  function examine(s, m, n, round) {
    const valve = n.type === 'valve'
    puzzle = { node: n, round, input: '', kind: n.type, angles: [] }
    const surface = valve
      ? '<div id="shiftDial">' +
        [1, 2, 3]
          .map(
            (i) =>
              '<div><button data-shift="Digit' +
              i +
              '" id="sDial' +
              (i - 1) +
              '"></button><span>' +
              i +
              '</span></div>',
          )
          .join('') +
        '</div>'
      : '<div class="sGlass"><div id="sOrder">' +
        m.order.map((i) => doorNames[i]).join('　 ') +
        '</div><strong id="sAnswer" aria-live="polite"></strong></div><div id="shiftNumbers">' +
        [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => choice('Digit' + i, i)).join('') +
        choice('Backspace', '⌫') +
        choice('Digit0', '0') +
        choice('Enter', '确定') +
        '</div>'
    open(
      'puzzle',
      `<article class="${valve ? 'meter' : 'keypad'}">
      <div class="sStrip"><small>${valve ? '谷河泵房　 /　水阀 0' + (n.index + 1) : '筱园　/　电梯控制'}</small><button data-shift="close" aria-label="离开">×</button></div>
      <h2 class="sReader">${valve ? '三针同时向上' : '按门牌次序输入'}</h2>
      ${surface}
      <div class="sStrip"><small id="sClock">${mmss(Math.ceil(maxTime - s.at))}</small>
        ${valve ? '' : controlButton('KeyM', 'note', '查看抄录 · M', 'sRecall') + '<span id="sSlip" hidden>' + digits(m, s) + '</span>'}
        ${choice('clear', '重置')}
      </div>
    </article>`,
    )
    input('clear')
  }
  function input(code) {
    const { node, round, kind } = puzzle
    const key = /^(Digit|Numpad)\d$/.test(code) ? Number(code.at(-1)) : -1
    if (code === 'clear') puzzle.input = ''
    if (kind === 'valve') {
      if (key > 0 && key < 4 && puzzle.input.length < 36) puzzle.input += key - 1
      const result = pump(round, node.index, puzzle.input)
      result.forEach((v, i) => {
        const el = $('sDial' + i)
        // Carry full turns so a clockwise 9 -> 12 never animates backwards.
        const old = puzzle.angles[i] ?? v
        const angle = old + ((v - (old % 4) + 5) % 4) - 1
        puzzle.angles[i] = angle
        el.style.setProperty('--turn', angle * 90 + 'deg')
        el.setAttribute('aria-label', '阀盘 ' + (i + 1) + ' · 指向' + '上右下左'[v])
        el.classList.toggle('right', !v)
      })
      if (result.every((v) => v === 0)) return { id: node.id, answer: puzzle.input }
    } else {
      if (code === 'KeyM') {
        const slip = $('sSlip')
        slip.hidden = !slip.hidden
        $('sRecall').setAttribute('aria-expanded', String(!slip.hidden))
        return
      }
      if (key >= 0 && puzzle.input.length < 3) puzzle.input += key
      if (code === 'Backspace') puzzle.input = puzzle.input.slice(0, -1)
      $('sAnswer').textContent = puzzle.input.padEnd(3, '–').split('').join('　')
      if (code === 'Enter' && puzzle.input.length === 3) return { id: node.id, answer: puzzle.input }
    }
  }

  function draw(s, m, p, a, crew, t, online, ghost, paused, practice) {
    const l = s.level,
      corner = at(m, a)
    const quiet = l === landing || l === lastFloor
    const remaining = Math.max(0, maxTime - s.at)
    if (index !== corner) {
      index = corner
      for (const i of m.cells) {
        const q = point(m, i)
        if (distance(q, a) < 8.5 && visible(m, a, q)) seen.add(i)
      }
    }
    const readings = [a.hp, p.air, p.focus, p.power]
    const suffix = [
      p.lamp ? '开' : '',
      p.guide > s.at ? Math.ceil(p.guide - s.at) : '',
      p.bells,
      '',
      p.bottles,
      p.cells,
    ]
    if (panel === 'guide') {
      words('sWatch', mmss(Math.ceil(remaining)))
      words('sReadings', stats.map(([name], i) => name + ' ' + Math.ceil(readings[i])).join('　'))
      words('shiftTask', l < lastFloor && unlocked(s, m) ? '电梯已通电' : locations[l].task)
      for (const [i, label] of suffix.entries()) {
        const el = $('sPack').children[i].lastElementChild
        if (el.textContent !== String(label)) el.textContent = label
      }
      sketch($('shiftChart'), m, s, a, seen, crew)
      const files =
        l === 2
          ? digits(m, s)
          : l === 0
            ? m.tasks.filter((n) => n.minute === 17 && checked(s, n)).length + ' / 2'
            : l === lastFloor
              ? ''
              : (l === landing ? s.done : count(s)) + ' / 2'
      const evidence = ['校卡', '背面', '座位号'].map(
        (name, i) => ((s.archive >> i) & 1 ? '✓ ' : '○ ') + name,
      )
      words('shiftClues', (files ? files + '\n' : '') + evidence.join('　'))
      words(
        'sEvidence',
        ['校卡上写着何迟。', '背面有一行字，车上少算了一人。', '末班车的空座号与校卡相同。']
          .filter((_, i) => (s.archive >> i) & 1)
          .join(' '),
      )
      if (online)
        words(
          'shiftPeers',
          crew
            .map(
              (b) =>
                b.name +
                ' ' +
                (b.hp === 0
                  ? '倒地'
                  : s.people[b.seat]?.waiting
                    ? '梯内'
                    : s.people[b.seat]?.hidden
                      ? '躲藏'
                      : s.people[b.seat]?.speech > s.at
                        ? '说话中'
                        : '同行'),
            )
            .join('　'),
        )
    }
    if (panel === 'puzzle') {
      words('sClock', mmss(Math.ceil(remaining)))
      const solved = puzzle.kind === 'gate' ? s.decoded : checked(s, puzzle.node)
      if (solved) say(puzzle.kind === 'gate' ? '已开锁' : '已校准', t)
      if (solved || ghost || !a.hp || paused || (p.hurt && p.hurt > s.at - 0.35)) open('')
    }
    const friend = nearbyFriend(m, crew, a)
    const node = interactable(s, m, p, a)
    const use = ghost
      ? '观战 ' + a.name + ' · 切换视角'
      : p.hidden
        ? '出柜'
        : p.waiting
          ? '离开电梯'
          : friend && a.kits
            ? '扶起 ' + friend.name
            : label(node, s, m)
    const action = $('shiftUse')
    action.hidden = !use || (!a.hp && !ghost)
    const target = friend && a.kits ? friend : node
    const arrow = !ghost && !p.waiting && !p.hidden && target ? dir(a, target) : ''
    words('shiftUse', (ghost || touch ? '' : 'R　') + use + (arrow && arrow !== '↑' ? '　' + arrow : ''))
    words('shiftStage', (practice ? '练习　' : '') + locations[l].number + '　 /　' + locations[l].title)
    $('shiftTime').hidden = remaining > 60
    words('shiftTime', mmss(Math.ceil(remaining)))
    $('shiftRoom').hidden = !online
    $('shiftP').hidden = online && !a.host
    root.classList.toggle(
      'sRisk',
      !p.waiting &&
        !p.hidden &&
        ((!!s.hunter?.attack && s.hunter.victim === a.seat) ||
          (p.hurt > 0 && s.at - p.hurt < 0.8) ||
          (voltage(s) === 0 && !isDry(m, a)) ||
          (l === lastFloor && s.at - s.born > 11 && margin(s, m, a) < 10)),
    )
    root.classList.toggle('sCabin', !!p.waiting)
    root.classList.toggle('sHide', !!p.hidden)
    root.classList.toggle('sDim', p.focus < 24)
    root.classList.toggle('sQuiet', quiet || !!ghost || p.waiting || !!p.hidden)
    const cue = signal(s, m, p, a, crew, remaining, ghost),
      warning = $('shiftWarning')
    warning.hidden = !cue
    if (cue) {
      const [name, value, kind] = cue
      if (warning.dataset.signal !== name) {
        warning.dataset.signal = name
        warning.innerHTML = icon(name) + '<span></span>'
      }
      if (warning.lastChild.textContent !== String(value)) warning.lastChild.textContent = value
      if (warning.getAttribute('aria-label') !== kind) warning.setAttribute('aria-label', kind)
    }
    words('shiftHint', !p.waiting && until > t ? notice : '')
    const show = [
      a.hp < 40 || (p.hurt > 0 && s.at - p.hurt < 3),
      p.air < 98,
      p.focus <= 25,
      p.lamp && p.power < 25,
    ]
    readings.forEach((v, i) => {
      const bar = $('sBar' + i)
      bar.parentNode.parentNode.hidden = (quiet && i > 0) || !show[i]
      const percent = Math.ceil(v)
      if ($('sVal' + i).textContent === String(percent)) return
      bar.style.width = percent + '%'
      bar.parentNode.classList.toggle('low', v <= 25)
      words('sVal' + i, String(percent))
    })
    const tray = $('shiftItems'),
      items = tray.children
    const next = [p.taken, p.lamp, p.guide, p.bells, p.bottles, p.cells, s.markVersion].join('/')
    if (gear !== next) {
      if (gear) gearUntil = t + 1.8
      gear = next
    }
    tray.classList.toggle('reveal', t < gearUntil)
    for (let i = 0; i < items.length; i++) {
      const label = i === 0 ? '' : String(suffix[i])
      if (items[i].lastChild.textContent !== label) items[i].lastChild.textContent = label
    }
    items[0].classList.toggle('on', p.lamp)
  }
  return {
    root,
    open,
    reset,
    say,
    title,
    setDifficulty,
    practice,
    guide,
    examine,
    pause,
    result,
    input,
    draw,
    consent,
    talk,
    get panel() {
      return panel
    },
    touch(sprint, crouch) {
      const buttons = $('shiftTouch').children
      buttons[0].classList.toggle('on', sprint)
      buttons[1].classList.toggle('on', crouch)
    },
  }
}
