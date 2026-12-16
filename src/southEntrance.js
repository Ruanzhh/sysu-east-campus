// The 2024 campus plan shows a central stair and two approach paths.
// The library lists the reservation lockers at the southern 1F entrance.
// Dimensions, glazing, door motion and vestibule layout are visual estimates.
import { T, abs, clamp, box, block, cyl, rod, group, sign, steel } from './engine.js'

const stairFoot = 98.05,
  count = 7,
  tread = 0.38,
  step = 0.15
const landing = step * count,
  stairTop = stairFoot - count * tread
const wall = 91,
  entranceWidth = 9.2
const tile = 0xd7c3aa,
  terracotta = 0xb57558,
  trim = 0xd0d3c9,
  slate = 0x213c43
const veneer = 0x995d41,
  darkGlass = 0x234452,
  ivory = 0xe6e0d2

export function inSouthEntry(x, z, margin = 0) {
  if (z < 83.8 || z > stairFoot + margin) return false
  return abs(x) < (z > stairTop ? 5.25 : entranceWidth) + margin
}
export function atLockers(x, z) {
  return abs(x) < 7.5 && z >= 84 && z < 87
}
export function southHeight(z) {
  return step * clamp(1 + Math.floor((stairFoot - z) / tread), 0, count)
}
function stairs() {
  // Rest the landing on the lower street datum, independently of the north steps.
  box(tile, 0, landing / 2, (84 + stairTop) / 2, 18.4, landing, stairTop - 84)
  for (let n = 0; n < count; n++) {
    const z = stairFoot - (n + 0.5) * tread,
      h = (n + 1) * step
    box(n % 2 ? 0xbaa793 : tile, 0, h / 2, z, 10.6, h, tread + 0.004)
    box(0xf4ddbb, 0, h - 0.022, z + 0.18, 10.6, 0.04, 0.028)
    for (let k = -4; k <= 4; k++) box(0x93826e, k * 1.08, h + 0.004, z, 0.011, 0.008, 0.35)
  }
  for (let j of [-1, 1]) {
    // Cheek walls and railings end before the asphalt, preserving the east-west route.
    const X = 5.36 * j
    for (let k = 0; k < count; k++) {
      const h = (k + 1) * step + 0.28
      box(terracotta, X, h / 2, stairFoot - (k + 0.5) * tread, 0.39, h, tread + 0.006)
    }
    block(X, (stairFoot + stairTop) / 2, 0.4, stairFoot - stairTop, 1.9)
    for (let i = 0; i <= 4; i++) {
      const t = i / 4
      cyl(steel, X, 0.595 + landing * t, stairFoot - t * tread * count, 0.036, 0.9)
    }
    for (let h of [0.68, 1.02]) rod(steel, [X, h, stairFoot], [X, h + landing, stairTop], 0.047)
    box(veneer, 7.42 * j, landing / 2, stairTop - 0.09, 4, 0.99, 0.24)
    box(terracotta, 9.19 * j, 0.68, 93.2, 0.4, 1.36, 4.6)
    block(9.19 * j, 93.2, 0.4, 4.6, 1.5)
    block(7.42 * j, stairTop - 0.09, 4, 0.24, 1.15)
    for (let k = 0; k < 5; k++) cyl(steel, 9.1 * j, 1.55, 91.1 + k, 0.038, 1)
    rod(steel, [9.1 * j, 2.04, 91.1], [9.1 * j, 2.04, 95.15], 0.05)
  }
  for (let X = -9; X <= 9; X++) box(0xb39b85, X, landing + 0.004, 89.7, 0.016, 0.009, 11.35)
  for (let z = 84.25; z < 95.39; z += 0.8) box(0xb39b85, 0, landing + 0.004, z, 18.4, 0.009, 0.017)
  box(0x3c5751, 0, landing + 0.016, 91.95, 4.2, 0.026, 1.5)
}

