import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { finish as m } from './light.js'
import { ink, metal, pi, rail, sides } from './fittings.js'

const soft = new RoundedBoxGeometry(1, 1, 1, 1, 0.214)
const bead = new T.SphereGeometry(1, 10, 8)
const gold = 0xb69458
const china = 0xe4e0c9
const felt = 0x333f45

// A closed, pleated cross section. The cloth hangs loosely at the hem,
// flattens over the back of the chair and narrows at the neck.
export function drape(profile) {
  const geo = new T.BufferGeometry(),
    xyz = [],
    idx = []
  const n = 32
  for (const [j, [y, w, d, offset, amount]] of profile.entries()) {
    for (let k = 0; k < n; k++) {
      const a = (k * 2 * pi) / n,
        s = Math.sin(a),
        c = Math.cos(a)
      const crease = Math.sin(7 * a + y * 0.9) + Math.cos(11 * a - y * 2.16) * 0.514
      const v = offset + c * d + amount * crease
      xyz.push(w * s, y + amount * 0.67 * Math.sin(5 * a), v)
      if (!j) continue
      const p = (j - 1) * n + k,
        q = (j - 1) * n + ((k + 1) % n)
      idx.push(p, q, p + n, p + n, q, q + n)
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}
const jacket = drape([
  [0.006, 0.002, 0.002, 0.051, 0],
  [0.012, 0.273, 0.101, 0.049, 0.021],
  [0.062, 0.272, 0.102, 0.043, 0.023],
  [0.22, 0.25, 0.093, 0.028, 0.026],
  [0.411, 0.235, 0.094, 0.009, 0.017],
  [0.592, 0.245, 0.102, 0, 0.019],
  [0.687, 0.271, 0.083, 0, 0.013],
  [0.722, 0.206, 0.082, 0.002, 0.007],
  [0.77, 0.095, 0.085, -0.011, 0.004],
  [0.771, 0, 0, 0, 0],
])
const hood = drape([
  [0, 0, 0, 0, 0],
  [0.036, 0.133, 0.043, 0.079, 0.008],
  [0.182, 0.169, 0.085, 0.072, 0.016],
  [0.305, 0.12, 0.087, 0.002, 0.012],
  [0.326, 0.074, 0.048, -0.019, 0.006],
  [0.312, 0.001, 0.001, -0.06, 0],
])
const sleeve = drape([
  [0, 0.001, 0.001, 0, 0],
  [0.015, 0.044, 0.033, 0.068, 0.002],
  [0.063, 0.049, 0.05, 0.069, 0.004],
  [0.093, 0.069, 0.061, 0.073, 0.007],
  [0.295, 0.066, 0.066, 0.052, 0.014],
  [0.536, 0.075, 0.079, 0.017, 0.006],
  [0.647, 0.064, 0.065, 0.007, 0.005],
  [0.687, 0.007, 0.007, 0, 0.001],
])
export function sweatshirt(b, y, color = 0x232d38) {
  b.piece(jacket, color, 0, y, 0, 1, 1, 1, 0, m.carpet)
  b.piece(hood, color, -0.012, y + 0.504, 0.064, 1, 1, 1, -0.114, m.carpet, -0.08, -0.09)
  for (const s of sides) {
    b.piece(
      sleeve,
      color,
      s * 0.302,
      y + (s < 0 ? 0.048 : 0.016),
      0.022,
      1,
      1,
      1,
      s * 0.163,
      m.carpet,
      s * 0.087,
      s * 0.094,
    )
    b.rod(0x978e77, [0.074 * s, y + 0.706, 0.144], [0.081 * s, y + 0.442 + s * 0.042, 0.133], 0.005)
  }
  b.box(0xb6afa3, 0.159, y + 0.466, 0.111, 0.061, 0.031, 0.01, 0, 0, 0, -0.057)
}

export function coatStand(b) {
  b.hit(0, 0, 0.51, 0.537, 0, false, 0.69)
  b.cyl(0x333e39, 0, 0.062, 0, 0.255, 0.052, m.steel)
  b.cyl(0x74533c, 0, 0.976, 0, 0.031, 1.784, m.oak)
  b.piece(bead, gold, 0, 1.885, 0, 0.045, 0.04, 0.045)
  for (let j = 0; j < 4; j++) {
    const peg = b.at(0, 0, (j * pi) / 2)
    peg.rod(0x8c674a, [0, 1.415 + j * 0.058, 0], [0, 1.622 + j * 0.063, 0.241], 0.021)
    peg.piece(bead, gold, 0, 1.632 + j * 0.063, 0.244, 0.034, 0.034, 0.034)
  }
  sweatshirt(b.at(0, 0.232, -0.18), 0.874, 0x27323a)
  // The coat is suspended from the low hook; the second sleeve falls free.
  for (const s of sides) {
    b.rod(0xb6a780, [-0.102, 1.207, -0.165], [s * 0.133 - 0.1, 0.991, -0.256], 0.011)
  }
  b.piece(soft, 0xc1b090, -0.109, 0.777, -0.267, 0.343, 0.461, 0.141, -0.215, m.carpet, 0.091, -0.071)
}
export function satchel(b, cloth = 0x485954) {
  b.hit(0, 0, 0.378, 0.31, 0, false, 0.41)
  b.piece(soft, cloth, 0, 0.284, 0, 0.357, 0.492, 0.221, 0, m.carpet, -0.092)
  b.piece(soft, 0x202728, 0, 0.403, 0.014, 0.361, 0.205, 0.226, 0, m.carpet, -0.092)
  b.piece(soft, cloth, 0, 0.407, 0.037, 0.366, 0.19, 0.216, 0, m.carpet, -0.092)
  b.piece(soft, cloth, 0, 0.192, 0.135, 0.323, 0.276, 0.125, 0.025, m.carpet, -0.061)
  b.box(0x283533, 0, 0.285, 0.194, 0.273, 0.023, 0.012)
  b.box(0xb18254, -0.053, 0.166, 0.204, 0.103, 0.06, 0.006)
  b.box(gold, 0.097, 0.26, 0.209, 0.016, 0.047, 0.009, 0, m.steel, 0, -0.347)
  b.rod(ink, [-0.068, 0.583, -0.03], [0.068, 0.583, -0.03], 0.013)
  for (const s of sides) {
    b.rod(ink, [s * 0.062, 0.501, -0.033], [s * 0.068, 0.583, -0.03], 0.013)
    b.piece(soft, ink, s * 0.113, 0.28, -0.148, 0.063, 0.395, 0.044, 0.1, m.carpet, -0.16)
  }
  b.piece(soft, cloth, 0.176, 0.171, 0, 0.097, 0.242, 0.159, 0, m.carpet)
  b.cyl(0x8b3c32, 0.184, 0.338, 0, 0.049, 0.237, m.carpet)
  b.cyl(0x482b25, 0.184, 0.373, 0, 0.052, 0.04)
  b.cyl(ink, 0.184, 0.49, 0, 0.028, 0.103)
  b.rod(ink, [0.185, 0.53, 0], [0.235, 0.5, 0.013], 0.009)
}
export function cable(b, points, color = 0x212725, r = 0.006) {
  for (let j = 1; j < points.length; j++) b.rod(color, points[j - 1], points[j], r)
}
export function tea(b, x, y, z, open = false) {
  b.contact(x, y, z, 0.095, 0.095)
  b.cyl(china, x, y + 0.086, z, 0.057, 0.17, m.paper)
  b.cyl(0xa17449, x, y + 0.08, z, 0.059, 0.086, m.cloth)
  b.cyl(0x50332a, x, y + 0.086, z, 0.06, 0.017)
  b.cyl(0xe8dec5, x, y + 0.166, z, 0.061, 0.015)
  if (open) {
    b.contact(x + 0.111, y, z + 0.061, 0.096, 0.096)
    b.cyl(0x492e18, x, y + 0.174, z, 0.052, 0.005)
    b.cyl(ink, x + 0.111, y + 0.01, z + 0.061, 0.063, 0.019)
  } else {
    b.cyl(ink, x, y + 0.181, z, 0.064, 0.021)
    b.rod(china, [x, y + 0.185, z], [x - 0.022, y + 0.263, z - 0.006], 0.006)
  }
}
export function draft(b, x, y, z, a, spec = 'notebook') {
  const d = b.at(x, z, a)
  d.contact(0, y, 0, 0.193, 0.267)
  d.box(0xaca790, 0, y + 0.003, 0, 0.214, 0.004, 0.297, 0, m.pages)
  d.panel(0, y + 0.006, 0, 0.214, 0.297, 0, spec, -pi / 2)
}
export function pen(b, x, y, z, a, color = 0x863d30) {
  const p = b.at(x, z, a)
  p.rod(color, [0, y + 0.009, -0.084], [0, y + 0.009, 0.069], 0.008)
  p.rod(rail, [0, y + 0.009, 0.069], [0, y + 0.009, 0.084], 0.005)
  p.box(0xe5dbbe, 0.005, y + 0.015, -0.046, 0.006, 0.005, 0.043)
}
export function laptop(b, x, y, z, a, active) {
  const l = b.at(x, z, a)
  l.contact(0, y, 0, 0.392, 0.28)
  l.piece(soft, rail, 0, y + 0.016, 0, 0.411, 0.025, 0.289, 0, m.steel)
  l.panel(0, y + 0.03, -0.026, 0.385, 0.146, 0, 'keys', -pi / 2)
  l.box(0x758385, 0, y + 0.029, 0.095, 0.136, 0.002, 0.074)
  l.box(ink, 0, y + 0.151, -0.16, 0.413, 0.263, 0.016, 0, 0, -0.165)
  l.panel(
    0,
    y + 0.149,
    -0.15,
    0.389,
    0.225,
    0,
    active ? 'laptop' : 'monitor|研讨室|待机',
    -0.165,
    active,
  )
  l.cyl(0x96db9e, 0.155, y + 0.028, 0.102, 0.003, 0.004, m.lit)
}
export function bin(b) {
  b.hit(0, 0, 0.379, 0.369, 0, false, 0.47)
  b.cyl(ink, 0, 0.091, 0, 0.153, 0.105)
  for (let j = 0; j < 12; j++) {
    const r = b.at(0, 0, (j * pi) / 6)
    r.rod(metal, [0, 0.11, 0.135], [0, 0.433, 0.172], 0.012)
  }
  b.cyl(metal, 0, 0.432, 0, 0.194, 0.031, m.steel)
  b.cyl(0x171d1d, 0, 0.451, 0, 0.18, 0.009)
  for (let j = 0; j < 5; j++)
    b.piece(
      soft,
      j % 2 ? 0xc4bba3 : 0xe0d5b8,
      Math.sin(j * 3) * 0.108,
      0.421 + 0.019 * j,
      Math.cos(j * 3) * 0.085,
      0.132,
      0.117,
      0.164,
      j * 1.97,
      0,
      j * 0.31,
      0.33 * j,
    )
  for (const s of sides)
    b.piece(soft, 0xccc5aa, 0.187 * s, 0.112, 0.263 + s * 0.085, 0.124, 0.13, 0.118, s, 0, 0.35, 0.5)
}
