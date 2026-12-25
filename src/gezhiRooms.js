import { mesh } from './engine.js'
import { slabBox } from './roomLight.js'
import { softPanel } from './furnishings.js'
import { windowLight } from './indoorKit.js'
import { pi, abs, box, sign, placement } from './engine.js'
import { buildingPlan, buildFloors, partition, barrier, viewpoint, zone } from './indoorPlan.js'
import {
  stair,
  stairsFor,
  floorPlate,
  wallWithDoors,
  liftDoors,
  desk,
  planter,
  lamp,
  ivory,
  jade,
  iron,
  oak,
} from './indoorKit.js'

const wall = 0xefccaf
const sheets = [0x8ca9b0, 0x7f9e95, 0xb3765b]
function bed(f, x, z, j, w, color) {
  barrier(f, x, z, w, 2.21, 1.14)
  box(oak, x, 0.28, z, w, 0.43, 2.21)
  box(ivory, x, 0.56, z, w, 0.19, 2.21)
  box(oak, x, 0.61, z + j * 1.08, w, 0.99, 0.14)
  softPanel(0xf1ebdc, x, 0.733, z + j * 0.68, w * 0.71, 0.17, 0.49, 0.021 * j, true)
  softPanel(color, x, 0.698, z - j * 0.39, w, 0.14, 1.39)
  softPanel(ivory, x, 0.78, z + j * 0.121, w, 0.04, 0.33)
}
function apartment(f, x, j, office) {
  const l = x - 4.72,
    r = x + 4.72
  wallWithDoors(f, l, r, j * 1.55, [[x, 1.17]])
  lamp(f, x, j * 4.3, 1.73, 0.47)
  if (office) {
    zone(f, x, -6.92, 9.4, 10.69, '公寓服务部')
    desk(f, x, -8, 4.1, true)
    planter(f, x + 3.26, -9.2)
    sign('教师公寓服务部', x, 2.04, -11.85, 4.24, 0.67, 0)
    return
  }
  zone(f, x, j * 4.48, 9.42, 5.68, '客厅')
  zone(f, x, j * 9.62, 9.42, 5.32, '卧室')
  partition(f, 0x577b71, x - 3.83, 4.12 * j, 1, 2.87, 0.49)
  box(0x496969, x - 4.28, 0.728, 4.12 * j, 0.21, 0.82, 2.88)
  box(0xc6d3b8, x - 4.09, 0.858, 4.74 * j, 0.21, 0.47, 0.73)
  partition(f, oak, x + 3.52, 4.04 * j, 1.58, 1.84, 0.74)
  box(ivory, x + 3.52, 0.764, j * 4.07, 0.39, 0.044, 0.29)
  partition(f, ivory, x, 9.69 * j, 0.19, 5.43)
  wallWithDoors(f, l, r, 7 * j, [
    [x - 2.18, 1.01],
    [x + 2.18, 1.01],
  ])
  for (let s of [-1, 1]) {
    bed(f, x + 3.18 * s, 10.47 * j, j, 1.69, sheets[f.i % 3])
    lamp(f, x + 2.27 * s, j * 9.56, 1.02, 0.44)
    partition(f, oak, x + 0.66 * s, 10.95 * j, 0.97, 1.77, 2.13)
  }
}
function staffSlab(p, f) {
  const [s] = p.stairs,
    k = 11.375
  const slab = (l, r, a, b) =>
    mesh(slabBox, 0xe4cbaa, (l + r) / 2, -0.106, (a + b) / 2, r - l, 0.212, b - a)
  slab(-p.w, -k, -p.d, p.d)
  slab(k, p.w, -p.d, p.d)
  if (f.i) {
    slab(-k, s.x - s.half, -4.16, 4.16)
    slab(s.x + s.half, k, -4.16, 4.16)
    slab(s.x - s.half, s.x + s.half, -4.16, s.z)
    slab(s.x - s.half, s.x + s.half, s.z + s.depth, 4.16)
  } else slab(-k, k, -4.16, 4.16)
}