function elevation() {
  for (let j of [-1, 1]) {
    // Deep side reveals, horizontal stone brise-soleil and glazed ends.
    for (let row = 0; row < 8; row++) {
      const y = 3.25 + row * 4.62
      const glass = row % 2 ? 0x356374 : 0x305568
      for (let bay = 0; bay < 3; bay++) {
        const X = j * (16.8 + bay * 10.7)
        box(darkGlass, X, y, 91.12, 9.96, 3.16, 0.28)
        box(glass, X, y + 0.48, 91.29, 9.94, 1.97, 0.08)
        box(0x81a5a8, X, y + 0.84, 91.38, 9.9, 0.084, 0.12)
        box(trim, X, y - 1.65, 91.53, 10.2, 0.21, 1.17)
        for (let k = -3; k <= 3; k++) box(0x9ea9a3, X + k * 1.415, y, 91.36, 0.083, 3.18, 0.15)
      }
    }
    for (let k = 0; k < 4; k++) {
      const X = j * (11.46 + k * 10.7)
      box(terracotta, X, 19.56, 91.51, 0.94, 39.12, 1.06)
      for (let m = 1; m < 25; m++) box(veneer, X, m * 1.54, 92.054, 0.95, 0.021, 0.045)
    }
    box(terracotta, j * 45.2, 19.75, 91.32, 3.43, 39.5, 0.78)
    box(0xe5ded2, j * 10.5, 21.55, 91.68, 1.17, 35.6, 1.53)
    box(0xf4f0e3, j * 9.78, 22.4, 91.92, 0.27, 34.1, 0.46)
  }
  // Recessed central glazing and sunshades.
  box(0x173941, 0, 22.55, 91.1, 20, 33.3, 0.28)
  for (let r = 0; r < 7; r++) {
    const y = 8.55 + r * 4.57
    for (let i = -4; i <= 4; i++) {
      box((i + r) % 3 === 0 ? 0x50828b : 0x3e747f, i * 2.14, y, 91.3, 2.09, 3.83, 0.1)
      box(0x85aba9, i * 2.14, y + 0.88, 91.4, 2.13, 0.065, 0.08)
    }
    box(0x6f9391, 0, y - 2, 91.48, 19.6, 0.33, 0.48)
    box(trim, 0, y - 2.25, 91.68, 19.6, 0.1, 1.27)
  }
  for (let i = 0; i <= 9; i++) box(trim, (i - 4.5) * 2.14, 22.72, 91.63, 0.11, 32.86, 0.58)
  box(terracotta, 0, 40.7, 91.24, 94, 2.07, 0.54)
  box(0xe0b391, 0, 41.76, 91.22, 94.12, 0.14, 0.87)
  for (let k = -23; k <= 23; k++) box(veneer, k * 2, 40.62, 91.52, 0.025, 1.95, 0.04)
}

function portico() {
  box(0x535b59, 0, 5.6, 94.33, 21.7, 0.39, 7.04)
  box(ivory, 0, 5.98, 94.38, 22.28, 0.54, 7.3)
  box(slate, 0, 5.78, 98.06, 20.99, 0.73, 0.09)
  sign('中 山 大 学 图 书 馆    ·    南 门', 0, 5.79, 98.12, 20.98, 0.725, 0, '#203e42', '#fff4d0')
  for (let i = -24; i <= 24; i++) box(0xb87c4b, i * 0.42, 5.355, 94.3, 0.16, 0.092, 6.82)
  const glow = new T.MeshBasicMaterial({ color: 0xffedb8 })
  for (let z of [87.6, 92.9, 96.7]) box(glow, 0, 5.28, z, 16.9, 0.052, 0.15)
  for (let j of [-1, 1]) {
    const X = j * 8.23
    cyl(ivory, X, 3.16, 94.8, 0.35, 4.56)
    cyl(0x74685e, X, 1.27, 94.8, 0.435, 0.45)
    cyl(0xa89f90, X, 5.14, 94.8, 0.436, 0.44)
    block(X, 94.8, 0.75, 0.75, 5.5)
    box(terracotta, j * 10.4, 2.74, 92.05, 2, 5.48, 2.26)
    block(j * 10.4, 92.05, 2, 2.26, 5.48)
    for (let k = 1; k < 8; k++) box(veneer, j * 10.4, k * 0.66, 93.19, 2.015, 0.026, 0.037)
    sign(j > 0 ? '图书馆' : '南 门', 10.4 * j, 2.65, 93.21, 1.45, 0.59, 0)
  }
}
function lockerBank(X) {
  box(0x233b41, X, 2.3, 84.55, 5.93, 2.5, 0.66)
  block(X, 84.55, 5.93, 0.72, 2.55)
  for (let r = 0; r < 5; r++)
    for (let k = 0; k < 8; k++) {
      let xx = X + (k - 3.5) * 0.716,
        yy = 1.39 + r * 0.445
      box((r + k) % 3 ? 0xd1d4ca : 0xb8c8c4, xx, yy, 84.906, 0.693, 0.427, 0.09)
      box(0x34625c, xx + 0.202, yy + 0.08, 84.96, 0.134, 0.048, 0.019)
      box(steel, xx + 0.212, yy - 0.024, 84.97, 0.068, 0.021, 0.023)
    }
  sign('预约书柜   ' + (X < 0 ? 'A' : 'B'), X, 3.83, 84.98, 3.86, 0.57, 0)
}

