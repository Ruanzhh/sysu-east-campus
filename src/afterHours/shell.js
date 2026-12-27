import * as T from 'three'
import { inner, outer, start, end, count, span, stepAt } from '../libraryRotunda.js'
import { north, south, east, west, wells, lip, half, depth, run, last, atrium, polar } from './plan.js'
import { finish as m } from './light.js'

const pi = Math.PI,
  rail = 0x899795,
  jade = 0x274842,
  brass = 0xb79b68,
  tile = 0xc5bfb1
const sideList = [-1, 1]
function rectangle(path, left, right, front, back) {
  path.moveTo(left, -front)
  path.lineTo(right, -front)
  path.lineTo(right, -back)
  path.lineTo(left, -back)
  path.closePath()
  return path
}
function slab(f) {
  const shape = rectangle(new T.Shape(), west, east, north, south)
  if (f.i > 0) {
    const hole = new T.Path()
    if (f.i === 1) hole.absarc(0, 0, outer, 0, pi * 2, true)
    else rectangle(hole, -atrium.w, atrium.w, -atrium.d, atrium.d)
    shape.holes.push(hole)
    for (const cx of wells)
      shape.holes.push(rectangle(new T.Path(), cx - half, cx + half, lip, lip + depth))
  }
  const plate = new T.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false, curveSegments: 72 })
  f.piece(plate, 0xb9b9ac, 0, -0.22, 0, 1, 1, 1, 0, m.terrazzo, -pi / 2)
  if (f.i === last) {
    const roof = rectangle(new T.Shape(), west, east, north, south)
    const hole = new T.Path()
    hole.absarc(0, 0, 7.2, 0, pi * 2, true)
    roof.holes.push(hole)
    const top = new T.ExtrudeGeometry(roof, { depth: 0.18, bevelEnabled: false, curveSegments: 64 })
    f.piece(top, tile, 0, f.h - 0.22, 0, 1, 1, 1, 0, m.ceiling, -pi / 2)
  }
}
function glazing(f) {
  const { h, box, panel } = f
  for (const s of sideList) {
    const x = 34 * s,
      a = (-s * pi) / 2
    box(0x939991, x, 0.46, -2, 0.29, 0.92, 50, 0, m.stone)
    box(jade, x - s * 0.1, 0.94, -2, 0.46, 0.075, 50)
    box(0x9da79e, x, h - 0.59, -2, 0.47, 0.73, 50, 0, m.plaster)
    panel(x, 0.5 * h, -2, 50, h, a, 'rain')
    for (let k = 0; k <= 32; k++) {
      const z = north + (k * 50) / 32
      box(jade, x - 0.08 * s, h / 2, z, 0.22, h, 0.073)
      if (k % 4 === 0) {
        box(0xc0bbac, x - s * 0.21, h / 2, z, 0.68, h, 0.54, 0, m.plaster)
        f.light(x - s * 1.3, z + 2, 5, 0x7bbedd, 0.22, 1.42)
        if (k % 8 === 0)
          for (let b = 0; b < 8; b++)
            box(
              0x8a9992,
              x - 0.28 * s,
              h - 1.05 - b * 0.085,
              z + 1.67,
              0.128,
              0.052,
              2.84,
              0,
              m.steel,
              0,
              -0.23 * s,
            )
      }
    }
    box(jade, x - 0.07 * s, h - 1.64, -2, 0.21, 0.09, 50)
    f.hit(x - 0.12 * s, -2, 0.88, 50)
    const z = s < 0 ? north : south,
      isGate = (s < 0 && f.i === 1) || (s > 0 && f.i === 0)
    const len = isGate ? 13 : 34
    for (const t of sideList) {
      box(0x9a9e97, t * (34 - len / 2), h / 2, z, len, h, 0.32, 0, m.plaster)
      box(0x46504a, t * (34 - len / 2), 0.112, z - s * 0.16, len, 0.224, 0.18)
    }
    if (isGate) {
      panel(0, h / 2, z, 42, h, s < 0 ? 0 : pi, 'rain')
      for (let j = -10; j <= 10; j++) {
        const X = j * 2
        box(0x1c302d, X, h / 2, z - s * 0.1, 0.1, h, 0.14, 0, m.steel)
        if (Math.abs(j) % 4 === 0) {
          box(0x8d9a94, X, h / 2, z - s * 0.14, 0.34, h, 0.48)
          f.hit(X, z, 0.46, 0.7)
        }
        if (Math.abs(j) < 3) {
          box(0xd1d3d1, X + 0.16, 1.17, z - s * 0.28, 0.055, 0.69, 0.09, 0, m.steel)
        }
      }
      for (const y of [1.14, 2.66, h - 0.9])
        box(y === 1.14 ? 0x708582 : 0x363e3e, 0, y, z - s * 0.21, 42, 0.12, 0.11)
      box(0x263935, 0, 2.995, z - s * 0.26, 10, 0.57, 0.32)
      panel(
        0,
        3,
        z - s * 0.43,
        5.35,
        0.456,
        s < 0 ? 0 : pi,
        s < 0 ? 'jade|北 门      中 央 草 坪    ↑' : 'jade|南 门      体 育 馆    ↑',
        0,
        true,
      )
      f.light(0, z - s * 1.55, 10, 0x7cbfe0, 0.24, 0.67)
      f.item(0, z - s * 0.55, '查看闭馆告示', 'exit', 3)
      box(0x2f3b38, 0, 0.015, z - s * 1.47, 11, 0.03, 2.42, 0, m.carpet)
    }
    f.hit(0, z, 68, 0.48)
  }
}
function wellsAndLifts(f) {
  const { i, h, box, panel, hit } = f
  for (const cx of wells) {
    const side = Math.sign(cx)
    const x = side * 16.2
    const centre = lip + depth / 2
    f.wall(cx, lip + depth, half * 2 + 0.26, 0.22, 0x818882)
    for (const s of sideList) {
      f.wall(cx + s * half, centre, 0.17, depth, 0xb1ada0)
      box(jade, cx + s * (half - 0.09), h * 0.3, centre, 0.036, 0.18, depth)
    }
    if (i < last) {
      const steps = i ? 14 : 18
      const t = run / steps
      for (const side of sideList) {
        const X = cx + side * half * 0.5
        for (let k = 0; k < steps; k++) {
          const top = (h * (side < 0 ? k + 1 : 2 * steps - k - 1)) / (steps * 2)
          const z = lip + (k + 0.5) * t
          box(0x999b93, X, top - 0.14, z, half, 0.28, t + 0.006, 0, m.stone)
          box(0xbeb49c, X, top + 0.006, z + side * (t / 2 - 0.025), half, 0.012, 0.044)
          if (k % 3 === 1 || k === steps - 1)
            box(rail, cx + side * 0.05, top + 0.45, z, 0.052, 0.9, 0.055, 0, m.steel)
          if (k % 5 === 2)
            box(0xffbe77, cx + side * (half - 0.126), top + 0.31, z, 0.042, 0.09, 0.27, 0, m.lit)
        }
        for (const dx of [0.052, half - 0.17])
          f.rod(
            rail,
            [cx + dx * side, (side < 0 ? 0 : h) + 0.965, lip],
            [cx + dx * side, h * 0.5 + 0.965, lip + run],
            0.044,
          )
      }
      box(tile, cx, h / 2 - 0.15, lip + run + (depth - run) / 2, half * 2, 0.3, depth - run, 0, m.stone)
      panel(
        cx,
        h * 0.5 + 1.5,
        lip + depth - 0.12,
        1.6,
        0.65,
        pi,
        'jade|' + (i + 2) + 'F   ↑    ↓   ' + (i + 1) + 'F',
        0,
        true,
      )
      box(0xffd5a5, cx, h * 0.5 + 2.13, lip + depth - 0.17, 1.63, 0.092, 0.12, 0, m.lit)
    }
    if (!i || i === last) {
      const s = i === last ? -1 : 1
      box(0x626e6d, cx + s * half * 0.5, 1.36, lip + 0.05, half, 2.72, 0.15)
      panel(cx + s * half * 0.5, 1.55, lip - 0.035, 1.41, 0.34, pi, 'rust|内部区域', 0, true)
    }
    box(jade, cx, h - 0.6, lip, 5.11, 0.75, 0.34)
    panel(
      cx,
      h - 0.6,
      lip - 0.181,
      4.6,
      0.62,
      pi,
      'jade|' +
        (side < 0 ? '西' : '东') +
        ' 楼 梯   ' +
        (i < last ? '↑  ' + (i + 2) + 'F   ' : '') +
        (i ? '↓  ' + i + 'F' : '') +
        '|STAIRS',
      0,
      true,
    )
    f.light(cx, lip + 3.9, 5, 0xb1cbc3, 0.48, 1.91)
    f.light(cx, lip - 1, 4.2, 0xf7cf99, 0.44)
    f.mark(cx, lip + 4.7, '楼梯')
    // Lift alcove. The car itself is outside the walkable shell.
    f.wall(x, 14.8, 4.38, 4.1, 0x858d86)
    for (const s of sideList) {
      box(0x939f9e, x + s * 0.588, 1.34, 12.707, 1.161, 2.68, 0.086, 0, m.steel)
      box(0x394647, x + s * 1.22, 1.4, 12.67, 0.1, 2.8, 0.17, 0, m.steel)
    }
    box(0x1e2929, x, 2.89, 12.68, 2.53, 0.29, 0.18)
    panel(x, 2.89, 12.581, 0.79, 0.23, pi, 'dial|0' + (i + 1), 0, true)
    box(0x394340, x + 1.56, 1.38, 12.65, 0.21, 0.54, 0.115)
    for (const y of [1.25, 1.47]) box(0xffbd66, x + 1.56, y, 12.584, 0.084, 0.068, 0.025, 0, m.lit)
    panel(x - 1.72, 1.59, 12.734, 0.66, 1.06, pi, 'floor|' + (i + 1) + '|客 梯')
    f.light(x, 11.7, 3.6, 0xb4ded3, 0.47)
    f.mark(x, 14.1, '电梯')
    f.item(x, 12.32, '乘电梯', side < 0 ? 'westLift' : 'eastLift', 3.4)
    hit(x, 12.62, 2.6, 0.18)
  }
}
function handrail(f, a, b, u, v) {
  const A = [a[0], u + 1.06, a[1]],
    B = [b[0], v + 1.06, b[1]]
  const dx = b[0] - a[0],
    dz = b[1] - a[1]
  f.rod(rail, A, B, 0.051)
  const mid = (u + v) / 2
  f.box(
    0x90b5ae,
    (a[0] + b[0]) / 2,
    mid + 0.57,
    (a[1] + b[1]) / 2,
    Math.hypot(dx, dz),
    0.88,
    0.026,
    Math.atan2(-dz, dx),
    m.glass,
    0,
    Math.atan2(v - u, Math.hypot(dx, dz)),
  )
}
function wedge(r, R, arc) {
  const path = new T.Shape()
  for (const [k, j] of [
    [r, -1],
    [R, -1],
    [R, 1],
    [r, 1],
  ]) {
    const x = k * j * Math.sin(arc / 2),
      y = -k * Math.cos(arc / 2)
    if (k === r && j === -1) path.moveTo(x, y)
    else path.lineTo(x, y)
  }
  path.closePath()
  return new T.ExtrudeGeometry(path, { depth: 1, bevelEnabled: false })
}
function rotunda(f) {
  const { h, box, cyl, piece } = f
  const tread = wedge(inner, outer, span + 0.00035),
    dp = (pi - end) / 32
  const point = (r, a, y) => [r * Math.sin(a), y, r * Math.cos(a)]
  function railSection(r, a, b, u, v, post) {
    handrail(f, polar(r, a), polar(r, b), u, v)
    if (post) f.rod(rail, point(r, a, u), point(r, a, u + 1.055), 0.038)
  }
  for (const side of sideList) {
    for (let k = 0; k < count; k++) {
      const a = side * (start + k * span),
        b = a + side * span,
        mid = (a + b) * 0.5
      const y = (h * stepAt(k + 1)) / stepAt(count)
      piece(tread, 0xc2bcad, 0, 0, 0, 1, 1, y, mid, m.stone, -pi / 2)
      f.rod(brass, point(inner, a, y + 0.01), point(outer, a, y + 0.01), 0.018)
      box(0xc9c2ad, ...point(outer, mid, h / 2 - 0.008), 0.475, h - 0.016, 0.18, mid, m.plaster)
      box(rail, ...point(outer, mid, h + 0.026), 0.462, 0.064, 0.195, mid, m.steel)
      railSection(outer, a, b, h, h, k % 4 === 0)
      railSection(inner, a, b, (h * stepAt(k)) / stepAt(count), y, k % 4 === 0)
      if (k % 6 === 3 && y < h - 0.47) {
        box(0x363a35, ...point(outer - 0.112, mid, y + 0.35), 0.33, 0.184, 0.07, mid)
        box(0xffcf85, ...point(outer - 0.153, mid, y + 0.33), 0.27, 0.085, 0.026, mid, m.lit)
        f.light(...polar(outer - 0.45, mid), 2.45, 0xffb96b, 0.23)
      }
    }
    for (let k = 0; k < 32; k++) {
      const a = side * (end + k * dp),
        b = a + side * dp
      railSection(inner, a, b, h, h, k % 4 === 0)
    }
    for (let k = 0; k < 26; k++)
      railSection(outer, (k * start * side) / 26, ((k + 1) * start * side) / 26, h, h, k % 4 === 0)
  }
  for (const r of [2.65, 3.12, 7.93, 8.08, 8.82]) {
    const band = new T.RingGeometry(r, r + (r === 7.93 ? 0.084 : 0.14), 128)
    piece(band, r === 7.93 ? brass : 0x36483f, 0, 0.012, 0, 1, 1, 1, 0, m.stone, -pi / 2)
  }
  for (let k = 0; k < 8; k++) {
    const a = (k * pi) / 4 + pi / 8
    const [x, z] = polar(15.28, a)
    if (z > 12) continue
    for (let y of [0, h]) {
      cyl(0xc4bca7, x, y + 0.2, z, 0.52, 0.4, m.stone)
      cyl(brass, x, y + 0.44, z, 0.5, 0.044, m.steel)
    }
    cyl(0xa4afa5, x, (h + 4.34) / 2, z, 0.455, h + 4.34, m.stone)
    f.hit(x, z, 0.97, 0.97)
  }
  f.light(0, 0, 15, 0x92cdf7, 0.47)
  f.mark(0, 0, '圆形大厅')
}
function gallery(f) {
  const { w, d } = atrium
  for (const s of sideList) {
    for (const x of [true, false]) {
      const a = x ? d : w,
        pt = (t) => (x ? [w * s, t] : [t, d * s])
      const n = x ? 8 : 10
      for (let k = 0; k < n; k++) {
        const p = pt(-a + (2 * k * a) / n),
          q = pt(-a + (2 * (k + 1) * a) / n)
        handrail(f, p, q, 0, 0)
        f.cyl(rail, p[0], 0.54, p[1], 0.042, 1.08, m.steel)
      }
      const [X, Z] = pt(0)
      f.box(jade, X, -0.29, Z, x ? 0.31 : w * 2, 0.47, x ? d * 2 : 0.31)
      f.box(brass, X, 0.05, Z, x ? 0.14 : w * 2, 0.1, x ? d * 2 : 0.14)
      if (x) f.box(0xabd2ca, X - s * 0.17, -0.34, Z, 0.04, 0.054, d * 1.96, 0, m.lit)
    }
    for (const j of sideList) {
      f.cyl(0xc5c1ae, s * w, f.h / 2, j * d, 0.305, f.h, m.stone)
      f.hit(s * w, j * d, 0.62, 0.62)
    }
  }
  f.light(0, 0, 16, 0x7ec2ee, 0.47)
}
function skylight(f) {
  const h = f.h - 0.16
  f.cyl(0x507b94, 0, h + 0.21, 0, 7.86, 0.13, m.lit)
  for (let i = 0; i < 32; i++) {
    for (let k = 0; k < 5; k++) {
      const r = k * 1.46
      const a = (pi / 16) * (i + (k % 2) * 0.5)
      const pt = (r, a) => [r * Math.sin(a), h - 0.08, r * Math.cos(a)]
      if (k) f.rod(0x213e45, pt(r, a), pt(r, a + pi / 16), 0.051)
      for (const s of sideList) f.rod(0x425354, pt(r, a), pt(r + 1.46, a + (s * pi) / 32), 0.05)
    }
  }
}
export function shell(f) {
  slab(f)
  glazing(f)
  wellsAndLifts(f)
  if (f.i === 0) rotunda(f)
  if (f.i === 1) {
    const dp = (pi - end) / 32,
      landing = wedge(inner, outer + 0.012, dp + 0.0004)
    for (const s of sideList)
      for (let j = 0; j < 32; j++)
        f.piece(
          landing,
          0xb9b9ac,
          0,
          -0.22,
          0,
          1,
          1,
          0.22,
          s * (end + (j + 0.5) * dp),
          m.terrazzo,
          -pi / 2,
        )
    for (let k = 0; k < 8; k++) {
      const [x, z] = polar(15.28, (k * pi) / 4 + pi / 8)
      if (z < 12) f.hit(x, z, 0.97, 0.97)
    }
    f.light(0, 0, 19, 0x83c3e4, 0.32)
  }
  if (f.i > 1) gallery(f)
  if (f.i === last) skylight(f)
}
