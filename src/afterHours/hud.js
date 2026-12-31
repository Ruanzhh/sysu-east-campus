import {
  floorAt,
  locked,
  floorNames,
  views,
  atrium,
  polar,
  north,
  south,
  wells,
  half,
  lip,
  depth,
} from './plan.js'
import { inner, outer, start, end } from '../libraryRotunda.js'
import css from './library.css' with { type: 'text' }

const copies = {
  exit: [
    '闭馆通知',
    '请由工作人员通道离馆。\n归还的图书请放入还书箱。',
    '本轮场景仅开放馆内。可从右上角离馆。',
  ],
  desk: [
    '值班簿',
    '21:48　检查阅览区，关闭电脑。\n21:56　把展厅的椅子推回桌下。\n22:00　巡馆完毕。',
    '总服务台　/　晚班',
  ],
  film: [
    '放映安排',
    '馆藏导览　　18:00\n校史影像　　19:30\n毕业留影　　21:20',
    '放映结束后，请带走随身物品。',
  ],
  receipt: [
    '借书单',
    '读者号       20•• 0931\n借出时间    22:07:16\n馆藏地       五楼　专藏阅览区',
    '背面有一道很深的铅笔划痕。',
  ],
  locker: ['预约书柜', '柜门开着。最里面有张褪色的取书凭条。', '取件期限已过'],
  print: [
    '一张没印完的纸',
    '请在下方写下你下一个想做的事。\n\n__________________________________',
    '下一行只印出上半个字。',
  ],
  training: [
    '培训签到册',
    '桌面上的名单印了三份，每一份的最后一格，都有同一个人按得很重的签名。',
    '311　/　用户培训室',
  ],
  booking: [
    '座位预约记录',
    '研讨室　317\n时段　　20:00 – 22:00\n签到　　19:58\n离开　　——',
    '预约结束，室内照明自动关闭。',
  ],
  slip: [
    '还书凭条',
    '归还时间　22:07\n馆藏位置　四楼东区　X 类\n状态　　　待上架',
    '纸的一角沾着从书架上蹭下来的灰。',
  ],
  returns: [
    '归架清点表',
    '东区　晚班\nT　08　　TU　12　　U　—\nV　06　　X　09　　 Z　05',
    '只有 X 类填了册数，复核栏还空着。',
  ],
  drafts: [
    '三份模拟面试稿',
    '同一份简历，改了三轮。\n第一份在项目经历旁写着「写具体些」，第二份在实习经历旁写着「删掉」。第三份的页边只剩两个字。\n\n再改。',
    '317　/　模拟面试',
  ],
  bookmark: [
    '展柜里的书签',
    '两个人挤在一张拍立得的边缘，照片正中是天台上的落日。',
    '照片背面写着「明天还来吗？」',
  ],
  calendar: [
    '今日计划',
    '08:00　整理笔记　　✓\n10:30　小组讨论　　✓\n14:00　模拟面试　　✓\n16:30　改简历　　　✓\n18:30　一起吃饭　　改天\n19:30　刷题　　　　✓\n22:00　归还图书　　✓',
    '前几页的「一起吃饭」也被划掉了。',
  ],
}
function drawMap(canvas, f, p) {
  const c = canvas.getContext('2d')
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, canvas.width, canvas.height)
  c.translate(432, 342)
  c.scale(12, 12)
  c.fillStyle = '#243336'
  c.fillRect(-34, north, 68, south - north)
  c.fillStyle = '#536664'
  for (const w of f.walls) {
    c.save()
    c.translate(w.x, w.z)
    c.rotate(-Math.atan2(w.s, w.c))
    c.fillStyle = w.solid ? '#7e9188' : '#435654'
    c.fillRect(-w.w, -w.d, 2 * w.w, 2 * w.d)
    c.restore()
  }
  c.fillStyle = '#101819'
  if (f.i === 1) {
    c.beginPath()
    c.arc(0, 0, inner, 0, Math.PI * 2)
    c.fill()
  }
  if (f.i > 1) c.fillRect(-atrium.w, -atrium.d, atrium.w * 2, atrium.d * 2)
  c.fillStyle = '#947b51'
  for (const x of wells) c.fillRect(x - half, lip, half * 2, depth)
  if (f.i < 2)
    for (const sign of [-1, 1]) {
      c.beginPath()
      for (let j = 0; j <= 54; j++)
        c.lineTo(...polar((inner + outer) / 2, sign * (start + ((end - start) * j) / 54)))
      c.lineWidth = outer - inner
      c.strokeStyle = '#b2905e'
      c.stroke()
    }
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '600 1.97px system-ui'
  for (const mark of f.marks) {
    c.lineWidth = 0.53
    c.strokeStyle = '#162122'
    c.strokeText(mark.label, mark.x, mark.z)
    c.fillStyle = '#fff0c9'
    c.fillText(mark.label, mark.x, mark.z)
  }
  if (f.i === floorAt(p.y)) {
    c.translate(p.x, p.z)
    c.rotate(-p.yaw)
    c.fillStyle = '#fd9147'
    c.strokeStyle = '#120a00'
    c.lineWidth = 0.18
    c.beginPath()
    c.moveTo(0, 1.43)
    c.lineTo(-0.91, -1.05)
    c.lineTo(0, -0.59)
    c.lineTo(0.91, -1.05)
    c.closePath()
    c.stroke()
    c.fill()
  }
}
const icon = {
  torch: '<path d="M6 3h12v4l-3 4v10H9V11L6 7ZM7 7h10m-5 6v2"/>',
  audio: '<path d="M3 9h4l5-4v14l-5-4H3Zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3Zm13 0 6 6m0-6-6 6"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16m6-14v16"/>',
  exit: '<path d="M11 3H4v18h7M9 12h12m-5-5 5 5-5 5"/>',
}
const symbol = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
  icon[k] +
  '</svg>'
