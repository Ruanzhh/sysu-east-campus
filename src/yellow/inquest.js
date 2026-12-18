// Re-enactments from the questioning in Leroux. Reports of what the witnesses
// saw stay separate from the later interpretation in the notebook.
import { btn, headline, note, row } from './ui.js'
import { files, passages, allowed, names, next, location, supplement } from './rules.js'
import { questions, notes, claims, rebuttals } from './text.js'

export const follow = (part, caption, primary = false) =>
  btn('visit-' + part, caption ?? files[part]?.[1] ?? names[part], primary ? 'primary' : '')
export function resume(s) {
  const part = supplement(s) ?? next(s)
  if (part === 'clear') return btn('book', '翻阅手记')
  const id = files[part] ? part : location(s, part)
  const caption = {
    lamp: '拦住雅克',
    survey: '看一眼梳妆镜',
    copy: '去校夜讯',
    trail: '到园子里去',
    dust: '去盥洗室',
    proof: '翻旧笔记',
    watch: '对一对口供',
    press: '回到印台',
    sound: '再听一遍',
  }
  return follow(id, caption[id] ?? '去看' + names[id], true)
}
export function pending(s, except) {
  if (s.done.includes('press') && !s.oldPrint) return ''
  const active = passages.filter((k) => k !== except && allowed(s, k) && !s.done.includes(k))
  return active.length
    ? `<div class="loose" aria-label="夹页">` + active.map((k) => follow(k)).join('') + '</div>'
    : ''
}
const pick = (key, caption, active, cls = '') =>
  btn(key, caption, 'pick ' + cls, 'aria-pressed="' + Boolean(active) + '"')
const band = (s, type, items, field, mask = false) =>
  `<div class="picks pick-${items.length}">` +
  items.map((v, i) => pick(type + '-' + i, v, mask ? s[field] & (1 << i) : s[field] === i)).join('') +
  '</div>'
