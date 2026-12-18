import { length as L, width as W, radius as R, pockets, colors, targets } from './poolGame.js'
import { trace } from './poolAim.js'

const pad = 52,
  w = L + pad * 2,
  h = W + pad * 2
const { sin, cos, abs, PI, min, max } = Math
function disc(c, x, y, r, fill, stroke, line = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, PI * 2)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = line
    c.stroke()
  }
}
function shade(g, ...colors) {
  colors.forEach((clr, i) => g.addColorStop(i / (colors.length - 1), clr))
  return g
}

function table() {
  const tile = document.createElement('canvas')
  tile.width = w * 2
  tile.height = h * 2
  const c = tile.getContext('2d')
  c.scale(2, 2)
  c.translate(pad, pad)
  function panel(p, r, fill) {
    c.beginPath()
    c.roundRect(-p, -p, L + 2 * p, W + 2 * p, r)
    c.fillStyle = fill
    c.fill()
  }
  panel(49, 41, '#040d12')
  panel(47, 39, '#5f422d')
  panel(
    45,
    37,
    shade(
      c.createLinearGradient(0, -45, 0, W + 45),
      '#cc8c57',
      '#602e18',
      '#371817',
      '#6a3521',
      '#311a14',
    ),
  )
  // Straight-grain walnut, thin brass inlay and mirrored diamond sights.
  for (let p = 43; p > 15; p -= 1.35) {
    c.beginPath()
    c.roundRect(-p, -p, L + p * 2, W + p * 2, p * 0.88)
    c.strokeStyle = sin(p * 5) > 0 ? '#ffcb8020' : '#21000135'
    c.lineWidth = 0.76
    c.stroke()
  }
  for (const p of [42, 19]) {
    c.beginPath()
    c.roundRect(-p, -p, L + p * 2, W + p * 2, p * 0.93)
    c.lineWidth = 1.4
    c.strokeStyle = '#e6bb7a'
    c.stroke()
  }
  function diamond(x, y) {
    c.beginPath()
    c.moveTo(x, y - 5)
    c.lineTo(x + 3.5, y)
    c.lineTo(x, y + 5)
    c.lineTo(x - 3.5, y)
    c.closePath()
    c.fillStyle = '#ffe6ac'
    c.fill()
  }
  for (let y of [-30, W + 30]) for (let i = 1; i < 8; i++) if (i !== 4) diamond(i * 125, y)
  for (let x of [-30, L + 30]) for (let i = 1; i <= 3; i++) diamond(x, i * 125)
  panel(17, 16, '#08242a')
  const felt = shade(
    c.createRadialGradient(445, 192, 10, 500, 250, 609),
    '#1ea78d',
    '#0b8f80',
    '#045a55',
  )
  panel(14, 14, felt)
  // Fixed, fine cloth weave. Cached once, never regenerated per frame.
  let seed = 17
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 105000; i++) {
    c.fillStyle = i % 2 ? '#ceffed13' : '#092b2619'
    c.fillRect(rand() * L, rand() * W, 0.55 + rand() * 0.85, 0.7)
  }
  c.fillStyle = '#f5ffea4d'
  c.fillRect(249.6, 0, 0.85, W)
  for (const x of [250, 750]) disc(c, x, 250, 3, '#f3ffe6ab')
  function rail(x, y, a, d, side) {
    c.save()
    c.translate(x, y)
    c.rotate(a)
    c.beginPath()
    c.moveTo(30, 0)
    c.lineTo(d - (side ? 24 : 30), 0)
    c.lineTo(d - 16, -15)
    c.lineTo(16, -15)
    c.closePath()
    c.shadowColor = '#001716a6'
    c.shadowBlur = 14
    c.shadowOffsetY = 7
    c.fillStyle = shade(c.createLinearGradient(0, -15, 0, 1), '#277e70', '#3bd0a5', '#0b775e', '#033d38')
    c.fill()
    c.restore()
  }
  for (let i = 0; i < 2; i++) {
    rail(i * 500, 0, 0, 500, true)
    rail(L - i * 500, W, PI, 500, true)
  }
  rail(0, W, -PI / 2, W, false)
  rail(L, 0, PI / 2, W, false)
  for (const [a, b] of pockets) {
    const side = a === L / 2
    const x = a + (side ? 0 : a ? -5 : 5),
      y = b + (b ? -5 : 5)
    const r = side ? 24 : 27
    disc(c, x, y, r + 7, '#45261b', '#e2ab66', 2.4)
    disc(c, x, y, r + 4, '#241917', '#0c1918', 2)
    disc(
      c,
      x,
      y,
      r,
      shade(c.createRadialGradient(x, y + 1, 3, x, y + 1, r), '#000203', '#02080b', '#172126'),
      '#060f15',
      3,
    )
    c.beginPath()
    c.arc(x, y, r - 3, 0.21, 2.87)
    c.lineWidth = 1.5
    c.strokeStyle = '#7c786147'
    c.stroke()
  }
  return tile
}

