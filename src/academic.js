import { crown } from './canopy.js'
import {
  S,
  U,
  W,
  atan2,
  cos,
  sin,
  pi,
  cube,
  tube,
  mesh,
  box,
  cyl,
  rod,
  sign,
  block,
  cover,
  cream,
  white,
  stone,
  glass,
  steel,
} from './engine.js'
import { courts } from './roads.js'
import { classrooms, annexes, eastGallery } from './campusSites.js'
import { administrationA, administrationB } from './administration.js'
import { wingPlan, annexPlan, galleryPlan } from './teachingRooms.js'
import { ribbon } from './indoorKit.js'

// Plan coordinates give the walls and openings. Storey heights and bay counts
// are estimates from the courtyard photographs linked in docs/surroundings.md.
const terra = 0xba5940,
  porcelain = 0xfff9eb,
  pane = 0x326276
const level = 3.8,
  roof = 5 * level

function wing(left, top, right, bottom) {
  const x = U((left + right) / 2),
    z = W((top + bottom) / 2)
  const width = (right - left) * S,
    depth = (bottom - top) * S
  const p = wingPlan(left, top, right, bottom)
  box(porcelain, x, roof, z, width + 1.4, 0.75, depth + 1.65)
  box(0xaca99e, x, roof + 0.44, z, width - 0.6, 0.2, depth - 0.55)
  const bays = Math.round((width - 4) / 6.8),
    spacing = (width - 4) / bays
  for (const j of [-1, 1]) {
    const face = z + (j * depth) / 2
    const doorGaps = p.gaps(0, j)
    const openings = p.gaps(1, j)
    const across = (c, y, z, w, h, d, gaps) =>
      ribbon(
        c,
        x - w / 2,
        x + w / 2,
        y,
        z,
        h,
        d,
        gaps.map(([X, r]) => [x + X, r]),
      )
    across(0x9c4832, 0.4, face, width + 0.22, 0.8, 0.55, doorGaps)
    const inGap = (X, pad, gaps) => gaps.some(([a, r]) => Math.abs(a + x - X) < r + pad)
    for (let i = 0; i < 5; i++) {
      const y = i * level
      const gaps = i ? openings : doorGaps
      across(terra, y + 1.96, face, width, 3.82, 0.42, gaps)
      across(i === 0 ? 0x204858 : pane, y + 2.07, face + j * 0.18, width - 3.8, 2.42, 0.26, gaps)
      across(0x72a1a3, y + 2.94, face + j * 0.32, width - 4, 0.41, 0.07, gaps)
      across(porcelain, y + 0.78, face, width - 3.25, 0.22, 0.87, gaps)
      for (let k = (i + top) % 4; k < bays; k += 4)
        if (!inGap(x - width / 2 + 2 + spacing * (k + 0.5), spacing * 0.5, gaps))
          box(
            (i + k) % 3 === 1 ? 0xd2b68c : 0x497c8e,
            x - width / 2 + 2 + spacing * (k + 0.5),
            y + 2,
            face + j * 0.37,
            spacing - 0.32,
            2.1,
            0.04,
          )
    }
    for (let i = 0; i <= bays; i++) {
      const X = x - width / 2 + 2 + i * spacing
      for (const [X0, w] of [
        [X, i % 3 === 0 ? 0.62 : 0.32],
        [X + spacing / 2, 0.12],
      ]) {
        if (X0 > x + width / 2 || inGap(X0, 0.39, openings)) continue
        const start = inGap(X0, 0.39, doorGaps) ? 3.68 : 0
        box(
          w === 0.12 ? 0xdec8af : porcelain,
          X0,
          (roof + start) / 2,
          face + j * (w === 0.12 ? 0.35 : 0),
          w,
          roof - start,
          w === 0.12 ? 0.12 : 0.98,
        )
      }
    }
    const end = x + (j * width) / 2
    if (j === -1) box(terra, end, roof / 2, z, 0.3, roof, depth)
    else {
      for (const s of [-1, 1])
        box(terra, end, roof / 2, z + s * (depth / 4 + 0.65), 0.26, roof, depth / 2 - 1.3)
    }
    box(porcelain, end, roof - 0.3, z, 0.91, 1.25, depth + 0.72)
    // Slim vents in a cream T-shaped reveal on the solid brick ends.
    for (const k of [-1, 1]) {
      const Z = z + k * depth * 0.23
      box(porcelain, end, roof / 2, Z, 0.59, roof - 0.34, 1.65)
      box(glass, end + j * 0.31, roof / 2, Z, 0.15, roof - 1, 0.93)
      box(porcelain, end, roof - 3.32, Z, 0.8, 3.8, 2.85)
      box(steel, end + j * 0.43, roof - 3.32, Z, 0.12, 2.86, 2.06)
      for (let i = 1; i < 5; i++) box(cream, end + j * 0.42, level * i, Z, 0.15, 0.29, 1.14)
    }
    box(porcelain, end - j * 5.6, roof + 1.2, z, 8.7, 2.2, depth * 0.55)
    box(stone, end - j * 5.6, roof + 2.4, z, 9.3, 0.24, depth * 0.61)
  }
  {
    for (let k = -2; k <= 2; k++) {
      const X = x + k * 7.6
      mesh(cube, 0x315772, X, roof + 1.08, z, 7.25, 0.19, 4.4, 0, 0.16)
      box(steel, X, roof + 0.84, z - 1.88, 7.12, 0.63, 0.1)
    }
  }
}

