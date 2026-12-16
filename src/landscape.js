import {
  T,
  tau,
  sin,
  cos,
  abs,
  hypot,
  random,
  rnd,
  pick,
  cube,
  ball,
  orb,
  cone,
  grade,
  mesh,
  box,
  cyl,
  oval,
  rod,
  cream,
  steel,
  grass,
  green,
  U,
  W,
  trees,
  blocks,
} from './engine.js'
import { roads } from './roads.js'
import { terrain } from './terrain.js'

function tree(x, z, size = 1, bloom = false) {
  let h = rnd(3.7, 5.1) * size
  mesh(cone, 0x775640, x, h / 2, z, 0.28 * size, h, 0.28 * size)
  cyl(0xffedcc, x, 0.57, z, 0.294 * size, 1.12)
  const hue = bloom
    ? [0xea746f, 0xff967d, 0xf36e60, 0xffb488]
    : pick([
        [0x43854b, 0x589c49, 0x81b743, 0x9aca4f],
        [0x23785b, 0x358955, 0x509c56, 0x75b958],
        [0x38865c, 0x5ba353, 0x79b248, 0x8aca51],
      ])
  for (let j = 0; j < 6; j++) {
    const a = (tau * j) / 5,
      r = j === 5 ? 0 : rnd(1.2, 2) * size,
      X = x + sin(a) * r,
      Z = z + cos(a) * r,
      H = h + size * (j === 5 ? 2.3 : rnd(0, 1.4))
    if (j < 5) rod(0x74533c, [x, h * 0.57, z], [X, H, Z], 0.13 * size, null, cone)
    mesh(
      orb,
      hue[j === 5 ? 3 : j % 3],
      X,
      H,
      Z,
      rnd(1.6, 2.4) * size,
      rnd(1.25, 1.85) * size,
      2 * size,
      a,
    )
  }
  trees.push({ x, z })
}
function bush(x, z, len, flowers = false) {
  box(0x41864e, x, 0.42, z, 0.96, 0.78, len)
  for (let k = 0; k < len; k += 0.62) {
    const Z = z - len / 2 + k
    mesh(ball, pick([0x7ab840, 0x6dad40, 0x9aca46]), x, 0.77, Z, 0.67, 0.33, 0.55, k)
    if (flowers)
      for (let i = 0; i < 3; i++)
        mesh(
          ball,
          pick([0xff7263, 0xffb834, 0xfff0bd]),
          x + rnd(-0.53, 0.53),
          1,
          Z + rnd(-0.3, 0.3),
          0.15,
          0.12,
          0.15,
        )
  }
}
function lamp(x, z, j) {
  cyl(steel, x, 2.5, z, 0.072, 5)
  cyl(steel, x, 0.5, z, 0.15, 1)
  box(steel, x, 5, z, 1.35, 0.12, 0.12)
  for (let s of [-1, 1]) {
    cyl(cream, x + 0.58 * s, 5.27, z, 0.18, 0.5)
    mesh(cone, green, x + 0.58 * s, 5.57, z, 0.28, 0.13, 0.28)
  }
  if (j) {
    box(steel, x + 0.55 * j, 4.4, z, 1.1, 0.05, 0.05)
    box(j === 1 ? 0x108476 : 0xe97638, x + 0.58 * j, 3.37, z, 0.89, 1.99, 0.045)
    for (let k = 0; k < 3; k++)
      box(cream, x + 0.58 * j, 2.62 + 0.13 * k, z, 0.68 - 0.14 * k, 0.044, 0.06)
    cyl(cream, x + 0.58 * j, 3.6, z, 0.26, 0.48)
  }
}
const busy = (u, w, r) =>
  blocks.some((o) => {
    let a = U(u) - o.x,
      b = W(w) - o.z
    return abs(a * o.c - b * o.s) < o.w + r && abs(a * o.s + b * o.c) < o.d + r
  })
