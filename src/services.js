import { pi, abs, box, sign, steel, placement } from './engine.js'
import { buildingPlan, buildFloors, partition, zone, barrier, viewpoint } from './indoorPlan.js'
import {
  desk,
  floorPlate,
  lamp,
  planter,
  liftDoors,
  stair,
  stairsFor,
  shelf,
  wallWithDoors,
  jade,
  ivory,
  oak,
  iron,
} from './indoorKit.js'

// Keep the six shop signs on the old street. The public service guide
// locates these facilities around Mingde 6, not an exact order of tenants.
function outlet(f, x, name, color, index) {
  zone(f, x, -7, 14.4, 10, name)
  for (const j of [-1, 1]) {
    const X = x + 3.51 * j
    lamp(f, X, -7, 2.88, 0.64)
    if (index === 0) {
      for (const z of [-9.21, -4.02]) {
        barrier(f, X, z, 4.19, 0.98, 2.21)
        box(iron, X, 1.11, z, 4.18, 2.22, 0.86)
        for (let k = -2; k <= 2; k++)
          for (let m = 0; m < 4; m++) {
            const a = X + k * 0.812,
              h = 0.32 + m * 0.53
            box(m === 3 ? color : 0x94c0cf, a, h, z, 0.773, 0.498, 0.91)
            box(ivory, a - 0.26, h, z - 0.47, 0.16, 0.097, 0.035)
          }
      }
    } else if (index === 1 || index === 4) {
      for (let k = 0; k < 3; k++) shelf(f, X, -10 + k * 3, 3.68, index === 1 ? 4 : 5, 2 + index + k + j)
    } else if (index === 2) {
      for (const z of [-9.48, -4.77]) {
        partition(f, steel, X, z, 4, 0.86, 0.99)
        box(0xb4d0cc, X, 1.03, z, 4.07, 0.1, 0.93)
        for (let k = -3; k <= 3; k++) {
          const a = X + 0.51 * k
          for (const s of [-1, 1]) box(iron, a + s * 0.1, 1.119, z, 0.16, 0.057, 0.124)
          box(color, a, 1.13, z, 0.26, 0.021, 0.026)
        }
      }
    } else if (index === 3) {
      desk(f, X, -9.27, 3.36, true)
      partition(f, 0xe4ddd3, X, -4.77, 1.84, 1.23, 1.18)
      box(iron, X, 1.23, -4.77, 1.86, 0.14, 1.23)
      box(0xf9f6ea, X, 1.36, -4.76, 1.36, 0.19, 0.97)
      box(0x465966, X, 0.97, -5.41, 0.98, 0.27, 0.06)
    } else if (j < 0) {
      for (let k = 0; k < 2; k++) desk(f, X, -9.28 + k * 4.61, 2.82, false, true)
    } else {
      partition(f, color, X, -7, 1.64, 6.54, 1)
      box(oak, X, 1.05, -7, 1.84, 0.13, 6.7)
      box(iron, X, 1.39, -8.73, 0.86, 0.68, 1.18)
      for (let k = 0; k < 5; k++) box(ivory, X - 0.24, 1.23, -7 + k * 0.41, 0.19, 0.28, 0.21)
      sign('咖 啡', X + 2.8, 1.96, -7, 4.7, 1.64, -pi / 2, '#283f6c')
    }
  }
  sign(name, x, 2.66, -1.92, 3.17, 0.49, 0, '#254443')
}
export function centreRooms(row) {
  const p = buildingPlan(0, 0, 90, 24, '明德园 6 号', [0.14, 3.92, 8.08], 12.26)
  stairsFor(p, [stair(-27.35, 3.34), stair(27.35, 3.34)])
  const gaps = row.map((_, i) => [-36 + i * 14.4, 1.15])
  p.entries = gaps.map(([x, half]) => ({ side: -1, x, half, length: 0.47, height: () => 0.14 }))
  p.portals = [...gaps.map(([x]) => [x, -12, pi]), [-45, 0, -pi / 2]]
  buildFloors(p, (f) => {
    floorPlate(p, f, 0xe7d5ba)
    f.name = ['商店内廊', '社团活动区', '学生活动中心'][f.i]
    placement.interior = false
    partition(f, ivory, 0, 11.81, 90, 0.37)
    partition(f, ivory, 44.81, 0, 0.38, 24)
    if (f.i) partition(f, ivory, -44.81, 0, 0.38, 24)
    else for (const j of [-1, 1]) partition(f, ivory, -44.81, 6.58 * j, 0.38, 10.85)
    wallWithDoors(f, -45, 45, -11.86, f.i ? [] : gaps)
    wallWithDoors(f, -45, 45, -2.12, gaps)
    placement.interior = true
    liftDoors(p, f, 0, 4.18, -1)
    for (let j of [-1, 1]) {
      sign('楼梯   ' + (f.i + 1) + 'F', j * 27.35, 2.63, 3.29, 4.3, 0.61, pi)
      partition(f, ivory, j * 27.35, 10.65, 5.13, 2.16)
      for (let k = 0; k < 3; k++) {
        const x = j * (7.2 + 14.4 * k)
        lamp(f, x, 0.03, 4.06, 0.39)
        lamp(f, x, 7.61, 3.25, 0.62)
        if (f.i) desk(f, x, 7.48, 4.14, false, true)
        else {
          partition(f, oak, x, 8.61, 5.78, 0.84, 0.47)
          box(jade, x, 0.76, 9.03, 5.78, 0.61, 0.124)
          planter(f, x + 3.52 * j, 9.47, 1.03)
        }
      }
    }
    for (const [i, [x]] of gaps.entries()) {
      if (i) partition(f, ivory, x - 7.2, -7, 0.2, 9.76)
      if (!f.i) outlet(f, x, row[i][0], row[i][1], i)
      else {
        const name = f.i + 1 + '0' + (i + 1) + ' · ' + (i % 2 ? '研讨室' : '活动室')
        zone(f, x, -7, 14.4, 9.8, name)
        sign(name, x, 2.63, -1.93, 3.08, 0.53, 0)
        for (let j of [-1, 1]) {
          lamp(f, x + j * 3.61, -7, 3.1, 0.65)
          desk(f, x + j * 3.61, -7.76, 3.92, i % 2 === 0, true)
          desk(f, x + j * 3.61, -4.68, 3.92, false, true)
        }
        box(i % 2 ? jade : 0xb3c9c4, x, 1.76, -11.66, 7.16, 2.12, 0.14)
      }
    }
  })
  viewpoint(p, '明德园书店', 21.6, -5.41, 171, 1, 0.117)
  viewpoint(p, '明德园内廊', -33, 0, 90, 1, 0.071)
  viewpoint(p, '明德园活动中心', 6.3, 4.97, 86, 3, 0.169)
}

