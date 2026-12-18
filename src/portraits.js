import { T, mesh } from './engine.js'
const { sin, cos, PI: P, sqrt, abs, exp } = Math,
  V = (...p) => new T.Vector3(...p)
const bead = new T.SphereGeometry(1, 10, 8)

// Build in portrait coordinates, then fit to the head joint before skinning.
export function portrait(parent, index, skin, ride) {
  const qian = index === 7,
    hai = index === 8,
    dong = index === 10,
    xin = index === 11
  const first = parent.children.length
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
      new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((a) => V(...a))), Math.ceil(n * 0.68), r, 5),
      c,
    )
  }
  function surface(c, n, m, f, direction = 1) {
    n = Math.max(5, Math.round(n * (index >= 9 ? 0.85 : 0.46)))
    m = Math.max(4, Math.round(m * (index >= 9 ? 0.8 : 0.4)))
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
      0.154 * b(0, -0.07, 0.132, 0.39) +
      (qian ? 0.214 : 0.255) * b(0, -0.358, qian ? 0.201 : 0.181, 0.154) +
      (qian ? 0.112 : 0.146) * b(qian ? 0.228 : 0.192, -0.386, 0.106, 0.102) -
      0.069 * b(0.152, -0.431, 0.07, 0.029) +
      cheek()
    )
    function cheek() {
      return (
        -0.085 * b(0.406, 0.124, 0.267, 0.13) +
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
  surface(skin, 184, 180, (u, v) => {
    const y = -1.28 + v * 2.82,
      [w, f, b] = section(y),
      a = (u - 0.5) * 2 * P,
      x = w * sin(a)
    return [x, y, cos(a) >= 0 ? depth(x, y) : (f + b) / 2 - ((f - b) / 2) * abs(cos(a)) ** 0.75]
  })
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
                  : 0.063 + 0.048 * u) +
          sin(P * u) ** 0.79 *
            ((hai ? -0.05 : -0.059) +
              (dong ? 0.135 : xin ? 0.104 : hai ? 0.116 : qian ? 0.119 : 0.165) * v)
      return [x, y, depth(x, y) + 0.006 + sin(P * u) * (0.031 + 0.012 * sin(P * v))]
    }
    surface(0xffead1, 36, 10, eye, s)
    for (const [col, r, z] of [
      [0x39231d, 0.087, 0.005],
      [0x160f12, 0.05, 0.011],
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
    trace(0x39201b, 0.012, (u) => eye(u, 1))
    trace(0xb87456, 0.005, (u) => eye(u, 0))
    trace(0xb37556, 0.006, (u) => {
      let [x, y] = eye(0.07 + 0.87 * u, 1)
      y += hai ? 0.041 : 0.029
      return [x, y, depth(x, y) + 0.004]
    })
    surface(
      0x2c1f20,
      34,
      6,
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
        const x = s * ((qian ? 0.225 : 0.149) + (qian ? 0.548 : 0.536) * u),
          y =
            (qian ? 0.362 + 0.069 * sin(u * P) + 0.044 * u : 0.348 + 0.03 * sin(u * P) - 0.036 * u) +
            (0.008 + (qian ? 0.117 : 0.094) * sin(P * u) ** 0.77) * (v - 0.5)
        return [x, y, depth(x, y) + 0.012]
      },
      s,
    )
  }
  function mouth(u) {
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
      side > 0 ? 0x9e5547 : 0xbf7466,
      56,
      12,
      (u, v) => {
        let [x, y] = mouth(u)
        y += (side * gap(u)) / 2
        y +=
          side *
          v *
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
  if (!dong && !xin) trace(0x6e392e, 0.008, mouth)

  if (hai) {
    for (const s of [-1, 1]) {
      const frame = (t) => [
        s * (0.448 + 0.343 * cos(t)),
        -0.013 + 0.278 * sin(t) - 0.014 * cos(t),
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
      [-0.109, 0.023, 1.29],
      [0, 0.069, 1.294],
      [0.109, 0.023, 1.29],
    ])
  }
  function lock(c, pts, w, d) {
    const cr = new T.CatmullRomCurve3(pts.map((a) => V(...a)))
    surface(c, 14, 32, (u, v) => {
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
  }
  function hairStyle() {
    if (ride) return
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
        -0.068 + 0.261 * f(sin(t)) + 0.006 * cos(t),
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
      [-0.111, 0.056, 1.286],
      [0, 0.081, 1.315],
      [0.111, 0.056, 1.286],
    ])
  }
  if (dong || xin) {
    const dark = dong ? 0x332a25 : 0x181822
    for (const s of [-1, 1]) {
      const edge = (t) => Math.sign(t) * abs(t) ** (dong ? 0.64 : 0.48)
      const rim = (t) => {
        const x = edge(cos(t)),
          y = edge(sin(t))
        return [
          s * (0.451 + 0.368 * x + 0.021 * y),
          0.02 + (dong ? 0.22 : 0.175) * y + 0.016 * x,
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
  const scale = 0.106
  const matrix = new T.Matrix4().compose(
    V(0, 0.124, 0.009),
    new T.Quaternion().setFromAxisAngle(
      V(0, 0, 1),
      ride ? 0 : dong ? 0.018 : xin ? -0.117 : hai ? -0.097 : qian ? 0.155 : -0.056,
    ),
    V(
      xin ? 0.94 : hai ? 0.965 : qian ? 1 : 0.971,
      dong ? 1.035 : hai ? 1.047 : qian ? 1 : 1.113,
      1,
    ).multiplyScalar(scale),
  )
  for (const child of parent.children.slice(first)) child.applyMatrix4(matrix)
}
