import { T } from '../engine.js'
import { randomFor } from './layout.js'

export function paint(w, h, fn) {
  const image = document.createElement('canvas')
  image.width = w
  image.height = h
  const c = image.getContext('2d')
  fn(c, w, h)
  const tx = new T.CanvasTexture(image)
  tx.colorSpace = T.SRGBColorSpace
  tx.anisotropy = 4
  return tx
}
function rect(c, color, x, y, w, h) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
export function ink(c, words, x, y, size, color = '#edeed9', family = 'sans-serif', weight = 700) {
  c.fillStyle = color
  c.font = weight + ' ' + size + 'px ' + family
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillText(words, x, y)
}
function grain(c, rand, strength, rows = 0) {
  const { width: w, height: h } = c.canvas
  const data = c.getImageData(0, 0, w, h)
  for (let y = 0; y < h; y++) {
    const dy = (rand() - 0.5) * rows
    for (let x = 0; x < w; x++) {
      const v = (rand() + rand() - 1) * strength + dy
      const k = (x + y * w) * 4
      for (let j = 0; j < 3; j++) data.data[k + j] += v
    }
  }
  c.putImageData(data, 0, 0)
}
function stain(c, rand, n, range, w, h, hue = '73,48,18') {
  for (let i = 0; i < n; i++) {
    const x = w * rand(),
      y = h * rand(),
      r = range * (0.1 + rand())
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, 'rgba(' + hue + ',' + (0.05 + rand() * 0.2) + ')')
    g.addColorStop(1, 'rgba(' + hue + ',0)')
    rect(c, g, x - r, y - r, 2 * r, 2 * r)
  }
}
function grid(c, w, h, n, m, base, grout, rand) {
  rect(c, grout, 0, 0, w, h)
  const dx = w / n,
    dy = h / m
  for (let x = 0; x < n; x++)
    for (let y = 0; y < m; y++) {
      const u = x * dx,
        v = y * dy
      rect(c, base, u + 1, v + 1, dx - 2, dy - 2)
      rect(c, 'rgba(16,20,21,' + rand() * 0.095 + ')', u + 1, v + 1, dx - 2, dy - 2)
      rect(c, '#ffffff30', u + 2, v + 2, dx - 3, 1)
      rect(c, '#080c0e35', u + 2, v + dy - 3, dx - 2, 1.5)
    }
}
export function surface(level, kind) {
  const rand = randomFor(293 + level + kind.length)
  return paint(512, 512, (c, w, h) => {
    if (kind === 'ceiling') {
      if (level === 0) {
        grid(c, w, h, 6, 6, '#c9c6ad', '#5b5845', rand)
        for (let x = 3; x < w; x += 5)
          for (let y = 3; y < h; y += 5) if (rand() < 0.7) rect(c, '#29271f44', x, y, 1, 1.6)
      } else
        grid(c, w, h, 3, 2, ['', '#456165', '#49473b', '#413e38', '#82a6ad'][level], '#15242b', rand)
      stain(c, rand, 26, 68, w, h)
    } else if (kind === 'floor') {
      if (level === 0) {
        rect(c, '#9e855a', 0, 0, w, h)
        for (let i = 0; i < 32; i++) rect(c, i % 2 ? '#cbba8c0e' : '#311e1314', 0, i * 16, 512, 15)
        for (let i = 0; i < 11000; i++) {
          const x = rand() * w,
            y = rand() * h
          rect(c, i % 2 ? '#2117142b' : '#e5dcc531', x, y, 1 + rand() * 5, 1.8)
        }
        stain(c, rand, 18, 110, w, h, '46,30,12')
      } else if (level === 2) {
        grid(c, w, h, 3, 16, '#8b643e', '#372e25', rand)
        for (let i = 0; i < 720; i++)
          rect(c, i % 2 ? '#20171720' : '#b99b703b', rand() * w, rand() * h, rand() * 180, rand() * 2)
      } else if (level === 3) {
        grid(c, w, h, 3, 3, '#817d72', '#474c4e', rand)
        for (const x of [36, 462]) rect(c, '#d0a348', x, 0, 14, 512)
        rect(c, '#dcd4b9', 249, 98, 14, 280)
      } else
        grid(
          c,
          w,
          h,
          level === 1 ? 14 : 6,
          level === 1 ? 14 : 6,
          level === 1 ? '#397c88' : '#8cafad',
          '#27454a',
          rand,
        )
      stain(c, rand, 24, 41, w, h, '11,18,18')
    } else if (level === 0) {
      rect(c, '#e8d7a1', 0, 0, w, h)
      for (let x = 0; x < w; x += 32) {
        rect(c, '#9f895e40', x, 0, 2, h)
        for (let y = 8; y < h; y += 32) {
          const v = y + (x % 64 ? 16 : 0)
          c.fillStyle = '#82744633'
          c.beginPath()
          c.moveTo(x + 16, v - 11)
          c.lineTo(x + 21, v)
          c.lineTo(x + 16, v + 11)
          c.lineTo(x + 11, v)
          c.fill()
          rect(c, '#be9d6e66', x + 9, v - 1, 14, 2)
        }
      }
      rect(c, '#b8a271', 0, 339, w, 161)
      rect(c, '#eee0bf', 0, 342, w, 4)
      rect(c, '#706044', 0, 348, w, 6)
      for (let x = 0; x < w; x += 16) rect(c, '#87754955', x, 357, 2, 155)
      stain(c, rand, 42, 85, w, h)
      for (let k = 0; k < 70; k++) rect(c, '#53372111', rand() * w, 0, rand() * 8, rand() ** 3 * 260)
    } else {
      const n = [0, 12, 5, 12, 7][level]
      grid(
        c,
        w,
        h,
        n,
        level === 2 ? 2 : n,
        ['', '#b0d5cc', '#706555', '#c5c5ac', '#9ebdb9'][level],
        '#2b383c',
        rand,
      )
      const edge = level === 2 ? '#28352a' : level === 1 ? '#256770' : '#902f22'
      rect(c, edge, 0, 292, w, level === 2 ? 210 : 30)
      rect(c, edge, 0, 328, w, 6)
      if (level === 1) rect(c, '#0f647e99', 0, 390, w, 122)
      if (level === 3) rect(c, '#393e43', 0, 353, w, 160)
      stain(c, rand, 42, 70, w, h, '22,31,29')
      for (let k = 0; k < 38; k++) rect(c, '#271b1125', rand() * w, 0, rand() * 8, rand() ** 4 * 310)
    }
    if (kind === 'wall') {
      const g = c.createLinearGradient(0, 0, 0, h)
      g.addColorStop(0, '#130e10aa')
      g.addColorStop(0.12, '#110c0f00')
      g.addColorStop(0.73, '#16141705')
      g.addColorStop(1, '#11121592')
      rect(c, g, 0, 0, w, h)
    }
    grain(c, rand, kind === 'floor' ? 29 : 17, level === 0 ? 5 : 1)
  })
}

