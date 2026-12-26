// Plan units throughout. The same centrelines supply the atlas, navigation,
// roadside furniture and riding tests. No bitmap from the survey ships here.
import { roads } from './roads.js'
import { mingde, zhishan, shensi } from './campusSites.js'
import { S, U, W, box, block, cyl, canvas, pi, tau, sin, cos, hypot, clamp } from './engine.js'

const streets = roads.filter((r) => r.walk)
// Rounded returns between road edges. Each pair of arms starts at the
// intersection and bends towards the other along a short quadratic fillet.
const returns = []
function corner(u, w, a, b, radius, width = 4.5) {
  const p = []
  for (let i = 0; i <= 8; i++) {
    const x = radius * (1 - i / 8) ** 2
    const z = radius * (i / 8) ** 2
    p.push(u + a[0] * x + b[0] * z, w + a[1] * x + b[1] * z)
  }
  returns.push({ p, width, walk: 1.8 })
}
const left = [-0.996, 0.089],
  right = [0.996, -0.089]
const up = [-0.09, -0.996],
  down = [0.09, 0.996]
for (const [u, w] of [
  [628, 1072],
  [632, 1115],
  [635, 1159],
  [762, 1263],
  [767, 1308],
]) {
  for (const a of [left, right]) for (const b of w === 1159 ? [up] : [up, down]) corner(u, w, a, b, 8.4)
}
for (const [u, w] of [
  [682, 1268],
  [687, 1315],
]) {
  for (const b of [up, down]) corner(u, w, right, b, 8.9)
}
corner(544, 1208, [0.6, 0.8], [0.82, -0.57], 12, 6)
corner(581, 1255, [-0.61, -0.79], [0.94, -0.34], 16, 8)
corner(581, 1255, [0.72, 0.7], [0.94, -0.34], 17, 6.1)
for (const a of [
  [-0.94, 0.34],
  [0.94, -0.34],
])
  corner(679, 1217.2, a, down, 17, 6.4)
