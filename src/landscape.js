import { crown, frond, trunk, palmStem } from './canopy.js'
import { schoolHeight } from './xiaoyuanPlan.js'
import { diningPoint, thirdPoint, treeBays, frame, northSide } from './diningPlan.js'
import {
  T,
  S,
  tau,
  sin,
  cos,
  abs,
  hypot,
  random,
  placement,
  rnd,
  pick,
  cube,
  ball,
  cone,
  grade,
  mesh,
  box,
  cyl,
  oval,
  rod,
  cream,
  steel,
  green,
  U,
  W,
  trees,
  blocks,
  block,
} from './engine.js'
import { westHeight } from './westBank.js'
import { hillHeight, livingDetails } from './living.js'
import { dormWalks, medians, plantStreets } from './livingStreets.js'
import { nearStation } from './battleRules.js'
import { bridgePoint } from './bridge.js'
import { tunnelPoint } from './tunnel.js'
import { roads, courts, ring } from './roads.js'
import { terrain } from './terrain.js'

function tree(x, z, size = 1, bloom = false) {
  // A trunk can clear the wall while the crown enters a classroom above.
  if (schoolHeight(x, z, 0, 4.5 * size)) return
  const old = placement.level
  if (x < U(353) && z > W(875)) placement.level = westHeight(x, z)
  else if (z > W(995)) placement.level = hillHeight(x, z)
  placement.prop = { x, z }
  const angle = x * 1.23 + z * 0.67
  const h = rnd(4.15, 5.75) * size
  const radius = (0.21 + 0.042 * cos(angle)) * size
  mesh(trunk, 0x726453, x, h / 2, z, radius, h, radius, angle)
  const hue = bloom
    ? [0x928450, 0xd49b81, 0x9f895d, 0xe9ad86]
    : pick([
        [0x659050, 0x729952, 0x8eae5c, 0xadc671],
        [0x4b7953, 0x60905a, 0x789f58, 0x9ab869],
        [0x56855b, 0x679657, 0x86a863, 0xa1bc62],
      ])
  for (let j = 0; j < 6; j++) {
    const a = (tau * j) / 5 + angle,
      r = j === 5 ? 0 : rnd(1.25, 2.5) * size,
      X = x + sin(a) * r,
      Z = z + cos(a) * r,
      H = h + size * (j === 5 ? 2.32 + sin(angle) * 0.61 : rnd(-0.38, 1.71))
    if (j < 5) rod(0x685845, [x, h * (0.56 + 0.12 * sin(a)), z], [X, H, Z], 0.105 * size, null, cone)
    mesh(
      crown,
      hue[j === 5 ? 3 : j % 3],
      X,
      H,
      Z,
      rnd(1.85, 2.65) * size,
      rnd(1.52, 2.2) * size,
      (2.3 + 0.31 * cos(a * 3)) * size,
      a,
      0.26 * sin(angle + a),
      0.25 * cos(angle - a),
    )
  }
  trees.push(placement.prop)
  placement.prop = null
  placement.level = old
}
// A lighter tree for masses of foliage behind the roadside trees.
function groveTree(u, w, h) {
  if (terrain(u, w) !== 85 || busy(u, w, 2.1) || schoolHeight(U(u), W(w), 0, 0.59 * h)) return
  const x = U(u),
    z = W(w)
  if (trees.some((t) => abs(x - t.x) < 3.5 && abs(z - t.z) < 3.5)) return
  const originalLevel = placement.level
  if (w > 875) placement.level = westHeight(x, z) || hillHeight(x, z)
  placement.prop = { x, z }
  mesh(trunk, 0x766452, x, h * 0.31, z, 0.205, h * 0.62, 0.205, u)
  if (u < 354 && w > 855 && w < 1041) {
    // In the flyover the trunks disappear into undergrowth at the
    // water's edge. Leave the rockier high ground open around the path.
    const t = sin(u * 3.71 + w * 0.92)
    if (placement.level < 7.8 && t < 0.64) {
      const size = 1.46 + 0.56 * t
      mesh(crown, t < 0 ? 0x32734d : 0x4f853c, x, 0.65, z, size, 1.21, size + 0.12, w)
      mesh(crown, 0x749e49, x + 0.29, 0.81, z + 0.47, size * 0.71, 0.84, size * 0.8, u)
    }
  }
  for (let j = -1; j <= 1; j++) {
    const a = u * 0.13 + w * 0.21
    mesh(
      crown,
      j === 0 ? 0x9cb367 : j === 1 ? 0x6a925a : 0x84a25d,
      x + j * h * 0.2 * sin(a),
      h * (j === 0 ? 0.83 : 0.64),
      z + j * h * 0.2 * cos(a),
      h * 0.38,
      h * 0.31,
      h * 0.35,
      a,
    )
  }
  trees.push(placement.prop)
  placement.prop = null
  placement.level = originalLevel
}
function bush(x, z, len, flowers = false) {
  box(0x41864e, x, 0.42, z, 0.96, 0.78, len)
  for (let k = 0; k < len; k += 0.62) {
    const Z = z - len / 2 + k
    mesh(crown, pick([0x85ad51, 0x749a48, 0x91aa56]), x, 0.77, Z, 0.67, 0.33, 0.55, k)
    if (flowers)
      for (let i = 0; i < 3; i++)
        mesh(
          ball,
          pick([0xff7263, 0xffb834, 0xfff0bd]),
          x + rnd(-0.53, 0.53),
          1,
          Z + rnd(-0.3, 0.3),
          0.15,
          0.12,
          0.15,
        )
  }
}
// Share the actual lamp positions with the night modes.
export const streetLamps = []
function lamp(x, z, j) {
  streetLamps.push({ x, z, y: placement.level ?? grade(z, x) })
  placement.prop = { x, z }
  cyl(steel, x, 2.5, z, 0.072, 5)
  cyl(steel, x, 0.5, z, 0.15, 1)
  box(steel, x, 5, z, 1.35, 0.12, 0.12)
  for (let s of [-1, 1]) {
    cyl(cream, x + 0.58 * s, 5.27, z, 0.18, 0.5)
    mesh(cone, green, x + 0.58 * s, 5.57, z, 0.28, 0.13, 0.28)
  }
  if (j) {
    box(steel, x + 0.55 * j, 4.4, z, 1.1, 0.05, 0.05)
    box(j === 1 ? 0x108476 : 0xe97638, x + 0.58 * j, 3.37, z, 0.89, 1.99, 0.045)
    for (let k = 0; k < 3; k++)
      box(cream, x + 0.58 * j, 2.62 + 0.13 * k, z, 0.68 - 0.14 * k, 0.044, 0.06)
    cyl(cream, x + 0.58 * j, 3.6, z, 0.26, 0.48)
  }
  placement.prop = null
}
const busy = (u, w, r) =>
  blocks.some((o) => {
    let a = U(u) - o.x,
      b = W(w) - o.z
    return abs(a * o.c - b * o.s) < o.w + r && abs(a * o.s + b * o.c) < o.d + r
  })
