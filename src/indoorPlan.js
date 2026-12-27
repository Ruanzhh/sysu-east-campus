import { abs, block, box, max, pi, placement } from './engine.js'

// One lookup for each kind of static obstacle. Expand the rotated bounds to
// include player and car probes. A temporary obstacle can invalidate the
// index, so use the complete list until the original length is restored.
export function spatialIndex(items, margin = 2) {
  const cells = new Map(),
    none = []
  const size = 32
  const cell = (x, z) => Math.floor(x / size) + Math.floor(z / size) * 128
  const length = items.length
  for (const p of items) {
    const pad = typeof margin === 'function' ? margin(p) : margin
    const w = p.w == null ? pad : abs(p.c) * p.w + abs(p.s) * p.d + pad
    const d = p.d == null ? pad : abs(p.s) * p.w + abs(p.c) * p.d + pad
    for (let x = p.x - w; x <= p.x + w + size; x += size)
      for (let z = p.z - d; z <= p.z + d + size; z += size) {
        const k = cell(x, z)
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(p)
      }
  }
  return (x, z) => (items.length === length ? (cells.get(cell(x, z)) ?? none) : items)
}
const plans = []
let nearbyPlans
export const interiorViews = []
export function buildingPlan(x, z, width, depth, name, levels, roof) {
  const p = block(x, z, width, depth, roof, name)
  p.levels = levels
  p.floors = levels.map((y, i) => ({
    y,
    i,
    height: (levels[i + 1] ?? roof) - y,
    walls: [],
    zones: [],
  }))
  p.entries = []
  p.planId = plans.length + 1
  plans.push(p)
  nearbyPlans = null
  return p
}
export function worldPoint(p, x, z) {
  return [p.x + p.c * x + p.s * z, p.z + p.c * z - p.s * x]
}
export function viewpoint(p, name, x, z, degrees, floor = 1, tilt = 0.12) {
  // At the same ground coordinates a street can pass under an upper gallery.
  interiorViews.push([
    name,
    ...worldPoint(p, x, z),
    p.a + (degrees * pi) / 180,
    tilt,
    false,
    floor,
    p.levels[floor - 1],
  ])
}
export function buildFloors(p, make) {
  const saved = { ...placement }
  placement.tr = { x: p.x, z: p.z, k: 1, y: 1, a: p.a }
  for (const f of p.floors) {
    placement.level = f.y
    placement.interior = true
    make(f)
  }
  Object.assign(placement, saved)
}
export function barrier(f, x, z, w, d, h = f.height) {
  f.walls.push({ x, z, w: w / 2, d: d / 2, h })
}
// A person clears the opening, but the trailing lens can rise into the beam.
export function lintel(f, x, z, w, clearance) {
  f.lintels ??= []
  f.lintels.push({ x, z, w: w / 2, d: 0.16, clearance })
}
export function partition(f, c, x, z, w, d, h = f.wallHeight ?? f.height) {
  barrier(f, x, z, w, d, h)
  box(c, x, h / 2, z, w, h, d)
}
export function zone(f, x, z, w, d, name) {
  f.zones.push({ x, z, w: w / 2, d: d / 2, name })
}
function inside(b, x, z, r = 0) {
  return abs(x - b.x) < b.w + r && abs(z - b.z) < b.d + r
}

function nearest(p, near) {
  for (let i = 1; i < p.levels.length; i++) if (near < (p.levels[i - 1] + p.levels[i]) / 2) return i - 1
  return p.levels.length - 1
}
function probe(p, x, z, near) {
  const i = nearest(p, near || p.entryHeight?.(x, z) || 0)
  const f = p.floors[i]
  const ground = p.surface?.(x, z, near, i)
  return { p, x, z, f, y: ground ?? f.y, stairs: ground != null }
}

export function interiorAt(a, b, near = 0, margin = 0) {
  nearbyPlans ??= spatialIndex(plans, (p) => 2 + max(0, ...p.entries.map((e) => e.length)))
  const candidates = nearbyPlans(a, b)
  for (const p of candidates) {
    if (p.elevated && (near < p.base || near >= p.h)) continue
    const dx = a - p.x,
      dz = b - p.z
    const x = dx * p.c - dz * p.s,
      z = dx * p.s + dz * p.c
    if (p.contains && !p.contains(x, z, margin)) continue
    if (near < 1 && p.arcade?.(x, z, margin)) continue
    if (abs(x) <= p.w + margin && abs(z) <= p.d + margin) return probe(p, x, z, near)
    for (const e of p.entries) {
      const run = z * e.side - p.d
      if (run >= 0 && run <= e.length + margin && abs(x - e.x) < e.half + margin)
        return { p, x, z, f: p.floors[0], y: e.height(run), outside: true }
    }
  }
}

