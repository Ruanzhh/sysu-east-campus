import { colors } from '../room-protocol.js'
import { campusPoint, localPoint } from './sites.js'
import { hub, lab, stacks, canal, district, distance, doorNames, at, point } from './layout.js'
import { stationOpen, glyphs } from './wings.js'
import { scanning, picked } from './operations.js'
import { checked } from './rules.js'

// A pin is local to one player and never boards a team or changes the seed.
// Feed stable world coordinates to the existing pedestrian navigator so it
// can reuse its distance field while we move along the same road.
export function directionsFor(campus) {
  let pin,
    aim,
    from,
    spots = [],
    path = [],
    remaining = 0
  function select(item) {
    pin = item
    aim = from = undefined
    path = []
  }
  function click(canvas, event) {
    const b = canvas.getBoundingClientRect(),
      x = ((event.clientX - b.left) / b.width) * canvas.width,
      y = ((event.clientY - b.top) / b.height) * canvas.height
    const spot = spots.find((v) => Math.abs(v.x - x) < v.w && Math.abs(v.y - y) < 22)
    select(spot?.n.id === pin?.id ? null : spot?.n)
  }
  function update(s, m, a) {
    if (s.level !== hub) return
    const chosen = m.nodes[picked(s)]
    if (chosen && chosen !== pin) select(chosen)
    if (!pin) return
    if (distance(a, pin) < 2.3) {
      if (!chosen) select()
      return
    }
    if (!from || distance(from, a) > 1.3) {
      from = { x: a.x, z: a.z }
      aim ??= campusPoint(m.site, pin.x, pin.z)
      const w = campusPoint(m.site, a.x, a.z)
      path = campus.findPath(w.x, w.z, aim, false).map((p) => localPoint(m.site, p.x, p.z))
      if (!path.length) path = [pin]
      remaining = 0
      for (let i = 1; i < path.length; i++) remaining += distance(path[i - 1], path[i])
    }
    return {
      node: pin,
      via: path.find((q) => distance(a, q) > 2.5) ?? pin,
      path,
      metres: distance(a, path[0]) + remaining,
    }
  }
  return { select, click, update, spots }
}

