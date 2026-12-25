import { pages } from './pages.js'
import { storyRoute } from './story.js'
const objects = new Map([
  ['library', ['馆藏区域通行证', '馆藏位置：图书馆三楼']],
  ['meal', ['饭票', '三饭二楼 · 小炒窗口']],
  ['tile', ['一筒', '日记旁边的麻将，意味着什么呢？']],
])
export const title = (k) =>
  objects.get(k)?.[0] ??
  (k === 'ticketFull'
    ? '末班校车票'
    : typeof k === 'number'
      ? '日记 ' + k
      : k === 'card'
        ? '校园卡'
        : k === 'water'
          ? '热水卡'
          : (k.startsWith('ticket') ? '末班校车票 · ' : '学校传闻 ') + k.at(-1))
function content(k, seed) {
  if (objects.has(k)) return objects.get(k)[1]
  if (k === 'water') return '至善园 4 号，房号以 7 开头，其余字迹模糊'
  if (k === 'card') return '超算中心，房间号以 3 开头，其余字迹模糊'
  if (k === 'ticket1') return '中山大学 · 东校园　末班校车'
  if (k === 'ticket2') return '发车时间　02:00　上车地点：'
  if (k === 'ticket3' || k === 'ticketFull')
    return (k === 'ticketFull' ? '末班校车　发车时间　02:00　上车地点：' : '') + stopName(seed)
  return pages[k]
}
function stopName(seed) {
  return storyRoute(seed)[4].name.split(' · ')[0]
}
function edge(n, x) {
  if (n === 0 || n === 3) return n * 288
  // The tear runs between the colon and the first character of the stop.
  if (n === 2)
    return (
      676 -
      103 * Math.tanh((x - 296) / 50) -
      0.055 * (x - 296) +
      9 * Math.sin(x / 27) +
      6 * Math.sin(x * 1.31)
    )
  return n * 288 + 21 * Math.sin(x / 114 + n * 4) + 9 * Math.sin(x / 23 + n) + 6 * Math.sin(x * 1.31 + n)
}
// Use the same stationery in the 3D scene and the reader.
export function artifact(k, seed, small = false) {
  const card = k === 'card' || k === 'water',
    ticket = String(k).startsWith('ticket'),
    diary = typeof k === 'number'
  const c = document.createElement('canvas'),
    g = c.getContext('2d')
  const body = content(k, seed)
  const rumor = String(k).startsWith('rumor')
  const size = body.length < 55 ? 54 : body.length < 90 ? 49 : 45
  const lineHeight = Math.round(size * 1.38)
  const rows = []
  if (!card && !ticket)
    for (const paragraph of body.split('\n')) {
      let line = ''
      for (const char of paragraph) {
        if (line.length >= Math.floor(708 / size) && !/[，。！？、」…]/.test(char)) {
          rows.push(line)
          line = ''
        }
        if ((line.length + 1) * size > 784) {
          rows.push(line)
          line = ''
        }
        line += char
      }
      rows.push(line)
    }
  const h = objects.has(k)
    ? k === 'tile'
      ? 1130
      : 490
    : card
      ? 540
      : ticket
        ? 864
        : Math.max(360, (rumor ? 246 : 164) + rows.length * lineHeight)
  c.width = small ? 216 : 864
  c.height = (h * c.width) / 864
  g.scale(c.width / 864, c.width / 864)
  // Each piece uses the same coordinates and tear profile on one square ticket.
  const piece = ticket && k !== 'ticketFull' ? Number(k.at(-1)) : 0
  if (piece) {
    g.beginPath()
    for (let x = 0; x <= 864; x += 6) g.lineTo(x, edge(piece - 1, x))
    for (let x = 864; x >= 0; x -= 6) g.lineTo(x, edge(piece, x))
    g.closePath()
    g.clip()
  }
  const ink = card ? (k === 'water' ? '#215371' : '#18554e') : ticket ? '#893b29' : '#453931'
  const bg = g.createLinearGradient(0, 0, 864, h)
  bg.addColorStop(0, card ? '#eff4ea' : '#ddc498')
  bg.addColorStop(0.44, card ? '#dcebe6' : '#fff4d6')
  bg.addColorStop(1, card ? '#aec9ce' : '#e3cca4')
  if (card) {
    g.beginPath()
    g.roundRect(0, 0, 864, h, 32)
    g.clip()
  }
  g.fillStyle = bg
  g.fillRect(0, 0, 864, h)
  const text = (v, x, y, size, color = ink, font = 'Songti SC, STSong, serif') => {
    g.fillStyle = color
    g.font = size + 'px ' + font
    g.fillText(v, x, y, 850 - x)
  }
  const rect = (x, y, w, d, color = ink) => {
    g.fillStyle = color
    g.fillRect(x, y, w, d)
  }
  if (rumor) {
    const forum = k === 'rumor1'
    const note = k === 'rumor2'
    const folded = k === 'rumor3'
    if (!folded) rect(0, 0, 864, h, forum ? '#eeece2' : note ? '#fff9e6' : '#fff3d4bc')
    if (forum) {
      text('东校园论坛　 /　 校园杂谈', 56, 65, 30, '#4c6269')
      rect(52, 88, 760, 3, '#4c6269')
    }
    if (note) {
      for (let y = 132; y < h; y += lineHeight) rect(0, y, 864, 2, '#6682a260')
      rect(44, 0, 2, h, '#c94a4850')
    }
    if (folded) {
      const y = 148 + 1.5 * lineHeight
      rect(0, y, 864, 8, '#77441632')
      rect(0, y + 8, 864, 4, '#fffbde')
      rect(407, 0, 5, h, '#77441622')
    }
    rows.forEach((line, i) => {
      const y = (note ? 123 : 158) + i * lineHeight + (forum && i >= 3 ? 14 : 0)
      const reply = forum && i >= rows.indexOf('后来呢？')
      if (reply && (line === '后来呢？' || line.startsWith('……'))) rect(52, y - size - 9, 760, 2, '#40505c42')
      if (note) text(line, 62, y, size, '#233960', 'Kaiti SC, STKaiti, KaiTi, cursive')
      else text(line, 62, y, size, reply ? '#374954' : ink)
    })
    if (forum || folded || note) {
      for (let x = 0; x < 864; x += 3) {
        const tear = 12 + 5 * Math.sin(x * .28) + 7 * Math.cos(x * .076)
        g.clearRect(x, note ? 0 : h - tear, 3, tear)
      }
    }
  } else if (objects.has(k)) {
    const [name, place] = objects.get(k)
    const tint = k === 'meal' ? '#963c2c' : '#244f56'
    if (k === 'tile') {
      g.clearRect(0, 0, 864, h)
      for (const [margin, color] of [
        [0, '#164b43'],
        [9, '#c6b99c'],
        [16, bg],
      ]) {
        g.beginPath()
        g.roundRect(margin, margin, 864 - margin * 2, h - 2 * margin - 3 * margin, 70)
        g.fillStyle = color
        g.fill()
      }
      // One large red pip with the ivory ring used on the mahjong table.
      const center = small ? 540 : 479
      for (const [radius, color] of [[318, '#ba2721'], [193, '#fff9df'], [164, '#ba2721']]) {
        g.beginPath()
        g.arc(432, center, radius, 0, Math.PI * 2)
        g.fillStyle = color
        g.fill()
      }
      if (!small) {
        g.textAlign = 'center'
        g.fillStyle = '#564638'
        g.font = '46px Kaiti SC, STKaiti, KaiTi, serif'
        g.fillText(place, 432, 997, 756)
      }
    } else {
      rect(0, 0, 864, 490, k === 'library' ? '#e2ece1' : '#faeaca')
      rect(0, 0, 864, 108, tint)
      text(name, 46, 75, 54, '#fff5db')
      text(k === 'library' ? 'LIB  /  03' : 'NO.  0718', 610, 69, 35, '#fff5db', 'Georgia')
      text(place, 46, 234, 74, tint)
      for (let x = 40; x < 825; x += 23) rect(x, 284, 12, 3, tint)
      text(k === 'library' ? '持证人' : '菜　式', 46, 388, 44, tint)
      for (let i = 0; i < 78; i++) {
        g.beginPath()
        g.moveTo(231 + i * 3, 405 - 9 * Math.sin(i))
        g.lineTo(282 + i * 3, 334 + 13 * Math.cos(i * 4))
        g.strokeStyle = i % 3 ? '#736958a3' : '#fff7d8'
        g.lineWidth = 4
        g.stroke()
      }
      for (let i = 0; i < 57; i++) rect(575 + i * 4.1, 335, 1 + ((i * 7) % 3), 68, tint)
    }
  } else if (card) {
    drawPass(g, k === 'water', ink, rect, text)
  } else if (ticket) {
    g.strokeStyle = ink
    g.lineWidth = 5
    g.strokeRect(24, 24, 816, 816)
    g.lineWidth = 1.5
    g.strokeRect(35, 35, 794, 794)
    for (let y = 48; y < 820; y += 17) rect(664, y, 2, 8, ink + '88')
    text('中山大学  ·  东校园', 70, 104, 38)
    text('末 班 校 车', 65, 216, 89)
    text('单 程', 696, 149, 42)
    text('发车时间', 70, 390, 40)
    text('02:00', 66, 516, 124, ink, 'Georgia,serif')
    text('存 根', 696, 453, 42)
    text('上车地点：', 62, 704, 42)
    g.font = 'bold 65px Songti SC,serif'
    g.fillText(stopName(seed), 342, 708, 294)
    for (let i = 0; i < 28; i++) rect(696 + i * 4, 665, 1 + ((i * 7) % 3), 98)
    text('东 校', 702, 802, 28)
  } else {
    rect(46, 112, 770, 3, '#964f39')
    text(title(k), 56, 85, 49, '#853928')
    text(diary ? '日 记' : '东 校 园', 656, 82, 32)
    rows.forEach((line, i) => {
      const y = 122 + (i + 1) * lineHeight
      rect(44, y + 10, 776, 1.5, '#6a878963')
      text(
        line,
        48,
        y,
        size,
        diary ? '#233749' : ink,
        diary ? 'Kaiti SC, STKaiti, KaiTi, cursive' : 'Songti SC, SimSun, serif',
      )
    })
  }
  g.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < 12000; i++) rect(Math.random() * 864, Math.random() * h, 2, 1, '#64321013')
  c.textContent = title(k) + ' ' + content(k, seed)
  c.setAttribute('aria-label', c.textContent)
  if (!piece) return c
  // Crop transparent margins so the fragment sits at its actual pickup point.
  const strip = document.createElement('canvas')
  strip.width = c.width
  const scale = c.width / 864
  let top = 864,
    bottom = 0
  for (let x = 0; x <= 864; x += 6) {
    top = Math.min(top, edge(piece - 1, x))
    bottom = Math.max(bottom, edge(piece, x))
  }
  top = Math.floor(top * scale)
  strip.height = Math.ceil(bottom * scale) - top
  strip.dataset.top = top
  strip.getContext('2d').drawImage(c, 0, -top)
  strip.textContent = c.textContent
  strip.setAttribute('aria-label', c.textContent)
  return strip
}

