import { headline, btn, icon, note, row } from './ui.js'
import { follow, resume } from './inquest.js'
import { names, allowed } from './rules.js'
import { notes } from './text.js'

const waitFor = (id, reason, goal) =>
  headline('卧室  /  ' + names[id], reason) +
  row(btn('visit-' + goal, '去' + names[goal], 'primary'), btn('back', '环视房间'))
const excerpt = (id) =>
  `<details class="excerpt-note"><summary>${notes[id][0]}</summary>${note(id, false)}</details>`
function bed(s) {
  if (s.done.includes('bed')) {
    return (
      headline('床底  /  老雅克', notes.bed[0]) +
      note('bed', false) +
      note('cloth') +
      row(allowed(s, 'dust') && !s.done.includes('dust') ? follow('dust', '去盥洗室', true) : resume(s))
    )
  }
  return (
    headline('床边　／　老雅克', '“凶手就藏在这下面！”') +
    `<div class="bedside"><svg viewBox="0 0 324 116" fill="none" stroke="currentColor" stroke-width="2.2">
   <path d="M5 106H319M35 104V30Q35 8 58 8H266Q289 8 289 30V104M35 24H289M35 65H289M35 76H289"/>
   ${Array.from({ length: 12 }, (_, i) => `<path d="M${52 + i * 20} 25V65"/>`).join('')}
   <path fill="#aa7f51" d="M38 64V49Q45 43 61 45H268Q286 44 286 52V64Z"/>
   <path d="M35 76L63 87M289 76L261 87M60 80V98M264 80V98"/>
   <path stroke-width="1" d="M18 108H306M63 87H261M89 93H149M166 97H275M57 100H205"/>
   </svg></div>` +
    row(btn('take-bed', '推开铁床，俯身查看', 'primary'))
  )
}
const corners = ['左上', '右上', '右下', '左下']
const flower = `<svg viewBox="0 0 36 36" class="bud" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.55">
 <path d="M2 32V2H32M4 4L26 26Q35 9 14 18Q9 30 19 35M4 4L26 26Q9 35 18 14Q30 9 35 19"/>
 <circle cx="10" cy="10" r="5"/></g></svg>`
function plan(s) {
  if (!allowed(s, 'plate')) return waitFor('plate', '背着光，看不清图上的字', 'shutter')
  if (s.done.includes('plate'))
    return (
      headline('黄屋　／　桑克莱尔', s.done.includes('survey') ? notes.lens[0] : '镜子转了一点') +
      (s.done.includes('survey')
        ? note('lens', false)
        : '<p>我刚放下图纸。镜子里，房门旁边，贴着一只红手。</p>') +
      excerpt('plate') +
      row(
        follow('survey', '端详镜子', !s.done.includes('survey')),
        !s.done.includes('trail') ? follow('trail', '到园子里去', true) : '',
        allowed(s, 'dust') && !s.done.includes('dust') ? follow('dust', '去盥洗室') : '',
        follow('stone', '细看床头几', s.done.includes('trail')),
      )
    )
  if (s.mapped)
    return (
      headline('别馆　／　底层平面图', '哪扇窗没有铁栏？') +
      `<div class="plan-view" role="img" aria-label="别馆平面图，左上是黄屋，右侧为实验室，左下为前厅"></div>` +
      note('plate', false) +
      row(
        ...['黄屋', '实验室', '前厅'].map((v, i) =>
          btn('window-' + (i + 1), v, s.casement === i + 1 ? 'chosen' : ''),
        ),
      )
    )
  const parts = s.tiles
    .map((n, i) => {
      const x = i % 2,
        y = i >> 1,
        corner = y ? 3 - x : x

      return btn(
        'tile-' + i,
        `<div class="chip" style="transform:rotate(${n * 90}deg)">
     <div class="drawing" style="left:${-100 * x}%;top:${-100 * y}%">
       <span>LE GLANDIER</span>
       <div class="plan-view"></div>
       <small>LE PAVILLON</small>
     </div>
     <i class="corner-${corner}">${flower}</i>
    </div>`,
        'rotate-map',
        `aria-label="${corners[corner]}图块，角花在${corners[(corner + n) % 4]}，顺时针转动"`,
      )
    })
    .join('')
  return (
    headline('梳妆台　／　四片碎纸', '别馆平面图') +
    '<p>四朵角花，原在纸的四角。转一转这几片碎纸。</p>' +
    `<div class="board"><div class="map-grid">${parts}</div></div>` +
    row(btn('zero-map', '复位'), btn('lock-map', '拼拢', 'primary'))
  )
}

