import { T, paintedTexture } from './engine.js'
import { deck, offset } from './skyTrack.js'
import { windX as X, windZ as Z } from './windCircuit.js'
const { sin, cos, abs, min, max, PI } = Math

function basalt(random) {
  const g = new T.CylinderGeometry(0.73, 1, 1, 8, 4)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const t = y + 0.5,
      k = 1 + 0.094 * sin(4 * x + 11 * y + z) + 0.088 * cos(5 * x - 3 * y + 4 * z)
    pos.setXYZ(i, k * x + 0.2 * t, y + 0.067 * sin(x * 2 + z * 5) * t, k * z - 0.132 * t)
  }
  g.computeVertexNormals()
  const map = paintedTexture(256, 512, (ctx) => {
    ctx.fillStyle = '#dedcd2'
    ctx.fillRect(0, 0, 256, 512)
    for (let i = 0; i < 450; i++) {
      const x = random() * 256,
        y = random() * 512
      ctx.fillStyle = i % 3 ? '#31364b18' : '#feeca63b'
      ctx.fillRect(x, y, random() * 6, random() * 185)
    }
    for (let i = 0; i < 18000; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff37' : '#30323d37'
      ctx.fillRect(random() * 256, random() * 512, 1 + random() * 3, 1 + random() * 4)
    }
  })
  const m = new T.MeshLambertMaterial({ map, flatShading: true })
  return [g, m]
}

// Break up the ridge line and the overhanging turf. Light the crowns on top
// and darken the undersides even outside the small shadow map around the car.
function ridge(detail) {
  const g = new T.IcosahedronGeometry(1, detail)
  const a = g.attributes.position,
    colours = []
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i)
    const rough = sin(5 * x + z * 14) * 0.09 + cos(x * 14 - 3 * z + 4 * y) * 0.07
    const t = 1 + rough * 0.6
    a.setXYZ(i, t * x, y + rough, t * z)
    const light = 0.67 + 0.34 * y + rough * 1.36
    colours.push(light, light * 1.08, light * 0.92)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colours, 3))
  g.computeVertexNormals()
  return g
}

