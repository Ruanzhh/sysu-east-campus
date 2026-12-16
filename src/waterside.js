import {
  S,
  U,
  W,
  pi,
  atan2,
  hypot,
  min,
  max,
  abs,
  cos,
  sin,
  grade,
  placement,
  box,
  cube,
  mesh,
  rod,
  block,
  sign,
  cream,
  stone,
  steel,
  glass,
} from './engine.js'
import { roads, southBank } from './roads.js'

// The buildings on the south bank follow both the canal and an east-west grid.
// Use ends of each range so all sections follow the same slant as the site plan.
function range(u, w, v, t, width, floors, name = '', direction = pi) {
  const a = atan2(w - t, v - u),
    L = hypot(u - v, w - t) * S,
    d = width * S
  const z = W((w + t) / 2),
    h = floors * 3.63
  placement.tr = { x: U((u + v) / 2), z, k: 1, y: 1, a }
  // Set a level slab above a plinth that descends with the two library slopes.
  const span = (abs(sin(a)) * L + abs(cos(a)) * d) / 2
  const plinth = grade(z - span) - grade(z + span)
  placement.level = grade(z - span)
  block(0, 0, L, d, h, name)
  box(0xac553d, 0, h / 2, 0, L, h, d)
  box(0x936653, 0, 0.39 - plinth / 2, 0, L + 0.23, plinth + 0.78, d + 0.24)
  box(cream, 0, h, 0, L + 1.22, 0.48, d + 1.25)
  box(0xa89b89, 0, h + 0.31, 0, L - 0.39, 0.2, d - 0.36)
  const bays = max(2, Math.round((L - 3.2) / 5.85)),
    step = (L - 3.2) / bays
  for (const j of [-1, 1]) {
    const face = (j * d) / 2
    for (let k = 0; k < floors; k++) {
      const y = k * 3.63
      box(k % 2 ? 0x376677 : 0x355566, 0, y + 2, face, L - 3, 2.16, 0.26)
      box(0x81a3a6, 0, y + 2.77, face + j * 0.17, L - 3.3, 0.39, 0.12)
      box(cream, 0, y + 0.86, face, L - 2.3, 0.21, 1.12)
      box(glass, (j * L) / 2, y + 2, 0, 0.23, 2.19, d * 0.37)
    }
    for (let k = 0; k <= bays; k++) {
      const X = -L / 2 + 1.6 + step * k
      box(k % 3 === 0 ? cream : 0xcd7250, X, h / 2, face, k % 3 === 0 ? 0.56 : 0.74, h, 0.74)
      if (k < bays) box(0xe3c5a6, X + step / 2, h / 2, face + j * 0.19, 0.12, h, 0.1)
    }
    box(cream, j * (L / 2 - 0.58), h - 1.28, 0, 1.37, 2.46, d + 0.42)
    box(cream, (j * L) / 2, h / 2, d * 0.28, 0.76, h, 0.51)
    box(cream, (j * L) / 2, h / 2, -d * 0.28, 0.76, h, 0.51)
    if (L > 20) {
      box(0xd9cbbb, L * j * 0.31, h + 1.14, 0, 5.52, 2.1, d * 0.55)
      box(cream, L * j * 0.31, h + 2.23, 0, 6, 0.22, d * 0.62)
    }
  }
  if (name) {
    const j = direction === pi ? -1 : 1
    box(0x284754, 0, 1.86, j * (d / 2 + 0.18), 6.3, 3.72, 0.9)
    box(stone, 0, 3.87, j * (d / 2 + 1.06), 9, 0.39, 3.1)
    sign(name, 0, 4.13, j * (d / 2 + 2.65), min(L * 0.7, 8.62), 1.2, direction)
  }
  placement.tr = placement.level = null
}

function institutes() {
  // 筱园 2 号. Three offset links on a diagonal gallery, with the computer
  // science and psychology wings extending east toward the library.
  range(622, 596, 652, 596, 15.6, 6, '筱园 2 号', 0)
  range(576, 609, 636, 609, 5.5, 4)
  range(537, 642, 612, 642, 8.1, 5, '筱园 2 号')
  range(495, 673, 573, 673, 8.2, 5, '心理学系')
  range(497, 661, 568, 605, 5.6, 4)
  for (const [u, w] of [
    [485, 654],
    [524, 622],
    [564, 590],
  ])
    range(u, w, u + 13, w + 16, 9.1, 5)
  range(538, 637, 538, 671, 3.8, 3)
  range(579, 608, 579, 645, 3.7, 3)
  // 筱园 1 号. Two open courts with long wings parallel to 筱园东路.
  range(943, 408, 992, 424, 12.6, 5, '化学学院')
  range(945, 410, 923, 479, 13.2, 6)
  range(986, 423, 964, 492, 12.4, 5)
  range(913, 494, 967, 511, 34, 6, '筱园 1 号')
  range(913, 510, 890, 582, 13.3, 5)
  range(954, 524, 932, 595, 11.8, 5)
  range(883, 587, 937, 603, 12.4, 5, '筱园 1 号', 0)
}

