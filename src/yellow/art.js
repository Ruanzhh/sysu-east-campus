import { T } from '../engine.js'

// Everything in the room is local, including the printed faces and the
// outdoor moonlit scene. The grain must match when reopening a saved room.
function noise(seed = 8443) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function paint(w, h, draw, x = 1, y = 1) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  draw(g, noise())
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  t.repeat.set(x, y)
  return t
}
function grain(c, r, w, h, n) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = r() > 0.45 ? '#fff3c519' : '#2a12141c'
    c.fillRect(r() * w, r() * h, 1 + r() * 1.54, 1 + r() * 2.4)
  }
}
function fleur(c, x, y, s) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  for (const a of [1, -1]) {
    c.scale(a, 1)
    c.fill(
      new Path2D(
        'M0 -48 Q19 -25 1 -6 C22 -37 47 -21 33 -2 Q33 -14 22 -9 Q10 -6 3 13 L14 9 Q13 22 1 19 L0 35Z',
      ),
    )
    c.beginPath()
    c.moveTo(0, 36)
    c.bezierCurveTo(52, 18, 40, -63, 9, -46)
    c.bezierCurveTo(-1, -41, 23, -28, 17, -40)
    c.stroke()
  }
  c.restore()
}
export function wallpaper() {
  return paint(
    512,
    512,
    (c, r) => {
      c.fillStyle = '#d59e4c'
      c.fillRect(0, 0, 512, 512)
      c.lineWidth = 2
      for (let j = 0; j <= 4; j++)
        for (let i = -1; i <= 4; i++) {
          const x = i * 128 + (j % 2) * 64,
            y = 128 * j
          c.strokeStyle = '#80532972'
          c.fillStyle = '#8a4a226e'
          c.beginPath()
          c.moveTo(x, y - 96)
          c.bezierCurveTo(x + 6, y - 46, x + 65, y - 78, x + 64, y)
          c.bezierCurveTo(x + 64, y + 68, x + 6, y + 48, x, y + 96)
          c.stroke()
          fleur(c, x, y, 0.93)
        }
      grain(c, r, 512, 512, 34000)
      for (let i = 0; i < 170; i++) {
        c.fillStyle = '#4528170c'
        c.fillRect(r() * 512, 0, r() * 6, 512)
      }
    },
    4,
    1.52,
  )
}
export function boards() {
  return paint(1024, 1024, (c, r) => {
    for (let i = 0; i < 18; i++) {
      const y = (i * 1024) / 18
      for (let x = -(i % 3) * 132; x < 1024; x += 396) {
        c.fillStyle = ['#693b24', '#80452c', '#7e482e', '#563523', '#895336'][Math.floor(r() * 5)]
        c.fillRect(x, y, 396, 58)
        for (let j = 0; j < 103; j++) {
          c.fillStyle = r() > 0.5 ? '#190f0817' : '#ffeaaa0c'
          c.fillRect(x + r() * 180, y + r() * 55, r() * 217, r() * 2)
        }
        c.strokeStyle = '#2a170e'
        c.lineWidth = 2
        c.strokeRect(x, y, 396, 57)
        c.fillStyle = '#231916'
        for (const dx of [9, 386]) for (const dy of [9, 46]) c.fillRect(x + dx, y + dy, 3, 3)
      }
    }
  })
}
export function carpet() {
  return paint(1024, 1024, (c, r) => {
    for (const [a, col] of [
      [0, '#331919'],
      [7, '#be8a3a'],
      [13, '#8c4835'],
      [23, '#efcc86'],
      [29, '#6f3225'],
      [80, '#d6aa59'],
      [87, '#421c16'],
      [90, '#d4a052'],
      [96, '#a57031'],
    ]) {
      c.fillStyle = col
      c.fillRect(a, a, 1024 - 2 * a, 1024 - 2 * a)
    }
    c.translate(512, 512)
    for (let j = 0; j < 4; j++) {
      for (let i = -9; i <= 9; i++) {
        c.fillStyle = '#eec478'
        c.strokeStyle = '#bd8255'
        fleur(c, i * 49, -457, 0.52)
      }
      c.rotate(Math.PI / 2)
    }
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        c.strokeStyle = '#572d2085'
        c.fillStyle = '#d7af5a'
        fleur(c, x * 90, y * 90, 0.79)
      }
    c.fillStyle = '#763825'
    c.strokeStyle = '#ddae54'
    c.lineWidth = 14
    for (let i = 0; i < 3; i++) {
      c.rotate(Math.PI / 4)
      c.fillRect(-148, -148, 296, 296)
      c.strokeRect(-148, -148, 296, 296)
    }
    c.fillStyle = '#ecc179'
    c.strokeStyle = '#b4763d'
    c.lineWidth = 1
    fleur(c, 0, 0, 3)
    c.setTransform(1, 0, 0, 1, 0, 0)
    grain(c, r, 1024, 1024, 120000)
  })
}
export function landscape() {
  return paint(768, 1024, (c, r) => {
    let g = c.createLinearGradient(0, 0, 0, 1024)
    g.addColorStop(0, '#06162a')
    g.addColorStop(0.62, '#7babc7')
    g.addColorStop(1, '#294b5a')
    c.fillStyle = g
    c.fillRect(0, 0, 768, 1024)
    g = c.createRadialGradient(551, 144, 47, 551, 144, 198)
    g.addColorStop(0, '#fffcd7')
    g.addColorStop(0.024, '#a6dbff88')
    g.addColorStop(1, '#87d4ef00')
    c.fillStyle = g
    c.fillRect(0, 0, 768, 500)
    function twig(x, y, len, angle, width) {
      const dx = x + Math.cos(angle) * len,
        dy = y + Math.sin(angle) * len
      c.lineWidth = width
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(dx, dy)
      c.stroke()
      if (width > 1.3) {
        twig(dx, dy, len * (0.81 + r() * 0.13), angle + 0.49 * r(), 0.73 * width)
        twig(dx, dy, len * (0.61 + r() * 0.18), angle - 0.62 * r(), 0.59 * width)
      }
    }
    c.lineCap = 'round'
    for (let i = 0; i < 32; i++) {
      c.strokeStyle = '#28445280'
      twig(r() * 768, 1100, 68 + r() * 72, -1.64, 8 + r() * 11)
    }
    c.strokeStyle = '#0a1824'
    twig(17, 1100, 206, -1.42, 51)
    twig(686, 1220, 182, -1.94, 24)
    for (let i = 0; i < 400; i++) {
      c.fillStyle = '#a8e0ff55'
      c.fillRect(r() * 768, r() * 1024, 1.3, r() * 40)
    }
    grain(c, r, 768, 1024, 17500)
  })
}
// The same window seen from the park. The lamp is behind old glass. A
// separate branch in front of the bars moves independently of the pane.
export function lampGlass() {
  return paint(512, 512, (g, r) => {
    const light = g.createRadialGradient(184, 330, 13, 228, 303, 363)
    light.addColorStop(0, '#fff4be')
    light.addColorStop(0.46, '#eeaa52')
    light.addColorStop(1, '#542822')
    g.fillStyle = light
    g.fillRect(0, 0, 512, 512)
    g.filter = 'blur(6px)'
    g.fillStyle = '#36191bc7'
    g.fill(new Path2D('M0 0H90Q0 217 33 328L51 512H0Z M512 0H410Q513 277 467 342L446 512H512Z'))
    g.fill(new Path2D('M0 453L512 446V512H0Z M366 454V385Q371 365 380 383V449Z M390 448V402H413V450Z'))
    g.filter = 'none'
    for (let i = 0; i < 280; i++) {
      const x = 512 * r(),
        y = 512 * r()
      g.fillStyle = '#fff7c936'
      g.fillRect(x, y, 1 + r(), 4 + r() * 17)
    }
    grain(g, r, 512, 512, 18000)
  })
}
export function bough() {
  return paint(768, 512, (g, r) => {
    g.fillStyle = g.strokeStyle = '#0a151b'
    g.lineCap = 'round'
    function fork(x, y, angle, length, width) {
      const u = x + length * Math.cos(angle),
        v = y + length * Math.sin(angle)
      g.beginPath()
      g.moveTo(x, y)
      g.lineWidth = width
      g.quadraticCurveTo((x + u) / 2, (y + v) / 2 + length * 0.13, u, v)
      g.stroke()
      if (width < 2) {
        for (let i = 0; i < 4; i++) {
          g.beginPath()
          g.ellipse(
            u + r() * 21 - 9,
            v + r() * 14 - 6,
            5 + r() * 8,
            3 + r() * 3,
            angle + r() * 1.7,
            0,
            2 * Math.PI,
          )
          g.fill()
        }
      } else {
        fork(u, v, angle + 0.36 * r(), length * 0.72, width * 0.69)
        fork(u, v, angle - 0.1 - 0.77 * r(), length * 0.68, width * 0.63)
      }
    }
    fork(-24, 13, 0.44, 208, 19)
    fork(806, 147, 3.26, 147, 17)
    fork(841, 314, 3.24, 104, 11)
  })
}
export function trace() {
  // The print described in the deposition has four almost equal fingers and no thumb.
  return paint(512, 256, (g, r) => {
    g.translate(370, 139)
    g.rotate(-0.19)
    g.fillStyle = '#620803'
    for (let j = -2; j <= 1; j++) {
      g.beginPath()
      g.ellipse(j * 21 + 10, -55, 8, 46 - Math.abs(j + 1) * 5, 0.1 * j, 0, Math.PI * 2)
      g.fill()
    }
    g.beginPath()
    g.ellipse(0, 21, 45, 52, -0.2, 0, Math.PI * 2)
    g.fill()
    for (let i = 0; i < 290; i++) {
      g.fillStyle = '#73151020'
      g.fillRect(-r() * 311 - 2, r() * 144 - 77, r() * 110, 1 + r() * 5)
    }
    g.globalCompositeOperation = 'destination-out'
    grain(g, r, 720, 720, 1)
    for (let i = 0; i < 3300; i++) {
      g.fillStyle = '#1118'
      g.fillRect(r() * 141 - 76, r() * 208 - 101, 0.6 + r() * 9, 0.4 + r() * 1.66)
    }
  })
}
export function leaflet(title, subtitle, mark = '更 正') {
  return paint(384, 512, (c, r) => {
    c.fillStyle = '#ffe3a6'
    c.fillRect(0, 0, 384, 512)
    c.lineWidth = 4
    c.strokeStyle = '#593527'
    c.strokeRect(19, 19, 346, 474)
    c.fillStyle = '#251a18'
    c.font = 'bold 56px Songti SC,serif'
    c.textAlign = 'center'
    c.fillText(title, 192, 95, 318)
    c.font = 'bold 27px Songti SC,serif'
    c.fillText(subtitle, 192, 151, 315)
    c.fillRect(40, 116, 304, 3)
    for (let i = 0; i < 13; i++) c.fillRect(41, 195 + i * 20, 168 + r() * 130, 4)
    c.translate(260, 379)
    c.rotate(-0.21)
    c.lineWidth = 7
    c.strokeStyle = '#b32d1b'
    c.strokeRect(-79, -38, 158, 76)
    c.fillStyle = '#b32d1b'
    c.font = 'bold 43px Songti SC,serif'
    c.fillText(mark, 0, 17, 130)
    c.setTransform(1, 0, 0, 1, 0, 0)
    grain(c, r, 384, 512, 9800)
  })
}

