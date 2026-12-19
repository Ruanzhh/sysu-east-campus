import { students, groups, board, cards, buildCost } from './catalog.js'
import { images, sprite } from './images.js'

export const TAU = 2 * Math.PI
export const at = (i) => (i <= 10 ? [i, 0] : i <= 20 ? [10, i - 10] : i <= 30 ? [30 - i, 10] : [0, 40 - i])
export const point = (u, v, z = 0) => [(u - v) * 54, (10 - u - v) * 27 - z]
export const loc = (i) => point(...at(i))
// Buildings stand on a separate outer curb, leaving all walking tiles unobstructed.
export const plot = (i) => {
  const [x, y] = loc(i)
  if (i % 10 === 0)
    return [
      [0, 351],
      [640, 2],
      [0, -316],
      [-640, 1],
    ][i / 10]
  const side = Math.floor(i / 10)
  return [x + [46, 49, -49, -46][side], y + [62, -30, -30, 62][side]]
}
export function mix(a, b, v) {
  return a + (b - a) * v
}
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export function shade(s, v) {
  let num = parseInt(s.slice(1), 16),
    r = (num >> 16) & 255,
    g = (num >> 8) & 255,
    b = num & 255
  return 'rgb(' + [r, g, b].map((n) => Math.round(clamp(n + v, 0, 255))).join(',') + ')'
}
export function paint(ctx) {
  const g = ctx
  function line(pts, c, w = 1) {
    g.beginPath()
    for (const [i, [x, y]] of pts.entries()) i ? g.lineTo(x, y) : g.moveTo(x, y)
    g.lineWidth = w
    g.strokeStyle = c
    g.stroke()
  }
  function poly(pts, c, edge, w = 1) {
    g.beginPath()
    for (const [i, [x, y]] of pts.entries()) i ? g.lineTo(x, y) : g.moveTo(x, y)
    g.closePath()
    g.fillStyle = c
    g.fill()
    if (edge) {
      g.lineWidth = w
      g.strokeStyle = edge
      g.stroke()
    }
  }
  function ellipse(x, y, rx, ry, c, angle = 0) {
    g.beginPath()
    g.ellipse(x, y, rx, ry, angle, 0, TAU)
    g.fillStyle = c
    g.fill()
  }
  function rect(x, y, w, h, r, c, stroke, lw = 1) {
    g.beginPath()
    g.roundRect(x, y, w, h, r)
    g.fillStyle = c
    g.fill()
    if (stroke) {
      g.strokeStyle = stroke
      g.lineWidth = lw
      g.stroke()
    }
  }
  function grad(x, y, x2, y2, ...colors) {
    const c = g.createLinearGradient(x, y, x2, y2)
    colors.forEach((shade, i) => c.addColorStop(i / (colors.length - 1), shade))
    return c
  }
  function orb(x, y, rx, ry, c) {
    const fill = g.createRadialGradient(x - rx * 0.27, y - ry * 0.4, 0.25, x, y, Math.max(rx, ry) * 1.03)
    fill.addColorStop(0, shade(c, 44))
    fill.addColorStop(0.58, c)
    fill.addColorStop(1, shade(c, -39))
    ellipse(x, y, rx, ry, fill)
  }
  function diamond(x, y, w, c, h = w * 0.5) {
    poly(
      [
        [x - w, y],
        [x, y - h],
        [x + w, y],
        [x, y + h],
      ],
      c
    )
  }
  function box(x, y, w, d, h, c, left, right) {
    const a = [x - w - d, y + (w - d) / 2],
      b = [x - w + d, y + (w + d) / 2],
      k = [x + w + d, y + (d - w) / 2],
      e = [x + w - d, y - (w + d) / 2]
    const up = ([xx, yy]) => [xx, yy - h]
    poly([a, b, up(b), up(a)], left)
    poly([b, k, up(k), up(b)], right)
    poly([up(a), up(b), up(k), up(e)], c)
  }
  function square(x, y, w, h, c, light = '#fff9dd', dark = '#c28459') {
    box(x, y, w / 2, w / 2, h, c, light, dark)
  }
  function text(t, x, y, size, c, weight = 800, align = 'center') {
    g.font = weight + ' ' + size + 'px ui-rounded, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif'
    g.textAlign = align
    g.textBaseline = 'middle'
    g.fillStyle = c
    g.fillText(t, x, y)
  }
  function tag(str, x, y, size, c = '#153b39e8', ink = '#fff9e7', arrow = true) {
    g.font = '750 ' + size + 'px "PingFang SC","Microsoft YaHei",sans-serif'
    const w = g.measureText(str).width + size * 1.2,
      h = size * 1.72
    rect(x - w / 2, y - h, w, h, h * 0.43, c, '#fff8d564', 1)
    if (arrow)
      poly(
        [
          [x - size * 0.3, y - 0.8],
          [x + size * 0.3, y - 0.8],
          [x, y + size * 0.33],
        ],
        c
      )
    text(str, x, y - h * 0.5 + 0.2, size, ink, 750)
  }
  function tree(x, y, r, kind = 0) {
    const c = ['#54b655', '#26a66c', '#95c439', '#fb783e', '#da6371', '#49ab84'][kind]
    ellipse(x + 5, y + 1, r * 1.33, r * 0.49, '#28593435', 0.03)
    ellipse(x + 1, y, r * 0.55, r * 0.23, '#28593440')
    line(
      [
        [x, y],
        [x, y - r * 1.65],
      ],
      '#965b37',
      r * 0.28
    )
    line(
      [
        [x - r * 0.05, y - r * 0.2],
        [x - r * 0.05, y - r * 1.55],
      ],
      '#c08449',
      r * 0.12
    )
    for (const s of [-1, 1])
      line(
        [
          [x, y - r * 0.48],
          [x + s * 0.5 * r, y - r * 1.4],
        ],
        '#885d35',
        0.13 * r
      )
    orb(x + r * 0.18, y - r * 1.53, r * 0.93, r * 1.02, c)
    orb(x - r * 0.52, y - r * 1.51, r * 0.64, r * 0.74, c)
    orb(x - r * 0.21, y - r * 2.1, r * 0.76, r * 0.7, c)
    ellipse(x - r * 0.54, y - r * 2.45, r * 0.28, r * 0.12, '#fffab952', -0.55)
    ellipse(x + r * 0.5, y - r * 1.85, r * 0.17, r * 0.11, '#fffde338', 0.36)
  }
  function flowers(x, y, r) {
    ellipse(x, y, r * 1.35, r * 0.45, '#2b6c43')
    for (let i = -1; i < 2; i++) orb(x + i * r * 0.82, y - r * 0.38, r * 0.62, r * 0.62, '#66ba4b')
    for (let i = 0; i < 6; i++) {
      const px = x + r * (i - 2.5) * 0.42,
        py = y - r * (0.46 + 0.38 * (i % 2))
      ellipse(px, py, r * 0.23, r * 0.2, i % 3 ? '#fff9e0' : '#ff7268')
      ellipse(px, py, r * 0.11, r * 0.11, '#ffc34f')
    }
  }
  function light(x, y) {
    ellipse(x + 4, y, 8, 3, '#21493940')
    rect(x - 1.6, y - 27, 3.2, 27, 1, '#2c6665')
    rect(x - 3.3, y - 6, 6.6, 6, 2, '#275459')
    orb(x, y - 29, 5, 6, '#ffe39b')
    ellipse(x, y - 33, 5.7, 2.5, '#366957')
  }
  function building(x, y, color, n, district = -1) {
    const background = district < 0,
      sports = district === 1,
      arts = district === 2 || district === 7
    const lab = district === 3,
      food = district === 4,
      dorm = district === 5 || district === 6
    const w = background ? 34 : 31,
      h = 5 + n * 10.4
    const wall = background
      ? ['#fff2ce', '#ca9171']
      : arts
        ? ['#ffba84', '#a6573c']
        : dorm
          ? ['#fde4b7', '#ac7951']
          : ['#fff1ce', '#b97e60']
    const windowColor = lab ? ['#59c9cf', '#196384'] : food ? ['#a76741', '#783f31'] : ['#478194', '#21576b']
    diamond(x + 4, y + 2, w + 5, '#12452b45')
    square(x, y, w + 3, 4, '#fff2bc', '#dbc49f', '#b58a67')
    square(x, y - 3, w - 2, h, '#edd8a4', ...wall)
    for (let k = 0; k < n; k++) {
      const yy = y - 8 - k * 10.4
      square(x, yy, w - 1.6, 6.3, '#fff4d8', ...windowColor)
      const spans = dorm ? 5 : lab ? 2 : 4
      for (let i = 1; i < spans; i++) {
        const d = (i * (w - 2)) / spans
        for (const dir of [-1, 1])
          line(
            [
              [x + dir * d, yy + (w - 2 - d) / 2],
              [x + dir * d, yy + (w - 2 - d) / 2 - 5.8],
            ],
            wall[dir === -1 ? 0 : 1],
            dorm ? 2.8 : 2
          )
      }
      square(x, yy - 6, w, 1.8, '#fff1c8', ...wall)
    }
    if (food) {
      for (let j = 0; j < 7; j++) {
        const start = x - 30 + j * 4.2,
          top = y - 12 + j * 2.1
        const cloth = j % 2 ? '#fff2c4' : color
        poly(
          [
            [start, top],
            [start + 4.4, top + 2.2],
            [start - 0.6, top + 8],
            [start - 5, top + 5.8],
          ],
          cloth
        )
        line(
          [
            [start - 5, top + 6],
            [start - 0.7, top + 8.1],
          ],
          shade(cloth, -24),
          2
        )
      }
    } else if (!background && !dorm && !sports) {
      for (let i = 0; i < 4; i++)
        line(
          [
            [x - 28 + 8 * i, y - 0.5 + 4 * i],
            [x - 28 + 8 * i, y - h - 2 + 4 * i],
          ],
          arts ? '#f8cc9f' : lab ? '#cee9db' : '#fff6d3',
          lab ? 1.9 : 3
        )
    }
    square(x, y - h - 3, w + 2, 4, '#f4dfa2', '#fff2c8', '#a26748')
    square(
      x,
      y - h - 7,
      w + 1,
      5,
      grad(x - w, 0, x + w, 0, shade(color, 45), color),
      shade(color, -20),
      shade(color, -52)
    )
    const roof = y - h - 12
    diamond(x, roof, w - 5, shade(color, 19))
    if (sports) {
      ellipse(x, roof, 19, 8.5, '#ddffdf')
      ellipse(x, roof, 16.5, 6.7, '#40a97b')
      line(
        [
          [x - 4, roof - 6],
          [x + 4, roof + 6],
        ],
        '#fff1ba',
        1.4
      )
      ellipse(x, roof, 4, 2, '#b7ecbe')
    } else if (arts || district === 0) {
      poly(
        [
          [x - w, roof],
          [x, roof + 15],
          [x, roof - 9],
        ],
        shade(color, 28)
      )
      poly(
        [
          [x + w, roof],
          [x, roof + 15],
          [x, roof - 9],
        ],
        shade(color, -20)
      )
      line(
        [
          [x - w + 2, roof],
          [x, roof - 10],
          [x + w - 2, roof],
        ],
        '#ffebaf',
        1.6
      )
      square(x, roof - 9, 6, 3, '#ffe6aa', '#f4d090', '#ad6247')
    } else if (lab) {
      square(x + 4, roof, 12, 3, '#254a78', '#33657a', '#22455d')
      for (const j of [-1, 1])
        line(
          [
            [x + 4 + j * 10, roof - 8],
            [x + 4 - j * 10, roof + 2],
          ],
          '#a6e5f5',
          1.1
        )
      orb(x + 13, roof - 2, 5.4, 5.4, '#b6e9fa')
    } else if (dorm) {
      square(x + 7, roof - 1, 8, 6, '#fbe3c0', '#dd945c', '#994e37')
      for (const j of [0, 4]) square(x - 10 + j * 2, roof - 4 + j, 4, 4, '#e5fff6', '#74b4b4', '#416478')
    } else if (n > 1 || background) square(x + 6, roof - 2, 8, 3, '#fff6d7', '#e4be80', '#b89c7e')
    if (n >= 3 && !background) {
      line(
        [
          [x - 8, roof - 2],
          [x - 8, roof - 22],
        ],
        '#775336',
        2
      )
      poly(
        [
          [x - 8, roof - 22],
          [x + 9, roof - 17],
          [x - 8, roof - 11],
        ],
        color,
        '#fff3d7',
        1
      )
    }
  }
  return {
    g,
    line,
    poly,
    ellipse,
    rect,
    grad,
    orb,
    diamond,
    box,
    square,
    text,
    tag,
    tree,
    flowers,
    light,
    building,
  }
}

