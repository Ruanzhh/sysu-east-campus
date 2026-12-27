import { BoxGeometry } from 'three'
import { finish as m } from './light.js'
export const pi = Math.PI
export const sides = [-1, 1]
export const oak = 0xaa8053,
  metal = 0x556362,
  rail = 0xadb7b6,
  porcelain = 0xc6c9c1,
  ink = 0x222d30,
  felt = 0x476965
export const amber = 0xffc479,
  blue = 0xb8e1ef

// Positive local Z is the front of a desk, shelf, sign or machine.
export function local(f, x, z, a = 0) {
  const s = Math.sin(a),
    c = Math.cos(a)
  const X = (u, v) => x + u * c + v * s,
    Z = (u, v) => z + v * c - u * s
  return {
    pos: (u, v) => [X(u, v), Z(u, v)],
    at: (u, v, b = 0) => local(f, X(u, v), Z(u, v), a + b),
    light: (u, v, ...rest) => f.light(X(u, v), Z(u, v), ...rest),
    box: (col, u, y, v, w, h, d, b = 0, ...rest) =>
      f.box(col, X(u, v), y, Z(u, v), w, h, d, a + b, ...rest),
    piece: (geo, col, u, y, v, w, h, d, b = 0, ...rest) =>
      f.piece(geo, col, X(u, v), y, Z(u, v), w, h, d, a + b, ...rest),
    rod: (col, [u, y, v], [r, h, t], radius) =>
      f.rod(col, [X(u, v), y, Z(u, v)], [X(r, t), h, Z(r, t)], radius),
    contact: (u, y, v, w, d, b = 0) =>
      f.panel(X(u, v), y + 0.0016, Z(u, v), w * 1.58, d * 1.58, a + b, 'contact', -pi / 2),
    cyl: (col, u, y, v, ...rest) => f.cyl(col, X(u, v), y, Z(u, v), ...rest),
    panel: (u, y, v, w, h, b, ...rest) => f.panel(X(u, v), y, Z(u, v), w, h, a + b, ...rest),
    hit: (u, v, w, d, b = 0, ...rest) => f.hit(X(u, v), Z(u, v), w, d, b + a, ...rest),
  }
}
export function strip(f, x, z, w = 2.6, tint = blue, strength = 0.38, a = 0, y = f.h - 0.34) {
  const s = local(f, x, z, a)
  s.box(0x374845, 0, y, 0, w + 0.09, 0.128, 0.383)
  for (const j of sides) {
    const on = strength > 0 && (j < 0 || strength >= 0.26)
    s.box(on ? tint : 0x9ba19b, 0, y - 0.073, j * 0.083, w, 0.041, 0.086, 0, on ? m.lit : 0)
  }
  for (const j of sides)
    s.box(metal, j * w * 0.37, (f.h - 0.22 + y) / 2, 0, 0.027, Math.max(0.09, f.h - 0.22 - y), 0.029)
  if (strength) {
    // The tall racks and the narrow ceiling baffles confine most of
    // the light to the lit aisle instead of washing the rows beside it.
    if (f.i === 3 && Math.abs(a) === pi / 2) f.light(x, z, 2.052, tint, strength, 2.29)
    else if (f.i === 2 && !a) f.light(x, z, w + 1.32, tint, strength, 0.81)
    else f.light(x, z, w + 2.7, tint, strength)
    if (strength > 0.49) f.halo(x, y - 0.1, z, 2.65, tint, 0.174)
  }
}
export function blade(f, x, z, y, w, title, sub = '', a = 0, lit = false) {
  const s = local(f, x, z, a)
  const h = sub ? 0.68 : 0.42
  s.box(0x233634, 0, y, 0, w + 0.045, h + 0.04, 0.122)
  for (const dir of sides) {
    const line = 'jade|' + title + '|' + sub
    s.panel(0, y, dir * 0.068, w, h, dir > 0 ? 0 : pi, line, 0, lit)
    if (f.h - y > h + 0.22)
      s.cyl(ink, w * 0.4 * dir, (y + h * 0.5 + f.h - 0.2) / 2, 0, 0.014, f.h - y - h * 0.5 - 0.2)
  }
}
// A bent plywood back, rolled towards the sitter at either end.
function bentBack() {
  const part = new BoxGeometry(0.473, 0.323, 0.031, 10, 1, 1)
  const p = part.attributes.position
  for (let i = 0; i < p.count; i++) {
    const k = p.getX(i) / 0.2365
    p.setZ(i, p.getZ(i) + 0.067 * k * k)
    p.setY(i, p.getY(i) - 0.028 * k ** 6)
  }
  part.computeVertexNormals()
  return part
}
const curved = bentBack()
export function chair(f, x, z, a = 0, colour = felt, padded = false) {
  const b = local(f, x, z, a)
  if (padded) {
    b.box(0x654b37, 0, 0.446, 0, 0.46, 0.027, 0.443, 0, m.oak)
    b.box(colour, 0, 0.481, 0.004, 0.45, 0.049, 0.434, 0, m.carpet)
    b.piece(curved, 0x8c6546, 0, 0.789, -0.242, 1, 1, 1, 0, m.oak, -0.106)
    b.piece(curved, colour, 0, 0.792, -0.217, 0.944, 0.836, 1, 0, m.carpet, -0.106)
    for (const s of sides) {
      b.box(rail, s * 0.185, 0.776, -0.219, 0.022, 0.017, 0.03, 0, m.steel)
      for (const v of sides) b.box(0x212221, s * 0.187, 0.064, v * 0.177, 0.036, 0.054, 0.039)
    }
  } else {
    b.box(colour, 0, 0.462, 0, 0.465, 0.066, 0.448)
    b.box(colour, 0, 0.786, -0.196, 0.464, 0.334, 0.047, 0, m.oak, -0.103)
  }
  for (const j of sides) {
    b.box(metal, 0.187 * j, 0.413, -0.178, 0.027, 0.821, 0.027)
    b.box(metal, 0.187 * j, 0.217, 0.176, 0.027, 0.432, 0.027)
    b.box(metal, 0.187 * j, 0.39, 0, 0.03, 0.04, 0.39)
  }
  f.shade(x, z, 0.431, 0.427, a, 0.48)
}
export function terminal(f, x, y, z, a = 0, title = '') {
  const b = local(f, x, z, a)
  b.box(ink, 0, y + 0.02, -0.087, 0.27, 0.031, 0.28)
  b.box(metal, 0, y + 0.176, -0.142, 0.058, 0.337, 0.081)
  b.box(ink, 0, y + 0.355, -0.071, 0.62, 0.402, 0.072, 0, m.steel, -0.054)
  b.box(0x0d171b, 0, y + 0.367, -0.027, 0.562, 0.327, 0.016, 0, 0, -0.054)
  if (title) {
    b.panel(0, y + 0.37, -0.014, 0.549, 0.31, 0, 'monitor|' + title + '|自助服务已暂停', -0.054, true)
    f.light(x, z, 1.9, 0x80ebd4, 0.23)
  }
  b.box(0x6ccfa4, 0.21, y + 0.19, -0.027, 0.018, 0.008, 0.01, 0, m.lit)
  b.box(0x323d3b, 0, y + 0.019, 0.234, 0.45, 0.03, 0.156)
  for (let k = 0; k < 4; k++) b.box(0x525958, 0, y + 0.04, 0.182 + k * 0.035, 0.435, 0.011, 0.023)
  b.box(ink, 0.325, y + 0.027, 0.229, 0.066, 0.05, 0.106)
}
export function book(f, x, y, z, a, title, open = false) {
  const b = local(f, x, z, a),
    w = open ? 0.426 : 0.208
  b.box(0x6b3d31, 0, y + 0.019, 0, w + 0.01, 0.038, 0.287)
  b.box(0xd9cfac, 0, y + 0.029, 0, w, 0.034, 0.28)
  b.panel(0, y + 0.05, 0, w, 0.28, 0, open ? 'leaf' : 'cover|' + title, -pi / 2)
}
export function drink(f, x, y, z, colour = 0x959c8b) {
  f.cyl(colour, x, y + 0.123, z, 0.044, 0.246, m.steel)
  f.cyl(ink, x, y + 0.252, z, 0.045, 0.044)
  f.cyl(rail, x, y + 0.099, z, 0.045, 0.016)
}
export function table(f, x, z, w = 3.68, a = 0, style = 'study', fabric = felt) {
  const b = local(f, x, z, a)
  const count = Math.max(1, Math.round(w / 1.26))
  const one = style === 'pc'
  const workshop = style === 'workshop'
  const d = one ? 0.97 : 1.33
  b.box(oak, 0, 0.752, 0, w, 0.072, d, 0, m.oak)
  b.box(0x473932, 0, 0.674, 0, w - 0.09, 0.101, d - 0.138)
  for (const j of sides)
    for (const k of sides)
      b.box(metal, j * (w * 0.5 - 0.117), 0.34, k * (d / 2 - 0.091), 0.064, 0.683, 0.071, 0, m.steel)
  const seated = style !== 'bare'
  if (seated) {
    for (let i = 0; i < count; i++) {
      const u = ((i + 0.5) * w) / count - w * 0.5
      for (const j of one ? [1] : sides) {
        const pulled = workshop && j === 1 && i === count - 1
        const dz = pulled ? 1.407 : d / 2 + 0.218 + f.dice() * 0.148
        const turn = pulled ? 0.29 : (f.dice() - 0.5) * 0.36
        chair(
          f,
          ...b.pos(u, j * dz),
          a + (j === 1 ? pi : 0) + turn,
          fabric,
          workshop || (one && f.i === 2),
        )
        if (pulled) b.hit(u, dz, 0.529, 0.537, turn, false, 0.35)
      }
      if (one) terminal(f, b.pos(u, 0)[0], 0.789, b.pos(u, 0)[1], a, f.dice() > 0.8 ? '已锁定' : '')
      else if (!workshop) {
        if (f.dice() < 0.48) {
          const [X, Z] = b.pos(u, 0.286)
          book(f, X, 0.79, Z, a + 0.23, '建筑构造', f.dice() > 0.37)
        }
        if (f.dice() < 0.38) {
          const [X, Z] = b.pos(u + 0.378, 0.11)
          drink(f, X, 0.79, Z)
        }
        if (f.dice() < 0.33 && (style !== 'seminar' || Math.abs(u) > 0.42)) {
          b.box(0xefe3bf, u, 0.797, -0.368, 0.23, 0.008, 0.31, 0.16)
          b.box(0x24405b, u - 0.035, 0.809, -0.356, 0.013, 0.012, 0.175, -0.24)
        }
      }
    }
    if (style === 'study' && w > 3) {
      for (const j of sides) b.box(metal, j * w * 0.38, 1.056, 0, 0.027, 0.541, 0.038)
      b.box(0x486257, 0, 1.321, 0, w * 0.84, 0.105, 0.173)
      const lit = f.dice() < 0.48
      b.box(lit ? 0xffd598 : porcelain, 0, 1.264, 0, w * 0.79, 0.021, 0.117, 0, lit ? m.lit : 0)
      if (lit) f.light(x, z, w * 0.84, amber, 0.38)
    }
  }
  b.hit(0, one ? 0.257 : 0, w, seated ? (one ? 1.56 : 2.43) : d, 0, false, 0.53)
}
export function shelf(f, x, z, a = 0, code = '', row = '', w = 2.66, low = false) {
  const b = local(f, x, z, a)
  const h = low ? 1.46 : 2.45
  const sidesColour = low ? oak : 0xaeb5ab
  b.hit(0, 0, w, 0.69, 0, !low)
  b.box(ink, 0, h * 0.5, 0, w - 0.1, h, 0.496)
  for (const s of sides) {
    b.box(sidesColour, s * (w * 0.5 - 0.04), h * 0.5, 0, 0.08, h, 0.68, 0, low ? m.oak : m.steel)
    b.panel(
      0,
      h * 0.5 + 0.042,
      0.255 * s,
      w - 0.109,
      h - 0.177,
      s === 1 ? 0 : pi,
      'shelves|' + Math.floor(f.dice() * 5),
    )
    if (code) {
      b.box(0x253c36, s * (w * 0.5 + 0.015), h - 0.436, 0, 0.03, 0.528, 0.52)
      b.panel(s * (w * 0.5 + 0.033), h - 0.434, 0, 0.46, 0.404, (s * pi) / 2, 'call|' + code + '|' + row)
    }
    for (let j = 1; j <= 3; j++) {
      const u = (f.dice() - 0.5) * (w - 0.47)
      const t = (h - 0.177) / 5,
        k = Math.floor(f.dice() * 5)
      b.box(
        [0xa49477, 0x456358, 0x874b34][j - 1],
        u,
        0.14 + t * (k + 0.407),
        s * 0.284,
        0.088,
        t * 0.79,
        0.078,
        0,
        0,
        0,
        0.062,
      )
      b.box(0xe0dabf, u, 0.14 + t * (k + 0.195), s * 0.326, 0.079, 0.05, 0.012)
    }
  }
  for (let k = 0; k <= 5; k++)
    b.box(sidesColour, 0, 0.125 + (k * (h - 0.177)) / 5, 0, w, 0.04, 0.67, 0, low ? m.oak : m.steel)
  b.box(0x424f47, 0, 0.059, 0, w - 0.026, 0.118, 0.65)
}
export function plant(f, x, z) {
  f.hit(x, z, 0.58, 0.58)
  f.cyl(0x604335, x, 0.298, z, 0.285, 0.594, m.stone)
  f.cyl(0xb08661, x, 0.561, z, 0.306, 0.102)
  f.cyl(0x332821, x, 0.618, z, 0.267, 0.028)
  for (let j = 0; j < 14; j++) {
    const t = (pi * 2 * j) / 14,
      u = 0.22 + f.dice() * 0.27,
      h = 0.31 + f.dice() * 0.61
    f.rod(0x435930, [x, 0.61, z], [x + Math.sin(t) * u, 0.61 + h, z + Math.cos(t) * u], 0.018)
    f.box(
      j % 3 === 1 ? 0x466030 : 0x314b32,
      x + Math.sin(t) * u,
      0.659 + h,
      z + Math.cos(t) * u,
      0.176,
      0.035,
      0.487,
      t,
      0,
      f.dice() - 0.63,
    )
  }
}
export function trolley(f, x, z, a = 0) {
  const b = local(f, x, z, a)
  b.hit(0, 0, 1.21, 0.588, 0, false, 0.51)
  for (const s of sides) {
    for (const j of sides) b.box(ink, 0.478 * j, 0.093, s * 0.17, 0.09, 0.181, 0.108)
    b.box(metal, 0.548 * s, 0.601, 0, 0.039, 1.03, 0.489)
    b.box(rail, 0.552 * s, 1.093, 0, 0.05, 0.068, 0.57, 0, m.steel)
  }
  for (const k of [0, 1]) {
    const y = 0.234 + k * 0.437
    b.box(0xa4a99d, 0, y, 0, 1.13, 0.045, 0.52)
    for (let j = 0; j < 10; j++) {
      const h = 0.21 + f.dice() * 0.1
      b.box(
        [oak, 0x913929, 0x354550, 0xc2ac82][j % 4],
        -0.464 + j * 0.082,
        y + h * 0.5 + 0.03,
        0.03,
        0.078,
        h,
        0.326,
        0,
        0,
        0,
        j > 7 ? -0.12 : 0,
      )
      b.box(0xece1c4, -0.464 + j * 0.082, y + 0.098, 0.198, 0.067, 0.045, 0.017)
    }
  }
}
export function extinguisher(f, x, z, a = 0) {
  const b = local(f, x, z, a)
  b.hit(0, 0, 0.884, 0.29)
  b.box(0x8a3c31, 0, 0.646, 0, 0.858, 1.292, 0.265)
  b.box(0x2e3734, 0, 0.663, 0.14, 0.778, 1.19, 0.022)
  for (const j of sides) {
    b.cyl(0xb63522, 0.18 * j, 0.421, 0.119, 0.137, 0.684)
    b.cyl(metal, 0.18 * j, 0.801, 0.11, 0.057, 0.108)
    b.box(0x343433, 0.18 * j, 0.906, 0.146, 0.2, 0.07, 0.098)
  }
  b.panel(0, 1.111, 0.151, 0.659, 0.208, 0, 'rust|灭 火 器')
  b.box(0x85a1a3, 0, 0.693, 0.265, 0.766, 1.08, 0.019, 0, m.glass)
}