function ball(c, n, b, vertical) {
  c.save()
  c.translate(b.x, b.y)
  if (vertical) c.rotate(PI / 2)
  disc(c, 1.7, 3.2, R + 1, '#0013117a')
  disc(c, 0, 0, R, n > 8 ? '#fff7e7' : colors[n], '#00161463', 1)
  if (n > 8) {
    c.save()
    c.clip()
    c.rotate(0.45 * sin(2 * n + (b.x + b.y) * 0.015))
    c.fillStyle = colors[n]
    c.fillRect(-R, -R * 0.66, 2 * R, 1.32 * R)
    c.restore()
  }
  if (n) {
    disc(c, 0, 0, 6.7, '#fffdf5')
    c.fillStyle = '#090e19'
    c.font = n < 10 ? '900 11px Arial' : '900 9.7px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(n, 0, 0.55)
  }
  const gloss = c.createRadialGradient(-3, -4, 1, -1, -2, R + 2)
  gloss.addColorStop(0, '#ffffff30')
  gloss.addColorStop(0.57, '#ffffff00')
  gloss.addColorStop(1, '#0413208f')
  disc(c, 0, 0, R, gloss)
  disc(c, -4.4, -7, 2.3, '#ffffffbd')
  c.restore()
}

function guide(c, g, b, angle, amount, spin) {
  const hit = trace(g.balls, b, angle)
  const warn = hit.pocket || (hit.n && !targets(g).includes(hit.n))
  const color = warn ? '#ff9083' : '#fffdec'
  function line(a, t, d, stroke, dash = []) {
    c.setLineDash(dash)
    c.strokeStyle = stroke
    c.lineWidth = 2.3
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(a.x + cos(t) * d, a.y + sin(t) * d)
    c.stroke()
    c.setLineDash([])
  }
  c.save()
  c.lineCap = 'round'
  line(b, angle, hit.distance, color, [6, 7])
  disc(c, hit.x, hit.y, R, '#ffffff21', color, 2)
  if (!hit.pocket) {
    const from = hit.n ? g.balls[hit.n] : hit
    const limit = trace(g.balls, from, hit.normal, hit.n)
    const d = min(limit.distance, hit.n ? 180 : 136)
    line(from, hit.normal, d, hit.n ? color : '#ffe292')
    if (limit.pocket && limit.distance <= d) disc(c, limit.x, limit.y, R * 1.36, null, '#ffed9a', 3)
    if (hit.n) {
      const cut = sin(angle - hit.normal)
      const roll = spin * cos(angle - hit.normal) * 0.34
      const delta = Math.hypot(roll, cut)
      if (delta > 0.1) line(hit, hit.normal + Math.atan2(cut, roll), 100 * delta, '#97ffe4')
    }
  }
  c.translate(b.x, b.y)
  c.rotate(angle)
  c.translate(-R - 7 - amount * 128, 0)
  c.shadowColor = '#011d2299'
  c.shadowOffsetY = 3
  c.shadowBlur = 5
  c.fillStyle = shade(c.createLinearGradient(0, -5, 0, 6), '#a56031', '#fff4c4', '#d49d5c', '#572812')
  c.beginPath()
  c.moveTo(0, -3.7)
  c.lineTo(-405, -7)
  c.lineTo(-405, 7)
  c.lineTo(0, 3.7)
  c.fill()
  c.shadowColor = 'transparent'
  c.fillStyle = '#261820'
  c.fillRect(-407, -7, 174, 14)
  c.fillStyle = '#bd6330'
  c.fillRect(-403, -5, 90, 3)
  c.fillStyle = '#ffe1a1'
  for (const x of [-396, -319, -309, -245, -239]) c.fillRect(x, -7, 2.5, 14)
  c.fillStyle = '#fffcec'
  c.fillRect(-12, -3.9, 10, 7.8)
  c.fillStyle = '#246a9c'
  c.fillRect(-3, -3.8, 4, 7.6)
  c.restore()
  return { warn, label: hit.n ? hit.n + ' 号球' : hit.pocket ? '白球直落' : '碰库' }
}

