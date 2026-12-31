import { resident, lifeView } from './campusLife.js'
import { slabBox } from './roomLight.js'
import { chair, softPanel, notebook, tumbler } from './furnishings.js'
import { T, cyl, abs, box, pi, placement, sign, steel, mesh, rod, cube } from './engine.js'
import { buildingPlan, buildFloors, partition, barrier, lintel, zone, viewpoint } from './indoorPlan.js'
import {
  stair,
  stairsFor,
  floorPlate,
  desk,
  lamp,
  windowLight,
  wallWithDoors,
  shelf,
  iron,
  ivory,
  jade,
  oak,
} from './indoorKit.js'

const levels = [0.125, 3.58, 6.58, 9.58, 12.58, 15.58, 18.58]
const rooms = levels.slice(1)
const birch = 0xe0bd8b,
  paint = 0x52878b,
  tile = 0xf1d6b0
const chairOffset = 0.575
const corridor = 4.72,
  rail = 2.22,
  balcony = 11.26
const blankets = [0x859fba, 0x6fa69b, 0x976b6d, 0xd59c6b, 0x6889a6]

// Four beds in two facing rows. Keep the walkable strip aligned with the
// sliding balcony door in the Mingde tour, BV1cv411N7WT 00:07–00:28.
function loft(X, z, j, cloth) {
  box(birch, X, 1.72, z, 0.97, 0.17, 2.1)
  softPanel(0xe5ddd1, X, 1.865, z, 0.942, 0.137, 2.016)
  softPanel(cloth, X, 1.962, z - 0.291, 0.951, 0.108, 1.374)
  softPanel(0xf1eee3, X, 1.992, z + 0.699, 0.686, 0.159, 0.416, 0.024 * j, true)
  softPanel(cloth, X, 2.074, z - 0.59, 0.923, 0.128, 0.643, 0.019 * j)
  softPanel(0xcac8b7, X, 2.107, z - 0.351, 0.923, 0.054, 0.147)
  box(birch, X, 0.74, z, 0.86, 0.087, 1.79)
  box(0xb08c62, X + j * 0.31, 1.13, z, 0.18, 0.68, 1.79)
  box(oak, X, 0.43, z + 0.67, 0.84, 0.65, 0.44)
  chair(X - j * chairOffset, 0, z, (-j * pi) / 2, 0x986e50, steel, false, 0.89, 0.82)
  box(0x76533a, X + j * 0.203, 1.096, z, 0.386, 0.028, 1.743)
  for (let i = 0; i < 4; i++) {
    box(
      [0x385c5d, 0xc69761, 0x6d4f3d, 0x708694][i],
      X + j * 0.141,
      1.231,
      z - 0.58 + i * 0.065,
      0.184,
      0.24 + (i % 2) * 0.037,
      0.055,
    )
  }
  notebook(X - j * 0.089, 0.787, z - 0.292, j * 0.47, cloth)
  if (j > 0) tumbler(X - j * 0.031, 0.789, z + 0.193)
  else {
    box(0x454849, X + j * 0.148, 0.817, z + 0.156, 0.318, 0.02, 0.45)
    mesh(cube, 0x33383c, X + j * 0.24, 0.951, z + 0.156, 0.026, 0.273, 0.422, 0, 0, -j * 0.14)
    mesh(cube, 0x829aa2, X + j * 0.223, 0.952, z + 0.156, 0.009, 0.243, 0.392, 0, 0, -j * 0.14)
  }
  for (const s of [-1, 1]) box(steel, X - j * 0.45, 0.99, z + s * 1.02, 0.059, 1.96, 0.064)
  box(steel, X - j * 0.46, 2.06, z, 0.048, 0.066, 1.98)
  for (let k = 0; k < 5; k++) box(steel, X - j * 0.48, 0.26 + k * 0.327, z - 0.79, 0.061, 0.052, 0.42)
  box(steel, X - j * 0.47, 0.88, z - 0.58, 0.069, 1.74, 0.067)
}