// A guardrail can cross the grade transition. Sample each post on the terrain
// and tilt the next section instead of burying the uphill end of a long box.
function balustrade(u, w, v, t, offset, modern = false) {
  const dx = U(v) - U(u),
    dz = W(t) - W(w),
    L = hypot(dx, dz),
    a = atan2(dx, dz)
  const x = U(u) + offset * cos(a),
    z = W(w) - offset * sin(a)
  const n = Math.ceil(L / (modern ? 4.2 : 3.35))
  const at = (i) => [x + (dx * i) / n, z + (dz * i) / n]
  placement.tr = { x: x + dx / 2, z: z + dz / 2, k: 1, y: 1, a }
  block(0, 0, 0.44, L, 1.1)
  placement.tr = null
  for (let i = 0; i <= n; i++) {
    const [X, Z] = at(i)
    box(modern ? 0xe7d9bd : stone, X, 0.56, Z, 0.34, 1.13, 0.38, a)
    box(modern ? 0xb8a48e : cream, X, 1.14, Z, 0.44, 0.13, 0.46, a)
    if (i === n) continue
    const [xx, zz] = at(i + 1),
      s = grade(Z) - grade(zz)
    const adj = (grade(Z) + grade(zz)) / 2 - grade((Z + zz) / 2)
    for (const [y, h, depth, col] of [
      [0.097, 0.23, 0.49, 0xb1a692],
      [0.51, 0.087, 0.08, steel],
      [0.78, 0.085, 0.08, steel],
      [1.07, 0.128, 0.21, modern ? 0x335657 : 0xcfbda4],
    ])
      mesh(
        cube,
        col,
        (X + xx) / 2,
        y + adj,
        (Z + zz) / 2,
        depth,
        h,
        hypot(L / n, s) + 0.03,
        a,
        atan2(s, L / n),
      )
    if (!modern)
      for (let k of [0.33, 0.67])
        box(steel, X + (xx - X) * k, 0.61, Z + (zz - Z) * k, 0.09, 0.91, 0.09, a)
  }
}

function shoreline() {
  // West apron and elbow. Leave a break at the road descending to 筱园 2 号.
  for (const j of [-1, 1]) {
    balustrade(623, 541, 655, 541, 8.42 * j, true)
    balustrade(602, 557.2, 622, 541.8, 8.14 * j, true)
  }
  for (let i = 0; i < 8; i += 2) {
    const [u, w, v, t] = southBank.slice(i, i + 4)
    const L = hypot(v - u, t - w),
      du = (v - u) / L,
      dw = (t - w) / L
    const gap = i === 6 ? 1 : 6
    balustrade(u + 6 * du, w + 6 * dw, v - gap * du, t - gap * dw, 7.53, true)
  }
  const cross = roads.filter((r) => r.name === '谷河桥' && r.p[0] >= 439)
  for (const {
    p: [x, z, u, w],
  } of cross) {
    const dist = hypot(u - x, w - z)
    for (const j of [-1, 1])
      balustrade(
        x + ((u - x) * 7) / dist,
        z + ((w - z) * 7) / dist,
        u - ((u - x) * 11) / dist,
        w - ((w - z) * 11) / dist,
        j * 2.94,
      )
  }
  // The last small bridge is stepped back from the end of the retaining wall.
  for (const [u, w] of [
    [624, 534.7],
    [632, 534.7],
    [640, 534.7],
    [648, 534.7],
    [631, 547.3],
    [641, 547.3],
    [651, 547.3],
  ]) {
    const x = U(u),
      z = W(w)
    box(0xc4a891, x, 0.31, z, 3.5, 0.62, 1.14)
    box(0x548944, x, 0.8, z, 3.27, 0.52, 0.96)
    block(x, z, 3.5, 1.17, 0.78)
    for (let k = -2; k <= 2; k++)
      box(k % 2 ? 0xff9066 : 0xffb757, x + k * 0.59, 1.091, z, 0.36, 0.21, 0.41)
  }
  for (const [u, w] of [
    [620, 534],
    [605, 546],
    [597, 552],
    [573, 571],
    [558, 582],
    [543, 594],
    [518, 613],
    [504, 624],
  ]) {
    const x = U(u),
      z = W(w)
    box(steel, x, 2.56, z, 0.146, 5.13, 0.15)
    box(cream, x, 0.27, z, 0.5, 0.55, 0.51)
    rod(steel, [x, 4.91, z], [x + 1.12, 5.53, z + 0.74], 0.09, null, cube)
    box(cream, x + 1.26, 5.52, z + 0.81, 0.89, 0.2, 0.49, -0.63)
  }
}

export function waterside() {
  institutes()
  shoreline()
}