const small = (line) => `<p class="annotation">${line}</p>`
const citation = (id, caption, omitLast = false) => {
  const excerpt = omitLast
    ? notes[id]
        .slice(1, -1)
        .map((line) => '<p>' + line + '</p>')
        .join('')
    : note(id, false)
  return `<details class="excerpt-note"><summary>${caption || notes[id][0]}</summary>${excerpt}</details>`
}
const quote = (part) => `<div class="interview">${questions[part][1]}</div>`
const answer = (part, label) => btn('answer-' + part, label, 'primary')
const labels = {
  lamp: ['黄屋门口　／　鲁尔塔比耶', '一根火柴'],
  trail: ['别馆外　／　桑克莱尔', '园子里的脚印'],
  dust: ['盥洗室　／　门前众人', '门槛里面'],
  proof: ['庭上　／　审判长', '三页旧笔记'],
  watch: ['庭上的笔记　／　鲁尔塔比耶', '父女出门的那一小时'],
}
export const recollections = {
  lamp: 'glimpse',
  trail: 'path',
  dust: 'bundle',
  proof: 'corner',
  watch: 'absence',
}
function result(s, id) {
  const sheet = recollections[id]
  const links = {
    lamp: () => (s.done.includes('shutter') ? resume(s) : follow('shutter', '打开百叶窗', true)),
    trail: () =>
      !s.done.includes('bed')
        ? follow('bed', '回屋看铁床', true)
        : !s.done.includes('dust')
          ? follow('dust', '去盥洗室', true)
          : resume(s),
    dust: () => (!s.done.includes('trail') ? follow('trail', '到园子里去', true) : resume(s)),
    proof: () => (!s.done.includes('sound') ? follow('sound', '听那两声响动', true) : resume(s)),
    watch: () =>
      s.done.includes('exit') ? follow('door', '重读结局', true) : follow('press', '回到印台', true),
  }
  return (
    headline(labels[id][0].split('　')[0], notes[sheet][0]) +
    note(sheet, false) +
    row(links[id](), btn('book', '翻阅手记'))
  )
}
function lamplight(s) {
  const lit = s.match === 1
  const words = ['梳妆台', '屋心圆桌', '床头几']
  return (
    quote('lamp') +
    (lit ? '<p>雅克伸直胳膊，手里那点火苗眼看就要灭了。</p>' : note('light', false)) +
    `<div class="match-sketch" style="--wick:${[17, 50, 84][s.match] ?? 50}%">
     <svg viewBox="0 0 360 116" role="img" aria-label="左边梳妆台的镜子，屋心翻倒的圆桌和流在地板上的灯油，右边是墙角铁床">
     <defs><pattern id="hatched" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 4L4 0" stroke="#f4ce82" opacity=".28"/></pattern></defs>
     <g stroke="#a89166" fill="none" opacity=".63" stroke-width="1"><path d="M0 77H360M0 83H360M0 94H360M0 107H360M30 77L2 116M112 77L99 116M195 77L201 116M265 77L297 116M350 77L389 116"/>
     <path d="M17 0V77M96 0V77M260 0V77M344 0V77" stroke-dasharray="2 4"/></g>
     <g fill="#291e1a" stroke="#d6b67d" stroke-width="1.5" stroke-linejoin="round">
     <ellipse cx="55" cy="30" rx="22" ry="26"/><ellipse cx="55" cy="30" rx="18" ry="22" fill="url(#hatched)"/>
     <path d="M21 90V54H89V90H86V68H24V90ZM19 55H92M48 61H61"/>
     <path d="M258 89V35Q258 22 268 22H329Q339 22 339 35V89M259 36H339 M268 36V58M280 36V58M292 36V58M304 36V58M316 36V58M328 36V58"/>
     <path d="M243 101V66L259 55H338L324 66V101H319V78H248V101ZM246 66H322L338 55M279 61Q270 52 282 48H302Q321 49 316 61Z"/>
     <path d="M154 52L203 63L215 35H220L213 64L216 74L235 80V84L212 79L208 96L201 95L203 77L150 61Z"/>
     <ellipse cx="152" cy="52" rx="12" ry="43" transform="rotate(17 152 52)" fill="url(#hatched)"/>
     <path d="M126 91L115 80L112 85L121 94M108 94Q131 88 157 95T175 104Q150 109 112 103Q96 99 108 94" fill="#98662d"/></g>
     ${lit ? '<path d="M47 31L61 18M51 37L66 23" stroke="#fff8df" stroke-width="3"/>' : ''}
    </svg>${s.match === -1 ? '' : '<i></i>'}</div>` +
    small('小夜灯原来搁在哪儿？把火柴举到那里。') +
    band(s, 'match', words, 'match') +
    (lit
      ? small('站在门口，能辨出哪三样？') +
        band(
          s,
          'see',
          ['倒下的家具', '弹孔的形状', '屋角的床', '带血的头发', '掌纹', '镜中一闪'],
          'seen',
          true,
        ) +
        row(answer('lamp', '记在本子上'))
      : s.match < 0
        ? ''
        : small(s.match === 2 ? '“离床远么？”　“远。”' : '梳妆台好好地立着，地板上没有一滴灯油。'))
  )
}