export function poolSurface(canvas) {
  const c = canvas.getContext('2d')
  let vertical, scale, board
  function point(e) {
    const rect = canvas.getBoundingClientRect()
    const a = (e.clientX - rect.left - rect.width / 2) / scale,
      b = (e.clientY - rect.top - rect.height / 2) / scale
    return { x: L / 2 + (vertical ? -b : a), y: W / 2 + (vertical ? a : b) }
  }
  function draw(g, { balls, cue, angle, aim, pull, placing, spin, stroke }) {
    const cw = canvas.clientWidth,
      ch = canvas.clientHeight
    if (!cw || !ch) return
    vertical = cw < ch
    scale = min(cw / (vertical ? h : w), ch / (vertical ? w : h))
    const dpi = min(devicePixelRatio || 1, 2)
    const pw = Math.round(cw * dpi),
      ph = Math.round(ch * dpi)
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw
      canvas.height = ph
    }
    c.resetTransform()
    c.clearRect(0, 0, pw, ph)
    c.translate(pw / 2, ph / 2)
    c.scale(scale * dpi, scale * dpi)
    if (vertical) c.rotate(-PI / 2)
    c.translate(-L / 2, -W / 2)
    board ??= table()
    c.drawImage(board, -pad, -pad, w, h)
    // Faint house mark printed into the cloth, under the ball paths.
    c.save()
    c.translate(500, 250)
    if (vertical) c.rotate(PI / 2)
    c.globalAlpha = 0.19
    c.fillStyle = '#064338'
    c.textAlign = 'center'
    c.font = '900 44px Georgia,serif'
    c.fillText('筱 园', 0, 6)
    c.font = 'bold 12px Arial'
    c.fillText('X I A O Y U A N    •    8   B A L L', 0, 36)
    c.restore()
    const prediction = aim ? guide(c, g, cue, angle, pull, spin) : null
    // Ease pocketed balls into the nearest mouth without delaying physics.
    if (stroke)
      for (const { x, y, n, at } of stroke.drops) {
        const t = min(1, max(0, (stroke.time - at) / 0.24))
        if (t >= 1) continue
        const X = Math.round(x / (L / 2)) * (L / 2),
          Y = y < W / 2 ? 0 : W
        c.save()
        c.globalAlpha = 1 - t * t
        disc(c, X, Y, 26 + 13 * t, null, n ? '#ffe2a3' : '#ff9787', 3)
        c.translate(x + (X - x) * t, y + (Y - y) * t)
        c.scale(1 - t, 1 - t)
        ball(c, n, { x: 0, y: 0 }, vertical)
        c.restore()
      }
    if (placing) disc(c, cue.x, cue.y, R + 7, '#d6ffcf77', '#ffdb70', 3)
    for (let i = 0; i < balls.length; i++) {
      const b = !i && cue ? cue : balls[i]
      if (b) ball(c, i, b, vertical)
    }
    return prediction
  }
  return {
    draw,
    point,
    get scale() {
      return scale
    },
    clear() {
      board = null
      canvas.width = 1
    },
  }
}