function plant(u, w, size, bloom = false) {
  if ((abs(u - 730) < 60 && w > 532 && w < 661) || (abs(u - 730) < 13 && w > 660 && w < 690)) return
  if (terrain(u, w) !== 85 || busy(u, w, 2)) return
  tree(U(u), W(w), size, bloom)
}
export function plantCampus() {
  for (let u of [680, 698, 710, 749, 760, 786]) {
    for (let i = 0; i < 22; i++) {
      let v = 369 + i * 7.45
      plant(u, v, 1.12, i % 6 === 0)
      if (u === 698 && i % 4 === 0) {
        lamp(U(701.6), W(v), 1)
        lamp(U(708.45), W(v), -1)
      }
      if ([698, 710].includes(u) && i % 4 === 1 && abs(v - 422) > 7)
        bush(U(u === 698 ? 700 : 710), W(v), 9, true)
    }
  }
  for (let { p, width, name } of roads) {
    if (['中央草坪', '中环路隧道', '跨路天桥', '谷河桥'].includes(name)) continue
    for (let i = 2; i < p.length; i += 2) {
      const u = p[i - 2],
        w = p[i - 1],
        l = hypot(p[i] - u, p[i + 1] - w),
        a = (p[i] - u) / l,
        b = (p[i + 1] - w) / l
      for (let k = 5; k < l - 2; k += width > 6 ? 11 : 16) {
        const side = width / 2 + 3
        for (let j of [-1, 1]) {
          let X = u + k * a + side * j * b,
            Z = w + k * b - side * j * a
          if (X > 676 && X < 787 && Z > 356 && Z < 553) continue
          plant(X, Z, rnd(0.83, 1.32), rnd() < 0.105)
          if (j > 0 && k % 3 === 2 && terrain(X, Z) === 85) lamp(U(X - b * 1.6), W(Z + a * 1.6), 0)
        }
      }
    }
  }
  for (let [u, w, r] of [
    [267, 955, 76],
    [515, 1120, 42],
    [366, 564, 48],
    [519, 360, 29],
    [690, 1374, 14],
    [234, 850, 7],
  ]) {
    for (let i = 0; i < r * 1.8; i++) {
      let a = rnd(0, tau),
        d = rnd(0, r)
      plant(u + cos(a) * d, w + sin(a) * d, rnd(1, 2.1))
    }
  }
  for (let j of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const X = j * 61.6,
        Z = -17 + i * 20.2
      cyl(steel, X, 3.04, Z, 0.087, 6.1)
      cyl(steel, X, 0.31, Z, 0.24, 0.62)
      rod(steel, [X, 5.95, Z], [X + j * 1.46, 6.49, Z], 0.065)
      oval(cream, X + j * 1.57, 6.44, Z, 0.51, 0.11, 0.26)
      for (let n of [3, 10]) {
        const a = j * 56.4,
          b = Z + n
        if (b > 89) continue
        tree(a, b, 1.02, i === 2 && n === 3)
      }
    }
    for (let k = 0; k < 20; k++) {
      let z = 1 + k * 4.5
      for (let x of [63.1, 72.65]) {
        const y = (grade(z - 2.25) + grade(z + 2.25)) / 2 - grade(z)
        mesh(
          cube,
          0xb7ad98,
          j * x,
          0.079 + y,
          z,
          0.26,
          0.165,
          4.52,
          0,
          Math.atan((grade(z - 2.25) - grade(z + 2.25)) / 4.5),
        )
      }
      for (let i of [-1, 1])
        mesh(orb, k % 3 ? 0x43824a : 0x58924e, j * (54 + i), 0.58, z, 1.41, 0.85, 2.61, 0.18)
      if (k % 4 === 0) {
        const X = j * 70.26
        cyl(0x444d51, X, 0.012, z, 0.42, 0.045)
        cyl(0x858889, X, 0.027, z, 0.34, 0.037)
      }
    }
    for (let i = 0; i < 5; i++) {
      const X = j * (19.3 + i * 8.48)
      cyl(steel, X, 2.22, -45, 0.063, 4.52)
      cyl(steel, X, 0.29, -45, 0.19, 0.58)
      for (let k of [-1, 1]) {
        rod(steel, [X, 3.68, -45], [X + k * 0.4, 4.28, -45], 0.034)
        oval(cream, X + k * 0.4, 4.41, -45, 0.19, 0.19, 0.19)
      }
    }
    for (let i = 0; i < 6; i++) {
      const X = j * (19 + i * 6)
      box(0xb67861, X, 0.37, -8, 4.7, 0.78, 1.41)
      box(0xd8b28d, X, 0.8, -8, 4.9, 0.11, 1.6)
      for (let k = 0; k < 7; k++)
        mesh(orb, k % 3 === 0 ? 0x639845 : 0x478240, X - 1.9 + k * 0.63, 1.04, -8, 0.67, 0.44, 0.59)
    }
    for (let i = 0; i < 3; i++) {
      let X = j * (18.1 + 10.3 * i)
      tree(X, 96, 1.09)
    }
    for (let i = 0; i < 4; i++) {
      let X = j * (14.7 + 10.1 * i)
      for (let k of [-1, 1]) cyl(steel, X + 1.29 * k, 0.88, -17.9, 0.047, 1.77)
      box(steel, X, 1.29, -17.9, 2.76, 1.36, 0.16)
      box(cream, X, 1.28, -18.01, 2.63, 1.19, 0.077)
      for (let k = -1; k <= 1; k++) {
        box(k === 0 ? 0xebdbbf : 0xf4edd7, X + k * 0.8, 1.26, -18.062, 0.67, 0.91, 0.05)
        box(i % 2 ? 0x955437 : 0x376960, X + k * 0.8, 1.55, -18.1, 0.56, 0.11, 0.024)
        for (let r = 0; r < 5; r++)
          box(0x9e9584, X + k * 0.8, 1.38 - r * 0.094, -18.102, 0.47, 0.019, 0.012)
      }
    }
  }
  for (let i = 0; i < 130; i++) {
    const a = rnd(0, tau),
      h = rnd(28, 89)
    box(
      pick([0x8db3bb, 0xbdbfb3, 0x9baeb9]),
      U(612 + cos(a) * 620),
      h / 2,
      W(790 + sin(a) * 785),
      36,
      h,
      27,
    )
  }
  for (let i = 0; i < 1300; i++) {
    const u = rnd(102, 1010),
      w = rnd(100, 1490)
    if (terrain(u, w) === 85)
      for (let j = 0; j < 3; j++)
        mesh(
          cone,
          pick([0xffdd89, 0xfeefca, 0x7aa44d]),
          U(u) + rnd(-1, 1),
          0.16,
          W(w) + rnd(-1, 1),
          0.15,
          0.32,
          0.15,
        )
  }

  // Shallow grass clumps on the approach. Keep the two paved lanes clear.
  const gs = random.seed,
    blades = [],
    bladeColors = []
  for (let i = 0; i < 18500; i++) {
    let u = rnd(-25, 24),
      w = rnd(-161, -45),
      a = rnd(-0.06, 0.06),
      h = rnd(0.035, 0.125)
    const color = new T.Color(pick([0xb7d762, 0x5f9534, 0x7da443, 0xe7e999, 0x83b948]))
    for (let j = 0; j < 2; j++) {
      blades.push(u - 0.028, 0, w, u + 0.029, 0, w, u + a, h, w - 0.05)
      bladeColors.push(...color.toArray(), ...color.toArray(), ...color.toArray())
      w += 0.055
      a = -a
    }
  }
  random.seed = gs
  const gg = new T.BufferGeometry()
  gg.setAttribute('position', new T.Float32BufferAttribute(blades, 3))
  gg.setAttribute('color', new T.Float32BufferAttribute(bladeColors, 3))
  const turf = mesh(
    gg,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    0,
    0,
    0,
    1,
    1,
    1,
  )
  for (let j of [-1, 1]) {
    for (let k = 0; k < 12; k++) {
      const X = j * (47.9 + k * 1.03)
      box(0xeac092, X, 0.28, -25, 0.33, 0.54, 0.34)
      box(steel, X, 0.59, -25, 0.18, 0.1, 0.18)
    }
    for (let i = 0; i < 2; i++) {
      let X = j * (12 + i * 5)
      cyl(steel, X, 2.7, 98, 0.085, 5.4)
      box(steel, X, 5.39, 98, 1.45, 0.15, 0.17)
      for (let k of [-1, 1]) oval(cream, X + k * 0.58, 5.7, 98, 0.19, 0.32, 0.19)
    }
  }
}
