import { windU, windV } from './windCircuit.js'
import { deck } from './skyTrack.js'

export function windProjection(width) {
  return (x, z) => [(windU(x) * width) / 1080, (windV(z) * width) / 1080]
}

// The high bridge and the pier share an XY location. Draw the upper
// crossing last, with an unbroken rail and a westbound direction marker.
export function windChart(ctx, routes, mini, width, circle) {
  const unit = width / 1080
  const [main] = routes
  const point = (r, d) => {
    const p = deck(r, d)
    return [windU(p.x), windV(p.z)]
  }
  ctx.save()
  ctx.scale(unit, unit)
  ctx.beginPath()
  ctx.roundRect(0, 0, 1080, 714, 36)
  ctx.clip()
  ctx.fillStyle = '#197f96'
  ctx.fillRect(0, 0, 1080, 714)
  function line(points, colour, w) {
    ctx.beginPath()
    for (const p of points) ctx.lineTo(...p)
    ctx.strokeStyle = colour
    ctx.lineWidth = w
    ctx.stroke()
  }
  const shores = [
    [
      [0, 0],
      [419, 0],
      [410, 80],
      [507, 130],
      [480, 246],
      [433, 302],
      [344, 347],
      [412, 417],
      [441, 507],
      [324, 541],
      [314, 586],
      [440, 614],
      [367, 714],
      [0, 714],
    ],
    [
      [1080, 0],
      [672, 0],
      [599, 111],
      [646, 184],
      [630, 260],
      [695, 380],
      [673, 521],
      [619, 608],
      [634, 714],
      [1080, 714],
    ],
  ]
  for (const bank of shores) {
    ctx.beginPath()
    for (const v of bank) ctx.lineTo(...v)
    ctx.closePath()
    ctx.fillStyle = '#23654f'
    ctx.lineWidth = 17
    ctx.strokeStyle = '#52b4b5'
    ctx.stroke()
    ctx.fill()
  }
  const path = (r, d, e, c, w) => {
    const a = []
    for (let s = d; s < e; s += 2) a.push(point(r, s))
    a.push(point(r, e))
    line(a, c, w)
  }
  const outline = mini ? 38 : 25,
    wide = mini ? 20 : 13
  for (const r of routes) {
    path(r, 0, r.length, '#071b32', outline)
    path(r, 0, r.length, r.id ? '#ff68a5' : '#fff9ea', wide)
    if (!r.id) for (const b of r.bends) path(r, b.start, b.end, '#ff804e', wide)
  }
  path(main, 85, 200, '#0a273b', outline)
  path(main, 85, 200, '#fff9ea', wide)
  for (const r of routes) {
    for (const p of r.pads) circle(ctx, ...point(r, p.s), mini ? 15 : 11, '#52dbff', '#074e71', 4)
    for (const j of r.jumps) {
      ctx.save()
      ctx.translate(...point(r, j.s))
      ctx.rotate(Math.PI - deck(r, j.s).yaw)
      ctx.beginPath()
      for (const a of [
        [0, -23],
        [18, 15],
        [0, 9],
        [-18, 15],
      ])
        ctx.lineTo(...a)
      ctx.closePath()
      ctx.fillStyle = '#ffdb57'
      ctx.fill()
      ctx.strokeStyle = '#443415'
      ctx.lineWidth = 4
      ctx.stroke()
      ctx.restore()
    }
  }
  circle(ctx, ...point(main, 0), mini ? 21 : 18, '#ee5a30', '#fff', 5)
  if (!mini) {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineWidth = 11
    ctx.strokeStyle = '#102d35'
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 30px Arial'
    ctx.fillText('S', 758, 270)
    ctx.font = 'bold 38px "PingFang SC",sans-serif'
    for (const [x, y, s] of [
      [176, 115, '风轮高地'],
      [807, 215, '图书馆'],
      [190, 387, '西岸岩峡'],
      [520, 313, '朱红桥'],
      [677, 320, '筱园'],
      [871, 572, '叠泉'],
    ]) {
      ctx.strokeText(s, x, y)
      ctx.fillText(s, x, y)
    }
    for (const [x, y, d] of [
      [541, 268, '‹'],
      [689, 268, '‹'],
      [480, 623, '›'],
      [568, 430, '⌃'],
    ]) {
      ctx.fillStyle = '#fff'
      ctx.strokeText(d, x, y)
      ctx.fillText(d, x, y)
    }
    for (const r of routes.slice(1)) {
      const [x, y] = point(r, r.length * 0.48)
      circle(ctx, x, y, 24, '#bc2563', '#fff', 4)
      ctx.fillStyle = '#fff'
      ctx.fillText(String.fromCharCode(64 + r.id), x, y + 2)
    }
  }
  ctx.restore()
  if (mini) return
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 21px "PingFang SC",sans-serif'
  ctx.fillStyle = '#c6e6ff'
  ctx.fillText('海拔', 8, 381)
  const profile = []
  for (let s = 0; s <= main.length; s += 2)
    profile.push([66 + (s / main.length) * 379, 409 - deck(main, s).y * 0.99])
  line(
    [
      [66, 410],
      [445, 410],
    ],
    '#446179',
    1.6,
  )
  line(profile, '#59ead2', 3.8)
  ctx.fillStyle = '#fff'
  ctx.fillText('54 m', 455, 358)
  ctx.fillText('1 m', 455, 406)
  for (const r of routes.slice(1)) {
    const x = 23 + (r.id % 2 ? 0 : 260),
      y = r.id > 2 ? 503 : 452
    circle(ctx, x, y, 17, '#bd2b70')
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 22px Arial'
    ctx.fillText(String.fromCharCode(64 + r.id), x - 8, y + 1)
    ctx.font = 'bold 24px "PingFang SC",sans-serif'
    ctx.fillText(r.name, x + 30, y)
    ctx.fillStyle = '#91f4da'
    ctx.font = 'bold 21px Arial'
    ctx.fillText('−' + Math.round(r.exit - r.entry - r.length) + ' m', x + 145, y + 1)
  }
}
