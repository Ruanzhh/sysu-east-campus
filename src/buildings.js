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
  tube,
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

function building(x, z, w, d, f, name, rot = pi, col = brick, style = 0) {
  const h = f * 2.85 + 0.7
  block(x, z, w, d, h, name)
  box(col, x, h * 0.5, z, w, h, d)
  box(cream, x, h + 0.16, z, w + 0.9, 0.46, d + 0.8)
  box(0xb3b2a4, x, h + 0.46, z, w - 1, 0.24, d - 1)
  for (let a of [-1, 1]) {
    let Z = z + a * d * 0.5
    for (let i = 0; i < f; i++) {
      const y = 1.76 + i * 2.85
      box(glass, x, y, Z, w - 2.2, 1.75, 0.26)
      box(cream, x, y - 0.92, Z, w - 1, 0.21, style ? 1.6 : 0.62)
      box(0x98bdbb, x, y + 0.54, Z + a * 0.15, w - 2.2, 0.22, 0.08)
      if (style) box(steel, x, y - 0.22, Z + a * 0.73, w - 1, 0.08, 0.08)
      box(glass, x + w * 0.5 * a, y, z, 0.14, 1.3, d * 0.58)
    }
    for (let i = -w / 2 + 1.3; i < w / 2 - 0.6; i += 2.25)
      box(i % 3 < 0.5 ? cream : stone, x + i, h / 2, Z, 0.24, h, 0.44)
    for (let j of [-1, 1]) {
      box(col, x + j * (w / 2 - 1.1), h / 2, Z, 1.95, h, 0.6)
      box(cream, x + j * (w / 2 - 2.25), h / 2, Z, 0.34, h, 1)
    }
    box(cream, x, 3, Z, 8, 0.36, 3.4)
    box(steel, x, 1.5, Z, 4.3, 3, 1)
  }
  for (let i = 0; i < 3; i++) box(stone, x + rnd(-w * 0.35, w * 0.35), h + 1, z, 2.2, 1.1, 1.6)
  if (name) sign(name, x, 3.64, z + cos(rot) * (d / 2 + 1.74), min(w * 0.7, 8), 1.21, rot)
}
function site(u, w, a, b, f, n = '', angle = 0, style = 0, dir = pi, col = brick) {
  placement.tr = { x: U(u), z: W(w), k: 1, y: 1, a: angle }
  placement.level = grade(W(w) + S * (abs(cos(angle)) * b + abs(sin(angle)) * a) * 0.5)
  building(0, 0, a * S, b * S, f, n, dir, col, style)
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
  gymHalf = 10
export function gymHeight(x, z, margin = 0) {
  if (z < gymFoot - margin || z > gymEnd || abs(x - gymX) > gymHalf + margin) return 0
  return gymStep * min(gymCount, 1 + Math.floor((z + margin - gymFoot) / gymRun))
}
function gym() {
  site(731, 754, 61, 65, 4, '体育馆', 0, 0, pi, 0xd88755)
  // North wall of the gym as seen from the library landing (BV134411G71H, 07:53).
  const gx = gymX,
    gz = W(721)
  box(0xb2785d, gx, 17.5, W(754), 74, 12.4, 79.2)
  box(0x595b59, gx, 24, W(754), 82, 1.94, 86)
  box(0xbbb7aa, gx, 25.05, W(754), 82.2, 0.36, 86.2)
  box(0x33515b, gx, 12.7, gz - 0.68, 70, 21, 0.95)
  for (let i = -11; i <= 11; i++) box(steel, gx + i * 2.78, 19.3, gz - 1.36, 0.36, 7.8, 0.7)
  for (const j of [-1, 1]) {
    box(0xd9d7c8, gx + j * 30.8, 12.6, gz - 1.26, 11.2, 21.3, 1.41)
    for (let k = -2; k <= 2; k++) box(0x998e80, gx + j * 30.8 + k * 2.18, 12.6, gz - 2, 0.23, 21.5, 0.45)
  }
  box(0xbb785f, gx, 9.28, gz - 2.1, 43.7, 18.56, 3.84)
  box(0xc98a6b, gx, 11.2, gz - 4.05, 23.9, 6.35, 0.1)
  for (let y of [6.8, 15.1, 18.4]) box(0x995f53, gx, y, gz - 4.11, 43.6, 0.21, 0.25)
  for (let j of [-1, 1]) {
    box(steel, gx + j * 14.4, 10, gz - 4.1, 1.28, 1.72, 0.19)
    box(steel, gx + j * 19, 2.07, gz - 4.1, 2.1, 4.14, 0.25)
  }
  block(gx, gz - 2.05, 43.8, 4.33, 18.56)
  // Keep the east and west approaches clear through the last road sample.
  for (let j of [-1, 1]) {
    for (let i of [1, 4, 7])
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
  for (let j of [-1, 1]) {
    const x = gx + j * (gymHalf + 8.5)
    mesh(turf, 0x90b855, x - 8.5, 0, gymEnd, 1, 1, 1, pi / 2)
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
  for (let i = 0; i < 5; i++) {
    site(840, 365 + i * 38, 74, 11, 4, '公共教学楼', 0, 0, 0, 0xd57042)
    if (i > 0 && i < 4) site(886, 359 + i * 38, 18, 14, 4)
  }
  site(648, 392, 49, 43, 5, '行政会议中心', 0, 0, 0)
  site(650, 452, 44, 47, 5, '行政楼', 0, 0, 0)
  for (let i = 0; i < 4; i++) {
    mesh(tube, 0x327182, U(653), 2 + i * 3, W(470), 22 + i * 1.2, 3, 11 + i * 1.1)
    mesh(tube, stone, U(653), 3.45 + i * 3, W(470), 22.6 + i * 1.2, 0.21, 11 + i * 1.1)
  }
  sign('湖 畔 餐 厅', U(653), 2.7, W(479.3), 9, 1.4, 0)
  gym()
  site(823, 727, 18, 104, 3, '体育场看台')
  site(573, 747, 56, 43, 2, '游泳池', 0, 0, 0, 0x80acbe)
  for (let [u, w] of [
    [452, 885],
    [901, 728],
  ])
    for (let j of [-1, 1]) {
      for (let i of [-1, 1]) box(white, U(u + i * 3), 1.15, W(w + j * 48), 0.14, 2.3, 0.14)
      box(white, U(u), 2.3, W(w + j * 48), 7.3, 0.14, 0.14)
    }
  for (let [u, w, a, d, n, r] of [
    [837, 150, 70, 50, '兰园 1 号', 0],
    [935, 122, 67, 47, '兰园 1 号', 0],
    [1043, 146, 65, 45, '兰园 2 号', 0],
    [1080, 220, 63, 44, '兰园 3 号', -0.53],
    [1033, 296, 47, 36, '兰园 4 号', -0.4],
    [940, 230, 72, 72, '超算中心', 0],
    [844, 220, 71, 36, '兰园 5 号', 0],
    [610, 265, 92, 35, '兰园 6 号', 0.59],
    [500, 448, 63, 31, '信息管理学院', 0],
    [426, 495, 68, 25, '政治与公共事务管理学院', 0],
    [293, 592, 53, 32, '樱园 2 号', 0],
    [313, 636, 58, 20, '樱园 3 号', 0],
    [253, 677, 62, 23, '樱园 3 号', 0],
    [216, 715, 55, 20, '樱园 3 号', 0],
    [155, 806, 56, 20, '樱园 4 号', 0],
    [155, 852, 61, 17, '樱园 4 号', 0],
    [155, 897, 62, 18, '樱园 4 号', 0],
    [942, 445, 45, 74, '化学学院', -0.3],
    [923, 508, 42, 44, '筱园 1 号', -0.3],
    [904, 562, 38, 53, '筱园 1 号', -0.3],
    [611, 600, 59, 21, '筱园 2 号', 0],
    [564, 637, 64, 18, '筱园 2 号', 0],
    [525, 670, 60, 15, '心理学系', 0],
    [464, 710, 32, 50, '传播与设计学院', 0.62],
    [372, 779, 66, 20, '筱园 4 号', 0.62],
    [332, 815, 66, 17, '筱园 4 号', 0.48],
  ])
    site(u, w, a, d, 4, n, r)
  for (let [u, w, n] of [
    [635, 950, 1],
    [595, 986, 2],
    [646, 999, 3],
    [649, 1046, 5],
    [596, 1050, 8],
    [651, 1091, 7],
    [601, 1097, 10],
    [654, 1136, 9],
    [605, 1141, 12],
  ])
    site(u, w, 37, 17, 7, '明德园 ' + n + ' 号', 0.08, 1)
  site(492, 1054, 64, 24, 4, '明德园 6 号', 0.71)
  site(557, 1029, 31, 25, 3, '门诊部')
  site(603, 1199, 59, 28, 3, '第一、第五食堂', 0.65, 0, pi, 0xca784c)
  site(650, 1182, 49, 28, 3, '第一、第五食堂', 0.06)
  site(416, 1219, 83, 15, 7, '格致园', 0.75, 1)
  site(442, 1248, 88, 15, 7, '格致园', 0.75, 1)
  site(384, 1167, 86, 16, 7, '格致园', 0.76, 1)
  site(650, 1285, 41, 42, 3, '第三、第四食堂', 0.39)
  for (let [u, w, n] of [
    [790, 1235, 1],
    [722, 1241, 2],
    [800, 1285, 3],
    [720, 1292, 4],
    [805, 1332, 5],
    [739, 1337, 6],
    [810, 1391, 7],
    [745, 1395, 8],
    [814, 1440, 9],
    [752, 1446, 10],
  ])
    site(u, w, 48, 18, 7, '至善园 ' + n + ' 号', 0.09, 1)
  for (let [u, w, n] of [
    [567, 1308, 1],
    [507, 1349, 2],
    [600, 1344, 3],
    [539, 1389, 4],
    [622, 1376, 5],
    [576, 1415, 6],
    [648, 1416, 7],
    [604, 1450, 8],
    [682, 1459, 9],
    [632, 1486, 10],
  ])
    site(u, w, n >= 9 ? 30 : n < 5 ? 32 : 41, 16, 7, '慎思园 ' + n + ' 号', 0.55, 1)
  for (let j of [-1, 1]) {
    box(0xaf503d, U(730 + j * 9), 1.3, W(172), 18, 2.6, 2)
    box(cream, U(730 + j * 9), 2.65, W(172), 18.1, 0.2, 2.2)
    sign(
      j > 0 ? '中 山 大 学' : '广州校区东校园',
      U(730 + j * 9),
      1.35,
      W(172) + 1.04,
      14,
      1.9,
      0,
      '#a54f36',
    )
    block(U(730 + j * 9), W(172), 15, 2, 2.5)
  }
  // Aligned retaining walls and portals keep the through lane separate from the ring road.
  function rail(a, b, c, d, half, high, roof = false) {
    let L = hypot(c - a, d - b) * S
    placement.tr = { x: U((a + c) / 2), z: W((b + d) / 2), k: 1, y: 1, a: atan2(c - a, d - b) }
    for (let j of [-1, 1]) {
      box(roof ? 0xddd8c8 : stone, j * half, high * 0.5, 0, 0.42, high, L + 0.3)
      block(j * half, 0, 0.42, L, high)
      box(roof ? 0x38827e : steel, j * half, high * 0.68, 0, 0.5, roof ? 0.46 : 0.11, L)
      for (let i = 2; i < L; i += 4)
        box(roof ? stone : steel, j * half, 0.66, i - L / 2, 0.56, 1.35, 0.3)
    }
    if (roof) {
      box(stone, 0, high + 0.12, 0, 2 * half + 0.6, 0.6, L + 0.4)
      const light = new T.MeshBasicMaterial({ color: 0xfffad8 })
      for (let i = 1; i < L; i += 6) box(light, 0, high - 0.25, i - L / 2, 3.5, 0.1, 0.45)
    }
    placement.tr = null
  }
  rail(377, 1052, 455, 1127, 8.5, 6.2, true)
  rail(455, 1127, 513, 1189, 8.5, 6.2, true)
  rail(628, 871, 649, 917, 3.64, 1.15)
  for (let u of [710, 750]) rail(u, 233, u, 291, 5.95, 1.1)
  rail(949, 337, 959, 309, 7.8, 1.1)
  rail(400, 641, 434, 683, 15.9, 1.05)
  rail(584, 576, 616, 548, 8.8, 1.2)
  for (let [u, w, n, a] of [
    [374, 1049, '中环路隧道', -2.32],
    [516, 1192, '中环路隧道', 0.76],
    [710, 239, '逸 仙 道', 0],
    [750, 239, '逸 仙 道', 0],
    [684, 681, '筱园西路', 0],
    [921, 386, '筱园东路', 2.81],
    [287, 703, '谷河北路', 0.9],
    [552, 1206, '第一食堂 →', -0.78],
  ]) {
    let xx = U(u),
      zz = W(w)
    sign(n, xx, 4.92, zz, 7, 1.37, a)
    for (let j of [-1, 1])
      cyl(
        steel,
        xx + j * (n.includes('隧道') ? 7.8 : 3.36) * cos(a),
        2.45,
        zz - j * (n.includes('隧道') ? 7.8 : 3.36) * sin(a),
        0.08,
        4.9,
      )
  }
}
