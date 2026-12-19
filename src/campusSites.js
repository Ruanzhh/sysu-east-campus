// Survey plan coordinates. Used by both the 3D model and room pose validation.
export const businessSchool = '管理学院 · 兰园 6 号'
export function collegeProfile(name) {
  if (name === businessSchool) return { floors: 6, pitch: 3.86, limit: 24.8 }
  if (name === '超算中心') return { floors: 5, pitch: 3.96, limit: 21.5 }
  return { floors: 4, pitch: 3.36, limit: 16.3 }
}
export const collegeSites = [
  [837, 150, 70, 50, '兰园 1 号', 0],
  [935, 122, 67, 47, '兰园 1 号', 0],
  [1043, 146, 65, 45, '兰园 2 号', 0],
  [1080, 220, 63, 44, '兰园 3 号', -0.53],
  [1033, 296, 47, 36, '兰园 4 号', -0.4],
  [940, 230, 72, 72, '超算中心', 0],
  [844, 220, 71, 36, '兰园 5 号', 0],
  [610, 265, 92, 35, businessSchool, 0.59],
  [500, 448, 63, 31, '信息管理学院', 0],
  [426, 495, 68, 25, '政治与公共事务管理学院', 0],
  [293, 592, 53, 32, '樱园 2 号', 0],
  [313, 636, 58, 20, '樱园 3 号', 0],
  [253, 677, 62, 23, '樱园 3 号', 0],
  [216, 715, 55, 20, '樱园 3 号', 0],
  [155, 806, 56, 20, '樱园 4 号', 0],
  [155, 852, 61, 17, '樱园 4 号', 0],
  [155, 897, 62, 18, '樱园 4 号', 0],
  [464, 710, 32, 50, '传播与设计学院', 0.62],
  // The original proxy boxes intersected by 13 map units at the bend.
  // Shorten just the facing ends, keeping both outer ends in place.
  [375.2, 776.72, 58.2, 20, '筱园 4 号', 0.62],
  [328.54, 816.8, 58.2, 17, '筱园 4 号', 0.48],
]
export const classrooms = [
  // east end, north and south wall
  [880, 361, 371],
  [878, 396, 407],
  [872, 435, 446],
  [865, 472, 484],
  [864, 512, 523],
]
export const courts = [
  // west entrance, inner path, east gallery, road junction
  [383, 379, 875, 932, 385],
  [422, 418, 875, 921, 420],
  [460, 455, 868, 910, 455],
  [498, 493, 860, 897, 493],
]
export const ends = [875, 875, 868, 860, 860]
export const eastGallery = (index) => Math.min(ends[index], ends[index + 1])
export const annexes = [
  [874, 389, 896, 402],
  [875, 426, 900, 441],
  [868, 463, 893, 477],
  [860, 502, 877, 514],
]
export const mingde = [
  [640, 951, 1, -1],
  [593, 984, 2, 1],
  [645, 998, 3, -1],
  [649, 1046, 5, -1],
  [599, 1050, 8, 1],
  [653, 1090, 7, -1],
  [603, 1094, 10, 1],
  [657, 1134, 9, -1],
  [607, 1139, 12, 1],
]
export const zhishan = [
  [794, 1235, 1, 52],
  [726, 1241, 2, 55],
  [800, 1284, 3, 49],
  [731, 1290, 4, 50],
  [805, 1330, 5, 48],
  [741, 1336, 6, 46],
  [810, 1391, 7, 48],
  [747, 1398, 8, 49],
  [815, 1438, 9, 48],
  [751, 1444, 10, 49, true], // 2026 宿舍改造，沿用 construction.js 围挡
]
export const shensi = [
  [627, 1376, 5, 49],
  [571, 1416, 6, 49],
  [652, 1417, 7, 49],
  [601, 1452, 8, 48],
  [679, 1462, 9, 41],
  [635, 1489, 10, 41],
]

const highSites = []
function heightLimit(u, v, w, d, a, top) {
  const c = Math.cos(a),
    s = Math.sin(a)
  highSites.push({ u, v, w: w / 2 + 0.1, d: d / 2 + 0.1, c, s, top })
}
heightLimit(653, 391.5, 42, 47, 0, 22)
// Leave the open courts between teaching blocks at street level.
for (const [i, [right, north, south]] of classrooms.entries()) {
  heightLimit((802 + right) / 2, (north + south) / 2, right - 802, south - north, 0, 20.8)
  if (!courts[i]) continue
  const end = classrooms[i + 1][1]
  heightLimit(805.5, (south + end) / 2, 10 * 0.825, end - south, 0, 20.8)
  heightLimit(eastGallery(i), (south + end) / 2, 6.8 * 0.825, end - south, 0, 20.8)
  heightLimit(805.5 - 11.55 * 0.825, courts[i][0], 13.1 * 0.825, 10.6 * 0.825, 0, 13.1)
}
for (const [u, v] of [
  [364, 1191],
  [407, 1149],
])
  heightLimit(u, v, 41.65 * 0.825, 25.1 * 0.825, 0.755, 16.1)
for (const j of [-1, 1]) {
  const shift = j * 21 * 0.825
  heightLimit(
    432 + Math.sin(0.748) * shift,
    1223 + Math.cos(0.748) * shift,
    130 * 0.825,
    15.1 * 0.825,
    0.748,
    20.8,
  )
}
for (const [u, v, w, d, name, a] of collegeSites) heightLimit(u, v, w, d, a, collegeProfile(name).limit)
for (const [u, v] of mingde) heightLimit(u, v, 38.6, 22, 0.08, 18.6)
for (const [u, v, , length, closed] of zhishan) if (!closed) heightLimit(u, v, length, 22, 0.092, 18.6)
for (const [u, v, , length] of shensi) heightLimit(u, v, length, 22, 0.582, 18.6)

// The wire format uses absolute walking height. Allow for position rounding
// at the perimeter, without lifting the cap in the rest of the campus.
import { roofBounds } from './roofBounds.js'
export function upperFloorAllowed(x, z, h, reach = 0) {
  if (
    roofBounds.some(([a, b, w, d, t, y]) => {
      if (
        h > y + 0.03 ||
        (!reach && h < y - (y === 41.65 ? 13.3 : y === 27.5 ? 18 : y === 21.6 ? 0.03 : 6))
      )
        return false
      const c = Math.cos(t),
        s = Math.sin(t)
      return (
        Math.abs((x - a) * c - (z - b) * s) <= w + 0.05 + reach &&
        Math.abs((x - a) * s + (z - b) * c) <= d + 0.05 + reach
      )
    })
  )
    return true
  if (x >= -316 - reach && x <= -89 + reach && z >= 14 - reach && z <= 142 + reach && h <= 23.7)
    return true
  if (Math.abs(x) <= 47.1 && z >= 2.9 && z <= 74.1 && h <= 28.5) return true
  const u = (x * 165) / 200 + 730,
    v = (z * 165) / 200 + 570
  if (
    h <= 13.98 &&
    ((u >= 548 && u <= 684 && v >= 1161 && v <= 1243) ||
      (u >= 605 && u <= 689 && v >= 1243 && v <= 1341))
  )
    return true
  return highSites.some(
    (b) =>
      h <= b.top &&
      Math.abs((u - b.u) * b.c - (v - b.v) * b.s) <= b.w &&
      Math.abs((u - b.u) * b.s + (v - b.v) * b.c) <= b.d,
  )
}
