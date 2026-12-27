import * as T from 'three'
import { randomStream } from './light.js'
import { paperwork, printSizes } from './paperwork.js'

// Pack the handwritten notes, stacks, covers and Chinese wayfinding into
// small shared sheets. No external fonts, photographs or network requests.
const paper = '#efebd6',
  pine = '#163d39',
  gold = '#dfbd87',
  red = '#902e27'
const song = '"Songti SC","STSong","SimSun",serif'
const hei = '"PingFang SC","Microsoft YaHei",sans-serif'
const colours = [
  '#76554a',
  '#213747',
  '#a69676',
  '#c1ae86',
  '#355043',
  '#9c5135',
  '#553b37',
  '#9b8d7b',
  '#4c5960',
  '#b9b9ac',
  '#928152',
  '#222826',
]
function draw(c, w, h, spec) {
  const [style, title = '', sub = '', note = ''] = spec.split('|')
  let seed = 1703
  for (const ch of spec) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0
  const rand = randomStream(seed)
  if (printSizes[style]) return paperwork(c, w, h, spec, rand)
  const rect = (x, y, a, b, colour) => {
    c.fillStyle = colour
    c.fillRect(x, y, a, b)
  }
  function text(str, x, y, size, colour = paper, weight = 500, font = hei, align = 'left', max = w - x) {
    c.fillStyle = colour
    c.font = weight + ' ' + size + 'px ' + font
    c.textAlign = align
    c.textBaseline = 'middle'
    c.fillText(str, x, y, max)
  }
  function centre(str, y, size, colour = paper, weight = 500, font = hei, max = w * 0.91) {
    text(str, w / 2, y, size, colour, weight, font, 'center', max)
  }
  const base = (col) => rect(0, 0, w, h, col)
  if (style === 'shelves') {
    base('#1c1916')
    for (let j = 0; j < 5; j++) {
      const floor = (h * (j + 1)) / 5,
        dy = h / 5
      for (let x = 1; x < w - 5; ) {
        const colour = colours[Math.floor(rand() * colours.length)]
        const width = (0.007 + rand() * 0.014) * w
        const tall = dy * (0.64 + rand() * 0.32)
        if (rand() < 0.055) {
          x += rand() * w * 0.04
          continue
        }
        for (let i = 0; i < 1 + rand() * 4 && x + width < w; i++) {
          const y = floor - tall
          rect(x, y, width - 1, tall, colour)
          rect(x, y, width * 0.14, tall, '#fff5dd42')
          rect(x + width * 0.8, y, width * 0.22, tall, '#130e0c5a')
          rect(x, y + 3, width - 1, 2, '#251c1760')
          for (let k = 0; k < 3 + rand() * 5; k++)
            rect(
              x + width * 0.35,
              y + dy * 0.12 + k * dy * 0.045,
              width * 0.32,
              dy * 0.026,
              rand() < 0.5 ? '#d5b474' : '#efe9ca',
            )
          rect(x + 1, floor - 0.212 * dy, width - 2, dy * 0.131, '#e7dcbf')
          rect(x + 1, floor - 0.16 * dy, width - 2, dy * 0.017, '#504f4b')
          rect(x, floor - 0.076 * dy, width - 1, 2, '#bd503e')
          x += width
        }
      }
      const dark = c.createLinearGradient(0, floor - dy, 0, floor)
      dark.addColorStop(0, '#0c0a0aa0')
      dark.addColorStop(0.4, '#120e0d04')
      dark.addColorStop(1, '#0003')
      rect(0, floor - dy, w, dy, dark)
      rect(0, floor - 3, w, 3, '#161412')
    }
  } else if (style === 'board') {
    base('#d7dcd6')
    // Ghost writing in the enamel and a still visible patch of fresh marker.
    for (let j = 0; j < 115; j++) {
      c.save()
      c.translate(rand() * w, rand() * h)
      c.rotate(rand() * 0.21 - 0.105)
      rect(
        -w * 0.125,
        0,
        w * (0.086 + rand() * 0.4),
        h * (0.01 + rand() * 0.06),
        rand() < 0.4 ? '#fefdf515' : '#35474407',
      )
      c.restore()
    }
    const pen = '"Kaiti SC",KaiTi,"STKaiti",' + song
    const ink = '#263e47',
      blue = '#345678'
    function stroke(x, y, u, v, colour = ink, width = 1.9) {
      c.strokeStyle = colour
      c.lineWidth = width
      c.beginPath()
      c.moveTo(w * x, h * y)
      c.quadraticCurveTo(w * ((x + u) / 2 + 0.003), h * ((y + v) / 2 + 0.009), w * u, h * v)
      c.stroke()
    }
    if (title === 'week') {
      text('本周安排', w * 0.08, h * 0.12, h * 0.103, blue, 600, pen)
      for (let i = 0; i < 8; i++) {
        const x = 0.065 + i * 0.122
        stroke(x, 0.222, x - 0.004, 0.875, blue, 1.4)
        if (i === 7) break
        text('一二三四五六日'[i], w * (x + 0.046), h * 0.291, h * 0.069, ink, 520, pen)
        text(
          ['选题', '查文献', '开会', '初稿', '校对', '汇报', '改稿'][i],
          w * (x + 0.013),
          h * 0.542,
          h * 0.078,
          blue,
          560,
          pen,
        )
        if (i < 5) stroke(x + 0.015, 0.662, x + 0.094, 0.42, red, 3)
      }
      for (const y of [0.222, 0.361, 0.728, 0.875]) stroke(0.061, y, 0.922, y + 0.002, ink, 1.4)
    } else if (title === 'studio') {
      text('校园空间调研', w * 0.062, h * 0.135, h * 0.098, ink, 560, pen)
      for (const s of [-1, 1]) {
        const x = 0.339 + s * 0.139
        stroke(x, 0.367, x + s * 0.091, 0.367)
        stroke(x + s * 0.091, 0.367, x + s * 0.091, 0.796)
        stroke(x + s * 0.091, 0.796, x, 0.796)
        stroke(x, 0.796, x, 0.367)
        for (let j = 0; j < 3; j++) stroke(x, 0.408 + j * 0.109, x + s * 0.089, 0.408 + j * 0.109, blue)
      }
      c.beginPath()
      c.arc(0.34 * w, 0.565 * h, 0.17 * h, 0, Math.PI * 2)
      c.stroke()
      stroke(0.34, 0.943, 0.34, 0.581, red, 2.7)
      stroke(0.34, 0.581, 0.374, 0.695, red)
      stroke(0.34, 0.581, 0.309, 0.696, red)
      text('中庭', w * 0.306, h * 0.515, h * 0.074, ink, 560, pen)
      text('1 : 200', w * 0.721, h * 0.44, h * 0.114, blue, 600, pen)
      text('动线 / 采光', w * 0.677, h * 0.675, h * 0.082, red, 560, pen)
    } else if (title === 'graph') {
      text('实验记录', w * 0.082, h * 0.141, h * 0.104, ink, 560, pen)
      stroke(0.11, 0.254, 0.11, 0.807)
      stroke(0.11, 0.807, 0.68, 0.807)
      for (let k = 0; k < 2; k++) {
        let y = 0.681
        for (let j = 0; j < 11; j++) {
          const next = 0.577 - j * 0.033 + rand() * 0.095 + 0.114 * k
          stroke(0.11 + j * 0.047, y, 0.157 + j * 0.047, next, k ? red : blue, 2.6)
          y = next
        }
      }
      text('对照组', w * 0.698, h * 0.443, h * 0.097, red, 520, pen)
      text('第二轮', w * 0.698, h * 0.648, h * 0.097, blue, 520, pen)
    } else if (title === 'interview') {
      text('模拟面试', w * 0.074, h * 0.17, h * 0.126, ink, 600, pen)
      stroke(0.071, 0.266, 0.38, 0.255, red)
      for (const [j, name] of ['一分钟介绍', '项目经历', '反问环节'].entries()) {
        text(j + 1 + '.   ' + name, w * 0.087, h * (0.41 + j * 0.184), h * 0.091, blue, 540, pen)
      }
      c.strokeStyle = ink
      c.lineWidth = 2.3
      c.beginPath()
      c.arc(0.735 * w, 0.49 * h, 0.262 * h, 0, Math.PI * 2)
      c.stroke()
      stroke(0.735, 0.49, 0.735, 0.282)
      stroke(0.735, 0.49, 0.807, 0.55, red)
      text('01 : 00', w * 0.665, h * 0.869, h * 0.081, red, 600, pen)
    } else {
      const labels = ['提纲', '分工', '初稿', '试讲']
      for (let j = 0; j < 4; j++) {
        const x = 0.145 + 0.218 * j,
          y = 0.5 + 0.145 * Math.sin(j * 2)
        c.strokeStyle = blue
        c.lineWidth = 2.1
        c.beginPath()
        c.ellipse(x * w, y * h, 0.085 * w, 0.121 * h, -0.05, 0, Math.PI * 2)
        c.stroke()
        text(labels[j], w * (x - 0.04), h * y, h * 0.095, ink, 520, pen)
        if (j < 3) stroke(x + 0.082, y, x + 0.142, 0.5 + 0.145 * Math.sin((j + 1) * 2), red)
      }
    }
  } else if (style === 'poster') {
    base(note === 'light' ? paper : red)
    const ink = note === 'light' ? red : paper
    text('中山大学图书馆     /     东校园', w * 0.075, h * 0.065, w * 0.041, ink)
    rect(w * 0.07, h * 0.1, w * 0.86, 2, ink)
    text(title, w * 0.065, h * 0.222, w * 0.144, ink, 750, song, 'left', w * 0.88)
    text(sub, w * 0.08, h * 0.33, w * 0.054, ink, 500, song)
    // Stepped facade, curtain wall and the two projecting wings.
    for (let k = 0; k < 10; k++) {
      let a = w * (0.06 + k * 0.026)
      c.strokeStyle = ink
      c.lineWidth = 1
      c.globalAlpha = 0.18
      c.beginPath()
      c.arc(a, h * 0.703, w * 0.42, 0, Math.PI * 2)
      c.stroke()
    }
    c.globalAlpha = 1
    for (let j = 0; j < 3; j++) {
      const x = [0, 0.235, 0.765][j] * w,
        top = [0.554, 0.45, 0.554][j] * h
      const width = (j === 1 ? 0.53 : 0.235) * w
      rect(x, top, width, h * 0.88 - top, ink)
      const cols = j === 1 ? 11 : 4
      for (let k = 0; k < cols; k++)
        for (let q = 0; q < 6; q++) {
          const th = (h * 0.88 - top) / 6
          rect(
            x + ((k + 0.19) * width) / cols,
            top + th * (q + 0.32),
            (width * 0.64) / cols,
            th * 0.55,
            note === 'light' ? paper : red,
          )
        }
    }
    text('EAST CAMPUS     /     EXHIBITION', w * 0.07, h * 0.944, w * 0.037, ink, 600)
  } else if (style === 'floor') {
    base(pine)
    rect(0, 0, w * 0.063, h, gold)
    centre(title, h * 0.366, Math.min(w * 0.86, h * 0.56), paper, 650, song)
    centre(sub, h * 0.765, w * 0.124, gold, 600)
    centre('EAST  CAMPUS  LIBRARY', h * 0.91, w * 0.06, '#98b4ac')
  } else if (style === 'plate') {
    base('#12453f')
    rect(w * 0.022, h * 0.08, w * 0.3, h * 0.84, paper)
    text(title, w * 0.17, h * 0.5, h * 0.48, pine, 700, hei, 'center', w * 0.27)
    text(sub, w * 0.37, h * 0.39, h * 0.34, paper, 620, hei, 'left', w * 0.58)
    text(note || 'SEMINAR ROOM', w * 0.37, h * 0.71, h * 0.134, gold, 500, hei, 'left', w * 0.56)
  } else if (style === 'exit') {
    base('#075b42')
    centre(title || '安全出口', h * 0.4, h * 0.49, '#e0ffca', 650)
    centre('E  X  I  T', h * 0.81, h * 0.214, '#b8f0c4')
  } else if (style === 'dial') {
    base('#091311')
    centre(title, h * 0.49, h * 0.85, '#ff754d', 600, 'monospace')
  } else if (style === 'monitor') {
    base('#0a2124')
    rect(0, 0, w, h * 0.142, '#1b4543')
    text('中山大学图书馆    ·    东校园', w * 0.047, h * 0.07, h * 0.064, '#9ec9b4', 600)
    for (let j = 0; j < 5; j++)
      rect(w * 0.412 + j * w * 0.041, h * 0.29 + j * 3, w * 0.023, h * 0.124 - j * 3, '#a8d7c3')
    centre(title, h * 0.55, h * 0.148, '#d5ead6', 600)
    centre(sub, h * 0.735, h * 0.065, '#afd2c5')
    for (let y = 0; y < h; y += 3) rect(0, y, w, 1, '#14252550')
    rect(w * 0.25, h * 0.874, w * 0.5, 2, '#6ab999')
  } else if (style === 'card' || style === 'plan') {
    base('#e9e0c4')
    rect(w * 0.07, h * 0.16, w * 0.86, 2, pine)
    text(title, w * 0.078, h * 0.095, w * 0.094, pine, 700, song, 'left', w * 0.86)
    const rows = sub.split('/')
    for (let k = 0; k < rows.length; k++) {
      const y = h * (0.23 + (k * 0.69) / rows.length)
      rect(w * 0.081, y + h * 0.039, w * 0.84, 1, '#819f9d')
      text(rows[k], w * 0.09, y, w * 0.058, '#2d4042', 500, song, 'left', w * 0.81)
    }
    if (note) {
      c.save()
      c.translate(w * 0.685, h * 0.84)
      c.rotate(-0.18)
      c.strokeStyle = '#a03129'
      c.lineWidth = w * 0.006
      c.strokeRect(-w * 0.205, -h * 0.041, w * 0.41, h * 0.078)
      text(note, 0, 0, w * 0.064, '#aa3528', 600, song, 'center', w * 0.36)
      c.restore()
    }
  } else if (style === 'cover') {
    const colour = colours[Math.floor(rand() * colours.length)]
    base(colour)
    rect(w * 0.057, 0, w * 0.012, h, '#0006')
    rect(w * 0.144, h * 0.147, w * 0.743, h * 0.247, '#f6edd7')
    centre(title, h * 0.263, w * 0.12, '#292d2a', 600, song, w * 0.69)
    centre('东校园馆藏', h * 0.878, w * 0.057, '#f9edd8')
  } else if (style === 'call') {
    base('#f5edd6')
    centre(title, h * 0.31, h * 0.48, pine, 700)
    rect(w * 0.08, h * 0.603, w * 0.84, h * 0.024, '#8a4a32')
    centre(sub, h * 0.804, h * 0.215, '#604638')
  } else if (style === 'leaf') {
    base('#dbcea9')
    for (let x of [0.074, 0.527])
      for (let k = 0; k < 20; k++) {
        rect(w * x, h * (0.128 + k * 0.039), w * (0.32 + 0.069 * rand()), h * 0.007, '#625f52')
      }
    rect(w * 0.495, 0, w * 0.012, h, '#8d846888')
  } else if (style === 'calendar') {
    base('#eee3cd')
    text('日期', w * 0.09, h * 0.12, w * 0.058, '#403429')
    text('今日计划', w * 0.43, h * 0.12, w * 0.085, pine, 700, song, 'left', w * 0.48)
    const entries = [
      '08:00   整理笔记',
      '10:30   小组讨论',
      '14:00   模拟面试',
      '16:30   改简历',
      '18:30   一起吃饭',
      '19:30   刷题',
      '22:00   归还图书',
    ]
    for (let i = 0; i < 7; i++) {
      let y = h * (0.245 + i * 0.088)
      rect(w * 0.06, y + h * 0.045, w * 0.88, 1, '#73877a')
      text(entries[i], w * 0.083, y, w * 0.065, '#333c40', 500, song)
      if (i === 4) {
        rect(w * 0.07, y, w * 0.6, 2, red)
        text('改天', w * 0.721, y, w * 0.073, red, 500, song)
      } else text('✓', w * 0.779, y, w * 0.087, '#245745')
    }
  } else {
    base(style === 'rust' ? '#7e3028' : style === 'brass' ? '#483728' : pine)
    rect(0, h * 0.926, w, h * 0.074, gold)
    centre(title, sub ? h * 0.38 : h * 0.46, h * (sub ? 0.41 : 0.6), paper, 600, song)
    if (sub) centre(sub, h * 0.737, h * 0.168, gold, 500)
  }
}
export function press(scale = 1) {
  const cache = new Map(),
    sheets = [],
    free = []
  const size = 2048
  // Tall book spines and wide shelf tags leave large holes when packed
  // row by row. Reuse the smallest free rectangle that fits the print.
  function allocate(width, height) {
    let slot
    for (const r of free) {
      if (r.w >= width && r.h >= height && (!slot || r.w * r.h < slot.w * slot.h)) slot = r
    }
    if (slot) free.splice(free.indexOf(slot), 1)
    else {
      const page = document.createElement('canvas')
      page.width = page.height = size
      const map = new T.CanvasTexture(page)
      map.anisotropy = 4
      map.colorSpace = T.SRGBColorSpace
      sheets.push(map)
      slot = { map, x: 0, y: 0, w: size, h: size }
    }
    const { map, x, y, w, h } = slot
    const dw = w - width,
      dh = h - height
    if (dw >= 44) free.push({ map, x: x + width, y, w: dw, h: dw <= dh ? height : h })
    if (dh >= 44) free.push({ map, x, y: y + height, w: dw <= dh ? w : width, h: dh })
    return slot
  }
  function region(spec, w, h) {
    // Reuse the same five facings across similar shelves. Signs are sized
    // for their physical scale, keeping the larger slots for close reading.
    const style = spec.split('|')[0]
    let ratio = w / h
    if (style === 'shelves') ratio = ratio < 1.55 ? 1.05 : ratio < 2.65 ? 2 : 3.85
    // The same edition can sit at different heights and thicknesses.
    if (style === 'spine') ratio = Number(spec.split('|')[2]) * 0.18
    if (style === 'edges') ratio = Number(spec.split('|')[1]) * 0.24
    if (style === 'cover') ratio = 0.747
    if (style === 'pin') ratio = 1
    if (style === 'sheet') ratio = 0.72
    const key = spec + '@' + Math.round(ratio * 100)
    if (cache.has(key)) return cache.get(key)
    const max =
      scale *
      ({
        shelves: ratio > 1.5 ? 578 : 399,
        poster: 480,
        calendar: 592,
        card: 352,
        plate: 326,
        leaf: 192,
        board: 552,
        floor: 220,
        cover: 167,
        dial: 154,
        call: 143,
        exit: 192,
        brass: 352,
      }[style] ??
        printSizes[style] ??
        432) *
      (scale < 1 && printSizes[style] ? 0.87 : 1)
    const a = Math.max(38, Math.ceil(max * Math.min(1, ratio))),
      b = Math.max(38, Math.ceil(max / Math.max(1, ratio)))
    const { x, y, map } = allocate(a + 6, b + 6),
      ctx = map.image.getContext('2d', { alpha: false })
    ctx.save()
    ctx.translate(x + 3, y + 3)
    ctx.beginPath()
    ctx.rect(0, 0, a, b)
    ctx.clip()
    draw(ctx, a, b, spec)
    ctx.restore()
    const uv = {
      map,
      l: (x + 4) / size,
      r: (x + 2 + a) / size,
      b: 1 - (y + 2 + b) / size,
      t: 1 - (y + 4) / size,
    }
    cache.set(key, uv)
    return uv
  }
  return { region, sheets }
}
