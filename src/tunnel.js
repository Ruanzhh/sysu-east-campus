import {
  T,
  U,
  W,
  mu,
  mw,
  pi,
  abs,
  min,
  max,
  sin,
  cos,
  clamp,
  cube,
  placement,
  canvas,
  mesh,
  box,
  block,
  cyl,
  rod,
  sign,
  steel,
  cream,
} from './engine.js'

// s is centreline distance in metres towards the dorms. q is positive to
// the rider's left. The plan fixes the alignment, not the spot heights.
// The 200 m works notice describes a repair area, not both complete approaches.
const a = pi / 4,
  x0 = U(419.7),
  z0 = W(1057.3)
const start = -178,
  north = -26,
  south = 36,
  finish = 154,
  floor = -4.9
const half = 8.6,
  kerb = 5.57,
  bays = 11,
  bay = (south - north) / bays
const lowerHeading = 0.475
// Tangent lines and circular bends, joined with equal position and heading.
// Distances on the two sidewalks differ from the centreline on a bend.
const sections = [
  { s: start, k: 0 },
  { s: north - 38.6 * a, k: 1 / 38.6 },
  { s: north, k: 0, x: x0 + north * sin(a), z: z0 + north * cos(a), yaw: a },
  { s: south, k: -1 / 66 },
  { s: south + (a - lowerHeading) * 66, k: 0 },
  { s: 116, k: 1 / 119 },
  { s: 116 + (a - lowerHeading) * 119, k: 0 },
]
function advance({ x, z, yaw }, d, k) {
  const t = yaw + k * d
  return {
    x: x + (k ? (cos(yaw) - cos(t)) / k : d * sin(yaw)),
    z: z + (k ? (sin(t) - sin(yaw)) / k : d * cos(yaw)),
    yaw: t,
  }
}
for (let i = 1; i >= 0; i--) {
  const p = sections[i],
    next = sections[i + 1]
  Object.assign(p, advance(next, p.s - next.s, p.k))
}
for (let i = 3; i < sections.length; i++) {
  const p = sections[i],
    prev = sections[i - 1]
  Object.assign(p, advance(prev, p.s - prev.s, prev.k))
}
function sectionAt(s) {
  for (let i = sections.length - 1; i > 0; i--) if (s >= sections[i].s) return sections[i]
  return sections[0]
}
export function tunnelWorld(s, q = 0) {
  const p = sectionAt(s),
    { x, z, yaw } = advance(p, s - p.s, p.k)
  return [x + q * cos(yaw), z - q * sin(yaw), yaw]
}
export function tunnelPoint(s, q = 0) {
  const [x, z] = tunnelWorld(s, q)
  return [mu(x), mw(z)]
}
export function tunnelLocal(x, z) {
  // Select the arc by its end planes and project along its radius.
  for (let i = sections.length - 1; i >= 0; i--) {
    const p = sections[i],
      dx = x - p.x,
      dz = z - p.z
    const along = dx * sin(p.yaw) + dz * cos(p.yaw)
    if (i && along < 0) continue
    const q = dx * cos(p.yaw) - dz * sin(p.yaw)
    if (!p.k) return [p.s + along, q]
    const t = Math.atan2(along * p.k, 1 - q * p.k)
    return [p.s + t / p.k, (1 - cos(t)) / p.k + q * cos(t) - along * sin(t)]
  }
}
function sample(from, to, step, visit) {
  const n = Math.ceil(abs(to - from) / step)
  for (let i = 0; i <= n; i++) visit(from + ((to - from) * i) / n)
}
export const tunnelLanes = [-1, 1].map((j) => {
  const p = tunnelPoint(start - 15)
  sample(start, finish, 4, (s) => p.push(...tunnelPoint(s, 3 * j)))
  return [...p, ...tunnelPoint(finish + 14)]
})
// Parabolic vertical transitions keep the camera and both wheels on the road.
function ramp(d, L) {
  const t = clamp(d, 0, L),
    e = 13
  return (t < e ? (t * t) / (2 * e) : t > L - e ? L - e - (L - t) ** 2 / (2 * e) : t - e / 2) / (L - e)
}
function roadY(s) {
  return (
    floor *
    (s < north ? ramp(s - start, north - start) : s > south ? ramp(finish - s, finish - south) : 1)
  )
}
const walkway = (s) => 0.16 * clamp(min(s - start, finish - s) / 4, 0, 1)
const sideY = (s) => roadY(s) + walkway(s)