function bedroom(f, x, w, j, index, single) {
  zone(f, x, j * 8.13, w, 6.62, '四人间')
  zone(f, x, j * 12.46, w, 2.28, '阳台')
  lamp(f, x, j * 7.81, 0.33, 2.28)
  for (const side of [-1, 1]) {
    const X = x + side * (w / 2 - 0.65)
    barrier(f, X, j * 8.03, 1.21, 6.12, 2.18)
    box(birch, X, 1.08, j * 5.56, 0.94, 2.15, 1.12)
    box(oak, X - side * 0.49, 1.1, j * 5.59, 0.054, 2.05, 0.024)
    box(iron, X - side * 0.51, 1.05, j * 5.49, 0.021, 0.21, 0.045)
    for (const k of [0, 1]) {
      placement.chapter = single && (side > 0 || k === 1) ? 1 : 0
      loft(X, j * (7.28 + k * 2.18), side, blankets[(index + side + 1 + k) % blankets.length])
    }
    placement.chapter=0
    const pier = w / 2 - 0.95
    const cx = x + side * (w / 2 - pier / 2)
    for (const z of [corridor, balcony]) {
      const rear = z === balcony
      partition(f, rear ? paint : ivory, cx, j * z, pier, 0.12)
      if (rear) windowLight(0x9dcbcc, cx, 1.49, j * z, pier - 0.12, 1.86, 0.18)
      box(rear ? paint : 0x714f3e, x + side * 0.96, 1.194, j * z, 0.106, 2.39, 0.2)
    }
  }
  // Louver, room plate, recessed hinges and the red-brown door folded
  // out of the walking line. See BV1w54y1B7VS at 00:28–00:36.
  box(0x743e2b, x, 2.36, j * corridor, 2.1, 0.12, 0.2)
  box(0x6b382c, x - 1.01, 1.13, j * 5.43, 0.086, 2.26, 1.34)
  box(steel, x - 0.93, 1.05, j * 5.92, 0.14, 0.064, 0.21)
  box(jade, x + 1.25, 1.75, j * 4.62, 0.39, 0.17, 0.067)
  for (const k of [-1, 1]) {
    box(iron, x + k * 1.41, 2.28, j * 4.63, 0.61, 0.38, 0.09)
    for (let i = 0; i < 3; i++)
      box(0x7e8176, x + k * 1.41, 2.17 + 0.116 * i, j * 4.57, 0.59, 0.038, 0.064)
  }
  // Ceiling fan and wall-mounted unit above the balcony window.
  box(steel, x, 2.6, j * 9.4, 0.068, 0.46, 0.068)
  cyl(iron, x, 2.399, j * 9.4, 0.133, 0.138)
  for (let t = 0; t < 3; t++) {
    const a = (t * 2 * pi) / 3 + 0.23
    box(0xe2ddca, x + Math.sin(a) * 0.37, 2.4, j * 9.4 + Math.cos(a) * 0.37, 0.121, 0.041, 0.6, a)
  }
  box(ivory, x, 2.68, j * corridor, 2.05, 0.54, 0.16)
  box(paint, x, 2.66, j * balcony, 2.07, 0.61, 0.17)
  const basin = x + w / 2 - 0.64
  barrier(f, basin, 12.32 * j, 0.79, 1.42, 1.1)
  box(ivory, basin, 0.48, 12.32 * j, 0.79, 0.91, 1.41)
  box(0xacbab6, basin, 0.95, 12.32 * j, 0.61, 0.045, 0.94)
  box(steel, basin + 0.18, 1.11, 12.32 * j, 0.057, 0.3, 0.065)
  box(0xf2f1de, x, 2.54, j * 10.91, 1.36, 0.43, 0.49)
  box(steel, x, 2.42, j * 10.91, 1.11, 0.061, 0.529)
}