const control = (key, name, action = key) =>
  '<button data-act="' +
  action +
  '" aria-label="' +
  name +
  '" title="' +
  name +
  '">' +
  symbol(key) +
  '<span>' +
  name +
  '</span></button>'

export function libraryHud(action) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const root = document.createElement('dialog')
  root.id = 'closedLibrary'
  root.setAttribute('aria-label', '东校异闻录 · 图书馆闭馆后')
  root.innerHTML = `
    <div class="ahView" tabindex="-1" autofocus></div>
    <div class="ahMain">
      <header><b></b><div><small>东校园图书馆</small><strong></strong></div></header>
      <nav>${control('audio', '声音')}${control('torch', '手电')}${control('map', '导览')}${control('exit', '离馆')}</nav>
      <i class="ahDot"></i>
      <aside class="ahHelp"></aside>
      <button class="ahUse" data-act="use" hidden></button>
      <div class="ahStick"><i></i></div><button class="ahRun" data-act="run">跑</button>
    </div>
    <section class="ahPanel" hidden></section>`
  document.body.append(root)
  const find = (s) => root.querySelector(s)
  const layer = find('.ahPanel'),
    help = find('.ahHelp'),
    use = find('.ahUse'),
    stick = find('.ahStick'),
    look = find('.ahView')
  root.onclick = (e) => {
    const value = e.target.closest('button')?.dataset.act
    if (value) action(value)
  }
  root.oncancel = (e) => {
    e.preventDefault()
    action('back')
  }
  function panel(title, content, kind = '') {
    layer.hidden = false
    layer.innerHTML = `<article class="${kind}"><div class="ahBar"><h2>${title}</h2><button data-act="resume" aria-label="关闭">×</button></div>${content}</article>`
  }
  function map(floors, p, selected, brightness) {
    const f = floors[selected]
    const levels = floorNames
      .map((_, i) => `<button data-act="level-${i}" aria-pressed="${i === selected}">${i + 1}F</button>`)
      .join('')
    const places = views
      .map((v, i) => (v[1] === selected ? `<button data-act="view-${i}">${v[0]} ↗</button>` : ''))
      .join('')
    panel(
      '楼层导览',
      `
      <div class="ahLevels">${levels}</div>
      <div class="ahMap"><canvas width="864" height="636" aria-label="场景平面图"></canvas>
        <div><small>北 ↑　 ·　 ${selected + 1}F</small><h3>${floorNames[selected]}</h3>
          <p>橙色箭头为当前位置，金色为楼梯。可直接前往以下地点。</p>
          <div class="ahLinks">${places}</div>
          <label>画面亮度 <input aria-label="画面亮度" type="range" min="65" max="195" value="${brightness}"></label>
        </div>
      </div>
      <footer>场景体验　·　布局按校方资料与实拍估算，房间次序和夜间陈设为虚构。</footer>`,
      'ahAtlas',
    )
    drawMap(find('canvas'), f, p)
    find('input').oninput = (e) => action('light-' + e.target.value)
  }
  const button = (key) => find('[data-act="' + key + '"]')
  return {
    root,
    look,
    stick,
    map,
    help,
    run: button('run'),
    get modal() {
      return !layer.hidden
    },
    open() {
      document.body.classList.add('visitLibrary')
      root.classList.remove('ahClear')
      root.showModal()
      layer.hidden = true
      help.hidden = false
      use.hidden = true
      help.textContent = matchMedia('(pointer:coarse)').matches
        ? '左侧摇杆移动　右侧滑动环视　靠近物品调查'
        : 'WASD 移动　拖动环视 / 双击锁定　Shift 跑　E 互动　F 手电　M 导览　H 隐藏界面'
    },
    close() {
      root.close()
      document.body.classList.remove('visitLibrary')
    },
    resume() {
      layer.hidden = true
      layer.innerHTML = ''
    },
    message(key) {
      const [title, body, end] = copies[key]
      panel(
        title,
        `<p>${body}</p><footer>${end}</footer><button data-act="resume" class="ahDone">放回</button>`,
        'ahPaper',
      )
    },
    lift(current) {
      panel(
        '选择楼层',
        floorNames
          .map(
            (title, i) =>
              `<button class="ahLift" data-act="floor-${i}" ${i === current ? 'disabled' : ''}><b>${i + 1}F</b> ${title}${i === current ? '　·　当前' : ''}</button>`,
          )
          .reverse()
          .join(''),
      )
    },
    controls(torch, audio) {
      button('torch').setAttribute('aria-pressed', torch)
      button('audio').setAttribute('aria-pressed', audio)
      button('audio').querySelector('svg').innerHTML = icon[audio ? 'audio' : 'mute']
    },
    update(p, near) {
      const i = floorAt(p.y)
      const label = floorNames[i]
      if (find('header strong').textContent !== label) {
        find('header b').textContent = i + 1 + 'F'
        find('header strong').textContent = label
      }
      use.hidden = !near
      if (near) {
        const label = locked(near.action, p)
          ? '外侧锁住 · 从 317 室进入'
          : near.action?.open
            ? '关上 ' + near.action.id + ' 室的门'
            : near.label
        if (use.dataset.label !== label) {
          use.dataset.label = label
          use.innerHTML = '<kbd>E</kbd>' + label
        }
      }
    },
  }
}