// Only the two-bedroom arrangement and service function are documented.
// Use a compact pair of apartments on each side of the original H plan.
export function staffUnits(label, n) {
  const p = buildingPlan(0, 0, 41.65, 25.1, label, [0.14, 3.32, 6.5, 9.68, 12.86, 16.04], 19.45)
  p.openRoof = true
  p.contains = (x, z, pad) => abs(x) >= 11.375 - pad || abs(z) <= 4.16 + pad
  p.outline = (c) => {
    c.rect(-p.w, -p.d, 9.45, 25.1)
    c.rect(-11.375, -4.16, 22.75, 8.32)
    c.rect(11.375, -p.d, 9.45, 25.1)
  }
  p.portals = [
    [0, -4.16, pi],
    [0, 4.16, 0],
  ]
  stairsFor(p, [stair(-6.43, -1.42, 1, 3.01, 2.27)])
  buildFloors(p, (f) => {
    f.name = '电梯间'
    floorPlate(p, f, wall, ivory, staffSlab)
    placement.interior = false
    for (const s of [-1, 1]) {
      const x = 16.1 * s
      partition(f, wall, (p.w - 0.15) * s, 0, 0.3, 25.1)
      wallWithDoors(f, -11.4, 11.4, 4.026 * s, f.i ? [] : [[0, 1.8]], wall)
      for (const j of [-1, 1]) {
        partition(f, wall, 11.489 * s, 8.36 * j, 0.228, 8.43)
        partition(f, wall, x, 12.39 * j, 9.45, 0.32)
        apartment(f, x, j, n === 1 && !f.i && j < 0 && s < 0)
      }
    }
    placement.interior = true
    liftDoors(p, f, 6.28, 0.29, -1)
    lamp(f, 0, 0, 2.19, 0.57)
    sign('楼梯  ' + (f.i + 1) + 'F', -6.43, 2.56, -1.67, 3.31, 0.43, pi)
  })
  if (n === 1) viewpoint(p, '格致园服务部', -16.1, -5.2, 167)
  else viewpoint(p, '格致园客厅', 16.1, 3.3, -39, 3)
}

const inner = 13.45,
  gallery = 17.84
function guestSlab(p, f) {
  const slab = (l, r, a, b) =>
    mesh(slabBox, 0xe9cba9, (l + r) / 2, -0.107, (a + b) / 2, r - l, 0.214, abs(b - a))
  for (const j of [-1, 1]) {
    slab(-65, 65, inner * j, gallery * j)
    let start = -65
    if (f.i)
      for (const s of p.stairs.filter((s) => s.dir === j)) {
        slab(start, s.x - s.half, gallery * j, p.d * j)
        slab(s.x - s.half, s.x + s.half, (gallery + s.depth) * j, p.d * j)
        start = s.x + s.half
      }
    slab(start, 65, gallery * j, p.d * j)
  }
  if (f.i < 2) slab(11.5, 26.5, -inner, inner)
}

