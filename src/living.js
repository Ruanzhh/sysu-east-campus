import {
  T,
  pi,
  tau,
  abs,
  sin,
  cos,
  hypot,
  min,
  max,
  clamp,
  S,
  U,
  W,
  box,
  cyl,
  block,
  mesh,
  sign,
  cream,
  steel,
  stone,
  ball,
  placement,
} from './engine.js'
import { roads } from './roads.js'
import { angle as hallAngle, diningPoint } from './diningPlan.js'

const summit = [533, 1115],
  rx = 45 * S,
  rz = 60 * S
const hx = U(summit[0]),
  hz = W(summit[1])
// The grove between the clinic, the east return lane and first dining hall
// is shown in relief on the plan. Height and trail elevations are estimates.
export function hillHeight(x, z) {
  const f = 1 - ((x - hx) / rx) ** 2 - ((z - hz) / rz) ** 2
  return f > 0 ? min(10.4, 10.63 * f * f) : 0
}
export function hillMesh(map, width, height) {
  const geo = new T.PlaneGeometry(2 * rx, 2 * rz, 55, 74)
  const { position: p, uv } = geo.attributes
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = -p.getY(i)
    p.setZ(i, hillHeight(hx + x, hz + z) - 0.015)
    uv.setXY(i, (summit[0] + x / S) / width, 1 - (summit[1] + z / S) / height)
  }
  p.needsUpdate = uv.needsUpdate = true
  geo.computeVertexNormals()
  mesh(geo, new T.MeshLambertMaterial({ map, alphaTest: 0.45 }), hx, 0, hz, 1, 1, 1, 0, -pi / 2)
}