// Clinic plan opens onto the existing courtyard. A west approach below
// the canopy and a second entrance inside the U-shaped court share one lobby.
function clinicSlab(p, f) {
  const [s] = p.stairs
  const slab = (l, r, n, z) => box(0xe0e4d8, (l + r) / 2, -0.106, (n + z) / 2, r - l, 0.212, z - n)
  slab(-p.w, p.w, -p.d, -7.5)
  slab(-p.w, -4.85, -7.5, 7.5)
  if (!f.i) slab(-p.w, p.w, 7.5, p.d)
  else {
    slab(-p.w, p.w, 7.5, s.z)
    slab(-p.w, s.x - s.half, s.z, s.z + s.depth)
    slab(s.x + s.half, p.w, s.z, s.z + s.depth)
    slab(-p.w, p.w, s.z + s.depth, p.d)
  }
}
export function clinicRooms() {
  const p = buildingPlan(-2.45, 0, 32.5, 37, '东校园门诊部', [0.14, 4.14, 8.14], 12.26)
  const w = p.w,
    d = p.d
  p.openRoof = true
  stairsFor(p, [stair(-12.84, 8.51, 1, 3.73)])
  p.portals = [
    [-w, 0, -pi / 2],
    [-4.85, 0, pi / 2],
  ]
  p.contains = (x, z, r) => x <= -4.85 + r || abs(z) >= 7.5 - r
  p.outline = (c) => {
    c.moveTo(-w, -d)
    for (const [x, z] of [
      [w, -d],
      [w, -7.5],
      [-4.85, -7.5],
      [-4.85, 7.5],
      [w, 7.5],
      [w, d],
      [-w, d],
    ])
      c.lineTo(x, z)
    c.closePath()
  }
  buildFloors(p, (f) => {
    f.name = f.i ? '候诊区' : '门诊大厅'
    floorPlate(p, f, 0xe7e2cd, ivory, clinicSlab)
    placement.interior = false
    for (let j of [-1, 1]) {
      partition(f, ivory, 0, j * (d - 0.19), w * 2, 0.38)
      partition(f, ivory, 5.71, j * 7.68, 21.04, 0.36)
      partition(f, ivory, w - 0.19, j * 13, 0.38, 11)
      const gap = f.i ? 0 : 2.11
      partition(f, ivory, -w + 0.19, j * (gap + d) * 0.5, 0.38, d - gap)
      partition(f, ivory, -5.03, j * (gap + 7.5) * 0.5, 0.36, 7.5 - gap)
    }
    placement.interior = true
    liftDoors(p, f, -13.2, -6.27)
    for (let j of [-1, 1]) {
      lamp(f, -9.56, j * 3.74, 3.25, 0.66)
      lamp(f, -8.87, j * 13.67, 0.68, 4.29)
      for (let i = 0; i < 3; i++) {
        const x = -2.61 + 7.21 * i,
          z = 13 * j
        lamp(f, x, z, 2.61, 0.5)
        if (!f.i && j < 0) {
          desk(f, x, z, 3.18, true)
          box(0x6eb0ab, x, 1.76, -18.21, 5.68, 1.77, 0.12)
        } else {
          for (const t of [-1, 1]) {
            partition(f, 0x307d82, x, z + t * 1.98, 4.17, 0.66, 0.52)
            box(steel, x, 0.824, z + t * 2.24, 4.17, 0.65, 0.124)
            for (let k = -2; k <= 2; k++)
              box(0x73b8b1, x + 0.808 * k, 0.83, z + t * 2.23, 0.727, 0.63, 0.18)
          }
        }
      }
      const room = !f.i && j < 0 ? '服务窗口' : '等候区'
      zone(f, 5.12, j * 13, 21.77, 11, room)
      sign(room, -4.69, 2.59, j * 13, 4.06, 0.65, -pi / 2)
    }
    if (!f.i) {
      partition(f, 0x25736d, -12.54, 4.31, 5.72, 1.21, 1.07)
      box(ivory, -12.54, 1.09, 4.31, 5.88, 0.13, 1.39)
      box(iron, -11.78, 1.44, 4.39, 0.79, 0.46, 0.14)
      sign('导 诊', -12.54, 0.58, 3.69, 2.17, 0.56, pi, '#25736d')
      planter(f, -14.91, 6.18)
    }
  })
  viewpoint(p, '门诊大厅', -11.01, 0.11, -21, 1, 0.17)
}
