import { third, thirdOutline, west, outline, frame as transform } from './diningPlan.js'
import { poi } from './destinations.js'
import { wings } from './xiaoyuanPlan.js'

function footprint(name, base, points, x, z) {
  const path = new Path2D()
  for (const [u, v] of points) {
    const p = transform(base, u, v)
    path.lineTo(p.x, p.z)
  }
  path.closePath()
  return { ...transform(base, x, z), name, path, w: 40, d: 20 }
}
// Use the map's world transform, including the moving battle zone.
export function buildingLabels(canvas, blocks) {
  let list, frame, scale
  const probe = document.createElement('canvas').getContext('2d')
  const special = [
    footprint('第三食堂', third, thirdOutline, 42, 25),
    footprint('第一食堂', west, outline, 25, 14),
    ...wings.map((w) => footprint(w.title, w.t, w.outline, w.length * 0.57, 0)),
  ]
  const tip = document.createElement('div')
  tip.id = 'buildingHint'
  tip.style.cssText =
    'position:fixed;z-index:99999;pointer-events:none;color:#fff8da;background:#113832f5;border:1px solid #dfd1a7;padding:6px 12px;border-radius:6px;font:600 14px sans-serif'
  tip.hidden = true
  document.getElementById('shade').append(tip)
  canvas.addEventListener('pointerleave', () => (tip.hidden = true))
  canvas.addEventListener('pointermove', (e) => {
    if (!frame) return
    const box = canvas.getBoundingClientRect()
    const x = frame.x + ((e.clientX - box.left - box.width / 2) * canvas.width) / box.width / scale
    const z = frame.z + ((e.clientY - box.top - box.height / 2) * canvas.height) / box.height / scale
    let hit,
      best = Infinity
    for (const b of list) {
      if (b.path) {
        if (probe.isPointInPath(b.path, x, z)) {
          hit = b
          break
        }
        continue
      }
      const dx = x - b.x,
        dz = z - b.z
      const u = Math.abs(dx * b.c - dz * b.s) - b.w,
        v = Math.abs(dx * b.s + dz * b.c) - b.d
      const gap = Math.hypot(Math.max(0, u), Math.max(0, v)) * scale
      const score = gap + Math.log(1 + b.w * b.d) * 0.02
      if (gap < 6 && score < best) {
        best = score
        hit = b
      }
    }
    tip.hidden = !hit
    if (!hit) return
    tip.textContent = hit.name
    tip.style.left = Math.max(5, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14)) + 'px'
    tip.style.top = Math.max(5, e.clientY - tip.offsetHeight - 12) + 'px'
  })
  // Static landmarks only. Discovering a diary never changes this layer.
  const nightLandmarks = [
    { ...special[3], name: '筱园 2 号' },
    ...poi.filter(p => !['行政楼', '真草体育场', '信息管理学院'].includes(p.name)),
    special[0],
  ]
  return (ctx, view, s, occupied, night = false) => {
    frame = view
    scale = s
    list ??= special.concat(
      blocks
        .filter(
          (b) =>
            typeof b.name === 'string' && b.name.trim() && !b.name.includes('挡墙') && b.h - b.base >= 3,
        )
        .sort((a, b) => b.w * b.d - a.w * a.d),
    )
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 5 / s
    ctx.strokeStyle = '#fff6da'
    ctx.fillStyle = '#244339'
    // These groups already have their own campus landmarks. Keep the
    // individual dormitory numbers accessible via the pointer hit test.
    const seen = new Set([
      '第一食堂',
      '筱园2号',
      '筱园2号·B座',
      '行政会议中心A座',
      '公教楼A栋',
      '过街灯杆',
    ])
    const labels = night
      ? nightLandmarks.concat(list.filter(b => /^(樱园\s*[23]|筱园\s*4|东校园门诊部|法学院|心理学系|超算中心)/.test(b.name)))
      : list
    if (night) seen.clear()
    for (const b of labels) {
      const name = b.name.replace(/\s/g, '')
      if (
        seen.has(name) ||
        /^公教楼[A-Z]–[A-Z]$/.test(name) ||
        /^(至善园|慎思园|明德园)\d+号/.test(name)
      )
        continue
      const primary = night && nightLandmarks.includes(b)
      const size = primary ? 28 : Math.max(17, Math.min(22, 138 / name.length))
      ctx.font = 'bold ' + size / s + 'px sans-serif'
      const w = (ctx.measureText(name).width * s) / 2 + 6,
        x = b.x * s,
        z = b.z * s
      if (
        Math.abs(x - view.x * s) + w > canvas.width / 2 ||
        Math.abs(z - view.z * s) > canvas.height / 2 - 18
      )
        continue
      for (const [dx, dy] of [
        [0, 0],
        [0, -19],
        [0, 19],
        ...(night ? [[0, -39], [0, 39], [0, -58], [0, 58]] : []),
        ...(b.path
          ? [
              [-w - 14, 0],
              [w + 14, 0],
            ]
          : []),
      ]) {
        if (Math.abs(x + dx - view.x * s) + w > canvas.width / 2) continue
        if (occupied.some((r) => Math.abs(r.x - x - dx) < r.w + w && Math.abs(r.z - z - dy) < r.h + 15))
          continue
        if (night) {
          ctx.strokeStyle = primary ? '#142d31' : '#1b3438dc'
          ctx.fillStyle = primary ? '#fff4ce' : '#cbdcd8'
          ctx.lineWidth = (primary ? 8 : 5) / s
        }
        ctx.strokeText(name, b.x + dx / s, b.z + dy / s)
        ctx.fillText(name, b.x + dx / s, b.z + dy / s)
        occupied.push({ x: x + dx, z: z + dy, w, h: 15 })
        seen.add(name)
        break
      }
    }
    ctx.restore()
  }
}