function plant(u, w, size, bloom = false) {
  if ((abs(u - 730) < 60 && w > 532 && w < 661) || (abs(u - 730) < 39 && w > 660 && w < 690)) return
  if (terrain(u, w) !== 85 || busy(u, w, 2)) return
  if ((u > 685 && u < 693 && w > 697 && w < 775) || (u > 818 && u < 859 && w > 668 && w < 785)) return
  tree(U(u), W(w), size, bloom)
}

function streetTree(u, w, size, a, well) {
  const x = U(u),
    z = W(w)
  // Leave space for the approaches to the dorms and dining hall. The open
  // pads around these junctions are also used for landings in survival mode.
  if (
    terrain(u, w) < 46 ||
    busy(u, w, 2.1) ||
    nearStation(x, z, 1.2) ||
    trees.some((t) => abs(t.x - x) < 4 && abs(t.z - z) < 4)
  )
    return false
  tree(x, z, size)
  if (well) {
    box(0x786a53, x, 0.037, z, 1.46, 0.051, 1.46, a)
    for (const side of [-0.765, 0.765]) {
      box(0xc6bfab, x + side * sin(a), 0.073, z + side * cos(a), 1.64, 0.11, 0.112, a)
      box(0xc6bfab, x + side * cos(a), 0.073, z - side * sin(a), 0.112, 0.11, 1.43, a)
    }
  }
  return true
}

function streetLight(u, w, a, side) {
  const x = U(u),
    z = W(w)
  if (terrain(u, w) < 46 || busy(u, w, 1.15) || nearStation(x, z, 0.9)) return
  placement.prop = { x, z }
  if (side) {
    // The tall white cantilevers along 三饭 face the carriageway.
    const dx = -side * sin(a),
      dz = -side * cos(a)
    const metal = 0xd5d6cc
    cyl(metal, x, 3.65, z, 0.076, 7.3)
    cyl(0x939891, x, 0.48, z, 0.149, 0.96)
    let prev = [x, 7.3, z]
    for (let i = 1; i <= 5; i++) {
      const t = i * 0.314,
        d = 1.73 * (1 - cos(t))
      const next = [x + dx * d, 7.3 + 1.05 * sin(t), z + dz * d]
      rod(metal, prev, next, 0.061)
      prev = next
    }
    const X = x + dx * 1.94,
      Z = z + dz * 1.94
    box(0xaaaead, X, 8.35, Z, 0.31, 0.139, 0.82, a)
    box(0xfff8dd, X, 8.26, Z, 0.27, 0.065, 0.71, a)
    streetLamps.push({ x, z, y: 0, bulbs: [[X, 8.26, Z]] })
    placement.prop = null
    return
  }
  // Three lanterns on a dark fluted post between the hill and 一饭.
  const bulbs = []
  const bronze = 0x433d37
  cyl(bronze, x, 2.06, z, 0.066, 4.12)
  mesh(cone, bronze, x, 0.42, z, 0.179, 0.84, 0.179)
  for (const h of [0.11, 0.84, 3.5]) cyl(0x857258, x, h, z, h === 0.11 ? 0.21 : 0.115, 0.072)
  for (const j of [-1, 0, 1]) {
    const X = x + j * 0.41 * cos(a),
      Z = z - j * 0.41 * sin(a),
      y = j === 0 ? 4.47 : 4.07
    bulbs.push([X, y, Z])
    if (j) rod(bronze, [x, 3.55, z], [X, y - 0.16, Z], 0.039)
    mesh(cone, 0xfff5d9, X, y, Z, 0.199, 0.43, 0.199, 0, tau / 2)
    mesh(cone, bronze, X, y + 0.25, Z, 0.233, 0.125, 0.233)
    cyl(bronze, X, y + 0.36, Z, 0.046, 0.12)
  }
  streetLamps.push({ x, z, y: 0, bulbs })
  placement.prop = null
}

