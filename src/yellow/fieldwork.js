import { btn, headline, note, row, icon } from './ui.js'
import { resume, follow } from './inquest.js'
import { notes } from './text.js'

export const viewpoints = ['镜面', '黄墙', '门闩', '天花板']
const labels = ['扳正镜框', '用灯斜照', '推一推门闩', '用灯斜照']
const captions = [
  ['门旁有只手。镜框底下那颗铜轴，像是松了。', '镜子一转，手就没了。玻璃上干干净净。'],
  ['红手印旁有个黑点。灯正对着它，照不出深浅。', '光从旁边掠过。墙纸向里卷，裂口底下嵌着一点铅灰。'],
  ['门闩上也有个圆点。四周倒没有裂纹。', '黑点跟着闩舌一同退了回去。是一枚铜钉。锁和闩上都没有血。'],
  ['两根梁之间有一处暗影。', '漆皮向上崩开，中心陷进去一小块。边缘同手印旁的一样。'],
]
function examined(s) {
  return [s.pivot, s.beam, s.latch, s.beam][s.sight]
}
export function fieldPanel(s) {
  const done = s.done.includes('survey')
  const where = s.sight
  const changed = examined(s)
  const action = changed ? ['放开镜框', '放下提灯', '推回原处', '放下提灯'][where] : labels[where]
  const tabs = viewpoints
    .map((id, i) =>
      btn(
        'look-' + i,
        (s.inspected & (1 << i) ? icon('tick') : '') + id,
        'pick',
        `aria-pressed="${i === where}"`,
      ),
    )
    .join('')
  const found = viewpoints
    .map((id, i) => btn('hole-' + i, id, 'pick', `aria-pressed="${!!(s.holes & (1 << i))}"`))
    .join('')
  return (
    headline('格朗迪埃　／　勘验', '镜里的手') +
    `<div class="sights">${tabs}</div>
   <p class="sight-desc" aria-live="polite">${captions[where][+changed]}</p>` +
    row(btn('inspect', action, changed ? '' : 'primary')) +
    (done
      ? note('field', false) +
        note('lens') +
        note('report') +
        row(
          s.done.includes('copy') ? resume(s) : follow('copy', '校对夜讯', true),
          follow('plate', '回梳妆台'),
        )
      : `<p class="annotation">逐处验看。德·马尔凯说找着了两颗子弹。该在勘验图上圈哪两处？</p><div class="sights">${found}</div>` +
        row(btn('answer-survey', '核对勘验单', 'primary')))
  )
}
export function inspect(s, k) {
  if (k.startsWith('look-')) {
    s.sight = +k.slice(5)
    s.beam = s.latch = s.pivot = false
  } else if (k === 'inspect') {
    const key = ['pivot', 'beam', 'latch', 'beam'][s.sight]
    s[key] = !s[key]
    if (examined(s)) s.inspected |= 1 << s.sight
  } else if (k.startsWith('hole-') && !s.done.includes('survey')) {
    const bit = 1 << Number(k.slice(5))
    s.holes ^= bit
  } else return false
  return true
}
export function missingTrace(s) {
  if (s.inspected !== 15)
    return '还没验过' + viewpoints.filter((_, i) => !(s.inspected & (1 << i))).join('、') + '。'
  if (s.holes & 1) return '镜面上真有破口？把镜框扳正再看。'
  if (s.holes & 4) return '那点黑跟着门闩走了。'
  return '两颗都找着了。留意破口，灯光得从旁边照过去。'
}