export function scenery(g) {
  const { ellipse, rect, line, poly, grad, diamond, tree, flowers, light, building, square, orb } = paint(g)
  let seed = 390627
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.fillStyle = grad(0, -760, 0, 800, '#49b998', '#99d969', '#8bd866', '#4abd95')
  g.fillRect(-1600, -970, 3200, 1940)
  // 谷河、沿岸步道与小桥
  for (const sign of [-1, 1]) {
    const p = [
      [sign * 50, -820],
      [sign * 1190, -250],
      [sign * 650, 620],
      [sign * 80, 910],
    ]
    for (const [c, w] of [
      ['#349983', 260],
      ['#f4d79e', 222],
      ['#87dfc8', 196],
      ['#3ac7cb', 164],
      ['#39b9c9', 132],
    ])
      line(p, c, w)
  }
  for (let k = 0; k < 350; k++) {
    const x = rnd() * 2600 - 1300,
      y = rnd() * 1350 - 675
    if (Math.abs(x) + Math.abs(y * 2) < 810) continue
    line(
      [
        [x, y],
        [x + 6 + rnd() * 12, y - 2],
      ],
      '#fffde743',
      2
    )
  }
  // 河岸之间留出整座人行桥的宽度，桥墩、护栏和两侧步道随河道一起投影。
  for (const side of [-1, 1]) {
    g.save()
    g.scale(side, 1)
    g.translate(788, 398)
    const span = (x, y, z = 0) => [x - y * 0.62, x * 0.49 + y - z]
    const bar = (a, b, c, w) => line([span(...a), span(...b)], c, w)
    const quad = (a, b, c, d, tint) =>
      poly(
        [a, b, c, d].map((p) => span(...p)),
        tint
      )
    quad([-136, -28, -12], [137, -28, -12], [137, 27, -12], [-136, 27, -12], '#12677875')
    for (const x of [-72, 0, 72]) {
      ellipse(...span(x, 26, -11), 23, 5, '#12677875')
      quad([x - 7, 23, 3], [x + 7, 23, 3], [x + 7, 23, -15], [x - 7, 23, -15], '#987658')
    }
    quad([-148, 22, 0], [148, 22, 0], [148, 22, -6], [-148, 22, -6], '#b6885b')
    quad([-148, -22], [148, -22], [148, 22], [-148, 22], '#efc98c')
    for (let x = -143; x < 145; x += 9) bar([x, -21], [x, 21], '#dfb876', 1.5)
    for (const d of [-1, 1]) {
      const y = 22 * d
      bar([-148, y, 1], [148, y, 1], '#fff0cb', 5)
      bar([-148, y, 6], [148, y, 6], '#a35337', 2.5)
      for (let x = -144; x <= 144; x += 18) bar([x, y], [x, y, 13], '#cc754b', 3)
      bar([-145, y, 13], [145, y, 13], '#914834', 4.6)
      bar([-145, y, 14], [145, y, 14], '#ffcd8a', 2.1)
      for (let x = -144; x <= 144; x += 72) {
        bar([x, y], [x, y, 17], '#f7e8c1', 6)
        orb(...span(x, y, 20), 4, 4, '#ffab53')
      }
    }
    g.restore()
  }
  const rows = []
  for (let k = 0; k < 1350; k++) {
    const x = 2600 * rnd() - 1300,
      y = rnd() * 1500 - 750
    const ax = Math.abs(x)
    if (
      ax + Math.abs(y) * 2 < 910 ||
      (Math.abs(ax - 1190 + (y + 250) * 0.62) < 138 && y > -250) ||
      (Math.abs(y + 820 - (ax - 50) * 0.5) < 111 && y <= -180) ||
      (Math.abs(y - 620 + (ax - 650) * 0.51) < 103 && y > 556) ||
      (Math.abs(y - 398 - (ax - 788) * 0.49) < 55 && Math.abs(ax - 788) < 180)
    )
      continue
    const r = 12 + 19 * rnd(),
      type = oneOf([0, 1, 1, 0, 5, 2, 2, 0, 3], rnd)
    if (rnd() < 0.046)
      rows.push({
        y,
        draw: () => {
          g.save()
          g.translate(x, y)
          g.scale(2.1, 2.1)
          building(0, 0, rnd() > 0.6 ? '#d38460' : '#f2ce96', Math.ceil(2 + rnd() * 5))
          g.restore()
        },
      })
    else rows.push({ y, draw: () => tree(x, y, r, type) })
  }
  rows.sort((a, b) => a.y - b.y).forEach((p) => p.draw())
  // 外环路与岛基
  const ring = (r) => [
    [0, r / 2],
    [r, 0],
    [0, -r / 2],
    [-r, 0],
    [0, r / 2],
  ]
  for (const [c, w] of [
    ['#519f61', 107],
    ['#e3ca91', 98],
    ['#f9ebc2', 89],
    ['#879d99', 61],
    ['#97aaaa', 54],
  ])
    line(ring(793), c, w)
  g.setLineDash([14, 19])
  line(ring(793), '#fff7d9c4', 2.6)
  g.setLineDash([])
  for (let i = 0; i < 4; i++) {
    for (let d = 0; d < 11; d++) {
      const f = (d + 0.5) / 11,
        pts = ring(863),
        [x, y] = pts[i],
        [a, b] = pts[i + 1]
      const xx = mix(x, a, f),
        yy = mix(y, b, f)
      tree(xx, yy, 12 + rnd() * 9, oneOf([2, 0, 1, 3, 0], rnd))
      if (d % 2 === 0) light(xx - 24, yy + 10)
    }
  }
  diamond(0, 4, 738, '#4aaf69')
  diamond(0, 0, 728, '#aadd72')
  diamond(0, 0, 668, '#82c766')
  for (let k = 0; k < 1100; k++) {
    const x = rnd() * 1460 - 730,
      y = rnd() * 730 - 365
    if (Math.abs(x) + Math.abs(y) * 2 < 720) ellipse(x, y, 2 + rnd() * 6, 1 + rnd() * 2, '#deee854f')
  }
  for (const b of board) {
    const [x, y] = plot(b.i)
    if (b.kind === 'land') {
      square(x, y, 42, 3, '#ebd19b', '#d3a168', '#b3896b')
      diamond(x, y - 4, 38, '#dce496')
      flowers(x - 18, y + 2, 7)
    }
  }
  // 内场草坪及林荫路
  diamond(0, 0, 514, '#e8d3a6')
  diamond(0, 0, 471, '#66bb65')
  diamond(0, -4, 463, '#a9d95e')
  for (let j = -8; j <= 8; j++) {
    const d = 28 * j
    if (j % 2)
      poly(
        [
          [d - 211, -106 + d * 0.5],
          [d - 196, -113 + d * 0.5],
          [d + 218, 94 + d * 0.5],
          [d + 203, 102 + d * 0.5],
        ],
        '#80c55e49'
      )
  }
  for (const w of [444, 410]) line(ring(w), '#eadea6', w === 444 ? 13 : 5)
  for (const d of [-1, 1])
    line(
      [
        [d * 227, -113],
        [d * -227, 113],
      ],
      '#f4e0b1',
      24
    )
  // 运动场与小花园
  g.save()
  g.translate(253, -4)
  g.scale(1, 0.5)
  g.rotate(-Math.PI / 4)
  rect(-84, -54, 168, 108, 51, '#f9e6bc')
  rect(-80, -50, 160, 100, 49, '#e67a55')
  for (let i = 0; i < 3; i++)
    rect(-77 + 6 * i, -47 + 6 * i, 154 - 12 * i, 94 - 12 * i, 47 - 6 * i, '#0000', '#ffddb4', 1.8)
  rect(-59, -29, 118, 58, 28, '#64b665')
  rect(-42, -20, 84, 40, 1, '#0000', '#ecf5ca', 1.6)
  ellipse(0, 0, 9, 9, '#0000')
  g.stroke()
  line(
    [
      [0, -20],
      [0, 20],
    ],
    '#f6f5cd',
    1.6
  )
  g.restore()
  g.save()
  g.translate(-246, 10)
  g.scale(1, 0.5)
  g.rotate(Math.PI / 4)
  rect(-81, -48, 155, 92, 42, '#f3dfba')
  rect(-75, -42, 143, 80, 42, grad(0, -40, 0, 40, '#31aeae', '#58ddd0'))
  for (let i = 0; i < 8; i++) ellipse(-48 + i * 12, Math.sin(i * 4) * 18, 7, 2, '#b4fbea')
  g.restore()
  for (let i = 0; i < 4; i++) {
    for (let d = 0; d < 12; d++) {
      const f = (d + 0.55) / 12,
        r = ring(394),
        [x, y] = r[i],
        [a, b] = r[i + 1],
        xx = mix(x, a, f),
        yy = mix(y, b, f)
      if (d === 5 || d === 6) continue
      if ((i >= 1 && i <= 2) || d < 3 || d > 8) tree(xx, yy, 9 + rnd() * 8, oneOf([0, 1, 0, 2, 3, 4], rnd))
      else flowers(xx, yy, 8)
    }
  }
  ellipse(3, -1, 183, 76, '#39713955')
  diamond(-8, 8, 212, '#e5d1aa')
  const pic = images.library
  g.drawImage(pic, -185, -197, 370, (370 * pic.height) / pic.width)
  for (const [x, y] of [
    [-169, 40],
    [-131, 58],
    [107, 52],
    [159, 30],
    [-84, 105],
    [108, 106],
  ]) {
    tree(x, y, 14 + rnd() * 5, x < 0 ? 0 : 3)
    flowers(x + 8, y + 5, 8)
  }
  for (const x of [-54, 64]) light(x, 86)
  for (let j = 0; j < 4; j++) {
    const r = ring(627),
      [x, y] = r[j],
      [a, b] = r[j + 1]
    for (const v of [0.1, 0.4, 0.61, 0.93]) light(mix(x, a, v), mix(y, b, v))
  }
  ellipse(0, 118, 59, 29, '#6d9957')
  ellipse(0, 114, 59, 29, '#fdf0c5')
  ellipse(0, 112, 53, 25, '#b8b095')
  ellipse(0, 114, 50, 23, '#4ecdd0')
  ellipse(0, 116, 46, 20, '#79e7db')
  ellipse(0, 111, 15, 7, '#fff1c9')
  rect(-6, 91, 12, 21, 3, grad(-6, 0, 6, 0, '#fff5d7', '#d4bc90'))
  ellipse(0, 91, 16, 8, '#f0c994')
  ellipse(0, 87, 16, 7, '#fff9d7')
  ellipse(0, 87, 12, 5, '#55ced3')
  orb(0, 79, 5.5, 6.5, '#e8ba33')
}
const oneOf = (arr, rnd) => arr[Math.floor(rnd() * arr.length)]