export function cliffs(kit, land, water, plants, routes) {
  const { part, rock, random, box, beam, bulb } = kit
  const { bush, leaf } = plants
  const [main, , b, , d] = routes
  const [column, mat] = basalt(random)
  const crest = ridge(1),
    tuft = ridge(0),
    grass = new T.MeshLambertMaterial({ vertexColors: true })
  const hues = [0x839298, 0xa7b0b4, 0x9e9894, 0x8492a2, 0xb3aba0]
  const tone = () => hues[Math.floor(random() * hues.length)]
  function cliff(x, z, bottom, top, r, green = true, lean = 0) {
    const h = top - bottom
    if (h < 0.5) return
    const angle = random() * 6
    part(
      column,
      x,
      (bottom + top) / 2,
      z,
      r,
      h,
      r * (0.78 + random() * 0.46),
      tone(),
      angle,
      0,
      lean,
      mat,
      673,
    )
    if (!green) return
    const cap = min(h * 0.077 + 0.8, 3.2)
    part(
      crest,
      x,
      top - h * 0.009,
      z,
      1.02 * r,
      cap,
      r * 0.95,
      random() > 0.48 ? 0x9ac633 : 0x73af30,
      angle,
      0,
      0.1,
      grass,
      635,
    )
    if (random() > 0.51) leaf(x + 0.3 * r, top + 0.78, z, r * 0.5, 0x73a426)
    if (h > 9 && land.near(x, z) > 1.44 * r + 1.5) {
      for (let i = 0; i < 6; i++) {
        const a = angle + 2.4 * i,
          t = 0.26 + 0.09 * sin(a * 4),
          cx = x + 0.73 * r * cos(a),
          cz = z + 0.73 * r * sin(a)
        part(
          tuft,
          cx,
          top + 0.35 * cap,
          cz,
          r * t,
          cap * 0.8,
          r * t,
          i % 2 ? 0xace442 : 0x5ea536,
          a,
          0,
          0.17,
          grass,
          261,
        )
        if (i % 2 === 0)
          part(
            tuft,
            cx,
            top - 0.72 * cap,
            cz,
            r * t * 0.54,
            cap * (1.45 + 0.37 * sin(a)),
            r * t * 0.55,
            0x659e25,
            a,
            0,
            0.18,
            grass,
            261,
          )
      }
    }
  }
  function vine(x, y, z, h) {
    let prev = [x, y, z]
    for (let i = 1; i < 8; i++) {
      const v = [x + 0.29 * sin(2 * i), y - (h * i) / 7, z + 0.24 * cos(i)]
      beam(prev, v, 0.056, 0x425322)
      part(
        rock,
        ...v,
        0.37,
        0.74,
        0.42,
        i % 2 ? 0x93bf36 : 0x569128,
        i,
        0,
        i % 2 ? 0.24 : -0.38,
        kit.solid,
        155,
      )
      prev = v
    }
  }
  // Break up both banks with eroded pillars and islands of turf. Keep the
  // grade of the course clear even where a lower strand curls underneath.
  for (let v = 0; v < 725; v += 6.7)
    for (let u = 0; u < 1090; u += 7.8) {
      const x = X(u + random() * 6),
        z = Z(v + random() * 5)
      const y = land.at(x, z),
        r = 2.3 + random() * 3.8
      if (y < 0.55 || land.near(x, z) < r + 1.5) continue
      const values = [land.at(x - 6, z), land.at(x + 6, z), land.at(x, z - 6), land.at(x, z + 6)]
      const low = min(...values),
        high = max(...values)
      if (high - low < 8.5 && !(low < 0 && y > 1)) continue
      const base = min(y - 2, low - 3)
      cliff(x, z, base, y + random() * 3.7, r, y > low + 2)
      if (low < 1.1) {
        const a = random() * PI * 2
        part(rock, x + r * cos(a), -0.96, z + r * sin(a), r, 2 + r * 0.5, r * 0.8, tone(), a, 0.26, 0.14)
      }
    }
  // Outer ridge is set back to keep the blades in silhouette from the start.
  for (let i = 0; i < 58; i++) {
    const t = i * 2.399,
      g = 73 + random() * 48
    const x = 3200 + cos(t) * (560 + random() * 256),
      z = sin(t) * (430 + random() * 277)
    const h = 17 + random() * 71
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4,
        q = g * random(),
        r = 24 + random() * 41
      const cx = x + q * sin(a),
        cz = z + q * cos(a)
      const y = h * (1 - (q / g) * 0.55)
      if (abs(cx - 3200) < 466 && abs(cz) < 325) continue
      part(crest, cx, -8, cz, r * 1.64, y, r * 1.52, 0x70928f, a, 0.1, 0.21, grass, 980)
      part(
        crest,
        cx,
        y * 0.37 - 14,
        cz,
        r * 1.36,
        y * 0.76,
        r * 1.38,
        j % 2 ? 0x459461 : 0x69a847,
        a,
        0,
        0.24,
        grass,
        980,
      )
    }
  }
  for (const [u, v, r, h] of [
    [497, 667, 24, 14],
    [380, 380, 11, 4],
    [514, 75, 16, 9],
    [490, 535, 19, 7],
    [489, 730, 41, 16],
    [327, 761, 32, 12],
    [545, -50, 31, 15],
    [510, 420, 9, 4],
    [640, 238, 12, 5],
  ]) {
    for (let i = 0; i < 9; i++) {
      const theta = i * 2.4
      const x = X(u) + r * 0.56 * sin(theta),
        z = Z(v) + r * 0.46 * cos(theta)
      if (land.near(x, z) > r * 1.03 + 3) cliff(x, z, -5, h * (0.3 + random() * 0.7), r * 0.63)
    }
  }
  // Western gorge, ledges and hanging creepers. Its aqueduct spans the road
  // rather than merely sitting at the end of a straight.
  for (let s = 1184; s < 1374; s += 4.1) {
    for (const k of [-1, 1]) {
      const p = deck(main, s),
        r = 3.5 + random() * 4.5
      const t = max(0, 1 - abs(s - 1265) / 96)
      const [x, y, z] = offset(p, k * (11.1 + r + random() * 3.5))
      if (land.near(x, z) < r + 1.15) continue
      const top = y + 1 + t * (18 + random() * 22)
      cliff(x, z, y - 12, top, r, true, k * 0.025)
      if (random() < 0.52) {
        const [vx, , vz] = offset(p, k * (14.64 + random()))
        leaf(vx, top - 0.25, vz, 2.73, 0x597e24)
        vine(vx, top, vz, 4 + random() * 10)
      }
      const [sx, sy, sz] = offset(p, k * (11.67 + random()))
      part(rock, sx, sy + 0.27, sz, 1.46, 0.67 + random() * 1.36, 1.59, tone(), random() * 6, 0.1, 0.35)
      if (random() < 0.59) bush(sx, sy + 0.48, sz, 1.28, 0xff4824)
    }
  }
  // A real roof between the portal arches. The spillway is just outside
  // the open windows on B. D's upper terrace follows the winding gallery.
  for (const r of [b, d]) {
    const cavern = r === b
    const from = cavern ? 26 : 50,
      end = cavern ? 59 : 136
    for (let s = from; s < end; s += 2) {
      const p = deck(r, s)
      const w = cavern ? 14 : 15.35,
        h = cavern ? 7.87 : 7.67
      const [x, y, z] = offset(p, 0, h)
      box(x, y, z, w, 1.19, 3.1, 0xb04c2d, p.yaw, 0, 0, kit.brick)
      box(x, y + 0.7, z, w + 0.41, 0.32, 3.1, 0xffeec9, p.yaw)
      if (s % 4 === 2) {
        for (const sign of [-1, 1]) {
          const [u, , v] = offset(p, sign * (w / 2 - 0.89))
          if (cavern) {
            if (sign < 0 && s >= 34 && s <= 50) continue
            const [sx, , sz] = offset(p, sign * 8.84)
            cliff(sx, sz, p.y - 9, y + random() * 4.91, 2.52)
          } else bush(u, y + 0.72, v, 1.21, sign > 0 ? 0xf62f86 : 0xff6931)
        }
        if (s % 8 === 2) {
          beam([x, y - 1, z], [x, y - 1.71, z], 0.077, 0x754121)
          part(bulb, x, y - 1.87, z, 0.29, 0.43, 0.29, 0xffda63)
        }
      }
    }
  }
  function spill(u, v, top, yaw, w, run = 6, base = 0.12) {
    const x = X(u),
      z = Z(v)
    const si = sin(yaw),
      co = cos(yaw)
    for (let i = -3; i <= 3; i++) {
      const side = i * w * 0.2,
        r = w * 0.25 + 1.3
      const cx = x + side * co - si * r,
        cz = z - side * si - co * r
      if (land.near(cx, cz) > r)
        cliff(cx, cz, -3, top + random() * 3.8 - (abs(i) < 3 ? 2.6 : 0), r, true)
    }
    const [ex, , ez] = water.fall(x, z, top, base, w, run, yaw)
    for (let i = 0; i < 39; i++) {
      const side = (random() - 0.5) * w * 1.28,
        face = random() * 3,
        r = 0.4 + random() * 0.96
      part(
        rock,
        ex + side * co + face * si,
        base - 0.12,
        ez - side * si + face * co,
        r,
        r * 0.53,
        r,
        0xd3fbff,
        random() * 5,
      )
    }
  }
  spill(434, 310, 30, 1.18, 20, 11)
  spill(443, 337, 14, 1.08, 11, 6)
  spill(502, 208, 34, 1.85, 14, 13.5)
  spill(201, 403, 32, 0.02, 31, 7.3)
  spill(200, 474, 21, 2.94, 17, 5.3)
  spill(539, 18, 11, 0, 10, 3)
  // The entry to the rock passage lies beside the curtain, clear of the
  // trajectory itself. Crossing it at road height keeps the next bend readable.
  water.fall(X(304.4), Z(577), 21, 5.3, 24, 2.9, -PI / 2)
  for (let i = 0; i < 17; i++) {
    const x = X(310 + random() * 13),
      z = Z(558 + i * 2)
    cliff(x, z, 15.2, 19.5 + random() * 3, 4)
  }
  // The bridge itself is omitted from the grading pass. Buttress the
  // revealed cut faces explicitly below the deck without filling the channel.
  for (const [u, out] of [
    [459, 1],
    [658, -1],
  ])
    for (let i = -7; i <= 7; i++) {
      const x = X(u + out * (6 + random() * 9)),
        z = Z(268 + i * 5.1)
      const tall = abs(i) > 4
      const top = (tall ? 30.63 : 20.31) + random() * 3
      cliff(x, z, -4, top, 4.91 + random() * 2.26, tall)
      cliff(x + out * 6.9, z, -3, top * (0.14 + random() * 0.38), 3.6 + random() * 3.21, true)
    }
  // Centre both weirs on the 32 m gap. The sheets clear the bank and
  // reach the level of the pool below the south take-off.
  for (const sign of [-1, 1]) {
    const x = X(1014) + sign * 19,
      z = Z(219)
    box(x, 13.85, z, 7.3, 27, 45, 0xbd583a, 0, 0, 0, kit.brick)
    box(x, 27.6, z, 8.33, 0.76, 47, 0xffe4bd)
    water.fall(x - sign * 4.1, z, 27.94, 0.12, 31, 6.8, (-sign * PI) / 2)
  }
}
