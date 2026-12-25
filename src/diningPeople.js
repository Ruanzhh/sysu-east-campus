// Static poses share the pedestrians' sections, faces and collars. Bake three
// indexed figures once. Shirt tint is per instance, not per diner or floor.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { T, mesh, pi, box, cyl, rod } from './engine.js'
import { loft, crowdBody, crowdHand, crowdShoe, crowdHead } from './tailoring.js'
import { portrait } from './portraits.js'
const models = new Map()
const uniform = 0xfefffd,
  pants = 0x374452
function figure(type, coarse = false) {
  const work = type === 2,
    pony = type === 1
  const skin = work ? 0xd69f7d : pony ? 0xe4b18a : 0xdca17c
  const look = {
    index: pony ? 1 : 0,
    skin,
    hair: pony ? 0x372523 : 0x29242a,
    cloth: uniform,
    edge: 0x4e6068,
    crowd: true,
  }
  const parts = []
  function piece(x, y, z, rx, ry, rz, paint) {
    const p = new T.Group()
    paint(p)
    p.position.set(x, y, z)
    p.rotation.set(rx, ry, rz)
    p.updateMatrixWorld(true)
    for (const m of p.children) {
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld)
      const colors = new Float32Array(3 * g.attributes.position.count)
      const c = m.material.color
      const tint = c.getHex() === uniform
      for (let i = 0; i < colors.length; i += 3) {
        colors[i] = tint ? -1 : c.r
        colors[i + 1] = c.g
        colors[i + 2] = c.b
      }
      g.setAttribute('color', new T.BufferAttribute(colors, 3))
      parts.push(g)
    }
  }
  const hip = work ? 0.935 : 0.593,
    lean = work ? 0.073 : pony ? 0.233 : 0.189
  piece(0, hip, 0, lean, 0, 0, (p) => {
    crowdBody(p, look, true)
    loft(
      p,
      work ? 0x68766b : uniform,
      [
        [0.463, 0.101, 0.103],
        [0.49, 0.089, 0.086],
        [0.512, 0.064, 0.067],
      ],
      10,
    )
    if (work)
      loft(
        p,
        0x627567,
        [
          [-0.046, 0.2, 0.15],
          [0.217, 0.197, 0.136],
          [0.258, 0.164, 0.097, 0.057],
          [0.392, 0.103, 0.033, 0.12],
          [0.425, 0.107, 0.023, 0.119],
        ],
        12,
        0.8,
      )
  })
  piece(
    0,
    hip + 0.532 * Math.cos(lean),
    0.532 * Math.sin(lean),
    work ? 0.126 : 0.451,
    pony ? 0.112 : -0.113,
    0,
    (p) => {
      if (coarse) crowdHead(p, look)
      else portrait(p, look.index, skin, work, look)
      if (work) {
        loft(
          p,
          0xe9e9e3,
          [
            [0.2, 0.098, 0.116, 0.013],
            [0.243, 0.118, 0.133, 0.013],
            [0.312, 0.121, 0.124, 0.014],
            [0.342, 0.087, 0.094, 0.016],
          ],
          15,
        )
        loft(
          p,
          0xc4c7be,
          [
            [0.207, 0.102, 0.119, 0.013],
            [0.22, 0.112, 0.121, 0.014],
          ],
          15,
        )
      }
    },
  )
  for (const s of [-1, 1]) {
    const reach = work ? 0.245 : 0.227
    const elbowY = hip + 0.211
    const elbowZ = reach + 0.42 * Math.sin(lean)
    piece(s * 0.203, hip + 0.405, 0.414 * Math.sin(lean), -0.827, 0.014 * s, 0.216 * s, (p) => {
      loft(
        p,
        uniform,
        [
          [-0.329, 0.059, 0.067],
          [-0.219, 0.068, 0.084],
          [-0.093, 0.073, 0.081],
          [0.011, 0.069, 0.077, 0, -s * 0.017],
          [0.055, 0.031, 0.048, 0, -s * 0.035],
        ],
        10,
      )
    })
    const carry = pony ? s < 0 : s > 0
    const fore = work ? -1.769 : carry ? -2.11 : -1.903
    piece(s * 0.248, elbowY, elbowZ, fore, -s * 0.426, 0, (p) => {
      loft(
        p,
        work ? uniform : skin,
        [
          [-0.263, 0.032, 0.035],
          [-0.112, 0.052, 0.052],
          [0.012, 0.051, 0.054],
        ],
        9,
      )
      crowdHand(p, skin)
    })
    if (work) continue
    piece(0.101 * s, hip, 0, -1.47, 0, 0.051 * s, (p) => {
      loft(
        p,
        pants,
        [
          [-0.449, 0.055, 0.064],
          [-0.388, 0.075, 0.079],
          [-0.093, 0.092, 0.097],
          [0.039, 0.089, 0.091],
        ],
        10,
      )
    })
    piece(0.121 * s, 0.54, 0.416, 0.14, 0, 0, (p) => {
      loft(
        p,
        pants,
        [
          [-0.441, 0.058, 0.059],
          [-0.301, 0.064, 0.075],
          [-0.038, 0.071, 0.074],
          [0.021, 0.053, 0.058],
        ],
        9,
      )
    })
    piece(s * 0.121, 0.092, 0.354, 0, 0.121 * s, 0, crowdShoe)
  }
  const model = mergeGeometries(parts)
  model.name = 'diner'
  if (!coarse) model.userData.coarse = figure(type, true)
  return model
}
export function canteenFigure(x, z, type, shirt = 0xede9de) {
  if (!models.has(type)) models.set(type, figure(type))
  mesh(models.get(type), shirt, x, 0, z, 1, 1, 1, type === 1 ? pi : 0)
}

