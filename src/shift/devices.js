import { T } from '../engine.js'
import { plate, paint, ink, stacks as books } from './art.js'
import { tile, point, hub, lab, dorm, stacks, gym, canal, district } from './layout.js'
import { glyphs, signCode, stationOpen, laneAt, ringOrder, whistle, busTime, arrived } from './wings.js'
import { scanning, picked } from './operations.js'

// Moving props use a wall-local frame identical to the batched architecture.
// Screens cache their last reading and never draw text in the player HUD.
export function devices(map, world, kit) {
  const { level: l } = map
  const { mount, pic, height, block } = kit
  const update = []
  const cube = new T.BoxGeometry(),
    flat = new T.PlaneGeometry()
  const material = new Map()
  const group = (x, y, z, angle = 0, parent = world) => {
    const g = new T.Group()
    g.position.set(x, y, z)
    g.rotation.y = angle
    parent.add(g)
    return g
  }
  function mesh(parent, geo, x, y, z, mat) {
    const o = new T.Mesh(geo, mat)
    o.position.set(x, y, z)
    parent.add(o)
    return o
  }
  const lit = (c) => new T.MeshBasicMaterial({ color: c })
  function bar(parent, x, y, z, w, h, d, c, bright = false) {
    const k = c + '/' + bright
    if (!material.has(k)) material.set(k, bright ? lit(c) : new T.MeshLambertMaterial({ color: c }))
    const o = mesh(parent, cube, x, y, z, material.get(k))
    o.scale.set(w, h, d)
    return o
  }
  function local(f) {
    const [x, z] = f.pos(0, 0)
    return group(x, 0, z, f.angle)
  }
  function display(g, u, y, v, w, h, read) {
    const mat = lit(0xffffff),
      panel = mesh(g, flat, u, y, v, mat)
    panel.scale.set(w, h, 1)
    let last
    update.push((s, p, a, t) => {
      const value = read(s, p, a, t),
        key = value?.join('/')
      panel.visible = !!value
      if (!value || last === key) return
      mat.map?.dispose()
      mat.map = plate(...value)
      if (!last) mat.needsUpdate = true
      last = key
    })
    return panel
  }
  function status(g, x, y, z, ok, r = 0.065) {
    const o = mesh(g, new T.SphereGeometry(r, 9, 7), x, y, z, lit(0x854b30))
    update.push((s, p, a, t) => {
      const v = ok(s, p, a)
      o.material.color.setHex(v === true ? 0x78ffb7 : v === false ? 0xec744a : v)
      o.scale.setScalar(v === false ? 0.9 + 0.14 * Math.cos(4 * t) : 1)
    })
  }
  // A pair of local displays shows motion in the opposite lab. The picture
  // is built from room poses at 6 Hz, without accessing any device camera.
  function labMonitor(g, west) {
    const x = west ? 1.37 : -1.37,
      y = 1.83
    bar(g, x, y, 0.136, 0.825, 0.97, 0.245, 0x151829)
    const tex = paint(176, 208, () => {})
    tex.generateMipmaps = false
    tex.minFilter = T.LinearFilter
    const plane = mesh(g, flat, x, y, 0.264, new T.MeshBasicMaterial({ map: tex }))
    plane.scale.set(0.743, 0.883, 1)
    const c = tex.image.getContext('2d')
    const left = west ? 8 : 1
    let due = -1
    update.push((s, p, a, t, crew) => {
      if (t < due || Math.hypot(a.x - map.tasks[west ? 0 : 1].x, a.z - map.tasks[west ? 0 : 1].z) > 9)
        return
      due = t + 0.16
      c.fillStyle = '#071b24'
      c.fillRect(0, 0, 176, 208)
      const connected = s.done || s.link
      ink(c, west ? 'CAM  /  02' : 'CAM  /  01', 69, 14, 15, '#7bdac6', 'monospace')
      c.fillStyle = connected ? '#8ef7ca' : '#fb8368'
      c.fillRect(147, 9, 10, 10)
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 7; j++) {
          c.fillStyle = map.open[(2 + j) * map.w + i + left] ? '#245156' : '#0d2327'
          c.fillRect(13 + i * 25, 27 + j * 25, 24, 24)
        }
      c.strokeStyle = '#ffc459'
      c.lineWidth = 3
      c.strokeRect(18 + (west ? 4 : 1) * 25, 31, 15, 15)
      for (const b of crew) {
        const u = b.x / tile - left + 0.5,
          v = b.z / tile - 1.5
        if (!b.present || u < 0 || u > 6 || v < 0 || v > 7) continue
        c.save()
        c.translate(13 + u * 25, 27 + v * 25)
        c.rotate(b.yaw)
        c.fillStyle = b.hp ? '#b4fff2' : '#ff654a'
        c.beginPath()
        c.moveTo(0, -10)
        c.lineTo(7, 7)
        c.lineTo(0, 4)
        c.lineTo(-7, 7)
        c.closePath()
        c.fill()
        c.restore()
      }
      tex.needsUpdate = true
    })
  }
  const color = ['#87dbec', '#e3c28c', '#92e8bb']
  function plaque(f, x, y, z, w, title, subtitle = '', tint = '#ffd493', base = '#182e32') {
    f.image(
      pic([title, subtitle, tint, base].join('|'), () => plate(title, subtitle, tint, base)),
      x,
      y,
      z,
      w,
      w * 0.3125,
    )
  }
  const nearSign = mount(map.start - map.w, 0)
  function suspended(f, title, value, base = '#152426', w = 2.45, y = height - 0.63) {
    if (l !== district)
      for (const k of [-1, 1])
        f.box(k * w * 0.38, (height + y) / 2, 0.29, 0.022, height - y, 0.023, 0x121a1e)
    f.box(0, y, 0.29, w + 0.13, w * 0.3125 + 0.11, 0.088, 0x1e211f)
    plaque(f, 0, y, 0.35, w, title, value, '#f4e2b0', base)
  }
  if (l === hub) {
    const g = local(nearSign)
    const y = 3.53,
      depth = -2.08
    nearSign.box(0, y, depth, 4.55, 1.34, 0.13, 0x182323)
    nearSign.box(0, y - 0.69, depth, 4.55, 0.055, 0.17, 0xbf8952)
    for (const k of [-1, 1]) nearSign.box(k * 1.89, 4.14, depth, 0.026, 0.93, 0.03, 0xe2bb7e)
    display(g, 0, y, depth + 0.077, 4.38, 1.27, (s) => {
      const n = map.nodes[picked(s)]
      const seals = ['雨', '光', '声']
        .map((id, i) => (s.stamps & (1 << i) ? '● ' : '○ ') + id)
        .join('　')
      return [
        n ? ['↖', '↑', '↗', '→', '↓', '←', '↙'][n.index] + ' ' + n.name : seals,
        s.pass
          ? '后方  /  东隧道　　检修  ·  V'
          : s.stamps
            ? '右侧  /  筱园书库　→'
            : '任选一线　 /　 换乘 · 筱园',
        n ? '#95f8e7' : '#fee1a0',
        '#152928',
      ]
    })
    for (const x of [3, 6, 9]) {
      const z = 2.69
      for (let k = 0; k < 5; k++)
        block(
          x * tile,
          0.016,
          (z + k * 0.51) * tile,
          0.089,
          0.02,
          1.15,
          [0, 0x69bfce, 0xb393c7, 0xdfad54][x / 3],
          0,
          1,
          true,
        )
    }
  }
  if (l === lab) {
    suspended(nearSign, '←　光谱　/　V', '01   •   TRANSMIT', '#2b2445')
    suspended(mount(map.east - map.w, 0), '接收　→　/　R', '02   •   RECEIVE', '#2b2445')
  }
  if (l === dorm) suspended(nearSign, '301　 302　 303', '找出异样　/　× 2', '#442823')
  if (l === stacks) suspended(nearSign, 'Ⅰ　　Ⅱ　　Ⅲ', '← 手轮　 /　 V', '#38352d')
  if (l === gym) {
    const board = mount(2 * map.w + 6, 0)
    const g = local(board)
    board.box(0, 6.35, 0.31, 8.4, 2.68, 0.32, 0x142225)
    display(g, 0, 6.35, 0.49, 8.23, 2.5, (s) => [
      signCode(map.rhythm),
      s.done === 3 ? '✓　 /　 3' : '0' + s.done + '    /    03',
      '#ffcd74',
      '#141b21',
    ])
    for (const side of [0, 1, 2, 3]) {
      const f = mount([map.w * 2 + 6, map.w * 7 + 10, map.w * 12 + 6, map.w * 7 + 2][side], side)
      const lamp = bar(local(f), 0, 3.07, 0.38, 8.35, 0.14, 0.11, 0xc1e8ba, true)
      update.push((s) =>
        lamp.material.color.setHex(
          s.done === 3 || whistle(s) < 4.25 ? 0x72f4c4 : whistle(s) < 5.8 ? 0xffbe51 : 0xff2b24,
        ),
      )
    }
    const cx = 6 * tile,
      cz = 7 * tile
    for (const k of [-1, 1]) {
      block(cx + 12 * k, 0.018, cz, 0.091, 0.027, 31, 0xf6e7c5)
      block(cx, 0.018, cz + k * 15.48, 24, 0.027, 0.09, 0xf6e7c5)
      for (const j of [-1, 1]) block(cx + j * 3.1, 0.023, cz + k * 12, 0.069, 0.025, 6.85, 0xf7e2b5)
      block(cx, 0.016, cz + k * 12, 6.13, 0.024, 6.78, 0x447372)
      const hoop = mesh(
        world,
        new T.TorusGeometry(0.29, 0.033, 7, 28),
        cx,
        3.12,
        cz + k * 14.1,
        lit(0xff4d26),
      )
      hoop.rotation.x = Math.PI / 2
      block(cx, 3.53, cz + k * 14.54, 2.04, 1.21, 0.075, 0xf5ede0)
      for (const side of [-1, 1])
        block(cx + side * 0.91, 6.5, cz + k * 14.8, 0.069, 6.5, 0.069, 0x1b2731)
    }
    block(cx, 0.018, cz, 24.08, 0.024, 0.078, 0xf6e7c5)
    for (const z of [-8.6, 0, 8.6])
      mesh(world, new T.RingGeometry(2.04, 2.13, 64), cx, 0.039, cz + z, lit(0xf9dfac)).rotation.x =
        -Math.PI / 2
  }
  if (l === canal) suspended(nearSign, '←　Ⅰ　 /　 Ⅱ', '泄 压　·　下 潜', '#113443')
  if (l === district) {
    const f = mount(map.start - map.w, 0)
    suspended(f, '西 ◇　  北站 ↑　  ◇ 东', '夜 间　/　灯 下', '#20384b', 3.15, 3.48)
    // Shorten the suspension below the open sky with a street gantry.
    for (const x of [-1.57, 1.57]) f.box(x, 1.72, 0.29, 0.08, 3.5, 0.08, 0x26343a)
  }
  for (const n of map.nodes) {
    if (['gate', 'supply', 'seam', 'choice', 'locker', 'clock', 'file', 'valve'].includes(n.type))
      continue
    const f = mount(n.i, n.face),
      g = local(f),
      b = f.box
    if (n.type === 'station') {
      if (n.hidden) {
        const screen = group(0, 0, 0, 0, g)
        bar(screen, 0, 1.32, 0.289, 2.16, 2.66, 0.098, 0x364746)
        for (let j = 0; j < 9; j++) {
          bar(screen, 0, 0.19 + j * 0.274, 0.34, 2.14, 0.017, 0.025, 0x192727)
        }
        for (const k of [-1, 1]) bar(screen, k * 0.67, 1.33, 0.354, 0.048, 2.59, 0.038, 0x192727)
        bar(screen, 0, 1.48, 0.374, 0.44, 0.44, 0.04, 0xd2a959).rotation.z = Math.PI / 4
        bar(screen, 0, 1.48, 0.41, 0.367, 0.367, 0.04, 0x324442).rotation.z = Math.PI / 4
        const strip = bar(screen, 0, 1.47, 0.449, 0.2, 0.023, 0.038, 0x9bdbd2, true)
        update.push((s, p, a, t) => {
          const visible = !!(s.revealed & (1 << n.index)) || (stationOpen(s, n.to) && scanning(s, p))
          const lift = visible ? 2.77 : 0
          screen.position.y += (lift - screen.position.y) * 0.24
          screen.visible = screen.position.y < 2.58
          strip.scale.x = 0.103 + 0.091 * Math.sin(t * 2.32)
        })
      }
      const tint = Number.parseInt(n.color.slice(1), 16)
      for (const q of [-1, 1]) {
        b(q * 1.17, 1.36, 0.127, 0.16, 2.72, 0.31, 0x1e2d30)
        b(q * 1.069, 1.34, 0.14, 0.036, 2.7, 0.12, tint, true)
        b(q * 0.56, 1.31, 0.09, 1.081, 2.61, 0.155, n.hidden ? 0x435553 : 0x524f42)
        for (let j = 0; j < 7; j++) b(q * 0.54, 0.35 + j * 0.19, 0.188, 0.88, 0.017, 0.018, 0x202424)
        if (!n.hidden) b(q * 0.52, 1.94, 0.18, 0.62, 0.55, 0.025, 0x27353e)
      }
      b(0, 2.68, 0.176, 2.51, 0.17, 0.31, 0x272e31)
      b(0, 3.18, 0.127, 2.54, 0.867, 0.19, 0x162326)
      display(g, 0, 3.18, 0.238, 2.45, 0.78, (s, p) => {
        const ok = stationOpen(s, n.to)
        if (n.hidden && !scanning(s, p) && !(s.revealed & (1 << n.index)))
          return ['检修口　' + (n.to === canal ? 'Ⅱ' : 'Ⅲ'), '◇   /   V', '#879594']
        return [
          n.name,
          (s.stamps & n.bit ? '✓　 ' : '') + n.line + '　 /　 ' + (ok ? 'OPEN' : 'LOCK'),
          ok ? n.color : '#af8a73',
        ]
      })
      display(g, 0, 1.51, 0.227, 1.01, 0.316, (s, p) =>
        n.hidden && !scanning(s, p) && !(s.revealed & (1 << n.index))
          ? ['⚡', '', '#ffc672']
          : [n.line, '', n.color],
      )
      status(g, 0, 2.68, 0.362, (s) => stationOpen(s, n.to), 0.082)
    } else if (n.type === 'charger') {
      b(0, 1.04, 0.168, 0.91, 2.08, 0.331, 0x304751)
      b(0, 1.23, 0.364, 0.73, 0.53, 0.08, 0x161d25)
      for (let k = 0; k < 4; k++) b(-0.233 + k * 0.15, 1.26, 0.413, 0.095, 0.23, 0.043, 0x72e4a2, true)
      plaque(f, 0, 1.83, 0.35, 0.91, '⚡　充电')
      for (let k = 0; k < 10; k++) b(-0.18, 0.19 + k * 0.05, 0.336, 0.31, 0.017, 0.023, 0x0c121d)
    } else if (n.type === 'scope' || n.type === 'receiver') {
      const west = n.type === 'scope'
      labMonitor(g, west)
      b(0, 0.67, 0.19, 2.19, 1.34, 0.39, 0x31384e)
      b(0, 1.16, 0.29, 2.31, 0.14, 0.48, 0x9096b3)
      b(0, 1.79, 0.14, 1.91, 0.95, 0.26, 0x252331)
      for (let j = -2; j <= 2; j++) {
        b(j * 0.36, 0.56, 0.397, 0.31, 0.73, 0.05, 0x161924)
        for (let k = 0; k <= 6; k++) b(j * 0.36, 0.32 + k * 0.072, 0.438, 0.238, 0.018, 0.023, 0x4b5867)
      }
      plaque(
        f,
        0,
        2.69,
        0.09,
        1.71,
        west ? '01 · 光谱台' : '02 · 接收器',
        west ? 'V   +   R' : 'R   /   INPUT',
        '#f5e0ff',
        '#473e68',
      )
      display(g, 0, 1.79, 0.286, 1.77, 0.69, (s, p) => {
        if (s.done) return ['✓  同步', '', '#a3efcb']
        if ((west && scanning(s, p)) || (!west && s.sent > s.at))
          return [
            signCode(map.spectrum),
            west ? (s.link ? 'R  ·  发送' : 'R  ·  接通') : 'LINK',
            '#dec9ff',
            '#141528',
          ]
        return [
          west ? '⌖   /   V' : s.link ? '接收中' : '—　—　—',
          west ? 'SCAN' : 'SIGNAL',
          '#cebcfa',
          '#141528',
        ]
      })
      for (let j = 0; j < 4; j++)
        status(g, (j - 1.5) * 0.35, 1.26, 0.402, (s) => (s.done || s.link ? 0x72fcd4 : 0xb49de0), 0.048)
    } else if (n.type === 'room') {
      b(0, 1.25, 0.09, 1.47, 2.5, 0.18, 0x413827)
      b(0, 1.21, 0.186, 1.31, 2.42, 0.092, 0x885c41)
      b(0.49, 1.01, 0.29, 0.19, 0.073, 0.139, 0xead394)
      b(0, 1.83, 0.24, 0.73, 0.22, 0.021, 0x332d20)
      plaque(f, 0, 1.83, 0.267, 0.65, String(301 + n.index), '', '#efdeac', '#1e342e')
      b(-1.15, 2.18, 0.198, 1.11, 0.054, 0.36, 0x494f4b)
      for (let k = -1; k <= 1; k++) {
        const x = -1.15 + k * 0.302
        b(x, 2.079, 0.28, 0.039, 0.2, 0.029, 0xbaa472)
        const cloth = bar(g, x, 1.672, 0.29, 0.247, 0.71, 0.087, 0xffffff)
        cloth.material = cloth.material.clone()
        update.push((s) => {
          const odd = s.done === 0 && n.index === ringOrder(map, s) && k === 0
          cloth.scale.y = odd ? 1.09 : 0.71
          cloth.position.y = odd ? 1.482 : 1.672
          cloth.material.color.setHex(odd ? 0xc44a2e : [0xe3d29e, 0x436284, 0x7d8b65][map.socks[k + 1]])
        })
      }
      for (const x of [1, 1.26]) {
        const shoe = bar(g, x, 0.106, 0.238, 0.211, 0.159, 0.393, 0x27201e)
        const sole = bar(g, x, 0.039, 0.238, 0.215, 0.075, 0.406, 0xefe8d0)
        const strap = bar(g, x, 0.18, 0.329, 0.192, 0.045, 0.112, 0x91cebc)
        update.push((s) => {
          const off = s.done === 1 && n.index === ringOrder(map, s) && x > 1
          shoe.visible = strap.visible = sole.visible = !off
        })
      }
      b(1.15, 0.356, 0.207, 0.93, 0.073, 0.38, 0x524336)
      b(1.14, 2.02, 0.12, 0.43, 0.77, 0.22, 0x556157)
      display(g, 1.14, 2.04, 0.245, 0.42, 0.22, (s, p) =>
        scanning(s, p) ? [s.done ? '鞋' : '衣', '', '#afeac9'] : ['⚡'],
      )
    } else if (n.type === 'crank' || n.type === 'sluice') {
      const dry = n.type === 'crank',
        id = n.index ? 'Ⅱ' : 'Ⅰ'
      b(0, 1.23, 0.137, 1.64, 2.44, 0.27, dry ? 0x56584c : 0x205965)
      plaque(
        f,
        0,
        2.15,
        0.296,
        1.32,
        (dry ? '移架  ' : '泄压  ') + id,
        dry ? 'V   /   INDEX' : 'R   /   VENT',
      )
      const wheel = group(0, 0.931, 0.377, 0, g)
      mesh(wheel, new T.TorusGeometry(0.338, 0.042, 7, 27), 0, 0, 0, lit(dry ? 0xf8c85a : 0xf67337))
      for (let j = 0; j < 3; j++)
        bar(wheel, 0, 0, 0, 0.045, 0.639, 0.06, 0xbb8a38).rotation.z = (j * Math.PI) / 3
      bar(wheel, 0.32, 0, 0.06, 0.062, 0.069, 0.136, 0x202921)
      if (dry) {
        let lane = -1,
          target = 0
        display(g, 0, 1.624, 0.286, 1.34, 0.356, (s, p) => {
          const key = scanning(s, p),
            names = ['Ⅰ', 'Ⅱ', 'Ⅲ']
          return [
            key ? '→  ' + names[map.through[n.index]] : '●  ' + names[laneAt(map, s, n.index)],
            key ? '索 引' : '当 前',
            key ? '#a0efdb' : '#e5cb94',
          ]
        })
        update.push((s) => {
          const next = laneAt(map, s, n.index)
          if (lane !== next) {
            lane = next
            target -= (Math.PI * 2) / 3
          }
          wheel.rotation.z += (target - wheel.rotation.z) * 0.19
        })
      } else {
        status(g, 0, 1.626, 0.294, (s) => !!(s.done & (1 << n.index)), 0.083)
        update.push((s) => {
          wheel.rotation.z += ((s.done & (1 << n.index) ? -4.3 : 0) - wheel.rotation.z) * 0.1
        })
      }
    } else if (n.type === 'drum') {
      b(0, 1.35, 0.099, 1.83, 2.71, 0.197, 0x233039)
      mesh(g, new T.TorusGeometry(0.57, 0.073, 8, 28), 0, 1.57, 0.212, lit(0xbda777))
      const face = paint(256, 256, (c) => {
        c.fillStyle = '#292d2c'
        c.fillRect(0, 0, 256, 256)
        ink(c, glyphs[n.index], 128, 128, 171, color[n.index])
      })
      mesh(g, new T.CircleGeometry(0.56, 32), 0, 1.57, 0.25, new T.MeshBasicMaterial({ map: face }))
      status(g, 0, 2.48, 0.216, (s) => map.rhythm.slice(0, s.done).includes(n.index), 0.087)
    } else if (n.type === 'raft') {
      for (let k of [-1, 1]) b(1.16 * k, 0.35, 0.246, 0.42, 0.38, 0.52, 0xdf8622)
      b(0, 0.15, 0.219, 2.41, 0.19, 0.47, 0x463e33)
      b(0, 0.33, 0.214, 2.71, 0.15, 0.49, 0xcd6923)
      for (let k of [-1, 1]) b(0.85 * k, 1.37, 0.199, 0.08, 2.14, 0.09, 0x4a5250)
      b(0, 2.23, 0.139, 2.52, 0.15, 0.6, 0xd4b67f)
      plaque(f, 0, 1.74, 0.229, 1.37, '谷河　/　浮艇', 'R     •     出  校')
    } else if (n.type === 'beacon') {
      b(0, 1.53, 0.246, 0.157, 3.06, 0.158, 0x273535)
      b(0, 1.6, 0.158, 1.34, 1.87, 0.17, 0x1d3937)
      plaque(f, 0, 2.16, 0.37, 1.22, n.index ? '东站' : '西站', '启 动　/　R')
      for (let j = 0; j < 6; j++) b(0, 0.94 + j * 0.12, 0.343, 1 - j * 0.046, 0.025, 0.027, 0xd7bd86)
      status(g, 0, 2.83, 0.25, (s) => !!(s.done & (1 << n.index)), 0.194)
    } else if (n.type === 'bus') {
      display(g, 0, 4.1, 0.35, 4.8, 1.36, (s) => [
        s.done === 3
          ? arrived(s)
            ? '北站　·　上车'
            : '北站　' + Math.ceil(14 - busTime(s)) + ' s'
          : '西　◇　　　◇　东',
        s.done === 3
          ? '环　校　线'
          : (s.done & 1 ? '●' : '○') + '     /     ' + (s.done & 2 ? '●' : '○'),
        '#ffe9aa',
        '#1c393a',
      ])
      const bus = group(0, 0, 0.25, 0, g)
      // Leave a recess between the two body panels. The lit steps become
      // visible when the doors slide apart on the same beat as boarding.
      for (const k of [-1, 1]) {
        bar(bus, k * 2.793, 1.61, -1, 4.054, 2.51, 2.28, 0xc58f3d)
        bar(bus, k * 2.803, 0.82, 0.161, 4.085, 0.18, 0.098, 0xe6dbb7)
        bar(bus, k * 0.738, 1.54, 0.096, 0.08, 2.5, 0.125, 0xffc663, true)
        bar(bus, k * 0.636, 1.48, -0.106, 0.045, 1.96, 0.041, 0xffc567, true)
      }
      bar(bus, 0, 1.49, -0.115, 1.57, 2.79, 0.048, 0x393e38)
      bar(bus, 0, 2.69, 0.077, 1.55, 0.084, 0.18, 0xffedb8, true)
      bar(bus, 0, 2.43, 0.052, 0.64, 0.052, 0.04, 0xffd577, true)
      for (let j = 0; j < 3; j++) {
        bar(bus, 0, 0.12 + j * 0.175, 0.241 - j * 0.11, 1.44, 0.154, 0.127, 0x4d4944)
        bar(bus, 0, 0.18 + j * 0.175, 0.315 - j * 0.11, 1.44, 0.025, 0.06, 0xf2c45e, true)
      }
      bar(bus, 0, 2.91, -1, 9.9, 0.19, 2.4, 0xf1dca5)
      for (let j = -3; j <= 3; j++)
        if (j !== 0) {
          bar(bus, j * 1.31, 2.11, 0.168, 1.19, 1.21, 0.093, 0x182a33)
          bar(bus, j * 1.31, 2.45, 0.22, 1.11, 0.07, 0.031, 0xffd991, true)
        }
      for (const k of [-1, 1]) {
        const door = group(k * 0.366, 0, 0.353, 0, bus)
        bar(door, 0, 1.536, 0, 0.726, 2.426, 0.09, 0x283132)
        bar(door, 0, 1.726, 0.055, 0.602, 1.528, 0.052, 0x425454)
        bar(door, 0, 0.765, 0.065, 0.678, 0.146, 0.055, 0xe3b74c)
        update.push((s) => {
          door.position.x = k * (0.366 + 0.724 * Math.min(1, Math.max(0, (busTime(s) - 13.55) * 2.23)))
        })
      }
      display(bus, 0, 1.65, 0.002, 1.12, 0.39, (s) =>
        arrived(s) ? ['↑   上车', '', '#ceffeb', '#175849'] : null,
      )

      for (const k of [-1, 1]) {
        mesh(bus, new T.CircleGeometry(0.54, 20), 3.06 * k, 0.52, 0.22, lit(0x121819))
        mesh(bus, new T.CircleGeometry(0.298, 20), 3.06 * k, 0.52, 0.24, lit(0x546160))
      }
      update.push((s) => {
        const t = busTime(s)
        bus.visible = s.done === 3 && (t >= 11 || t <= 3)
        bus.position.x = t < 3 ? t * t * 2 : t < 14 ? -Math.pow(14 - t, 2) * 2 : 0
      })
    }
  }
  if (map.barriers) {
    for (const gate of map.barriers) {
      const { x, z } = point(map, gate.i)
      const b = group(x, 0, z, l === lab ? Math.PI / 2 : 0)
      bar(b, 0, height / 2, 0, tile - 0.1, height, tile - 0.32, l === lab ? 0x383f5b : 0x3d463f)
      for (const face of [1, -1]) {
        const end = group(0, 0, ((tile - 0.3) / 2) * face, face === 1 ? 0 : Math.PI, b)
        if (l === stacks) {
          const shelf = mesh(
            end,
            flat,
            0,
            1.58,
            0.02,
            new T.MeshLambertMaterial({ map: pic('moving', () => books(992)) }),
          )
          shelf.scale.set(3.32, 2.84, 1)
          for (let i = 0; i < 8; i++) bar(end, 0, 0.153 + i * 0.403, 0.079, 3.41, 0.061, 0.135, 0x5b5148)
        } else {
          for (let i = 0; i < 23; i++) bar(end, 0, 0.06 + i * 0.143, 0.019, 3.47, 0.042, 0.05, 0x5e695a)
          for (let k of [-1, 1]) bar(end, k * 0.69, 1.53, 0.091, 0.35, 0.076, 0.036, 0xfba44d, true)
        }
      }
      update.push((s) => {
        const closed = gate.closed(s)
        const travel = l === stacks ? tile : height + 0.19
        const axis = l === stacks ? 'x' : 'y'
        const origin = l === stacks ? x : 0
        b.position[axis] += (origin + (closed ? 0 : travel) - b.position[axis]) * 0.185
        b.visible = b.position[axis] < origin + travel - 0.035
      })
    }
  }

  if (l === canal) {
    for (const i of map.flooded) {
      const { x, z } = point(map, i)
      for (const k of [-1, 1]) {
        block(x + k * 1.48, 0.57, z, 0.046, 0.074, tile, 0x78f7e3, 0, 1, true)
        block(x + k * 1.34, 1.38, z, 0.041, 0.025, tile, 0x66abbb, 0, 1, true)
      }
      block(x, 2.2, z, 3.51, 0.88, 3.61, 0x31434b)
      for (let k of [-1, 1])
        block(x + k * 0.28, 0.04, z, 0.73, 0.047, 0.079, 0xfdf881, -k * 0.55, 1, true)
    }
    for (const [x, z] of [
      [3, 15],
      [9, 8],
    ]) {
      const f = mount(z * map.w + x, 0)
      suspended(f, '↓  O₂', '潜 水　 /　 DIVE', '#21424a', 1.68, 2.24)
    }
  }
  // Sweep above the actual walls. The opacity wave is computed once for
  // every visible return by the GPU, never via layout reads or a screen filter.
  const samples = []
  for (const i of map.cells) {
    for (let k = 0; k < 4; k++) {
      if (map.open[i + map.delta[k]]) continue
      const f = mount(i, k)
      for (let col = -7; col <= 7; col++) {
        const [x, z] = f.pos(0.224 * col, 0.34)
        for (let j = 0; j < 11; j++) samples.push(x, 0.24 + j * 0.246, z)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(samples, 3))
  const clock = { value: 0 }
  const dots = new T.PointsMaterial({
    color: 0x92fff1,
    size: 0.026,
    transparent: true,
    opacity: 0.73,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  dots.onBeforeCompile = (shader) => {
    shader.uniforms.phase = clock
    shader.vertexShader =
      'uniform float phase;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n if(length(mvPosition.xyz)>phase)gl_Position.w=-1.0;',
      )
  }
  const cloud = new T.Points(geo, dots)
  world.add(cloud)
  const boxes = []
  return (s, p, a, t, crew) => {
    for (const animate of update) animate(s, p, a, t, crew)
    cloud.visible = scanning(s, p)
    if (cloud.visible) {
      const life = p.scan - s.at
      clock.value = Math.min(15, (6 - life) * 18)
      dots.opacity = 0.72 * Math.min(1, life)
    }
    const list = s.drops ?? []
    while (boxes.length < list.length) {
      const g = group(0, 0, 0)
      bar(g, 0, 0.105, 0, 0.36, 0.205, 0.26, 0x303734)
      const strip = bar(g, 0, 0.236, 0, 0.365, 0.046, 0.275, 0xffffff, true)
      strip.material = strip.material.clone()
      const flash = mesh(g, new T.OctahedronGeometry(0.071), 0, 0.437, 0, strip.material)
      boxes.push({ g, strip, flash })
    }
    boxes.forEach(({ g, strip, flash }, i) => {
      const d = list[i]
      g.visible = !!d
      if (!d) return
      g.position.set(d.x, l === 1 ? 0.15 : 0, d.z)
      strip.material.color.set([0x91ffbc, 0xffc24f, 0xcfabff][d.index])
      flash.position.y = 0.43 + 0.063 * Math.sin(t * 3)
      flash.rotation.y = t
    })
  }
}
