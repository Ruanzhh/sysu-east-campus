import { T, paintedTexture } from './engine.js'
import { deck, widthAt, leftAt, gapAt, clamp, mix } from './skyTrack.js'
import { windX as X, windZ as Z, windU as U, windV as V, windUnit } from './windCircuit.js'
import { bridge, pier } from './windRoad.js'

const { min, max, abs, sin, cos, hypot, floor, round } = Math
const smooth = (t) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t))
const west = [
  [0, 448],
  [74, 424],
  [155, 507],
  [235, 493],
  [288, 446],
  [348, 347],
  [416, 330],
  [474, 406],
  [528, 390],
  [581, 345],
  [635, 323],
  [740, 249],
]
const east = [
  [0, 686],
  [82, 643],
  [135, 629],
  [227, 664],
  [307, 653],
  [379, 704],
  [478, 713],
  [550, 652],
  [686, 650],
  [745, 720],
]
function bank(rows, v) {
  for (let i = 1; i < rows.length; i++) {
    const [a, x] = rows[i - 1],
      [b, y] = rows[i]
    if (v < b) return mix(x, y, smooth((v - a) / (b - a)))
  }
  return rows.at(-1)[1]
}

// A single height field shared by both waterfronts. The crossing is deliberately
// absent from the grading pass — it has 34 metres of open air below it.
export function windTerrain(root, routes, random) {
  const W = 617,
    H = 429,
    size = W * H,
    step = 2 * windUnit
  const ix = (x) => (U(x) + 76) / 2,
    iz = (z) => (V(z) + 72) / 2
  const index = (i, j) => clamp(round(i), 0, W - 1) + clamp(round(j), 0, H - 1) * W
  const proximity = new Float32Array(size).fill(60)
  const edge = new Float32Array(size).fill(60)
  const roadY = new Float32Array(size)
  const cap = new Float32Array(size).fill(150)
  const height = new Float32Array(size)
  for (const r of routes)
    for (let d = 0; d < r.length; d += 1.28) {
      const p = deck(r, d),
        x = ix(p.x),
        z = iz(p.z),
        c = cos(p.yaw),
        s = sin(p.yaw)
      const span = !gapAt(r, d) && !bridge(r, d) && !pier(r, d)
      const range = span ? 30 : 13
      const l = leftAt(r, d),
        w = widthAt(r, d)
      const ramp = r.jumps.find((j) => d > j.s - j.run && d <= j.s)
      const base = p.y - (ramp ? ramp.lift * ((d - ramp.s + ramp.run) / ramp.run) ** 2 : 0)
      for (let j = floor(z) - range; j <= z + range; j++)
        for (let i = floor(x) - range; i <= x + range; i++) {
          const k = i + j * W,
            dx = (i - x) * step,
            dz = (j - z) * step
          const across = dx * c - dz * s
          const dist = Math.sqrt(dx * dx + dz * dz) - (across >= 0 ? l : w)
          if (dist < proximity[k]) proximity[k] = dist
          const surface = base + clamp(across, -w, l) * p.bank
          // The bank can run under a pier but must never poke through the planks.
          // Include neighbouring vertices so both triangles meet the clearance.
          if (dist < 2.4 && abs(dx * s + dz * c) < 2.5) cap[k] = min(cap[k], surface - 0.24)
          if (!span) continue
          if (dist < edge[k]) {
            edge[k] = dist
            roadY[k] = surface
          }
        }
    }
  for (let j = 0; j < H; j++) {
    const v = 2 * j - 72,
      lo = bank(west, v),
      hi = bank(east, v)
    for (let i = 0; i < W; i++) {
      const k = i + j * W,
        u = 2 * i - 76
      const ripple =
        sin(u * 0.061 + v * 0.04) * 1.7 + cos(v * 0.069 - u * 0.027) * 1.76 + sin(v * 0.18) * 0.52
      const outline = min(max(lo - u, u - hi), u + 6, v + 8, 1090 - u, 715 - v) + 3 * ripple
      const western = u < 535
      let y = western ? 47 - smooth((v - 192) / 398) * 40 : 27 + 4 * sin(u * 0.018 + v * 0.021)
      y += ripple * 1.21 + 3 * cos(v * 0.028 + u * 0.025)
      if (western) {
        // Soft shoulders on the wind farm, hard basalt around the cut.
        y += 10 * smooth(1 - hypot(u - 153, v - 107) / 90)
        y += 13 * smooth(1 - hypot(u - 233, v - 270) / 115)
        y += 23 * smooth(1 - hypot((u - 163) * 0.65, v - 353) / 53)
        y -= 20 * smooth(1 - hypot(u - 332, v - 213) / 44)
        y -= 13 * smooth(1 - hypot(u - 211, v - 61) / 29)
        y *= 1 - smooth((v - 430) / 114) * smooth((u - 316) / 78)
      } else {
        y -= 17 * smooth((178 - v) / 96) * smooth((914 - u) / 229)
        y = mix(y, 31.84, smooth(min(u - 630, 866 - u, v - 158, 277 - v) / 24))
        y = mix(y, 20.66, smooth(min(u - 776, 961 - u, v - 420, 661 - v) / 50))
        y += 9 * smooth(1 - hypot(u - 1041, v - 52) / 75)
        y -= 33 * smooth(1 - hypot(u - 1014, v - 220) / 37)
      }
      const inlet = hypot((u - 203) * 0.88, (v - 467) * 0.48) - 32
      let cliff = min(outline, inlet)
      if (v > 467 && u < 297) cliff = min(cliff, abs(u - 199 - 0.29 * (v - 467)) - 20)
      let raw = mix(-5, y, smooth((cliff + 4) / 19))
      const dist = edge[k]
      // A water garden under the fifth leap, clear of the takeoff and landing.
      const pool = Math.min(17.8 - abs(u - 1014) * windUnit, 17.2 - abs(v - 219) * windUnit)
      if (pool > 0) raw = mix(raw, -4, smooth(pool / 2.7))
      // Near a corner give the whole lane its bank, then soften into the meadow.
      const apron = roadY[k] - 0.35 + min(2.1, max(0, dist) * 0.09)
      raw = mix(apron, raw, smooth((dist - 1.8) / (cliff < 16 ? 12 : 32)))
      if (pool > 1) raw = mix(raw, -4, smooth((pool - 1) / 2.8))
      if (u > 647 && u < 799 && abs(v - 211) < 31) raw = min(raw, 31.65)
      if (u > 841 && u < 903 && v > 486 && v < 544 && dist > 1.8)
        raw = mix(raw, min(raw, 20.82), smooth((dist - 1.8) / 4))
      height[k] = min(raw, cap[k])
    }
  }
  // Smooth only outside the kerbs. The last clamp also protects the apex
  // where adjacent arcs have quite different crossfalls.
  const temp = new Float32Array(size)
  for (let pass = 0; pass < 4; pass++) {
    temp.set(height)
    for (let k = W; k < size - W; k++)
      if (edge[k] > 0)
        height[k] = min(
          cap[k],
          0.32 * temp[k] + 0.17 * (temp[k - 1] + temp[k + 1] + temp[k - W] + temp[k + W]),
        )
  }
  const at = (x, z) => height[index(ix(x), iz(z))]
  const near = (x, z) => proximity[index(ix(x), iz(z))]
  const map = paintedTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#f4f5e3'
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 26000; i++) {
      ctx.fillStyle = i % 2 ? '#80948034' : '#6261462b'
      ctx.fillRect(random() * 512, random() * 512, random() * 3 + 0.7, 0.6 + random() * 3)
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  const material = new T.MeshLambertMaterial({ map, vertexColors: true })
  const grass = new T.Color(),
    stone = new T.Color()
  const chunk = 72
  for (let top = 0; top < H - 1; top += chunk)
    for (let left = 0; left < W - 1; left += chunk) {
      const w = min(W - 1 - left, chunk),
        h = min(H - 1 - top, chunk)
      const g = new T.PlaneGeometry(step * w, step * h, w, h)
      g.rotateX(-Math.PI / 2)
      const { position, uv } = g.attributes
      const colours = new Float32Array(position.count * 3)
      let exposed = false
      for (let j = 0, n = 0; j <= h; j++)
        for (let i = 0; i <= w; i++, n++) {
          const a = i + left,
            b = j + top,
            k = a + b * W,
            y = height[k]
          position.setY(n, y)
          if (y > -0.6) exposed = true
          uv.setXY(n, a / 9, b / 9)
          const dx = height[index(a + 1, b)] - height[index(a - 1, b)],
            dz = height[index(a, b + 1)] - height[index(a, b - 1)]
          const slope = hypot(dx, dz) / (2 * step)
          const patch =
            0.5 + 0.21 * sin(a * 0.23 + b * 0.086) + 0.18 * cos(b * 0.36 - a * 0.13) + 0.11 * random()
          const rocky = smooth((slope - 0.43) / 0.74)
          const lush = smooth(y / 38) * 0.44 + patch * 0.54
          grass.setHex(0x55ae4e).lerp(stone.setHex(0xc4de46), lush)
          if (y < 1.5) grass.lerp(stone.setHex(0xf5d490), smooth(1 - y / 1.5))
          stone.setHex(0x697788).multiplyScalar(0.6 + 0.64 * patch + 0.18 * random())
          grass.lerp(stone, rocky).multiplyScalar(0.88 + random() * 0.19)
          grass.toArray(colours, n * 3)
        }
      if (!exposed) continue
      g.setAttribute('color', new T.BufferAttribute(colours, 3))
      g.computeVertexNormals()
      const mesh = new T.Mesh(g, material)
      mesh.position.set(X(2 * left - 76 + w), 0, Z(2 * top - 72 + h))
      mesh.receiveShadow = mesh.castShadow = true
      root.add(mesh)
    }
  const coast = new T.DataTexture(
    Uint8Array.from(height, (y) => clamp((y + 5) * 42, 0, 255)),
    W,
    H,
    T.RedFormat,
  )
  coast.magFilter = coast.minFilter = T.LinearFilter
  coast.needsUpdate = true
  const bounds = new T.Vector4(X(-77), Z(-73), step * W, step * H)
  return { at, near, coast, bounds }
}
