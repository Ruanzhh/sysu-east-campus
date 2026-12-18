import { gates, deck, routes, offset } from './skyTrack.js'
import { position } from './skyDrive.js'
import { liveries } from './skyView.js'

// One world projection for the lobby, enlarged route and in-race radar.
// Cache the track artwork and only repaint the six moving dots each frame.
export function raceMap(canvas, mini = false) {
  const base = document.createElement('canvas')
  const width = mini ? 376 : 514,
    height = 586,
    scale = mini ? 1 : 2
  const center = mini ? 193 : 248
  const project = (x, z) => [center + (x + 64) * 0.438, 295 + (z - 136) * 0.438]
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
  if (!mini) {
    ctx.strokeStyle = '#93c5df24'
    ctx.lineWidth = 1
    for (let x = (width / 2) % 44; x < width; x += 44) {
      for (let y = (height / 2) % 44; y < height; y += 44) {
        ctx.beginPath()
        ctx.moveTo(x - 3, y)
        ctx.lineTo(x + 3, y)
        ctx.moveTo(x, y - 3)
        ctx.lineTo(x, y + 3)
        ctx.stroke()
      }
    }
  }
  for (const r of routes) {
    ctx.beginPath()
    for (let i = 0; i <= r.n; i += 2) ctx.lineTo(...project(r.rows[i][0], r.rows[i][1]))
    ctx.lineTo(...point(r, r.length))
    ctx.strokeStyle = '#051127'
    ctx.lineWidth = mini ? 21 : 16
    ctx.stroke()
    ctx.lineWidth = mini ? 11 : 7.5
    ctx.strokeStyle = r.id ? '#ff65ac' : '#e8f5ff'
    ctx.stroke()
    for (const d of r.pads) {
      const [x, y] = point(r, d.s + 5)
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
    const labels = [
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
      circle(ctx, x, y, 12, i ? '#1a3048' : '#ed4822', '#fff', 2.5)
      ctx.textAlign = 'center'
      ctx.fillStyle = '#fff'
      ctx.font = 'bold 17px Arial'
      ctx.fillText(i || 'S', x, y + 1)
      ctx.font = 'bold 20px "PingFang SC",sans-serif'
      ctx.textAlign = a < 0 ? 'right' : 'left'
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
      ctx.fillText(r.name, x + (r.id === 1 ? 0 : 126), y + (r.id === 1 ? -29 : -17))
    }
  }
  const g = canvas.getContext('2d')
  function draw(drivers = [], me = '') {
    g.clearRect(0, 0, base.width, base.height)
    g.drawImage(base, 0, 0)
    g.save()
    g.scale(scale, scale)
    for (const d of drivers) {
      if (d.id === me || !d.car || d.out) continue
      const { p } = position(d.car)
      const [x, y] = project(p.x, p.z)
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
