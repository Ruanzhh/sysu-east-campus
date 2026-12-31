import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

const V = (...v) => new T.Vector3(...v)
const skin = 0xe9ac89,
  hair = 0x181b26,
  blue = 0x607b91
function add(p, geo, c, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ color: c, roughness: 0.84, side: T.DoubleSide }),
  )
  p.add(o)
  o.position.set(x, y, z)
  return o
}
function oval(p, c, x, y, z, w, h, d, angle = 0) {
  const o = add(p, new T.SphereGeometry(1, 12, 8), c, x, y, z)
  o.scale.set(w, h, d)
  o.rotation.z = angle
  return o
}
function strand(p, c, w, d, ...points) {
  const curve = new T.CatmullRomCurve3(points.map((a) => V(...a)))
  const geo = new T.SphereGeometry(1, 8, 10)
  const v = geo.attributes.position
  for (let i = 0; i < v.count; i++) {
    const u = (1 - v.getY(i)) / 2,
      a = curve.getPoint(u)
    v.setXYZ(i, a.x + v.getX(i) * w * (1.25 - 0.97 * u), a.y, a.z + v.getZ(i) * d * (1.25 - 0.86 * u))
  }
  geo.computeVertexNormals()
  return add(p, geo, c)
}
function line(p, c, r, ...pts) {
  return add(p, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((a) => V(...a))), 10, r, 5), c)
}
function portrait(h) {
  const face = oval(h, skin, 0, 0.134, 0.018, 0.14, 0.17, 0.143)
  face.geometry = new T.SphereGeometry(1, 52, 40)
  const v = face.geometry.attributes.position
  for (let i = 0; i < v.count; i++) {
    const y = v.getY(i)
    const x = v.getX(i)
    if (v.getZ(i) > 0)
      v.setZ(
        i,
        v.getZ(i) +
          0.087 * Math.exp(-((x / 0.098) ** 2 + ((y + 0.219) / 0.072) ** 2)) +
          0.038 * Math.exp(-((x / 0.083) ** 2 + ((y + 0.13) / 0.16) ** 2)),
      )
    v.setX(i, x * (1 + 0.21 * Math.min(0, y)))
  }
  face.geometry.computeVertexNormals()
  for (const s of [-1, 1]) {
    oval(h, skin, s * 0.133, 0.111, 0.001, 0.024, 0.039, 0.022, -s * 0.16)
    oval(h, 0xc88372, s * 0.143, 0.109, 0.017, 0.009, 0.021, 0.004)
    const eye = new T.Group()
    h.add(eye)
    eye.position.set(s * 0.055, 0.121, 0.149)
    eye.rotation.y = s * 0.39
    oval(eye, 0xa96659, 0, -0.005, -0.0004, 0.024, 0.009, 0.002, s * 0.04)
    oval(eye, 0xffedda, 0, 0, 0, 0.024, 0.0115, 0.004)
    oval(eye, 0x392a29, -s * 0.001, -0.001, 0.003, 0.011, 0.011, 0.004)
    oval(eye, 0x19191f, -s * 0.001, -0.001, 0.006, 0.007, 0.008, 0.002)
    oval(eye, 0xffecd3, -0.003, 0.002, 0.008, 0.002, 0.002, 0.001)
    oval(eye, hair, 0, 0.008, 0.003, 0.025, 0.002, 0.002, -s * 0.045)
    oval(eye, 0x38272b, 0, 0.03, -0.002, 0.029, 0.0045, 0.003, -s * 0.12)
  }

  for (const side of [-1, 1]) {
    const geo = new T.PlaneGeometry(1, 1, 30, 3),
      { position: v, uv } = geo.attributes
    for (let i = 0; i < v.count; i++) {
      const u = uv.getX(i) * 2 - 1,
        x = 0.027 * u
      const y =
        0.061 +
        0.002 * u * u +
        0.001 * u +
        (uv.getY(i) - (side < 0 ? 1 : 0)) * (side > 0 ? 0.004 : 0.006) * (1 - u * u)
      v.setXYZ(i, x, y, 0.019 + 0.143 * Math.sqrt(1 - ((y - 0.134) / 0.17) ** 2 - (x / 0.127) ** 2))
    }
    geo.computeVertexNormals()
    add(h, geo, side > 0 ? 0x874745 : 0xc17b70)
  }
  oval(h, hair, 0, 0.204, -0.02, 0.156, 0.139, 0.156)
  oval(h, hair, 0, 0.137, -0.064, 0.142, 0.138, 0.098)
  for (let i = -6; i <= 6; i++) {
    const k = i / 6,
      x = k * 0.14,
      z = 0.137 - 0.08 * k * k
    strand(
      h,
      [0x1b1e2a, hair, 0x202331][(i + 6) % 3],
      0.034 + 0.009 * Math.cos(i),
      0.037,
      [x * 0.45 + 0.025, 0.329, 0.005],
      [x * 0.81 + 0.023, 0.29, z * 0.77],
      [x + 0.006 * Math.sin(i * 2), 0.233, z],
      [
        x + 0.012 * Math.sin(i * 3.6) + (i > 2 ? 0.019 : -0.031),
        0.157 + 0.049 * Math.sin(i * 1.37 + 0.4) ** 2 - 0.061 * k ** 6,
        z + 0.023,
      ],
    )
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      strand(
        h,
        hair,
        0.032,
        0.037,
        [0, 0.3, -0.005],
        [s * 0.125, 0.247, 0.042 - i * 0.026],
        [s * 0.135, 0.175, 0.049 - i * 0.025],
        [s * (0.137 - 0.009 * i), 0.08 + i * 0.01, 0.066 - i * 0.03],
      )
  }
  strand(
    h,
    hair,
    0.015,
    0.015,
    [-0.07, 0.282, 0.012],
    [-0.015, 0.33, 0.03],
    [0.034, 0.36, 0.011],
    [0.063, 0.35, 0],
  )
}
function badge(body) {
  for (const s of [-1, 1]) {
    line(
      body,
      0x1c3547,
      0.008,
      [s * 0.073, 0.48, 0.094],
      [s * 0.068, 0.41, 0.17],
      [s * 0.012, 0.245, 0.164],
    )
  }
  const pass = new T.Group()
  pass.name = 'card'
  body.add(pass)
  pass.position.set(0.004, 0.201, 0.168)
  pass.rotation.z = -0.106
  add(pass, new RoundedBoxGeometry(0.115, 0.074, 0.009, 3, 0.004), 0xefe6ce)
  add(pass, new T.BoxGeometry(0.115, 0.016, 0.001), 0x317670, 0, 0.025, 0.005)
  add(pass, new T.BoxGeometry(0.026, 0.03, 0.001), 0x96aab0, -0.034, -0.005, 0.005)
  for (let i = 0; i < 3; i++)
    add(
      pass,
      new T.BoxGeometry(0.052 - i * 0.007, 0.003, 0.001),
      0x9c9788,
      0.015,
      0.006 - i * 0.01,
      0.005,
    )
  add(pass, new T.BoxGeometry(0.024, 0.013, 0.014), 0x404651, 0, 0.041, 0)
}
// name, hair, skin, coat, style, jaw, width, eye openness, smile, heading
export const cast = [
  ['林栀', 0x42282a, 0xffc5a3, 0x24695c, 1, 0.32, 0.96, 1.21, 0.009, 0.24],
  ['周野', 0x171b24, 0xd8936b, 0xb6442e, 2, 0.04, 1.05, 0.84, 0.006, -0.28],
  ['叶宁', 0x191929, 0xf4b697, 0xedddbe, 3, 0.24, 0.93, 1.03, 0.003, 0.11],
  ['陈屿', 0x312424, 0xe9a57c, 0x354d77, 1, 0.15, 1, 1, 0.002, -0.32],
  ['许禾', 0x874528, 0xffc5a0, 0xefaa43, 2, 0.08, 1.04, 1.12, 0.012, -0.2],
  ['方远', 0x201d29, 0xf3b98c, 0x3c7981, 3, 0.34, 0.94, 0.82, -0.001, 0.34],
  ['沈青', 0x202034, 0xe8a17c, 0x784767, 1, 0.25, 0.99, 1.14, 0.006, -0.24],
  ['陆鸣', 0x513330, 0xf5b999, 0xe1d6bd, 2, 0.1, 1.06, 1.12, 0.01, 0.18],
  ['顾老师', 0x382533, 0xf0b495, 0x385568, 3, 0.23, 0.97, 0.94, 0.005, 0.28],
  ['何老师', 0x464455, 0xd29773, 0x534941, 2, 0.02, 1.05, 0.78, 0.003, -0.15],
  ['邱阿姨', 0x483038, 0xe7a17b, 0x963d3e, 3, -0.12, 1.09, 0.87, 0.013, 0.21],
  ['梁师傅', 0x68656a, 0xbf805e, 0x2c505e, 3, 0.01, 1.08, 0.74, 0.006, -0.3],
  ['黎老师', 0x392222, 0xf6bf96, 0xe6efeb, 4, 0.21, 0.97, 0.9, 0.005, 0.1],
  ['唐师兄', 0x232232, 0xe8ad80, 0xecf0f9, 4, 0.05, 1.04, 0.94, 0.006, -0.18],
  ['彤彤', 0x42212b, 0xf1bf91, 0x649cb6, 2, 0.16, 0.98, 1.05, 0.008, -0.22],
  ['小冯', 0x1e151a, 0xcf8a64, 0x697549, 1, 0.12, 1.09, 0.96, 0.002, 0.2],
  ['云舒', 0x291613, 0xe6a47a, 0xce7563, 3, 0.18, 0.99, 1.11, 0.012, -0.32],
  ['林熙', 0x161621, 0xf7bb90, 0x303945, 2, 0.26, 0.97, 0.83, 0.002, 0.12],
  ['小祺', 0x603927, 0xf5b18f, 0xf3efeb, 4, 0.17, 0.99, 1.12, 0.004, -0.39],
  ['阿俊', 0x30252a, 0xcb8867, 0xe4eff1, 4, 0.14, 1.07, 0.86, 0.008, 0.28],
  ['晓玥', 0x21192e, 0xf7be9b, 0xe9edf6, 4, 0.22, 0.96, 1.07, 0.007, -0.04],
  ['浩然', 0x171922, 0xe4ab8f, 0xeef1e9, 4, 0.03, 0.99, 1.03, 0.002, 0.42],
]