function gallery(u, north, south, pass, west) {
  galleryPlan(u, north, south, pass, west)
  const x = U(u),
    z = W((north + south) / 2),
    length = (south - north) * S + 0.18
  const width = west ? 10 : 6.8
  cover(x, z, width + 1, length, level - 0.59)
  for (let i = 1; i <= 5; i++) {
    const y = level * i
    box(porcelain, x, y, z, width + 0.8, i === 5 ? 1.01 : 0.53, length)
    if (i < 5)
      for (const j of [-1, 1]) {
        const X = x + j * (width / 2 - 0.35)
        const passDoor = west && j === -1 && i <= 2
        for (const h of [0.61, 1.28]) {
          if (!passDoor) box(steel, X, y + h, z, 0.12, 0.08, length)
          else
            for (const side of [-1, 1]) {
              const Z = W(pass) + 1.28 * side
              const edge = z + (length / 2) * side
              box(steel, X, y + h, (Z + edge) / 2, 0.12, 0.08, Math.abs(Z - edge))
            }
        }
        for (let dz = 1; dz < length; dz += 2.4)
          if (!passDoor || Math.abs(z - length / 2 + dz - W(pass)) > 1.28)
            box(steel, X, y + 0.78, z - length / 2 + dz, 0.09, 1.03, 0.09)
      }
  }
  for (let k = 0; k <= 4; k++) {
    const Z = z + length * (k / 4 - 0.5)
    if (Math.abs(Z - W(pass)) < 3.4) continue
    for (const j of [-1, 1]) {
      const X = x + j * (width / 2 - 0.28)
      box(porcelain, X, roof / 2, Z, 0.81, roof, 0.86)
      box(0xb1aca4, X, 0.26, Z, 0.97, 0.52, 1.02)
      block(X, Z, 0.85, 0.88, 4)
    }
    box(0xe6d9c0, x, level - 0.4, Z, width, 0.35, 0.55)
  }
  for (let j of [-1, 1]) box(0xffe4a3, x, level - 0.32, W(pass) + 2 * j, 2.12, 0.14, 0.31)
  if (!west) return
  const mid = U(797),
    gate = W(pass)
  cover(mid, gate, 12.8, 10.21, 3.1)
  box(0xb4a896, mid, 3.47, gate, 12.6, 0.39, 10)
  box(porcelain, mid, 3.77, gate, 12.8, 0.48, 10.21)
  for (const j of [-1, 1]) {
    const Z = gate + j * 4.36
    box(porcelain, mid - 5.4, 1.81, Z, 0.7, 3.62, 0.7)
    block(mid - 5.4, Z, 0.7, 0.7, 3.62)
    box(0xffdf99, mid - 1.6, 3.25, gate + j * 2.1, 4.4, 0.15, 0.21)
  }
  if (pass === 422) sign('公 共 教 学 楼', mid - 9.16, 3.89, gate, 8.16, 0.8, -pi / 2)
}

