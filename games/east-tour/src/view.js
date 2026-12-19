import { paint, scenery, fountain, drawBoard, plot, pawn, clamp, loc, dice, mix } from './paint.js'
import { board, students, current, format, walk, seat } from './catalog.js'
import { sprite } from './images.js'

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const ease = (t) => t * t * (3 - 2 * t)
const blend = (p, q, f) => [mix(p[0], q[0], f), mix(p[1], q[1], f)]

export class BoardView {
  constructor(canvas, tap) {
    this.el = canvas
    this.tap = tap
    this.g = canvas.getContext('2d', { alpha: false })
    this.kit = paint(this.g)
    this.pointers = new Map()
    this.reduce = matchMedia('(prefers-reduced-motion:reduce)').matches
    this.fx = null
    this.selected = -1
    this.allowed = null
    this.distance = 0
    this.cam = { x: 0, y: 0, z: 1 }
    this.mode = 'follow'
    this.addGestures()
    this.num = 0
    this.tick = (now) => {
      if (!this.s) return
      if (!document.hidden && now - this.last >= (this.fx || this.adjust ? 12 : this.reduce ? 180 : 42)) {
        this.draw(now)
        this.last = now
      }
      this.num = requestAnimationFrame(this.tick)
    }
  }
  terrain() {
    if (this.map) return
    const image = document.createElement('canvas')
    const res = window.innerWidth < 640 ? 1.04 : 1.45
    image.width = Math.round(3060 * res)
    image.height = Math.round(1760 * res)
    const g = image.getContext('2d', { alpha: false })
    g.scale(res, res)
    g.translate(1530, 880)
    scenery(g)
    // 全图模式和超宽屏会露出画布边缘，沿四边淡入同色的远景。
    for (const [x, y] of [
      [0, 880],
      [0, -880],
      [1530, 0],
      [-1530, 0],
    ]) {
      const fog = g.createLinearGradient(x, y, x * 0.77, y * 0.77)
      fog.addColorStop(0, '#68c6ac')
      fog.addColorStop(0.08, '#68c6ac')
      fog.addColorStop(1, '#68c6ac00')
      g.fillStyle = fog
      g.fillRect(-1530, -880, 3060, 1760)
    }
    this.map = image
  }
  start(s) {
    cancelAnimationFrame(this.num)
    this.s = s
    this.fx = null
    this.distance = 0
    this.last = 0
    this.mode = 'follow'
    this.selected = -1
    this.allowed = null
    this.terrain()
    this.resize()
    this.num = requestAnimationFrame(this.tick)
  }
  stop() {
    cancelAnimationFrame(this.num)
    this.s = null
    this.fx = null
    this.pointers.clear()
    if (this.map) this.map.width = 0
    this.map = null
  }
  resize() {
    const r = this.el.getBoundingClientRect()
    if (!r.width || !r.height) return
    const w = (this.w = r.width),
      h = (this.h = r.height),
      dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt(3600000 / (w * h)))
    this.el.width = Math.round(w * dpr)
    this.el.height = Math.round(h * dpr)
    const desk = w >= 890 && h >= 565,
      portrait = h > w
    const smallHeight = h < 520
    const left = desk ? 210 : w >= 660 ? 56 : 0,
      right = desk ? 27 : 0
    const top = desk ? 63 : smallHeight ? 47 : portrait ? 145 : 83
    const bottom = smallHeight ? 76 : desk ? 135 : portrait ? 164 : 125
    const sw = w - left - right,
      sh = Math.max(165, h - top - bottom)
    this.zone = { x: left + sw / 2, y: top + sh / 2, w: sw, h: sh }
    this.fit = Math.min(sw / 1364, sh / 739)
    this.base = Math.max(this.fit, Math.min(0.87, sw / 490, sh / 420), Math.min(0.64, sw / 490))
    this.mode = 'follow'
    if (this.s) this.cam = this.goal()
  }
  goal() {
    if (this.mode === 'free') return this.cam
    if (this.mode === 'all') return { x: 0, y: 0, z: this.fit }
    const { w, h } = this.zone,
      p = current(this.s)
    if (this.mode === 'target' && this.allowed?.length) {
      const points = this.allowed.map(loc)
      const [x1, y1] = points.reduce(([x, y], [a, b]) => [Math.min(x, a), Math.min(y, b)])
      const [x2, y2] = points.reduce(([x, y], [a, b]) => [Math.max(x, a), Math.max(y, b)])
      const z = Math.min(1.65, (w - 50) / (x2 - x1 + 162), Math.max(120, h - 96) / (y2 - y1 + 136))
      return { x: (x1 + x2) / 2 + 14 / z, y: (y1 + y2) / 2 - 5, z: Math.max(this.fit, z) }
    }
    let [x, y] = this.position(p)
    const a = x,
      b = y
    if (this.distance && !this.fx) {
      const focus = loc(walk(p, Math.min(3, this.distance)))
      x = mix(x, focus[0], 0.76)
      y = mix(y, focus[1], 0.76)
    }
    const zoom =
      this.base *
      (this.fx &&
      ['dice', 'step', 'land', 'rent', 'build', 'travel', 'cash'].includes(this.fx.event.type) &&
      !this.reduce
        ? 1.18
        : 1.025)
    const mx = Math.max(0, 700 - w / zoom / 2),
      my = Math.max(0, 400 - h / zoom / 2)
    const rx = Math.max(0, w / 2 - 69) / zoom,
      ry = Math.max(0, h / 2 - 75) / zoom
    return {
      x: clamp(clamp(x * 0.82, -mx, mx), a - rx, a + rx),
      y: clamp(clamp(y * 0.8, -my, my), b - ry, b + ry),
      z: zoom,
    }
  }
  position(p) {
    const e = this.fx?.event
    if (e && p.id === e.id && (e.type === 'step' || e.type === 'travel'))
      return blend(loc(e.from), loc(e.i), ease(this.fx.pct))
    return loc(p.pos)
  }
  project(x, y) {
    return [this.zone.x + (x - this.cam.x) * this.cam.z, this.zone.y + (y - this.cam.y) * this.cam.z]
  }
  unproject(x, y) {
    return [(x - this.zone.x) / this.cam.z + this.cam.x, (y - this.zone.y) / this.cam.z + this.cam.y]
  }
  setMode(mode) {
    this.mode = mode
    this.adjust = true
  }
  zoom(factor, x = this.zone.x, y = this.zone.y) {
    const old = this.unproject(x, y)
    this.mode = 'free'
    this.cam.z = clamp(this.cam.z * factor, this.fit, Math.max(2.2, this.base * 2.3))
    const after = this.unproject(x, y)
    this.cam.x += old[0] - after[0]
    this.cam.y += old[1] - after[1]
    this.limit()
  }
  limit() {
    this.cam.x = clamp(this.cam.x, -638, 638)
    this.cam.y = clamp(this.cam.y, -346, 346)
  }
  addGestures() {
    const pts = this.pointers,
      el = this.el
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        this.zoom(Math.exp(-clamp(e.deltaY, -200, 200) * 0.0023), e.clientX, e.clientY)
      },
      { passive: false }
    )
    el.addEventListener('pointerdown', (e) => {
      if (!this.s || e.button > 0) return
      el.setPointerCapture(e.pointerId)
      const a = [e.clientX, e.clientY]
      pts.set(e.pointerId, a)
      this.down = a
      this.drag = pts.size > 1
    })
    el.addEventListener('pointermove', (e) => {
      if (!this.s || !pts.has(e.pointerId)) return
      const a = [e.clientX, e.clientY],
        b = pts.get(e.pointerId)
      if (pts.size > 1) {
        const last = distance(...pts.values())
        pts.set(e.pointerId, a)
        if (last > 5) this.zoom(distance(...pts.values()) / last, ...a)
        this.drag = true
        return
      }
      if (!this.drag && distance(this.down, a) < 6) return
      this.drag = true
      this.mode = 'free'
      this.cam.x -= (a[0] - b[0]) / this.cam.z
      this.cam.y -= (a[1] - b[1]) / this.cam.z
      this.limit()
      pts.set(e.pointerId, a)
    })
    el.addEventListener('pointercancel', (e) => pts.delete(e.pointerId))
    el.addEventListener('pointerup', (e) => {
      if (!pts.delete(e.pointerId) || this.drag || !this.s) return
      const [x, y] = this.unproject(e.clientX, e.clientY)
      let index = -1,
        best = 1.18
      for (const { i } of board) {
        const [a, b] = loc(i),
          [c, d] = plot(i)
        const score = Math.min(
          Math.abs(x - a) / 54 + Math.abs(y - b) / 27,
          0.35 + Math.hypot(x - c, y - (d - 12)) / 48
        )
        if (score < best) {
          best = score
          index = i
        }
      }
      if (index >= 0) this.tap(index)
    })
  }
  draw(now) {
    const s = this.s,
      { g, kit, w, h, cam, zone } = this
    if (!s || !w) return
    const nowArt = this.reduce ? 130 : now,
      goal = this.goal(),
      easeCam = this.reduce ? 1 : 1 - Math.exp(-Math.min(100, now - this.last) / 140)
    this.adjust = false
    for (const key of ['z', 'x', 'y']) {
      if (Math.abs(cam[key] - goal[key]) > (key === 'z' ? 0.001 : 0.4)) this.adjust = true
      cam[key] = mix(cam[key], goal[key], easeCam)
    }
    const scale = cam.z
    g.setTransform(this.el.width / w, 0, 0, this.el.height / h, 0, 0)
    g.fillStyle = '#68c6ac'
    g.fillRect(0, 0, w, h)
    g.save()
    g.lineCap = 'round'
    g.lineJoin = 'round'
    g.translate(zone.x, zone.y)
    g.scale(scale, scale)
    g.translate(-cam.x, -cam.y)
    g.drawImage(this.map, -1530, -880, 3060, 1760)
    fountain(kit, nowArt)
    // 两趟环校小巴
    for (let i = 0; i < 2; i++) {
      const v = (nowArt * 0.000095 + i * 2.13) % 4,
        a = Math.floor(v),
        p = v - a
      const road = [
        [0, 397],
        [794, 0],
        [0, -397],
        [-794, 0],
        [0, 397],
      ]
      const [x, y] = blend(road[a], road[a + 1], p)
      const color = i ? '#fec347' : '#16afa8'
      g.save()
      g.translate(x, y)
      if (a % 2) g.scale(-1, 1)
      kit.ellipse(4, 4, 38, 15, '#33565270', -0.39)
      kit.box(0, 0, 26, 11, 18, '#fffad4', color, color)
      kit.box(0, -9, 26.5, 11.5, 10, '#fffad4', '#397482', '#25576a')
      for (let j = 0; j < 5; j++) {
        const x = -14 + 10 * j,
          y = 5 - 5 * j
        kit.line(
          [
            [x, y],
            [x, y - 10],
          ],
          color,
          2
        )
        kit.line(
          [
            [x + 3, y - 8],
            [x + 7, y - 10],
          ],
          '#c5f0e5',
          1
        )
      }
      kit.box(0, -19, 28, 12, 4, '#ffffe9', '#ffe6ac', color)
      kit.box(-7, -23, 8, 5, 2, '#bcd5cb', '#9aaca6', '#849989')
      for (const d of [-1, 1]) {
        const x = 12 + d * 15,
          y = 6 - d * 7
        kit.ellipse(x, y, 5, 6, '#1b4148')
        kit.ellipse(x, y, 2.5, 3, '#b5d6cc')
        kit.orb(-26 + d * 7, 4 + 3 * d, 2.8, 2.8, '#ffe8a4')
      }
      g.restore()
    }
    const active = current(s)
    drawBoard(kit, s, nowArt, scale, this.distance, active, this.selected, this.allowed, this.fx)
    const e = this.fx?.event,
      u = this.fx?.pct || 0
    if (e?.type === 'clean') {
      const [x, y] = loc(e.track[Math.min(7, Math.floor(u * 8))])
      sprite(g, 'items', 1, x, y - 26, 49)
    }
    if (e?.type === 'blast') {
      const [x, y] = loc(e.i)
      if (u < 0.46) sprite(g, 'items', 5, x - 150 * (0.46 - u), y - 260 * (0.46 - u), 48)
      else
        for (let i = 0; i < 13; i++) {
          const f = (u - 0.46) * 1.83
          kit.orb(
            x + 52 * Math.cos(i * 1.47) * f,
            y - 15 + Math.sin(i * 1.47) * 32 * f - 19 * f,
            17 * (1 - f) + 0.5,
            17 * (1 - f) + 0.5,
            ['#ff5c28', '#ffc33e', '#f0e4d2'][i % 3]
          )
        }
    }
    const facing = (pl) => loc(walk(pl, 1))[0] < loc(pl.pos)[0]
    const groups = new Map()
    for (const pl of s.players) {
      if (pl.out) continue
      if (!groups.has(pl.pos)) groups.set(pl.pos, [])
      groups.get(pl.pos).push(pl)
    }
    const chars = []
    for (const list of groups.values()) {
      const mover = (e?.type === 'step' || e?.type === 'travel') && list.find((a) => a.id === e.id)
      const first = mover || (list.includes(active) ? active : list.find((a) => a.id === seat(s)) || list[0])
      const [x, y] = loc(first.pos)
      const moving = !!mover
      for (const [j, pl] of [first, ...list.filter((a) => a !== first)].entries()) {
        let [px, py] = this.position(pl)
        const a = pl === active
        const crowded = list.length > 2
        if (j > 0 && crowded) continue
        if (list.length === 2 && !moving) {
          px += (j ? 1 : -1) * Math.min(24, 16 / scale)
          py += j ? -5 : 3
        }
        const stride = moving && j === 0 ? Math.sin(Math.PI * u) : 0
        chars.push({
          pl,
          x: px,
          y: py - stride * (e?.type === 'travel' ? 118 : 0),
          a,
          stride,
          dir: facing(pl),
          sz: list.length === 2 ? (j ? 0.77 : 0.9) : a ? 1.08 : 0.92,
          others: crowded && !moving ? list.filter((a) => a !== pl) : null,
        })
      }
    }
    chars.sort((a, b) => a.a - b.a || a.y - b.y)
    for (const ch of chars) {
      const { pl, x, y, a, sz, stride, dir } = ch
      const size = sz * clamp(0.85 / scale, 0.86, 1.46)
      pawn(kit, pl, x, y, size, a, nowArt, stride, e?.car && a, dir, pl.id === seat(s))
      if (a && e?.type === 'step' && e.left > 0) kit.tag(e.left, x, y - 74 * size, 18 * size, '#b95017')
      else if (ch.others && scale > 0.45) {
        const others = ch.others
        // 人多时保留行动者完整的剪影，其余人改为并排小头像，点该格可看名单。
        for (let j = 0; j < others.length; j++) {
          const other = others[j],
            ax = x + (j - (others.length - 1) * 0.5) * 16 * size,
            ay = y - 78 * size
          kit.ellipse(ax, ay, 10.6 * size, 10.6 * size, '#fffbe2')
          kit.ellipse(ax, ay, 9.5 * size, 9.5 * size, students[other.face].color)
          sprite(g, 'students', other.face, ax, ay, 16.5 * size)
        }
      }
    }
    if (e && ['build', 'demolish', 'place', 'shield'].includes(e.type)) {
      const [x, y] = e.i === undefined ? loc(s.players[e.id].pos) : e.type === 'place' ? loc(e.i) : plot(e.i)
      g.save()
      g.globalAlpha = clamp(1 - u * 0.93)
      for (let j = 0; j < 12; j++)
        kit.text(
          '✦',
          x + Math.cos(j * 4.2) * (10 + 42 * u),
          y + Math.sin(j * 4.2) * 23 - 72 * u,
          11 + ((6 * j) % 11),
          j % 2 ? '#fff5a0' : '#ffbf34'
        )
      g.restore()
    }
    g.restore()
    if (s.day % 5 === 0) {
      g.fillStyle = '#ff9e4a14'
      g.fillRect(0, 0, w, h)
    }
    // 飘落的木棉花与光斑
    for (let i = 0; i < 15; i++) {
      const t = nowArt / 1300 + i * 1.9,
        x = ((i * 193 + Math.sin(t) * 24 + nowArt * 0.011) % (w + 55)) - 24,
        y = ((i * 109 + nowArt * 0.042) % (h + 42)) - 19
      kit.ellipse(x, y, 3 + 1.5 * Math.cos(t), 1.8, i % 2 ? '#fff8b0a8' : '#ff896bc9', t)
    }
    if (e?.type === 'dice') dice(g, zone.x, zone.y, e.dice, u, clamp(Math.min(w, h) * 0.064, 24, 43))
    if (e && ['rent', 'cash'].includes(e.type)) {
      const p = s.players[e.id],
        pay = e.amount < 0
      const seat = this.project(...loc(p.pos)),
        other = e.other === undefined ? [zone.x, zone.y - 55] : this.project(...loc(s.players[e.other].pos))
      const a = pay ? seat : other,
        b = pay ? other : seat
      const v = clamp(u * 5) * clamp((1 - u) * 5)
      g.save()
      g.globalAlpha = v
      for (let i = 0; i < 10; i++) {
        const f = clamp((u - i * 0.026) / 0.73),
          [x, y] = blend(a, b, f)
        const height = Math.sin(f * Math.PI) * (49 + i * 5)
        const r = 8 + 2 * Math.sin(i * 1.35)
        kit.orb(x + Math.sin(i * 1.23) * 15, y - 16 - height, r, r, '#ffc234')
        kit.ellipse(x + Math.sin(i * 1.23) * 15 - 2, y - 18 - height, 2.7, 2.5, '#fff7a9')
      }
      kit.tag(
        (pay ? '−' : '+') + format(Math.abs(e.amount)),
        clamp(seat[0], 65, w - 65),
        clamp(seat[1] - 46 - 50 * u, 90, h - 75),
        20,
        pay ? '#b63124' : '#057746'
      )
      g.restore()
    }
  }
}
