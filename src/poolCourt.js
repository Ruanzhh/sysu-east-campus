import { U, W, block, box, cyl, oval, rod, sign } from './engine.js'
import { poolSpot } from './venues.js'
import { colors, rack } from './poolGame.js'

// Keep the approach from the gallery and the through lane free. All solid
// parts use the same collision index as the buildings, including the cue rack.
export function buildPoolCourt() {
  const x = U(poolSpot.u),
    z = W(poolSpot.w)
  const wood = 0x703729,
    edge = 0x38242a,
    gold = 0xeabb74,
    green = 0x098675
  const plank = (c, a, y, b, w, h, d) => box(c, x + a, y, z + b, w, h, d)
  plank(0x998671, 0, 0.018, 0, 7.94, 0.036, 6.67)
  for (let i = -4; i <= 4; i++)
    for (let j = -3; j <= 3; j++)
      plank((i + j) % 2 ? 0xd0bfaa : 0xdac9b1, i * 0.88, 0.032, j * 0.95, 0.869, 0.025, 0.938)
  block(x, z, 2.98, 1.68, 0.92, '筱园桌球')
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const X = x + 1.12 * a,
        Z = z + 0.52 * b
      cyl(edge, X, 0.12, Z, 0.13, 0.16)
      cyl(wood, X, 0.37, Z, 0.103, 0.44)
      for (const h of [0.2, 0.49]) cyl(gold, X, h, Z, 0.112, 0.042)
    }
  plank(edge, 0, 0.57, 0, 2.83, 0.14, 1.54)
  plank(wood, 0, 0.711, 0, 2.94, 0.16, 1.64)
  plank(gold, 0, 0.638, 0, 2.965, 0.023, 1.645)
  plank(green, 0, 0.786, 0, 2.68, 0.04, 1.38)
  for (const b of [-1, 1]) {
    plank(wood, b * 1.397, 0.841, 0, 0.206, 0.118, 1.7)
    plank(0x064e48, b * 1.304, 0.834, 0, 0.045, 0.076, 1.16)
    plank(wood, 0, 0.84, b * 0.752, 2.6, 0.12, 0.193)
    for (const a of [-1, 1]) {
      plank(0x064e48, a * 0.64, 0.834, b * 0.665, 1.12, 0.076, 0.045)
      plank(edge, a * 1.394, 0.853, b * 0.747, 0.221, 0.109, 0.22)
    }
    for (const a of [-1, 0, 1]) {
      cyl(gold, x + a * 1.285, 0.886, z + b * 0.652, 0.089, 0.029)
      cyl(0x100f19, x + a * 1.285, 0.894, z + b * 0.652, 0.076, 0.03)
    }
    for (let i = 1; i < 8; i++)
      if (i !== 4) cyl(0xffeec6, x + (i - 4) * 0.32, 0.9, z + b * 0.78, 0.015, 0.006)
  }
  rack().balls.forEach(({ x: a, y: b }, i) => {
    const X = x + (a - 500) * 0.00255,
      Z = z + (b - 250) * 0.00255
    oval(colors[i], X, 0.836, Z, 0.029, 0.029, 0.029)
    if (i > 8) oval(0xfff7e3, X, 0.85, Z, 0.024, 0.015, 0.024)
  })
  // Upright cues, a chalk ledge and a double-sided sign facing the path.
  block(x, z + 2.72, 2.54, 0.4, 2.3, '筱园球杆架')
  for (const a of [-1, 1]) plank(edge, 1.19 * a, 1.17, 2.72, 0.12, 2.28, 0.12)
  plank(gold, 0, 1.92, 2.72, 2.58, 0.83, 0.146)
  sign('筱园桌球  ⑧', x, 1.92, z + 2.8, 2.49, 0.75, 0)
  sign(
    (ctx) => {
      const { width: w, height: h } = ctx.canvas
      ctx.fillStyle = '#091d26'
      ctx.beginPath()
      ctx.arc(w * 0.165, h * 0.5, h * 0.38, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fff8df'
      ctx.beginPath()
      ctx.arc(w * 0.165, h * 0.5, h * 0.225, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#091d26'
      ctx.font = '900 31px sans-serif'
      ctx.fillText('8', w * 0.165, h * 0.52)
      ctx.fillStyle = '#fff8df'
      ctx.font = 'bold 44px sans-serif'
      ctx.fillText('筱园桌球', w * 0.6, h * 0.4)
      ctx.fillStyle = '#f5c97b'
      ctx.font = 'bold 16px sans-serif'
      ctx.fillText('X I A O Y U A N   /   P O O L', w * 0.6, h * 0.79)
    },
    x,
    1.92,
    z + 2.64,
    2.49,
    0.75,
  )
  for (const h of [0.14, 1.17]) plank(wood, 0, h, 2.72, 2.4, 0.09, 0.29)
  for (let i = -3; i <= 3; i++) {
    const a = x + i * 0.27
    rod(i % 2 ? edge : wood, [a, 0.18, z + 2.61], [a, 0.73, z + 2.61], 0.024)
    rod(gold, [a, 0.72, z + 2.61], [a, 1.59, z + 2.61], 0.014)
  }
  // Slatted bench placed parallel to the table's short rail.
  block(x + 3.34, z, 0.64, 2.42, 0.98, '观赛长椅')
  for (const a of [-0.88, 0.88]) plank(edge, 3.34, 0.26, a, 0.56, 0.43, 0.09)
  for (let i = -1; i <= 1; i++) {
    plank(0xad5a35, 3.34 + i * 0.19, 0.495, 0, 0.18, 0.065, 2.4)
    plank(0xad5a35, 3.62, 0.74 + i * 0.155, 0, 0.07, 0.135, 2.4)
  }
}
