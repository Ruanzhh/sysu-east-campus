import { randomFor } from './layout.js'

// Draw once for a single-player keepsake or advance with the room's existing
// short cutscene. Only the ripples and passing scenery move, never the menu.
export function departure(c, id, t) {
  const river = id === 4,
    north = id === 8,
    rand = randomFor(217 + id)
  const horizon = 296,
    sun = 795
  function rect(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function circle(x, y, r, color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  function stroke(x, y, u, v, color, width = 1) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
  }
  function glow(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    circle(x, y, r, g)
  }
  const sky = c.createLinearGradient(0, 0, 0, 540)
  const colors = river
    ? ['#2d5869', '#c29c85', '#ffe4ac', '#599094', '#12303f']
    : north
      ? ['#172337', '#945866', '#ffc784', '#474751', '#132132']
      : ['#0c1420', '#482831', '#d56843', '#272532', '#090d18']
  colors.forEach((color, i) => sky.addColorStop([0, 0.36, 0.545, 0.61, 1][i], color))
  rect(0, 0, 1120, 540, sky)
  glow(sun, 208, 202, '#ffbe6085')
  circle(sun, 208, river ? 38 : 28, river ? '#fffbd0' : '#ffdfac')
  for (let i = 0; i < 38; i++)
    rect(rand() * 1120, 99 + rand() * 168, 40 + rand() * 180, 1 + rand() * 4, '#ffe3bc25')
  // The skyline has three depths. The nearest layer drifts past the glass.
  for (let layer = 0; layer < 3; layer++) {
    const tone = (river ? ['#a07f75', '#536664', '#18363b'] : ['#854f51', '#4a3544', '#131e2c'])[layer]
    for (let i = 0; i < 35; i++) {
      const x = 44 * i - 155 - (north ? t * layer * 39 : 0)
      const h = 10 + rand() * ((river ? 79 : north ? 173 : 115) - layer * 19)
      const w = 27 + rand() * 34
      const top = horizon - h
      rect(x, top, w, h, tone)
      rect(x + 6, top - 5, w * 0.41, 7, tone)
      for (let u = 5; u < w - 4; u += 9)
        for (let j = 8; j < h - 7; j += 13)
          if (rand() < 0.28) rect(x + u, top + j, 4, 6, river ? '#ffdf943f' : '#ffd689ab')
      if (river && layer === 2)
        for (let j = 0; j < 5; j++) circle(x + rand() * w, 280 + rand() * 11, 5 + rand() * 12, '#18363b')
    }
  }
  if (river) {
    for (let i = 0; i < 840; i++) {
      const d = rand() ** 2
      const x = rand() * 1120 + Math.sin(19 * d + t * 8) * d * 14
      const inSun = Math.abs(x - sun) < 4 + rand() * (20 + d * 90)
      rect(
        x,
        horizon + 244 * d,
        4 + rand() * (inSun ? 59 : 26),
        0.7 + 2 * d,
        inSun ? '#ffe6acaa' : '#a3c3ba55',
      )
    }
    for (let k = 0; k < 4; k++) {
      const x = 631 + 55 * k,
        y = 153 - 15 * Math.sin(k * 2 + t)
      stroke(x - 6, y - 3, x, y, '#394447', 1.5)
      stroke(x, y, x + 6, y - 3, '#394447', 1.5)
    }
    c.save()
    c.translate(673, 591 + Math.sin(t * 11) * 3)
    for (const [r, color] of [
      [597, '#0b2026'],
      [574, '#b06730'],
      [549, '#dfa54f'],
      [544, '#a26232'],
      [517, '#233338'],
    ]) {
      c.beginPath()
      c.ellipse(0, 0, r, r * 0.186, 0, 0, 7)
      c.fillStyle = color
      c.fill()
    }
    c.restore()
    // Mouth of the culvert, receding out of frame.
    c.strokeStyle = '#09191dbd'
    c.lineWidth = 116
    c.beginPath()
    c.arc(636, 555, 478 + t * 235, Math.PI, Math.PI * 2)
    c.stroke()
  } else {
    const center = 691
    for (const side of [-1, 1]) {
      stroke(center + side * 20, horizon, center + side * 496, 540, '#e5b77986', 3)
      for (let i = 0; i < 16; i++) {
        const k = 1 / (0.63 + ((i + t * 5) % 16))
        const x = center + side * 363 * k,
          y = horizon + 151 * k,
          h = 243 * k
        rect(x, y - h, 5 * k, h, '#101a23')
        rect(x - 19 * k, y - h, 38 * k, 5 * k, '#ffe8b5')
        glow(x, y - h, 98 * k, '#fca85ca8')
        rect(x - 14 * k, y + 8 * k, 28 * k, 89 * k, '#fca85c33')
        stroke(center + side * 84 * k, y, center + side * 93 * k, y + 16 * k, '#e6cb9a89', 3 * k)
      }
    }
    if (id === 2) {
      circle(center + 33, horizon - 11, 6, '#080c0f')
      rect(center + 27, horizon - 5, 12, 26, '#080c0f')
    }
    for (let i = 0; i < 195; i++) {
      const x = rand() * 1120,
        y = (rand() * 540 + t * (86 + rand() * 168)) % 540
      stroke(x, y, x + 3, y + 12, '#f0f5fe35')
    }
    rect(1035 - 94 * t, 0, 19, 540, '#101820')
    rect(0, 481, 1120, 59, '#101820')
    rect(0, 483, 1120, 3, '#634e43')
    rect(0, 0, 1120, 28, '#101820')
  }
  for (let y = 0; y < 540; y += 3) rect(0, y, 1120, 1, '#0b10121a')
}