// Recessed stairs occupy the strip BETWEEN the upper road and the cut.
// The entrance is at the downhill sidewalk level, the head faces the portal.
const back = 13.5,
  landing = 4,
  rest = 1.65
function stair(name, base, dir, steps, going) {
  const foot = sideY(base + dir * landing)
  const run = steps * going,
    length = landing + 2 * run + rest
  return { name, base, dir, steps, going, foot, run, length, top: base + dir * length }
}
export const tunnelStairs = [
  stair('教学区侧梯', -64, 1, 12, 0.34),
  stair('生活区侧梯', 74, -1, 11, 0.39),
]
function findStair(s, q, margin = 0) {
  if (q > -half + margin || q < -back - margin) return
  return tunnelStairs.find(({ base, dir, length }) => {
    const d = (s - base) * dir
    return d >= -margin && d <= length + margin
  })
}
function stairY(p, s) {
  const d = (s - p.base) * p.dir - landing
  if (d < 0) return sideY(s)
  const n =
    d < p.run
      ? Math.floor(d / p.going) + 1
      : p.steps + max(0, Math.floor((d - p.run - rest) / p.going) + 1)
  return p.foot * (1 - min(n, 2 * p.steps) / (2 * p.steps))
}
const near = (x, z) => x > U(373) && x < U(510) && z > W(899) && z < W(1178)
export function tunnelStep(x, z, margin = 0) {
  return near(x, z) && !!findStair(...tunnelLocal(x, z), margin)
}
export function tunnelHeight(x, z) {
  if (!near(x, z)) return 0
  const [s, q] = tunnelLocal(x, z),
    p = findStair(s, q)
  if (p) return stairY(p, s)
  if (abs(q) > half + 0.22 || s <= start || s >= finish) return 0
  return abs(q) > kerb ? sideY(s) : roadY(s)
}
export function tunnelCeiling(x, z) {
  if (!near(x, z)) return Infinity
  const [s, q] = tunnelLocal(x, z)
  if (abs(q) > half + 0.04 || s < north - 7 || s > south + 7) return Infinity
  return -1.13 + max(north - s, s - south, 0) ** 2 * 0.2
}
export function tunnelLocation(x, z) {
  if (!near(x, z)) return ''
  const [s, q] = tunnelLocal(x, z),
    p = findStair(s, q)
  if (p) return p.name
  if (abs(q) > half || s < start || s > finish) return ''
  if (s >= north && s <= south) return abs(q) > kerb ? '隧道 · 人行道' : '中环路隧道'
  return (
    (s < north ? '教学区' : '生活区') +
    '引坡 ' +
    (abs(roadY(s + 1) - roadY(s - 1)) * 50).toFixed(1) +
    '%'
  )
}
export function paintTunnel(c, mask, mini) {
  c.save()
  const strip = (lo, hi, q1, q2, color) => {
    c.fillStyle = color
    c.beginPath()
    sample(lo, hi, 1.5, (s) => c.lineTo(...tunnelPoint(s, q1)))
    sample(hi, lo, 1.5, (s) => c.lineTo(...tunnelPoint(s, q2)))
    c.closePath()
    c.fill()
  }
  // Connect the top landing to the gate path. Both ramps extend beyond
  // the old 2D campus boundary, so the walkability mask needs this too.
  c.lineWidth = 3.9
  c.lineJoin = c.lineCap = 'round'
  c.strokeStyle = mask ? '#ccc' : mini ? '#ebddbb' : '#d9c4a8'
  for (const { top, dir } of tunnelStairs) {
    c.beginPath()
    for (const d of [0, 2.3, 4.4]) c.lineTo(...tunnelPoint(top + dir * d, -11.02))
    if (dir === 1) {
      c.lineTo(382, 1034)
      c.lineTo(380.5, 1034.5)
    } else {
      c.lineTo(436, 1096)
      c.lineTo(430, 1102)
    }
    c.stroke()
  }
  // Surface fork. Keep a rounded, planted nose between the two branches,
  // followed by the chevron-shaped painted refuge at the merge.
  if (!mask) {
    const poly = (points, color) => {
      c.fillStyle = color
      c.beginPath()
      for (const [s, q] of points) c.lineTo(...tunnelPoint(s, q))
      c.closePath()
      c.fill()
    }
    poly(
      [
        [154, -9.4],
        [166, -9.45],
        [168, -8.28],
        [166, -7.2],
        [154, -6.82],
      ],
      '#969658',
    )
    poly(
      [
        [167, -9.64],
        [192, -9.6],
        [201, 1.65],
        [174, 1.87],
      ],
      '#6c7174',
    )
    poly(
      [
        [170, -8.9],
        [175, -8.75],
        [190, -5.87],
        [184, -3.45],
        [176, -4.12],
      ],
      '#c7c1ad',
    )
    for (let n = 0; n < 5; n++) {
      const d = 175 + 2 * n
      poly(
        [
          [d, -7.86 + n * 0.35],
          [d + 0.42, -7.79 + n * 0.35],
          [d + 2.15, -4.32],
          [d + 1.73, -4.36],
        ],
        '#eee5c8',
      )
    }
  }
  const cut = !mask && !mini
  if (cut) c.globalCompositeOperation = 'destination-out'
  const h = half + (cut ? 0.23 : 0)
  strip(start, finish, -h, h, mask ? '#fff' : '#fff3cd')
  for (const p of tunnelStairs) {
    strip(p.base, p.top, -back, -half + 0.5, mask ? '#bbb' : '#d5cbac')
    if (mini) {
      for (let d = landing; d < p.length; d += 1.6) {
        const s = p.base + d * p.dir
        strip(s, s + p.dir * 0.56, -back, -half, '#916953')
      }
    }
  }
  if (!cut) {
    strip(north, south, -0.46, 0.46, mask ? '#000' : '#496360')
    if (mini) {
      for (const q of [-half, half - 1.3]) strip(north, south, q, q + 1.3, '#8d9e8d')
      strip(start, north, -0.48, 0.48, '#dac497')
      strip(south, finish, -0.48, 0.48, '#dac497')
    }
  }
  c.restore()
}

