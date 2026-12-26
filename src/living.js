import { outdoorGround } from './outdoorMaterials.js'
import {
  T,
  pi,
  tau,
  sin,
  cos,
  hypot,
  min,
  S,
  U,
  W,
  box,
  cyl,
  block,
  mesh,
  rod,
  sign,
  cream,
  steel,
  ball,
  placement,
} from './engine.js'
import { roads } from './roads.js'
import { paintStreets, streetEdges } from './livingStreets.js'
import {
  angle as hallAngle,
  diningPoint,
  third,
  thirdPoint,
  thirdFrame,
  northSide,
  rotunda,
  siteSide,
} from './diningPlan.js'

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
  mesh(geo, outdoorGround({ map, alphaTest: 0.45 }), hx, 0, hz, 1, 1, 1, 0, -pi / 2)
}

export function livingPlace(u, w) {
  if (hillHeight(U(u), W(w)) > 0.18) return '生活区 · 林间步道'
  if (u > 526 && u < 582 && w > 1006 && w < 1047) return '明德园 · 门诊部'
  if (u > 446 && u < 526 && u + w > 1523 && u + w < 1574) return '明德园 6 号'
  if (u > 480 && u < 535 && w > 1200 && w < 1240) return '格致园南侧 · 施工绕行'
  if (u >= 715 && u < 838 && Math.abs(w - 1368 + (u - 773) * 0.06) < 12.3) return '至善园 · 棕榈道'
  if (u > 536 && u < 579 && Math.abs(w - 1208 - (u - 544) * 1.24) < 7.6) return '谷风路'
  if (u > 475 && u < 549 && w > 1154 && w < 1208) return '生活区入口'
  if (u > 553 && u < 683 && w > 1159 && w < min(1225, 1223.6 - (u - 639) * 0.368)) return '第一食堂'
  if (hypot(u - 690, w - 1371) < 31) return '生活区环岛'
  if (u >= 596 && u < 693 && w > 1244 && w < 1348 && w < 1.1 * (u - 600) + 1285)
    return '至善园 · 三饭四饭'
  if (u > 553 && u < 601 && w > 1240 && w < 1269) return '贝岗村大街 · 施工绕行'
  if (u > 713 && u < 779 && w > 1412 && w < 1468) return '至善园 10 号 · 改造'
  if (u > 709 && u < 838 && w > 1222 && w < 1465) return '至善园'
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
  const near = c.getTransform().a > 5
  const t = c.getTransform()
  if (
    910 * t.d + t.f > c.canvas.height ||
    1550 * t.d + t.f < 0 ||
    285 * t.a + t.e > c.canvas.width ||
    863 * t.a + t.e < 0
  )
    return
  if (mask || mini) return paintStreets(c, mask, mini)
  c.save()
  // Paved terraces and lockers beside the approach roads.
  pave(c, ...diningPoint(-9, -6.3), hallAngle, 28, 13, near)
  pave(c, ...diningPoint(-14, 17.3), hallAngle, 9, 35.55, near)
  pave(c, ...diningPoint(17.8, -8.1), hallAngle, 27.4, 7.5, near)
  pave(c, ...thirdPoint(48, -3.45), third.a, 86, 7.45, near)
  pave(c, ...thirdPoint(3.9, 27.3), thirdFrame(northSide).a, 25.2, 16.6, near)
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
  const forks = roads.filter((r) => ['教学区门岗', '生活区门岗', '明德园 6 号'].includes(r.name))
  const north = [348, 1025, 354, 1019]
  // The brick path wraps the glazed tip and continues towards the works.
  const rim = rotunda.map(([q, d]) => thirdPoint(94.8 + (q - 94.8) * 1.37, 8 + (d - 8) * 1.37))
  const lane = [
    ...rim.flat(),
    ...thirdPoint(
      siteSide.x + 43 * cos(siteSide.a) - 2.32 * sin(siteSide.a),
      siteSide.z - 43 * sin(siteSide.a) - 2.32 * cos(siteSide.a),
    ),
    ...thirdPoint(29.2, 73.1),
  ]
  path(lane, 2.39, '#b9aca2')
  path(lane, 2.05, '#b87965')
  path(north, 12.7, '#d3c4af')
  for (const r of forks) path(r.p, r.width + 1.21, '#dbcdb3')
  path(north, 9.45, '#606872')
  for (const r of forks) path(r.p, r.width, '#69737b')
  c.setLineDash([2.86, 3.55])
  for (const r of forks) if (r.name !== '明德园 6 号') path(r.p, 0.152, '#fff5d5')
  c.setLineDash([])
  stripe(c, 384, 902, 0, 7.6)
  stripe(c, 624, 1026, 0.084, 4.76)
  c.restore()
  paintStreets(c, mask, mini)
}

