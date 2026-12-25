import { abs, min, max, clamp, pi, mesh, placement, furnitureBlock, box, cube, rod, sign, panelLight } from './engine.js'
import { bookRun, slabBox, glassPane } from './roomLight.js'
import { chair, indoorPlant } from './furnishings.js'
import { barrier, lintel, partition, zone } from './indoorPlan.js'

export function windowLight(...args) {
  mesh(glassPane, ...args)
}

export const jade = 0x245854,
  ivory = 0xf6efda,
  oak = 0xba8156,
  iron = 0x34454b,
  linen = 0xd2bb94
const rail = 0x758886

// Walkable return flights. z is the lip of the opening, the two lanes start
// at the same landing and the handrail ends before the turn.
export function stair(x, z, dir = 1, run = 3.85, half = 2.55, first = 0) {
  return { x, z, dir, run, half, first, depth: run + 2.24 }
}
export function stairHeight(p, x, z, near) {
  for (const s of p.stairs) {
    const a = (z - s.z) * s.dir
    if (abs(x - s.x) > s.half || a < 0 || a > s.depth) continue
    let best
    for (let i = s.first; i < p.levels.length; i++) {
      const f = p.floors[i]
      const steps = Math.ceil(f.height / 0.36)
      const part = clamp(Math.floor((a / s.run) * steps) + 1, 1, steps) / (2 * steps)
      const y = f.y + f.height * (x < s.x ? part : 1 - part)
      if (best == null || abs(y - near) < abs(best - near)) best = y
    }
    return best
  }
}
export function stairMap(p, c, i) {
  for (const s of p.stairs) {
    if (i < s.first) continue
    c.save()
    c.translate(s.x, s.z)
    c.scale(1, s.dir)
    c.fillStyle = '#e09a38'
    c.fillRect(-s.half, 0, 2 * s.half, s.depth)
    c.fillStyle = '#754934'
    for (let q = 0; q < s.run; q += 0.62) c.fillRect(-s.half, q, 2 * s.half, 0.17)
    c.fillRect(-0.13, 0, 0.26, s.run)
    c.restore()
  }
}
export function stairsFor(p, stairs) {
  p.stairs = stairs
  p.surface = (x, z, near) => stairHeight(p, x, z, near)
  p.map = (c, i) => stairMap(p, c, i)
}