// The open ground floor is mostly bicycle parking. Keep a clear aisle
// through the centre and a reading room at the far end of one wing.
const wheel = new T.TorusGeometry(0.318, 0.033, 5, 16)
function cycleBay(f, x, j) {
  const z = j * 8.2
  barrier(f, x, z, 5.16, 2.05, 1.05)
  box(steel, x, 0.23, z + 0.13, 5.07, 0.12, 0.09)
  for (let k = -2; k <= 2; k++) {
    const X = x + 1.11 * k,
      body = k % 2 ? jade : 0xcea451
    for (let s of [-1, 1]) {
      mesh(wheel, iron, X, 0.23, z + 0.63 * s, 1, 1, 1, pi / 2)
      rod(steel, [X, 0.23, z + 0.63 * s], [X, 0.65, z + 0.37 * s], 0.031, null, cube)
      rod(body, [X, 0.65, z + 0.37 * s], [X, 0.21, z - 0.13], 0.041, null, cube)
    }
    box(body, X, 0.59, z, 0.078, 0.07, 0.81)
    box(iron, X, 0.72, z - 0.37, 0.18, 0.082, 0.23)
    box(iron, X, 0.89, z + 0.417, 0.53, 0.064, 0.07)
    box(steel, X, 0.76, z + 0.398, 0.049, 0.26, 0.05)
  }
}
function sharedRooms(p, f, side, shop, n) {
  const print = p.name.startsWith('至善') && n === 4
  for (const j of [-1, 1]) {
    const z = j * 8.32
    for (const end of [-1, 1]) {
      const culture = j > 0 && end !== side
      const label = culture ? '文化室' : end === side && (j > 0 ? shop : print ? '打印 · 复印' : '')
      const width = p.w - 3.1 - (culture ? 1.55 : 0),
        x = end * (3.1 + width / 2)
      if (!label) {
        cycleBay(f, x, j)
        for (const a of [-1, 1]) partition(f, ivory, x + a * width * 0.32, j * 9.86, 0.47, 0.47)
        lamp(f, x, j * 6, 3.78, 0.37)
        continue
      }
      zone(f, x, z, width, 7.2, label)
      box(tile, x, -0.064, z, width, 0.129, 7.18)
      if (culture) partition(f, ivory, x + end * (width / 2 - 0.11), z, 0.22, 7.19)
      else {
        const entry = j > 0 ? 7.9 : -8
        p.portals.push([p.w * end, entry, (side * pi) / 2])
        for (const k of [-1, 1]) {
          const a = entry + k * 1.12,
            b = z + k * 3.61
          barrier(f, x + end * (width / 2 - 0.11), (a + b) * 0.5, 0.22, abs(a - b))
        }
      }
      partition(f, ivory, x - end * (width / 2 - 0.11), z, 0.22, 7.19)
      partition(f, 0xcfc2ab, x, j * 11.79, width, 0.25)
      wallWithDoors(f, x - width / 2, x + width / 2, corridor * j, [[x, 1.29]])
      sign(label, x, 2.63, j * (corridor - 0.17), 2.46, 0.47, j === -1 ? 0 : pi)
      for (const k of [-1, 1]) {
        const X = x + k * width * 0.259
        lamp(f, X, z, 3.18, 0.63)
        if (culture) {
          desk(f, X, z, 3.7, false, true)
          resident('discuss', X + k * 0.962, z + 0.895, pi)
          resident('discuss', X + k * 0.962, z - 0.895, 0)
          box(jade, X, 1.53, j * 11.65, 4.12, 1.82, 0.142)
          box(ivory, X, 2.61, j * 11.31, 1.44, 0.45, 0.41)
          box(steel, X, 2.51, j * 11.094, 1.21, 0.052, 0.071)
        } else if (j < 0) {
          desk(f, X, j * 10.01, 3.18, true)
          partition(f, ivory, X, j * 5.99, 1.95, 1.24, 1.23)
          box(iron, X, 1.14, j * 6.03, 1.66, 0.19, 1.17)
        } else {
          for (const a of [5.91, 10.47]) shelf(f, X, j * a, width * 0.34, 4, n)
        }
      }
    }
  }
}