// Cream freestanding wayfinding totems with a maroon street header. The
// destinations are game destinations, not an assertion about current signage.
function direction(u, w, a, name, items) {
  placement.tr = { x: U(u), z: W(w), a, k: 1, y: 1 }
  box(0xc5bfae, 0, 0.12, 0, 1.76, 0.24, 0.54)
  box(0xede8dc, 0, 1.59, 0, 1.58, 2.95, 0.25)
  box(0xd9d5c9, 0, 1.7, -0.14, 1.52, 2.26, 0.07)
  block(0, 0, 1.6, 0.32, 3.06)
  sign(
    (ctx) => {
      const { width, height } = ctx.canvas
      const row = height * 0.131
      ctx.fillStyle = '#634239'
      ctx.fillRect(0, 0, width, height * 0.182)
      ctx.fillStyle = '#fff9ea'
      ctx.font = 'bold 55px sans-serif'
      ctx.fillText(name, width / 2, height * 0.093)
      ctx.font = 'bold 37px sans-serif'
      for (const [i, item] of items.entries()) {
        const y = height * 0.19 + i * row
        ctx.fillStyle = '#fffbec'
        ctx.fillText(item, width / 2, y + row * 0.5)
        ctx.fillStyle = '#95bb9f'
        ctx.fillRect(12, y + row, width - 24, 1)
      }
    },
    0,
    1.7,
    -0.181,
    1.45,
    2.18,
    pi,
    '#126043',
  )
  sign('中山大学', 0, 2.94, -0.13, 1.17, 0.211, pi, '#ede8dc', '#205343')
  placement.tr = null
}
function plantedRing() {
  const x = U(690),
    z = W(1371)
  // The grass and inner path are on the ground atlas, so the circular
  // stone edging no longer turns into a pentagon at a distance.
  cyl(0xaba993, x, 0.31, z, 0.83, 0.62)
  cyl(0xf4f2db, x, 8.22, z, 0.142, 15.52)
  block(x, z, 1.25, 1.25, 15.9)
  for (let j = 0; j < 9; j++) {
    const a = (j * tau) / 9,
      dx = cos(a),
      dz = sin(a)
    rod(cream, [x, 15.26, z], [x + 1.55 * dx, 17.52, z + 1.55 * dz], 0.065)
    rod(
      cream,
      [x + 1.55 * dx, 17.52, z + 1.55 * dz],
      [x + 1.55 * cos(a + tau / 9), 17.52, z + 1.55 * sin(a + tau / 9)],
      0.045,
    )
    mesh(ball, 0xfff5ce, x + 1.55 * dx, 17.72, z + 1.55 * dz, 0.187, 0.217, 0.187)
  }
  for (const a of [0.4, 2.55, 4.75]) {
    const X = x + 10.55 * cos(a),
      Z = z + 10.55 * sin(a)
    placement.tr = { x: X, z: Z, a: -a, k: 1, y: 1 }
    box(0x94806a, 0, 0.48, 0, 0.55, 0.11, 2.22)
    for (const j of [-1, 1]) box(steel, 0, 0.23, 0.83 * j, 0.41, 0.45, 0.12)
    block(0, 0, 0.55, 2.22, 0.54)
    placement.tr = null
  }
}
export function livingDetails() {
  plantedRing()
  streetEdges()
  direction(511, 1168, 0.73, '谷风路', ['↑ 第一食堂', '← 明德园', '↗ 格致园'])
  direction(541, 1199, 0.9, '谷风路', ['↖ 第一食堂', '← 明德园', '↑ 至善园', '→ 格致园'])
  direction(574, 1234, 0.79, '中二横路', ['← 至善园', '↑ 第三食堂', '↗ 慎思园'])
  direction(660, 1367, 0.86, '生活区', ['← 第三食堂', '↑ 至善园', '→ 慎思园'])
  direction(759, 1380.6, -pi / 2, '至善园', ['↑ 慎思园', '↗ 第三食堂', '→ 明德园'])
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
