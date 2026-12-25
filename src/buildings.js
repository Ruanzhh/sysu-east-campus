import { outdoorGround } from './outdoorMaterials.js'
import { academic } from './academic.js'
import { collegeSites, collegeProfile } from './campusSites.js'
import { collegeRooms } from './collegeRooms.js'
import { gymHall } from './gymHall.js'
import { ribbon } from './indoorKit.js'
import { waterside } from './waterside.js'
import { sports } from './sports.js'
import { northAxis } from './northAxis.js'
import { buildConstruction } from './construction.js'
import { buildBridge } from './bridge.js'
import { buildWestBank } from './westBank.js'
import { buildGates } from './gates.js'
import { buildTunnel } from './tunnel.js'
import { residences } from './residences.js'
import {
  T,
  pi,
  sin,
  cos,
  abs,
  min,
  hypot,
  atan2,
  rnd,
  cube,
  placement,
  grade,
  mesh,
  box,
  cyl,
  rod,
  sign,
  cream,
  brick,
  white,
  stone,
  glass,
  steel,
  S,
  U,
  W,
  block,
} from './engine.js'

function site(u, v, width, depth, name, angle) {
  const w = width * S,
    d = depth * S
  const tower = name === '超算中心'
  const { floors, pitch } = collegeProfile(name)
  const h = floors * pitch + 0.7
  const col = tower ? 0x936553 : brick
  placement.tr = { x: U(u), z: W(v), k: 1, y: 1, a: angle }
  const reach = (abs(cos(angle)) * d + abs(sin(angle)) * w) * 0.5
  placement.level = grade(W(v) - reach) + 0.14
  const footing = placement.level - grade(W(v) + reach)
  box(0xa18c78, 0, -footing / 2 - 0.05, 0, w, footing, d)
  collegeRooms(w, d, floors, name, pitch)
  box(cream, 0, h + 0.16, 0, w + 0.9, 0.46, d + 0.8)
  box(0xb3b2a4, 0, h + 0.46, 0, w - 1, 0.24, d - 1)
  for (const side of [-1, 1]) {
    const Z = (side * d) / 2
    const opening = [[0, 2.36]]
    box(col, side * (w / 2 - 0.09), h / 2, 0, 0.24, h, d)
    ribbon(col, -w / 2, w / 2, h / 2, Z, h, 0.28, opening)
    box(col, 0, (h + 2.6) / 2, Z, 4.72, h - 2.6, 0.28)
    for (let i = 0; i < floors; i++) {
      const y = 1.79 + i * pitch,
        cut = i ? [] : opening
      ribbon(glass, -w / 2 + 1.1, w / 2 - 1.1, y, Z + side * 0.16, 1.75, 0.21, cut)
      ribbon(cream, -w / 2 + 0.5, w / 2 - 0.5, y - 0.92, Z, 0.21, 0.77, cut)
      ribbon(0x98bdbb, -w / 2 + 1.1, w / 2 - 1.1, y + 0.54, Z + side * 0.28, 0.22, 0.08, cut)
      box(glass, w * 0.5 * side, y, 0, 0.14, 1.3, d * 0.58)
    }
    for (let i = -w / 2 + 1.3; i < w / 2 - 0.6; i += 2.25) {
      const start = abs(i) < 2.59 ? 3 : 0
      box(i % 3 < 0.5 ? cream : stone, i, (h + start) / 2, Z + side * 0.16, 0.24, h - start, 0.44)
    }
    for (const j of [-1, 1]) {
      box(col, j * (w / 2 - 1.1), h / 2, Z, 1.95, h, 0.6)
      box(cream, j * (w / 2 - 2.25), h / 2, Z, 0.34, h, 1)
      box(steel, j * 2.56, 1.35, Z, 0.36, 2.7, 0.84)
      box(0xffebaf, j * 1.88, 2.74, Z + side * 0.88, 1.6, 0.11, 0.52)
    }
    box(cream, 0, 2.96, Z, 8, 0.36, 3.4)
    sign(name, 0, 3.55, Z + side * 1.74, 8, 1.04, side < 0 ? pi : 0)
  }
  for (let i = 0; i < 3; i++) box(stone, rnd(-w * 0.35, w * 0.35), h + 1, 0, 2.2, 1.1, 1.6)
  placement.level = null
  placement.tr = null
}
// The gym forecourt in the reverse shot from the library (BV134411G71H, 07:55).
// The landmark pickup stays on the flat apron, in front of the raised terrace.
const gymX = U(731),
  gymFoot = 166.8,
  gymEnd = W(721) - 3.9,
  gymRun = 0.54,
  gymStep = 0.15,
  gymCount = 14,
  gymHalf = 10,
  rearWall = W(787),
  rearFoot = W(799),
  rearCount = 21,
  rearHalf = 14.7
