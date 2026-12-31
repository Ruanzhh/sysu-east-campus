import { windProjection, windChart } from './windMap.js'
import { miniCan } from './terrain.js'
import { blocks, U, W, S } from './engine.js'
import { deck, offset } from './skyTrack.js'
import { position } from './skyDrive.js'
import { liveries } from './skyView.js'

// One world projection for the lobby, enlarged route and in-race radar.
// Cache the track artwork and only repaint the six moving dots each frame.
export function raceMap(canvas, { routes, gates }, mini = false) {
  const wind = routes[0].wind
  const campus = routes[0].street
  const river = !campus && routes[0].bends
  const base = document.createElement('canvas')
  const width = mini ? 376 : 514,
    height = wind ? (mini ? 249 : 532) : 586,
    scale = mini ? 1 : 2
  const zoom = campus ? (mini ? 0.51 : 0.622) : river ? (mini ? 0.685 : 0.663) : 0.438
  const ox = campus
    ? width / 2 + zoom * 139
    : river
      ? width / 2 + 145 * zoom
      : (mini ? 193 : 248) + 64 * zoom
  const oz = campus ? 292 + zoom * 56 : river ? 292 + 23 * zoom : 295 - 136 * zoom
  const project = wind ? windProjection(width) : (x, z) => [ox + x * zoom, oz + z * zoom]
  const point = (r, d) => {
    const p = deck(r, d)
    return project(p.x, p.z)
  }
  base.width = canvas.width = width * scale
  base.height = canvas.height = height * scale
  const ctx = base.getContext('2d')
  ctx.scale(scale, scale)
  ctx.lineCap = ctx.lineJoin = 'round'
  function circle(ctx, x, y, size, fill, stroke = null, line = 0) {
    ctx.beginPath()
    ctx.arc(x, y, size, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
    if (stroke) {
      ctx.lineWidth = line
      ctx.strokeStyle = stroke
      ctx.stroke()
    }
  }
  const g = canvas.getContext('2d')
  if (wind) {
    windChart(ctx, routes, mini, width, circle)
    draw()
    return draw
  }
  // The campus atlas is drawn at two pixels per survey unit. Use the same
  // origin and scale for its roads, rotated footprints, route and live cars.
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(0, 0, width, height, 18)
  ctx.clip()
  ctx.fillStyle = '#0c2835'
  ctx.fillRect(0, 0, width, height)
  ctx.globalAlpha = mini ? 0.25 : 0.47
  ctx.drawImage(
    miniCan,
    ...project(U(0), W(0)),
    (miniCan.width * S * zoom) / 2,
    (miniCan.height * S * zoom) / 2,
  )
  ctx.globalAlpha = mini ? 0.5 : 0.86
  ctx.lineWidth = 1.4
  for (const b of blocks) {
    if (!b.name || b.w < 5 || b.d < 5 || b.h < 6) continue
    const w = b.w * zoom,
      h = b.d * zoom
    ctx.save()
    ctx.translate(...project(b.x, b.z))
    ctx.rotate(-b.a)
    ctx.fillStyle = '#ac775a'
    ctx.strokeStyle = '#eec49f'
    ctx.fillRect(-w, -h, w * 2, h * 2)
    ctx.strokeRect(-w, -h, w * 2, h * 2)
    ctx.restore()
  }
  ctx.restore()
  for (const r of routes) {
    ctx.beginPath()
    for (let i = 0; i <= r.n; i += 2) ctx.lineTo(...project(r.rows[i][0], r.rows[i][1]))
    ctx.lineTo(...point(r, r.length))
    ctx.strokeStyle = '#051127'
    ctx.lineWidth = campus ? (mini ? 14 : 12) : mini ? 21 : 16
    ctx.stroke()
    ctx.lineWidth = campus ? (mini ? 8 : 6.5) : mini ? 11 : 7.5
    ctx.strokeStyle = r.id ? '#ff65ac' : '#e8f5ff'
    ctx.stroke()
    for (const b of r.bends || []) {
      ctx.beginPath()
      for (let d = b.start; d <= b.end; d += 1.5) ctx.lineTo(...point(r, d))
      ctx.lineWidth = campus ? 7 : mini ? 10 : 7.8
      ctx.strokeStyle = r.id ? '#ff65ac' : Math.abs(b.degrees) >= 180 ? '#ff784d' : '#ffce64'
      ctx.stroke()
      if (!mini && !campus) {
        const [x, y] = point(r, b.apex)
        circle(ctx, x, y, 4.1, '#fff5cb', '#e8822a', 1.4)
      }
    }
    for (const d of r.pads) {
      const [px, , pz] = offset(deck(r, d.s + 5), d.x)
      const [x, y] = project(px, pz)
      circle(ctx, x, y, mini ? 9 : 6.7, '#4adfff', '#00529a', 2.5)
    }
    for (const j of r.jumps) {
      const [x, y] = point(r, j.s)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(Math.PI - deck(r, j.s).yaw)
      ctx.beginPath()
      ctx.moveTo(0, -14)
      ctx.lineTo(12, 9)
      ctx.lineTo(0, 5)
      ctx.lineTo(-12, 9)
      ctx.closePath()
      ctx.fillStyle = '#ffdc4d'
      ctx.fill()
      ctx.strokeStyle = '#502907'
      ctx.lineWidth = 2.5
      ctx.stroke()
      ctx.restore()
    }
  }
  if (!mini) {
    const labels = campus
      ? [
          [19, 2],
          [-21, 24],
          [-20, -5],
          [0, -26],
          [18, 6],
          [-7, 26],
          [-6, 29],
          [-22, -2],
          [17, -14],
          [-19, -7],
          [-40, -2],
          [22, -11],
        ]
      : river
        ? [
            [19, 0],
            [47, -22],
            [-19, 23],
            [19, -8],
            [0, -29],
            [-17, -10],
            [-20, 10],
            [-22, 38],
            [-17, -9],
            [0, -28],
            [17, 3],
            [17, -5],
          ]
        : [
            [-20, 7],
            [17, 15],
            [-17, -10],
            [17, -1],
            [17, 10],
            [-14, -7],
            [11, -23],
            [-21, -3],
          ]
    ctx.textBaseline = 'middle'
    gates.forEach((g, i) => {
      const [x, y] = point(routes[0], g.s)
      const [a, b] = labels[i]
      if ((campus && [1, 3, 6, 10].includes(i)) || (river && [1, 4, 7].includes(i))) {
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + a + (a < 0 ? 6 : 0), y + b + (b < 0 ? 10 : 0))
        ctx.lineWidth = 1.5
        ctx.strokeStyle = '#ecf6ff'
        ctx.stroke()
      }
      circle(ctx, x, y, 12, i ? '#1a3048' : '#ed4822', '#fff', 2.5)
      ctx.textAlign = 'center'
      ctx.fillStyle = '#fff'
      ctx.font = 'bold 17px Arial'
      ctx.fillText(i || 'S', x, y + 1)
      ctx.font = 'bold ' + (campus ? 18 : river ? 19 : 20) + 'px "PingFang SC",sans-serif'
      ctx.textAlign = a < 0 ? 'right' : a ? 'left' : 'center'
      ctx.lineWidth = 6
      ctx.strokeStyle = '#10253b'
      ctx.strokeText(g.name, x + a, y + b)
      ctx.fillText(g.name, x + a, y + b)
    })
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ff79b9'
    ctx.font = 'bold 19px "PingFang SC",sans-serif'
    for (const r of routes.slice(1)) {
      const [x, y] = point(r, r.length * 0.5)
      const a = x + (campus ? (r.id === 1 ? -8 : 90) : river ? -64 : r.id === 1 ? 0 : 126)
      const b = y + (campus ? (r.id === 1 ? 38 : 2) : river ? -6 : r.id === 1 ? -29 : -17)
      ctx.strokeText(r.name, a, b)
      ctx.fillText(r.name, a, b)
    }
  }
  function draw(drivers = [], me = '') {
    g.clearRect(0, 0, base.width, base.height)
    g.drawImage(base, 0, 0)
    g.save()
    g.scale(scale, scale)
    for (const d of drivers) {
      if (d.id === me || !d.car || d.out) continue
      const { p } = position(d.car)
      const [cx, , cz] = offset(p, d.car.lane)
      const [x, y] = project(cx, cz)
      circle(g, x, y, mini ? 13 : 9, liveries[d.seat], '#0e1c32', 3.6)
    }
    const self = drivers.find((d) => d.id === me)
    if (self?.car) {
      const { p } = position(self.car)
      const [wx, , wz] = offset(p, self.car.lane)
      const [x, y] = project(wx, wz)
      circle(g, x, y, mini ? 24 : 16, '#0fffb74a')
      g.translate(x, y)
      g.rotate(Math.PI - p.yaw - self.car.direction)
      if (mini) g.scale(1.4, 1.4)
      g.beginPath()
      g.moveTo(0, -17)
      g.lineTo(12, 13)
      g.lineTo(0, 9)
      g.lineTo(-12, 13)
      g.closePath()
      g.fillStyle = '#1ffff1'
      g.strokeStyle = '#052d3c'
      g.lineWidth = 3.8
      g.lineJoin = 'round'
      g.stroke()
      g.fill()
    }
    g.restore()
  }
  draw()
  return draw
}
