// See docs/library-video.md. The two flights, landing and porch are visible in
// BV134411G71H at 07:34–07:47. Counts and all metric dimensions are estimates.
import {
  T,
  abs,
  clamp,
  mesh,
  cube,
  box,
  block,
  cyl,
  oval,
  rod,
  group,
  sign,
  steel,
  placement,
} from './engine.js'

const flight = 14,
  tread = 0.33,
  step = 0.15,
  run = flight * tread
const stairFoot = 98.05,
  mid = stairFoot - run,
  rest = 1.84,
  stairTop = mid - rest - run
const landing = 2 * step * flight,
  halfWidth = 8.25,
  entranceWidth = 9.2
export const southWall = 81,
  southRear = southWall - 7,
  southCeiling = landing + 4.02
const tile = 0xdac9b3,
  terracotta = 0xc58467,
  trim = 0xe0e2d9,
  slate = 0x284c4b
const veneer = 0xa96c50,
  darkGlass = 0x203e46,
  ivory = 0xf1ece2

export function inSouthEntry(x, z, margin = 0) {
  return (
    z >= southRear - 0.2 &&
    z <= stairFoot + margin &&
    abs(x) < (z > stairTop ? halfWidth : entranceWidth) + margin
  )
}
export function atLockers(x, z) {
  return abs(x) < 7.5 && z >= southRear && z < southRear + 3
}
export function southHeight(z) {
  const steps = (foot) => clamp(1 + Math.floor((foot - z) / tread), 0, flight)
  return step * (steps(stairFoot) + steps(mid - rest))
}
// Ease the camera onto and off the stair, including its level landing.
export function southPitch(x, z) {
  if (abs(x) >= halfWidth) return 0
  return 0.25 * clamp((stairFoot + 1 - z) / 2, 0, 1) * clamp((z - stairTop + 1) / 2, 0, 1)
}

function stairs() {
  // One centre stair with a level landing. The intermediate slab shares the same
  // boundaries as the walking surface so there is no extra riser at either joint.
  function slab(z0, z1, h) {
    box(tile, 0, h / 2, (z0 + z1) / 2, 2 * halfWidth, h, z1 - z0)
    for (let x = -7.2; x <= 7.3; x += 1.2)
      box(0xb5a38c, x, h + 0.002, (z0 + z1) / 2, 0.014, 0.005, z1 - z0)
  }
  slab(southRear, stairTop, landing)
  slab(mid - rest, mid, landing / 2)
  // Continuous parapets return to grade even below the slope breaks.
  const profile = new T.Shape()
  profile.moveTo(0, 0)
  profile.lineTo(0, 0.68)
  profile.lineTo(run, landing / 2 + 0.68)
  profile.lineTo(run + rest, landing / 2 + 0.68)
  profile.lineTo(2 * run + rest, landing + 0.68)
  profile.lineTo(2 * run + rest, 0)
  profile.closePath()
  const cheek = new T.ExtrudeGeometry(profile, { depth: 0.42, bevelEnabled: false })
  for (let side of [-1, 1]) {
    const X = side * (halfWidth + 0.16)
    block(X, (stairTop + stairFoot) / 2, 0.44, stairFoot - stairTop, landing + 1)
    box(tile, side * 8.76, landing / 2, (southRear + stairTop) / 2, 1.02, landing, stairTop - southRear)
    mesh(cheek, terracotta, X - 0.21, 0, stairFoot, 1, 1, 1, Math.PI / 2)
    box(0xe6b399, X, landing / 2 + 0.69, mid - rest / 2, 0.49, 0.09, rest)
    rod(terracotta, [X, landing / 2 + 0.91, mid - rest], [X, landing / 2 + 0.91, mid], 0.084)
    // The lamp bases stand at the corners, outside the main walking line.
    const L = side * (halfWidth + 0.4)
    box(terracotta, L, 0.59, stairFoot, 1.04, 1.18, 1.03)
    box(0xdeab92, L, 1.18, stairFoot, 1.12, 0.095, 1.12)
    cyl(steel, L, 1.32, stairFoot, 0.29, 0.2)
    cyl(steel, L, 1.67, stairFoot, 0.12, 0.61)
    cyl(steel, L, 1.96, stairFoot, 0.25, 0.12)
    oval(0xfff2c8, L, 2.31, stairFoot, 0.35, 0.36, 0.35)
    block(L, stairFoot, 1, 1, 2.55)
  }
  for (let start of [stairFoot, mid - rest]) {
    const base = start === stairFoot ? 0 : landing / 2
    for (let i = 0; i < flight; i++) {
      const z = start - (i + 0.5) * tread,
        h = base + (i + 1) * step
      box(i % 2 ? 0xd6c3aa : tile, 0, h / 2, z, 2 * halfWidth, h, tread)
      box(0xf0e0c7, 0, h - 0.018, z + tread / 2, 2 * halfWidth, 0.034, 0.034)
      box(0x9e8975, 0, h - 0.052, z + tread / 2, 2 * halfWidth, 0.025, 0.008)
      for (let k = -6; k <= 6; k++) box(0xb09d89, k * 1.2, h + 0.002, z, 0.012, 0.005, tread)
    }
    for (let side of [-1, 1]) {
      const X = side * (halfWidth + 0.16)
      const slope = Math.atan(step / tread),
        len = Math.hypot(run, landing / 2)
      mesh(cube, 0xe6b399, X, base + landing / 4 + 0.69, start - run / 2, 0.49, 0.09, len, 0, slope)
      rod(terracotta, [X, base + 0.91, start], [X, base + landing / 2 + 0.91, start - run], 0.084)
      for (let k = 0; k <= 3; k++)
        cyl(terracotta, X, base + 0.79 + (k * landing) / 6, start - (k * run) / 3, 0.058, 0.25)
    }
  }
  for (let z = southRear + 1; z < stairTop; z++)
    box(0xb9a996, 0, landing + 0.002, z, halfWidth * 2, 0.005, 0.015)
}