export function fountain(brush, clock) {
  const { g, ellipse, line } = brush
  for (let n = 0; n < 8; n++) {
    const a = (n * Math.PI) / 4
    const x = Math.cos(a),
      y = Math.sin(a)
    const pts = []
    for (let k = 0; k < 14; k++) {
      const p = k / 13
      pts.push([x * (7 + 31 * p), 85 + 29 * p - 85 * p * (1 - p) + y * (3 + 14 * p)])
    }
    line(pts, '#e0ffffa3', 1.6)
    const [ex, ey] = pts[13],
      f = (clock / 770 + n * 0.46) % 1
    ellipse(ex, ey, 3 + 5 * f, 1 + 2.6 * f, '#0000')
    g.lineWidth = 1.4
    g.strokeStyle = 'rgba(244,255,253,' + (1 - f) + ')'
    g.stroke()
    const j = Math.floor((((clock + n * 50) % 550) / 550) * 14)
    ellipse(...pts[j], 1.9, 1.9, '#f9ffff')
  }
}
const specialTint = {
  start: '#f9ae2d',
  shop: '#ffb039',
  arcade: '#e96885',
  chance: '#eb6ba4',
  jail: '#4388be',
  oracle: '#8263d5',
  lotto: '#df4f4a',
  fly: '#fb7a3b',
  bank: '#13b690',
  island: '#29b5c2',
  quiz: '#9369e2',
  draw: '#279bbe',
  news: '#1eae8b',
  market: '#509ae8',
}
function facility(brush, b, x, y, clock, tint) {
  const { g, line, poly, rect, ellipse, square, diamond, orb, grad, text, flowers } = brush
  g.save()
  g.translate(x, y)
  const color = specialTint[b.kind]
  ellipse(2, 1, 28, 10, '#18463741')
  if (b.kind === 'start') {
    square(0, 0, 44, 5, '#fff5cf', '#e5bb80', '#cca574')
    for (const i of [-1, 1]) {
      square(i * 25, -4, 9, 32, '#ef9e60', '#ffdfac', '#c97445')
      square(i * 25, -36, 11, 5, '#cd6238', '#f99657', '#983e2c')
    }
    rect(-36, -42, 72, 13, 2, '#c94e31')
    rect(-39, -45, 78, 4, 2, '#ffcb79')
    text('北 门', 0, -35, 10.8, '#fff4b4')
  } else if (b.kind === 'island') {
    ellipse(0, -4, 35, 16, '#30bfcd')
    ellipse(0, -6, 30, 13, '#7eebe0')
    ellipse(1, -7, 23, 11, '#ffedab')
    ellipse(9, -7, 9, 3, '#f8d17b')
    line(
      [
        [-6, -7],
        [-7, -20],
        [-3, -33],
        [3, -40],
      ],
      '#97603c',
      6
    )
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6
      ellipse(
        3 + 13 * Math.cos(a),
        -40 + 8 * Math.sin(a),
        15,
        4.8,
        i % 2 ? '#2b9956' : '#77c52d',
        Math.sin(a) * Math.cos(a) * 1.7
      )
    }
    for (let i = 0; i < 3; i++) orb(-2 + i * 4, -37 + (i % 2) * 4, 4, 4, '#996134')
    orb(13, -12, 5, 5, '#f96539')
  } else if (b.kind === 'fly') {
    const y = -52 + 4 * Math.sin(clock / 644)
    for (const j of [-1, 1])
      line(
        [
          [j * 16, y + 14],
          [j * 8, y + 34],
        ],
        '#a56a38',
        1.9
      )
    rect(-10, y + 29, 20, 13, 3, '#cb793c')
    rect(-12, y + 28, 24, 5, 1, '#ffb749')
    orb(0, y, 31, 33, '#dd5234')
    for (const j of [-1, 1]) ellipse(j * 11, y, 7, 31, '#fff1bd', -j * 0.04)
    ellipse(-12, y - 19, 8, 4, '#fffdea83', -0.52)
    rect(-7, y + 26, 14, 5, 2, '#ef9f3c')
  } else if (b.kind === 'arcade') {
    for (const j of [-1, 1])
      line(
        [
          [j * 21, 1],
          [0, -40],
        ],
        '#126a87',
        6
      )
    ellipse(0, -40, 36, 36, '#fff0d055')
    g.strokeStyle = '#c84b45'
    g.lineWidth = 4
    g.stroke()
    for (let j = 0; j < 8; j++) {
      const a = (j * TAU) / 8 + clock / 6700,
        dx = 36 * Math.cos(a),
        dy = -40 + 36 * Math.sin(a)
      line(
        [
          [0, -40],
          [dx, dy],
        ],
        '#ffe7aa',
        2.5
      )
      const c = ['#fa6d38', '#26ae98', '#f4ad25', '#419adc'][j % 4]
      rect(dx - 7, dy - 3, 14, 12, 5, c, '#fff4ce', 1.2)
      rect(dx - 4, dy - 1, 8, 5, 1.6, '#e0fff7')
    }
    orb(0, -40, 9, 9, '#fbb640')
  } else if (b.kind === 'jail') {
    square(0, 0, 42, 14, '#77a7ba', '#739bb4', '#435c7c')
    square(0, -11, 34, 19, '#f6efd0', '#cedce2', '#82a1be')
    square(0, -30, 37, 6, '#4984bd', '#3369a3', '#134475')
    square(0, -34, 23, 5, '#4584bc', '#2864ac', '#194978')
    for (let i = 0; i < 5; i++)
      line(
        [
          [i * 5 - 11, -2],
          [i * 5 - 11, -25],
        ],
        '#1b3f58',
        3
      )
    rect(-14, -26, 28, 4, 1, '#233f59')
    orb(0, -44, 6, 6, '#ee4931')
  } else if (b.kind === 'bank' || b.kind === 'market') {
    square(0, 0, 34, 5, '#fff4c2', '#eab887', '#be8463')
    rect(-23, -29, 46, 26, 1, '#397e82')
    for (let i = -2; i <= 2; i++) rect(i * 10 - 2.5, -30, 5, 29, 1, '#fff5d4')
    poly(
      [
        [-31, -28],
        [0, -48],
        [31, -28],
      ],
      color,
      '#fff5d3',
      3
    )
    rect(-30, -4, 60, 5, 1, '#efd6a5')
    text(b.kind === 'bank' ? '¥' : '↗', 0, -34, 14, '#fff9dc')
  } else if (b.kind === 'shop') {
    rect(-21, -29, 42, 28, 4, '#99583b')
    rect(-18, -24, 36, 16, 1, '#74bdbe')
    rect(-24, -10, 48, 10, 2, '#ffd369')
    for (let j = -2; j <= 2; j++) {
      const c = j % 2 ? '#fff6ca' : '#ed6241'
      rect(j * 10 - 5, -37, 10, 15, 3, c)
      ellipse(j * 10, -22, 5, 5, c)
    }
  } else if (b.kind === 'oracle') {
    ellipse(0, -4, 21, 8, '#85544c')
    ellipse(0, -8, 17, 6, '#ffb943')
    orb(0, -25, 20, 20, '#7c58ce')
    ellipse(-7, -32, 5, 3, '#eff7ffcb', -0.7)
    text('✦', 6, -23, 18, '#fff1b9')
  } else if (b.kind === 'news') {
    line(
      [
        [-9, -54],
        [0, -41],
        [11, -55],
      ],
      '#33535d',
      2.7
    )
    rect(-25, -39, 50, 37, 8, '#ffad4a', '#a46527', 2)
    rect(-21, -34, 32, 26, 6, '#247481')
    orb(17, -26, 3.6, 3.6, '#e95d45')
    orb(17, -15, 3.6, 3.6, '#277778')
    line(
      [
        [-13, -26],
        [3, -26],
      ],
      '#fff2c7',
      3
    )
    line(
      [
        [-13, -20],
        [0, -20],
      ],
      '#fff2c7',
      3
    )
    line(
      [
        [-13, -14],
        [-2, -14],
      ],
      '#fff2c7',
      2
    )
  } else if (b.kind === 'lotto') {
    rect(-22, -15, 44, 15, 5, '#f05e3e')
    orb(0, -31, 21, 21, '#ffe5c2')
    for (let i = 0; i < 6; i++)
      orb(Math.cos(i * 1.1) * 12, Math.sin(i * 1.1) * 12 - 31, 6, 6, i % 2 ? '#fed042' : '#f36c59')
    orb(1, -31, 7, 7, '#5bd1db')
  } else if (b.kind === 'draw' || b.kind === 'quiz') {
    for (let i = 0; i < 2; i++) {
      g.save()
      g.translate(-3 + i * 5, -23 + Math.sin(clock / 500 + b.i) * 3)
      g.rotate(i ? 0.22 : -0.28)
      rect(-15, -20, 30, 40, 5, '#fffdf1', color, 3)
      text(b.kind === 'draw' ? '♥' : '?', 0, 1, 22, b.kind === 'draw' ? '#ef4c61' : color)
      g.restore()
    }
  } else {
    square(0, 0, 26, 5, '#ffe4a6', '#d99952', '#a36143')
    text('?', 0, -27, 46, '#bb4c25', 950)
    text('?', 0, -30, 46, '#ffc53e', 950)
  }
  if (tint) {
    line(
      [
        [19, -3],
        [19, -34],
      ],
      '#fff8dc',
      2
    )
    poly(
      [
        [19, -35],
        [36, -28],
        [19, -22],
      ],
      tint,
      '#fffae1',
      1.5
    )
  }
  g.restore()
}
const depthOrder = [...board].sort((a, b) => loc(a.i)[1] - loc(b.i)[1])
export function drawBoard(kit, s, clock, units, distance, active, selected, allowed, fx) {
  const { g, diamond, square, building, tag, line, ellipse, rect, text, grad, poly } = kit
  const focus = active.pos,
    anim = fx?.event,
    amt = fx?.pct || 0
  const marked = new Map()
  for (let j = 1; j <= distance; j++) marked.set((focus + active.dir * j + 40) % 40, j)
  const fronts = []
  for (const b of depthOrder) {
    const i = b.i,
      t = s.tiles[i],
      [x, y] = loc(i)
    const owner = t.owner < 0 ? null : s.players[t.owner],
      color = owner ? students[owner.face].color : null
    const tone = groups[b.group]?.color || specialTint[b.kind] || '#ecb05c'
    const focus = selected === i,
      possible = allowed?.includes(i),
      near = marked.has(i)
    const surface = possible
      ? '#ffe566'
      : focus
        ? '#ffe3a0'
        : near
          ? '#fff2ae'
          : i % 10 === 0
            ? '#ffd795'
            : owner
              ? '#fff0cb'
              : '#fff5da'
    square(x, y + 8, 53.6, 9, surface, '#e7b06f', '#c38b57')
    diamond(x, y - 2, 51, surface)
    line(
      [
        [x - 49, y - 2],
        [x, y - 26.5],
        [x + 49, y - 2],
      ],
      '#fffce7',
      1.8
    )
    if (focus || possible || near) {
      diamond(x, y - 1, 49, '#0000')
      g.strokeStyle = focus || possible ? '#ff8028' : '#efac26'
      g.lineWidth = possible ? 3 + Math.sin(clock / 174) : 2.2
      g.stroke()
    }
    const diagonal = (i >= 10 && i < 20) || i >= 30 ? 1 : -1
    const ex = i >= 10 && i < 30 ? -1 : 1
    const pathY = y + ex * 17 - 2
    if (b.group !== undefined)
      line(
        [
          [x - 12, pathY - diagonal * 6],
          [x + 12, pathY + diagonal * 6],
        ],
        tone,
        5
      )
    if (color) {
      line(
        [
          [x - 48, y + 0.6],
          [x, y + 24.6],
          [x + 47, y + 1],
        ],
        color,
        5.2
      )
    }
    if (!(t.trap || t.god !== null) && i !== active.pos) {
      const txt = b.name === '公共教学楼' ? '公教楼' : b.name,
        fs = Math.min(16.5, Math.max(13.2, 11.3 / units))
      text(txt, x, y - 2, fs, i % 10 === 0 ? '#773712' : '#6b4929', 800)
    }
    if (t.trap) {
      ellipse(x, y - 4, 18, 6, '#354a475b')
      sprite(g, 'items', cards[t.trap].icon, x, y - 14, 33)
    }
    if (t.god !== null) {
      const yy = y - 21 + Math.sin(clock / 407 + i) * 2.7,
        px = x + (t.trap ? 20 : 0)
      ellipse(px, y - 3, 13, 4, '#2b515448')
      ellipse(px, yy, 19.5, 19.5, '#ffdb6b')
      sprite(g, 'spirits', t.god, px, yy, 35)
    }
    const [px, py] = plot(i)
    const draw = () => {
      if (b.kind === 'land') {
        if (t.level) {
          const fresh = anim?.type === 'build' && anim.i === i
          g.save()
          g.translate(px, py)
          if (fresh) g.scale(1, 0.1 + 0.9 * Math.min(1, amt * 1.8) + Math.sin(Math.PI * amt * 3) * 0.1)
          building(0, 0, color, t.level, b.group)
          g.restore()
          const cy = py + 8
          ellipse(px, cy, 9, 9, color)
          text(t.level, px, cy + 0.4, 12.3, '#fff', 900)
        } else {
          rect(px - 2, py - 16, 4, 20, 2, '#805933')
          rect(px - 18, py - 27, 36, 19, 5, '#865738')
          rect(px - 17, py - 28, 34, 18, 4, '#fff2c0')
          text(buildCost(s, i), px, py - 18, 13, '#864718', 800)
        }
        if (s.mods[b.group]) {
          const up = s.mods[b.group].sign > 0
          ellipse(px + 19, py - 25, 10, 10, up ? '#dc4833' : '#047e56')
          text(up ? '↑' : '↓', px + 19, py - 24, 14, '#fff', 900)
        }
      } else facility(kit, b, px, py, clock, color)
    }
    if (i >= 10 && i <= 30) draw()
    else fronts.push(draw)
  }
  fronts.forEach((fn) => fn())
  // 步数沿内圈标出，避免后画的格子盖住前一格，地名和道具也能同时看清。
  if (!allowed && marked.size) {
    for (const [i, steps] of marked) {
      const [x, y] = loc(i),
        side = Math.floor(i / 10)
      const [dx, dy] = (
        i % 10
          ? [
              [-29, -16],
              [-29, 13],
              [29, 13],
              [29, -16],
            ]
          : [
              [0, -35],
              [-53, -2],
              [0, 31],
              [53, -2],
            ]
      )[side]
      const px = x + dx + (steps === 1 && i % 10 ? -Math.sign(dx) * 6 : 0),
        py = y + dy,
        r = clamp(8.3 / units, 9, 12)
      const color = steps === 1 ? '#027460' : '#cf5729'
      ellipse(px, py + 1.6, r + 1.8, r + 1.8, '#794c2c77')
      ellipse(px, py, r + 1.6, r + 1.6, '#fffbde')
      ellipse(px, py, r, r, color)
      text(steps, px, py + 0.1, r * (steps > 9 ? 1.1 : 1.35), '#fffdf3', 900)
    }
  }
}