function lobby() {
  box(0xede3c8, 0, 3.39, 83.96, 18.4, 5, 0.28)
  box(0xd2c4ac, 0, 5.49, 87.56, 18.45, 0.32, 7.07)
  box(0x2d514d, 0, 2.58, 84.23, 2.1, 3.12, 0.38)
  box(0x0c2731, 0, 2.58, 84.46, 1.52, 1.01, 0.09)
  sign('图书预约', 0, 2.66, 84.52, 1.34, 0.43, 0, '#3e827d')
  box(0x1c302f, 0, 1.77, 84.47, 1.15, 0.17, 0.14)
  block(0, 84.23, 2.1, 0.6, 4.14)
  for (let j of [-1, 1]) {
    lockerBank(4.36 * j)
    box(0xb88061, j * 9.21, 3.36, 87.6, 0.41, 4.77, 7.6)
    for (let i = 0; i < 14; i++) box(0xdbac7d, 8.98 * j, 3.23, 84.62 + 0.45 * i, 0.17, 4.25, 0.13)
    block(j * 5.55, wall, 7.49, 0.35, 5.38)
    box(slate, j * 5.55, 1.17, wall, 7.49, 0.24, 0.25)
    box(steel, j * 5.55, 4.53, wall, 7.49, 0.22, 0.25)
    for (let i = 1; i <= 5; i++) box(trim, j * 1.82 * i, 3.17, wall, 0.09, 4.34, 0.2)
    box(steel, j * 5.55, 2.47, wall, 7.49, 0.085, 0.18)
  }
  box(slate, 0, 4.26, wall, 3.76, 0.29, 0.52)
  box(steel, 0, 5.22, wall, 18.4, 0.18, 0.26)
  const glass = new T.MeshPhongMaterial({
    color: 0x83c8cb,
    transparent: true,
    opacity: 0.31,
    depthWrite: false,
    shininess: 55,
  })
  box(glass, 0, 4.81, wall, 18.4, 0.74, 0.059)
  const doors = []
  for (let j of [-1, 1]) {
    box(glass, j * 5.55, 2.73, wall, 7.49, 3.37, 0.065)
    const panel = group(undefined, j * 0.91, 0, wall + 0.17)
    box(glass, 0, 2.58, 0, 1.8, 3.05, 0.065, 0, panel)
    for (let k of [-1, 1]) box(trim, 0.884 * k, 2.58, 0, 0.064, 3.05, 0.103, 0, panel)
    for (let h of [1.09, 2.32, 4.05]) box(trim, 0, h, 0, 1.82, 0.07, 0.094, 0, panel)
    box(0x178578, 0, 2.44, 0, 1.76, 0.13, 0.105, 0, panel)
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

export function buildSouthEntrance() {
  elevation()
  stairs()
  portico()
  return lobby()
}
