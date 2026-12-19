import {
  S,
  U,
  W,
  pi,
  placement,
  tau,
  mesh,
  box,
  block,
  cyl,
  sign,
  oval,
  ball,
  rod,
  cube,
  cream,
  steel,
  sin,
  cos,
} from './engine.js'

// Six stone columns and five openings. The two inscriptions were recut in
// 2016. The view from the library shows the eight-character reverse side.
function gateway() {
  const pale = 0xeee6d3,
    ash = 0xcac2ad,
    trim = 0xfff4da,
    darkStone = 0xaeaa9d
  const z = W(196)
  const posts = [
    [-16.8, 7.11],
    [-11.68, 9.03],
    [-5.52, 11.71],
    [5.52, 11.71],
    [11.68, 9.03],
    [16.8, 7.11],
  ]
  for (const [x, h] of posts) {
    const width = h > 10 ? 1.29 : 1.08
    block(x, z, width + 0.88, 3.44, h, '北门牌坊')
    box(pale, x, h / 2, z, width, h, width)
    for (const [y, w, d] of [
      [0.14, 1.21, 2.37],
      [0.4, 0.89, 1.96],
      [0.67, 0.61, 1.62],
      [1.02, 0.34, 0.61],
    ]) {
      box(y < 0.4 ? darkStone : ash, x, y, z, width + w, 0.29, width + d)
    }
    for (const j of [-1, 1]) {
      box(ash, x, 1.52, z + j * 0.97, width * 0.68, 1.31, 0.81)
      mesh(cube, pale, x, 1.89, z + j * 1.05, width * 0.77, 0.82, 1.34, 0, j * 0.65)
      box(ash, x, h / 2 + 0.46, z + j * width * 0.5, width * 0.63, h - 3.83, 0.06)
      box(pale, x, h / 2 + 0.46, z + j * (width * 0.5 + 0.038), width * 0.52, h - 3.96, 0.08)
    }
    for (const [dy, w] of [
      [-1.26, 0.3],
      [-1.04, 0.53],
      [-0.29, 0.68],
      [-0.1, 0.48],
    ])
      box(dy === -1.26 ? ash : trim, x, h + dy, z, width + w, 0.19, width + w)
    box(ash, x, h - 0.68, z, width + 0.13, 0.59, width + 0.13)
    cyl(pale, x, h + 0.16, z, width * 0.46, 0.34)
    for (let i = 0; i < 6; i++)
      mesh(
        ball,
        trim,
        x + 0.22 * sin((i * tau) / 6),
        h + 0.47,
        z + 0.22 * cos((i * tau) / 6),
        0.33,
        0.36,
        0.33,
      )
    oval(pale, x, h + 0.81, z, 0.32, 0.45, 0.32)
  }
  for (let i = 0; i < posts.length - 1; i++) {
    const [a, ha] = posts[i],
      [b, hb] = posts[i + 1]
    const x = (a + b) / 2,
      span = b - a,
      h = Math.min(ha, hb) - 1.67
    const depth = i === 2 ? 2.33 : 1.41
    box(pale, x, h - depth / 2, z, span, depth, 0.95)
    box(ash, x, h - depth + 0.1, z, span, 0.24, 1.14)
    for (const [dy, extra, d] of [
      [0, 2.82, 1.36],
      [0.22, 3.19, 1.78],
      [0.45, 3.57, 2.03],
    ])
      box(dy === 0.22 ? ash : trim, x, h + dy, z, span + extra, 0.22, d)
    for (const j of [-1, 1]) {
      const K = x + j * (span / 2 + 1.6)
      box(pale, K, h + 0.61, z, 0.64, 0.23, 2.02)
      for (let k = 0; k < 3; k++) {
        box(
          pale,
          x + j * (span / 2 - 0.64),
          h - depth - 0.057 - k * 0.24,
          z,
          2.05 - 0.48 * k,
          0.27,
          1.13,
        )
        box(ash, x + j * (span / 2 + 0.85), h - 0.2 - k * 0.22, z, 1.14 - 0.24 * k, 0.22, 1.15)
      }
      if (i === 2) {
        box(ash, x, h - 1.13, z + j * 0.5, 9.6, 1.86, 0.19)
        sign(
          j < 0 ? '學大山中立國' : '平治齊修正誠致格',
          x,
          h - 1.13,
          z + j * 0.61,
          9.36,
          1.69,
          j < 0 ? pi : 0,
          '#e8e0d0',
          '#823627',
          null,
          '"Kaiti SC",STKaiti,"Noto Serif CJK SC",serif',
        )
      } else {
        box(ash, x, h - 0.69, z + j * 0.48, span - 1.69, 0.86, 0.11)
        box(trim, x, h - 0.69, z + j * 0.55, span - 1.95, 0.65, 0.13)
        for (let k = -1; k <= 1; k++)
          mesh(cube, pale, x + k * 0.74, h - 0.69, z + j * 0.63, 0.37, 0.37, 0.17, 0, 0, pi / 4)
      }
    }
  }
}