// Short entrance aprons on the north and south sides of each inner court.
// The two steps use the same run and rise as the apron in wingPlan.
function classroomDoors(u, w, j) {
  const x = U(u),
    z = W(w)
  box(0xeadbbf, x, 3.28, z + j * 0.47, 6.36, 0.82, 0.68)
  box(0x253e42, x, 2.99, z + j * 0.84, 5.47, 0.32, 0.16)
  for (const i of [-2, 2]) {
    const X = x + i * 1.056
    box(i % 2 ? 0x3e6870 : 0x41636d, X, 1.7, z + j * 0.947, 0.96, 2.55, 0.1)
    box(0x94b3ac, X, 2.73, z + j * 1.01, 0.96, 0.36, 0.07)
    box(cream, X, 1.29, z + j * 1.02, 0.96, 0.08, 0.05)
    if (i % 2) box(steel, X - 0.32 * i, 1.42, z + j * 1.1, 0.09, 0.63, 0.085)
  }
  box(0x917d66, x, 3.29, z + j * 1.99, 7.31, 0.25, 3.4)
  box(porcelain, x, 3.49, z + j * 1.99, 7.54, 0.26, 3.58)
  cover(x, z + j * 1.99, 7.54, 3.6, 3.14)
  for (const i of [-1, 1]) {
    box(porcelain, x + i * 3.17, 1.62, z + j * 2.97, 0.43, 3.24, 0.45)
    box(0xffe2a6, x + i * 1.44, 3.14, z + j * 2.54, 1.39, 0.08, 0.33)
  }
  for (let k = 0; k < 2; k++)
    box(
      k === 0 ? 0xc5ae92 : 0xe8d7b8,
      x,
      0.081 + 0.15 * k,
      z + j * (2.05 - 0.19 * k),
      7.14,
      0.16,
      4.03 - 0.39 * k,
    )
  for (const side of [-1, 1]) {
    block(x + side * 3.17, z + j * 2.97, 0.43, 0.45, 3.24)
    block(x + side * 2.39, z + j * 0.52, 1.61, 1.18, 3.19)
    box(cream, x + side * 2.96, 1.55, z + j * 0.48, 0.46, 3.1, 0.75)
  }
  const X = x + 4.54
  box(0x1c574c, X, 1.91, z + j * 0.68, 1.85, 1.43, 0.18)
  for (const i of [-1, 0, 1])
    box(i === 1 ? 0xf1deaf : cream, X + i * 0.54, 1.79, z + j * 0.79, 0.47, 0.89, 0.04)
}
function courtGarden(index) {
  const [west, pass, east] = courts[index]
  const n = classrooms[index][2],
    s = classrooms[index + 1][1]
  gallery(805.5, n, s, west, true)
  gallery(eastGallery(index), n, s, pass, false)
  classroomDoors(817, n, 1)
  classroomDoors(817, s, -1)
  for (const v of [n + 3.8, s - 3.8]) {
    const x1 = U(824),
      x2 = U(east - 8),
      z = W(v)
    for (let x = x1 + 4; x < x2 - 2; x += 12) {
      box(0xbfb299, x, 0.24, z, 6.75, 0.48, 2.4)
      box(0x476039, x, 0.57, z, 6.05, 0.3, 1.65)
      for (const j of [-1, 1])
        box(0x966040, x + j * 1.7, 0.52, z + (v < pass ? 1.36 : -1.36), 2.92, 0.2, 0.56)
      block(x, z, 6.75, 2.4, 0.7)
      for (let i = -3; i <= 3; i++)
        mesh(crown, i % 2 ? 0x8ea958 : 0x72934e, x + i * 0.86, 0.85, z, 0.93, 0.45, 1.09, i * 1.4)
    }
  }
}

function chargingShelter() {
  const x = U(835)
  for (const v of [545, 559]) {
    const z = W(v)
    cover(x, z, 60.75, 6.3, 2.33)
    for (let j = -2; j <= 2; j++) {
      const X = x + 12.15 * j
      mesh(cube, 0x477675, X, 2.74, z, 12, 0.16, 6.3, 0, v === 545 ? 0.1 : -0.1)
      for (const side of [-1, 1]) {
        box(steel, X, 2.45, z + side * 1.97, 11.98, 0.17, 0.15)
        box(steel, X + side * 5.25, 1.25, z, 0.23, 2.5, 0.24)
        block(X + side * 5.25, z, 0.3, 0.3, 2.4)
      }
      box(0x53726f, X, 0.65, z, 10.6, 0.13, 0.22)
      for (let i = -4; i < 5; i++) {
        box(cream, X + i * 1.16, 0.88, z, 0.24, 0.25, 0.27)
        if ((i + j) % 4 === 0) continue
        const px = X + i * 1.16,
          pz = z + (v === 545 ? 1 : -1)
        for (const k of [-1, 1])
          mesh(tube, steel, px, 0.31, pz + k * 0.59, 0.31, 0.11, 0.31, 0, 0, pi / 2)
        box(i % 2 ? 0xf5b739 : 0x36a8ac, px, 0.47, pz, 0.34, 0.29, 1.32)
        box(steel, px, 0.78, pz + 0.21, 0.32, 0.26, 0.7)
        box(steel, px, 0.72, pz - 0.54, 0.1, 0.71, 0.13)
        box(steel, px, 1.08, pz - 0.54, 0.73, 0.09, 0.11)
      }
      block(X, z, 10.6, 3.6, 1)
    }
  }
}