for (const s of [-1, 1]) {
  corner(711.25, 1371 + s * 8.8, [-0.4, s * 0.92], [1, -0.045], 11, 6)
  corner(690, 1348, [s, 0], up, 10, 6)
}
const lanes = [...streets, ...returns]
export const medians = [
  [724, 1370.25, 762, 1368.45],
  [783, 1367.2, 829, 1363.55],
]
const deck = [650, 1149, 677, 1146.8, 679, 1172, 671, 1172, 671, 1168, 650, 1169]
// Angle of the parking rail in plan view, and the number of spaces in use.
// The same centres orient the paving, cycle racks and collision boxes.
export const cycleBays = [
  [576.5, 1173.5, 0.74, 7],
  [645, 1216.1, 0.36, 9],
  [734, 1356.6, 0.05, 8],
  [753, 1382.1, 0.05, 6],
  [800, 1352.6, 0.076, 10],
  [818, 1377.1, 0.076, 6],
]
// Continue the open passages through the dorms to the nearest cross street.
// Stop at the first kerb, especially on the two sides of the palm median.
export const dormWalks = []
const residential = roads.filter((r) => r.name !== '跨路天桥' && r.p.some((v, i) => i % 2 && v > 925))
const axes = residential.flatMap(segments)
for (const [sites, a] of [
  [mingde, 0.08],
  [zhishan, 0.092],
  [shensi, 0.582],
]) {
  for (const [u, w, , , closed] of sites) {
    if (closed) continue
    for (const side of [-1, 1]) {
      const x = side * sin(a),
        z = side * cos(a)
      let distance = Infinity
      for (const edge of axes) {
        const det = x * edge.dz - z * edge.dx
        if (Math.abs(det) < 0.8) continue
        const du = edge.u - u,
          dw = edge.w - w
        const along = (du * z - dw * x) / det
        if (along < 0 || along > edge.length) continue
        const t = (du * edge.dz - dw * edge.dx) / det
        if (t > 11 && t < 38) distance = Math.min(distance, t)
      }
      if (Number.isFinite(distance))
        dormWalks.push({
          hall: [u, w],
          p: [u + x * 10, w + z * 10, u + x * distance, w + z * distance],
          width: 3.65,
        })
    }
  }
}
function stroke(c, points, width, color) {
  c.beginPath()
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
// At riding distance use a running bond, turned along the street. The ground
// patch is 12.8 px/plan unit, so a brick occupies about 4 x 2 pixels. Leave
// the distant atlas a flat colour to avoid shimmer.
let brick
function brickWalks(c) {
  const t = c.getTransform()
  if (t.a < 8) return
  if (!brick) {
    const tile = canvas(128, 128)
    const ctx = tile.getContext('2d')
    ctx.fillStyle = '#ae7968'
    ctx.fillRect(0, 0, 128, 128)
    for (let row = 0; row < 16; row++)
      for (let col = -1; col < 8; col++) {
        ctx.fillStyle = ['#c58c7a', '#c98a7a', '#c78c7c', '#c58a76'][
          (col * 31 + row * 17 + row * col) & 3
        ]
        ctx.fillRect(col * 16 + (row % 2) * 8, row * 8, 15, 7)
      }
    brick = c.createPattern(tile, 'repeat')
  }
  c.save()
  c.lineCap = 'butt'
  for (const { u, w, dx, dz, length, r, walk } of edges) {
    if (length < 5 || !walk) continue
    const x = u + dx * length,
      z = w + dz * length,
      span = (r + walk) * t.a
    if (
      Math.max(u, x) * t.a + t.e < -span ||
      Math.min(u, x) * t.a + t.e > c.canvas.width + span ||
      Math.max(w, z) * t.d + t.f < -span ||
      Math.min(w, z) * t.d + t.f > c.canvas.height + span
    )
      continue
    brick.setTransform(new DOMMatrix([dx, dz, -dz, dx, u, w]).scale(0.0195))
    stroke(c, [u, w, x, z], 2 * (r + walk) - 0.37, brick)
  }
  c.restore()
}
function paintIsland(c, mask, mini) {
  const stone = mask ? '#ccc' : mini ? '#eee7d3' : '#cbc7bf'
  const grass = mask ? '#555' : mini ? '#70a75b' : '#83ad5c'
  for (const [r, color] of [
    [17.2, grass],
    [8.05, stone],
    [6.73, mask || mini ? grass : '#92bc63'],
  ]) {
    c.fillStyle = color
    c.beginPath()
    c.arc(690, 1371, r, 0, tau)
    c.fill()
  }
  stroke(c, [697.7, 1371, 707.7, 1371], 1.48, stone)
  stroke(c, [686, 1364.8, 680.6, 1356], 1.48, stone)
  for (const p of medians) {
    stroke(c, p, 8.15, mask ? '#555' : mini ? '#70a75b' : '#d5cabc')
    if (mask || mini) continue
    stroke(c, p, 7.6, '#8dba61')
    stroke(c, p, 5.3, '#79a54d')
  }
}
// White stripes extend along the driving direction. Keep the outside
// markings, yellow separation and stop bars clear of the pedestrian route.
const crossings = [
  [518.6, 1190.2, -40, 10],
  [524, 1200, 46, 7.5],
  [550, 1214, -39, 8.4],
  [573, 1244.4, -36, 8.3],
  [593, 1249.9, 68, 14.4],
  [593.8, 1264.6, -45, 5.1],
  [669, 1220.7, 70, 14.2],
  [691, 1213, 72, 14.2],
  [680.6, 1230, -6, 6.1],
  [610, 1159.7, 88, 6.1],
  [633.9, 1149, -5, 5.4],
  [744, 1203, 84, 14.4],
]
function crossing(c, u, w, a, width, depth = 3.6) {
  c.save()
  c.translate(u, w)
  c.rotate((a * pi) / 180)
  const n = Math.round(width / 1.02)
  c.fillStyle = '#f0eee0'
  for (let i = 0; i < n; i++) c.fillRect((i - (n - 1) / 2) * 1.02 - 0.25, -depth / 2, 0.5, depth)
  c.restore()
}
function striping(c) {
  c.save()
  c.lineCap = 'butt'
  const stripe = (p, width, color = '#e4e3d8') => stroke(c, p, width, color)
  // Narrow approach, widening beyond the first canteen's west stairs.
  c.setLineDash([3.5, 4.8])
  stripe([511, 1180, 524, 1196, 537, 1204, 542, 1207], 0.14, '#e4bd73')
  c.setLineDash([])
  stripe([552, 1216.4, 562, 1229, 572, 1243], 0.145, '#ecc979')
  stripe([518.6, 1196.8, 522.5, 1200, 534.6, 1207.1, 541, 1211.8, 547, 1218, 559, 1232, 568, 1245], 0.16)
  stripe([554, 1212.6, 565.2, 1226.4, 575.3, 1240.7], 0.14)
  // Use the surveyed curve for the twin lines, leaving the junctions open.
  for (const [from, to] of [
    [596, 666],
    [694, 741],
    [767, 818],
  ]) {
    const p = []
    for (const { u, w, dx, dz, length } of mainRoad) {
      const end = u + dx * length
      if (from >= end || to <= u) continue
      if (!p.length) p.push(from, w + ((from - u) * dz) / dx)
      const X = Math.min(end, to)
      p.push(X, w + ((X - u) * dz) / dx)
    }
    for (const s of [-1, 1]) {
      c.save()
      c.translate(0, s * 0.26)
      stripe(p, 0.16, '#e4bc67')
      c.translate(0, s * 3.54)
      c.setLineDash([3.2, 5.4])
      stripe(p, 0.14)
      c.restore()
    }
  }
  for (const [u, w, a] of [
    [648, 1231.1, -21],
    [622, 1236.2, 160],
    [699, 1208.2, 164],
    [734, 1206.3, -7],
    [565.8, 1237.1, 54],
  ]) {
    c.save()
    c.translate(u, w)
    c.rotate((a * pi) / 180)
    c.fillStyle = '#f3efe2'
    c.beginPath()
    for (const [x, y] of [
      [-2, -0.16],
      [0.4, -0.16],
      [0.14, -0.7],
      [2.3, 0],
      [0.14, 0.7],
      [0.4, 0.16],
      [-2, 0.16],
    ])
      c.lineTo(x, y)
    c.fill()
    c.restore()
  }
  for (const args of crossings) crossing(c, ...args)
  // Flush utility covers in the apron and beside the kerbs.
  for (const [u, w] of [
    [550, 1209],
    [559.3, 1219.9],
    [574.3, 1241.2],
    [602, 1160.3],
    [634.5, 1146.3],
    [681.2, 1259],
    [686, 1304],
    [657, 1329.7],
    [707, 1354],
  ]) {
    for (const [r, color] of [
      [0.37, '#b9b5a9'],
      [0.335, '#43484b'],
      [0.297, '#676b68'],
      [0.216, '#515858'],
    ]) {
      c.fillStyle = color
      c.beginPath()
      c.arc(u, w, r, 0, tau)
      c.fill()
    }
  }
  c.restore()
}
export function paintStreets(c, mask, mini) {
  c.save()
  c.lineCap = c.lineJoin = 'round'
  for (const { p, width } of dormWalks) {
    stroke(c, p, width, mask ? '#ccc' : mini ? '#eee7d3' : '#bfa891')
    if (!mask && !mini) stroke(c, p, width - 0.34, '#d8c7b2')
  }
  for (const [u, w, a, count] of cycleBays) {
    c.save()
    c.translate(u, w)
    c.rotate(-a)
    const start = -(count + 0.8) / (2 * S)
    c.fillStyle = mask ? '#ccc' : mini ? '#eee7d3' : '#a59c91'
    c.fillRect(start, -1.45, -2 * start, 2.9)
    if (!mask && !mini) {
      c.fillStyle = '#eee9da'
      c.fillRect(start, 1.24, -2 * start, 0.086)
      for (let i = 0; i <= count; i++) c.fillRect((i - count / 2) / S, -1.23, 0.062, 2.55)
    }
    c.restore()
  }
  // The parking yard at the north-east end of the first canteen.
  c.beginPath()
  for (let i = 0; i < deck.length; i += 2) c.lineTo(deck[i], deck[i + 1])
  c.fillStyle = mask ? '#ccc' : mini ? '#eee7d3' : '#9a9d99'
  c.fill()
  if (!mask && !mini) {
    for (let i = 0; i <= 10; i++) {
      const x = 651.1 + i * 2.48,
        w = 1149.3 - i * 0.21
      stroke(c, [x, w, x + 0.32, w + 3.6], 0.11, '#e0dfcf')
    }
  }
  // Draw each layer across the entire network before the next. Intersection
  // mouths stay flush, with neither a red band nor a curb crossing a lane.
  stroke(c, [708, 1371, 773, 1368, 839, 1363], 9.2, mask ? '#ccc' : mini ? '#e6dfc5' : '#c58a79')
  for (const r of lanes)
    stroke(c, r.p, r.width + 2 * r.walk, mask ? '#ccc' : mini ? '#e6dfc5' : '#b57867')
  if (!mask && !mini) {
    for (const r of lanes) stroke(c, r.p, r.width + 2 * r.walk - 0.37, '#c58a79')
    brickWalks(c)
    for (const r of lanes) stroke(c, r.p, r.width + 0.46, '#d6cfc0')
    for (const r of lanes) stroke(c, r.p, r.width + 0.06, '#505358')
    for (const r of lanes) stroke(c, r.p, r.width - 0.12, '#90918e')
  }
  for (const r of lanes)
    stroke(c, r.p, r.width - (mask || mini ? 0 : 0.74), mask ? '#fff' : mini ? '#fff8de' : '#777e83')
  if (!mask && !mini) {
    const rear = streets.find((r) => r.name === '第一食堂')
    stroke(c, rear.p.slice(2), rear.width - 0.78, '#a8a49a')
  }
  paintIsland(c, mask, mini)
  if (!mask && !mini) striping(c)
  c.restore()
}

// Project onto the union of the lane ribbons, including the short returns.
// This clips individual kerbstones at driveways instead of running a raised
// line across a side street. Done once when the campus is built.
function segments({ p, width, walk }) {
  const list = []
  for (let i = 2; i < p.length; i += 2) {
    const u = p[i - 2],
      w = p[i - 1],
      du = p[i] - u,
      dw = p[i + 1] - w
    const length = hypot(du, dw)
    list.push({ u, w, dx: du / length, dz: dw / length, length, r: width / 2, walk })
  }
  return list
}
const edges = lanes.flatMap(segments)
const mainRoad = segments(streets.find((r) => r.name === '中二横路'))
// Keep openings at connecting paths that still use the general campus surface.
const junctions = axes.concat(returns.flatMap(segments), dormWalks.flatMap(segments))
// Access ramps at the ends of every zebra crossing. Clip the stone kerbs
// and tree pits with the same footprint used to mark the asphalt.
const ramps = crossings.map(([u, w, a, width]) => ({
  u,
  w,
  dx: cos((a * pi) / 180),
  dz: sin((a * pi) / 180),
  r: width / 2 + 2.7,
}))
function atRamp(x, z) {
  return ramps.some(
    ({ u, w, dx, dz, r }) =>
      Math.abs((x - u) * dx + (z - w) * dz) < r && Math.abs((z - w) * dx - (x - u) * dz) < 2.14,
  )
}
function onLane(x, z, extra) {
  return junctions.some(({ u, w, dx, dz, length, r }) => {
    const a = x - u,
      b = z - w
    if (Math.abs(a * dz - b * dx) > r + extra) return false
    const along = clamp(a * dx + b * dz, 0, length)
    return (a - along * dx) ** 2 + (b - along * dz) ** 2 < (r + extra) ** 2
  })
}
function grate(u, w, a) {
  const x = U(u),
    z = W(w)
  box(0x373e3d, x, 0.023, z, 0.81, 0.023, 0.42, a)
  box(0x191f21, x, 0.038, z, 0.71, 0.01, 0.345, a)
  for (let i = -3; i <= 3; i++)
    box(0x656964, x + i * 0.09 * cos(a), 0.047, z - i * 0.09 * sin(a), 0.034, 0.019, 0.37, a)
}
export function streetEdges() {
  // Reflective bollards flank the turn up the lane to 明德园 9/12.
  for (const j of [-1, 1]) {
    const x = U(551 + j * 1.46),
      z = W(1204 + j * 2.02)
    cyl(0x696864, x, 0.055, z, 0.18, 0.11)
    cyl(0xd7d9ca, x, 0.48, z, 0.085, 0.94)
    for (const h of [0.32, 0.74]) cyl(j < 0 ? 0xb63830 : 0x41494c, x, h, z, 0.088, 0.174)
    block(x, z, 0.18, 0.18, 0.95)
  }
  for (const { u, w, dx, dz, length, r } of edges) {
    if (w < 958) continue
    const n = Math.ceil(length / 1.23)
    const a = Math.atan2(-dz, dx)
    for (const side of [-1, 1]) {
      for (let k = 0; k < n; k++) {
        const t = (length * (k + 0.5)) / n
        const x = u + t * dx - side * dz * (r + 0.075),
          z = w + t * dz + side * dx * (r + 0.075)
        const half = (0.45 * length) / n
        if (onLane(x - half * dx, z - half * dz, 0.018) || onLane(x + half * dx, z + half * dz, 0.018))
          continue
        if ((z > 1148 && z < 1166 && x > 649) || atRamp(x, z)) continue
        const color = k % 5 === 1 ? 0xbeb7a7 : k % 3 === 1 ? 0xc7c1b5 : 0xd2ccbf
        box(color, U(x), 0.059, W(z), (S * length) / n - 0.02, 0.102, 0.19, a)
        if (k % 16 === 3 && length > 9) grate(x + side * dz * 0.3, z - side * dx * 0.3, a)
      }
    }
  }
}
// Place these on the brick verge, keeping a through path behind the tree wells.
// Passing callbacks avoids making the atlas depend on the populated scene.
export function plantStreets(plant, light) {
  // From the video along 三饭's kitchen wall, on the building side.
  for (const [u, w] of [
    [599, 1264.6],
    [616.9, 1282.8],
    [634.7, 1301],
    [652.9, 1319.4],
    [670, 1337.6],
  ]) {
    light(u, w, -0.8, -1)
  }
  for (const road of streets) {
    // The west walk runs right against the works fence. Its clear width
    // is for pedestrians, with the lights on the opposite side.
    if (road.name === '生活区环岛' || road.name === '第三食堂') continue
    let distance = 4.1,
      index = 0
    const narrow = road.width < 5
    for (const { u, w, dx, dz, length, r } of segments(road)) {
      for (; distance < length; distance += narrow ? 10 : 7.65, index++) {
        for (const side of [-1, 1]) {
          const t = distance + (side === 1 ? 0.74 : 0)
          const x = u + t * dx - side * dz * (r + (narrow ? 2.52 : 1.04)),
            z = w + t * dz + side * dx * (r + (narrow ? 2.52 : 1.04))
          // Keep the entry terrace, third hall bike line and service court clear.
          if (
            z < 962 ||
            (road.name === '至善园' && x < 684 && side === 1 && z < 1334) ||
            (road.name === '谷风路' && side < 0) ||
            (road.name === '第一食堂' && (side > 0 || x > 649)) ||
            atRamp(x, z) ||
            onLane(x, z, 0.84)
          )
            continue
          const angle = Math.atan2(-dz, dx)
          const size = (narrow ? 0.91 : 1.24) + 0.155 * sin(x + z)
          if (plant(x, z, size, angle, !narrow) && !narrow && index % 3 === (side > 0 ? 1 : 0)) {
            const lx = x + 2.74 * dx + 0.54 * dz * side,
              lz = z + 2.74 * dz - 0.54 * dx * side
            if (!atRamp(lx, lz) && !onLane(lx, lz, 0.32))
              light(lx, lz, angle, road.name === '至善园' && x < 700 ? side : 0)
          }
        }
      }
      distance -= length
    }
  }
}