// Print the damaged fields at low resolution as well as blurring them.
// This also works in browsers without CanvasRenderingContext2D.filter.
function drawPass(g, water, ink, rect, text) {
  const tint = water ? '#27688c' : '#23765f'
  const sans = 'system-ui, sans-serif'
  const band = g.createLinearGradient(0, 0, 864, 130)
  band.addColorStop(0, water ? '#132f49' : '#0a3838')
  band.addColorStop(1, tint)
  rect(0, 0, 864, 122, band)
  rect(0, 122, 864, 4, '#d3b985')
  for (let i = 0; i < 35; i++) {
    g.beginPath()
    g.moveTo(0, 400 + i * 5)
    g.bezierCurveTo(430, 590 - i * 4, 560, 340 + i * 7, 865, 220 + i * 6)
    g.strokeStyle = ink + '19'
    g.lineWidth = 1.4
    g.stroke()
  }
  text('中 山 大 学', 44, 64, 45, '#fffcdf')
  text('SUN YAT-SEN UNIVERSITY', 46, 98, 18, '#d0e3db', sans)
  text(water ? '热 水 卡' : '校 园 卡', 650, 64, 40, '#fff')
  text(water ? 'HOT WATER' : 'CAMPUS ID', 684, 96, 19, '#d0e3db', sans)
  const layer = document.createElement('canvas')
  function faded(x, y, w, h, scale, paint) {
    layer.width = Math.round(w / scale)
    layer.height = Math.round(h / scale)
    const c = layer.getContext('2d')
    c.scale(layer.width / w, layer.height / h)
    paint(c)
    g.save()
    g.beginPath()
    g.rect(x, y, w, h)
    g.clip()
    g.filter = 'blur(' + scale * 0.85 * g.getTransform().a + 'px)'
    g.drawImage(layer, x, y, w, h)
    g.restore()
  }
  rect(42, 157, 209, 265, '#fffef2')
  rect(48, 163, 197, 253, '#a4babc')
  faded(48, 163, 197, 253, 7, (c) => {
    c.fillStyle = '#14222a'
    c.fill(
      new Path2D(
        'M-12 265L4 217Q8 201 49 189L71 175L72 153Q50 139 47 111L40 109L35 83L41 80Q29 9 99 12Q162 9 155 83L163 85L156 112L149 115Q145 140 125 154L126 175L146 188Q194 201 197 224L207 265Z',
      ),
    )
    c.fillStyle = '#4c5b60'
    c.fill(new Path2D('M45 192L68 172L99 215L128 173L154 190L121 232L97 219L77 232Z'))
    c.fillStyle = '#293439'
    c.fill(new Path2D('M54 77L75 52L81 69L113 52L142 72Q145 157 98 160Q52 149 54 77'))
  })
  const fields = ['姓 名', water ? '宿 舍' : '单 位', '房 号']
  fields.forEach((v, i) => {
    text(v, 292, 215 + i * 88, 30, tint, sans)
    rect(292, 239 + i * 88, 507, 1.5, ink + '40')
  })
  text(water ? '至善园 4 号' : '超算中心', 439, 306, 48, ink, sans)
  text(water ? '7' : '3', 439, 395, 54, ink, sans)
  // Overlapping strokes leave no recoverable name or room number.
  for (const [x, y, w] of [
    [429, 151, 180],
    [476, 328, 88],
  ]) {
    faded(x, y, w, 83, 8, (c) => {
      c.fillStyle = ink
      for (let i = 0; i < 68; i++) {
        c.fillRect(12 + ((i * 37) % (w - 31)), 18 + ((i * 13) % 43), i % 3 ? 5 : 18, i % 3 ? 15 : 4)
      }
    })
  }
  rect(0, 453, 864, 87, ink + '17')
  for (let i = 0; i < 57; i++) rect(48 + i * 4.6, 476, 1 + ((i * 7) % 4), 39, ink)
  text('东 校 园', 637, 507, 29, ink, sans)
  g.strokeStyle = '#ffffff60'
  for (let i = 0; i < 20; i++) {
    g.beginPath()
    g.moveTo(455 + i * 7, 173 + (i % 5))
    g.lineTo(408 + i * 8, 226 - (i % 13))
    g.stroke()
  }
}