function texture(c, lit = true) {
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const Material = lit ? T.MeshLambertMaterial : T.MeshBasicMaterial
  return new Material({ map, side: T.DoubleSide })
}
function lightFalloff(c, s, L, W) {
  const g = c.createLinearGradient(0, s, 0, s + L)
  for (const [stop, alpha] of [
    [0, 0],
    [0.13, 0.45],
    [0.28, 0.56],
    [0.76, 0.56],
    [0.9, 0.41],
    [1, 0],
  ])
    g.addColorStop(stop, 'rgba(20,31,49,' + alpha + ')')
  c.fillStyle = g
  c.fillRect(-W / 2, s, W, L)
}
function pavement(side) {
  const W = side ? half - kerb : 2 * kerb,
    L = finish - start + 2
  const tex = canvas(side ? 128 : 512, 4096),
    c = tex.getContext('2d', { willReadFrequently: true })
  c.scale(tex.width / W, tex.height / L)
  c.translate(W / 2, 1 - start)
  c.fillStyle = side ? '#9f7560' : '#696e71'
  c.fillRect(-W / 2, start - 1, W, L)
  if (side) {
    // Offset brick courses. A pale channel separates the road from the kerb.
    for (let i = 0; i < L / 0.245; i++) {
      for (let j = -1; j < 7; j++) {
        c.fillStyle = ['#ba8d77', '#b78a71', '#c19680', '#b08470', '#b68a75'][(i * 7 + j * j) % 5]
        c.fillRect(-W / 2 + (j + (i % 2) * 0.5) * 0.48, start - 1 + i * 0.245, 0.453, 0.221)
      }
    }
    for (const q of [-W / 2, W / 2 - 0.13]) {
      c.fillStyle = '#cebfaa'
      c.fillRect(q, start - 1, 0.13, L)
    }
  } else {
    for (let i = 0; i < 60000; i++) {
      c.fillStyle = i % 2 ? '#89888377' : '#474e5666'
      c.fillRect(((i * 3.673873) % W) - W / 2, ((i * 81.78721) % L) + start - 1, 0.051, 0.062)
    }
    for (const q of [-4, -1.9, 1.9, 4]) {
      const g = c.createLinearGradient(q - 0.84, 0, q + 0.84, 0)
      g.addColorStop(0, '#31343400')
      g.addColorStop(0.5, '#31343429')
      g.addColorStop(1, '#31343400')
      c.fillStyle = g
      c.fillRect(q - 0.84, start, 1.68, L)
    }
    c.fillStyle = '#f1d068'
    c.fillRect(-0.074, start, 0.148, north - start)
    c.fillRect(-0.074, south, 0.148, finish - south)
    for (const j of [-1, 1]) {
      c.fillStyle = '#505254'
      c.fillRect(j * 5.33 - 0.24, start, 0.48, L)
      c.fillStyle = '#a4a59a'
      for (let d = start; d < finish; d += 0.64) c.fillRect(j * 5.33 - 0.24, d, 0.48, 0.039)
      for (const d of [start, south]) {
        c.fillStyle = d === south ? '#edc96b' : '#edece1'
        c.fillRect(j * 5.01 - 0.063, d, 0.126, d === south ? finish - d : south - d)
      }
      for (const s of [-146, -84, 104, 136]) {
        c.save()
        c.translate(j * 2.83, s)
        if (j < 0) c.rotate(pi)
        c.beginPath()
        for (const [x, y] of [
          [0, -2.3],
          [0.82, -0.32],
          [0.17, -0.73],
          [0.17, 1.96],
          [-0.17, 1.96],
          [-0.17, -0.73],
          [-0.82, -0.32],
        ])
          c.lineTo(x, y)
        c.closePath()
        c.fillStyle = '#f7f4de'
        c.fill()
        c.restore()
      }
    }
    // The transverse trench drains and yellow bars are distinct in the
    // ground footage. Group positions on each approach are estimated.
    for (const d of [-128, -97, -68, -43, 48, 78, 118]) {
      const dir = d < 0 ? 1 : -1
      c.fillStyle = '#f4d36d'
      for (let n = 0; n < 3; n++) c.fillRect(-5.1, d + dir * n * 0.52, 10.2, 0.17)
      const z = d + dir * 2.64
      c.fillStyle = '#b7b5a6'
      c.fillRect(-kerb, z, 2 * kerb, 0.46)
      c.fillStyle = '#2a3436'
      for (let q = -kerb; q < kerb; q += 0.126) {
        c.fillRect(q, z + 0.032, 0.074, 0.15)
        c.fillRect(q, z + 0.25, 0.074, 0.15)
      }
    }
  }
  lightFalloff(c, north - 3, south - north + 6, W)
  for (let j = 0; j < bays; j++) {
    const s = north + (j + 0.5) * bay
    const g = c.createLinearGradient(0, s - 2.1, 0, s + 2.1)
    g.addColorStop(0, '#c6eaff00')
    g.addColorStop(0.5, side ? '#edfaff83' : '#c9eaff23')
    g.addColorStop(1, '#c6eaff00')
    c.fillStyle = g
    c.fillRect(-W / 2, s - 2.1, W, 4.2)
  }
  const mat = texture(tex)
  for (const q of side ? [-(kerb + W / 2), kerb + W / 2] : [0]) {
    const geo = new T.PlaneGeometry(W, L, 1, L)
    const mid = (start + finish) / 2,
      pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const s = mid - pos.getY(i)
      const [x, z] = tunnelWorld(s, q + pos.getX(i))
      pos.setXYZ(i, x, (side ? sideY(s) : roadY(s)) + 0.025, z)
    }
    geo.computeVertexNormals()
    mesh(geo, mat, 0, 0, 0, 1, 1, 1)
  }
}

