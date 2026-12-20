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
// The actual D-building gallery stays visible. Only the two independently
// numbered halves of the clue are drawn onto the glass and the puddle.
export function reflectionPlate(value, under, seed, step) {
  return paint(640, 208, (c, w, h) => {
    const rand = randomFor(seed + step * 317)
    rect(c, under ? '#1b404b' : '#174442', 0, 0, w, h)
    c.strokeStyle = '#cdc497'
    c.lineWidth = 4
    c.strokeRect(9, 9, w - 18, h - 18)
    if (under) {
      c.translate(0, h)
      c.scale(1, -1)
    }
    ink(c, value, w / 2, 93, 123, under ? '#a5d5d8' : '#f8e7bf', 'monospace')
    for (let i = 0; i < 3; i++)
      rect(c, i <= step ? '#f3c977' : '#203638', w / 2 - 63 + 44 * i, 168, 36, 9)
    if (under)
      for (let i = 0; i < 100; i++) {
        const y = Math.floor(rand() * h)
        c.drawImage(c.canvas, 0, y, w, 2, rand() * 16 - 8, h - y - 2, w, 2)
        rect(c, 'rgba(110,192,209,.18)', rand() * w, rand() * h, rand() * 183, 1 + rand() * 3)
      }
    grain(c, rand, 12)
  })
}