const extracts = [
  ['教授', '门边', '斯唐热松教授　／　第十一章', '是的，两声枪响。', '先是一声闷响，接着是一声脆响。'],
  [
    '看门人',
    '屋外',
    '贝尔尼埃　／　第十一章',
    '法官先生，我们只听见第二声。',
    '头一声响的时候，我们多半还在睡觉。',
  ],
  [
    '弹痕',
    '屋内',
    '预审法官　／　第三章',
    '德·马尔凯先生说，两颗子弹都找着了。',
    '一颗嵌在留着血手印的那面墙里。另一颗在天花板里。',
  ],
]
export function objection(s) {
  const n = s.citation
  if (n < 0) return '这句话，凭的是笔录里的哪一行？请划出来。'
  if (n === 3) return '「多半还在睡觉。」他连自己睡没睡着都说不准，怎么替头一声作证？'
  if (n === 4) return '子弹的数目有了。它们是哪一刻打出去的，法官说了么？'
  if (s.reports === 1) {
    if (n === 2) return '他说「只听见」。他没听见头一声，就能断定屋里只响过一声么？'
    if (n === 5) return '勘验单上记的是弹痕。半夜响了几声，得去问人。'
    return s.gun
      ? '你认定有一声是枪响。哪一声？教授能把它单独认出来么？'
      : '教授听见了两声。校样上怎么只剩一声了？'
  }
  if (n === 0) return '教授也用了「枪响」二字。他凭什么这么说？再往下读一句。'
  if (s.gun) {
    if (n === 5) return '墙里一颗，天花板里一颗。凭什么说它们都是在十二点半打进去的？'
    if (n === 2) return '“我们只听见第二声。”没听见的头一声，他怎么能替它作证？'
    return '一声闷，一声脆。那闷的一声，就一定是枪么？'
  }
  if (n === 5) return '这页只记了子弹的去处。谁把两声响动都听全了？'
  return '“我们只听见第二声。”稿子里写了两声，该引谁的口供？'
}
export function edit(s, k) {
  if (k === 'word') s.gun = !s.gun
  else if (k === 'number') s.reports = 3 - s.reports
  else if (k.startsWith('sheet-')) s.sheet = +k.slice(6)
  else if (k.startsWith('cite-')) {
    const n = +k.slice(5)
    s.citation = s.citation === n ? -1 : n
  } else return false
  return true
}
export function copyPanel(s) {
  if (s.done.includes('copy'))
    return (
      headline('《晨报》　／　校样', '存疑') +
      `<div class="first-proof"><b>改样　·　夜讯</b>${notes.corrected[1]}<small>原稿　<del>两声枪响</del></small></div>` +
      note('roll', false) +
      row(
        s.done.includes('table') ? follow('sound', '去听蜡筒', true) : follow('stone', '去床头几', true),
        btn('book', '翻阅手记'),
      )
    )
  const sheet = extracts[s.sheet],
    cited = extracts[Math.floor(s.citation / 2)]
  const number = s.reports === 2 ? '两' : '一',
    word = s.gun ? '枪响' : '响动'
  return (
    `<div class="news-head"><strong>晨　报</strong><span>LE MATIN<br>26 OCT. 1892</span></div>
  <div class="first-proof"><b>待校　·　夜讯</b>十二点半，黄屋里传出<wbr><span class="redline">${btn('number', number, '', `aria-label="换字，现为${number}声"`)}声${btn('word', word, '', `aria-label="换字，现为${word}"`)}。</span>
  ${s.reports !== 2 || !s.gun ? '<small>原稿　<del>两声枪响</del></small>' : ''}</div>
  <p class="annotation">只登能核实的。点红字改稿，划一句作证。</p>
  <div class="picks">${extracts.map(([title, where], i) => btn('sheet-' + i, `${title}<small>${where}</small>`, 'pick', `aria-pressed="${i === s.sheet}"`)).join('')}</div>
  <div class="deposition"><div class="byline">${sheet[2]}</div>
  ${[0, 1]
    .map((i) => {
      const n = s.sheet * 2 + i
      return btn(
        'cite-' + n,
        `<span>${sheet[i + 3]}</span>`,
        'quote',
        `aria-pressed="${n === s.citation}"`,
      )
    })
    .join('')}
 ${s.sheet < 2 ? btn('audition', icon('audio') + '按口供拟音　' + (s.sheet === 0 ? '闷 · 脆' : '— · 脆'), 'audition') : '<div class="byline">墙壁　·　天花板</div>'}</div>
 <div class="pencil" aria-live="polite">${cited ? cited[0] + '　「' + cited[3 + (s.citation % 2)] + '」' : '引据待补'}</div>` +
    row(btn('answer-copy', '据此付印', 'primary'))
  )
}