// Each pawn has articulated feet and arms. Hats, hair and accessories follow the portraits.
export function pawn(
  kit,
  p,
  x,
  y,
  scale,
  active,
  clock,
  bounce = 0,
  car = false,
  flip = false,
  tagged = false
) {
  const { g, ellipse, orb, poly, line, grad, rect, text, square, tag } = kit
  const c = students[p.face].color,
    face = p.face,
    hair = face === 7 ? '#e96b91' : face === 4 ? '#805aa4' : face === 3 ? '#81412d' : '#35232a'
  g.save()
  g.translate(x, y)
  g.scale(scale, scale)
  ellipse(1, 0, 18, 7, '#594d2d61')
  if (active) {
    ellipse(0, -2, 22 + Math.sin(clock / 200), 10, '#fff5b4ab')
    g.strokeStyle = c
    g.lineWidth = 3
    g.stroke()
  }
  g.translate(0, -2 - bounce * 9)
  if (p.star) {
    ellipse(0, -25, 28, 32, '#fff6c056')
    g.strokeStyle = '#fff685'
    g.lineWidth = 2
    g.stroke()
    text('✦', -20, -45, 16, '#ffcd2f')
  }
  g.save()
  if (flip) g.scale(-1, 1)
  const stride = car ? 0 : Math.sin((bounce * Math.PI) / 2) * 1.8
  if (!car) {
    for (const d of [-1, 1]) {
      rect(-3 + d * 5 + d * stride, -11, 7, 11, 2, '#37465b')
      ellipse(2 + d * 5 + d * stride, -2, 5.5, 3.5, '#fff9dc')
      ellipse(2 + d * 5 + d * stride, -3.5, 5.5, 3, c)
    }
  }
  g.translate(0, Math.sin(clock / 500 + p.id) * 0.7)
  if ([1, 3].includes(face)) orb(-6, -26, 15, 15, hair)
  if (face === 1) orb(-14, -42, 9, 12, hair)
  rect(-11, -23, 20, 17, 6, grad(-10, -19, 9, -10, shade(c, 32), c, shade(c, -33)))
  poly(
    [
      [-3, -22],
      [4, -22],
      [1, -13],
    ],
    '#fff4d6'
  )
  line(
    [
      [1, -14],
      [1, -7],
    ],
    '#fff4d6',
    1.2
  )
  for (const dir of [-1, 1]) {
    const a = dir * 10 + stride * dir * 1.5
    line(
      [
        [dir * 8, -19],
        [a, -13],
      ],
      c,
      6.3
    )
    orb(a, -11 + dir * stride, 3.4, 3.5, '#ffc68b')
  }
  orb(-1, -32, 17, 16, hair)
  orb(1, -31, 15.7, 14.2, '#ffcb94')
  orb(-13.5, -30, 3.5, 4.3, '#ffc18a')
  ellipse(-5, -25.4, 3, 1.5, '#f59478')
  ellipse(12, -25.7, 2.3, 1.4, '#f59d7c')
  for (const k of [-0.5, 9]) {
    if (Math.sin(clock / 580 + p.face) > 0.993)
      line(
        [
          [k - 1.6, -31],
          [k + 1.6, -31],
        ],
        '#39282a',
        1.6
      )
    else {
      ellipse(k, -31, 2.35, 3.4, '#322126')
      ellipse(k + 0.65, -32.2, 0.84, 1, '#fff')
    }
    if (face === 3) {
      ellipse(k, -31.2, 5, 5, '#ffffff15')
      g.strokeStyle = '#3b3030'
      g.lineWidth = 1.25
      g.stroke()
    }
  }
  g.beginPath()
  g.moveTo(2, -25)
  g.quadraticCurveTo(5, -21.5, 8, -25)
  g.lineWidth = 1.4
  g.strokeStyle = '#ac4d3f'
  g.stroke()
  for (const [xx, yy, ang, r] of [
    [-11, -37, 0.46, 9],
    [-5, -42, 0.97, 10],
    [6, -45, -1.2, 9],
    [12, -41, -0.82, 7],
  ])
    ellipse(xx, yy, 4.8, r, hair, ang)
  if (face === 0 || face === 3) {
    orb(0, -44, 17.2, 9.2, c)
    if (!face) {
      ellipse(6, -40, 16, 3.1, '#065d42')
      ellipse(7, -41.4, 15.9, 2.5, '#60dc91')
      ellipse(3, -46.4, 2.8, 2.8, '#f7e68c')
    } else ellipse(0, -53, 2.5, 2, '#c1801c')
  } else if (face === 1) {
    ellipse(-14, -48, 7, 4.5, c, 0.6)
    ellipse(-4, -49, 7, 4.6, c, -0.7)
    orb(-9, -47, 3, 3, c)
  } else if (face === 2) {
    g.beginPath()
    g.arc(0, -34, 17.7, Math.PI, 2 * Math.PI)
    g.strokeStyle = c
    g.lineWidth = 3
    g.stroke()
    for (const d of [-1, 1]) orb(d * 16, -32, 5.2, 7.8, '#25487a')
    orb(-16.8, -32, 3.6, 5, c)
  } else if (face === 5) {
    for (const d of [-1, 1]) orb(13 * d, -46, 7, 8, hair)
    g.beginPath()
    g.arc(0, -34, 14, 3.4, 6.1)
    g.lineWidth = 4
    g.strokeStyle = c
    g.stroke()
  } else if (face === 6) {
    for (let j = -2; j <= 2; j++)
      poly(
        [
          [j * 5 - 6, -43],
          [j * 5 - 4, -53 + j],
          [j * 5 + 3, -42],
        ],
        hair
      )
    rect(-16.4, -43, 33, 5, 2.5, c)
  } else if (face === 4) {
    for (let j = -2; j <= 2; j++) orb(j * 5, -44 + Math.abs(j), 7, 7, hair)
  } else if (face === 7) {
    for (let i = 0; i < 5; i++)
      ellipse(-12 + 4 * Math.cos(i * 1.26), -40 + 4 * Math.sin(i * 1.26), 2.5, 2.5, '#fff3f3')
    orb(-12, -40, 2.2, 2.2, '#fdd536')
  }
  if (car) {
    rect(-27, -18, 56, 21, 8, '#f9ac23', '#b66c30', 1.5)
    rect(-25, -17, 51, 8, 4, '#ffe670')
    for (const x of [-16, 16]) {
      ellipse(x, 0, 7.2, 7.2, '#263d48')
      ellipse(x, 0, 3.5, 3.5, '#97b4b5')
    }
    orb(26, -10, 4.2, 4.2, '#fffae1')
  }
  g.restore()
  if (p.ice || p.rest || p.jail || p.slow || p.bomb) {
    const k = p.bomb ? 'c4' : p.slow ? 'slow' : 'ice'
    if (!p.jail && !p.rest) sprite(g, 'items', cards[k].icon, -17, -10, 18)
    else text(p.jail ? '囚' : '休', -14, -11, 13, '#722f41')
  }
  if (p.god !== null) {
    ellipse(-19, -54, 12.2, 12.2, '#ffd04b')
    sprite(g, 'spirits', p.god, -19, -54, 22)
  }
  if (active || tagged) {
    const h = -61 + Math.sin(clock / 247) * 1.8
    poly(
      [
        [-7, h - 5],
        [0, h + 3],
        [7, h - 5],
      ],
      c,
      '#fff5bc',
      1.8
    )
  }
  g.restore()
}

