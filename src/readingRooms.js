import { resident, lifeView } from './campusLife.js'
import { chair } from './furnishings.js'
import { skylight } from './roomLight.js'
import { libraryRoof } from './libraryRoof.js'
import {
  T,
  abs,
  atan2,
  box,
  clamp,
  cos,
  cube,
  cyl,
  hypot,
  mesh,
  pi,
  placement,
  furnitureBlock,
  rod,
  sign,
  sin,
  tau,
} from './engine.js'
import { buildingPlan, buildFloors, barrier, partition, zone, viewpoint } from './indoorPlan.js'
import {
  stair,
  stairsFor,
  stairHeight,
  stairMap,
  floorPlate,
  desk,
  shelf,
  lamp,
  windowLight,
  liftDoors,
  wallWithDoors,
  planter,
  ivory,
  iron,
  oak,
  linen,
} from './indoorKit.js'
import { southHeight, southRear } from './southEntrance.js'
import { inner, outer, start, end, count, span, stepAt } from './libraryRotunda.js'

// BV14a41147aN, 00:38–01:15. The two exterior thresholds set the rise.
// The tread count, radii and the centre of the rotunda are estimates.
const centre = 11.5,
  marble = 0xe6d7c2,
  brass = 0xb98050
function arcHeight(x, z, rise) {
  const theta = atan2(abs(x), z - centre)
  const i = clamp(Math.floor((theta - start) / span) + 1, 0, count)
  return (rise * stepAt(i)) / 36
}
function roundHall(p) {
  const mid = (inner + outer) / 2
  p.extraLandings = [start, end].flatMap(t =>
    [-1, 1].map(side => [side * mid * Math.sin(t), centre + mid * Math.cos(t)]))
  const [base, upper] = p.levels,
    rise = upper - base
  p.entryHeight = (x, z) => (z < -12 ? upper : base)
  p.surface = (x, z, near, i) => {
    const y = stairHeight(p, x, z, near)
    if (y != null || i > 1) return y
    const r = hypot(x, z - centre),
      t = atan2(abs(x), z - centre)
    if (r >= inner && r <= outer && t >= start && t <= end) return base + arcHeight(x, z, rise)
  }
  p.blocked = (x, z, i, foot, eye, pad) => {
    if (i > 1) return false
    const r = hypot(x, z - centre),
      t = atan2(abs(x), z - centre)
    if (t >= start && t <= end) {
      return abs(r - inner) < pad + 0.09 || abs(r - outer) < pad + 0.12
    }
    if (i === 0) return false
    return r < (t < start ? outer : inner) + pad
  }
  p.map = (c, i) => {
    stairMap(p, c, i)
    if (i > 1) return
    if (i === 1) {
      c.fillStyle = '#335b55'
      c.beginPath()
      c.arc(0, centre, inner, 0, tau)
      c.fill()
    }
    for (const side of [-1, 1]) {
      c.save()
      c.translate(0, centre)
      c.scale(side, 1)
      c.lineWidth = outer - inner
      c.strokeStyle = '#dd9737'
      c.beginPath()
      c.arc(0, 0, (outer + inner) / 2, pi / 2 - end, pi / 2 - start)
      c.stroke()
      c.restore()
    }
  }
}
// Slab with the circular void and a separate opening for the other stairs.
function perforatedFloor(p, f) {
  const slab = new T.Shape()
  slab.moveTo(-p.w, -p.d)
  slab.lineTo(p.w, -p.d)
  slab.lineTo(p.w, p.d)
  slab.lineTo(-p.w, p.d)
  slab.closePath()
  const hole = new T.Path()
  hole.absarc(0, -centre, outer, 0, tau, true)
  slab.holes.push(hole)
  const s = p.stairs[0],
    well = new T.Path()
  well.moveTo(s.x - s.half, -s.z)
  well.lineTo(s.x - s.half, -s.z + s.depth)
  well.lineTo(s.x + s.half, -s.z + s.depth)
  well.lineTo(s.x + s.half, -s.z)
  well.closePath()
  slab.holes.push(well)
  const geo = new T.ExtrudeGeometry(slab, { depth: 0.23, bevelEnabled: false, curveSegments: 50 })
  geo.name = 'slab'
  mesh(geo, ivory, 0, -0.23, 0, 1, 1, 1, 0, -pi / 2)
}
function wedge(r, R, angle) {
  const outline = new T.Shape()
  for (const [a, b] of [
    [r, -1],
    [R, -1],
    [R, 1],
    [r, 1],
  ]) {
    const x = b * a * sin(angle / 2),
      y = -a * cos(angle / 2)
    if (a === r && b === -1) outline.moveTo(x, y)
    else outline.lineTo(x, y)
  }
  outline.closePath()
  return new T.ExtrudeGeometry(outline, { depth: 1, bevelEnabled: false })
}
const polar = (r, a, h) => [r * sin(a), h, centre + r * cos(a)]
function rotunda(f) {
  const rise = f.height
  const stairGeo = wedge(inner, outer, span + 0.0002)
  const railVerts = []
  function glass(a, b) {
    const c = [...a],
      d = [...b]
    c[1] -= 0.9
    d[1] -= 0.9
    railVerts.push(...a, ...b, ...c, ...c, ...b, ...d)
  }
  function railing(radius, a, b, h, H, post) {
    const A = polar(radius, a, h + 1.03),
      B = polar(radius, b, H + 1.03)
    glass(A, B)
    rod(0x778683, A, B, 0.055)
    if (post) rod(0x78868a, polar(radius, a, h), A, 0.046)
  }
  const landingStep = (pi - end) / 28
  const landing = wedge(inner, outer + 0.05, landingStep + 0.0002)
  for (const j of [-1, 1]) {
    for (let k = 0; k < count; k++) {
      const a = j * (start + span * k),
        b = a + j * span,
        m = (a + b) / 2
      const y = (stepAt(k + 1) * rise) / 36
      mesh(stairGeo, marble, 0, 0, centre, 1, 1, y, m, -pi / 2)
      rod(ivory, polar(inner, a, y), polar(outer, a, y), 0.026, null, cube)
      box(0xe1cfb7, ...polar(outer, m, rise / 2), 0.52, rise, 0.18, m)
      railing(inner, a, b, (stepAt(k) * rise) / 36, y, k % 4 === 0)
      if (k % 7 === 0) {
        box(0x978a72, ...polar(outer - 0.105, m, y + (rise - y) * 0.61), 0.87, 0.24, 0.05, m)
      }
    }
    for (let k = 0; k < 28; k++) {
      const a = j * (end + k * landingStep),
        b = a + j * landingStep
      mesh(landing, marble, 0, rise - 0.26, centre, 1, 1, 0.26, (a + b) / 2, -pi / 2)
      railing(inner, a, b, rise, rise, k % 4 === 0)
    }
    for (let k = 0; k < 18; k++)
      railing(outer, (j * k * start) / 18, (j * (k + 1) * start) / 18, rise, rise, k % 3 === 0)
    // Temporary display boards stand just inside the curved inner stringers.
    for (let k = 0; k < 10; k++) {
      const a = j * (1 + k * 0.113)
      box(iron, ...polar(9.8, a, 1.13), 1.07, 2.25, 0.1, a)
      box(0xb73829, ...polar(9.73, a, 1.12), 1, 2.14, 0.07, a)
      box(ivory, ...polar(9.68, a, 1.79), 0.74, 0.13, 0.03, a)
      box(k % 3 === 0 ? 0xd8a557 : 0xe9d8be, ...polar(9.68, a, 1.32), 0.76, 0.55, 0.03, a)
      box(0xf2ceb5, ...polar(9.68, a, 0.72), 0.73, 0.49, 0.03, a)
    }
  }
  const panels = new T.BufferGeometry()
  panels.setAttribute('position', new T.Float32BufferAttribute(railVerts, 3))
  panels.computeVertexNormals()
  mesh(
    panels,
    new T.MeshPhongMaterial({
      color: 0x94cbc5,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    0,
    0,
    0,
    1,
    1,
    1,
  )
  // Dark inlaid rings, concentric book islands and triangular roof lights.
  for (const r of [3.35, 8.35]) {
    const band = new T.RingGeometry(r, r + 0.14, 96)
    mesh(band, 0x594d44, 0, 0.013, centre, 1, 1, 1, 0, -pi / 2)
  }
  for (const j of [-1, 1])
    for (const t of [-1, 0, 1]) {
      const x = j * (t === 0 ? 5.3 : 3.24),
        z = centre + t * 4.47
      barrier(f, x, z, 2.46, 1.47, 1.25)
      box(iron, x, 0.24, z, 2.24, 0.46, 1.36)
      for (let i = 0; i < 2; i++) {
        const y = i * 0.36 + 0.48
        box(0x824934, x, y, z, 2.44 - 0.65 * i, 0.085, 1.49 - 0.53 * i)
        for (let k = -5; k <= 5; k++)
          box(
            [0x39535c, 0xeee1bc, 0x9b4c3d, 0xb58d55][(k + 5 + i) % 4],
            x + 0.125 * k,
            y + 0.18,
            z,
            0.116,
            0.29 + 0.02 * (k % 3),
            0.45,
          )
      }
    }
  const lid = rise + 4.04
  for (let k = 0; k < 48; k++) {
    const a = (k * tau) / 48
    box(0xf1efe6, ...polar(13.1, a, lid - 0.34), 1.76, 0.64, 0.48, a)
    if (k % 2 === 0) box(iron, ...polar(12.86, a, lid - 0.28), 1.36, 0.32, 0.06, a)
    if (k % 6 === 3) {
      const [x, , z] = polar(15.2, a, 0)
      cyl(ivory, x, lid / 2, z, 0.49, lid)
      for (const foot of [0, rise]) {
        cyl(0x8a7762, x, foot + 0.115, z, 0.53, 0.23)
        cyl(0xb6a38f, x, foot + 0.26, z, 0.53, 0.063)
      }
      barrier(f, x, z, 0.98, 0.98)
    }
  }
  mesh(skylight, 0xb9dce1, 0, lid - 0.075, centre, 13.3, 0.1, 13.3)
  for (let r = 0; r < 5; r++)
    for (let i = 0; i < 24; i++) {
      const a = ((i + r * 0.5) * tau) / 24
      const A = polar(2.64 * r, a, lid - 0.2)
      if (r > 0) rod(ivory, A, polar(2.64 * r, a + tau / 24, lid - 0.2), 0.083)
      for (const j of [-1, 1]) rod(ivory, A, polar(2.64 * (r + 1), a + (j * pi) / 24, lid - 0.2), 0.075)
    }
}

const departments = [
  ['法学馆', '综合阅览'],
  ['中文现刊', '参考工具书'],
  ['中文图书', '中文图书'],
  ['外文图书', '中文图书'],
  ['喜乐斯专藏', '现刊阅览'],
  ['港澳台文献', '特藏文献'],
]
function studyHall(f, j) {
  const room = departments[Math.min(f.i, 5)][j < 0 ? 0 : 1]
  const north = f.i === 0 ? -11 : -34
  zone(f, 31 * j, (north + 34) / 2, 22, 34 - north, room)
  sign(room, 22 * j, 2.26, 6, 3.66, 0.61, (-j * pi) / 2)
  for (let z = north + 4; z < 34; z += 8.4) {
    box(iron, 31 * j, 0.009, z - 3.39, 22, 0.018, 0.116)
    for (const s of [22, 29.3, 35.16, 41.6]) box(0x584e47, s * j, 0.011, z, 0.095, 0.021, 8.4)
    for (const k of [24, 32, 39]) lamp(f, k * j, z, 2.65, 1.29)
    windowLight(0x9cb6b1, 42.44 * j, 2.22, z, 0.19, 2.7, 7.43)
    for (const dz of [-2.64, 0, 2.64]) box(ivory, 42.28 * j, 2.22, z + dz, 0.2, 2.7, 0.11)
    cyl(ivory, 21.4 * j, (f.height - 0.23) / 2, z, 0.47, f.height - 0.23)
    barrier(f, 21.4 * j, z, 0.93, 0.93)
    if (f.i===3) placement.chapter='overflow'
    const row = Math.round((z - north - 4) / 8.4) + f.i
    for (const dz of [-1.6, 1.65]) {
      if (f.i === 1 || (f.i === 0 && j === 1) || (f.i === 2 && z < 0)) {
        desk(f, 26.5 * j, z + dz, 4, false, true)
        desk(f, 32 * j, z + dz, 4, f.i === 2, true)
        const side = row % 2 ? 1 : -1
        resident('read', 26.5 * j + side * 1.04, z + dz + side * 0.895, side > 0 ? pi : 0)
        if (row % 3 || dz > 0)
          resident(f.i === 2 ? 'search' : 'read', 32 * j - side * 1.04, z + dz - side * 0.895, side > 0 ? 0 : pi)
      } else {
        shelf(f, 26 * j, z + dz, 5.3, 5, f.i)
        shelf(f, 32 * j, z + dz, 5.3, 5, f.i + 3)
        if (dz < 0 && row % 3 !== 2) resident('shelf', (row % 3 ? 26 : 32) * j, z - 0.68, pi)
      }
    }
    if (f.i === 1) planter(f, 29.28 * j, z, 1.05)
    const X = j * 38.36
    if (f.i === 2 || f.i === 4) {
      if(f.i===2)placement.chapter=2
      barrier(f, X, z, 2.82, 2.08, 1.05)
      cyl(oak, X, 0.794, z, 1.04, 0.081)
      cyl(iron, X, 0.38, z, 0.134, 0.78)
      for (const k of [-1, 1]) {
        chair(X + k * 1.22, 0, z, (k * pi) / 2, oak, iron)
      }
      placement.chapter=0
      shelf(f, X, z + 3, 4.01, 2)
      if (row % 2) resident('read', X + j * 1.22, z, -j * pi / 2, { desk: 0.835 })
    } else {
      desk(f, X, z, 3.66, false, true)
      if (row % 3) resident('read', X + 0.952, z + 0.895, pi)
    }
    if (f.i===3) placement.chapter=0
  }
}
function service(f) {
  lifeView('图书馆借还台', -7.8, -18.68, 0, 2, 0.054)
  for (const j of [-1, 1]) {
    resident('desk', 7.8 * j, -15.39, pi, {
      name: j < 0 ? '方老师' : '吴老师', look: j < 0 ? 8 : 9,
      lines: j > 0 ? ['需要帮忙吗？从右边可以坐电梯上楼。', '两边的阅览区都能自习。'] : undefined,
    })
    resident('phone', 11.13 * j, -17.98, 0)
    resident('walk', j * 16.31, -24.2, 0, { walk: 12.4 })
    for (let k = 0; k < 4; k++) {
      const x = j * (2.2 + k * 3.65)
      partition(f, 0x8c9d9d, x, -28.2, 0.42, 1.69, 1.02)
      box(iron, x, 1.029, -28.2, 0.44, 0.11, 1.68)
      box(0xb0fc93, x, 1.106, -28.67, 0.26, 0.061, 0.26)
    }
    planter(f, 15.89 * j, -27.9, 1.32)
    lamp(f, 6 * j, -28, 8)
    partition(f, 0x985836, 9.3 * j, -16.6, 10.3, 1.51, 1.06)
    box(linen, 9.3 * j, 1.09, -16.6, 10.61, 0.08, 1.7)
    box(0xe2b86e, 9.3 * j, 0.7, -17.37, 9.6, 0.1, 0.07)
    sign(j === -1 ? '借还服务' : '咨询服务', 9.3 * j, 0.67, -17.43, 3.55, 0.59, pi, '#7b3d24')
    for (let i = -1; i <= 1; i++) {
      box(iron, 9.3 * j + 3 * i, 1.47, -16.45, 0.79, 0.6, 0.1)
      box(0x4a6674, 9.3 * j + 3 * i, 1.47, -16.39, 0.74, 0.52, 0.042)
    }
    sign(j === 1 ? '电梯  →' : '←  楼梯', j * 9, 3.33, -11.5, 4.6, 0.71, pi)
  }
  sign('北门  ↑', 0, 3.11, -30.44, 4, 0.57, 0)
  sign('南门  ↓  一楼', 0, 3.05, -8.4, 5.4, 0.61, pi)
}
export function readingRooms(north) {
  const levels = [southHeight(southRear), north, ...[1, 2, 3, 4, 5, 6].map((i) => north + i * 4.56)]
  const p = buildingPlan(0, (southRear + 3) / 2, 94, southRear - 3, '图书馆', levels, libraryRoof.height)
  // Keep walls below the slab, and index the full roof separately from the rooms.
  p.floors.at(-1).wallHeight = p.floors.at(-1).height - libraryRoof.thickness
  p.portals = [
    [0, -p.d, pi],
    [-7.81, p.d, 0],
    [7.81, p.d, 0],
  ]
  stairsFor(p, [stair(-17.9, -3, -1, 4.48)])
  const z = (libraryRoof.north + libraryRoof.south) / 2
  p.customRoof = {
    x: p.x,
    z,
    c: p.c,
    s: p.s,
    w: libraryRoof.halfWidth,
    d: (libraryRoof.south - libraryRoof.north) / 2,
    h: p.h,
    stairs: p.stairs.map((s) => ({ ...s, z: s.z + p.z - z })),
  }
  roundHall(p)
  buildFloors(p, (f) => {
    floorPlate(p, f, 0xe5dccc, ivory, f.i === 1 ? perforatedFloor : null)
    f.name = ['中庭', '借阅大厅', '图书阅览', '图书阅览', '专藏阅览', '特藏阅览', '书库', '书库'][f.i]
    placement.interior = false
    for (const side of [-1, 1]) {
      partition(f, ivory, 44.76 * side, 0, 4.32, 71)
      box(0x714934, 42.55 * side, 0.164, 0, 0.2, 0.328, 71)
    }
    if (f.i === 0) {
      partition(f, marble, 0, -23.4, 86, 23.4)
      wallWithDoors(
        f,
        -43,
        43,
        p.d - 0.12,
        [
          [-7.81, 1.16],
          [7.81, 1.16],
        ],
        marble,
        3.29,
      )
      for (const j of [-1, 1]) sign('南门  ↑', j * 7.81, 2.94, p.d - 0.34, 2.21, 0.47, pi)
      rotunda(f)
      for (let k = 0; k < 40; k++)
        box(0x554943, ...polar(7.39, (k * tau) / 40, 0.014), 0.77, 0.024, 0.12, (k * tau) / 40)
      for (const j of [-1, 1]) {
        planter(f, 5.48 * j, 30.2, 2.8)
        for (const k of [3.3, 8.99]) box(iron, k * j, 0.01, 28.9, 0.12, 0.021, 12.8)
        for (const k of [26, 31.6]) lamp(f, j * 6.74, k, 2.48, 1.1)
      }
    } else {
      partition(f, ivory, 0, p.d - 0.14, 86, 0.28)
      wallWithDoors(
        f,
        -43,
        43,
        -p.d + 0.32,
        f.i === 1
          ? [
              [-7.64, 1.05],
              [0, 1.05],
              [7.64, 1.05],
            ]
          : [],
        ivory,
        2.76,
      )
    }
    liftDoors(p, f, 17.68, -7.2)
    for (const j of [-1, 1]) {
      if (f.i !== 1) box(0x604940, j * 19, 0.01, 0, 0.11, 0.019, 70)
      if (f.i === 1)
        for (let k = 0; k < 4; k++) {
          const a = (j * (k + 0.5) * pi) / 4
          const [x, , z] = polar(15.2, a, 0)
          barrier(f, x, z, 0.98, 0.98)
        }
    }
    placement.interior = true
    for (const side of [-1, 1]) {
      studyHall(f, side)
      for (let i = 0; i < 7; i++) lamp(f, 17 * side, -26 + i * 9.4, 2.91, 0.79)
    }
    if (f.i === 1) service(f)
    if (!f.i) {
      resident('walk', -3.9, 19, 0, { walk: 9.9 })
      resident('talk', 3.8, 23.03, 1.08)
      resident('phone', 4.92, 23.6, -2.01)
    }
    if (f.i > 1) {
      let ordinal=0
      for (let z = -26; z < 32; z += 8.9) {
        for (const j of [-1, 1]) {
          const x = j * 8.5
          lamp(f, x, z, 5.2, 1.2)
          // Interleave the two aisles and spread the ten possible rows across the hall.
          const rank = (ordinal++ * 5) % 14 + 1
          if (f.i===3) placement.chapter='1:'+rank
          desk(f, x, z - 2, 5.4, f.i === 2, true)
          if (rank % 3) resident(f.i === 2 ? 'search' : 'read', x + 1.404, z - 1.105, pi)
          if (f.i===3) placement.chapter='0:'+rank
          shelf(f, x, z + 2, 5.4, 3, f.i)
          if (f.i===3) {
            if(rank<=10){
              placement.chapter='plant:'+rank
              planter(f, j*13, z, 1.1)
              furnitureBlock(f.walls.at(-1))
            }
            placement.chapter=0
          }
        }
      }
      sign(f.i + 1 + 'F   ' + f.name, 0, 2.22, p.d - 0.32, 6, 0.81, pi)
    }
  })
  viewpoint(p, '图书馆中庭', 0, 29.7, 180, 1, 0.17)
  viewpoint(p, '图书馆北门入馆', -7.64, -32.85, 0, 2)
  viewpoint(p, '图书馆弧梯', 7.1, 23.5, 145)
  viewpoint(p, '图书馆回廊', 1, -3.46, 0, 2, -0.09)
  viewpoint(p, '图书馆阅览区', 22.96, -30.67, 23, 2)
  viewpoint(p, '图书馆书库', 23.07, -19, 34, 4)
  viewpoint(p, '图书馆电梯', 17.68, -5.21, 180, 2)
  return p
}