// Both galleries span the open well. Keep a stair cut-out in the end bridge.
function housingSlab(p, f) {
  if (!f.i) return
  const s = p.stairs[0],
    k = Math.sign(s.x),
    w = p.w
  const cut = s.z - s.depth
  const a = s.x - s.half,
    b = s.x + s.half
  const slab = (l, r, n, z) => mesh(slabBox, tile, (l + r) / 2, -0.106, (n + z) / 2, r - l, 0.212, z - n)
  slab(-w, w, s.z, p.d)
  slab(-w, w, -p.d, cut)
  slab(-w, a, cut, -rail)
  slab(b, w, cut, -rail)
  if (k > 0) slab(a - 3.19, a, -rail, s.z)
  if (k < 0) slab(b, b + 3.19, -rail, s.z)
  if (k > 0) slab(b, w, cut, s.z)
  else slab(-w, a, cut, s.z)
  for (const j of [-1, 1]) {
    const l = k === 1 ? -w + 3.58 : b + 3.19,
      r = k === 1 ? a - 3.19 : w - 3.58
    const paint = p.name.startsWith('慎思') ? 0xd19785 : 0xe4c692
    partition(f, paint, (l + r) / 2, j * rail, r - l, 0.18, 0.81)
    box(0xfdf2de, (l + r) / 2, 0.837, j * rail, r - l, 0.091, 0.27)
    box(steel, (l + r) / 2, 0.986, j * rail, r - l, 0.049, 0.062)
    for (let x = l + 0.087; x < r; x += 2.31) box(iron, x, 1.01, j * rail, 0.058, 0.32, 0.065)
    box(ivory, (l + r) / 2, 0.126, j * rail, r - l, 0.19, 0.25)
    box(steel, 0, 2.63, j * 4.23, 2 * w, 0.071, 0.075)
    box(steel, 0, 2.63, j * 4.07, 2 * w, 0.056, 0.061)
    box(iron, (l + r) / 2, 1.16, j * rail, r - l, 0.086, 0.11)
  }
  // A second transverse gallery closes the loop around the open-air void.
  const opposite = -k * (w - 3.58)
  slab(Math.min(-k * w, opposite), Math.max(-k * w, opposite), -rail, rail)
  for (const end of [opposite, k === 1 ? a - 3.19 : b + 3.19]) {
    partition(f, 0xf0e0bd, end, 0, 0.18, rail * 2, 1.06)
    box(iron, end, 1.16, 0, 0.1, 0.09, rail * 2)
  }
  lamp(f, -k * (w - 1.79), 0, 0.48, 2)
  for (const j of [-1, 1]) box(0xf7f3e7, opposite, 1.5, j * rail, 0.31, 3, 0.31)
  for (const j of [-1, 1]) {
    barrier(f, j * (w - 0.16), 0, 0.32, 2 * p.d)
    barrier(f, 0, j * 13.57, 2 * w, 0.18, 1.14)
    box(ivory, j * (w - 0.12), 1.41, 0, 0.24, 2.82, 2 * p.d)
  }
}