export function plate(top, bottom = '', accent = '#95efbc', background = '#142525') {
  return paint(512, 160, (c, w, h) => {
    rect(c, background, 0, 0, w, h)
    c.strokeStyle = accent
    c.lineWidth = 3
    c.strokeRect(7, 7, w - 14, h - 14)
    ink(c, top, 256, bottom ? 62 : 82, Math.min(68, Math.floor(440 / top.length)), accent)
    if (bottom) ink(c, bottom, 256, 121, 25, accent, 'monospace', 500)
    for (const x of [20, 492]) for (const y of [19, 141]) rect(c, '#b5b59b', x - 2, y - 2, 4, 4)
    grain(c, randomFor(top.length), 14)
  })
}

export function clockFace(minutes) {
  return paint(384, 384, (c) => {
    c.translate(192, 192)
    c.fillStyle = '#f0e7cc'
    c.beginPath()
    c.arc(0, 0, 191, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = '#2c231b'
    c.lineWidth = 12
    c.stroke()
    for (let i = 0; i < 60; i++) {
      c.rotate(Math.PI / 30)
      rect(c, '#403b36', i % 5 ? -1 : -3, -174, i % 5 ? 2 : 6, i % 5 ? 8 : 16)
    }
    for (let i = 1; i <= 12; i++)
      ink(c, i, 134 * Math.sin((i * Math.PI) / 6), -134 * Math.cos((i * Math.PI) / 6), 32, '#292b2a')
    ink(c, '中 大  •  东', 0, -58, 13, '#866440')
    ink(c, '公 共 教 学', 0, 65, 16, '#886b46')
    for (const [angle, len, width, color] of [
      [(2 + minutes / 60) * 5, 83, 12, '#33261e'],
      [minutes, 130, 7, '#941f10'],
    ]) {
      c.save()
      c.rotate((angle * Math.PI) / 30)
      rect(c, color, -width / 2, -len, width, len + 19)
      c.restore()
    }
    c.fillStyle = '#b44124'
    c.beginPath()
    c.arc(0, 0, 11, 0, Math.PI * 2)
    c.fill()
  })
}

export function arrow(color) {
  return paint(128, 128, (c) => {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(64, 5)
    for (const [x, y] of [
      [117, 58],
      [96, 76],
      [78, 57],
      [78, 120],
      [50, 120],
      [50, 57],
      [32, 76],
      [11, 58],
    ])
      c.lineTo(x, y)
    c.fill()
  })
}

export function stacks(seed) {
  const rand = randomFor(seed)
  return paint(768, 640, (c, w, h) => {
    rect(c, '#191914', 0, 0, w, h)
    for (let shelf = 0; shelf < 5; shelf++) {
      for (let k = 0; k < 3; k++) {
        const y = shelf * 128 + 119
        let x = k * 256 + 9
        while (x < (k + 1) * 256 - 24) {
          let bw = 12 + Math.floor(rand() * 14),
            bh = 72 + rand() * 34
          c.save()
          c.translate(x, y)
          c.rotate(rand() < 0.14 ? -rand() * 0.18 : 0)
          const color = [
            '#353d31',
            '#6e4631',
            '#763c29',
            '#6e7d6e',
            '#403c32',
            '#967951',
            '#45483a',
            '#44302d',
          ][Math.floor(rand() * 8)]
          rect(c, color, 0, -bh, bw, bh)
          rect(c, '#15151475', bw - 2, -bh, 2, bh)
          rect(c, '#cec8a6', 2, -19, bw - 4, 12)
          rect(c, '#54362c', 2, -12, bw - 4, 2)
          for (let k = 0; k < 3; k++) rect(c, '#d8b7828a', bw * 0.3, -bh + 14 + k * 8, bw * 0.4, 4)
          c.restore()
          x += bw + (rand() < 0.06 ? 25 : 1)
        }
        rect(c, '#86654c', k * 256, shelf * 128, 8, 128)
      }
      rect(c, '#856851', 0, 119 + shelf * 128, w, 10)
      rect(c, '#161712ac', 0, 129 + shelf * 128, w, 8)
    }
    grain(c, rand, 18)
  })
}
export function notice(seed) {
  const rand = randomFor(seed)
  return paint(512, 384, (c, w, h) => {
    rect(c, '#6f5940', 0, 0, w, h)
    rect(c, '#223b34', 12, 12, w - 24, h - 24)
    ink(c, '公 共 教 学 楼       /       失 物 招 领', w / 2, 49, 24)
    for (let i = 0; i < 6; i++) {
      c.save()
      c.translate(37 + (i % 3) * 152, 84 + Math.floor(i / 3) * 142)
      c.rotate(rand() * 0.12 - 0.06)
      rect(c, '#0003', 3, 5, 126, 122)
      rect(c, i % 2 ? '#d9c492' : '#e4ded1', 0, 0, 126, 122)
      rect(c, '#8e2a17', 57, 3, 9, 7)
      ink(c, ['借用登记', '紧急通知', '校 卡', '停 课', '寻 人', '点 名'][i], 62, 28, 17, '#492d20')
      for (let j = 0; j < 7; j++) rect(c, '#615445aa', 10, 49 + j * 9, 50 + rand() * 50, 3)
      c.restore()
    }
    grain(c, rand, 20)
  })
}

// A painted exterior beyond the rain glass. The room number in the water is
// drawn separately so it can disagree with the lit sign above it.
export function windowView(wall, water, seed = 123, progress = 0) {
  return paint(768, 664, (c, w, h) => {
    const rand = randomFor(seed)
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#314563')
    sky.addColorStop(0.36, '#ffb286')
    sky.addColorStop(0.53, '#f7c396')
    sky.addColorStop(0.54, '#506c72')
    sky.addColorStop(1, '#132937')
    rect(c, sky, 0, 0, w, h)
    if (wall) {
      c.fillStyle = '#ffe2b9'
      c.beginPath()
      c.arc(574, 189, 45, 0, Math.PI * 2)
      c.fill()
    }
    for (let x = 0; x < w; x += 128) {
      let y = 160 + rand() * 125
      rect(c, '#53616a', x, y, 118, 360 - y)
      for (let u = 0; u < 7; u++)
        for (let v = 0; v < 6; v++)
          rect(c, rand() < 0.1 ? '#fada92' : '#233844', x + 8 + u * 15, y + 9 + v * 21, 11, 12)
    }
    for (let i = 0; i < 150; i++) {
      c.fillStyle = rand() < 0.6 ? '#233839' : '#192f34'
      c.beginPath()
      c.arc(rand() * w, 312 + rand() * 35, rand() * 47, 0, Math.PI * 2)
      c.fill()
    }
    rect(c, '#141f26', 0, 351, w, 20)
    for (let y = 374; y < h; y += 2)
      c.drawImage(c.canvas, 0, Math.floor(368 - (y - 374) * 1.15), w, 2, rand() * 12 - 6, y, w, 2)
    rect(c, '#17465966', 0, 373, w, h - 373)
    if (wall) {
      function sign(id) {
        rect(c, '#16242b', 133, 73, 502, 185)
        rect(c, '#e5c792', 136, 78, 496, 8)
        ink(c, id, w / 2, 173, 154, '#ffe7b6', 'monospace')
      }
      sign(wall)
      for (let i = 0; i < 3; i++) {
        const x = 288 + i * 96
        rect(c, '#13222a', x - 40, 24, 80, 46)
        rect(c, i < progress ? '#9effcb' : '#8d4634', x - 30, 34, 60, 26)
      }
      // Etched onto the pane between the classroom and its reflection.
      rect(c, '#142025df', 222, 298, 324, 89)
      ink(c, '= ↑    ≠ ↶', w / 2, 342, 56, '#f3dba5')
      c.save()
      c.translate(0, 708)
      c.scale(1, -1)
      c.globalAlpha = 0.92
      sign(water)
      c.restore()
    }
    for (let i = 0; i < 630; i++)
      rect(
        c,
        rand() < 0.5 ? '#efcfa124' : '#001b3726',
        rand() * w,
        372 + rand() * 290,
        rand() * 47 + 10,
        1 + rand() * 3,
      )
    for (let i = 0; i < 260; i++) rect(c, '#ede9e314', rand() * w, rand() * h, 1, rand() ** 2 * 102)
    grain(c, rand, 10, 6)
  })
}
