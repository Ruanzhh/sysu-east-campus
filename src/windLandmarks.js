import { T } from './engine.js'
import { deck, offset } from './skyTrack.js'
import { windX as X, windZ as Z } from './windCircuit.js'
import { archway } from './windKit.js'

const { sin, cos, PI, atan2, hypot } = Math
const cream = 0xfff0d1,
  red = 0xcc4929,
  orange = 0xff762d,
  dark = 0x713126,
  brick = 0xcc5638,
  white = 0xfffcf4,
  glass = 0x276277

// Five curved sails. The leading edge, crown, trailing edge and painted tip
// share a rotating hub. There is no dependence on the lap clock.
function rotorGeometry() {
  const xyz = [],
    col = [],
    idx = []
  const paint = new T.Color()
  for (let blade = 0; blade < 5; blade++) {
    const a = blade * PI * 0.4
    for (let i = 0; i <= 16; i++) {
      const t = i / 16,
        w = 0.055 + 0.125 * sin(PI * t) ** 0.72 - 0.055 * t
      for (let j = 0; j < 3; j++) {
        const u = 0.087 + t * 0.913,
          v = w * (j - 1) + t * t * 0.091
        const z = (1 - Math.abs(j - 1)) * w * 0.32 + (j - 1) * w * 0.14
        xyz.push(u * cos(a) - v * sin(a), u * sin(a) + v * cos(a), z)
        paint.setHex(i > 12 || i < 2 ? orange : j === 0 ? 0xffda9e : cream)
        col.push(paint.r, paint.g, paint.b)
        if (i > 0 && j > 0) {
          const n = xyz.length / 3 - 1
          idx.push(n - 4, n - 1, n, n - 4, n, n - 3)
        }
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export function landmarks(kit, land, water, routes, plants) {
  const { root, part, box, beam, drum, place, random } = kit
  const { tree } = plants
  const [main, a, b, , d] = routes
  const rotors = [],
    blades = rotorGeometry()
  const paint = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x372417 })
  const tower = new T.CylinderGeometry(0.58, 1, 1, 32)
  const roof = new T.CylinderGeometry(0.29, 1, 1, 32)
  function mill(u, v, h, yaw, phase = random() * PI, speed = 0.19 + random() * 0.135) {
    const x = X(u),
      z = Z(v),
      y = land.at(x, z) - 0.48,
      r = h * 0.28
    place(x, y, z, yaw, () => {
      drum(0, -2.63, 0, r * 1.12, 6.26, cream)
      drum(0, 0.45, 0, r * 1.135, 0.26, dark)
      part(tower, 0, h * 0.49, 0, r, h, r, white, 0, 0, 0, kit.brick)
      drum(0, h * 0.42, 0, r * 1.14, 0.8, cream)
      drum(0, h * 0.411, 0, r * 1.15, 0.29, red)
      drum(0, h * 0.991, 0, r * 0.695, h * 0.085, red)
      part(roof, 0, h * 1.088, 0, r * 0.75, h * 0.114, r * 0.75, red)
      drum(0, h * 1.15, 0, r * 0.23, 0.37, dark)
      for (let i = 0; i < 24; i++) {
        const a = (i * PI) / 12,
          k = a + PI / 12
        const span = 1.08 * r
        drum(sin(a) * span, h * 0.42 + 0.96, cos(a) * span, 0.089, 1.54, i % 2 ? cream : red)
        for (const j of [0.77, 1.56])
          beam(
            [sin(a) * span, h * 0.42 + j, cos(a) * span],
            [sin(k) * span, h * 0.42 + j, cos(k) * span],
            0.126,
            red,
          )
        if (i % 3 === 0) {
          beam(
            [sin(a) * span, h * 0.42 - 0.41, cos(a) * span],
            [sin(a) * r * 0.77, h * 0.42 - 1.95, cos(a) * r * 0.77],
            0.24,
            dark,
          )
          box(sin(a) * r * 0.73, h * 0.691, cos(a) * r * 0.73, 1.23, 2.1, 0.31, dark, a)
          box(
            sin(a) * r * 0.75,
            h * 0.691,
            cos(a) * r * 0.75,
            0.86,
            1.74,
            0.35,
            glass,
            a,
            0,
            0,
            kit.glass,
          )
        }
      }
      box(0, 2.41, r * 0.94, 2.72, 4.43, 0.86, dark)
      box(0, 2.38, r * 0.94 + 0.46, 2.15, 3.98, 0.11, 0x9c5432)
      for (let i = 0; i < 3; i++) box(0, 0.65 - i * 0.22, r + 0.4 + i * 0.5, 3.82, 0.29, 1.38, cream)
      drum(0, h, r * 0.82, 0.67, r * 0.9, dark, 0, PI / 2)
      drum(0, h, r * 1.28, r * 0.31, 0.58, red, 0, PI / 2)
      drum(0, h, r * 1.37, r * 0.19, 0.68, orange, 0, PI / 2)
      drum(0, h, r * 1.44, r * 0.1, 0.69, dark, 0, PI / 2)
    })
    const pivot = new T.Group(),
      wheel = new T.Mesh(blades, paint)
    pivot.position.set(x + r * 1.25 * sin(yaw), y + h, z + r * 1.25 * cos(yaw))
    pivot.rotation.y = yaw
    wheel.scale.setScalar(h * 0.706)
    wheel.castShadow = wheel.receiveShadow = true
    pivot.add(wheel)
    root.add(pivot)
    rotors.push([wheel, phase, speed])
  }
  for (const spec of [
    [135, 114, 28, 1.8],
    [253, 114, 22, 2.09],
    [263, 212, 23, -1.48],
    [374, 211, 30, 1.25],
    [393, 107, 18, 0],
    [116, 309, 22, 1.5],
    [46, 442, 25, 1.88],
    [297, 397, 19, 2.9],
    [504, 680, 18, -0.44],
    [1090, 305, 19, -1.61],
  ]) {
    const [u, v] = spec
    if (land.at(X(u), Z(v)) > 0 && land.near(X(u), Z(v)) > 7) mill(...spec)
  }
  // Frame the western end of the bridge from both the quay and upper deck.
  mill(473, 146, 19, 2.41, 0.58, 0.24)
  mill(465, 235, 17, 1.97, 1.22, 0.29)
  // Twin steel ribs, spandrels and cross-ties over the open harbour.
  const L = 146
  const centre = deck(main, 149)
  place(centre.x, 0, centre.z, 0, () => {
    const height = (x) => deck(main, 149 - x).y
    for (const side of [-1, 1]) {
      const z = side * 8.42
      for (let i = 0; i < 48; i++) {
        const x = (i / 48 - 0.5) * L,
          b = x + L / 48
        const segment = (lo, hi, t, w, colour) =>
          box(
            (x + b) / 2,
            (lo + hi) / 2,
            z,
            t + hypot(b - x, hi - lo),
            w,
            1.15,
            colour,
            0,
            0,
            atan2(hi - lo, b - x),
          )
        const rib = (x) => 31.97 - 27.2 * ((x * 2) / L) ** 2
        segment(rib(x), rib(b), 0.27, 1.86, red)
        segment(rib(x) + 0.88, rib(b) + 0.88, 0.26, 0.26, 0xff7952)
        segment(height(x) - 1.42, height(b) - 1.42, 0.17, 1.59, red)
        if (i % 3 === 0) {
          beam([x, rib(x), z], [x, height(x) - 1.56, z], 0.62, 0xb8432b)
          if (side > 0) box(x, height(x) - 1.28, 0, 0.75, 1.03, 17.14, 0xa4422b)
        }
      }
      for (const k of [-1, 1]) {
        const base = (k * L) / 2
        box(base, 2.28, z, 5.6, 7.4, 4.1, 0x8c8379)
        beam([base, 5, z], [base + k * 1.6, 30, z], 1.8, red)
        beam([base, 5, z], [base - k * 15.8, 30.8, z], 1.95, red)
      }
    }
    for (let d = 77; d < 222; d += 3) {
      const p = deck(main, d)
      box(
        149 - d,
        p.y - 0.68,
        0,
        3.11,
        1.11,
        17.38,
        0xbd482d,
        0,
        0,
        Math.atan2(height(150 - d) - height(148 - d), 2),
      )
    }
  })
  // Place a brick aqueduct across the western pass, and tunnel portals on B and D.
  const portal = (r, s, w, base, rise, depth) => {
    const p = deck(r, s)
    place(p.x, p.y - 0.5, p.z, p.yaw, () => archway(kit, w, base, rise, depth, brick, cream))
    return p
  }
  const pass = portal(main, 1263, 24, 5.8, 7.28, 5.5)
  for (const k of [-1, 1]) {
    const [x, y, z] = offset(pass, k * 12, 12.96)
    const yaw = pass.yaw + PI
    const sx = x + sin(yaw) * 2.96,
      sz = z + cos(yaw) * 2.96
    water.fall(sx, sz, y, pass.y - 0.15, 1.36, 1.88, yaw)
    place(sx, y, sz, yaw, () => {
      box(0, 0, 0, 1.96, 1.56, 1.24, cream)
      box(0, -0.07, 0.66, 1.44, 0.91, 0.12, 0x534434)
    })
  }
  for (const s of [28, 43, 57]) portal(b, s, 10.62, 4.5, 2.99, 3.2)
  for (const s of [51, 67, 84, 101, 118, 135]) portal(d, s, 12.84, 4.17, 3.15, 2.48)
  for (const s of [18, 33, 49]) {
    const p = deck(a, s)
    for (const k of [-1, 1]) {
      const x = offset(p, k * 6.02)
      tree(...x, 10.8)
    }
  }
  campus(kit, land, water, plants)
  return (t) => {
    for (const [m, phase, speed] of rotors) m.rotation.z = phase + t * speed
  }
}

function campus(kit, land, water, plants) {
  const { box, part, drum, beam, place, root, label, bulb } = kit
  const { palm, bush } = plants
  function library(south) {
    const width = south ? 41 : 66,
      h = south ? 21.5 : 25.5,
      center = south ? 11 : 7
    const w = width * 0.5 - center - 1.7
    box(0, h * 0.5 - 1, -10, width, h + 2, 17, brick, 0, 0, 0, kit.brick)
    box(0, h - 1, -9, width, 2.1, 21, brick)
    for (const k of [-1, 1]) {
      // The return straight passes right along the end wall.
      for (let j = 0; j < 5; j++) {
        for (let i = 0; i < 4; i++) {
          const y = 4.9 + (j * (h - 8.5)) / 4,
            z = -5.1 - i * 3.2
          box(k * (width * 0.5 + 0.053), y, z, 0.16, 1.89, 1.58, 0x285977, 0, 0, 0, kit.glass)
          box(k * (width * 0.5 + 0.16), y - 1, z, 0.39, 0.14, 1.91, cream)
        }
      }
    }
    box(0, h * 0.49, -1.3, width - 3, h - 4.23, 1.5, glass, 0, 0, 0, kit.glass)
    for (const k of [-1, 1]) {
      box(k * (width / 2 - 0.97), h / 2 - 0.68, 0.48, 1.95, h + 1.35, 2.21, brick)
      const mx = k * (center + w * 0.5)
      const rows = south ? 5 : 4,
        cols = south ? 5 : 18
      box(mx, h * 0.5, 0.33, w, h - 8, 1.02, cream)
      for (let j = 0; j < rows; j++) {
        const y = 3.96 + ((j + 0.5) * (h - 8)) / rows
        for (let i = 0; i < cols; i++)
          box(
            mx + ((i + 0.5 - cols / 2) * w) / cols,
            y,
            0.925,
            (w / cols) * (south ? 0.78 : 0.55),
            south ? 2.05 : 1.3,
            0.24,
            0x123e5b,
            0,
            0,
            0,
            kit.glass,
          )
      }
      if (south) {
        box(k * 8.77, h * 0.5, 1.1, 4.4, h - 1.12, 2.63, brick, 0, 0, 0, kit.brick)
        for (let i = 0; i < 5; i++)
          for (const s of [-1, 1])
            box(k * 8.77 + s * 1.18, i * 3 + 4.4, 2.46, 0.68, 0.69, 0.098, 0x203847)
      }
      for (let i = 0; i < 8; i++) box(mx + ((i - 3.5) * w) / 8, 1.78, 0.44, 0.2, 4.44, 0.47, cream)
      drum(k * (south ? 5.2 : 6.41), h * 0.5, 1.57, 0.51, h - 1.23, white)
      for (const j of [0.56, h - 2.46]) drum(k * (south ? 5.2 : 6.41), j, 1.57, 0.72, 0.66, cream)
    }
    box(0, h * 0.46, -0.09, 12, h - 3.18, 0.71, 0x307c8e, 0, 0, 0, kit.glass)
    for (let i = -5; i <= 5; i++) box(i * 1.09, h * 0.45, 0.38, 0.061, h - 3, 0.13, 0x7597a3)
    for (let j = 1; j <= 6; j++) box(0, j * 3.12, 0.43, 12, south && j > 3 ? 0.84 : 0.129, 0.24, cream)
    box(0, 1.43, 0.62, 7.7, 3.1, 0.3, 0x173749)
    for (let i = -3; i <= 3; i++) box(i * 1.1, 1.42, 0.85, 0.089, 2.98, 0.16, 0xae9b7c)
    if (!south) {
      drum(0, h - 6, 1, 1.16, 0.41, cream, 0, PI / 2)
      box(0.22, h - 5.66, 1.24, 0.089, 0.97, 0.16, 0x173749, 0, 0, -0.66)
      box(-0.32, h - 5.92, 1.25, 0.69, 0.098, 0.14, 0x173749, 0, 0, -0.17)
      label('图 书 馆', 0, 4.81, 1.49, 6.73, 1.72, 0, '#16515e', '#ffefb4')
    }
  }
  const lx = X(796),
    lz = Z(211)
  place(lx, 33.4, lz, -PI / 2, () => {
    box(0, -5.02, -9, 68, 9.96, 27, 0xd8b894)
    library(false)
    for (let i = 0; i < 8; i++) box(0, -0.11 - 0.16 * i, 4.5 + i * 0.47, 20, 0.27, 0.57, cream)
    const len = 92
    box(0, -1.81, 8 + len / 2, 45, 0.66, len, 0x9aca4d)
    for (const k of [-1, 1]) box(k * 22, -1.54, 8 + len / 2, 4.55, 0.35, len, cream)
    box(0, -1.51, 8 + len, 48, 0.32, 3.9, cream)
  })
  for (let i = 0; i < 9; i++)
    for (const k of [-1, 1]) palm(lx - 12 - i * 10.2, 31.66, lz + 20.34 * k, 11.33)
  // South entrance. The stairs and three weirs feed separate pools at
  // successively lower elevations; the east side of the garden shelters D.
  const sx = X(874),
    sz = Z(483),
    base = 31.24
  place(sx, base, sz, 0, () => {
    box(0, -6.06, -6.23, 41.2, 12, 21.2, brick, 0, 0, 0, kit.brick)
    library(true)
    for (let i = 0; i < 42; i++) {
      const h = -i * 0.223
      box(4.31, h - 0.24, 4 + i * 0.65, 11, 0.39, 0.71, cream)
      for (const k of [-1, 1]) box(4.31 + k * 5.76, h + 0.12, 4 + i * 0.65, 0.65, 1.38, 0.72, white)
    }
    for (const k of [-1, 1])
      beam([4.31 + k * 5.76, 0.84, 3.73], [4.31 + k * 5.76, -8.44, 31.24], 0.71, cream)
    box(4.31, -9.91, 31, 13, 1.05, 5.7, cream)
  })
  for (let i = 0; i <= 3; i++) {
    const x = sx - 10.58,
      y = base - 0.21 - 3.14 * i,
      z = sz + 4.25 + i * 10.1
    const w = [13.8, 15.5, 17.5, 21.8][i]
    box(x, y - 5.18, z + 4.73, w + 1.14, 10, 10.21, 0xc9aa8d)
    box(x, y - 0.39, z + 4.7, w + 0.91, 0.53, 10.55, cream)
    const basin = new T.Mesh(new T.PlaneGeometry(w, 10.37), water.sea)
    basin.position.set(x, y, z + 4.78)
    basin.rotation.x = -PI / 2
    root.add(basin)
    for (const k of [-1, 1]) box(x + k * (w * 0.5 + 0.12), y + 0.04, z + 4.8, 0.51, 0.45, 10.56, cream)
    if (i < 3) {
      water.fall(x, z + 9.75, y + 0.02, y - 3.11, w - 0.27, 1.86)
      for (let j = 0; j < 22; j++)
        part(
          kit.rock,
          x + (j / 21 - 0.5) * w,
          y - 3.15,
          z + 11.53 + sin(3 * j) * 0.29,
          0.85,
          0.24,
          0.61,
          0xdafffb,
          j * 0.89,
        )
    } else {
      box(x, y + 0.03, z + 9.88, w + 1.23, 0.27, 0.58, cream)
      for (let j = 0; j < 24; j++) {
        const k = j % 2 ? 1 : -1,
          px = x + k * (6.43 + sin(j * 1.57) * 1.56),
          pz = z + 6.48 + cos(7 * j) * 1.62
        drum(px, y + 0.04, pz, 0.46, 0.042, 0x709836)
        if (j % 3 === 0) {
          drum(px, y + 0.16, pz, 0.04, 0.23, 0x3e8f37)
          for (let i = 0; i < 6; i++) {
            const a = (i * PI) / 3
            part(
              bulb,
              px + 0.23 * sin(a),
              y + 0.32,
              pz + 0.23 * cos(a),
              0.14,
              0.11,
              0.29,
              0xff99d0,
              a,
              -0.43,
            )
          }
          part(bulb, px, y + 0.37, pz, 0.13, 0.12, 0.13, 0xffd840)
        }
      }
    }
    for (const k of [-1, 1]) bush(x + k * (w * 0.5 + 1), y - 0.34, z + 6, 1.36, 0xff4596)
  }
  for (let i = 0; i < 6; i++) {
    const x = sx + 17.64,
      z = sz + 10 + i * 8.2
    palm(x, land.at(x, z), z, 11.4)
  }
  for (let i = 0; i <= 6; i++) {
    const x = sx + 12.64,
      z = sz + 4 + i * 4.4,
      h = base - 0.19 - i * 1.51
    drum(x, h + 1.43, z, 0.097, 3.77, 0x164b45)
    drum(x, h + 3.32, z, 0.31, 0.18, 0x144d49)
    drum(x, h + 3.71, z, 0.31, 0.65, 0xffdf87)
    drum(x, h + 4.08, z, 0.43, 0.14, 0x194e43)
    bush(x, h - 0.69, z + 1.13, 1.41, i % 2 ? 0xff396f : orange)
  }
  // The arcade faces the racing pier. Leave all bays open between the
  // balustrade and the back wall, including the lit reading niches.
  function arcade(u, v, yaw, count, level) {
    place(X(u), level, Z(v), yaw, () => {
      const w = count * 7.04
      box(0, -0.53, -3.3, w + 3.3, 1.11, 18, cream)
      box(0, 5.91, -8.65, w + 1, 12.23, 1.78, brick, 0, 0, 0, kit.brick)
      box(0, 6.83, -4, w + 1.7, 0.7, 10.91, cream)
      box(0, 7.91, -4, w + 1.4, 1.6, 10.4, brick, 0, 0, 0, kit.brick)
      box(0, 10.07, -4.51, w, 2.86, 9.56, glass, 0, 0, 0, kit.glass)
      box(0, 11.92, -4.54, w + 2.12, 0.73, 11.89, white)
      box(0, 12.49, -4.54, w + 1.32, 0.49, 11.1, 0xe0975d)
      for (let i = 0; i < count; i++) {
        const xp = (i + 0.5 - count * 0.5) * 7.04
        place(xp, 0, 0, 0, () => archway(kit, 5.83, 3.37, 2.51, 1.41, cream, white))
        box(xp, 3.1, -7.66, 6.61, 5.33, 0.36, 0x215060, 0, 0, 0, kit.glass)
        for (let j = -2; j <= 2; j++) box(xp + 1.38 * j, 9.97, 0.36, 0.132, 3.02, 0.21, white)
        box(xp, 5.69, -1.82, 0.062, 1.8, 0.062, dark)
        part(bulb, xp, 4.86, -1.82, 0.38, 0.46, 0.38, 0xffdf68)
        drum(xp, 0.78, -3.62, 0.88, 0.12, 0xcd763f)
        drum(xp, 0.38, -3.62, 0.13, 0.74, dark)
        for (const k of [-1, 1]) {
          drum(xp + k * 1.22, 0.24, -3.62, 0.29, 0.48, 0xb0613a)
          drum(xp + k * 2.56, -2.89, 4.81, 0.39, 5.36, 0x7d4a37)
        }
      }
      label('筱 园 水 廊', 0, 7.94, 1.28, 7.54, 1.49, 0, '#973e2b', '#fff1c5')
    })
  }
  arcade(590, 318, -PI / 2, 5, 1.04)
  arcade(685, 435, -1.78, 6, 1.49)
  // North quay seen in the approach to the bridge and after the low jump.
  arcade(624, 190, -PI / 2, 6, 1.23)
  place(X(624), 1.19, Z(190), -PI / 2, () => {
    box(6, -1.31, -14, 65, 2.55, 19.1, 0xb18c6c)
    box(6, -0.15, -14, 65.3, 0.28, 19.4, cream)
    box(5, -0.73, 7.6, 65, 1.31, 6.1, 0xb37e55)
    box(5, -0.12, 7.6, 65.5, 0.29, 6.4, cream)
    for (let i = 0; i < 22; i++) {
      const x = -26.5 + i * 3
      box(x, 0.47, 10.37, 0.23, 1.07, 0.23, red)
      box(x, 1.08, 10.37, 0.3, 0.2, 0.3, white)
      if (i < 21) for (const y of [0.41, 0.92]) box(x + 1.5, y, 10.37, 3, 0.11, 0.14, red)
    }
    // The corner reading room projects over the promenade on brick piers.
    for (const x of [24, 30.5, 37])
      for (const z of [-11, -5, 1]) box(x, 3.63, z, 1.27, 7.54, 1.13, brick, 0, 0, 0, kit.brick)
    box(30.5, 7.46, -5.3, 16, 1.26, 15.7, cream)
    box(30.5, 10.6, -5.3, 14.7, 5.33, 14.3, glass, 0, 0, 0, kit.glass)
    for (let j = -4; j <= 4; j++) {
      const post = j % 4 === 0
      const span = post ? 0.83 : 0.14,
        c = post ? brick : cream
      box(30.5 + j * 1.81, 10.6, -5.3, span, 5.33, 14.7, c)
      box(30.5, 10.6, -5.3 + j * 1.76, 15.1, 5.33, span, c)
    }
    box(30.5, 13.36, -5.3, 15.56, 1.18, 15.12, brick)
    box(30.5, 14.1, -5.3, 16.12, 0.73, 16.07, cream)
  })
  for (const v of [153, 162, 173, 187, 203, 224, 235]) {
    const x = X(621),
      z = Z(v)
    drum(x, 1.19, z, 2.46, 0.53, cream)
    drum(x, 1.46, z, 2.16, 0.14, 0x96b735)
    palm(x, 1.15, z, 10.5 + sin(v) * 1.54)
  }
  // Campus wings beyond the library and the east ridge.
  for (const [u, v, len, n, yaw] of [
    [738, 309, 44, 4, 0],
    [884, 204, 42, 5, 0],
    [945, 278, 38, 3, 1.57],
    [845, 400, 47, 4, 0],
    [837, 61, 42, 3, -0.2],
    [703, 180, 33, 3, 0],
    [715, 526, 32, 4, 1.24],
    [366, 93, 33, 3, 0.1],
    [121, 531, 32, 3, 0],
    [963, 189, 37, 4, 1.57],
  ]) {
    const x = X(u),
      z = Z(v),
      y = land.at(x, z)
    if (y < 1 || land.near(x, z) < 9) continue
    place(x, y, z, yaw, () => {
      box(0, 1, -2, len, 13, 15, brick, 0, 0, 0, kit.brick)
      for (let i = 0; i < n; i++) {
        box(0, 3.25 + i * 3.84, -1.9, len - 0.94, 3.36, 16, 0x306779, 0, 0, 0, kit.glass)
        box(0, 4.71 + i * 3.84, -1.9, len, 1.27, 16.88, cream)
        for (let j = -3; j <= 3; j++)
          box(0, 3.26 + i * 3.84, -1.9 + j * 2, len + 0.15, 2.86, 0.15, cream)
        for (let j = -Math.floor(len / 5); j <= Math.floor(len / 5); j++)
          box(j * 2.32, 3.14 + i * 3.84, -1.94, 0.128, 2.18, 16.34, 0xebe1c3)
      }
      for (let i = -1; i <= 1; i++)
        box(
          i * (len * 0.5 - 1.55),
          n * 1.9,
          -1.62,
          2.51,
          n * 3.98 + 3.2,
          17.5,
          brick,
          0,
          0,
          0,
          kit.brick,
        )
      box(0, n * 3.84 + 2.24, -1.84, len + 0.8, 0.88, 18.04, cream)
      box(len * 0.18, n * 3.84 + 3.64, -0.4, len * 0.37, 2.34, 8, 0xb76548)
      box(len * 0.18, n * 3.84 + 4.93, -0.4, len * 0.37 + 1, 0.32, 8.94, cream)
    })
  }
}