function dormDetails(p, f, count, spacing, n) {
  for (const j of [-1, 1]) {
    for (let i = 0; i <= count; i++) {
      const X = -p.w + 2 + i * spacing
      partition(f, ivory, X, 9.08 * j, 0.145, 8.84)
      if (i < count) bedroom(f, X + spacing / 2, spacing, j, n + i,p.name==="至善园 4 号"&&i===0&&j===1)
    }
    for (const k of [-1, 1]) partition(f, ivory, k * (p.w - 1), j * 9.05, 1.97, 8.75)
  }
}
export function dormRooms(id, width, side, count, spacing, n, shop) {
  const p = buildingPlan(0, 0, width, 27.25, id, levels, 21.62)
  p.openRoof = true
  p.portals = [
    [0, -p.d, pi],
    [0, p.d, 0],
  ]
  const X = side * (p.w - 3.03)
  // Leave 2 m between the stair's end wall and the nearest bedroom doors.
  const s = stair(X, rail, -1, 2.64, 2.28)
  stairsFor(p, [s])
  p.arcade = (x, z, margin) =>
    !(abs(x - X) < s.half + 0.37 + margin && abs(z) < corridor + margin) &&
    !p.floors[0].zones.some((r) => abs(x - r.x) < r.w + margin && abs(z - r.z) <= r.d + margin)
  const common = { walls: [], zones: [], y: levels[1], height: 3 }
  buildFloors(p, (f) => {
    floorPlate(p, f, tile, ivory, housingSlab)
    f.name = f.i ? '宿舍走廊' : '架空层'
    if (!f.i) {
      sharedRooms(p, f, side, shop, n)
      resident('duty', side * 2.48, 3.78, -side * 1.97)
      resident('walk', -p.w + 6.14, -3.39, pi / 2, { walk: width - 12.28 })
    } else {
      if (f.i === 1) {
        placement.interior = rooms
        dormDetails(p, common, count, spacing, n)
        placement.interior = true
      }
      f.walls.push(...common.walls)
      f.zones.push(...common.zones)
      const middle = Math.floor(count / 2)
      const mingde = n === 1 && id.startsWith('明德')
      if (mingde && f.i === 1)
        lifeView('明德园舍友', -p.w + 2 + (middle + 0.5) * spacing, 8.56, 0.06, 2, 0.2)
      for (const j of [-1, 1]) {
        resident(j === 1 ? 'laundry' : 'walk', -p.w + 6.14, j * 3.39, pi / 2, { walk: width - 12.28 })
        // Furniture is instanced up the building. Residents differ on every floor.
        for (let i = 0; i < count; i++) {
          const anchor = mingde && j > 0 && i === middle && (f.i === 1 || f.i === 3)
          const pick = (n * 11 + f.i * 3 + i * 7 + j) % 13
          if (pick > 7 && !anchor) continue
          const x = -p.w + 2 + (i + 0.5) * spacing
          const offset = spacing / 2 - 0.65 - chairOffset
          const near = !anchor && pick % 2
          resident('roommate', x - offset, j * (near ? 7.28 : 9.46), -pi / 2, {
            desk: 0.802,
            reach: 0.54,
            name: anchor ? '小棠' : undefined,
            look: anchor ? 6 : undefined,
          })
          if (anchor || pick < 2)
            resident('roommate', x + offset, j * (anchor || near ? 9.46 : 7.28), pi / 2, {
              desk: 0.786,
              reach: 0.42,
              name: anchor ? '一苇' : undefined,
              look: anchor ? 14 : undefined,
            })
        }
        if (id.startsWith('至善园')) {
          // The shared room meshes repeat vertically, but plates are floor-specific.
          for (let i = 0; i < count; i++) {
            const number = (f.i + 1) * 100 + (j === 1 ? 18 : 1) + i
            const x = -p.w + 2 + (i + 0.5) * spacing
            const plate = sign(String(number), x + 1.4, 1.75, j * 4.56, 0.64, 0.31, j === 1 ? pi : 0)
            plate.userData.doorNumber = number
          }
        }
        lintel(f, 0, j * corridor, p.w * 2, 2.3)
        lintel(f, 0, j * balcony, p.w * 2, 2.35)
      }
      sign(f.i + 1 + 'F', X, 1.69, s.z - s.depth - 0.11, 1.44, 0.68, pi)
    }
    lamp(f, X, 3.47, 1.56, 0.39)
  })
  if (n === 1 && id.startsWith('明德')) {
    viewpoint(p, '明德园楼梯', X - s.half * 0.5, 3.49, 180, 1, 0.13)
    viewpoint(p, '自行车架空层', 1.81, -2.7, 64)
  }
  if (n === 8 && id.startsWith('慎思')) {
    const r = p.floors[0].zones.find((r) => r.name === '文化室')
    viewpoint(p, '慎思园文化室', r.x, 6.94, 45, 1, 0.14)
  }
  if (n === 1 && id.startsWith('明德')) {
    const room = -p.w + 2 + spacing * (Math.floor(count / 2) + 0.5)
    viewpoint(p, '明德园四人间', room, 9.63, 0, 2, 0.042)
    viewpoint(p, '明德园阳台', room, 12.26, 180, 4)
  }
  if (n === 2 && id.startsWith('至善')) viewpoint(p, '至善园七楼', -2, 3.46, 90, 7)
  if (n === 5 && id.startsWith('慎思')) viewpoint(p, '慎思园架空层', 0, 2.43, -88)
  if (n === 5 && id.startsWith('慎思')) viewpoint(p, '慎思园天井', -p.w + 8.9, 3.36, 118, 4, -0.001)
}