function cube(g, x, y, sz, face, p, idx) {
  const remain = (1 - Math.min(1, p / 0.81)) ** 2
  const a = 0.33 + remain * (8.1 + 1.6 * idx),
    b = -0.39 + remain * (10 + idx),
    rot = 0.16 * (idx % 2 ? 1 : -1) + remain * 1.85
  const rotate = ([x, y, z]) => {
    const v = y * Math.cos(a) - z * Math.sin(a),
      w = y * Math.sin(a) + z * Math.cos(a),
      u = x * Math.cos(b) + w * Math.sin(b)
    return [
      u * Math.cos(rot) - v * Math.sin(rot),
      v * Math.cos(rot) + u * Math.sin(rot),
      w * Math.cos(b) - x * Math.sin(b),
    ]
  }
  const axes = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ].map(rotate)
  const dots = [
    [],
    [[0, 0]],
    [
      [-1, -1],
      [1, 1],
    ],
    [
      [-1, -1],
      [0, 0],
      [1, 1],
    ],
    [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ],
    [
      [-1, -1],
      [-1, 1],
      [0, 0],
      [1, -1],
      [1, 1],
    ],
    [
      [-1, -1],
      [-1, 0],
      [-1, 1],
      [1, -1],
      [1, 0],
      [1, 1],
    ],
  ]
  const order = [[0], [2, 3, 1], [3, 1, 2], [1, 2, 3], [2, 1, 4], [1, 3, 5], [3, 2, 6]][face]
  const bounce = Math.abs(Math.sin(p * Math.PI * 2.5)) * sz * 2.1 * remain
  g.save()
  g.beginPath()
  g.ellipse(x, y + 1.5 * sz, sz * 1.55, sz * 0.49, 0, 0, TAU)
  g.fillStyle = '#2d2b3260'
  g.fill()
  g.translate(x + sz * remain * (idx % 2 ? 1 : -1), y - bounce)
  g.scale(sz, sz)
  for (let k = 0; k < 3; k++) {
    const n = axes[k],
      u = axes[(k + 1) % 3],
      v = axes[(k + 2) % 3],
      s = Math.sign(n[2])
    if (Math.abs(n[2]) < 0.009) continue
    const num = s > 0 ? order[k] : 7 - order[k]
    g.save()
    g.transform(u[0], u[1], v[0], v[1], n[0] * s, n[1] * s)
    g.beginPath()
    g.roundRect(-1, -1, 2, 2, 0.19)
    g.fillStyle = ['#ffe3b8', '#e9c89d', '#fffaf0'][k]
    g.fill()
    g.lineWidth = 0.046
    g.strokeStyle = '#cd9861'
    g.stroke()
    for (const [dx, dy] of dots[num]) {
      const r = num === 1 ? 0.28 : 0.151
      g.beginPath()
      g.arc(dx * 0.52, dy * 0.55, r, 0, TAU)
      g.fillStyle = num === 1 || num === 4 ? '#e23828' : '#25404a'
      g.fill()
    }
    g.restore()
  }
  g.restore()
}
export function dice(ctx, x, y, dice, p, sz) {
  ctx.save()
  ctx.globalAlpha = clamp((1 - p) * 8)
  for (let k = 0; k < dice.length; k++)
    cube(ctx, x + (k - (dice.length - 1) / 2) * sz * 3.28, y, sz, dice[k], p, k)
  ctx.restore()
}