export function gymHeight(x, z, margin = 0) {
  if (z >= rearWall && z <= rearFoot + margin && abs(x - gymX) <= rearHalf + margin)
    return gymStep * min(rearCount, 1 + Math.floor((rearFoot + margin - z) / gymRun))
  if (z < gymFoot - margin || z > gymEnd || abs(x - gymX) > gymHalf + margin) return 0
  return gymStep * min(gymCount, 1 + Math.floor((z + margin - gymFoot) / gymRun))
}
// Southern facade and the long west elevation visible from the basketball courts.
function gymExterior() {
  const x = gymX,
    z = W(754)
  gymHall(x, z, gymCount * gymStep, rearCount * gymStep, W(721) - gymEnd)
  for (const j of [-1, 1]) {
    const side = x + j * 37.25
    box(0x374d52, side, 14.42, z, 0.94, 15.7, 76)
    box(0xf3e0c7, side, 6.83, z, 3.19, 0.6, 77)
    box(0xe7d9c3, side, 22.34, z, 3.12, 0.82, 78)
    for (let k = -19; k <= 19; k++) {
      box(0xe9e0cc, side + j * 0.96, 14.6, z + 1.92 * k, 1.79, 15.6, 0.37)
      if (k % 2 === 0) box(steel, side, 4.41, z + 1.92 * k, 0.42, 1.25, 2.3)
    }
    for (const v of [-24, 0, 24]) {
      box(steel, side, 1.76, z + v, 0.99, 3.52, 5.61)
      box(stone, side, 3.71, z + v, 3.8, 0.35, 7.24)
      block(side, z + v, 1.11, 5.63, 3.62)
    }
    box(0xbb6246, x + j * 25.5, 3.06, rearWall + 1.07, 20.96, 6.12, 3.84)
    block(x + j * 25.5, rearWall + 1.07, 20.96, 3.84, 6.12)
    box(0xdacea9, x + j * 29.7, 15.23, rearWall + 1.56, 12.9, 16.61, 5.1)
  }
  ribbon(0x29434a, x - 14.8, x + 14.8, 5.12, rearWall + 0.23, 5.23, 0.58, [[x, 3.75]])
  for (let i = -7; i <= 7; i++)
    if (abs(i) >= 2) box(0x756a58, x + i * 1.97, 5.6, rearWall + 0.66, 0.15, 4.92, 0.21)
  box(0x453f34, x, 14.77, rearWall + 1.5, 47.1, 15.7, 4.1)
  box(0xe4d4bf, x, 15.64, rearWall + 3.55, 45.3, 14.63, 1)
  for (let i = -18; i <= 18; i++) box(0xf5edda, x + i * 1.22, 15.47, rearWall + 4.23, 0.25, 14.51, 0.57)
  box(0xe5d8be, x, 8.18, rearWall + 2.33, 46.9, 0.29, 5.4)
  const h = rearCount * gymStep,
    top = rearFoot - rearCount * gymRun
  box(0xbfb6a3, x, h / 2, (rearWall + top) / 2, rearHalf * 2, h, top - rearWall)
  for (let i = 0; i < rearCount; i++) {
    const y = (i + 1) * gymStep,
      Z = rearFoot - (i + 0.5) * gymRun
    box(0xbcae99, x, y / 2, Z, rearHalf * 2, y, gymRun)
    box(cream, x, y - 0.018, Z + gymRun / 2 - 0.038, rearHalf * 2, 0.04, 0.074)
  }
  for (const j of [-1, 1]) {
    const X = x + j * rearHalf
    box(0xa65640, X + j * 0.48, h / 2, (top + rearWall) / 2, 0.99, h + 0.81, top - rearWall)
    block(X + j * 0.48, (rearFoot + rearWall) / 2, 0.99, rearFoot - rearWall, 2.81)
    for (let i = 0; i <= rearCount; i += 3)
      box(steel, X, (rearCount - i) * gymStep + 0.47, top + i * gymRun, 0.084, 0.94, 0.084)
    rod(steel, [X, h + 0.94, top], [X, 0.94, rearFoot], 0.077)
    rod(stone, [X + j * 0.48, h + 0.35, top], [X + j * 0.48, 0.34, rearFoot], 0.88, null, cube)
  }
}
function gym() {
  gymExterior()
  // North wall of the gym as seen from the library landing (BV134411G71H, 07:53).
  const gx = gymX,
    gz = W(721)
  box(0xb2785d, gx, 15.13, rearWall - 0.13, 74, 16.23, 0.27)
  box(0x595b59, gx, 24, W(754), 82, 1.94, 86)
  box(0xbbb7aa, gx, 25.05, W(754), 82.2, 0.36, 86.2)
  box(0x33515b, gx, 14.68, gz - 0.68, 70, 17.11, 0.95)
  ribbon(0x33515b, gx - 35, gx + 35, 3.04, gz - 0.68, 6.12, 0.95, [[gx, 2.96]])
  for (let i = -11; i <= 11; i++) box(steel, gx + i * 2.78, 19.3, gz - 1.36, 0.36, 7.8, 0.7)
  for (const j of [-1, 1]) {
    box(0xd9d7c8, gx + j * 30.8, 12.6, gz - 1.26, 11.2, 21.3, 1.41)
    for (let k = -2; k <= 2; k++) box(0x998e80, gx + j * 30.8 + k * 2.18, 12.6, gz - 2, 0.23, 21.5, 0.45)
  }
  box(0xbb785f, gx, 12.05, gz - 2.1, 43.7, 13.02, 3.84)
  ribbon(0xbb785f, gx - 21.85, gx + 21.85, 2.77, gz - 2.1, 5.54, 3.84, [[gx, 2.96]])
  box(0xc98a6b, gx, 11.2, gz - 4.05, 23.9, 6.35, 0.1)
  for (let y of [6.8, 15.1, 18.4]) box(0x995f53, gx, y, gz - 4.11, 43.6, 0.21, 0.25)
  for (let j of [-1, 1]) {
    box(steel, gx + j * 14.4, 10, gz - 4.1, 1.28, 1.72, 0.19)
    box(steel, gx + j * 19, 2.07, gz - 4.1, 2.1, 4.14, 0.25)
  }
  for (const j of [-1, 1]) block(gx + j * 12.43, gz - 2.05, 18.94, 4.33, 18.56)
  // Keep the east and west approaches clear through the last road sample.
  for (let j of [-1, 1]) {
    for (let i of [4, 7])
      box(0x34464b, gx + j * i, 3.55, gz - 4.13, i === 1 ? 1.18 : 0.88, i === 1 ? 3.25 : 1.84, 0.28)
    box(0xbd7b60, gx + j * 24.65, 2.82, gz - 2.27, 5.6, 5.64, 3.46)
    box(0x483e38, gx + j * 24.65, 3.12, gz - 4.02, 4.4, 2.55, 0.21)
    block(gx + j * 24.65, gz - 2.27, 5.6, 3.46, 5.64)
  }
  sign('体育馆', gx, 5.95, gz - 4.27, 4.6, 1.15, pi, '#955c49')

  const h = gymCount * gymStep,
    top = gymFoot + gymCount * gymRun
  box(0xc3b9a6, gx, h / 2, (top + gymEnd) / 2, gymHalf * 2, h, gymEnd - top)
  for (let i = 0; i < gymCount; i++) {
    const y = (i + 1) * gymStep,
      z = gymFoot + (i + 0.5) * gymRun
    box(0xb9ae9e, gx, y / 2, z, gymHalf * 2, y, gymRun)
    box(0xe1d5c1, gx, y - 0.025, z - 0.24, gymHalf * 2, 0.05, 0.07)
  }
  // Sloping lawn on both sides with a light coping along the steps.
  const edge = new T.Shape()
  edge.moveTo(0, 0)
  edge.lineTo(0, h)
  edge.lineTo(gymEnd - top, h)
  edge.lineTo(gymEnd - 146.6, 0.07)
  edge.lineTo(gymEnd - 146.6, 0)
  edge.closePath()
  const turf = new T.ExtrudeGeometry(edge, { depth: 17, bevelEnabled: false })
  const grassBank = outdoorGround({ color: 0x90b855 })
  for (let j of [-1, 1]) {
    const x = gx + j * (gymHalf + 8.5)
    mesh(turf, grassBank, x - 8.5, 0, gymEnd, 1, 1, 1, pi / 2)
    block(x, (gymEnd + 146.6) / 2, 17, gymEnd - 146.6, h)
    const side = gx + j * gymHalf
    rod(cream, [side, 0.17, gymFoot], [side, h + 0.1, top], 0.16)
    const lamp = gx + j * 12.2
    cyl(white, lamp, 4.7, 157, 0.105, 8.96)
    rod(white, [lamp, 9.18, 157], [lamp - j * 0.87, 10.37, 157], 0.11)
    box(cream, lamp - j * 1.32, 10.38, 157, 1.18, 0.15, 0.42)
  }
  // Dark plinth visible in both ground-level views. Its inscription is unreadable.
  box(0x594a43, gx, 1.06, 169.85, 5.5, 2.12, 2.82)
  box(0x6b5149, gx, 2.34, 169.85, 5.14, 0.56, 2.61)
  block(gx, 169.85, 5.5, 2.82, 2.62)
}
export function buildCampus() {
  academic()
  waterside()
  gym()
  sports()
  for (const siteData of collegeSites) site(...siteData)
  residences()
  buildConstruction()
  northAxis()
  buildTunnel()
  buildGates()
  buildWestBank()
  function rail(a, b, c, d, half, high) {
    const L = hypot(c - a, d - b) * S
    placement.tr = { x: U((a + c) / 2), z: W((b + d) / 2), k: 1, y: 1, a: atan2(c - a, d - b) }
    for (const j of [-1, 1]) {
      box(stone, j * half, high * 0.5, 0, 0.42, high, L + 0.3)
      block(j * half, 0, 0.42, L, high)
      box(steel, j * half, high * 0.68, 0, 0.5, 0.11, L)
      for (let i = 2; i < L; i += 4) box(steel, j * half, 0.66, i - L / 2, 0.56, 1.35, 0.3)
    }
    placement.tr = null
  }
  buildBridge()

  rail(949, 337, 959, 309, 7.8, 1.1)
  rail(400, 641, 434, 683, 15.9, 1.05)

  for (let [u, w, n, a] of [
    [710, 239, '逸 仙 道', 0],
    [750, 239, '逸 仙 道', 0],
    [684, 681, '筱园西路', 0],
    [921, 386, '筱园东路', 2.81],
    [287, 703, '谷河北路', 0.9],
  ]) {
    let xx = U(u),
      zz = W(w)
    sign(n, xx, 4.92, zz, 7, 1.37, a)
    for (let j of [-1, 1]) cyl(steel, xx + j * 3.36 * cos(a), 2.45, zz - j * 3.36 * sin(a), 0.08, 4.9)
  }
}
