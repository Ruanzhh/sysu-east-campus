import {
  T,
  S,
  U,
  W,
  pi,
  abs,
  min,
  max,
  clamp,
  cube,
  placement,
  canvas,
  mesh,
  box,
  block,
  cyl,
  sign,
  steel,
  cream,
} from './engine.js'

// Stations s are metres along the underpass towards student housing. Lateral
// offsets q are positive to the left of someone travelling in that direction.
// The university gives ~200 m for the works including approaches, not the roof.
const a = pi / 4,
  k = Math.SQRT1_2,
  u = 400,
  w = 1077
const x0 = U(u),
  z0 = W(w)
const start = -84,
  north = -26,
  south = 36,
  finish = 116,
  floor = -4.9
const half = 8.6,
  kerb = 5.57,
  bays = 11,
  bay = (south - north) / bays
export const tunnelPoint = (s, q = 0) => [u + ((s + q) * k) / S, w + ((s - q) * k) / S]
export const tunnelLanes = [-1, 1].map((j) => [
  348,
  1025,
  ...tunnelPoint(-76, 3 * j),
  ...tunnelPoint(113, 3 * j),
  ...tunnelPoint(136),
])
export function tunnelLocal(x, z) {
  const dx = x - x0,
    dz = z - z0
  return [(dx + dz) * k, (dx - dz) * k]
}
// Parabolic transitions at both ends keep the two wheels and camera aligned.
function ramp(d, L) {
  const t = clamp(d, 0, L),
    e = 7.5
  return (t < e ? (t * t) / (2 * e) : t > L - e ? L - e - (L - t) ** 2 / (2 * e) : t - e / 2) / (L - e)
}
function roadY(s) {
  return (
    floor *
    (s < north ? ramp(s - start, north - start) : s > south ? ramp(finish - s, finish - south) : 1)
  )
}
const walkway = (s) => 0.16 * clamp(min(s - start, finish - s) / 4, 0, 1)
export function tunnelHeight(x, z) {
  const [s, q] = tunnelLocal(x, z)
  if (abs(q) > half + 0.22 || s <= start || s >= finish) return 0
  return roadY(s) + (abs(q) > kerb ? walkway(s) : 0)
}
export function tunnelCeiling(x, z) {
  const [s, q] = tunnelLocal(x, z)
  if (abs(q) > half + 0.04 || s < north - 7 || s > south + 7) return Infinity
  return -1.13 + max(north - s, s - south, 0) ** 2 * 0.2
}
export function tunnelLocation(x, z) {
  const [s, q] = tunnelLocal(x, z)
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
  c.translate(u, w)
  c.rotate(-a)
  c.scale(1 / S, 1 / S)
  if (mask || mini) {
    c.fillStyle = mask ? '#fff' : '#fff3cd'
    c.fillRect(-half, start, 2 * half, finish - start)
    c.fillStyle = mask ? '#000' : '#496360'
    c.fillRect(-0.46, north, 0.92, south - north)
    if (mini) {
      c.fillStyle = '#8d9e8d'
      for (const q of [-half, half - 1.3]) c.fillRect(q, north, 1.3, south - north)
      c.fillStyle = '#dac497'
      c.fillRect(-0.48, start, 0.96, north - start)
      c.fillRect(-0.48, south, 0.96, finish - south)
    }
  } else {
    // Both terrain layers have the same aperture. Keep the mask intact for
    // navigation below the ring road.
    c.globalCompositeOperation = 'destination-out'
    c.fillRect(-half - 0.25, start, 2 * half + 0.5, finish - start)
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
  c.fillStyle = side ? '#c8bfb2' : '#606872'
  c.fillRect(-W / 2, start - 1, W, L)
  if (side) {
    c.strokeStyle = '#9e9894'
    c.lineWidth = 0.02
    for (let i = start - 1; i < finish + 1; i += 0.42) {
      c.strokeRect(-W / 2, i, W, 0.42)
      for (let q = -W / 2 + 0.79; q < W / 2; q += 0.79) c.strokeRect(q, i, 0.79, 0.42)
    }
  } else {
    // Low-contrast aggregate, white edge lines, inset drains and approach arrows.
    for (let i = 0; i < 50000; i++) {
      c.fillStyle = i % 2 ? '#74798066' : '#4d545b66'
      c.fillRect(((i * 3.673873) % W) - W / 2, ((i * 81.78721) % L) + start - 1, 0.048, 0.044)
    }
    for (const j of [-1, 1]) {
      c.fillStyle = '#f1e5bd'
      c.fillRect(j * 0.12 - 0.044, start, 0.088, north - start)
      c.fillRect(j * 0.12 - 0.044, south, 0.088, finish - south)
      c.fillStyle = '#efece3'
      c.fillRect(j * 4.98 - 0.072, start, 0.144, finish - start)
      for (let d = start; d < finish; d += 3.5) {
        c.fillStyle = '#323d42'
        c.fillRect(j * 5.38 - 0.18, d, 0.36, 1.45)
        c.fillStyle = '#798288'
        for (let z = 0; z < 1.4; z += 0.12) c.fillRect(j * 5.38 - 0.17, d + z, 0.34, 0.052)
      }
      for (const d of [-65, -40, 53, 92]) {
        c.save()
        c.translate(j * 2.83, d)
        if (j < 0) c.rotate(pi)
        c.beginPath()
        const p = [
          [0, -2.5],
          [0.93, -0.34],
          [0.21, -0.76],
          [0.21, 2.28],
          [-0.21, 2.28],
          [-0.21, -0.76],
          [-0.93, -0.34],
        ]
        for (const [x, y] of p) c.lineTo(x, y)
        c.closePath()
        c.fillStyle = '#f9f7e9'
        c.fill()
        c.restore()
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
  const geo = new T.PlaneGeometry(W, L, 1, L)
  const mid = (start + finish) / 2,
    pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const s = mid - pos.getY(i)
    pos.setZ(i, roadY(s) + (side ? walkway(s) : 0) + 0.025)
  }
  geo.computeVertexNormals()
  const mat = texture(tex)
  for (const q of side ? [-(kerb + W / 2), kerb + W / 2] : [0])
    mesh(geo, mat, q, 0, mid, 1, 1, 1, 0, -pi / 2)
}

// Extrude a longitudinal section across a narrow band of the road.
function section(shape, q, width, c) {
  const g = new T.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false })
  mesh(g, c, q + width / 2, 0, 0, 1, 1, 1, -pi / 2)
}
function edgeSection(base, top) {
  const s = new T.Shape()
  s.moveTo(start, base(start))
  for (let i = start + 1; i <= finish; i++) s.lineTo(i, base(i))
  for (let i = finish; i >= start; i--) s.lineTo(i, top(i))
  s.closePath()
  return s
}
function walls() {
  const curb = edgeSection(
    (s) => roadY(s) - 0.03,
    (s) => roadY(s) + walkway(s) + 0.026,
  )
  const outer = edgeSection(
    (s) => roadY(s) - 0.24,
    () => 0.21,
  )
  for (const j of [-1, 1]) {
    section(curb, j * kerb, 0.09, 0xaba99f)
    section(outer, j * (half + 0.34), 0.72, 0xc1beb6)
    block(j * (half + 0.34), (start + finish) / 2, 0.72, finish - start, 5.15)
    for (const [s, e] of [
      [start, north],
      [south, finish],
    ]) {
      const length = e - s,
        mid = (s + e) / 2
      box(0xe4ddcf, j * (half + 0.35), 0.24, mid, 0.86, 0.19, length)
      for (const h of [0.61, 1.12]) box(0x405760, j * (half + 0.3), h, mid, 0.097, 0.09, length)
      for (let t = s; t < e; t += 2.94) box(steel, j * (half + 0.3), 0.69, t, 0.1, 0.98, 0.11)
      for (let t = s + 2; t < e; t += 4) {
        const lo = roadY(t) + 0.18
        box(0x999a94, j * (half - 0.025), lo / 2, t, 0.033, abs(lo) + 0.26, 0.054)
      }
    }
  }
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
  placement.tr = { x: x0, z: z0, k: 1, y: 1, a }
  pavement(false)
  pavement(true)
  walls()
  interior()
  placement.tr = null
}