function lakeBridges() {
  for (const u of [710, 750]) {
    const x = U(u),
      mid = W(263),
      len = 58 * S
    for (const j of [-1, 1]) {
      const X = x + j * 5.89
      // Keep the balustrade, its posts and its double lamps together.
      // The race leaves the stone parapets on the lake side in place.
      placement.prop = { x: X, z: mid, outerParapet: (u === 710) === j < 0 }
      box(0xc6bcaa, X, 0.19, mid, 0.47, 0.39, len)
      box(cream, X, 1.09, mid, 0.31, 0.17, len)
      box(0x968f7e, X, 0.51, mid, 0.25, 0.13, len)
      block(X, mid, 0.5, len, 1.24)
      for (let k = 0; k <= 20; k++) {
        const Z = mid + (k / 20 - 0.5) * len
        box(0xdbd2c1, X, 0.7, Z, 0.48, 1.4, 0.47)
        box(cream, X, 1.42, Z, 0.57, 0.17, 0.56)
        if (k < 20)
          for (let m = 1; m <= 3; m++) box(0xb7b2a9, X, 0.75, Z + (len * m) / 80, 0.13, 0.58, 0.19)
        if (k % 10 === 0) {
          cyl(steel, X, 3.57, Z, 0.12, 5.01)
          box(steel, X, 5.9, Z, 1.6, 0.12, 0.15)
          for (const d of [-1, 1]) oval(cream, X + d * 0.7, 6.22, Z, 0.21, 0.3, 0.21)
        }
      }
      placement.prop = null
    }
  }
}

function terrace() {
  const z = W(413)
  for (let i = 0; i < 3; i++)
    box(i % 2 ? 0xc5af97 : 0xe9d7bd, 0, 0.12 + 0.19 * i, z, 12.1 - i * 0.87, 0.23, 5.8 - i * 0.81)
  block(0, z, 12.1, 5.82, 0.62)
  for (let i = -1; i <= 1; i++) {
    const x = i * 3.93,
      h = i === 0 ? 17 : 14.83
    box(0x927965, x, 0.86, z, 0.91, 0.66, 0.89)
    cyl(0xb4b2a8, x, h / 2 + 1.04, z, 0.101, h)
    oval(0xf2c466, x, h + 1.08, z, 0.18, 0.18, 0.18)
  }
  // Simplified static bronze silhouette on a stepped stone pedestal.
  const Z = W(375),
    bronze = 0x4e5144
  for (let i = 0; i < 3; i++)
    cyl(i === 0 ? 0x9d8978 : 0xd2c4ac, 0, 0.14 + i * 0.24, Z, 3.54 - i * 0.56, 0.26)
  block(0, Z, 5.85, 5.85, 3.26)
  box(0x625349, 0, 1.98, Z, 2.49, 2.86, 2.22)
  box(0x9a7653, 0, 2.15, Z + 1.13, 0.56, 1.52, 0.05)
  box(0x776754, 0, 3.43, Z, 2.84, 0.27, 2.54)
  for (const j of [-1, 1]) {
    box(bronze, j * 0.27, 3.72, Z + 0.1, 0.35, 0.24, 0.7)
    rod(bronze, [j * 0.26, 3.69, Z], [j * 0.21, 4.94, Z], 0.21)
    rod(bronze, [j * 0.46, 5.79, Z], [j * 0.57, 5.05, Z + 0.03], 0.146)
    rod(bronze, [j * 0.57, 5.05, Z + 0.03], [j * 0.13, 4.88, Z + 0.39], 0.118)
  }
  oval(bronze, 0, 5.28, Z, 0.57, 0.94, 0.41)
  cyl(bronze, 0, 5.94, Z, 0.21, 0.43)
  oval(bronze, 0, 6.36, Z + 0.04, 0.29, 0.41, 0.32)
}
export function northAxis() {
  gateway()
  lakeBridges()
  terrace()
}