function guestRoom(f, x, j, index) {
  const double = index % 3 !== 0
  const z = j * 23.14
  zone(f, x, z, 6.42, 10.63, double ? '双人房' : '单人房')
  partition(f, oak, x - 2.48, j * 19.84, 1.11, 2.39, 2.23)
  box(iron, x - 1.88, 1.09, j * 19.45, 0.056, 0.29, 0.043)
  bed(f, x - 2.02, j * 23.68, j, double ? 1.18 : 1.64, sheets[(index + f.i) % 3])
  if (double) bed(f, x + 2.02, 23.68 * j, j, 1.18, sheets[(index + f.i) % 3])
  else {
    partition(f, jade, x + 2.48, j * 23.12, 0.98, 2.47, 0.51)
    box(jade, x + 2.86, 0.74, j * 23.12, 0.25, 0.79, 2.47)
  }
  desk(f, x + 1.67, j * 26.74, 1.69)
  lamp(f, x, j * 22.32, 0.43, 2.65)
  windowLight(0x809ea1, x, 1.71, j * 28.109, 4.94, 1.79, 0.12)
  box(ivory, x, 1.71, j * 28.02, 0.092, 1.79, 0.12)
}
function lobby(f) {
  partition(f, wall, 11.67, 0, 0.34, 2 * inner)
  if (f.i) partition(f, wall, 26.33, 0, 0.34, 2 * inner)
  else for (let j of [-1, 1]) partition(f, wall, 26.33, j * 7.86, 0.34, 11.18)
  partition(f, oak, 14.2, 0, 1.61, 8.57, 1.01)
  box(ivory, 14.2, 1.07, 0, 1.76, 0.129, 8.72)
  sign('格 致 园', 11.92, 2.11, 0, 5.39, 0.96, pi / 2)
  for (let j of [-1, 1]) {
    lamp(f, 19, j * 7.18, 3.41, 0.81)
    planter(f, 13.93, j * 6.76)
    partition(f, 0x5a8579, 24.77, 7.91 * j, 1.13, 5.15, 0.57)
    box(jade, 25.19, 0.83, 7.91 * j, 0.317, 0.75, 5.16)
  }
  zone(f, 19, 0, 14.93, 2 * inner, f.i ? '连廊' : '接待厅')
}

// Pink parallel wings and the recessed entrance by the circular pool.
// Both galleries meet in the lobby on 1F and the gallery above it on 2F.
export function guestHouse() {
  const p = buildingPlan(
    0,
    0,
    130,
    57.1,
    '格致园 3 号',
    [0.14, 3.97, 7.32, 10.67, 14.02, 17.37, 20.72],
    24.04,
  )
  p.openRoof = true
  p.portals = [[26.5, 0, pi / 2]]
  p.contains = (x, z, r) => abs(z) >= inner - r || abs(x - 19) <= 7.5 + r
  p.outline = (c) => {
    c.rect(-65, -p.d, 130, 15.1)
    c.rect(-65, inner, 130, 15.1)
    c.rect(11.5, -inner, 15, 2 * inner)
  }
  const centres = [-52, 13]
  stairsFor(
    p,
    [-1, 1].flatMap((j) => centres.map((x) => stair(x, j * gallery, j, 3.44, 2.44))),
  )
  buildFloors(p, (f) => {
    floorPlate(p, f, wall, ivory, guestSlab)
    f.name = '客房走廊'
    placement.interior = false
    if (f.i < 2) lobby(f)
    for (const j of [-1, 1]) {
      const z = j * 23.13
      for (const k of [-1, 1]) partition(f, wall, k * 64.81, j * 21, 0.38, 15.1)
      partition(f, wall, 0, j * 28.37, 130, 0.32)
      wallWithDoors(f, -65, 65, j * 13.63, f.i < 2 ? [[19, 2.88]] : [], wall, 3.02)
      const gaps = []
      for (let i = -10; i <= 10; i++) {
        const x = i * 6.5
        if (i < 10) partition(f, ivory, x + 3.25, z, 0.168, 10.46)
        if (abs(i) === 10 || centres.includes(x)) continue
        gaps.push([x, 1.13])
        if (x === 39 && j === -1) continue
        placement.interior = true
        guestRoom(f, x, j, i + 10)
        placement.interior = false
      }
      wallWithDoors(
        f,
        -65,
        65,
        j * gallery,
        [...gaps, ...centres.map((x) => [x, 2.49])].sort((a, b) => a[0] - b[0]),
      )
      for (let i = -5; i <= 5; i++) lamp(f, 11.42 * i, j * 15.66, 3.06, 0.58)
      for (const x of centres) sign(f.i + 1 + 'F   楼梯', x, 2.67, 17.59 * j, 3.24, 0.51, j > 0 ? pi : 0)
    }
    liftDoors(p, f, 39, -19.47)
  })
  viewpoint(p, '格致园接待厅', 23.88, 0.3, -96)
  viewpoint(p, '格致园双人房', 19.5, 20.17, 5, 5)
}