// A schematic of the walk in IX, apart from the author's plan of the interior.
// Anchor labels in the same coordinate system as the ink line.
const gardenStops = [
  ['前厅窗', 247, 69],
  ['正门', 116, 44],
  ['石子路', 131, 143],
  ['池塘', 325, 237],
  ['软泥地', 193, 232],
  ['篱沟', 319, 140],
]
function garden(s) {
  const stops = s.route.map((i) => gardenStops[i])

  // Interpolate on the curved gravel path, not a line through the soft soil.
  const trailLine = stops.reduce((line, [, x, y], i) => {
    const prev = s.route[i - 1],
      here = s.route[i]
    if (i === 0 && here === 2) return line + ' Q65 154 131 143'
    if (prev === 2 && here === 0) return line + ' Q231 134 215 82 L247 69'
    if (prev === 0 && here === 5) return line + ' L249 98 Q306 90 319 140'
    if (prev === 5 && here === 3) return line + ' Q286 202 325 237'
    return line + ' L' + x + ' ' + y
  }, 'M44 231')
  const tree = (x, y, z = 1) => `<use href="#yg-bush" transform="translate(${x} ${y}) scale(${z})"/>`
  const step = (x, y, angle) =>
    `<use href="#yg-boot" transform="translate(${x} ${y}) rotate(${angle})"/>`
  const trail = stops.map(([v]) => v).join(' → ')
  return (
    quote('trail') +
    note('park', false) +
    citation('hedge', '摊开鞋底的纸样') +
    small('从月桂丛出发。来的路、去的路，各标两处。') +
    `<div class="garden">
 <svg viewBox="0 0 384 284" role="img" aria-label="石子小径自树丛通到别馆。正门紧闭，前厅窗旁的鞋尖顺着墙，一串鞋印背窗向篱沟，在池塘边重新出现。别处的泥地平整。">
  <defs>
   <pattern id="yg-silt" width="41" height="33" patternUnits="userSpaceOnUse"><path d="m3 7 9-2m19 18 4-1m-20 7 2-1" stroke="#7f522c" opacity=".26"/><circle cx="26" cy="9" r="1" fill="#98612a" opacity=".4"/></pattern>
   <pattern id="yg-grit" width="19" height="12" patternUnits="userSpaceOnUse"><path d="m2 2 3 1-3 2-1-1zM13 4l4-2 1 2-2 1ZM8 9l2-2 2 4h-1z" fill="#806337"/></pattern>
   <pattern id="yg-wall" width="15" height="8" patternUnits="userSpaceOnUse"><path d="M0 0h15M0 4h15M3 0v4m8 0v4" stroke="#7d5a3d" fill="none" opacity=".45"/></pattern>
   <g id="yg-bush" stroke="#50522a" fill="#9b9b63"><path d="M-17 2Q-23-12-8-13Q-3-24 7-14Q20-16 16-4Q27 9 11 11Q2 20-5 14Q-20 19-17 2Z"/><path d="M-13 3Q-5 6-11-6M-1-12Q5-9 4-2M11-7Q9 2 13 5M-4 3L2 10L7 3" fill="none"/></g>
   <path id="yg-boot" d="M-3 4C-3 1-6-7 0-8C6-7 3 1 3 4ZM-3 5H3V8H-3Z" fill="#55351f"/>
  </defs>
  <rect width="384" height="284" fill="#dfbd85"/><rect width="384" height="284" fill="url(#yg-silt)"/>
  <g stroke-linejoin="round">
   <path d="M38 249Q53 137 144 135T215 70L98 61" fill="none" stroke="#735432" stroke-width="39"/>
   <path d="M38 249Q53 137 144 135T215 70L98 61" fill="none" stroke="#f5dfa9" stroke-width="35"/>
   <path d="M38 249Q53 137 144 135T215 70L98 61" fill="none" stroke="url(#yg-grit)" stroke-width="35"/>
   <path d="M64 0H333V48H64Z" fill="#e8d3a0" stroke="#53381f" stroke-width="4"/>
   <path d="M64 0H333V48H64Z" fill="url(#yg-wall)"/>
   <path d="M83 48h64M220 48h54" stroke="#eee4bf" stroke-width="5"/>
   <path d="M220 45h54v6h-54zm0 3 20-21m34 21-20-21" fill="none" stroke="#623a21" stroke-width="2"/>
   <path d="M268 188Q280 164 365 182M264 194Q280 170 365 188M221 290Q258 195 375 207L390 333Z" fill="#88a396" stroke="#42665c" stroke-width="2"/>
   <path d="M277 233h57m-65 9h28m13 20h74m-106 7h32m39-51h21" stroke="#dbe6cb" stroke-width="2"/>
   ${[
     [9, 202, 1.3],
     [34, 202],
     [14, 260, 1.6],
     [53, 253, 1.4],
     [73, 229],
     [48, 212],
     [18, 223],
     [6, 127],
     [29, 114],
     [21, 90],
     [356, 12],
     [370, 39],
     [364, 77],
     [286, 154, 0.76],
     [267, 160, 0.7],
     [306, 153, 0.63],
     [352, 153, 0.8],
     [372, 155, 0.94],
   ]
     .map((p) => tree(...p))
     .join('')}
   ${[
     [249, 98, 90],
     [277, 93, 106],
     [301, 103, 129],
     [317, 185, 189],
     [310, 205, 190],
   ]
     .map((p) => step(...p))
     .join('')}
   <path d="${trailLine}" stroke="#ffeba6" fill="none" stroke-width="6"/>
   <path d="${trailLine}" stroke="#9a261c" fill="none" stroke-width="3" stroke-dasharray="8 3"/>
  </g>
 </svg>
 <b>月桂丛</b>
 ${gardenStops
   .map(([label, x, y], i) => {
     const pos = s.route.indexOf(i)
     return btn(
       'path-' + i,
       (pos < 0 ? '' : '<i>' + (pos + 1) + '</i>') + label,
       'pick',
       `aria-pressed="${pos >= 0}" style="left:${(100 * x) / 384}%;top:${(100 * y) / 284}%"`,
     )
   })
   .join('')}
 </div>
 <div class="red-thread" aria-live="polite">月桂丛 ${trail ? '→ ' + trail : ' · · ·'}</div>` +
    row(btn('undo-path', '擦去一笔'), answer('trail', '沿路走一遍'))
  )
}