// Keep structural pieces in the normal tiles. From a landing the player can
// see the underside of the next flight, even when its furniture is culled.
export function floorPlate(p, f, color = 0xe3d5bd, top = 0xf8f1de, customSlab) {
  placement.interior = false
  if (customSlab) customSlab(p, f)
  else {
    const gaps = p.stairs?.filter((s) => f.i > s.first) ?? []
    if (f.opening) {
      gaps.push(f.opening)
      gaps.sort((a, b) => a.x - b.x)
    }
    let left = -p.w
    const slab = (l, r, n, s) => {
      if (r > l && s > n) mesh(slabBox, color, (l + r) / 2, -0.105, (n + s) / 2, r - l, 0.21, s - n)
    }
    for (const g of gaps) {
      const l = g.x - g.half,
        r = g.x + g.half
      slab(left, l, -p.d, p.d)
      slab(l, r, -p.d, min(g.z, g.z + g.dir * g.depth))
      slab(l, r, max(g.z, g.z + g.dir * g.depth), p.d)
      left = r
    }
    slab(left, p.w, -p.d, p.d)
  }
  if (!p.customRoof && f.i === p.levels.length - 1 && (!p.openRoof || p.stairs?.length)) {
    const old = placement.level
    placement.level = p.h
    const cuts = [...(p.stairs || [])].sort((a, b) => a.x - b.x)
    let left = -p.w
    const plate = (a, b, c, d) => {
      if (b > a && d > c) mesh(slabBox, top, (a + b) / 2, -0.11, (c + d) / 2, b - a, 0.22, d - c)
    }
    for (const s of cuts) {
      const l = s.x - s.half,
        r = s.x + s.half,
        end = s.z + s.dir * s.depth
      plate(left, l, -p.d, p.d)
      plate(l, r, -p.d, min(s.z, end))
      plate(l, r, max(s.z, end), p.d)
      box(jade, s.x + s.half / 2, 0.012, s.z - s.dir * 0.18, s.half, 0.024, 0.3)
      left = r
    }
    plate(left, p.w, -p.d, p.d)
    placement.level = old
  }
  placement.interior = 'flight'
  for (const s of p.stairs ?? []) if (f.i >= s.first) stairs(p, f, s)
  placement.interior = true
}
function stairs(p, f, s) {
  const { x, z, run, dir, half, depth } = s
  const halfH = f.height / 2
  const N = Math.ceil(f.height / 0.36)
  const step = run / N
  const center = z + (dir * depth) / 2
  partition(f, ivory, x, z + dir * depth, half * 2, 0.16)
  barrier(f, x, z + (dir * run) / 2, 0.09, run)
  zone(f, x, center, half * 2, depth, '楼梯间')
  for (const j of [-1, 1]) {
    const X = x + half * j
    partition(f, ivory, X, center, 0.16, depth)
    box(jade, X, 0.78, z, 0.21, 1.56, 0.28)
    if (f.i === s.first && j === 1) {
      partition(f, 0xb4c8bf, x + (j * half) / 2, z, half, 0.13, 1.1)
      box(iron, x + (j * half) / 2, 1.12, z, half, 0.07, 0.14)
    }
    const y1 = j === -1 ? 0 : f.height
    const dy = (halfH - y1) / N
    for (let k = 0; k < N; k++) {
      const y = y1 + dy * (j === -1 ? k + 1 : k)
      const Z = z + dir * step * (k + 0.5)
      box(0xc6b397, x + (j * half) / 2, y - 0.115, Z, half, 0.23, step + 0.006)
      box(ivory, x + (j * half) / 2, y - 0.01, Z + dir * j * (step / 2 - 0.035), half, 0.032, 0.065)
      if (k % 3 === 0) box(rail, x + j * 0.072, y + 0.51, Z, 0.07, 1.01, 0.07)
    }
    rod(iron, [x + j * 0.072, y1 + 1.02, z], [x + j * 0.072, halfH + 1.02, z + dir * run], 0.058)
    const axis = Math.atan2(halfH - y1, run)
    mesh(
      cube,
      ivory,
      x + (j * half) / 2,
      (y1 + halfH) / 2 - 0.19,
      z + (dir * run) / 2,
      half,
      0.15,
      Math.hypot(halfH, run),
      0,
      -dir * axis,
    )
  }
  box(0xe6d4ae, x, halfH - 0.11, z + (dir * (run + depth)) / 2, half * 2, 0.22, depth - run)
}

export function liftDoors(p, f, x, z, side = 1) {
  p.lift = { x, z: z + side * 1.78, w: 1.95, d: 1.52 }
  partition(f, 0x596264, x, z, 3.85, 0.39)
  for (const j of [-1, 1]) {
    box(0xb2bdbc, x + j * 0.62, 1.15, z + side * 0.21, 1.21, 2.3, 0.05)
    box(0xe6dbce, x + j * 1.59, 1.2, z + side * 0.23, 0.58, 2.4, 0.11)
  }
  box(iron, x + 1.54, 1.2, z + side * 0.302, 0.21, 0.65, 0.04)
  box(0xc3ffa4, x + 1.54, 1.24, z + side * 0.327, 0.1, 0.11, 0.04)
  sign('电梯   ' + (f.i + 1) + 'F', x, 2.43, z + side * 0.26, 1.98, 0.32, side === 1 ? 0 : pi, '#173f42')
  zone(f, p.lift.x, p.lift.z, 3.9, 3.05, '电梯厅')
}

// A row of horizontal panels, with actual gaps in the glass and sill.
export function ribbon(color, left, right, y, z, h, d, open = []) {
  let start = left
  for (const [x, half] of open) {
    const end = min(right, x - half)
    if (end > start) box(color, (start + end) * 0.5, y, z, end - start, h, d)
    start = max(start, x + half)
  }
  if (right > start) box(color, (start + right) * 0.5, y, z, right - start, h, d)
}
export function wallWithDoors(f, left, right, z, gaps, color = ivory, door = 2.42) {
  let prev = left
  for (const [x, w] of gaps) {
    const end = x - w
    if (end > prev) partition(f, color, (end + prev) * 0.5, z, end - prev, 0.24)
    lintel(f, x, z, 2 * w, door - 0.08)
    box(color, x, (door + f.height) / 2, z, w * 2, f.height - door, 0.24)
    box(jade, x, door, z, w * 2 + 0.26, 0.16, 0.32)
    for (const j of [-1, 1]) box(jade, x + j * w, door / 2, z, 0.13, door, 0.32)
    prev = x + w
  }
  if (right > prev) partition(f, color, (right + prev) * 0.5, z, right - prev, 0.24)
}