export function interiorBlocked(p, x, z, foot, eye, pad, airY) {
  if (p.contains && !p.contains(x, z, pad)) return false
  // The centre can leave the balcony before the trailing half of the body.
  // Test that half against the floor it actually overlaps, not the lobby.
  if (airY != null && !foot) foot = p.levels.findLast((y) => y <= airY + 0.04) ?? 0
  const { f, y, stairs } = probe(p, x, z, foot)
  if (eye && (eye < y + 0.21 || eye > y + f.height - 0.32)) return true
  if (eye && f.eyeLimit && eye > f.eyeLimit(x, z)) return true
  if ((eye || airY != null) && f.lintels)
    for (const beam of f.lintels)
      if ((eye || airY + 1.45) > f.y + beam.clearance - 0.1 && inside(beam, x, z, pad)) return true
  if (p.blocked?.(x, z, f.i, foot, eye, pad, stairs)) return true
  for (const w of f.walls) {
    if (airY != null && w.h <= 1.35 && airY >= f.y + w.h - 0.02) continue
    if ((!eye || eye < f.y + w.h + 0.08) && inside(w, x, z, pad)) return true
  }
  return false
}
export function indoorLabel({ p, x, z, f, stairs, outside }, short = false) {
  const room = outside
    ? '门阶'
    : stairs
      ? p.surfaceName?.(x, z) || '楼梯'
      : f.zones.find((r) => inside(r, x, z))?.name || f.name || '门厅'
  const title = f.i + 1 + 'F · ' + room
  return short ? title : p.name + ' · ' + (room.includes(' 教室') ? room : title)
}
export function indoorLift(x, z, level) {
  const pos = level && interiorAt(x, z, level)
  if (pos && pos.p.lift && !pos.stairs && inside(pos.p.lift, pos.x, pos.z)) return pos.p
}

// Little gold thresholds on the outdoor mini-map lead to actual openings.
// Keep the full-campus map legible at its much smaller scale.
export function entrancesMap(c, x, z) {
  c.save()
  c.lineWidth = 1.3
  c.strokeStyle = '#153e3b'
  c.fillStyle = '#ffce55'
  for (const p of plans) {
    if (Math.abs(p.x - x) + Math.abs(p.z - z) > 324) continue
    const doors = p.portals ?? p.entries.map((e) => [e.x, p.d * e.side, e.side === 1 ? 0 : pi])
    if (!doors.length) continue
    c.save()
    c.translate(p.x, p.z)
    c.rotate(-p.a)
    for (const [u, v, a] of doors) {
      c.save()
      c.translate(u, v)
      c.rotate(-a)
      c.beginPath()
      c.moveTo(0, -3.9)
      c.lineTo(4.24, 2.2)
      c.lineTo(-4.24, 2.2)
      c.closePath()
      c.fill()
      c.stroke()
      c.restore()
    }
    c.restore()
  }
  c.restore()
}

export function interiorMap(c, { p, x, z, f }) {
  c.save()
  c.translate(p.x, p.z)
  c.rotate(-p.a)
  c.fillStyle = '#eeddb6'
  if (p.outline) {
    c.beginPath()
    p.outline(c)
    c.fill()
    c.clip()
  } else c.fillRect(-p.w, -p.d, 2 * p.w, 2 * p.d)
  for (const r of f.zones) {
    c.fillStyle = inside(r, x, z) ? '#ffe49a' : '#d5c6ad'
    c.fillRect(r.x - r.w, r.z - r.d, 2 * r.w, 2 * r.d)
  }
  for (const r of f.walls) {
    c.fillStyle = r.h > 2 ? '#315652' : '#a18f79'
    const w = max(0.26, r.w),
      d = max(0.26, r.d)
    c.fillRect(r.x - w, r.z - d, 2 * w, 2 * d)
  }
  if (p.lift) {
    const { x, z } = p.lift
    c.fillStyle = '#02736c'
    c.fillRect(x - 1.65, z - 1.65, 3.3, 3.3)
    c.fillStyle = '#fffadf'
    c.font = 'bold 2.6px sans-serif'
    c.textAlign = 'center'
    c.fillText('↕', x, z + 0.94)
  }
  p.map?.(c, f.i)
  c.restore()
}