function elevation(emblem) {
  // The outer brick frame surrounds two white grids. Recessed square windows
  // mark the paired inner towers, separate from the two tall round columns.
  for (const j of [-1, 1]) {
    const wing = 31.8 * j
    box(terracotta, j * 45.1, 20.75, 91.66, 3.8, 41.5, 1.62)
    box(veneer, j * 43.16, 20, 91.67, 0.16, 40, 1.68)
    box(darkGlass, wing, 18.65, 91.1, 22.9, 36, 0.32)
    for (let k = 0; k < 5; k++) {
      const y = 9.8 + k * 5.41
      box(0x486975, wing, y, 91.34, 22.9, 4.63, 0.16)
      box(0x739196, wing, y + 1.32, 91.46, 22.9, 0.69, 0.08)
      box(0x1d3642, wing, y - 1.35, 91.46, 22.9, 0.31, 0.08)
      box(0x849698, wing, y + 0.89, 91.73, 23, 0.16, 0.94)
      box(trim, wing, y - 2.7, 91.85, 23.1, 0.86, 1.28)
    }
    for (let i = 0; i <= 8; i++) {
      const x = wing + (i - 4) * 2.85
      box(trim, x, 20.61, 91.91, 0.44, 27.27, 1.19)
      if (i < 8) box(steel, x + 1.425, 20.61, 91.51, 0.08, 27.27, 0.17)
    }
    box(trim, wing, 35.16, 91.9, 23.08, 2.38, 1.26)
    box(0x4c5352, wing, 38.12, 91.22, 22.95, 3.55, 0.27)
    for (let i = -3; i <= 3; i++) box(0x878983, wing + 3 * i, 38.12, 91.42, 0.2, 3.56, 0.34)
    for (let y of [4.25, 5.35, 6.45]) box(0x699396, wing, y, 91.46, 22.9, 0.86, 0.22)
    box(veneer, wing, 1.85, 91.55, 23.1, 3.7, 0.94)
    box(0x192731, wing, 1.69, 92.06, 7.2, 3.42, 0.12)
    box(terracotta, wing, 3.57, 92.5, 8.4, 0.55, 1.55)
    for (let k of [-1, 1]) box(terracotta, wing + 3.85 * k, 1.72, 92.48, 0.54, 3.44, 1.41)
    // Deep reveals around each small window.
    const tower = 15.52 * j
    box(terracotta, tower, 18.74, 92.09, 9.82, 37.48, 2.1)
    for (let k = 0; k < 5; k++)
      for (let offset of [-2.01, 2.01]) {
        const x = tower + offset,
          y = 8.8 + 5.79 * k
        box(veneer, x, y, 93.16, 1.25, 1.36, 0.09)
        box(0x273a42, x, y + 0.06, 93.22, 1.04, 1.1, 0.08)
        box(0xe0a788, x, y - 0.56, 93.27, 1.2, 0.12, 0.3)
      }
    for (let i = 1; i < 24; i++) box(0xb6785c, tower, i * 1.56, 93.15, 9.82, 0.017, 0.024)
    block(tower, 92.1, 9.82, 2.2, 37.5)
    block(wing, 91.76, 23.1, 1.52, 36)
    block(wing, 92.87, 8.4, 0.8, 3.8)
    block(45.1 * j, 91.68, 3.8, 1.62, 41.5)
    box(0x2a353b, 9.96 * j, 20.1, 91.2, 1.38, 39.6, 0.39)
    box(trim, 9.35 * j, 21, 91.69, 0.38, 36.95, 1.32)
    for (let i = 0; i < 6; i++) box(ivory, 9.94 * j, 7.12 + i * 5.4, 91.9, 1.56, 0.86, 1.32)
    const X = j * 8.48
    cyl(ivory, X, 22, 87.75, 0.94, 35.8)
    cyl(0xe0dbce, X, 39.13, 87.75, 1.19, 1.25)
    for (let i = 1; i < 21; i++) cyl(0xb5b3ad, X, landing + i * 1.69, 87.75, 0.955, 0.061)
    block(X, 87.75, 1.9, 1.9, 40)
  }
  box(terracotta, 0, 40.73, 91.7, 94, 2.05, 2.9)
  box(0xc99176, 0, 41.78, 91.68, 94, 0.15, 3)
  box(0x674941, 0, 39.71, 84, 20.2, 0.24, 17.7)
  // Open upper galleries behind the entrance. The seal uses the original
  // in-game artwork shared with the north side.
  box(darkGlass, 0, 24.51, 74.2, 18.44, 30.5, 0.24)
  for (let j of [-1, 1]) {
    box(0xa6aaa3, 9.17 * j, 24.45, 81, 0.28, 30.6, 14)
    for (let k = 0; k < 7; k++)
      for (let y of [22.1, 26.5, 30.9, 35.3])
        box(darkGlass, 8.98 * j, y, 75.31 + 1.75 * k, 0.16, 2.7, 1.08)
  }
  for (let y of [22.3, 28, 34.4]) {
    box(trim, 0, y, 79, 18.38, 1.69, 4.72)
    box(0x6c8181, 0, y + 1.14, 81.2, 18.3, 0.54, 0.12)
  }
  box(0x3d666e, 0, 14.44, 86.81, 16.75, 11.39, 0.47)
  for (let k = -5; k <= 5; k++) {
    const x = k * 1.52
    box(k % 3 === 0 ? 0x547a7e : 0x507579, x, 14.39, 87.08, 1.49, 10.97, 0.11)
    box(0x91aeab, x + 0.74, 14.43, 87.17, 0.042, 11.05, 0.06)
  }
  for (let y of [9.33, 12.6, 16.6, 19.64]) box(0x8eacaa, 0, y, 87.19, 16.7, 0.065, 0.09)
  box(0x739393, 0, 9.23, 87.27, 16.68, 0.85, 0.44)
  sign('中 山 大 学 图 书 馆', 0, 18.22, 87.25, 13.4, 1.44, 0, '#507579', '#f5f3e3')
  mesh(new T.PlaneGeometry(3.76, 3.76), emblem, 0, 14.56, 87.26, 1, 1, 1)
}
function lobby() {
  const wall = southWall,
    rear = southRear
  // Local heights in this section are relative to the walkable lobby.
  placement.level = landing
  box(0xe6e1cc, 0, 2.06, rear, 13.36, 4.22, 0.26)
  box(0xe6e1cc, 0, 3.72, rear, 18.4, 0.74, 0.26)
  box(0xc9c2af, 0, 4.37, (rear + 87.4) / 2, 18.46, 0.49, 87.4 - rear)
  box(0x2c5149, 0, 1.51, rear + 0.26, 2.1, 3.1, 0.38)
  box(0x0c2731, 0, 1.55, rear + 0.48, 1.51, 1.02, 0.09)
  sign('图书预约', 0, 1.61, rear + 0.54, 1.34, 0.43, 0, '#3e827d')
  block(0, rear + 0.25, 2.1, 0.6, landing + 3.1)
  const glass = new T.MeshPhongMaterial({
    color: 0x7fb6b1,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    shininess: 55,
  })
  for (let j of [-1, 1]) {
    const X = 3.92 * j
    box(0x233b41, X, 1.25, rear + 0.55, 5.14, 2.5, 0.66)
    block(X, rear + 0.55, 5.14, 0.72, landing + 2.55)
    sign('入馆 ↑', j * 7.76, 3.73, rear + 0.16, 2.18, 0.46, 0)
    for (let r = 0; r < 5; r++)
      for (let k = 0; k < 7; k++) {
        let xx = X + (k - 3) * 0.716,
          yy = 0.34 + r * 0.445
        box((r + k) % 3 ? 0xd1d4ca : 0xb8c8c4, xx, yy, rear + 0.91, 0.69, 0.427, 0.09)
        box(0x34625c, xx + 0.2, yy + 0.08, rear + 0.96, 0.134, 0.048, 0.019)
        box(steel, xx + 0.21, yy - 0.024, rear + 0.97, 0.068, 0.021, 0.023)
      }
    sign('预约书柜   ' + (X < 0 ? 'A' : 'B'), X, 2.78, rear + 0.98, 3.86, 0.57, 0)
    box(0xb88061, 9.21 * j, 2.07, rear + 3.5, 0.41, 4.18, 7)
    box(0x314446, 9.12 * j, 2.07, 84.12, 0.35, 4.18, 6.24)
    for (let i = 0; i < 10; i++) box(0x243737, 8.9 * j, 2, 81.37 + i * 0.58, 0.12, 4, 0.085)
    block(5.55 * j, wall, 7.49, 0.35, landing + 4.12)
    box(glass, 5.55 * j, 1.62, wall, 7.49, 3.24, 0.07)
    for (let i = 1; i <= 5; i++) box(slate, j * 1.82 * i, 2.07, wall, 0.096, 4.14, 0.19)
    for (let h of [0.08, 1.04, 2.17]) box(slate, j * 6.43, h, wall, 5.49, 0.08, 0.19)
    box(0x336199, j * 2.71, 1.39, wall + 0.05, 1.72, 0.08, 0.07)
    // Blue safety bands and round glass markings appear in the doorway close-up.
    oval(0x516298, j * 2.71, 1.93, wall + 0.085, 0.123, 0.123, 0.025)
    oval(0xd4e4eb, j * 2.71, 1.93, wall + 0.116, 0.064, 0.064, 0.012)
    // Potted foliage at the sheltered edge.
    cyl(veneer, j * 7.51, 0.35, 85.17, 0.48, 0.7)
    for (let k = -2; k <= 2; k++)
      oval(
        k % 2 ? 0x45814f : 0x698f51,
        j * 7.51 + k * 0.16,
        1.03 + 0.22 * Math.cos(k),
        85.17 + (k % 2) * 0.15,
        0.24,
        0.54,
        0.34,
      )
    block(7.51 * j, 85.17, 1, 1, 1.45)
  }
  box(0x609b95, 0, 3.69, wall, 18.4, 0.91, 0.1)
  for (let y of [3.22, 4.1]) box(slate, 0, y, wall, 18.4, 0.14, 0.19)
  for (let x = -6; x <= 6; x += 3)
    for (let z of [77, 80, 83, 86]) cyl(0xfff4d7, x, 4.11, z, 0.118, 0.065)
  const doors = []
  for (let j of [-1, 1]) {
    const panel = group(undefined, j * 0.91, landing, wall + 0.17)
    box(glass, 0, 1.59, 0, 1.8, 3.14, 0.065, 0, panel)
    for (let k of [-1, 1]) box(steel, 0.884 * k, 1.59, 0, 0.052, 3.14, 0.103, 0, panel)
    for (let h of [0.045, 3.15]) box(trim, 0, h, 0, 1.82, 0.07, 0.094, 0, panel)
    box(0x336199, 0, 1.39, 0, 1.76, 0.08, 0.105, 0, panel)
    cyl(trim, -0.72 * j, 1.26, 0.097, 0.036, 0.82, panel)
    oval(0x516298, 0, 1.93, 0.085, 0.123, 0.123, 0.025, panel)
    oval(0xd4e4eb, 0, 1.93, 0.116, 0.064, 0.064, 0.012, panel)
    doors.push(panel)
  }
  return function updateDoors(x, z, dt) {
    const target = abs(x) < 3.4 && abs(z - wall) < 3.7 ? 2.69 : 0.91
    for (const [i, panel] of doors.entries()) {
      const end = i === 0 ? -target : target
      panel.position.x += clamp(end - panel.position.x, -4.8 * dt, 4.8 * dt)
    }
  }
}
export function buildSouthEntrance(emblem) {
  placement.level = 0
  elevation(emblem)
  stairs()
  const update = lobby()
  placement.level = null
  return update
}