// Extrude a longitudinal section across a narrow band of the road.
function section(shape, q, width, c) {
  const g = new T.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false })
  mesh(g, c, q + width / 2, 0, 0, 1, 1, 1, -pi / 2)
}

function frame(s, q = 0) {
  const [x, z, yaw] = tunnelWorld(s, q)
  placement.tr = { x, z, a: yaw, k: 1, y: 1 }
}
function vertex(s, q, y) {
  const [x, z] = tunnelWorld(s, q)
  return [x, y, z]
}
// Interleave the retaining walls, curbs, parapets and stair treads in a
// single vertex-coloured mesh. Adjacent spans share the same end profiles.
function walls() {
  const xyz = [],
    rgb = []
  function quad(color, A, B, C, D) {
    const tint = new T.Color(color)
    for (const p of [A, B, C, C, D, A]) {
      xyz.push(...p)
      rgb.push(tint.r, tint.g, tint.b)
    }
  }
  function strip(lo, hi, q1, q2, bottom, top, color) {
    let prev
    sample(lo, hi, 1, (s) => {
      const corners = [
        vertex(s, q1, bottom(s)),
        vertex(s, q1, top(s)),
        vertex(s, q2, top(s)),
        vertex(s, q2, bottom(s)),
      ]
      if (prev) {
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4
          quad(color, prev[i], prev[j], corners[j], corners[i])
        }
      } else quad(color, ...corners)
      prev = corners
    })
    quad(color, ...prev)
  }
  function barrier(lo, hi, q, width, height, name) {
    let last
    sample(lo, hi, 4, (s) => {
      if (last !== undefined) {
        const [ax, az] = tunnelWorld(last, q),
          [bx, bz] = tunnelWorld(s, q)
        frame((s + last) / 2, q)
        block(0, 0, width, Math.hypot(ax - bx, az - bz) + 0.095, height, name)
      }
      last = s
    })
    placement.tr = null
  }
  const red = 0xc67c68,
    shade = 0x9d6151,
    cap = 0xf3e6d0
  function retain(lo, hi, edge, j) {
    const q = edge + j * 0.32
    strip(
      lo,
      hi,
      edge,
      edge + j * 0.64,
      (s) => roadY(s) - 0.19,
      () => 0.15,
      red,
    )
    strip(
      lo,
      hi,
      edge - j * 0.065,
      edge + j * 0.685,
      () => 0.145,
      () => 0.34,
      cap,
    )
    strip(
      lo,
      hi,
      edge - j * 0.031,
      edge + j * 0.06,
      (s) => sideY(s) - 0.02,
      (s) => sideY(s) + 0.19,
      cap,
    )
    barrier(lo, hi, q, 0.65, 5.65, '隧道挡墙')
    // The thin pale railing sits on the wall cap. Posts stay plumb.
    for (const h of [0.49, 1.05])
      strip(
        lo,
        hi,
        q - 0.037,
        q + 0.037,
        () => h - 0.036,
        () => h + 0.036,
        0xe5deca,
      )
    sample(lo, hi, 2.32, (s) => {
      frame(s, q)
      box(0xd7d6c9, 0, 0.69, 0, 0.066, 0.77, 0.068)
    })
    for (let s = min(lo, hi) + 3; s < max(lo, hi) - 1; s += 5.54) {
      const y = sideY(s) + 0.16
      if (y > 0.08) continue
      frame(s, edge)
      box(shade, -0.008 * j, (y + 0.14) / 2, 0, 0.023, 0.14 - y, 0.022)
      if (y < -1.89) {
        box(0x6e5850, -j * 0.091, -0.34, 0, 0.28, 0.095, 0.13)
        cyl(0x483e3b, -j * 0.21, -0.42, 0, 0.149, 0.145)
        cyl(cream, -j * 0.21, -0.504, 0, 0.11, 0.057)
      }
    }
    placement.tr = null
  }
  for (const j of [-1, 1]) {
    strip(
      start,
      finish,
      j * (kerb - 0.06),
      j * (kerb + 0.09),
      (s) => roadY(s) - 0.043,
      (s) => sideY(s) + 0.032,
      0xb7afa3,
    )
    // Solid backing behind the white tile panels inside the tunnel.
    strip(
      north,
      south,
      j * half,
      j * (half + 0.74),
      () => floor - 0.22,
      () => 0,
      0xcac7bf,
    )
    barrier(north, south, j * (half + 0.32), 0.68, 5.4, '隧道侧壁')
  }
  retain(start, north, half, 1)
  retain(south, finish, half, 1)
  for (const p of tunnelStairs) {
    const { dir, base, going, steps, foot, length, run, top } = p
    const at = (d) => base + d * dir
    const low = -back,
      high = -half - 0.65
    const middle = (low + high) / 2
    const wallEnd = dir > 0 ? north : south
    retain(dir > 0 ? start : finish, base, -half, -1)
    retain(at(landing), wallEnd, -half, -1)
    retain(base, top, low, -1)
    // Square return at the bottom. The lower landing is flush with the
    // sidewalk throughout the gap, even where the ramp is still graded.
    frame(base - dir * 0.27, middle + 0.17)
    const y = sideY(base)
    box(red, 0, y / 2, 0, back - half + 0.25, 0.4 - y, 0.55)
    box(cap, 0, 0.25, 0, back - half + 0.35, 0.21, 0.62)
    block(0, 0, back - half + 0.32, 0.56, 5, '侧梯端墙')
    for (let i = -2; i <= 2; i++) box(cream, i, 0.68, 0, 0.075, 0.72, 0.075)
    box(cream, 0, 1.05, 0, back - half + 0.3, 0.07, 0.075)
    placement.tr = null
    strip(
      base,
      at(landing),
      low,
      -half + 0.035,
      (s) => sideY(s) - 0.13,
      (s) => sideY(s) + 0.024,
      0xb88b71,
    )
    const rise = -foot / (2 * steps)
    for (let f = 0; f < 2; f++) {
      const offset = landing + f * (run + rest)
      const first = foot + f * steps * rise
      for (let i = 0; i < steps; i++) {
        const d = offset + i * going,
          h = first + rise * (i + 1)
        strip(
          at(d),
          at(d + going + 0.002),
          low,
          high,
          () => h - rise - 0.03,
          () => h + 0.024,
          0xc2b7a8,
        )
        strip(
          at(d),
          at(d + 0.071),
          low,
          high,
          () => h + 0.024,
          () => h + 0.034,
          i === 0 || i === steps - 1 ? 0xe8c56d : 0xf8eddb,
        )
      }
      for (const q of [low + 0.23, high - 0.23]) {
        // The handrail follows the same curve as each flight.
        const level = (d) => first + (d / run) * steps * rise + 0.93
        strip(
          at(offset),
          at(offset + run),
          q - 0.035,
          q + 0.035,
          (s) => level((s - base) * dir - offset) - 0.036,
          (s) => level((s - base) * dir - offset) + 0.036,
          steel,
        )
        for (let n = 0; n <= steps; n += 3) {
          frame(at(offset + n * going), q)
          cyl(steel, 0, level(n * going) - 0.46, 0, 0.037, 0.93)
        }
        placement.tr = null
      }
    }
    strip(
      at(landing + run),
      at(landing + run + rest),
      low,
      high,
      () => foot / 2 - 0.15,
      () => foot / 2 + 0.024,
      0xd4c7b3,
    )
    strip(
      top,
      at(length + 1.4),
      low,
      high,
      () => -0.15,
      () => 0.024,
      0xd4c7b3,
    )
    frame(at(landing), -half - 0.33)
    // Indicate the opening from the sidewalk, without spanning the stairs.
    sign(dir > 0 ? '→' : '←', 0, foot + 1.97, -0.021 * dir, 0.52, 0.46, dir > 0 ? pi : 0, '#276653')
    placement.tr = null
  }
  // A short open guardrail in the living-area approach, separate from
  // the structural piers and sill in the covered section.
  const railStart = 55,
    railEnd = 113
  barrier(railStart, railEnd, 0, 0.19, 0.96, '引坡分隔栏')
  for (const h of [0.31, 0.79])
    strip(
      railStart,
      railEnd,
      -0.055,
      0.055,
      (s) => roadY(s) + h,
      (s) => roadY(s) + h + 0.067,
      0x788486,
    )
  sample(railStart, railEnd, 2.75, (s) => {
    frame(s)
    const y = roadY(s)
    box(0x525e5f, 0, y + 0.43, 0, 0.081, 0.85, 0.085)
    box(0xa4a5a2, 0, y + 0.09, 0, 0.39, 0.14, 0.26)
    box(0xf9d359, 0, y + 0.69, 0, 0.101, 0.14, 0.093)
  })
  placement.tr = null
  // The traffic island at the hillside fork is separate from the open
  // metal divider in the cut. Its rounded end faces the zebra crossing.
  frame(160, -8.21)
  box(0xc9c1ae, 0, 0.105, 0, 2.43, 0.24, 12.1)
  box(0x719b4a, 0, 0.221, 0, 2.1, 0.12, 12.09)
  cyl(0xbbb69e, 0, 0.105, 6, 1.215, 0.24)
  block(0, 0, 2.44, 13.27, 0.6, '生活区分流岛')
  for (const side of [-1, 1]) {
    for (let n = 0; n < 5; n++) {
      const z = 1.28 + n * 1.07
      box(0xd74732, side * 1.09, 0.36, z, 0.38, 0.63, 1.08)
      box(0xffebc8, side * 1.09, 0.5, z, 0.397, 0.108, 0.35)
    }
    for (let n = 0; n < 3; n++)
      cyl(0xd74732, side * 0.97 * cos(n * 0.61), 0.36, 6 + 0.95 * sin(n * 0.61), 0.39, 0.63)
  }
  cyl(steel, 0, 1.31, 5.15, 0.055, 2.62)
  sign('↖   ↗', 0, 2.63, 5.18, 1.42, 0.76, 0, '#286588')
  placement.tr = null
  for (const j of [-1, 1]) {
    for (const s of [-161, -131, -101, -72, -37, 46, 83, 112, 141]) {
      // White swept-arm luminaires stand on the wall side of the path.
      frame(s, j * (half - 0.29))
      const y = sideY(s),
        paint = 0xf2ecda
      cyl(paint, 0, y + 3.42, 0, 0.064, 6.82)
      cyl(0xd4cdbc, 0, y + 0.26, 0, 0.118, 0.52)
      const arm = [
        [0, y + 4.4, 0],
        [-j * 0.45, y + 5.41, 0],
        [-j * 1.1, y + 6.05, 0],
        [-j * 1.97, y + 6.39, 0],
        [-j * 3.21, y + 6.56, 0],
      ]
      for (let i = 1; i < arm.length; i++) rod(paint, arm[i - 1], arm[i], 0.047)
      box(0x606969, -j * 3.28, y + 6.59, 0, 0.83, 0.14, 0.37)
      box(cream, -j * 3.28, y + 6.498, 0, 0.69, 0.046, 0.33)
      if (s === 83 || s === -72) {
        box(0xe7ae40, -j * 0.19, y + 2.28, 0, 0.67, 0.97, 0.06)
        for (const [i, label] of ['慢 行', '注意行人'].entries())
          sign(
            label,
            -j * 0.19,
            y + 2.51 - 0.465 * i,
            Math.sign(s) * 0.035,
            0.66,
            0.461,
            s < 0 ? pi : 0,
            '#ffdc52',
            '#422d26',
          )
      }
    }
  }
  placement.tr = null
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.computeVertexNormals()
  const structure = mesh(
    geo,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    0,
    0,
    0,
    1,
    1,
    1,
  )
  structure.castShadow = true
}