// Offsets in the 500 px chart keep labels clear of the cluster of
// entrances around the library. Their dots stay on the actual ground.
const labels = {
  1: ['谷河桥', -84, 16],
  2: ['筱园', -80, 20],
  3: ['隧道', -75, 12],
  [lab]: ['公教', 76, -7],
  [stacks]: ['图书馆', 99, 31],
  [canal]: ['谷河', -94, -30],
  [district]: ['北门', 82, -15],
}
// The overview is north-up. On the detail chart, up is the direction the
// player faced on arrival. Keep the actual ground drawing under the survey.
export function sketch(canvas, m, s, a, seen, crew, campus, wide, spots, trail) {
  spots.length = 0
  const c = canvas.getContext('2d'),
    size = canvas.width
  const { site } = m
  const plaza = m.level === hub,
    zoom = plaza ? 70 : Math.max(47, m.w, m.h) + 5
  const cx = plaza ? a.x : (m.w - 1) / 2,
    cz = plaza ? a.z : (m.h - 1) / 2
  const here = campusPoint(site, cx, cz)
  const focus = wide ? campus.overview : here
  const k = size / (wide ? focus.span : zoom)
  const turn = wide ? 0 : site.yaw
  c.fillStyle = '#102323'
  c.fillRect(0, 0, size, size)
  c.save()
  c.translate(size / 2, size / 2)
  c.scale(k, k)
  c.rotate(-turn)
  c.translate(-focus.x, -focus.z)
  c.globalAlpha = wide ? 0.64 : 0.46
  campus.drawMap(c, wide, here, site.hint)
  c.restore()
  function screen(p) {
    if (!wide) return [size / 2 + (p.x - cx) * k, size / 2 + (p.z - cz) * k]
    const w = campusPoint(site, p.x, p.z)
    return [size / 2 + (w.x - focus.x) * k, size / 2 + (w.z - focus.z) * k]
  }
  const tag = (x, y, t, col, r = 11) => {
    c.font = 'bold ' + r * 1.52 + 'px sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const width = Math.max(r * 2, c.measureText(t).width + 12)
    c.fillStyle = '#0a191cee'
    c.fillRect(x - width / 2, y - r, width, r * 2)
    c.fillStyle = col
    c.fillText(t, x, y + 1)
    return width / 2
  }
  function dot(p, color, r) {
    const [x, y] = screen(p)
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  if (!wide) {
    for (const i of seen) {
      const [x, y] = screen(point(m, i))
      c.fillStyle = m.level === 1 && m.dry.has(i) ? '#bf9238' : '#71a594c9'
      c.fillRect(x - k * 0.5, y - k * 0.5, k + 0.29, k + 0.29)
    }
    for (const d of s.drops || []) if (seen.has(at(m, d))) dot(d, '#ffb851', 5)
    for (const b of m.barriers || []) if (seen.has(b.i) && b.closed(s)) dot(point(m, b.i), '#df915c', 5)
    for (const item of s.marks) {
      c.save()
      c.translate(...screen(point(m, item.i)))
      c.rotate(item.yaw)
      tag(0, 0, '↑', colors[item.seat], 12)
      c.restore()
    }
  }
  if (trail) {
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(...screen(a))
    for (const via of trail.path) c.lineTo(...screen(via))
    c.strokeStyle = '#17221d'
    c.lineWidth = 7
    c.stroke()
    c.strokeStyle = '#f4da86'
    c.lineWidth = 3.5
    c.stroke()
  }
  if (plaza && wide) {
    const stop = { ...point(m, m.start), name: '零点站', id: -1 }
    const [x, y] = screen(stop)
    c.strokeStyle = '#ffdc91'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x - 37, y - 65)
    c.stroke()
    const w = tag(x - 37, y - 65, '零点站', '#ffdc91', 15)
    spots.push({ x: x - 37, y: y - 65, w: w + 5, n: stop })
  }
  for (const n of m.nodes) {
    if (
      n.hidden &&
      !(s.revealed & (1 << n.index)) &&
      !(stationOpen(s, n.to) && scanning(s, s.people[a.seat]))
    )
      continue
    if (wide ? !n.local : !plaza && !seen.has(n.i)) continue
    const icon = {
      seam: '◊',
      locker: '柜',
      gate: '梯',
      file: doorNames[n.index],
      clock: '钟',
      valve: '阀',
      supply: '+',
      choice: '门',
      station: n.line,
      charger: '电',
      scope: '光',
      receiver: '收',
      room: n.index + 1,
      crank: '轮',
      drum: glyphs[n.index],
      sluice: '闸',
      beacon: '灯',
      bus: '站',
      raft: '艇',
    }[n.type]

    const [x, y] = screen(n)
    if (n.type === 'station') {
      const shade = stationOpen(s, n.to) ? n.color : '#b8b8aa'
      if (wide) {
        const [label, dx, dy] = labels[n.to]
        const tx = x + dx,
          ty = y + dy
        dot(n, shade, 6)
        c.strokeStyle = shade
        c.lineWidth = 1.7
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(tx, ty)
        c.stroke()
        const w = tag(tx, ty, n.line + ' · ' + label, shade, 14)
        spots.push({ x: tx, y: ty, w: w + 5, n })
      } else {
        tag(x, y, n.line, shade, 14)
        spots.push({ x, y, w: 17, n })
      }
      if (picked(s) === n.id || trail?.node.id === n.id) {
        c.strokeStyle = '#f9e9b0'
        c.lineWidth = 3
        c.beginPath()
        c.arc(x, y, 19, 0, Math.PI * 2)
        c.stroke()
      }
    } else
      tag(
        x,
        y,
        String(icon),
        ['clock', 'file', 'valve'].includes(n.type) && checked(s, n) ? '#a5b3aa' : '#ffe2a1',
      )
  }
  if (wide && !plaza) {
    const [x, y] = screen(a)
    tag(Math.max(109, Math.min(size - 109, x)), y > 55 ? y - 35 : y + 35, site.name, '#ffe1a9', 12)
  }
  for (const b of crew)
    if (b !== a && b.present && (plaza || !b.hp)) dot(b, b.hp === 0 ? '#ff725e' : colors[b.seat], 7)
  c.save()
  c.translate(...screen(a))
  c.rotate(a.yaw + site.yaw - turn)
  c.beginPath()
  c.moveTo(0, -14)
  c.lineTo(10, 10)
  c.lineTo(0, 6)
  c.lineTo(-10, 10)
  c.closePath()
  c.lineWidth = 4
  c.strokeStyle = '#17363b'
  c.stroke()
  c.fillStyle = '#fff9df'
  c.fill()
  c.restore()
  c.save()
  c.translate(31, 31)
  c.rotate(-turn)
  tag(0, 0, '↑', '#ecdfbd', 13)
  c.restore()
  tag(31, 60, '北', '#ece3c4', 10)
  const scale = wide ? 200 : zoom > 110 ? 25 : 10
  c.fillStyle = '#eedeb8'
  c.fillRect(18, size - 16, k * scale, 3)
  tag(18 + (k * scale) / 2, size - 33, scale + ' m', '#eee3c8', 10)
}