function palmWalk() {
  for (const [u, w, v, b] of medians) {
    const count = Math.round((v - u) / 6)
    const len = S * hypot(v - u, b - w)
    for (let i = 0; i <= count; i++) {
      const x = u + ((v - u) * i) / count,
        z = w + ((b - w) * i) / count
      palm(U(x), W(z), 8.15 + sin(i * 3.9))
    }
    placement.tr = { x: U((u + v) / 2), z: W((w + b) / 2), a: Math.atan2(v - u, b - w), k: 1, y: 0.72 }
    for (const side of [-1, 1]) {
      const offset = side * 2.97
      bush(offset, 0, len)
      block(offset, 0, 0.95, len, 0.93)
      box(0xccc7b3, side * 4.79, 0.085, 0, 0.19, 0.17, len)
      for (let i = 0; i <= 10; i++) {
        const t = (i * tau) / 20
        mesh(crown, 0x86a84d, 2.97 * cos(t), 0.65, side * (len / 2 + 2.97 * sin(t)), 0.75, 0.52, 0.72, t)
      }
    }
    placement.tr = null
  }
}

function gardenShade() {
  // The map shows small groups of trees between the dorms. Keep clear of
  // the openings below each pair of wings and the two approaches to a bay.
  for (const {
    p: [u, w, X, Z],
  } of dormWalks) {
    const d = hypot(X - u, Z - w)
    if (d < 8) continue
    const dx = (X - u) / d,
      dz = (Z - w) / d
    for (const k of [-15, -8, 8, 15]) {
      const h = sin(k + u + w)
      if (h < -0.52) continue
      const t = 4.7 + 1.15 * cos(k * w)
      const a = u + dx * t + dz * k,
        b = w + dz * t - dx * k
      if (!nearStation(U(a), W(b), 1.2)) groveTree(a, b, 7.6 + 2.24 * h)
    }
  }
  // Short stretches of understorey backing the bicycle row below the hill.
  for (const [u, w] of [
    [547, 1195],
    [552, 1192],
    [555, 1186],
    [553, 1178],
    [563, 1176],
    [573, 1163],
    [581, 1156],
    [588, 1152],
  ]) {
    groveTree(u, w, 9.77 + 1.67 * sin(w))
  }
  for (const [u, w, a, len] of [
    [552, 1196, 0.69, 10],
    [575.7, 1171.6, 0.74, 12.4],
    [587.1, 1161.2, 0.74, 10.6],
    [615.4, 1152.7, 0.056, 14.2],
    [646.3, 1151.5, 0.08, 6.8],
  ]) {
    placement.tr = { x: U(u), z: W(w), a: a + tau / 4, k: 1, y: 0.68 }
    bush(0, 0, len)
    placement.tr = null
  }
}
// Middle Ring Road runs beneath the footbridge and above the tunnel. Keep
// median planting away from their openings and the entrances to campus.
function middleRing() {
  const seed = random.seed
  for (let i = 2; i < ring.length; i += 2) {
    const u = ring[i - 2],
      w = ring[i - 1],
      dx = ring[i] - u,
      dz = ring[i + 1] - w,
      len = hypot(dx, dz)
    for (let h = 4; h < len; h += 8) {
      const a = u + (dx * h) / len,
        b = w + (dz * h) / len
      for (const j of [-1, 1]) {
        const A = a + (j * 18.95 * dz) / len,
          B = b - (j * 18.95 * dx) / len
        if (terrain(A, B) < 90 && !busy(A, B, 3.7)) tree(U(A), W(B), 1.2 + 0.25 * cos(A))
      }
      if (terrain(a, b) !== 0 || busy(a, b, 6.3)) continue
      const x = U(a),
        z = W(b)
      mesh(crown, 0x568748, x, 0.61, z, 1.23, 0.82, 3.51, Math.atan2(dx, dz))
      if (h % 32 !== 4) continue
      const color = 0x677d80
      cyl(color, x, 4.54, z, 0.107, 9.08)
      cyl(0xc7c8b8, x, 0.87, z, 0.23, 1.74)
      for (const j of [-1, 1]) {
        const X = x + (j * 2.5 * dz) / len,
          Z = z - (j * 2.5 * dx) / len
        rod(color, [x, 8.69, z], [X, 9.47, Z], 0.067)
        box(color, X, 9.57, Z, 1.33, 0.16, 0.46, Math.atan2(dx, dz))
        box(cream, X, 9.48, Z, 1.28, 0.056, 0.43, Math.atan2(dx, dz))
      }
    }
  }
  for (let w = 908; w < 1157; w += 9.95) {
    const u = 684 + (w - 908) * 0.073
    if (terrain(u, w) <= 85 && !busy(u, w, 3.51)) tree(U(u), W(w), 1.31 + 0.24 * sin(w))
  }
  random.seed = seed
}
// The dorm-side return lies under a line of trees. Keep the parallel
// route to the zebra crossing clear.
function bridgeShade() {
  const seed = random.seed
  for (const [s, start, gap, n, scale] of [
    [65 * S + 6.76, -7.46, -7.25, 6, 1.48],
    [73.16, -10, -7.01, 6, 1.18],
    [-6.85, 5.8, 7.25, 4, 1.47],
    [6.85, 5.8, 7.25, 4, 1.39],
  ]) {
    for (let i = 0; i < n; i++) {
      const [u, w] = bridgePoint(s, start + i * gap)
      if (busy(u, w, 1.53) || terrain(u, w) > 200) continue
      tree(U(u), W(w), scale + 0.13 * sin(i * 4))
    }
  }
  random.seed = seed
}
// The 2024 plan and the 2021 flyover both show two distinct rows:
// the narrow strip outside the retaining wall and the riverside walk.
function shadeStadiumApproach() {
  const seed = random.seed
  const line = (u, w, h) => {
    if (terrain(u, w) < 80 || terrain(u, w) > 152 || busy(u, w, 0.98)) return
    if (trees.some((t) => hypot(t.x - U(u), t.z - W(w)) < 3.58)) return
    tree(U(u), W(w), h)
  }
  for (let i = 0; i < 25; i++) {
    const [u, w] = tunnelPoint(-177 + 5.62 * i, -10.38)
    if (w < 1010) line(u, w, 0.91 + 0.14 * cos(i))
  }
  for (let i = 0; i < 24; i++) {
    const w = 866 + 5.22 * i
    const u = 372.49 - Math.max(0, 906 - w) * 0.094 - Math.max(0, w - 966) * 0.124
    line(u, w, 1.03 + 0.14 * sin(i))
  }
  for (const [u, w] of [
    [366.3, 994.6],
    [363.3, 1000],
    [359.5, 1004.7],
    [355.6, 1009.1],
    [344.2, 1021.4],
    [340, 1025.2],
    [335.7, 1028.3],
    [332.9, 1032.3],
  ])
    line(u, w, 1.07)
  for (let i = 0; i < 34; i++) {
    const a = 2.4 * i,
      r = Math.sqrt((i + 0.5) / 34)
    line(378 + 8 * r * cos(a), 1009 + 13 * r * sin(a), 1.05 + 0.22 * sin(i * 3))
  }
  // The clear patch south of the track has a worn outline in older
  // footage. Leave grass in the opening and plant along the perimeter.
  for (let i = 0; i < 112; i++) {
    const u = 405 + ((i * 31.277) % 68),
      w = 958 + ((i * 27.188) % 70)
    if (w < 959 + (u - 413) * 0.244 || w > 1024 - (u - 404) * 0.78) continue
    if (u > 414 && u < 448 && w > 969 && w < 988) continue
    groveTree(u, w, 8.92 + 1.65 * sin(i * 4.1))
  }
  for (let i = 0; i < 27; i++)
    groveTree(408.6 + 2.1 * sin(i * 1.31), 861 + i * 5.32, 9.39 + 1.34 * cos(i))
  random.seed = seed
}
// The south galleries are screened by tree crowns. The two triangular
// courtyards have smaller groups, leaving the walkways and doorways clear.
function xiaoyuanTrees() {
  const seed = random.seed
  function insert(u, w, size, bloom = false) {
    const x = U(u),
      z = W(w)
    if (trees.some((o) => hypot(o.x - x, o.z - z) < 4.6)) return
    plant(u, w, size, bloom)
  }
  for (let i = 0; i < 11; i++) {
    const u = 492 + 7.5 * i
    if (abs(u - 536) < 6) continue
    insert(u, 684 + 1.3 * cos(i), 1.39 + 0.24 * sin(i * 2))
    insert(u - 2, 692 + 1.4 * sin(i), 1.07 + 0.26 * cos(i * 3), i === 3)
    insert(u + 1.2, 699 + 1.6 * cos(i), 1.44 + 0.24 * cos(i))
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) insert(536 + side * 7, 687 + 8.1 * i, 1.32 + 0.14 * cos(i))
    for (let i = 0; i < 5; i++) insert(576 + side * 7.6, 655 + 8.5 * i, 1.14 + 0.13 * sin(i))
    insert(616 + side * 8.1, 621.3, 1.19)
    for (const [x, z] of [
      [536, 694],
      [576, 663],
      [576, 684],
    ]) {
      bush(U(x + side * 3.75), W(z), 8, true)
      lamp(U(x + side * 3.75), W(z + 3.99), 0)
    }
  }
  for (const [u, w] of [
    [496, 672],
    [536, 640.5],
  ]) {
    for (const [x, z, size] of [
      [12, -12, 1.09],
      [22, -15, 1.34],
      [31, -11, 1.1],
      [29, -20, 1.21],
      [6, -10, 0.96],
      [52, -16, 1.19],
      [63, -17, 1.26],
      [70, -12, 1.03],
    ]) {
      insert(u + x, w + z, size)
    }
    for (let n = 0; n < 6; n++) groveTree(u + 42 + 6.23 * n, w - 21 + cos(n), 9.6 + 1.5 * sin(n))
  }
  random.seed = seed
}
export function plantCampus() {
  // The inner paths frame an uninterrupted lawn. Keep the west and east
  // edges clear at the cross street and opposite each entrance.
  for (const u of [680, 692, 704, 757, 772, 790]) {
    for (let i = 0; i < 21; i++) {
      const v = 367 + i * 7.88
      if (abs(v - 422) < 7 || (u >= 772 && courts.some(([gate]) => abs(v - gate) < 5.9))) continue
      plant(u, v, u === 704 || u === 757 ? 1.5 : 1.2, i % 9 === 1)
      if ((u === 704 || u === 757) && i % 3 === 1) {
        const side = u === 704 ? 1 : -1
        lamp(U(u + side * 2), W(v + 1), side)
        bush(U(u - side * 1.95), W(v), 11, i % 2 === 0)
      }
    }
  }
  for (const [west, inner, east] of courts) {
    for (let i = 0; i < 4; i++) {
      const u = 823 + (i * (east - 26 - 810)) / 3
      plant(u, inner + 5.1, 0.98, i === 1)
    }
    lamp(U(799), W(west - 7.25), 1)
    for (const u of [822, east - 7]) lamp(U(u), W(inner - 3.5), 0)
  }
  for (let { p, width, name, walk } of roads) {
    if (
      walk ||
      name.startsWith('西岸') ||
      [
        '中央草坪',
        '中环路隧道',
        '林间步道',
        '门诊部',
        '门诊部掉头口',
        '跨路天桥',
        '天桥旁过街线',
        '谷河桥',
        '公教楼',
        '公教楼西侧',
        '公教楼车棚',
        '行政会议中心',
      ].includes(name)
    )
      continue
    for (let i = 2; i < p.length; i += 2) {
      const u = p[i - 2],
        w = p[i - 1],
        l = hypot(p[i] - u, p[i + 1] - w),
        a = (p[i] - u) / l,
        b = (p[i + 1] - w) / l
      for (let k = 5; k < l - 2; k += width > 6 ? 11 : 16) {
        const side = width / 2 + 3
        for (let j of [-1, 1]) {
          let X = u + k * a + side * j * b,
            Z = w + k * b - side * j * a
          if (X > 676 && X < 787 && Z > 356 && Z < 553) continue
          plant(X, Z, rnd(0.83, 1.32), rnd() < 0.105)
          if (j > 0 && k % 3 === 2 && terrain(X, Z) === 85) lamp(U(X - b * 1.6), W(Z + a * 1.6), 0)
        }
      }
    }
  }
  // Resume the original planting sequences at the two district boundaries.
  // Changing a row of street trees must not reshape the bridge or north campus.
  random.seed = 2060759748
  livingDetails()
  for (const [q, d] of [
    [5.64, -7.22],
    [8.37, -9.32],
    [-21.3, 2.5],
    [-21.3, 31],
    [-23.16, 19.2],
  ]) {
    const [u, w] = diningPoint(q, d)
    if (q > 0) palm(U(u), W(w), q < 6 ? 4.7 : 6.1)
    else tree(U(u), W(w), d > 30 ? 1.32 : 1.03)
  }
  // The trees follow the dining terraces. Isolate their random crowns from
  // the planting sequence on the opposite side of campus.
  const savedSeed = random.seed
  for (const q of treeBays) {
    const [u, w] = thirdPoint(q, -5.78)
    tree(U(u), W(w), 0.79 + 0.11 * cos(q))
  }
  for (const q of [3, 15, 26, 34, 48, 58, 69]) {
    const p = frame(northSide, q, -17.4)
    const [u, w] = thirdPoint(p.x, p.z)
    if (!busy(u, w, 1.9)) tree(U(u), W(w), 1.04 + 0.12 * sin(q))
  }
  random.seed = savedSeed
  middleRing()
  bridgeShade()
  for (let j of [-1, 1]) {
    for (let s = -176; s < 147; s += 8.9) {
      if ((s > -26 && s < 37) || (j < 0 && s > -70 && s < 80)) continue
      const [u, w] = tunnelPoint(s, j * (13.46 + 1.2 * sin(s)))
      if (terrain(u, w) < 105 && !busy(u, w, 2.6)) tree(U(u), W(w), 1.17 + 0.19 * sin(s * 5))
    }
  }
  // Overhead views show an open centre and trees outside the circular path.
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16 + 0.12
    const r = 14.25 + 0.74 * cos(i * 5)
    tree(U(690 + r * cos(a)), W(1371 + r * sin(a)), 1.32 + 0.17 * sin(i * 5))
  }
  for (let i = 0; i < 90; i++) {
    const a = 2.4 * i,
      r = Math.sqrt((i + 10) / 100)
    plant(533 + 45 * cos(a) * r, 1115 + 60 * sin(a) * r, 1.03 + 0.37 * sin(i), i % 17 === 0)
  }
  plantStreets(streetTree, streetLight)
  palmWalk()
  gardenShade()
  // Shade in the interstices of the ring, outside the shop and the side lanes.
  for (const [u, w] of [
    [702, 1325],
    [709, 1322],
    [703, 1334],
    [711, 1333],
    [709, 1341],
    [715, 1339],
    [721, 1351],
    [717, 1394],
    [718, 1401],
    [716, 1409],
    [668, 1398],
    [675, 1402],
    [683, 1406],
    [652, 1372],
    [655, 1363],
    [658, 1359],
    [712, 1279],
    [723, 1277],
  ]) {
    groveTree(u, w, 9.8 + 1.9 * cos(u + w))
  }
  // Avenues from the north gate, the wooded banks and two sides of the library.
  random.seed = 1997261794
  // Small planted island west of the conference building (university map).
  const isletX = U(620),
    isletZ = W(486.5)
  cyl(0xc3b590, isletX, 0.09, isletZ, 9.64, 0.29)
  cyl(0x91b758, isletX, 0.24, isletZ, 9.25, 0.16)
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    mesh(
      crown,
      i % 2 ? 0x789850 : 0x427e4b,
      isletX + sin(a) * 7.6,
      0.6,
      isletZ + cos(a) * 7.6,
      2.51,
      1.05,
      2.36,
      a,
    )
  }
  for (const j of [-1, 1]) tree(isletX + 3.01 * j, isletZ + 0.6 * j, j > 0 ? 1.09 : 1.28)
  for (let w = 237; w < 295; w += 7.28) {
    for (let u of [719, 741]) groveTree(u, w, 7.3 + sin(w))
  }
  for (let u of [703, 717, 743, 757]) for (let i = 0; i < 6; i++) plant(u, 310 + 7.55 * i, 1.3)
  for (const [u, w, r, n] of [
    [680, 336, 31, 26],
    [731, 327, 19, 10],
    [781, 329, 25, 21],
    [704, 186, 21, 19],
    [766, 174, 18, 11],
    [663, 516, 19, 17],
    [553, 499, 46, 42],
    [463, 576, 55, 62],
    [590, 648, 26, 22],
    [817, 602, 34, 44],
    [834, 630, 27, 18],
    [911, 620, 16, 9],
    [631, 654, 21, 13],
    [446, 754, 23, 12],
  ])
    for (let j = 0; j < n; j++) {
      const a = j * 2.4,
        d = Math.sqrt((j + 1) / n) * r
      groveTree(u + d * cos(a), w + d * sin(a), 7.95 + 2.51 * cos(8 * a))
    }
  for (let i = 0; i < 11; i++) {
    const w = 567 + i * 8.5
    for (const u of [666, 794]) groveTree(u, w, 9.19 + 1.53 * cos(i))
  }
  for (let [u, w, r] of [
    [267, 955, 76],
    [530, 1114, 44],
    [366, 564, 48],
    [519, 360, 29],
    [234, 850, 7],
  ]) {
    for (let i = 0; i < r * 1.8; i++) {
      let a = rnd(0, tau),
        d = rnd(0, r)
      plant(u + cos(a) * d, w + sin(a) * d, rnd(1, 2.1))
    }
  }
  shadeStadiumApproach()
  // Dense rim, lighter ridge. Use a fixed spiral so the rest of the
  // campus retains its procedural planting sequence.
  for (let i = 0; i < 665; i++) {
    const r = Math.sqrt((i + 0.5) / 665),
      a = i * 2.4
    const u = 253 + 102 * r * cos(a),
      w = 946 - 28 * r * cos(a) + 78 * r * sin(a)
    if (hypot(u - 242, w - 967) < 10 || (r < 0.57 && i % 3 === 0)) continue
    if (westHeight(U(u), W(w)) > 13.5 && i % 2) continue
    groveTree(u, w, 7.24 + 1.76 * cos(a * 3) + r * 2.33)
  }
  for (let i = 0; i < 72; i++) {
    const a = i * 2.4
    groveTree(319 + cos(a) * (9 + i * 0.35), 994 + sin(a) * (10 + i * 0.25), 8.9 + 1.57 * sin(a * 3))
  }
  for (let i = 0; i < 24; i++) {
    const w = 868 + 5 * i
    groveTree(371 + 1.6 * sin(i * 0.53), w, 8.3 + sin(i))
  }
  for (let j of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const X = j * 61.6,
        Z = -17 + i * 20.2
      cyl(steel, X, 3.04, Z, 0.087, 6.1)
      cyl(steel, X, 0.31, Z, 0.24, 0.62)
      rod(steel, [X, 5.95, Z], [X + j * 1.46, 6.49, Z], 0.065)
      oval(cream, X + j * 1.57, 6.44, Z, 0.51, 0.11, 0.26)
      for (let n of [3, 10]) {
        const a = j * 56.4,
          b = Z + n
        if (b > 89) continue
        tree(a, b, 1.02, i === 2 && n === 3)
      }
    }
    for (let k = 0; k < 20; k++) {
      let z = 1 + k * 4.5
      for (let x of [63.1, 72.65]) {
        const y = (grade(z - 2.25) + grade(z + 2.25)) / 2 - grade(z)
        mesh(
          cube,
          0xb7ad98,
          j * x,
          0.079 + y,
          z,
          0.26,
          0.165,
          4.52,
          0,
          Math.atan((grade(z - 2.25) - grade(z + 2.25)) / 4.5),
        )
      }
      for (let i of [-1, 1])
        mesh(crown, k % 3 ? 0x628649 : 0x799552, j * (54 + i), 0.58, z, 1.41, 0.85, 2.61, 0.18)
      if (k % 4 === 0) {
        const X = j * 70.26
        cyl(0x444d51, X, 0.012, z, 0.42, 0.045)
        cyl(0x858889, X, 0.027, z, 0.34, 0.037)
      }
    }
    for (let i = 0; i < 5; i++) {
      const X = j * (19.3 + i * 8.48)
      cyl(steel, X, 2.22, -45, 0.063, 4.52)
      cyl(steel, X, 0.29, -45, 0.19, 0.58)
      for (let k of [-1, 1]) {
        rod(steel, [X, 3.68, -45], [X + k * 0.4, 4.28, -45], 0.034)
        oval(cream, X + k * 0.4, 4.41, -45, 0.19, 0.19, 0.19)
      }
    }
    // The north approach is flanked by narrow pools and palm beds.
    // VJshi 9426760, 01:38 and 24392530, 02:12.
    const bed = j * 34.1
    box(0xb99277, j * 30, 0.135, -6.4, 33.2, 0.27, 9.5)
    box(0x345b54, j * 30, 0.15, -6.4, 32.7, 0.305, 9.08)
    block(j * 30, -6.4, 33.2, 9.5, 0.27)
    box(0xcdb599, bed, 0.14, -14.35, 29.6, 0.28, 5.9)
    box(0x72a445, bed, 0.15, -14.35, 29.1, 0.32, 5.41)
    block(bed, -14.35, 29.6, 5.9, 0.32)
    for (let k = 0; k < 9; k++) {
      const X = j * (21.26 + 3.24 * k)
      palm(X, -13.76, 11.76 + 0.86 * sin(3.27 * k + j))
      mesh(crown, 0x688452, X, 0.57, -15.92, 0.97, 0.49, 0.83, k)
    }
    for (let i = 0; i < 3; i++) {
      let X = j * [14.3, 22, 48][i]
      tree(X, 96, i === 0 ? 1.7 : 1.09)
    }
    for (let i = 0; i < 4; i++) {
      let X = j * (14.7 + 10.1 * i)
      block(X, -17.9, 2.76, 0.16, 1.95)
      for (let k of [-1, 1]) cyl(steel, X + 1.29 * k, 0.88, -17.9, 0.047, 1.77)
      box(steel, X, 1.29, -17.9, 2.76, 1.36, 0.16)
      box(cream, X, 1.28, -18.01, 2.63, 1.19, 0.077)
      for (let k = -1; k <= 1; k++) {
        box(k === 0 ? 0xebdbbf : 0xf4edd7, X + k * 0.8, 1.26, -18.062, 0.67, 0.91, 0.05)
        box(i % 2 ? 0x955437 : 0x376960, X + k * 0.8, 1.55, -18.1, 0.56, 0.11, 0.024)
        for (let r = 0; r < 5; r++)
          box(0x9e9584, X + k * 0.8, 1.38 - r * 0.094, -18.102, 0.47, 0.019, 0.012)
      }
    }
  }
  for (let i = 0; i < 130; i++) {
    const a = rnd(0, tau),
      h = rnd(28, 89)
    const skyline = 612 + cos(a) * 620
    // Keep the gate's centre line free of the decorative distant skyline.
    if (sin(a) < 0 && abs(skyline - 730) < 125) continue
    box(pick([0x8db3bb, 0xbdbfb3, 0x9baeb9]), U(skyline), h / 2, W(790 + sin(a) * 785), 36, h, 27)
  }
  for (let i = 0; i < 1300; i++) {
    const u = rnd(102, 1010),
      w = rnd(100, 1490)
    if (terrain(u, w) === 85 && !hillHeight(U(u), W(w)))
      for (let j = 0; j < 3; j++) {
        // Consume the same draws so other seeded scenery stays in place.
        const color = pick([0xffdd89, 0xfeefca, 0x7aa44d])
        const x = U(u) + rnd(-1, 1), z = W(w) + rnd(-1, 1)
        if (u >= 708 && u <= 753 && w >= 359 && w <= 541) continue
        mesh(cone, color, x, 0.16, z, 0.15, 0.32, 0.15)
      }
  }

  // Shallow grass clumps on the approach. Keep the two paved lanes clear.
  const gs = random.seed,
    blades = [],
    bladeColors = []
  for (let i = 0; i < 18500; i++) {
    let u = rnd(-21.85, 22.92),
      w = rnd(-161, -45),
      a = rnd(-0.06, 0.06),
      h = rnd(0.024, 0.095)
    const color = new T.Color(pick([0x828e53, 0x64763e, 0x738440, 0x899959, 0x75894e]))
    for (let j = 0; j < 2; j++) {
      blades.push(u - 0.028, 0, w, u + 0.029, 0, w, u + a, h, w - 0.05)
      bladeColors.push(...color.toArray(), ...color.toArray(), ...color.toArray())
      w += 0.055
      a = -a
    }
  }
  random.seed = gs
  const gg = new T.BufferGeometry()
  gg.setAttribute('position', new T.Float32BufferAttribute(blades, 3))
  gg.setAttribute('color', new T.Float32BufferAttribute(bladeColors, 3))
  const turf = mesh(
    gg,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    0,
    0,
    0,
    1,
    1,
    1,
  )
  for (let j of [-1, 1]) {
    for (let k = 0; k < 12; k++) {
      const X = j * (47.9 + k * 1.03)
      box(0xeac092, X, 0.28, -25, 0.33, 0.54, 0.34)
      box(steel, X, 0.59, -25, 0.18, 0.1, 0.18)
    }
    // Shrub beds flank the stair without closing the two paved side paths.
    box(0x73934b, 15.5 * j, 0.21, 95.63, 11.7, 0.47, 4.65)
    block(15.5 * j, 95.63, 11.7, 4.65, 0.48)
    for (let i = 0; i < 11; i++)
      mesh(
        crown,
        i % 2 ? 0x477e4a : 0x779e45,
        (10.5 + i) * j,
        0.87,
        96.2 + 0.35 * sin(i),
        1.22,
        0.76 + 0.27 * sin(i),
        1.74,
        i,
      )
    // Palms line the library side of both approaches.
    for (let z of [6, 18, 30, 42, 54, 66, 78]) palm(59 * j, z, 8.5 + sin(z))
    for (let X of [15 * j, 49 * j]) {
      placement.prop = { x: X, z: 108.8 }
      cyl(steel, X, 2.36, 108.8, 0.076, 4.72)
      cyl(steel, X, 0.37, 108.8, 0.19, 0.74)
      for (let k of [-1, 0, 1]) {
        const h = k === 0 ? 5.66 : 5.25
        rod(steel, [X, 4.35, 108.8], [X + k * 0.54, h - 0.28, 108.8], 0.045)
        oval(cream, X + k * 0.54, h, 108.8, 0.19, 0.31, 0.19)
        cyl(steel, X + k * 0.54, h + 0.31, 108.8, 0.21, 0.09)
      }
      block(X, 108.8, 0.2, 0.2, 4.8)
      placement.prop = null
    }
  }
  // Bike rows stay on the building side, clear of the two through routes.
  const rim = new T.TorusGeometry(0.31, 0.037, 5, 14)
  for (let side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = side * (16.4 + i * 1.04),
        z = 99.15 + 0.14 * cos(i),
        paint = [0x3fabb4, 0xffb13e, 0x479897][i % 3]
      for (let k of [-1, 1]) {
        mesh(rim, steel, x, 0.36, z + 0.51 * k, 1, 1, 1, tau / 4)
        rod(paint, [x, 0.36, z + 0.51 * k], [x, 0.43, z], 0.037)
        rod(paint, [x, 0.36, z + 0.51 * k], [x, 0.82, z + 0.33 * k], 0.036)
      }
      rod(paint, [x, 0.42, z], [x, 0.83, z + 0.34], 0.042)
      rod(steel, [x, 0.8, z + 0.34], [x, 1.09, z + 0.29], 0.03)
      box(steel, x, 1.09, z + 0.29, 0.67, 0.058, 0.061)
      box(steel, x, 0.86, z - 0.31, 0.24, 0.09, 0.32)
      box(paint, x, 0.87, z + 0.55, 0.37, 0.21, 0.3)
    }
    block(side * 19.52, 99.15, 7.05, 1.81, 1.08)
  }
  for (const u of [696, 757]) {
    for (let k of [-2, -1, 1, 2]) {
      const x = U(u) + (abs(k) === 1 ? 2.41 : 1.94) * k
      cyl(steel, x, 0.43, 127.4, 0.082, 0.86)
      cyl(0xfcd867, x, 0.65, 127.4, 0.085, 0.12)
      block(x, 127.4, 0.17, 0.17, 0.86)
    }
  }
  for (let i = -4; i <= 4; i++) palm(U(726.5) + i * 4.7, 119.4 + 1.6 * sin(i * 3), 1.3 + 0.3 * cos(i))
  for (const z of [113, 125.9]) {
    box(0x477044, U(726.5), 0.49, z, 59.3, 0.98, 1)
    for (let i = 0; i < 40; i++)
      mesh(crown, i % 2 ? 0x769455 : 0x82a159, U(726.5) - 29.3 + 1.5 * i, 0.93, z, 1.02, 0.34, 0.7, i)
  }
  for (let j of [-1, 1]) {
    const edge = U(726.5) + j * 30.5
    box(0x538039, edge, 0.5, 119.4, 1, 1, 11.5)
    for (let i = 0; i < 3; i++) palm(edge - j * (2.75 + i * 2), 116 + i * 3.2, 5.7 + (i % 2) * 2)
  }
  xiaoyuanTrees()
  return turf
}

function palm(x, z, h) {
  placement.prop = { x, z }
  mesh(palmStem, 0x8e7e69, x, h / 2, z, 0.21, h, 0.21, z * 1.19 + x)
  const size = h < 2 ? 0.45 : 1
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4 + z * 1.8,
      t = i / 21
    const radius = size * (3.64 + 0.57 * sin(a * 7) - 1.2 * t * t)
    mesh(
      frond,
      [0x5e854e, 0x87a451, 0x74934d, 0x628044][i % 4],
      x,
      h - 0.16 * size,
      z,
      1.19 * size,
      radius,
      radius,
      a,
      0.32 - 1.27 * t + 0.1 * sin(3 * a),
      0.18 * sin(a * 6),
    )
  }
  trees.push(placement.prop)
  placement.prop = null
}