// White tiles and angled lamps on the outer walls. The repeating clipped
// openings and the low continuous sill match the 2012 campus photograph.
function interior() {
  const length = south - north,
    middle = (north + south) / 2,
    top = -0.58
  const wall = new T.Shape()
  wall.moveTo(north, floor - 0.03)
  wall.lineTo(south, floor - 0.03)
  wall.lineTo(south, top)
  wall.lineTo(north, top)
  wall.closePath()
  const tex = canvas(2048, 192),
    c = tex.getContext('2d', { willReadFrequently: true })
  c.fillStyle = '#7b878e'
  c.fillRect(0, 0, tex.width, tex.height)
  for (let n = 0; n < bays; n++) {
    const s = north + n * bay
    const a = s + 0.53,
      b = s + bay - 0.53,
      y = floor + 0.77,
      t = top - 0.58
    const hole = new T.Path()
    hole.moveTo(a, y + 0.34)
    hole.lineTo(a, t - 0.34)
    hole.lineTo(a + 0.34, t)
    hole.lineTo(b - 0.34, t)
    hole.lineTo(b, t - 0.34)
    hole.lineTo(b, y + 0.34)
    hole.lineTo(b - 0.34, y)
    hole.lineTo(a + 0.34, y)
    hole.closePath()
    wall.holes.push(hole)
    const mid = ((n + 0.5) * tex.width) / bays
    c.save()
    c.translate(mid, 120)
    c.scale(1, 1.56)
    const halo = c.createRadialGradient(0, 0, 0, 0, 0, 99)
    halo.addColorStop(0, '#eff7ff')
    halo.addColorStop(0.53, '#b8c9d8b0')
    halo.addColorStop(1, '#d3edf700')
    c.fillStyle = halo
    c.fillRect(-99, -99, 198, 198)
    c.restore()
  }
  c.fillStyle = '#3848545b'
  for (let i = 0; i < tex.width; i += 10) c.fillRect(i, 0, 0.95, tex.height)
  for (let i = 0; i < tex.height; i += 7) c.fillRect(0, i, tex.width, 1)
  const tiles = texture(tex, false)
  const light = new T.Color(2.13, 2.78, 3.33)
  section(wall, 0, 0.75, 0xd9e2e2)
  // No traversable opening at floor level, including between the piers.
  block(0, middle, 0.75, length, 4.32, '隧道中柱')
  const topDeck = box(
    new T.MeshLambertMaterial({ color: 0x9eaaaa }),
    0,
    -0.27,
    middle,
    18.93,
    0.62,
    length,
  )
  topDeck.castShadow = true
  for (const j of [-1, 1]) {
    mesh(
      new T.PlaneGeometry(length, top - floor),
      tiles,
      j * (half - 0.045),
      (top + floor) / 2,
      middle,
      1,
      1,
      1,
      pi / 2,
    )
    box(0x55636a, j * (half - 0.09), -1.05, middle, 0.1, 0.11, length)
    box(0x505759, j * (half - 0.08), floor + 0.29, middle, 0.15, 0.19, length)
    box(0xa0adaf, j * 0.385, floor + 0.17, middle, 0.09, 0.28, length)
    for (let i = 0; i < bays; i++) {
      const s = north + bay * (i + 0.5)
      box(0x6b838e, j * 4.36, top - 0.025, s, 8.21, 0.065, 0.053)
      box(steel, j * 7.81, top - 0.3, s, 1.19, 0.19, 0.31)
      box(light, j * 7.81, top - 0.416, s, 1.07, 0.056, 0.26)
      box(0xe5eae9, j * 4.42, top - 0.052, s, 5.68, 0.062, 0.13)
      box(0x729194, j * 0.414, floor + 0.46, s - bay / 2, 0.068, 0.8, 0.43)
      box(0xeff7e8, j * 0.458, floor + 0.66, s - bay / 2, 0.037, 0.18, 0.28)
    }
  }
  // Ring road passes above the sunken lanes. Retain the surface median.
  box(0x809c5a, 0, 0.06, middle, 18.15, 0.08, length)
  box(0x626c75, 0, 0.114, 0, 18.4, 0.084, 37.98)
  box(0x84ae61, 0, 0.21, 0, 18.44, 0.16, 3.27)
  for (const j of [-1, 1]) {
    for (const q of [-6, -1, 4, 9]) box(cream, q, 0.161, 10 * j, 2.5, 0.012, 0.17)
    box(0x38515a, 0, 0.64, 18 * j, 18.54, 0.11, 0.14)
    for (let x = -9; x <= 9; x += 3) box(steel, x, 0.41, 18 * j, 0.1, 0.6, 0.1)
  }
  for (const j of [-1, 1]) {
    const s = j < 0 ? north : south
    const rot = j < 0 ? pi : 0
    box(0xe7e1d4, 0, -0.16, s, 19.31, 1, 1.03)
    box(0x998e7e, 0, 0.37, s, 19.36, 0.19, 1.18)
    box(steel, 0, 1.33, s, 19, 0.102, 0.09)
    box(steel, 0, 0.84, s, 19, 0.08, 0.08)
    for (let i = -5; i <= 5; i++) box(steel, 1.84 * i, 0.89, s, 0.1, 1, 0.1)
    for (const q of [-1, 0, 1]) {
      box(0xbfbcb3, q * 8.74, -2.52, s, 1.05, 4.57, 0.9)
      for (let n = 0; n < 7; n++)
        mesh(
          cube,
          n % 2 ? 0x29373c : 0xf4bf50,
          q * 8.74,
          floor + 0.22 + n * 0.26,
          s + j * 0.487,
          0.63,
          0.252,
          0.048,
          0,
          0,
          j * 0.34,
        )
    }
    const dir = j < 0 ? '生活区' : '教学区'
    sign('中环路隧道', 0, -0.079, s + j * 0.529, 5.5, 0.69, rot, '#355950')
    sign('↑  ' + dir, j * 4.2, -0.97, s + j * 0.18, 3.51, 0.59, rot)
    box(0x36434a, j * 4.2, -0.96, s, 3.65, 0.71, 0.29)
    const post = s + j * 1.2
    for (const q of [-1, 1]) {
      cyl(steel, q * 8.92, 1.71, post, 0.077, 3.2)
      box(cream, q * 8.92, 3.37, post, 0.54, 0.24, 0.57)
    }
  }
}
export function buildTunnel() {
  // Sweeps already contain absolute world heights, including the ramps.
  const previous = placement.onGround
  placement.onGround = false
  pavement(false)
  pavement(true)
  walls()
  placement.tr = { x: x0, z: z0, k: 1, y: 1, a }
  interior()
  placement.tr = null
  placement.onGround = previous
}
