import { T } from './engine.js'
import { windX as X, windZ as Z } from './windCircuit.js'
const { sin, cos, PI } = Math

// One shared, double-sided hull and two cambered sails. Give each moored
// boat a slightly different pitch and roll in the reflected light.
function yacht() {
  const pos = [],
    col = []
  const c = new T.Color()
  function tri(a, b, d, color) {
    pos.push(...a, ...b, ...d)
    c.setHex(color)
    for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b)
  }
  function quad(a, b, c, d, color) {
    tri(a, b, c, color)
    tri(a, c, d, color)
  }
  const red = 0xc15029,
    cream = 0xfff7d8,
    wood = 0x9d5533
  for (const k of [-1, 1]) {
    const gunwale = (t, h = 1.01) => [
      k * Math.sin(0.34 + t * 2.803) * 1.42,
      h + 0.31 * t * t,
      -4.8 + t * 10,
    ]
    for (let i = 0; i < 12; i++) {
      const a = i / 12,
        b = (i + 1) / 12,
        u = gunwale(a),
        v = gunwale(b)
      quad(u, v, [0, -0.82, v[2]], [0, -0.82, u[2]], red)
      quad(u, v, [0, v[1], v[2]], [0, u[1], u[2]], wood)
      quad(u, v, gunwale(b, 1.21), gunwale(a, 1.21), cream)
    }
    const tip = k === 1 ? 11.38 : 13.71
    const sail = (t, f) => {
      const height = tip - t * (tip - 1.91)
      const belly = sin(f * PI) * 0.7 * t
      return [belly + 0.23 * t * t, height, k * (0.19 + f * t * 4.12)]
    }
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 6; j++) {
        const a = i / 8,
          b = (i + 1) / 8,
          x = j / 6,
          y = (j + 1) / 6
        quad(
          sail(a, x),
          sail(a, y),
          sail(b, y),
          sail(b, x),
          i === 7 ? 0xffae42 : j === 5 ? 0xffdf9b : cream,
        )
      }
  }
  for (let i = 0; i < 6; i++) {
    const p = (a, h) => [sin((a * PI) / 3) * 0.082, h, cos((a * PI) / 3) * 0.082]
    quad(p(i, 1), p(i, 14), p(i + 1, 14), p(i + 1, 1), wood)
  }
  tri([0, 14, 0], [0, 13.19, 0], [0, 13.82, -2.53], 0xfe642c)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  return g
}
function wingShape() {
  const g = new T.BufferGeometry()
  const base = [0, 0, -0.29],
    back = [0, 0, 0.48],
    elbow = [0.78, 0.18, 0.13],
    tip = [1.74, -0.14, -0.35]
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute([...base, ...back, ...elbow, ...base, ...elbow, ...tip], 3),
  )
  g.computeVertexNormals()
  return g
}

export function harbour(kit, plants) {
  const { root, box, drum, bulb, random } = kit
  const boats = [],
    birds = []
  const hull = yacht()
  const cloth = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x302718 })
  for (const [u, v, a, s] of [
    [502, 331, 1.21, 1.08],
    [531, 459, -1.03, 0.92],
    [619, 554, 0.68, 0.67],
    [434, 579, 0.78, 1.16],
    [453, 680, 1.49, 0.82],
    [537, 202, -0.68, 0.84],
    [584, 40, 1.3, 1.22],
    [421, 365, -0.58, 0.71],
    [593, 401, 1.21, 0.54],
    [359, 684, -1.33, 0.63],
  ]) {
    const obj = new T.Mesh(hull, cloth)
    obj.position.set(X(u), 0, Z(v))
    obj.scale.setScalar(s)
    obj.castShadow = obj.receiveShadow = true
    root.add(obj)
    boats.push([obj, a, random() * 7])
  }
  const wing = wingShape(),
    plume = new T.MeshLambertMaterial({ color: 0xfffaee, side: T.DoubleSide, emissive: 0x756853 })
  for (const [u, v, h, r] of [
    [488, 329, 14, 45],
    [509, 520, 18, 57],
    [215, 438, 34, 28],
    [638, 230, 50, 41],
  ]) {
    for (let i = 0; i < 3; i++) {
      const gull = new T.Group()
      const left = new T.Mesh(wing, plume),
        right = left.clone()
      right.scale.x = -1
      const body = new T.Mesh(bulb, plume)
      body.scale.set(0.19, 0.176, 0.8)
      gull.add(body, left, right)
      root.add(gull)
      birds.push({
        gull,
        left,
        right,
        x: X(u),
        z: Z(v),
        y: h + i * 1.72,
        r: r + i * 4,
        phase: i * 0.167 + v,
      })
    }
  }
  // Close the gap between the colonnades and the cliff with a planted quay.
  for (const [u, v, w, len, level, yaw] of [
    [624, 314, 38, 52, 1, 0],
    [698, 440, 31, 70, 1.42, -0.18],
  ]) {
    const x = X(u),
      z = Z(v)
    box(x, level - 2, z, w, 3.72, len, 0xba8a63, yaw)
    box(x, level - 0.18, z, w + 0.37, 0.44, len + 0.57, 0xffdfb0, yaw)
    for (let i = 0; i < 11; i++) {
      const t = (i - 5) * len * 0.083
      plants.tree(x + sin(yaw) * t + random() * 9, level - 0.12, z + cos(yaw) * t, 9 + random() * 7)
    }
  }
  for (const [u, v] of [
    [594, 345],
    [593, 287],
    [613, 345],
    [609, 290],
    [683, 476],
    [691, 399],
  ]) {
    const x = X(u),
      z = Z(v),
      h = u > 640 ? 1.4 : 1
    drum(x, h - 0.55, z, 4.85, 1.09, 0xeed1ae)
    drum(x, h - 0.07, z, 4.16, 0.49, 0xb5c654)
    plants.tree(x, h, z, 11.3)
    for (let i = 0; i < 8; i++) plants.bush(x + 3 * cos(i * 0.785), h, z + 3 * sin(i * 0.785), 0.87)
  }
  for (let i = 0; i < 10; i++) {
    const x = X(587),
      z = Z(294 + i * 5.08)
    drum(x, 1.44, z, 0.25, 0.97, 0x8b623b)
    drum(x, 1.98, z, 0.32, 0.16, 0xe6ac65)
  }
  return (t) => {
    for (const [obj, a, phase] of boats) {
      obj.position.y = 0.13 + sin(t * 1.31 + phase) * 0.14
      obj.rotation.set(
        0.032 * sin(t + phase),
        a + 0.028 * cos(t * 0.33 + phase),
        0.066 * sin(t * 1.54 + phase),
        'YXZ',
      )
    }
    for (const { gull, left, right, x, y, z, r, phase } of birds) {
      const a = t * 0.164 + phase
      gull.position.set(x + r * cos(a), y + 1.51 * sin(3 * a), z + r * sin(a))
      gull.rotation.set(0.04 * sin(a * 3), -a, 0.17, 'YXZ')
      left.rotation.z = 0.18 + Math.max(0.12, cos(1.34 * t + phase)) * 0.67 * sin(9 * t + phase)
      right.rotation.z = -left.rotation.z
    }
  }
}
