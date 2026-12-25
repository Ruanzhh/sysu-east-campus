import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { T, pi, mesh, box, cyl, rod } from './engine.js'

// The profile bends across the width and tips slightly forward under the
// knees. Both shells share one draw per batch, regardless of the chair count.
function panel(back, tall, coarse) {
  const g = new T.BoxGeometry(1, 1, 1, coarse ? 1 : 4, back && !coarse ? 3 : 1, back || coarse ? 1 : 2)
  const a = g.attributes.position
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i)
    const curve = coarse ? 0 : x * x * 4
    if (back) {
      const top = tall ? 0.54 : 0.313
      const edge = y + 0.5
      const width = 0.474 - 0.018 * Math.sin(pi * edge) - (tall ? 0.014 : 0)
      a.setXYZ(
        i,
        x * width,
        0.928 + top * (y - 0.5) - 0.032 * curve * edge ** 4 + (tall ? 0.125 : 0),
        0.21 + 0.065 * y + z * (tall ? 0.081 : 0.039) - curve * 0.065 - 0.025 * Math.sin(pi * edge),
      )
    } else
      a.setXYZ(
        i,
        x * 0.471,
        0.452 + y * (tall ? 0.094 : 0.049) + curve * 0.015 - 0.026 * z + 0.009 * Math.cos(5 * z),
        z * (0.442 - 0.058 * curve),
      )
  }
  g.computeVertexNormals()
  return g
}
function shell(tall, coarse = false) {
  const geo = mergeGeometries([panel(false, tall, coarse), panel(true, tall, coarse)])
  geo.name = 'seating'
  if (!coarse) geo.userData.coarse = shell(tall, true)
  return geo
}
function frame(coarse = false) {
  const bars = []
  function bar(x, y, z, w, h, d, rx = 0, rz = 0) {
    bars.push(new T.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z))
  }
  for (const side of [-1, 1]) {
    bar(side * 0.185, 0.22, -0.167, 0.028, 0.43, 0.032, 0.124, side * 0.066)
    bar(side * 0.182, 0.373, 0.184, 0.029, 0.746, 0.032, -0.017, side * 0.046)
    if (!coarse) bar(side * 0.174, 0.406, 0, 0.03, 0.039, 0.411)
  }
  if (!coarse) bar(0, 0.397, -0.043, 0.363, 0.033, 0.04)
  const g = mergeGeometries(bars)
  if (!coarse) g.userData.coarse = frame(true)
  return g
}
const plywood = shell(false),
  padded = shell(true),
  legs = frame()
export function chair(
  x,
  y,
  z,
  angle,
  colour,
  frameColour = 0x484d4c,
  tall = false,
  width = 1,
  depth = 1,
) {
  mesh(tall ? padded : plywood, colour, x, y, z, width, 1, depth, angle)
  mesh(legs, frameColour, x, y, z, width, 1, depth, angle)
}
// Cushion and pillow are shared across rooms. Different vertical profiles
// avoid the blocky intersections between folded blankets and bedding.
function cushionShape(soft) {
  const g = new RoundedBoxGeometry(1, 1, 1, 1, soft ? 0.205 : 0.088)
  const a = g.attributes.position
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i)
    const roll = Math.cos(12 * x + 7 * z) + 0.5 * Math.sin(z * 29 + x * 4)
    const loft = soft ? 1.21 - 0.72 * (x * x + z * z) : 1.05 - 0.23 * (x * x + z * z)
    a.setXYZ(i, x + 0.009 * roll, y * (loft + 0.048 * roll), z + 0.007 * roll)
  }
  g.computeVertexNormals()
  g.name = 'seating'
  g.userData.coarse = new T.BoxGeometry()
  return g
}
const cushion = cushionShape(false),
  pillow = cushionShape(true)
export function softPanel(c, x, y, z, w, h, d, angle = 0, soft = false) {
  mesh(soft ? pillow : cushion, c, x, y, z, w, h, d, angle)
}
const leafShape = new T.PlaneGeometry(1, 1, 2, 5)
const pos = leafShape.attributes.position
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i),
    y = pos.getY(i) + 0.5
  pos.setXYZ(
    i,
    x * Math.max(0.008, Math.sin(y * pi) ** 0.88),
    y - 0.42 * y * y - 0.28 * y ** 5 + 0.055 * Math.abs(x),
    y ** 1.54,
  )
}
leafShape.computeVertexNormals()
leafShape.name = 'planting'
export function indoorPlant(x, z, w = 1) {
  cyl(0xc6b49a, x, 0.29, z, 0.278 * w, 0.54)
  cyl(0x8c7965, x, 0.055, z, 0.241 * w, 0.066)
  cyl(0xa39884, x, 0.55, z, 0.286 * w, 0.063)
  cyl(0x423429, x, 0.589, z, 0.269 * w, 0.035)
  for (let k = 0; k < 21; k++) {
    const a = k * 2.4
    const r = 0.07 + 0.12 * Math.sin(k * 1.31) ** 2
    const tipX = x + r * w * Math.sin(a),
      tipZ = z + r * w * Math.cos(a)
    const h = 0.73 + (k % 5) * 0.078 + 0.034 * Math.cos(k * 4)
    if (k % 3 === 0) rod(0x4b6136, [x, 0.59, z], [tipX, h, tipZ], 0.009)
    mesh(
      leafShape,
      [0x416239, 0x526e3a, 0x2e5530, 0x5f804b][k % 4],
      tipX,
      h - 0.14,
      tipZ,
      w * (0.106 + 0.043 * Math.sin(k) ** 2),
      0.52 + (k % 4) * 0.19,
      w * (0.423 - (k % 5) * 0.055),
      a,
      0,
      0.29 * Math.sin(k),
    )
  }
}
// Shared by small dorm desks and seminar rooms.
const mug = new T.CylinderGeometry(0.041, 0.035, 0.103, 12)
export function tumbler(x, y, z) {
  mesh(mug, 0xeae6d8, x, y + 0.052, z, 1, 1, 1)
  cyl(0x735441, x, y + 0.105, z, 0.033, 0.004)
}
export function notebook(x, y, z, angle, colour = 0x445d5e) {
  box(colour, x, y + 0.014, z, 0.234, 0.027, 0.313, angle)
  box(
    0xeee9d9,
    x + 0.006 * Math.cos(angle),
    y + 0.013,
    z - 0.006 * Math.sin(angle),
    0.229,
    0.018,
    0.304,
    angle,
  )
}