// The laboratory clock is frozen at Jacques' stated time, not game time.
export function dialFace() {
  return paint(320, 320, (g) => {
    g.fillStyle = '#fce7b8'
    g.fillRect(0, 0, 320, 320)
    g.translate(160, 160)
    g.fillStyle = '#30231a'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (let n = 0; n < 60; n++) {
      g.save()
      g.rotate((n * Math.PI) / 30)
      g.fillRect(-1, -151, n % 5 ? 2 : 4, n % 5 ? 6 : 12)
      g.restore()
    }
    g.font = 'bold 30px Georgia,serif'
    for (let i = 1; i <= 12; i++) {
      g.fillText(String(i), Math.sin((i * Math.PI) / 6) * 112, -Math.cos((i * Math.PI) / 6) * 112)
    }
    for (const [a, length] of [
      [Math.PI / 12, 66],
      [Math.PI, 102],
    ]) {
      g.save()
      g.rotate(a)
      g.fillRect(-4, -length, 8, length + 16)
      g.restore()
    }
    g.beginPath()
    g.arc(0, 0, 11, 0, Math.PI * 2)
    g.fill()
  })
}
export function sunrise() {
  return paint(512, 384, (c, r) => {
    const sky = c.createLinearGradient(0, 0, 0, 384)
    sky.addColorStop(0, '#7eb7ca')
    sky.addColorStop(0.6, '#ffdfa5')
    sky.addColorStop(1, '#e19752')
    c.fillStyle = sky
    c.fillRect(0, 0, 512, 384)
    const sun = c.createRadialGradient(189, 195, 12, 189, 195, 157)
    sun.addColorStop(0, '#fff8cd')
    sun.addColorStop(0.1, '#fff7c7')
    sun.addColorStop(0.2, '#ffefaf99')
    sun.addColorStop(1, '#ffedb000')
    c.fillStyle = sun
    c.fillRect(0, 0, 512, 384)
    for (const [layer, tint] of ['#bfa176', '#786e4e', '#4e5942'].entries()) {
      c.fillStyle = tint
      for (let i = 0; i < 110; i++) {
        const x = i * 5,
          h = 106 + 63 * Math.abs(Math.sin(x * 0.015 + layer * 2)) * (0.42 + 0.78 * r()) - layer * 41
        c.fillRect(x - 6, 384 - h, 13, h)
        c.beginPath()
        c.arc(x, 384 - h, 6 + r() * 16, 0, 2 * Math.PI)
        c.fill()
      }
    }
    grain(c, r, 512, 384, 4790)
  })
}