// Low rim ceramic bowls, recessed stainless food wells and uneven portions.
// All surface variations are deterministic and independent of game randomness.
const bowl = new T.LatheGeometry(
  [
    [0, 0],
    [0.049, 0],
    [0.052, 0.013],
    [0.086, 0.041],
    [0.112, 0.084],
    [0.111, 0.089],
    [0.106, 0.09],
    [0.083, 0.079],
    [0.061, 0.033],
    [0, 0.027],
  ].map(([x, y]) => new T.Vector2(x, y)),
  20,
)
function portions(round, coarse = false) {
  const g = new T.PlaneGeometry(1, 1, coarse ? 4 : round ? 7 : 10, coarse ? 4 : round ? 7 : 11).rotateX(
    -pi / 2,
  )
  const a = g.attributes.position,
    color = []
  for (let i = 0; i < a.count; i++) {
    let x = 2 * a.getX(i),
      z = 2 * a.getZ(i)
    const r = Math.max(Math.abs(x), Math.abs(z))
    const v = Math.sin(i * 77.22) * 0.5 + 0.5
    if (round) {
      const k = r / (Math.hypot(x, z) || 1)
      x *= k
      z *= k
    }
    const rim = 1 - r ** 7
    const rise = (0.44 + 0.48 * v + 0.17 * Math.cos(i * 12)) * rim + 0.078
    a.setXYZ(i, x, rise, z)
    color.push(-(0.54 + 0.57 * v + 0.24 * Math.cos(i * 8.3)), 0, 0)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  g.computeVertexNormals()
  g.name = 'diner'
  if (!coarse) g.userData.coarse = portions(round, true)
  return g
}
const serving = portions(true),
  hotWell = portions(false)
export function meal(x, y, z, side) {
  box(0x768280, x, y + 0.011, z, 0.552, 0.022, 0.37)
  mesh(bowl, 0xeeeade, x, y + 0.022, z, 1, 1, 1)
  mesh(serving, side === 1 ? 0xd59d50 : 0xbc7844, x, y + 0.102, z, 0.103, 0.046, 0.103)
  mesh(serving, 0xe2d7b1, x + 0.038, y + 0.125, z, 0.059, 0.024, 0.063)
  for (const t of [-1, 1]) {
    const start = [x - side * 0.179 + 0.01 * t, y + 0.079, z + side * 0.128]
    rod(0x855931, start, [x - side * 0.044 + t * 0.004, y + 0.143, z - side * 0.052], 0.004)
  }
  const q = x + side * 0.212
  cyl(0x748980, q, y + 0.119, z, 0.042, 0.191)
  cyl(0x3e4d50, q, y + 0.222, z, 0.04, 0.019)
}
export function foodWell(x, z, order) {
  const color = [0x81964a, 0xe6a453, 0xb15b39, 0xdfc982][order % 4]
  box(0x57625e, x, 1.198, z, 0.607, 0.066, 0.65)
  box(0xbcc1bd, x, 1.238, z, 0.615, 0.016, 0.664)
  box(0x5c635f, x, 1.247, z, 0.565, 0.006, 0.615)
  mesh(hotWell, color, x, 1.252, z, 0.272, 0.059, 0.305)
}
