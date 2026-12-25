import { T, mesh } from './engine.js'
const { sin, cos, PI: P, sqrt, abs, exp } = Math,
  V = (...p) => new T.Vector3(...p)
const bead = new T.SphereGeometry(1, 10, 8)

// Build in portrait coordinates, then fit to the head joint before skinning.
export function portrait(parent, index, skin, ride, style) {
  const crowd = style.crowd
  const student = index < 7,
    pony = index === 1 || index === 6
  const capped = student && (index === 3 || index === 4) && !style.fighter
  const crop = ride || capped || style.fighter
  const qian = index === 7,
    hai = index === 8,
    dong = index === 10,
    xin = index === 11
  const first = parent.children.length
  const eyeLine = []
  function add(g, c) {
    return mesh(g, c, 0, 0, 0, 1, 1, 1, 0, 0, 0, parent)
  }
  function oval(c, x, y, z, w, h, d, r = 0) {
    const m = add(bead, c)
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.rotation.z = r
    return m
  }
  function path(c, r, pts, n = 24) {
    return add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(pts.map((a) => V(...a))),
        Math.ceil(n * (crowd ? 0.26 : student ? 0.44 : 0.62)),
        r,
        5,
      ),
      c,
    )
  }
  function surface(c, n, m, f, direction = 1) {
    // Allocate vertices where the nose, eyelids and jaw turn. The back of the
    // head and hair use a much coarser grid, including on named portraits.
    if (n === 184) {
      n = crowd ? 36 : student ? 74 : 80
      m = crowd ? 26 : student ? 50 : 56
    } else {
      n = Math.max(5, Math.round(n * (crowd ? 0.18 : student ? 0.36 : 0.5)))
      m = Math.max(4, Math.round(m * (crowd ? 0.18 : student ? 0.32 : 0.45)))
    }
    const g = new T.PlaneGeometry(1, 1, n, m),
      a = g.attributes.position
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++)
        a.setXYZ(j * (n + 1) + i, ...f(direction < 0 ? 1 - i / n : i / n, 1 - j / m))
    g.computeVertexNormals()
    return add(g, c)
  }
  const rings = hai
    ? [
        [-1.28, 0.02, 0.6, 0.57],
        [-1.238, 0.218, 0.81, 0.25],
        [-1.125, 0.369, 0.881, -0.21],
        [-0.93, 0.579, 0.873, -0.57],
        [-0.68, 0.741, 0.909, -0.89],
        [-0.31, 0.903, 0.941, -1.03],
        [0.04, 0.932, 0.964, -1.087],
        [0.36, 0.928, 0.98, -1.12],
        [0.76, 0.934, 0.931, -1.068],
        [1.1, 0.813, 0.828, -0.932],
        [1.42, 0.456, 0.45, -0.558],
        [1.54, 0.002, 0, -0.01],
      ]
    : qian
      ? [
          [-1.28, 0.01, 0.61, 0.59],
          [-1.238, 0.326, 0.83, 0.32],
          [-1.12, 0.65, 0.938, -0.23],
          [-0.914, 0.887, 0.952, -0.663],
          [-0.607, 0.987, 1, -0.942],
          [-0.22, 1.036, 1.014, -1.1],
          [0.11, 1.018, 0.995, -1.153],
          [0.54, 0.966, 1.003, -1.146],
          [0.92, 0.905, 0.914, -1.08],
          [1.31, 0.697, 0.682, -0.795],
          [1.54, 0.001, 0, -0.01],
        ]
      : [
          [-1.28, 0.01, 0.62, 0.58],
          [-1.244, 0.33, 0.846, 0.33],
          [-1.134, 0.54, 0.911, -0.167],
          [-0.97, 0.727, 0.937, -0.53],
          [-0.69, 0.852, 0.962, -0.867],
          [-0.32, 0.959, 0.996, -1.019],
          [0.04, 0.977, 0.988, -1.123],
          [0.49, 0.984, 1.004, -1.151],
          [0.908, 0.909, 0.905, -1.076],
          [1.3, 0.664, 0.661, -0.797],
          [1.54, 0.001, 0, -0.01],
        ]
  // Width and forward projection from chin to temples, in portrait coordinates.
  if (dong || xin) {
    const widths = dong
      ? [0.01, 0.253, 0.481, 0.699, 0.872, 0.975, 0.99, 0.977, 0.916, 0.664, 0.001]
      : [0.01, 0.211, 0.405, 0.583, 0.746, 0.925, 0.968, 0.991, 0.944, 0.695, 0.001]
    rings.forEach((ring, i) => {
      ring[1] = widths[i]
      if (i < 5) ring[2] += dong ? -0.022 : 0.032
    })
  }
  if (student) {
    const jaw = [0.94, 0.735, 1.024, 0.87, 1.02, 0.89, 0.8][index]
    rings.forEach((ring, i) => {
      if (i > 0 && i < 6) ring[1] *= 1 + (jaw - 1) * Math.min((6 - i) * 0.37, 1)
      if (i === 2 || i === 3) ring[2] += pony ? 0.052 : 0.018
      if (i === 5) ring[1] *= index === 2 ? 1.025 : 0.994
    })
  }
  function section(y) {
    let j = 1
    while (j < rings.length - 1 && rings[j][0] < y) j++
    const a = rings[j - 1],
      b = rings[j],
      t = (y - a[0]) / (b[0] - a[0])
    return [1, 2, 3].map((i) => {
      const slope = (k) => {
        let l = rings[Math.max(0, k - 1)],
          r = rings[Math.min(rings.length - 1, k + 1)]
        return (r[i] - l[i]) / (r[0] - l[0])
      }
      return (
        a[i] +
        (b[i] - a[i]) * t * t * (3 - 2 * t) +
        (b[0] - a[0]) * t * (1 - t) * ((1 - t) * slope(j - 1) - t * slope(j))
      )
    })
  }
  function relief(x, y) {
    x = abs(x)
    const b = (a, h, w, d) => exp(-(((x - a) / w) ** 2 + ((y - h) / d) ** 2))
    if (dong || xin)
      return (
        cheek() +
        (xin ? 0.193 : 0.163) * b(0, -0.1, 0.129, 0.39) +
        (dong ? 0.216 : 0.253) * b(0, -0.355, dong ? 0.157 : 0.134, 0.133) +
        0.102 * b(0.166, -0.382, 0.094, 0.082) -
        0.048 * b(0.152, -0.431, 0.07, 0.029) +
        (xin ? 0.048 : 0.022) * b(0.58, -0.32, 0.24, 0.18)
      )
    if (hai)
      return (
        0.203 * b(0, -0.07, 0.119, 0.39) +
        0.228 * b(0, -0.357, 0.142, 0.133) +
        0.1 * b(0.172, -0.385, 0.086, 0.086) -
        0.047 * b(0.121, -0.421, 0.07, 0.029) +
        cheek()
      )
    return (
      (pony ? 0.143 : 0.171) * b(0, -0.07, 0.137, 0.39) +
      (qian ? 0.214 : pony ? 0.169 : student ? 0.225 : 0.255) *
        b(0, -0.358, qian ? 0.201 : 0.181, 0.154) +
      (qian ? 0.112 : student ? 0.111 : 0.146) * b(qian ? 0.228 : 0.192, -0.386, 0.106, 0.102) -
      0.069 * b(0.152, -0.431, 0.07, 0.029) +
      cheek()
    )
    function cheek() {
      return (
        -0.09 * b(0.406, 0.124, 0.267, 0.13) -
        0.029 * b(0.162, -0.085, 0.064, 0.264) +
        0.018 * b(0.067, -0.54, 0.043, 0.098) -
        0.021 * b(0.309, -0.455, 0.056, 0.124) +
        (hai ? 0.058 : 0.078) * b(0.43, 0.327, 0.266, 0.103) +
        (hai ? 0.032 : 0.052) * b(0.594, -0.247, 0.241, 0.218) +
        0.013 * b(0.41, -0.021, 0.177, 0.045) +
        0.064 * b(0, -0.685, 0.384, 0.18) +
        0.07 * b(0, -1.17, 0.36, 0.129) -
        0.019 * b(0.389, -0.594, 0.04, 0.081)
      )
    }
  }
  function depth(x, y) {
    const [w, f, b] = section(y)
    return (f + b) / 2 + ((f - b) / 2) * Math.max(0, 1 - (x / w) ** 2) ** 0.375 + relief(x, y)
  }
  const face = surface(skin, 184, 180, (u, v) => {
    const q = 2 * u - 1
    const y = v < 0.68 ? -1.28 + v * 2.34 : 0.3112 + (v - 0.68) * 3.84,
      [w, f, b] = section(y),
      a = q * P * (0.414 + 0.586 * q * q),
      x = w * sin(a)
    return [x, y, cos(a) >= 0 ? depth(x, y) : (f + b) / 2 - ((f - b) / 2) * abs(cos(a)) ** 0.75]
  })
  // Subtle warmth across cheeks, eyelid depth and shadow below the jaw.
  const pos = face.geometry.attributes.position,
    rgb = []
  for (let i = 0; i < pos.count; i++) {
    const x = abs(pos.getX(i)),
      y = pos.getY(i),
      z = pos.getZ(i)
    const spot = (cx, cy, w, h) => (z < 0.24 ? 0 : exp(-(((x - cx) / w) ** 2 + ((y - cy) / h) ** 2)))
    const blush = 0.093 * spot(0.57, -0.303, 0.33, 0.239) + 0.085 * spot(0, -0.356, 0.185, 0.15)
    const ao =
      1 -
      0.31 * spot(0.409, 0.111, 0.35, 0.23) -
      0.093 * spot(0.167, -0.041, 0.105, 0.28) -
      0.126 * spot(0.265, -0.387, 0.043, 0.12) -
      0.078 * spot(0.334, -0.58, 0.067, 0.171) -
      0.22 * spot(0.094, -0.467, 0.27, 0.089) -
      0.18 * spot(0, -0.913, 0.31, 0.1) -
      0.33 * spot(0, 0.949, 0.971, 0.393) -
      0.19 * Math.max(0, -y - 0.7)
    rgb.push(ao + blush * 0.19, ao - blush, ao - blush * 0.75)
  }
  face.geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  function trace(c, r, fn) {
    path(
      c,
      r,
      Array.from({ length: 15 }, (_, j) => fn(j / 14)),
    )
  }
  for (const s of [-1, 1]) {
    oval(
      skin,
      s * (hai ? 0.923 : qian ? 1.018 : 1.005),
      -0.122,
      -0.008,
      qian ? 0.118 : 0.155,
      qian ? 0.269 : 0.302,
      0.142,
      s * -0.1,
    )
    oval(0xcb8164, s * (hai ? 0.965 : 1.05), -0.108, 0.109, 0.054, 0.153, 0.033)
    oval(skin, s * (hai ? 0.935 : 1.023), -0.193, 0.124, 0.047, 0.076, 0.026)
    if (hai) oval(0x834434, s * 0.121, -0.421, depth(0.121, -0.421), 0.045, 0.013, 0.011, s * 0.13)
    else
      oval(
        0x834434,
        s * 0.152,
        -0.431,
        depth(0.152, -0.431),
        0.055,
        0.02,
        0.012,
        s * (qian ? 0.23 : 0.07),
      )
    const eye = (u, v) => {
      const x = s * ((hai ? 0.196 : qian ? 0.233 : 0.222) + 0.421 * u),
        y =
          (dong
            ? 0.078 + 0.025 * u
            : xin
              ? 0.094 - 0.017 * u
              : hai
                ? 0.099 - 0.035 * u
                : qian
                  ? 0.079 + 0.024 * u
                  : (pony ? 0.069 : 0.063) + (index === 2 ? 0.018 : 0.048) * u) +
          sin(P * u) ** 0.79 *
            ((hai ? -0.05 : -0.059) +
              (dong
                ? 0.135
                : xin
                  ? 0.104
                  : hai
                    ? 0.116
                    : qian
                      ? 0.119
                      : student && !pony
                        ? 0.137
                        : 0.165) *
                v)
      return [x, y, depth(x, y) + 0.006 + sin(P * u) * (0.031 + 0.012 * sin(P * v))]
    }
    // Close the eyelids in the local frame of each eye. Keeping the two
    // pivots separate is important for the tilted, glasses-wearing heads.
    const eyelid = parent.children.length
    eyeLine.push(V(...eye(0.49, 0.171)))
    surface(0xdbc5b6, 36, 10, eye, s)
    for (const [col, r, z] of [
      [0x41322d, 0.07, 0.005],
      [0x211c1b, 0.039, 0.011],
    ]) {
      surface(
        col,
        24,
        12,
        (u, v) => {
          const t = (qian ? 0.467 : 0.488) + ((u - 0.5) * 2 * r) / 0.421
          const low = eye(t, 0)[1],
            high = eye(t, 1)[1],
            span = r * sqrt(1 - (2 * u - 1) ** 2)
          const mid = hai ? 0.075 : 0.101
          const y = Math.max(low, mid - span) * (1 - v) + Math.min(high, mid + span) * v
          const a = eye(t, (y - low) / (high - low))
          return [a[0], a[1], a[2] + z]
        },
        s,
      )
    }
    const glint = eye(0.49 - 0.053 * s, 0.68)
    oval(0xfff2d8, glint[0], glint[1], glint[2] + 0.014, 0.014, 0.013, 0.009)
    trace(0x402923, 0.009, (u) => eye(u, 1))
    for (let i = eyelid; i < parent.children.length; i++)
      parent.children[i].userData.eye = eyeLine.length - 1
    // The lower lid stays put, leaving a thin crease while the eye is shut.
    trace(0x97543e, 0.0085, (u) => eye(u, 0))
    trace(0xb37556, 0.006, (u) => {
      let [x, y] = eye(0.07 + 0.87 * u, 1)
      y += hai ? 0.041 : 0.029
      return [x, y, depth(x, y) + 0.004]
    })
    const brow = surface(
      pony ? 0x4e3530 : 0x382825,
      44,
      12,
      (u, v) => {
        if (dong || xin) {
          const x = s * (0.185 + 0.528 * u),
            y =
              (dong ? 0.357 : 0.312) +
              0.05 * sin(P * u) +
              (dong ? -0.026 : 0.025) * u +
              (0.011 + (dong ? 0.093 : 0.065) * sin(P * u) ** 0.68) * (v - 0.5)
          return [x, y, depth(x, y) + 0.012]
        }
        if (hai) {
          const x = s * (0.182 + 0.47 * u),
            y = 0.315 + 0.061 * sin(u * P) - 0.026 * u + (0.012 + 0.086 * sin(P * u) ** 0.66) * (v - 0.5)
          return [x, y, depth(x, y) + 0.012]
        }
        const x = s * ((qian ? 0.225 : 0.154) + (qian ? 0.548 : 0.546) * u),
          y =
            (qian
              ? 0.362 + 0.069 * sin(u * P) + 0.044 * u
              : (pony ? 0.319 : 0.29) +
                (pony ? 0.048 : 0.035) * sin(u * P) -
                (index === 5 ? 0.039 : 0.015) * u) +
            (0.005 + (qian ? 0.098 : pony ? 0.058 : 0.076) * sin(P * u) ** 0.57 * (1.43 - 0.92 * u)) *
              (v - 0.5)
        return [x, y, depth(x, y) + 0.012]
      },
      s,
    )
    brow.userData.fibre = 2
  }
  function mouth(u) {
    if (student) {
      const t = 2 * u - 1,
        x = (pony ? 0.323 : 0.308) * t
      const y = -0.704 + (0.023 + 0.021 * sin(index * 2.5)) * t * t + 0.006 * cos(2 * P * t) - t * 0.006
      return [x, y, depth(x, y) + 0.017]
    }
    if (dong || xin) {
      const t = 2 * u - 1,
        x = (xin ? 0.414 : 0.352) * t,
        y = -0.693 + (xin ? 0.111 : 0.041) * t * t + 0.014 * t + 0.007 * cos(2 * P * t)
      return [x, y, depth(x, y) + 0.022]
    }
    if (hai) {
      const t = 2 * u - 1,
        x = 0.319 * t,
        y = -0.691 + 0.029 * t * t + 0.014 * t + 0.004 * cos(2 * P * t) * sin(P * u)
      return [x, y, depth(x, y) + 0.024]
    }
    const t = 2 * u - 1,
      x = (qian ? 0.382 : 0.361) * t,
      y =
        (qian ? -0.703 : -0.765) +
        (qian ? -0.038 : -0.015) * t * t -
        0.006 * t +
        0.008 * cos(2 * P * t) * sin(P * u)
    return [x, y, depth(x, y) + 0.024]
  }
  const gap = (u) => (xin ? 0.119 : dong ? 0.036 : 0) * sin(P * u) ** 0.82
  if (dong || xin) {
    surface(0x57272a, 44, 10, (u, v) => {
      let [x, y] = mouth(u)
      y += gap(u) * (v - 0.5)
      return [x, y, depth(x, y) + 0.02]
    })
    surface(0xfff2df, 42, 8, (u, v) => {
      let [x, y] = mouth(0.12 + 0.76 * u)
      y += gap(0.12 + 0.76 * u) * (0.47 - (xin ? 0.59 : 0.42) * (1 - v) * sin(P * u) ** 0.45)
      return [x, y, depth(x, y) + 0.025]
    })
  }
  for (const side of [-1, 1])
    surface(
      student && !pony ? (side > 0 ? 0xb1715b : 0xc3826e) : side > 0 ? 0x9e5547 : 0xbf7466,
      56,
      12,
      (u, v) => {
        let [x, y] = mouth(u)
        y += (side * gap(u)) / 2
        y +=
          side *
          v *
          (student ? 0.79 : 1) *
          (side > 0
            ? (dong || xin ? 0.038 : qian ? 0.042 : 0.068) +
              0.018 * exp(-(((abs(x) - 0.09) / 0.063) ** 2))
            : dong || xin
              ? 0.061
              : hai
                ? 0.062
                : qian
                  ? 0.074
                  : 0.102) *
          sin(P * u) ** 0.71
        return [x, y, depth(x, y) + 0.005 + 0.019 * (1 - v) + 0.023 * sin(P * v) * sin(P * u)]
      },
      side,
    )
  if (!dong && !xin) trace(0x733c32, 0.006, mouth)

  if (hai || index === 5) {
    for (const s of [-1, 1]) {
      const frame = (t) => [
        s * (0.448 + 0.343 * cos(t)),
        0.045 + 0.25 * sin(t) - 0.009 * cos(t),
        1.141 - 0.148 * cos(t),
      ]
      for (const top of [true, false])
        path(
          top ? 0x211e20 : 0xbcb5ae,
          top ? 0.022 : 0.013,
          Array.from({ length: 34 }, (_, j) => frame((top ? 0 : P) + (j * P) / 33)),
          40,
        )
      path(0x231e21, 0.025, [
        [s * 0.767, 0.091, 1],
        [s * 0.933, 0.128, 0.917],
        [s * 0.98, 0.139, 0.297],
        [s * 0.965, 0.118, 0.011],
      ])
      oval(0xbeb4a9, s * 0.875, 0.125, 0.965, 0.045, 0.029, 0.035)
    }
    path(0x938377, 0.017, [
      [-0.109, 0.076, 1.29],
      [0, 0.116, 1.294],
      [0.109, 0.076, 1.29],
    ])
  }
  function lock(c, pts, w, d) {
    const cr = new T.CatmullRomCurve3(pts.map((a) => V(...a)))
    const strand = surface(c, 14, 32, (u, v) => {
      const t = cr.getTangent(v),
        p = cr.getPoint(v),
        r = 0.014 + 0.986 * sin(P * v) ** 0.58
      const a = V(-t.y, t.x, 0).normalize(),
        b = t.clone().cross(a)
      return p
        .addScaledVector(a, w * r * cos(2 * P * u))
        .addScaledVector(b, d * r * sin(2 * P * u))
        .toArray()
    })
    strand.userData.fibre = Math.max(4, Math.round(w * 220))
  }
  function studentHair() {
    const hair = style.hair
    const shade = (k) => new T.Color(hair).multiplyScalar(k).getHex()
    const swept = index === 0 || index === 5
    const part = index === 6 ? -0.19 : swept ? 0.329 : 0.119
    // Let the hairline turn over the temples and fall to a short nape.
    function scalp(u, v) {
      const a = (2 * u - 1) * P,
        t = cos(a)
      const base =
        t < 0 ? 0.088 + 0.923 * t : 0.079 + 0.89 * t ** 1.38 - 0.285 * exp(-(((t - 0.34) / 0.131) ** 2))
      const h = base + (1.54 - base) * v
      const [w, f, b] = section(h)
      const bulk = (crop ? 0.075 : 0.134) + 0.017 * sin(12 * a + 2 * v)
      const k = 1 + bulk * (1 - 0.56 * v),
        x = w * sin(a)
      return [
        x * k - 0.082 * v * (1 - v),
        h + v * (crop ? 0.024 : 0.107),
        (t > 0 ? depth(x, h) : (f + b) / 2 - ((f - b) / 2) * abs(t) ** 0.75) * k - 0.031,
      ]
    }
    surface(hair, 128, 43, scalp).userData.fibre = 219
    for (const s of [-1, 1]) {
      lock(
        hair,
        [
          [s * 0.806, 1.009, 0.346],
          [s * 0.98, 0.659, 0.402],
          [s * 0.985, 0.279, 0.319],
          [s * 0.976, -0.099, 0.237],
        ],
        0.127,
        0.106,
      )
      if (pony && !ride)
        lock(
          shade(1.26),
          [
            [s * 0.771, 1.105, 0.64],
            [s * 0.928, 0.476, 0.548],
            [s * 1.012, -0.121, 0.324],
            [s * 0.986, -0.513, 0.42],
          ],
          0.034,
          0.029,
        )
    }
    if (!crop) {
      // A swept crown under the separated locks gives a continuous skull profile.
      const crown = oval(hair, -0.056, 1.163, -0.082, 0.872, 0.526, 0.946)
      crown.rotation.z = 0.039
      crown.userData.fibre = 214
      if (!crowd)
        for (let j = -4; j <= 4; j++) {
          const t = j / 4
          lock(
            shade(1.2 + 0.15 * cos(j * 2)),
            [
              [0.621 * t, 0.284, -1.023 + 0.55 * t * t],
              [0.617 * t, 1.001, -0.993 + 0.47 * t * t],
              [0.641 * t, 1.591 - 0.217 * t * t, -0.444],
              [0.466 * t, 1.666 - 0.145 * t * t, 0.013],
              [0.492 * t, 1.383 - 0.24 * abs(t), 0.433],
            ],
            0.08,
            0.025,
          )
        }
      for (const s of [-1, 1]) {
        const count = crowd ? 5 : swept ? (s < 0 ? 13 : 6) : 9
        for (let j = 0; j < count; j++) {
          const t = j / (count - 1)
          const end = part * (1 - t) + s * (0.32 * (1 - t) + 0.985 * t)
          const h = 1 - end * end
          const drop = pony ? 0.776 : swept ? 0.546 : 0.457
          lock(
            shade(0.87 + 0.56 * (j % 3) * 0.5),
            [
              [part * 0.637 + s * t * 0.291, 1.476, -0.29 + 0.144 * t],
              [part * 0.52 + s * t * 0.583, 1.61 - 0.27 * t + 0.025 * sin(5 * j), 0.42 - 0.25 * t],
              [end * 0.88 - part * 0.32, 1.308 - 0.34 * t, 0.929 - 0.523 * end * end],
              [end, drop + 0.31 * h - 0.29 * t + 0.067 * sin(j * 2.12), 1.07 - 0.535 * end * end],
            ],
            0.139 - 0.052 * t,
            0.105,
          )
        }
      }
      // Finer broken ends interrupt the uniform silhouette above the brow.
      if (!crowd)
        for (let j = 0; j < 11; j++) {
          const x = -0.654 + 0.131 * j + 0.049 * sin(9 * j)
          lock(
            shade(1.21),
            [
              [x * 0.68, 1.27, 0.58],
              [x, 1.004, 1.037 - 0.61 * x * x],
              [x - (swept ? 0.156 : 0.062), 0.84 + 0.082 * sin(4 * j), 1.055 - 0.503 * x * x],
              [
                x - 0.104 - 0.048 * sin(5 * j),
                (swept ? 0.77 : 0.885) + 0.096 * cos(4.1 * j),
                0.992 - 0.472 * (x - 0.104) ** 2,
              ],
            ],
            0.018 + 0.006 * sin(7 * j),
            0.019,
          )
        }
    }
    if (pony && !ride) {
      oval(style.edge, 0, 0.329, -1.32, 0.274, 0.239, 0.144)
      for (let i = -2; i <= 2; i++)
        lock(
          shade(1 + i * 0.084),
          [
            [0, 0.351, -1.236],
            [0.103 * i, 0.411, -1.562],
            [0.121 * i, -0.301, -1.778],
            [0.147 * i, -1.163, -1.822],
            [0.138 * i - 0.098, -1.985 + 0.096 * i * i, -1.622 - 0.046 * i],
          ],
          0.239,
          0.161,
        )
    }
    if (capped && !ride) {
      const cap = style.edge
      const dome = (u, v) => {
        const a = u * P * 2,
          b = v * P * 0.5
        return [
          1.183 * sin(a) * cos(b),
          0.616 + 1.122 * sin(b) + 0.106 * cos(a) * cos(b),
          1.293 * cos(a) * cos(b) - 0.051,
        ]
      }
      surface(cap, 108, 42, dome)
      for (let j = 0; j < 6; j++) trace(0x635e56, 0.009, (t) => dome((j + 0.5) / 6, t))
      oval(cap, 0, 1.739, -0.051, 0.076, 0.041, 0.073)
      for (const s of [-1, 1])
        surface(
          s > 0 ? cap : 0x383e43,
          48,
          14,
          (u, v) => {
            const x = 2 * u - 1
            return [
              x * 1.022,
              0.639 + 0.081 * v - 0.137 * x * x + 0.024 * s,
              0.627 + (0.723 + 0.604 * (1 - x * x) ** 0.62) * (1 - v),
            ]
          },
          s,
        )
    }
  }
  function hairStyle() {
    if (student || ride) return studentHair()
    if (hai) {
      const hair = 0x191820
      oval(hair, 0, 0.451, -0.45, 0.964, 1.001, 0.69)
      oval(hair, 0, 1.011, -0.067, 0.92, 0.55, 0.985)
      for (const s of [-1, 1]) {
        oval(hair, s * 0.919, 0.611, -0.061, 0.13, 0.536, 0.555, -s * 0.082)
        lock(
          hair,
          [
            [s * 0.766, 1.15, 0.221],
            [s * 0.946, 0.757, 0.286],
            [s * 0.958, 0.412, 0.257],
            [s * 0.949, 0.012, 0.225],
          ],
          0.084,
          0.122,
        )
      }
      {
        const cap = 0xc4c5bf
        function dome(u, v) {
          const a = u * 2 * P,
            b = v * P * 0.5
          return [1.155 * sin(a) * cos(b), 0.663 + 1.193 * sin(b), 1.205 * cos(a) * cos(b) - 0.041]
        }
        surface(cap, 108, 48, dome)
        for (let j = 0; j < 6; j++) trace(0xa5a59f, 0.009, (t) => dome((j + 0.5) / 6, t))
        oval(0xacaca3, 0, 1.834, -0.041, 0.084, 0.049, 0.084)
        oval(hair, 0, 0.85, 1.023, 0.461, 0.224, 0.154)
        path(cap, 0.051, [
          [-0.46, 0.711, 1.02],
          [0, 0.711, 1.18],
          [0.457, 0.711, 1.02],
        ])
        for (const y of [0.67, 0.754])
          path(0xaaa89e, 0.006, [
            [-0.46, y, 1.083],
            [0, y, 1.193],
            [0.46, y, 1.042],
          ])
        oval(0x958875, 0.307, 0.711, 1.137, 0.057, 0.073, 0.044)
        for (let j = -3; j <= 1; j++)
          oval(0x8e908c, j * 0.086, 0.711, 1.207 - 0.4 * (j * 0.086) ** 2, 0.014, 0.014, 0.012)
        surface(0xa7a9a4, 52, 12, (u, v) => {
          const x = 2 * u - 1
          return [x, 0.693 - 0.153 * x * x - 0.057 * v, -0.512 - (0.73 + 0.74 * v) * sqrt(1 - x * x)]
        })
      }
      return
    }
    const hair = 0x15161d
    oval(hair, 0, 0.442, -0.52, 1.036, 1.144, 0.767)
    oval(hair, 0, 1.197, -0.09, 1.003, 0.541, 0.993)
    for (const s of [-1, 1]) {
      oval(hair, s * 0.944, 0.641, -0.05, 0.111, 0.568, 0.533, -s * 0.084)
      lock(
        hair,
        [
          [s * 0.841, 1.151, 0.29],
          [s * 0.967, 0.751, 0.298],
          [s * 0.951, 0.456, 0.274],
          [s * 0.943, 0.092, 0.231],
        ],
        0.093,
        0.107,
      )
    }
    if (dong || xin) {
      // Cropped, broken fringe for Dong and a raised, swept crown for Xin.
      for (let j = -14; j <= 14; j++) {
        const x = j / 14,
          h = x * x,
          wave = 0.066 * sin(j * 4.6)
        lock(
          j % 3 ? hair : 0x22212a,
          [
            [0.42 * x, 1.57, -0.19],
            [0.65 * x + (xin ? 0.14 : 0), 1.76 - 0.31 * h + wave, 0.39],
            [0.83 * x, 1.35 - 0.32 * h, 0.875 - 0.37 * h],
            [
              0.94 * x + 0.029 * sin(j * 2),
              (dong ? 0.703 : 1.086) - 0.23 * h + wave,
              (dong ? 1.056 : 0.967) - 0.52 * h,
            ],
          ],
          dong ? 0.098 : 0.114,
          0.075,
        )
      }
      return
    }
    if (qian) {
      for (let j = -15; j <= 15; j++) {
        const x = j / 15
        lock(
          [hair, 0x1f2027, 0x191a21][(j + 15) % 3],
          [
            [0.45 * x + 0.136, 1.546, -0.109],
            [0.704 * x + 0.055, 1.724 - 0.344 * x * x, 0.427 - 0.22 * x * x],
            [0.865 * x - 0.003, 1.353 - 0.296 * x * x, 0.829 - 0.389 * x * x],
            [
              0.942 * x - 0.047,
              0.989 - 0.242 * x * x + 0.054 * x + 0.032 * sin(j * 4),
              0.962 - 0.539 * x * x,
            ],
          ],
          0.106,
          0.061,
        )
      }
    } else {
      for (const s of [-1, 1])
        for (let j = 0; j < 17; j++) {
          const t = j / 16
          lock(
            [hair, 0x22232b, 0x1a1c22][j % 3],
            [
              [0.064 + s * 0.295 * t, 1.586, 0.068],
              [0.05 + s * (0.171 + 0.344 * t), 1.612 - 0.065 * t, 0.522 - 0.292 * t],
              [s * (0.377 + 0.527 * t), 1.308 - 0.246 * t, 0.877 - 0.473 * t],
              [s * (0.468 + 0.537 * t), 0.989 - 0.466 * t + 0.054 * sin(j * 6), 0.916 - 0.732 * t],
            ],
            0.124,
            0.062,
          )
        }
      for (let j = -7; j <= 7; j++) {
        const t = j / 7
        lock(
          j % 3 ? hair : 0x1e1e26,
          [
            [0.088, 1.575, 0.263],
            [0.091 + t * 0.263, 1.584 - 0.11 * abs(t), 0.639],
            [0.039 + t * 0.453, 1.283 - 0.063 * abs(t), 0.918 - 0.199 * t * t],
            [t * 0.681 - 0.04, 1.057 - 0.198 * t * t + 0.058 * sin(j * 5), 0.985 - 0.299 * t * t],
          ],
          0.091,
          0.047,
        )
      }
      for (let j = -3; j <= 3; j++) {
        const x = j / 3
        lock(
          hair,
          [
            [0.033, 1.494, 0.652],
            [x * 0.24, 1.291, 0.884],
            [x * 0.48, 1.061, 0.923],
            [
              x * 0.613 + 0.01 + 0.048 * cos(j * 5),
              0.712 + 0.215 * abs(x) + 0.115 * sin(j * 4),
              1.008 - 0.263 * x * x,
            ],
          ],
          0.01 + 0.009 * abs(x),
          0.012,
        )
      }
    }
  }
  if (qian) {
    const rim = 0x211e25
    for (const s of [-1, 1]) {
      const f = (x) => Math.sign(x) * abs(x) ** 0.503
      const frame = (t) => [
        s * (0.462 + 0.382 * f(cos(t)) + 0.026 * f(sin(t))),
        0.042 + 0.219 * f(sin(t)) + 0.006 * cos(t),
        1.154 - 0.141 * f(cos(t)),
      ]
      path(
        rim,
        0.019,
        Array.from({ length: 65 }, (_, j) => frame((j * P) / 32)),
        72,
      )
      path(
        rim,
        0.026,
        Array.from({ length: 18 }, (_, j) => frame(0.49 + j * 0.126)),
        30,
      )
      path(rim, 0.033, [
        [s * 0.839, 0.135, 1.011],
        [s * 0.956, 0.179, 0.923],
        [s * 1.044, 0.144, 0.516],
        [s * 1.053, 0.125, 0.002],
      ])
      for (let j = 0; j < 3; j++)
        oval(0xccc9c0, s * (0.952 + j * 0.016), 0.178, 0.93 - j * 0.032, 0.02, 0.033, 0.019)
    }
    path(rim, 0.029, [
      [-0.092, 0.118, 1.286],
      [0, 0.152, 1.315],
      [0.092, 0.118, 1.286],
    ])
  }
  if (dong || xin || index === 2) {
    const dark = dong ? 0x332a25 : 0x181822
    for (const s of [-1, 1]) {
      const edge = (t) => Math.sign(t) * abs(t) ** (dong ? 0.64 : 0.48)
      const rim = (t) => {
        const x = edge(cos(t)),
          y = edge(sin(t))
        return [
          s * (0.451 + 0.368 * x + 0.021 * y),
          0.065 + (dong ? 0.199 : 0.178) * y + 0.012 * x,
          1.144 - 0.141 * x,
        ]
      }
      for (const top of [true, false])
        path(
          top || xin ? dark : 0xbfae96,
          top ? 0.02 : 0.011,
          Array.from({ length: 33 }, (_, i) => rim((top ? 0 : P) + (P * i) / 32)),
          44,
        )
      path(dark, 0.019, [
        rim(0.35),
        [s * 0.936, 0.135, 0.915],
        [s * 1.039, 0.127, 0.43],
        [s * 1.046, 0.099, 0],
      ])
    }
    path(dark, 0.018, [
      [-0.092, 0.079, 1.285],
      [0, 0.112, 1.301],
      [0.092, 0.079, 1.285],
    ])
  }
  hairStyle()
  const scale = student ? 0.085 : 0.083
  const matrix = new T.Matrix4().compose(
    V(0, 0.159, 0.026),
    new T.Quaternion().setFromAxisAngle(
      V(0, 0, 1),
      ride || student ? 0 : dong ? 0.018 : xin ? -0.117 : hai ? -0.097 : qian ? 0.155 : -0.056,
    ),
    V(
      student ? (pony ? 0.96 : 1.022) : xin ? 0.94 : hai ? 0.965 : qian ? 1 : 0.971,
      student ? 1.021 : dong ? 1.023 : hai ? 1.027 : qian ? 1 : 1.055,
      1,
    ).multiplyScalar(scale),
  )
  for (const child of parent.children.slice(first)) child.applyMatrix4(matrix)
  return eyeLine.map((point) => point.applyMatrix4(matrix).y)
}