export const forgotten = cast.length
export function campusLook(n) {
  const [, , tone, shirt, cut] = cast[n] ?? []
  return n === forgotten
    ? { skin, shirt: blue, trim: 0x3e536c, pants: 0x273142, bag: 0x384e64, cut: 1, width: 0.84 }
    : {
        skin: tone,
        shirt,
        trim: new T.Color(shirt).multiplyScalar(0.52).getHex(),
        pants: 0x2c3441,
        bag: 0x29364b,
        cut,
        width: n % 2 === 0 ? 0.8 : 0.9,
      }
}
// Flatten nested eyes and accessories before baking into the shared skeleton.
export function flattenDetails(parent, draw) {
  const root = new T.Group()
  draw(root)
  root.updateMatrixWorld(true)
  root.traverse((m) => {
    if (!m.isMesh) return
    const copy = new T.Mesh(m.geometry, m.material)
    copy.applyMatrix4(m.matrixWorld)
    parent.add(copy)
  })
}
export function campusHead(h, n) {
  if (n === forgotten) {
    h.scale.x = 1.15
    portrait(h)
    return
  }
  const [, hair, skin, , , jaw, width, open, smile] = cast[n]
  h.scale.set(width / campusLook(n).width, n === 10 || n === 4 ? 0.94 : 1, 1)
  const girl = n % 2 === 0
  const dark = new T.Color(hair).multiplyScalar(0.7),
    accent = new T.Color(hair).multiplyScalar(1.43)
  const face = oval(h, skin, 0, 0.134, 0.018, 0.14, 0.17, 0.143)
  face.geometry = new T.SphereGeometry(1, 44, 32)
  const v = face.geometry.attributes.position
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i)
    v.setX(i, x * (1 + jaw * Math.min(0, y)))
    if (v.getZ(i) > 0)
      v.setZ(
        i,
        v.getZ(i) +
          (0.064 + 0.005 * n) * Math.exp(-((x / 0.113) ** 2 + ((y + 0.21) / 0.083) ** 2)) +
          0.033 * Math.exp(-((x / 0.09) ** 2 + ((y + 0.14) / 0.16) ** 2)),
      )
  }
  face.geometry.computeVertexNormals()
  const sep = 0.053 + 0.003 * Math.sin(n * 4)
  for (const s of [-1, 1]) {
    oval(h, skin, s * 0.135, 0.11, 0, 0.021, 0.038, 0.019, -s * 0.12)
    if (girl && n !== 10) oval(h, 0xffdf99, s * 0.147, 0.078, 0.018, 0.006, 0.008, 0.006)
    const e = new T.Group()
    h.add(e)
    e.position.set(s * sep, 0.119, 0.16 - 0.01 * (sep / 0.053) ** 2)
    e.rotation.y = s * 0.4
    e.rotation.z = s * ((n % 3) - 1) * 0.09
    oval(e, 0xffeee1, 0, 0, 0, 0.025, 0.012 * open, 0.004)
    oval(e, dark, 0, 0, 0.003, 0.011 * open, 0.0115 * open, 0.003)
    oval(e, 0x1c1720, 0, 0.001, 0.005, 0.007 * open, 0.009 * open, 0.002)
    oval(e, 0xfff6dd, -0.003, 0.004, 0.007, 0.0023, 0.0023, 0.001)
    line(e, 0x281c26, girl ? 0.0024 : 0.0018, [-0.025, 0, 0], [0, 0.011 * open, 0.004], [0.025, 0, 0])
    oval(
      e,
      dark,
      0,
      0.033 + (n % 3) * 0.002,
      -0.002,
      0.028,
      girl ? 0.0035 : 0.0055,
      0.003,
      s * (n === 1 || n === 5 ? 0.16 : -0.085),
    )
    if ([2, 3, 8, 9, 12, 13, 20].includes(n)) {
      const ring = add(
        h,
        new T.TorusGeometry(0.042, n === 3 ? 0.004 : 0.0024, 5, 26),
        n === 8 || n === 2 ? 0xca9657 : 0x252432,
        s * 0.056,
        0.116,
        0.17,
      )
      ring.scale.y = n === 9 ? 0.7 : 0.93
      ring.rotation.y = s * 0.2
      line(
        h,
        ring.material.color,
        0.002,
        [s * 0.097, 0.125, 0.16],
        [s * 0.13, 0.129, 0.08],
        [s * 0.145, 0.129, 0.001],
      )
      if (s === 1)
        line(
          h,
          ring.material.color,
          0.0026,
          [-0.015, 0.119, 0.179],
          [0, 0.125, 0.181],
          [0.015, 0.119, 0.179],
        )
    }
    if (n === 4 || n === 1)
      for (let i = 0; i < 4; i++)
        oval(
          h,
          0xad623c,
          s * (0.042 + i * 0.008),
          0.094 + 0.003 * Math.sin(i * 4),
          0.018 + 0.143 * Math.sqrt(0.95 - ((0.042 + i * 0.008) / 0.133) ** 2),
          0.0016,
          0.0016,
          0.002,
        )
  }
  for (const side of [-1, 1]) {
    const geo = new T.PlaneGeometry(1, 1, 30, 4),
      { position: v, uv } = geo.attributes
    for (let i = 0; i < v.count; i++) {
      const u = 2 * uv.getX(i) - 1,
        x = (0.026 + 0.004 * (n % 3)) * u
      const y =
        0.062 +
        smile * u * u +
        0.001 * u +
        (uv.getY(i) - (side < 0 ? 1 : 0)) * (side > 0 ? 0.0036 : 0.005) * (1 - u * u)
      const t = (y - 0.134) / 0.17
      v.setXYZ(i, x, y, 0.019 + 0.143 * Math.sqrt(1 - t * t - (x / (0.14 * (1 + jaw * t))) ** 2))
    }
    geo.computeVertexNormals()
    add(h, geo, side > 0 ? 0x803735 : girl ? 0xc75c56 : 0xb77160)
  }
  oval(h, hair, 0, 0.202, -0.022, 0.154, 0.135, 0.156)
  oval(h, dark, 0, 0.138, -0.071, 0.146, 0.142, 0.102)
  for (const s of [-1, 1]) {
    oval(h, hair, s * 0.136, 0.193, -0.009, 0.021, 0.083, 0.088)
    if ([0, 2, 6, 8].includes(n)) {
      const end = [-0.01, 0, -0.19, 0, 0, 0, -0.12, 0, 0.04][n]
      strand(
        h,
        hair,
        0.044,
        0.069,
        [s * 0.07, 0.288, 0],
        [s * 0.134, 0.208, 0.055],
        [s * 0.141, 0.095, 0.06],
        [s * 0.127, end, 0.091],
      )
    }
  }
  if (n === 12 || n === 14) {
    const tie = n === 12 ? 0x22857c : 0xf1bc50
    oval(h, hair, 0, 0.26, -0.129, 0.087, 0.08, 0.093)
    oval(h, tie, 0, 0.211, -0.188, 0.065, 0.021, 0.046)
    if (n === 14)
      strand(h, hair, 0.065, 0.047, [0, 0.199, -0.19], [0.016, 0.09, -0.207], [0.048, -0.12, -0.183])
  }
  const bob = n === 0 || n === 20
  if (n === 2 || n === 6 || bob || n === 16)
    oval(h, dark, 0, 0.071, -0.096, 0.174, bob ? 0.14 : 0.265, 0.079)
  if (n === 4 || n === 8 || n === 6 || n === 18)
    oval(h, hair, n === 6 ? -0.122 : 0, n === 8 ? 0.245 : 0.309, -0.097, 0.083, 0.084, 0.087)
  if (n === 4 || n === 18) oval(h, 0xf3b544, 0, 0.286, -0.08, 0.097, 0.015, 0.089)
  if (n === 7 || n === 10 || n === 15 || n === 19) {
    for (let i = -4; i <= 4; i++)
      for (let j = 0; j < 2; j++)
        oval(
          h,
          (i + j) % 2 ? accent : hair,
          i * 0.031,
          0.25 + 0.041 * j - 0.002 * i * i + 0.012 * Math.cos(i * 4),
          0.108 - j * 0.054 - 0.003 * i * i,
          0.048,
          0.052,
          0.056,
        )
  } else if (n === 1 || n === 11) {
    oval(h, hair, 0, 0.242, 0.015, 0.15, 0.081, 0.136)
  } else {
    for (let i = -6; i <= 6; i++) {
      const k = i / 6,
        x = k * 0.14,
        z = 0.141 - 0.082 * k * k
      const part = [-0.4, 0, 0.2, -0.45, 0, 0.03, 0.42, 0, -0.42, 0.4][n] ?? cast[n][9]
      const straight = bob
      const sign = k > part ? 1 : -1
      const end = straight
        ? 0.168 + 0.007 * Math.cos(i * 3)
        : 0.233 - 0.075 * Math.abs(k) - 0.028 * Math.sin(i * 2) ** 2 + (n >= 8 ? 0.04 : 0)
      strand(
        h,
        i % 4 ? hair : accent,
        0.042,
        0.039,
        [part * 0.102, 0.32, 0.018],
        [x * 0.66 + part * 0.045, 0.293, z * 0.81],
        [x, 0.251, z],
        [x + (straight ? -0.009 : sign * 0.03), end, z + 0.016],
      )
    }
  }
  if (n === 1 || n === 11) {
    const c = n === 1 ? 0x992e26 : 0x203648
    oval(h, c, 0, 0.263, -0.006, 0.17, 0.101, 0.17)
    oval(h, c, 0, 0.232, 0.141, 0.154, 0.012, 0.103)
    oval(h, 0xffdb92, 0, 0.279, 0.159, 0.016, 0.017, 0.004)
  }
  if (n === 3 || n === 6 || n === 17) {
    line(
      h,
      0x252630,
      0.012,
      [-0.165, 0.12, 0],
      [-0.139, 0.29, 0],
      [0, 0.35, 0],
      [0.139, 0.29, 0],
      [0.165, 0.12, 0],
    )
    for (const s of [-1, 1])
      oval(h, n === 3 ? 0x333649 : 0xefe7ce, s * 0.168, 0.117, 0.001, 0.033, 0.056, 0.051)
  }
  if (n === 9)
    for (const s of [-1, 1]) oval(h, dark, s * 0.016, 0.078, 0.153, 0.019, 0.005, 0.004, -s * 0.22)
  if (n === 6 || n === 0 || n === 16) {
    for (let i = 0; i < 2; i++)
      oval(h, n === 0 ? 0xffce87 : 0xf8f2e5, 0.118, 0.205 + i * 0.015, 0.109, 0.026, 0.004, 0.006, -0.25)
  }
}
export function campusClothes(body, n) {
  const labCoat = cast[n]?.[4] === 4
  if (labCoat) {
    const strap = n === 12 ? 0x126879 : 0x2d4976
    add(body, new T.BoxGeometry(0.141, 0.142, 0.015), strap, 0, 0.413, 0.117)
    for (const s of [-1, 1]) line(body, strap, 0.01, [s * 0.095, 0.47, 0.11], [0, 0.275, 0.182])
    add(body, new T.BoxGeometry(0.107, 0.122, 0.014), 0x216886, 0, 0.225, 0.181)
    add(body, new T.BoxGeometry(0.089, 0.068, 0.009), 0xfafbfe, 0, 0.212, 0.192)
    for (let i = 0; i < 2; i++)
      add(
        body,
        new T.BoxGeometry(0.018, 0.08, 0.014),
        i ? 0x216886 : 0xb14735,
        -0.127 + i * 0.025,
        0.339,
        0.163,
      )
  }
  if (labCoat || [2, 8, 9, 11].includes(n)) {
    for (const s of [-1, 1]) {
      const tab = add(
        body,
        new T.BoxGeometry(0.102, 0.091, 0.014),
        n === 2 ? 0xe9b686 : 0xfdf3df,
        s * 0.068,
        0.399,
        0.162,
      )
      tab.rotation.z = s * 0.58
    }
    if (n === 8 || n === 2) {
      for (const s of [-1, 1])
        oval(body, n === 2 ? 0x913f36 : 0x244156, s * 0.041, 0.35, 0.183, 0.054, 0.031, 0.017, s * 0.3)
      oval(body, 0xf1c475, 0, 0.349, 0.202, 0.018, 0.018, 0.01)
    }
  }
  if (n === 10) {
    add(body, new T.BoxGeometry(0.336, 0.24, 0.012), 0xe9c297, 0, 0.225, 0.17)
    for (const s of [-1, 1])
      line(
        body,
        0xe9c297,
        0.024,
        [s * 0.138, 0.31, 0.168],
        [s * 0.15, 0.435, 0.145],
        [s * 0.149, 0.476, 0],
      )
  }
}

// Keep the physical pass and the spectral eyes mutually exclusive.
export function xDetails(rig, mode) {
  if (mode === 'normal' || mode === 'reveal') {
    const card = new T.Group()
    badge(card)
    rig.body.add(card)
    rig.card = card
    card.visible = mode === 'normal'
  }
  rig.isShadowX = mode === 'shadow' || mode === 'reveal'
}