// Three possible objects laid back into the imprint. The player's pencil
// circles indicate what they have selected, never which marks are correct.
const parcels = [
  '<rect x="175" y="36" width="139" height="76" rx="5"/><path d="M175 64H314M190 36V112M300 36V112M238 64V76H252V64"/>',
  '<rect x="186" y="22" width="117" height="102" rx="3"/><path d="M244 22V124M186 76H303M244 76Q220 48 219 61T244 76Q271 49 271 66T244 76L257 94M244 76L237 93"/>',
  '<rect x="168" y="41" width="152" height="70" rx="12"/><path d="M244 41V111M169 65H233V110M319 65H255V110M200 42V55H286V42"/>',
]
function threshold(s) {
  const ovals = [
    [77, 73, 59, 66],
    [126, 37, 30, 20],
    [173, 94, 8, 41],
    [171, 155, 126, 13],
  ]
  return (
    '<p>' +
    notes.powder.at(-1) +
    '</p>' +
    quote('dust') +
    citation('powder', '跪下看地上的灰', true) +
    `<div class="threshold"><svg viewBox="0 0 340 186" role="img" aria-label="盥洗室地上的两只鞋印肩并肩，鞋旁有零星煤末。门槛到鞋印之间，灰尘完好无缺。旁边的方印上有两道细细的十字压痕。">
 <defs>
  <pattern id="yg-dust" width="27" height="23" patternUnits="userSpaceOnUse"><path d="M3 5h2m18 9h1M8 19h1m2-16h1m-4 6h2m6 7h1" stroke="#e0cdad" stroke-opacity=".54"/><path d="M8 12h1m6-6h2m-8 11h1m10-8h2M2 21h2" stroke="#2a201c" opacity=".48"/></pattern>
  <g id="yg-sole" fill="#302720" stroke="#cab693">
    <path d="M-7 24Q-13 12-17-11T-8-48Q14-57 17-32T9 5L8 25Z M-10 29H12L14 42Q11 55-8 51Q-13 49-10 29Z"/>
    <path d="M-13-31L0-24L12-31M-12-20L1-13L13-20M-10-9L2-2L10-9M-8 36H8M-7 44H8" fill="none" stroke="#715f49" stroke-width="3"/>
  </g>
 </defs>
 <rect width="340" height="186" fill="#756652"/><path d="M0 134H340M172 0V172" stroke="#261e18" stroke-width="3"/><path d="M0 136H340M174 0V172" stroke="#b9a487"/>
 <rect width="340" height="175" fill="url(#yg-dust)"/>
 <use href="#yg-sole" transform="translate(54 72)"/><use href="#yg-sole" transform="translate(99 72) scale(-1 1)"/>
 <path d="M118 16h5l-3 7zm-3 7 3 5-6-2zm6 9 5 1 1 4-6 1zm14-7 8 2-4 3zm-9 20 8-3-1 7zm-8 7 2 1-3 4zm18-12 8-3-5 6z" fill="#211c18"/>
 <rect x="186" y="22" width="117" height="102" fill="#32261955" stroke="#c2ab88" stroke-width="2"/>
 <path d="M244 22V124M186 76H303" stroke="#281c18" stroke-width="3"/><path d="M246 22V124M186 78H303" stroke="#e4cea7"/>
 <path d="M0 178H340" stroke="#463324" stroke-width="15"/><path d="M0 171H340M0 182H340" stroke="#a38458"/>
 <g fill="none" stroke="#ffe5a6" stroke-width="2" stroke-dasharray="5 2">${parcels[s.parcel] ?? ''}</g>
 ${ovals.map(([x, y, rx, ry], i) => (s.marks & (1 << i) ? `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(-2 ${x} ${y})" stroke="#ffdf81" stroke-width="2.7" fill="none"/>` : '')).join('')}
 </svg></div>` +
    small('有人穿着这双鞋走进来过么？圈两处看。') +
    band(s, 'mark', ['并排的鞋印', '鞋旁的煤末', '地砖接缝', '门槛前完好的灰'], 'marks', true) +
    small('鞋旁那道方印，拿什么比才合缝？') +
    band(s, 'parcel', ['小木箱', '捆好的纸包', '摊开的皮夹'], 'parcel') +
    row(answer('dust', '请法官过目'))
  )
}

function margins(s) {
  return (
    quote('proof') +
    small('我翻到了三处旧笔记。哪一条旁证能叫人改口？') +
    `<div class="margins">${claims
      .map(([speaker, words], i) => {
        const reply = rebuttals[s.pairs[i]]
        return pick(
          'sentence-' + i,
          `<b>${'一二三'[i]}　${speaker}</b>　${words}<em>${reply ? '旁记 · ' + reply[0] : '留白'}</em>`,
          s.sentence === i,
        )
      })
      .join('')}</div>` +
    small('给第' + '一二三'[s.sentence] + '句话夹一条旁证。') +
    `<div class="margins slips">${rebuttals
      .map(([title, words], i) => {
        const at = s.pairs.indexOf(i)
        return pick(
          'reply-' + i,
          `<b>${title}</b>　${words}${at < 0 ? '' : '<i class="crossed" aria-label="夹在第' + '一二三'[at] + '条旁">' + '一二三'[at] + '</i>'}`,
          s.pairs[s.sentence] === i,
        )
      })
      .join('')}</div>` +
    row(answer('proof', '合上笔记'))
  )
}

const hours = [
  ['五时', '教授进屋拿帽子', 5],
  ['洗地前', '雅克回去取抹布'],
  ['洗地后', '雅克又出了门'],
  ['六时许', '守林人叫住教授', 6],
  ['十时', '雅克进屋点灯', 10],
  ['午夜后', '小姐上闩', 0],
]
function watchface(hour) {
  const numerals = ['Ⅻ', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ', 'Ⅶ', 'Ⅷ', 'Ⅸ', 'Ⅹ', 'Ⅺ']
  return `<svg class="watch" viewBox="-53 -69 106 122" aria-hidden="true">
 <g stroke="#79502a" fill="none" stroke-width="3"><circle cy="-61" r="6"/><path d="M-4-54H4M0-54V-49"/></g>
 <circle r="49" stroke="#583c24" fill="#b4874e"/><circle r="45" stroke="#583c24" stroke-width="2" fill="#fce7b7"/>
 ${numerals.map((v, i) => `<g transform="rotate(${30 * i})"><path d="M0-43v4" stroke="#916135"/><text text-anchor="middle" font-size="10" y="-30" fill="#5b361b" transform="rotate(${i > 3 && i < 9 ? 180 : 0} 0 -33)">${v}</text></g>`).join('')}
 ${hour === undefined ? '<text x="0" y="9" text-anchor="middle" fill="#923921" font-size="26">？</text>' : `<path d="M0 5V-36" stroke="#744526" stroke-width="2"/><path d="M0 6L-3-15L0-27L3-15Z" transform="rotate(${hour * 30})" fill="#2b4646"/>`}
 <circle r="2" fill="#774323"/></svg>`
}
const subjects = ['进了别馆', '遇见小姐']
function interval(s) {
  return (
    quote('watch') +
    '<p>雅克说，' +
    notes.wash.at(-1) +
    '</p>' +
    citation('hat', '小姐的答话　／　五点出门') +
    citation('wash', '雅克的答话　／　两次离开', true) +
    citation('cloth', '教授的答话　／　回来时') +
    small('夹两枚书签，分别记下他进门和与小姐独处的时刻。') +
    `<div class="bookmarks">${watchface(hours[s.times[s.bookmark]]?.[2])}
    ${subjects.map((label, i) => pick('bookmark-' + i, `<b>${i ? '乙' : '甲'}　${label}</b><span>${hours[s.times[i]]?.[1] ?? '尚待查明'}</span>`, s.bookmark === i)).join('')}</div>` +
    `<div class="picks pick-4 times">${hours
      .map(([label, event], i) => {
        const at = s.times.indexOf(i)
        return pick(
          'time-' + i,
          `<b>${at < 0 ? '' : at === 0 ? '甲 · ' : '乙 · '}${label}</b>${event}`,
          s.times[s.bookmark] === i,
        )
      })
      .join('')}</div>` +
    row(answer('watch', '把笔录交还书记员'))
  )
}

const renderPage = { lamp: lamplight, trail: garden, dust: threshold, proof: margins, watch: interval }
export function inquest(s) {
  const k = s.station
  if (s.done.includes(k)) return result(s, k)
  return headline(...labels[k]) + renderPage[k](s)
}

// A clipping or a bookmark can be in one place only. Reusing one swaps
// places, including when we are moving it onto a blank line.
function place(s, field, cursor, i) {
  const a = s[field],
    j = s[cursor],
    old = a.indexOf(i)
  if (old === j) {
    a[j] = -1
    return
  }
  if (old >= 0) a[old] = a[j]
  a[j] = i
  const nextBlank = a.indexOf(-1)
  if (nextBlank !== -1) s[cursor] = nextBlank
}
export function mark(s, cmd, i) {
  switch (s.station) {
    case 'lamp':
      if (cmd === 'match') s.match = i
      else if (cmd === 'see') s.seen ^= 1 << i
      else return false
      break
    case 'trail': {
      if (cmd === 'undo') s.route.pop()
      else if (cmd === 'path') {
        const at = s.route.indexOf(i)
        if (at >= 0) s.route.length = at
        else {
          if (s.route.length === 4) s.route.pop()
          s.route.push(i)
        }
      } else return false
      break
    }
    case 'dust':
      if (cmd === 'mark') s.marks ^= 1 << i
      else if (cmd === 'parcel') s.parcel = i
      else return false
      break
    case 'proof':
      if (cmd === 'sentence') s.sentence = i
      else if (cmd === 'reply') place(s, 'pairs', 'sentence', i)
      else return false
      break
    case 'watch':
      if (cmd === 'bookmark') s.bookmark = i
      else if (cmd === 'time') place(s, 'times', 'bookmark', i)
      else return false
      break
    default:
      return false
  }
  return true
}
export function conflict(s, k) {
  switch (k) {
    case 'lamp':
      return s.seen & 26
        ? '那一点火，隔着门槛，连这些细处也看得清么？'
        : '地上，屋角，床边的墙上。哪一处还没看？'
    case 'trail':
      if (s.route.length < 4) return '来的路两处，去的路两处。还有一段没画完。'
      if (s.route[0] !== 2) return '松软的泥地上怎么连半个来的脚印也找不着？'
      if (s.route[1] !== 0) return '那只鞋尖顺着墙的脚印，离哪儿只有一步？'
      return '鞋尖朝哪儿？越过沟去，再找一找那双大鞋的印子。'
    case 'dust':
      if (s.marks & 6) return '煤末能告诉我们他从哪条路来。可是他走到鞋印跟前的那几步呢？'
      if (s.marks !== 9) return '看看两只鞋怎么摆的，再看看门槛和鞋印之间。'
      return '方印的中间，还有两道极细的印子。'
    case 'proof':
      if (s.pairs.includes(-1)) return '铅笔底下还留着空行。'
      if (s.pairs[0] !== 1) return '倘若那真是小姐的手印，搀她起来的人该看见什么？'
      return '露在外头的额角，和大理石上那根金发，是两回事。'
    case 'watch':
      if (s.times.includes(-1)) return '他进来是一回事，见到小姐又是一回事。两枚书签都夹好了么？'
      if (s.times[0] === 0) return '父女俩出门以前，雅克开窗了么？'
      if (s.times[0] !== 1) return '倘若他洗地以后才进来，鞋底的煤末是谁洗掉的？'
      return '她父亲一直在身旁么？把教授回来的那段话再读一遍。'
  }
}