export function livingPlace(u, w) {
  if (hillHeight(U(u), W(w)) > 0.18) return '生活区 · 林间步道'
  if (u > 526 && u < 582 && w > 1006 && w < 1047) return '明德园 · 门诊部'
  if (u > 446 && u < 526 && u + w > 1523 && u + w < 1574) return '明德园 6 号'
  if (u > 480 && u < 535 && w > 1200 && w < 1240) return '格致园南侧 · 施工绕行'
  if (u > 475 && u < 549 && w > 1154 && w < 1208) return '生活区入口'
  if (u > 553 && u < 683 && w > 1159 && w < 1225) return '第一食堂'
  if (hypot(u - 690, w - 1371) < 31) return '生活区环岛'
  if (u >= 596 && u < 693 && w > 1244 && w < 1348 && w < 1.1 * (u - 600) + 1285)
    return '至善园 · 三饭四饭'
  if (u > 553 && u < 601 && w > 1240 && w < 1269) return '贝岗村大街 · 施工绕行'
  if (u > 713 && u < 779 && w > 1412 && w < 1468) return '至善园 10 号 · 改造'
  return ''
}
function stripe(c, u, w, a, width) {
  c.save()
  c.translate(u, w)
  c.rotate(-a)
  c.fillStyle = '#fff3d7'
  const n = Math.floor(width / 2.1)
  for (let i = -n; i <= n; i++) c.fillRect(i * 1.03 - 0.265, -1.93, 0.53, 3.86)
  c.restore()
}
function pave(c, u, w, angle, width, depth, pattern) {
  c.save()
  c.translate(u, w)
  c.rotate(-angle)
  c.fillStyle = '#d4c5ad'
  c.fillRect(-width / 2, -depth / 2, width, depth)
  if (pattern) {
    c.fillStyle = '#b5a48e'
    for (let x = -width / 2; x < width / 2; x += 1.32) c.fillRect(x, -depth / 2, 0.055, depth)
    for (let z = -depth / 2; z < depth / 2; z += 1.32) c.fillRect(-width / 2, z, width, 0.055)
  }
  c.restore()
}
// All drawing here is in university-plan units, including the bridge approaches.
export function livingPaving(c, mask, mini) {
  if (mask || mini) return
  const near = c.getTransform().a > 5
  const t = c.getTransform()
  if (
    950 * t.d + t.f > c.canvas.height ||
    1550 * t.d + t.f < 0 ||
    285 * t.a + t.e > c.canvas.width ||
    863 * t.a + t.e < 0
  )
    return
  c.save()
  // Paved terraces and lockers beside the approach roads.
  pave(c, ...diningPoint(-9, -6.3), hallAngle, 28, 13, near)
  pave(c, ...diningPoint(-14, 17.3), hallAngle, 9, 35.55, near)
  pave(c, ...diningPoint(17.8, -8.1), hallAngle, 27.4, 7.5, near)
  pave(c, 486, 1048.4, 0.744, 77.7, 5.1, near)
  pave(c, 533, 1027, 0.08, 10.05, 22.2, near)
  const path = (p, width, color) => {
    c.beginPath()
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  // Asphalt continues smoothly past the crest into the fork. On the other
  // side of the junction the narrower paths are paved in warm concrete.
  c.lineJoin = c.lineCap = 'round'
  const forks = roads.filter((r) =>
    [
      '生活区入口',
      '教学区门岗',
      '生活区门岗',
      '第一食堂',
      '中二横路',
      '明德园 6 号',
      '生活区环岛',
    ].includes(r.name),
  )
  const north = [348, 1025, 354, 1019]
  // Red pavers along the two streets meet at the foot of the exterior stairs.
  const walk = [551, 1209, 580.2, 1241, 610.5, 1229.4, 636.5, 1218.9, 680.6, 1206.3]
  path(walk, 5.58, '#cbb8a1')
  path(walk, 4.98, '#b86e55')
  path(north, 12.7, '#d3c4af')
  for (const r of forks) path(r.p, r.width + 1.21, '#dbcdb3')
  path(north, 9.45, '#606872')
  for (const r of forks) path(r.p, r.width, '#69737b')
  c.setLineDash([2.86, 3.55])
  for (const r of forks)
    if (r.name !== '生活区环岛' && r.name !== '明德园 6 号') path(r.p, 0.152, '#fff5d5')
  c.setLineDash([])
  for (const [u, w, a, d] of [
    [384, 902, 0, 7.6],
    [518.6, 1190.2, pi / 4, 12.9],
    [524, 1200, 0.77, 8.36],
    [557, 1199, 2.3, 6.6],
    [555, 1220, 0.72, 7.18],
    [610, 1160, 1.57, 6.42],
    [693, 1242, 0.07, 5.32],
    [723, 1371, pi / 2, 6.11],
    [689, 1211, 1.22, 8.12],
    [676, 1354, 0.7, 5.61],
    [624, 1026, 0.084, 4.76],
  ])
    stripe(c, u, w, a, d)
  c.lineWidth = 0.51
  c.strokeStyle = '#ecdfc4'
  c.beginPath()
  c.arc(690, 1371, 18.78, 0, tau)
  c.stroke()
  c.restore()
}

// Direction signs face riders as they leave the cutting. Separate the visible
// signs from the green arrow that points to the player's current destination.
function direction(u, w, a, items) {
  placement.tr = { x: U(u), z: W(w), a, k: 1, y: 1 }
  cyl(0x24494b, 0, 1.93, 0, 0.084, 3.86)
  cyl(steel, 0, 0.31, 0, 0.18, 0.62)
  block(0, 0, 0.23, 0.23, 3.94)
  for (const [i, s] of items.entries()) {
    const h = 3.59 - i * 0.875
    box(0x275652, 0, h, 0, 5.45, 0.808, 0.15)
    sign(s, 0, h, -0.081, 5.32, 0.753, pi, '#175952')
  }
  placement.tr = null
}
function plantedRing() {
  const x = U(690),
    z = W(1371)
  cyl(0xb6ae97, x, 0.12, z, 18.17 * S, 0.26)
  cyl(0x85aa52, x, 0.27, z, 17.76 * S, 0.12)
  for (let i = 0; i < 74; i++) {
    const a = (i * tau) / 74,
      r = 19.33
    mesh(ball, i % 3 ? 0x427847 : 0x5b903e, x + r * cos(a), 0.75, z + r * sin(a), 1.8, 0.61, 1.51, -a)
    for (const dt of [-0.034, 0, 0.034])
      mesh(
        ball,
        i % 6 > 2 ? 0xe6bb63 : 0xfa856d,
        x + 20.06 * cos(a + dt),
        1.11,
        z + 20.06 * sin(a + dt),
        0.26,
        0.22,
        0.21,
      )
  }
}
export function livingDetails() {
  plantedRing()
  direction(511, 1168, 0.73, ['第一食堂 ↑', '格致园 ↗'])
  direction(541, 1199, 0.9, ['← 第一食堂', '格致园 →'])
  direction(574, 1234, 0.79, ['← 生活区东门', '慎思园 ↑'])
  direction(660, 1367, 0.86, ['← 三饭 · 四饭', '至善园 ↑'])
  direction(747, 1375, -pi / 2, ['慎思园 ↑', '明德园 →'])
  const z = W(1115)
  cyl(0xaa9270, hx, 10.28, z, 5.41, 0.23)
  cyl(0xe2ceb1, hx, 10.396, z, 4.93, 0.032)
  for (const a of [-0.92, -0.1]) {
    const x = hx + 4.76 * cos(a),
      Z = z + 4.76 * sin(a)
    box(0x975f42, x, 10.92, Z, 0.71, 0.16, 2.74, -a)
    for (const j of [-1, 1])
      box(steel, x + j * 0.98 * sin(a), 10.64, Z + j * 0.98 * cos(a), 0.33, 0.48, 0.22, -a)
    block(x, Z, 0.89, 2.45, 0.63)
  }
}