// The golden strand does not follow the natural veins of the marble.
function marble() {
  return `<svg viewBox="0 0 352 184" class="marble" aria-hidden="true">
  <defs>
    <linearGradient id="y-stone" x2=".75" y2="1">
      <stop stop-color="#fff1bd"/><stop offset=".41" stop-color="#b4b6a7"/><stop offset=".75" stop-color="#e0d8c7"/><stop offset="1" stop-color="#908879"/>
    </linearGradient>
    <pattern id="y-ma" patternUnits="userSpaceOnUse" width="90" height="42" patternTransform="rotate(-27)">
    <path d="M-2 32Q18 21 37 30T99 32M4 9Q32 0 36 5L50 5L74 21M33 3L14 0" fill="none" stroke="#5c5448" opacity=".13" stroke-width="1.6"/>
    </pattern>
  </defs>
  <path fill="url(#y-stone)" d="M0 0H352V184H0Z"/>
  <path fill="url(#y-ma)" d="M0 0H352V184H0Z"/>
  <g fill="none" stroke="#555b57">
   <path d="M-3 99L52 65L59 52L77 49L87 32L106 30L180 0M11 186L102 123L121 118L158 86L166 87L228 62L238 44L279 19L333 0M153 90L155 70L180 34L170 12M351 44L291 103L256 118L202 187" stroke-width="2" opacity=".42"/>
   <path d="M77 49L79 29L69 21L66 0M82 141L106 145L124 176L156 181M300 186L278 133L304 99L299 94M270 117L302 116L330 104L352 108M94 32L115 68L151 83M205 75L201 56L240 12" opacity=".57"/>
  </g>
  <path d="M8 8L43 7L57 24L40 40L34 50L17 45L16 34L6 30Z" fill="#822e1e" opacity=".88"/>
  <g fill="none" stroke-linecap="round">
    <path d="M18 21C121 9 53 104 154 68Q183 55 178 81" stroke="#7e4e1e" stroke-width="3"/>
    <path d="M18 20C121 8 53 103 154 67Q183 54 178 80" stroke="#ffe168" stroke-width="1.75"/>
  </g>
 </svg>`
}
function dust(s) {
  const ready = s.wipe === 255
  return (
    headline('床边　／　放大镜', '大理石几角') +
    '<p>石纹里夹着一道金光。用手指抹开浮尘，或按住「拂灰」。</p>' +
    `<div class="wipe">${marble()}
   <div class="dust">${Array.from({ length: 8 }, (_, i) => btn('wipe-' + i, '', s.wipe & (1 << i) ? 'clean' : '', `aria-label="擦拭第${i + 1}块" aria-pressed="${!!(s.wipe & (1 << i))}"`)).join('')}</div></div>` +
    `<div class="byline centered" data-polish>${progress(s)}</div>` +
    row(
      btn('polish', '拂灰', '', ready ? 'hidden' : ''),
      btn('take-stone', '用纸包好金发', 'primary', ready ? '' : 'hidden'),
    )
  )
}
export const progress = (s) =>
  s.wipe === 255
    ? '左上角有一根不顺着石纹走的金发。'
    : s.wipe & 1
      ? '一头粘在带血的角上。另一头呢？'
      : '几角上有一小块暗红。'
function copper(s) {
  const x = s.x * 105 + 65,
    y = s.y * 86 + 48
  const feet = `<circle cx="-28" cy="-18" r="6"/><circle cx="28" cy="18" r="6"/>`
  return (
    headline('床边　／　小几', '大理石的红角') +
    excerpt('hair') +
    `<p>地毯上还留着两个凹点。把小几扶起来，照原来的脚印摆在枕边。</p>
    <div class="fixture">
      <svg viewBox="0 0 340 268" role="img" aria-label="上排左格是枕头，中排左格有两枚对角的凹点">
        <defs><pattern id="y-felt" width="14" height="14" patternUnits="userSpaceOnUse">
         <path d="M7 0 14 7 7 14 0 7Z" fill="none" stroke="#e8c38b" opacity=".1"/>
        </pattern></defs>
        <path d="M0 0H340V268H0Z" fill="url(#y-felt)"/>
        <g fill="none" stroke="#f2d388" opacity=".42" stroke-dasharray="3 6"><path d="M116 4V264M222 4V264M4 91H336M4 177H336"/></g>
        <g transform="translate(49 53) rotate(-14)">
        <path d="M-36 -22Q-5-30 36 -22Q31 0 36 22Q0 28 -36 22Q-29 0 -36 -22Z" fill="#f8e9c2" stroke="#d4ba82" stroke-width="3"/>
        <text fill="#63412b" x="0" y="5" font-size="15" text-anchor="middle">枕</text></g>
        <g transform="translate(65 134)" fill="#120e09" stroke="#ffdd8b" stroke-width="2">${feet}</g>
        <g transform="translate(${x} ${y}) rotate(${s.r * 90})">
        <rect x="-43" y="-33" width="86" height="66" rx="3" stroke="#ffcf74" stroke-width="2" fill="#b980326e"/>
        <path fill="#ae3524" stroke="#ffdb88" d="M-43-33H-20L-43-10Z"/>
        <g fill="none" stroke="#ffe49e" stroke-width="3">${feet}</g>
        <path d="M-8 0H8M0-8V8" stroke="#fff6af" stroke-width="2"/>
        </g>
      </svg>
      <div class="positions">${Array.from({ length: 9 }, (_, i) => btn('place-' + i, '', '', `aria-label="${['上', '中', '下'][Math.floor(i / 3)]}排${['左', '中', '右'][i % 3]}列" aria-pressed="${i === s.y * 3 + s.x}"`)).join('')}</div>
   </div>
   <div class="byline centered">沾血的角朝${corners[s.r]}</div>` +
    row(btn('rotate', icon('turn') + ' 转动'), btn('restore', '放下', 'primary'))
  )
}
function stone(s) {
  if (!allowed(s, 'stone')) return waitFor('stone', '放大镜压在梳妆台的图纸下', 'plate')
  if (!s.done.includes('stone')) return dust(s)
  if (!s.done.includes('table')) {
    if (s.board) return copper(s)
    return (
      headline('物证  /  床头几', notes.hair[0]) +
      note('hair', false) +
      row(btn('board', '扶起小几', 'primary'))
    )
  }
  return (
    headline('《晨报》　／　雅克', notes.table[0]) +
    note('table', false) +
    note('report') +
    row(
      !s.done.includes('proof') ? follow('proof', '翻出三页旧笔记', true) : '',
      !s.done.includes('sound')
        ? follow('sound', '听那两声响动', s.done.includes('proof'))
        : s.done.includes('proof')
          ? resume(s)
          : '',
    )
  )
}

export function evidence(s) {
  switch (s.station) {
    case 'bed':
      return bed(s)
    case 'plate':
      return plan(s)
    case 'stone':
      return stone(s)
  }
}
