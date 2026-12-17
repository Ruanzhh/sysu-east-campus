import { T, mesh, rod, box } from './engine.js'

const sphere = new T.SphereGeometry(1, 20, 14)
// Sculpt horizontal sections from chin to crown. The jaw narrows below
// the cheekbones while the chin stays forward in profile.
function contour() {
  const rings = [
    [-0.026, 0.005, 0.096, 0.01],
    [-0.017, 0.062, 0.07, 0.067],
    [0.008, 0.102, 0.039, 0.109],
    [0.046, 0.132, 0.022, 0.129],
    [0.092, 0.145, 0.015, 0.14],
    [0.135, 0.143, 0.011, 0.142],
    [0.191, 0.141, 0.008, 0.14],
    [0.237, 0.126, 0.004, 0.124],
    [0.278, 0.084, 0, 0.087],
    [0.298, 0.001, 0, 0.001],
  ]
  const geo = new T.CylinderGeometry(1, 1, 1, 32, rings.length - 1, true)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const [y, w, z, d] = rings[rings.length - 1 - Math.floor(i / 33)]
    const front = pos.getZ(i)
    pos.setXYZ(i, w * pos.getX(i), y, z + d * (front > 0 ? front ** 0.75 : front))
  }
  geo.computeVertexNormals()
  return geo
}
const face = contour()
export function doltsHead(p, skin, hair, ride) {
  const oval = (c, x, y, z, w, h, d, tilt = 0) => mesh(sphere, c, x, y, z, w, h, d, 0, 0, tilt, p)
  mesh(face, skin, 0, 0, 0, 1, 1, 1, 0, 0, 0, p)
  oval(skin, 0, 0.107, 0.15, 0.017, 0.034, 0.018)
  oval(skin, 0, 0.086, 0.162, 0.023, 0.014, 0.018)
  const frame = 0x19141b
  for (const s of [-1, 1]) {
    oval(skin, s * 0.143, 0.107, 0.002, 0.018, 0.036, 0.022)
    oval(skin, s * 0.021, 0.084, 0.155, 0.012, 0.01, 0.012)
    oval(0x804239, s * 0.017, 0.078, 0.167, 0.007, 0.003, 0.003)
    oval(0x352322, s * 0.057, 0.167, 0.144, 0.042, 0.006, 0.006, s * 0.12)
    oval(frame, s * 0.067, 0.137, 0.156, 0.064, 0.036, 0.013, s * 0.09)
    oval(0x34232a, s * 0.067, 0.137, 0.161, 0.057, 0.031, 0.011, s * 0.09)
    oval(0x80696a, s * 0.079, 0.156, 0.169, 0.019, 0.0017, 0.002, s * 0.09)
    rod(frame, [s * 0.121, 0.15, 0.155], [s * 0.15, 0.14, 0.003], 0.006, p)
    oval(0xc9b899, s * 0.123, 0.149, 0.161, 0.0026, 0.0026, 0.0026)
    oval(0xb26955, s * 0.019, 0.049, 0.151, 0.026, 0.005, 0.004, -s * 0.07)
  }
  box(frame, 0, 0.144, 0.161, 0.033, 0.009, 0.009, 0, p)
  oval(0xca8068, 0, 0.04, 0.151, 0.037, 0.006, 0.005)
  oval(0x693936, 0, 0.045, 0.155, 0.046, 0.0018, 0.002)
  for (let i = -9; i <= 9; i++) {
    const x = i * 0.005
    oval(
      0x835745,
      x,
      0.061 + Math.sin(i * 7) * 0.0015 - (0.004 * Math.abs(i)) / 9,
      0.154 - x * x * 2.5,
      0.001,
      0.002,
      0.001,
    )
    oval(0x795446, x, 0.002 + Math.sin(i * 5) * 0.003, 0.147 - x * x * 4, 0.001, 0.002, 0.001)
  }
  if (ride) return
  oval(hair, 0, 0.221, -0.012, 0.153, 0.099, 0.156)
  oval(hair, 0, 0.151, -0.079, 0.141, 0.117, 0.081)
  for (const s of [-1, 1]) oval(hair, s * 0.132, 0.188, 0.003, 0.021, 0.065, 0.085)
  for (let i = -16; i <= 16; i++) {
    const x = i * 0.008
    oval(
      i % 3 ? hair : 0x201e28,
      x,
      0.238 - x * x,
      0.131 - x * x * 3.4,
      0.011,
      0.045 + 0.012 * Math.cos(i * 4),
      0.02,
      -x * 2 + 0.14 * Math.sin(i),
    )
  }
}
export function doltsJacket(p, cloth, edge) {
  mesh(sphere, cloth, 0, 0.439, -0.109, 0.207, 0.092, 0.139, 0, 0, 0, p)
  mesh(sphere, edge, 0, 0.467, -0.107, 0.171, 0.071, 0.125, 0, 0, 0, p)
  mesh(sphere, edge, 0, 0.427, 0.108, 0.107, 0.052, 0.038, 0, 0, 0, p)
  box(edge, 0, 0.235, 0.127, 0.151, 0.377, 0.022, 0, p)
  for (const s of [-1, 1]) {
    rod(cloth, [s * 0.115, 0.47, 0.075], [s * 0.078, 0.07, 0.118], 0.032, p)
    rod(0x83c8c5, [s * 0.086, 0.47, 0.105], [s * 0.062, 0.07, 0.146], 0.005, p)
  }
}