export function lamp(f, x, z, w = 2.3, d = 0.58) {
  box(0xa4a59a, x, f.height - 0.273, z, w + 0.13, 0.116, d + 0.12)
  mesh(panelLight, 0xfffce2, x, f.height - 0.34, z, w, 0.044, d)
}
export function planter(f, x, z, w = 1) {
  barrier(f, x, z, w, 0.68, 1)
  indoorPlant(x, z, w)
}
export function desk(f, x, z, w = 2.6, pc = false, two = false, chapter = placement.chapter) {
  const prev = placement.chapter
  placement.chapter = chapter
  if (f.i === 2 && placement.tr.x === 0 && placement.tr.z > 30 && placement.tr.z < 45)
    placement.chapter = 2
  const d = two ? 1.32 : 0.73
  barrier(f, x, z + (two ? 0 : 0.24), w, two ? 2.2 : 1.24, 1.08)
  furnitureBlock(f.walls.at(-1))
  box(0xc19369, x, 0.769, z, w, 0.047, d)
  box(0x896042, x, 0.741, z, w - 0.037, 0.014, d - 0.019)
  box(iron, x, 0.692, z, w - 0.18, 0.071, 0.067)
  for (const j of [-1, 1]) {
    const end = x + j * (w / 2 - 0.167)
    box(iron, end, 0.052, z, 0.069, 0.057, d - 0.085)
    for (const s of [-1, 1]) box(iron, end, 0.386, z + s * d * 0.32, 0.062, 0.687, 0.061)
    box(iron, end, 0.7, z, 0.062, 0.062, d - 0.047)
    if (j === -1 && !two) continue
    for (const k of w >= 2 ? [-1, 1] : [0]) {
      const X = x + k * w * 0.26
      chair(X, 0, z + j * (d / 2 + 0.235), j > 0 ? 0 : pi, oak, iron)
      if (pc) {
        box(iron, X, 0.99, z + j * (d / 2 - 0.52), 0.095, 0.39, 0.078)
        box(iron, X, 1.21, z + j * (d / 2 - 0.52), 0.78, 0.51, 0.081)
        box(0x577f8a, X, 1.21, z + j * (d / 2 - 0.47), 0.71, 0.42, 0.025)
        box(0x504d49, X, 0.817, z + j * (d / 2 - 0.15), 0.59, 0.043, 0.19)
      } else if (k === -1) box(ivory, X, 0.812, z + j * (d / 2 - 0.21), 0.38, 0.023, 0.29, j * 0.17)
    }
  }
  placement.chapter = prev
}
const spines = [0x95483b, 0x476574, 0x578973, 0xd1ac70, 0x836248, 0xddddbb]
export function shelf(f, x, z, w, rows = 4, seed = 0) {
  const h = 0.15 + 0.408 * rows
  barrier(f, x, z, w, 0.74, h)
  furnitureBlock(f.walls.at(-1))
  box(0x764d35, x, h / 2, z, w, h, 0.57)
  for (let k = 0; k < rows; k++) {
    box(oak, x, k * 0.408 + 0.14, z, w, 0.054, 0.77)
    for (let j = 0; j < 6; j++) {
      const index = (j * 5 + k * 7 + seed) % 6
      const height = 0.35 - index * 0.014
      mesh(
        bookRun,
        spines[index],
        x + ((j - 2.5) * (w - 0.21)) / 6,
        0.166 + height / 2 + k * 0.408,
        z,
        (w - 0.21) / 6 - 0.021,
        height,
        0.667,
      )
    }
  }
  box(linen, x, h, z, w + 0.047, 0.066, 0.81)
}