// Administration and conference building. The east portico straddles the cross
// street. The glass drum fans out toward the pond above the lakeside diner.
function administration() {
  const h = 20.8
  function wall(l, n, r, s, top = h) {
    const x = U((l + r) / 2),
      z = W((n + s) / 2),
      w = (r - l) * S,
      d = (s - n) * S
    const isB = n >= 432
    if (isB) {
      for (const j of [-1, 1])
        box(0xbc6648, x + j * (w / 2 - 0.15), (top + 9.11) / 2, z, 0.3, top - 9.11, d)
    } else {
      box(cream, x, top, z, w + 0.84, 0.56, d + 0.88)
      box(0xb3afa0, x, top + 0.31, z, w - 1.1, 0.17, d - 1.2)
    }
    for (const j of [-1, 1]) {
      const edgeX = j === 1 ? r === 674 : l === 632
      const edgeZ = j === 1 ? s === 415 || s === 478 : n === 368 || n === 432
      const openings = !edgeZ
        ? []
        : n === 432
          ? [
              [-15.65, 2.38],
              [2.36, 2.78],
            ]
          : s === 478
            ? []
            : [[0, 2.85]]
      const gaps = openings.map(([a, b]) => [U(653) + a, b])
      for (let i = 0; i < 5; i++) {
        const y = ((i + 0.52) * top) / 5
        if (edgeX) box(glass, x + (j * w) / 2, y, z, 0.26, 2.42, d - 4)
        if (edgeZ)
          ribbon(glass, x - w / 2 + 2, x + w / 2 - 2, y, z + (j * d) / 2, 2.42, 0.23, i ? [] : gaps)
      }
      if (edgeX)
        for (let dz = 2; dz < d - 1.5; dz += 3.25)
          box(0xc77b57, x + (j * w) / 2, top / 2, z - d / 2 + dz, 0.48, top, 0.38)
      if (edgeZ)
        for (let dx = 2; dx < w - 1.5; dx += 3.25)
          if (!gaps.some(([a, b]) => Math.abs(x - w / 2 + dx - a) < b + 0.19))
            box(0xc77b57, x - w / 2 + dx, top / 2, z + (j * d) / 2, 0.47, top, 0.52)
    }
  }
  administrationA()
  administrationB()
  wall(632, 368, 674, 382)
  wall(632, 382, 645, 415)
  wall(645, 405, 674, 415)
  wall(661, 382, 674, 405)
  wall(632, 432, 674, 445)
  wall(664, 445, 674, 478, 21.9)
  const east = U(674)
  // Recess the upper storeys behind tall white piers and a single frieze.
  box(0xab573c, U(667.5), 13.35, W(423.5), 13 * S, 14.9, 17.12 * S)
  box(cream, U(667.5), h, W(423.5), 13 * S + 0.84, 0.56, 17.1 * S)
  for (const [start, end] of [
    [370, 416],
    [429, 467],
  ]) {
    const z = W((start + end) / 2),
      length = (end - start) * S
    box(0x264b55, east + 0.42, h / 2, z, 0.5, h - 0.9, length)
    for (let i = 0; i < 5; i++) {
      box(0x749597, east + 0.72, 3.6 + i * 4.04, z, 0.18, 0.6, length)
      box(terra, east + 0.8, 0.5 + i * 4.04, z, 0.23, 1.06, length)
    }
    for (let i = 0; i <= 10; i++) {
      const Z = z + (i / 10 - 0.5) * length
      box(white, east + 2, h / 2, Z, 1.56, h, 1.31)
      box(stone, east + 2, 0.48, Z, 1.75, 0.96, 1.55)
      block(east + 2, Z, 1.56, 1.38, 5.8)
    }
    box(cream, east + 1.6, h, z, 3.35, 1.38, length + 2)
  }
  const Z = W(422.5)
  cover(U(669), Z, 22, 18.2, 5.46)
  box(0x295260, east + 0.53, 13.15, Z, 0.64, 14.25, 13 * S)
  for (let i = -3; i <= 3; i++) box(cream, east + 0.99, 13.1, Z + 2.13 * i, 0.32, 14.2, 0.25)
  box(cream, east + 1.9, 20.48, Z, 4, 1.07, 18)
  box(stone, east + 1, 5.93, Z, 6.22, 0.93, 18.2)
  sign('行政会议中心', east + 4.13, 6.19, Z, 10, 1.56, pi / 2, '#aa5942')
  for (let i = -2; i <= 2; i++) box(0xffe2a7, U(668) + i * 3.6, 5.86, Z, 0.55, 0.17, 4.2)
  const x = U(666),
    z = W(442),
    r = 30.7 * S
  cyl(0x32606a, x - 9, h - 0.29, z + 8.1, 9.1, 6.35)
  for (let i = 0; i < 4; i++)
    cyl(i === 3 ? cream : steel, x - 9, h - 1.1 + i * 1.4, z + 8.1, 9.32, i === 3 ? 0.77 : 0.22)
  // Only the upper drum is opaque. Leave the restaurant open to the lake.
  for (let i = 0; i < 12; i++) {
    const d = r / 12,
      dist = (i + 0.5) * d,
      w = Math.sqrt(r * r - dist * dist)
    box(0x344c4b, x - w / 2, 13.16, z + dist, w, 8.08, d + 0.03)
  }
  const angle = pi / 2 / 26,
    slope = atan2(5.7, 13.72)
  for (let i = 0; i < 26; i++) {
    const t = (i + 0.5) * angle,
      a = t - pi / 2,
      dx = -cos(t),
      dz = sin(t)
    const strip = (c, R, y, h, depth, tilt = 0) =>
      mesh(cube, c, x + R * dx, y, z + R * dz, angle * R + 0.13, h, depth, a, tilt)
    if (i !== 12 && i !== 13) strip(0x366c72, r + 0.25, 0.28, 0.56, 0.36)
    strip(0xae6443, r + 0.77, 3.41, 1.1, 0.91)
    strip(0xf6d39f, r + 0.92, 3.99, 0.22, 1.1)
    strip([0x38656b, 0x346572, 0x3c7179, 0x426f74][i % 4], r + 4.01, 13.32, 9.66, 0.38, slope)
    for (let k = 0; k <= 10; k++) {
      const R = r + 0.55 + 0.57 * k
      strip(
        k === 10 ? steel : k % 3 === 1 ? 0x89b4af : 0x274952,
        R,
        4.08 + k * 1.37,
        k % 3 === 0 ? 0.26 : 0.16,
        0.45,
      )
    }
    const X = -cos(angle * i),
      D = sin(angle * i)
    if (i !== 13)
      box(i % 3 ? 0x785140 : terra, x + (r + 0.58) * X, 1.93, z + (r + 0.58) * D, 0.27, 3.86, 0.36, a)
    rod(
      0x203d41,
      [x + (r + 0.52) * X, 4, z + (r + 0.52) * D],
      [x + (r + 6.45) * X, 18.49, z + (r + 6.45) * D],
      0.116,
      null,
      cube,
    )
  }
  const d = (r + 1.65) * 0.7071
  sign('湖 畔 餐 厅', x - d, 3.23, z + d, 7.1, 1.25, -pi / 4, '#82442b', '#ffe37c')
  box(terra, U(669), 10.93, W(478) + 0.48, 12.23, 21.86, 1.35)
  box(porcelain, U(669), 10.68, W(478) + 1.15, 3.7, 19.6, 0.54)
  box(steel, U(669), 10.68, W(478) + 1.57, 2.91, 18.96, 0.39)
  for (let i = 1; i <= 7; i++) box(0xb7b59f, U(669), 2.65 * i, W(478) + 1.78, 3.06, 0.18, 0.11)
}

export function academic() {
  classrooms.forEach(([right, north, south]) => wing(802, north, right, south))
  annexes.forEach((_, i) => annexPlan(i))
  classroomDoors(817, classrooms[4][2], 1)
  for (let i = 0; i < courts.length; i++) courtGarden(i)
  chargingShelter()
  administration()
}
