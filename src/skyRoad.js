import { T, cube, sign, paintedTexture, grade } from './engine.js'
import { deck, offset, gapAt, widthAt, leftAt, splitLane, insideLine } from './skyTrack.js'
import { windRoad } from './windRoad.js'

const ink = 0x12253c,
  slate = 0x314566,
  pearl = 0xf4fcff,
  orange = 0xff5529,
  gold = 0xffd43b,
  mint = 0x36f6d8,
  ice = 0x43d7ff,
  pink = 0xff479a
const { sin, cos, PI, abs, min, floor } = Math

// Unlit lane markings keep their colour even when they pass under a gantry.
// Bake a short run of triangles at a time for frustum culling along bends.
function strip(root, material) {
  const xyz = [],
    rgb = [],
    uv = [],
    indices = [],
    color = new T.Color()
  function quad(a, b, c, d, tint, v = 0, w = 1) {
    const i = xyz.length / 3
    xyz.push(...a, ...b, ...c, ...d)
    color.setHex(tint)
    for (let n = 0; n < 4; n++) rgb.push(color.r, color.g, color.b)
    if (material.map) uv.push(0, v, 0, w, 1, w, 1, v)
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  function flush() {
    if (!indices.length) return
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    if (uv.length) geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(indices)
    if (material.map) geo.computeVertexNormals()
    geo.computeBoundingSphere()
    const mesh = new T.Mesh(geo, material)
    mesh.receiveShadow = !!material.map
    root.add(mesh)
    xyz.length = rgb.length = uv.length = indices.length = 0
  }
  return { quad, flush }
}
function tarmac() {
  const map = paintedTexture(512, 512, (ctx) => {
    let n = 777
    const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647
    const buf = ctx.createImageData(512, 512)
    for (let x = 0; x < 512; x++) {
      const tire = 4 * cos((x * PI) / 32) + 4 * cos((x * PI) / 16) + rnd() * 6
      for (let y = 0; y < 512; y++) {
        const i = 4 * (x + y * 512),
          k = 216 + 32 * rnd() + tire
        buf.data[i] = buf.data[i + 1] = buf.data[i + 2] = k
        buf.data[i + 3] = 255
      }
    }
    ctx.putImageData(buf, 0, 0)
    ctx.fillStyle = 'rgba(0,0,0,0.1)'
    ctx.fillRect(0, 0, 512, 2)
    for (let i = 0; i < 24; i++) ctx.fillRect(floor(rnd() * 512), rnd() * 512, 1, rnd() * 115)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide })
}

// Local X is the driver's left. A flat patch or sign can be specified in
// metres in the same banked frame as the actual road and the tyre contacts.
function at(p, x, h, z = 0) {
  const a = offset(p, x, h)
  a[0] += z * sin(p.yaw)
  a[2] += z * cos(p.yaw)
  return a
}
export function buildSkyRoad(root, { routes, gates, lapLength }) {
  const main = routes[0]
  const street = !!main.street || !!main.wind
  const river = !!main.bends && !street
  const paint = strip(root, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true }))
  const surface = strip(root, tarmac())
  const { quad } = paint,
    boxes = []
  const wind =
    main.wind && windRoad(root, routes, { block, pole, board, band, chevron, at, strip, paint })
  function block(p, x, y, z, w, h, d, tint, tilt = 0) {
    const m = new T.Object3D()
    m.position.set(...at(p, x, y, z))
    m.rotation.set(0, p.yaw, tilt, 'YXZ')
    m.scale.set(w, h, d)
    m.updateMatrix()
    boxes.push([m.matrix, tint])
  }
  function pole(a, b, r, tint) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b)
    const m = new T.Object3D()
    m.position.lerpVectors(start, end, 0.5)
    m.scale.set(r, start.distanceTo(end), r)
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize())
    m.updateMatrix()
    boxes.push([m.matrix, tint])
  }
  function board(p, x, h, w, height, text, bg = '#10223a', fg = '#fff', rot = 0) {
    const panel = sign(text, ...at(p, x, h, -0.59), w, height, p.yaw + PI + rot, bg, fg, root)
    panel.renderOrder = 1
    return panel
  }
  function band(r, d, e, x1, x2, h, color) {
    const a = deck(r, d),
      b = deck(r, e)
    quad(offset(a, x1, h), offset(b, x1, h), offset(b, x2, h), offset(a, x2, h), color)
  }
  function chevron(r, d, x, half, tint, h = 0.065, rise = 1.15) {
    const near = deck(r, d),
      mid = deck(r, d + 1),
      tip = deck(r, d + rise + 1),
      front = deck(r, d + rise)
    for (const side of [-1, 1])
      quad(
        offset(near, x + half * side, h),
        offset(mid, x + half * side, h),
        offset(tip, x, h),
        offset(front, x, h),
        tint,
      )
  }
  function road(r) {
    const accent = r.id ? pink : river ? 0xffb23d : street ? 0x14836f : mint
    const samples = [0, r.length]
    for (let i = 1; i * 1.5 < r.length; i++) samples.push(i * 1.5)
    for (const j of r.jumps) samples.push(j.s - j.run, j.s, j.s + j.gap)
    for (const pad of r.pads) samples.push(pad.s, pad.s + pad.length)
    if (!r.id) for (const path of routes.slice(1)) samples.push(path.entry, path.exit)
    samples.sort((a, b) => a - b)
    let next = 108
    for (let i = 1; i < samples.length; i++) {
      const d = samples[i - 1],
        e = samples[i],
        m = (d + e) / 2
      if (gapAt(r, m) || e - d < 0.001) continue
      const a = deck(r, d),
        b = deck(r, e)
      const ramp = r.jumps.some((j) => m > j.s - j.run && m < j.s)
      const pad = r.pads.find((p) => m > p.s && m < p.s + p.length)
      const fork = !r.id && routes.some((v) => v.id && m >= v.entry && m < v.exit)
      // The edge at a split has different widths before and after the gate.
      const l = leftAt(r, d, fork),
        u = leftAt(r, e, fork)
      const w = widthAt(r, d, fork),
        v = widthAt(r, e, fork)
      const timber = wind && wind.pier(r, m)
      const ground = timber ? wind.wood : surface
      ground.quad(
        offset(a, -w),
        offset(b, -v),
        offset(b, u),
        offset(a, l),
        wind
          ? wind.colour(r, m, ramp, timber)
          : ramp
            ? 0x726461
            : street
              ? streetColour(r, m)
              : r.id
                ? 0x795c84
                : river
                  ? 0x404361
                  : 0x576680,
        d / 15,
        e / 15,
      )
      const mark = (x, t, y, k, h, color) =>
        quad(offset(a, x, h), offset(b, t, h), offset(b, k, h), offset(a, y, h), color)
      for (const side of [-1, 1]) {
        const s = side < 0 ? -w : l,
          t = side < 0 ? -v : u
        const line = (x, y, h, color) =>
          mark(s - side * x, t - side * x, s - side * y, t - side * y, h, color)
        const curb = floor(m / 3) % 2
        if (wind) {
          wind.edge(r, m, a, b, s, t, side, line, ramp, timber)
          if (
            side === 1 &&
            !r.id &&
            !ramp &&
            !pad &&
            !fork &&
            !timber &&
            abs(a.curve) < 0.006 &&
            floor(m / 4.5) % 2
          )
            mark(-0.083, -0.083, 0.083, 0.083, 0.022, 0xfff5dd)
          continue
        }
        if (street) {
          // Temporary paint and low kerbs keep the original footways,
          // cross streets and riverbanks visible all the way round.
          const hue = r.id ? pink : ramp ? gold : 0x138872
          const warning = Math.abs(a.curve) > 0.012 && a.curve * side < 0
          line(0.05, 0.32, 0.022, pearl)
          line(0.32, 0.42, 0.023, hue)
          if (warning || ramp || r.id) line(0.46, 0.88, 0.024, curb ? pearl : warning ? orange : hue)
          const raised = a.y - grade(a.z, a.x) > 1.2
          const kerb = warning || ramp ? 0.4 : 0.16
          const wall = (h1, h2, c) =>
            quad(offset(a, s, h1), offset(b, t, h1), offset(b, t, h2), offset(a, s, h2), c)
          wall(raised ? -0.62 : -0.2, kerb, curb ? pearl : warning ? orange : hue)
          if (raised) {
            wall(0.68, 0.78, pearl)
            wall(0.96, 1.05, r.id ? pink : 0x248577)
            line(0, -0.24, 1.05, pearl)
          }
          line(0, -0.27, kerb, curb ? pearl : warning ? orange : hue)
          if (ramp) line(1, 1.28, 0.033, gold)
          if (
            !r.id &&
            !pad &&
            !ramp &&
            !fork &&
            side > 0 &&
            Math.abs(a.curve) < 0.005 &&
            floor(m / 4) % 2
          )
            mark(-0.078, -0.078, 0.078, 0.078, 0.023, 0xffedb3)
          continue
        }
        line(0.12, 0.78, 0.024, curb ? pearl : r.id ? pink : orange)
        line(0.82, 0.94, 0.026, pearl)
        line(0.94, 1.23, 0.022, r.id ? 0x502f5a : 0x344462)
        const wall = (y1, y2, color) =>
          quad(offset(a, s, y1), offset(b, t, y1), offset(b, t, y2), offset(a, s, y2), color)
        wall(-1.46, 0.34, slate)
        wall(0.34, 0.46, ramp ? gold : accent)
        wall(0.96, 1.06, pearl)
        line(0, -0.23, 1.06, slate)
        if (abs(a.curve) > 0.006 && a.curve * side < 0 && floor(m / 3) % 2 === 0) {
          const v0 = offset(a, s - side * 0.04, 0.19),
            v1 = offset(a, s - side * 0.04, 0.81),
            middle = deck(r, m)
          const left = offset(middle, (s + t) * 0.5 - side * 0.04, 0.19),
            right = offset(middle, (s + t) * 0.5 - side * 0.04, 0.81)
          quad(
            v0,
            left,
            offset(b, t - side * 0.04, 0.5),
            offset(middle, (s + t) * 0.5 - side * 0.04, 0.5),
            gold,
          )
          quad(
            v1,
            right,
            offset(b, t - side * 0.04, 0.5),
            offset(middle, (s + t) * 0.5 - side * 0.04, 0.5),
            gold,
          )
        }
        if (
          !r.id &&
          !ramp &&
          !pad &&
          !(river && abs(a.curve) > 0.006) &&
          floor(m / 4.5) % 2 &&
          abs(s) > 5.2 &&
          abs(t) > 5.2
        )
          mark(3.6 * side, 3.6 * side, 3.74 * side, 3.74 * side, 0.024, 0xbccfe2)
        if (ramp) line(1.35, 1.69, 0.031, gold)
      }
      if (pad) {
        const { x, half } = pad
        const span = min(half, min(w + x, l - x) - 0.88)
        mark(x - span, x - span, x + span, x + span, 0.042, 0x008ad9)
        for (const side of [-1, 1])
          mark(
            x + side * span,
            x + side * span,
            x + side * (span - 0.33),
            x + side * (span - 0.33),
            0.055,
            0x47ffff,
          )
      }
      if (m >= next) {
        surface.flush()
        wind?.wood.flush()
        paint.flush()
        next += 108
      }
    }
    surface.flush()
    wind?.wood.flush()
    paint.flush()
    for (let s = 2; s < r.length - 2; s += 6) {
      if (gapAt(r, s)) continue
      const p = deck(r, s)
      for (const k of [-1, 1]) {
        const out = k * (k > 0 ? leftAt(r, s) : widthAt(r, s))
        if (wind) {
          wind.post(r, s, p, out, k)
          continue
        }
        if (street) {
          const height = p.y - grade(p.z, p.x)
          if (height > 1.2) block(p, out + k * 0.12, 0.52, 0, 0.15, 1.1, 0.14, slate)
          if (k === 1 && height > 1.4 && (s - 2) % 24 === 0) {
            const wide = min(widthAt(r, s), leftAt(r, s))
            block(p, 0, -height / 2, 0, 1.3, height, 1.6, 0xc58161)
            block(p, 0, -0.66, 0, 2 * wide, 0.55, 1.75, 0xf9e3c6, Math.atan(p.bank))
            for (const sign of [-1, 1])
              pole(at(p, 0, -min(height, 6)), at(p, wide * 0.84 * sign, -0.77), 0.68, 0xd6bea2)
          }
          if ((s - 2) % 18 === 0 && abs(out) > 4.8) {
            const x = out + k * 0.22
            block(p, x, 0.37, 0, 0.18, 0.78, 0.18, accent)
            block(p, x, 0.61, 0, 0.195, 0.14, 0.195, pearl)
          }
          continue
        }
        block(p, out + k * 0.16, 0.26, 0, 0.36, 2.22, 0.29, slate)
        if ((s - 2) % 24 === 0 && abs(out) > 4.6) {
          block(p, out + k * 0.24, 1.74, 0, 0.34, 1.16, 0.38, ink)
          block(p, out + k * 0.24, 2.05, -0.05, 0.36, 0.41, 0.43, accent)
          block(p, out + k * 0.24, 2.36, 0, 0.42, 0.11, 0.42, pearl)
        }
      }
      // Leave the road beneath the upper deck clear of columns.
      if (!street && (s - 2) % 48 === 0 && (!r.overpass || abs(s - r.overpass.end - 9) > 26)) {
        const w = r.id ? 4.3 : 7.3
        const height = p.y - grade(p.z, p.x)
        block(p, 0, -height / 2 - 0.6, 0, 2.15, height, 2.5, 0xba8d72)
        for (const side of [-1, 1])
          pole(at(p, 0, -min(10, height), 0), at(p, side * w, -1.7), 1.32, 0x9eb6c5)
        block(p, 0, -1.6, 0, w * 2, 0.8, 2.9, slate, Math.atan(p.bank))
      }
    }
    for (const pad of r.pads) {
      const { s, x, half } = pad,
        w = min(half, min(widthAt(r, s) + x, leftAt(r, s) - x) - 0.9)
      const n = w > 6 ? 3 : 1
      for (let i = 0; i < n; i++) {
        const lane = x + ((i - (n - 1) / 2) * 2 * w) / n
        for (let j = 0; j < 3; j++)
          chevron(r, s + 0.6 + j * 2.85, lane, w / n - 0.55, j === 1 ? pearl : 0x61fffe, 0.076, 1.48)
      }
      band(r, s, s + 0.3, x - w, x + w, 0.08, ice)
      band(r, s + 9.65, s + 10, x - w, x + w, 0.08, ice)
      paint.flush()
    }
    for (const j of r.jumps) {
      const lip = deck(r, j.s)
      if (wind) {
        wind.jump(r, j, lip)
        continue
      }
      for (let d = j.s - 25; d < j.s - 4; d += 6) chevron(r, d, 0, r.width - 2.3, gold, 0.1, 2.1)
      for (const k of [-1, 1]) {
        block(lip, k * r.width, 3, 0, 0.48, 7.2, 0.6, ink)
        for (let i = 0; i < 5; i++)
          block(lip, k * r.width, 1.2 + i * 1.2, -0.1, 0.55, 0.59, 0.58, i % 2 ? pearl : gold)
        const landing = deck(r, j.s + j.gap)
        block(landing, k * (r.width + 0.42), 4, 0, 0.42, 9, 0.46, ink)
        block(landing, k * (r.width + 0.42), 7.1, 0, 0.59, 2.6, 0.6, mint)
      }
      band(r, j.s - 0.9, j.s, -r.width, r.width, 0.046, gold)
      band(r, j.s + j.gap, j.s + j.gap + 0.9, -r.width, r.width, 0.046, mint)
      if (street) {
        const landing = deck(r, j.s + j.gap)
        quad(
          offset(lip, -r.width),
          offset(lip, r.width),
          offset(lip, r.width, -j.lift),
          offset(lip, -r.width, -j.lift),
          slate,
        )
        for (const k of [-1, 1]) {
          const x = k * (r.width + 0.55)
          block(landing, x, 2, 0, 0.85, 4, 0.77, 0x167463)
          board(landing, x, 2.5, 0.81, 2.64, '▼', '#097261', '#fff9da')
        }
        continue
      }
      // Keep rings over open water. The return hairpin sweeps across
      // the far side of 凌波桥, leaving room for just the take-off ring.
      const rings = river && r.id ? [0.38] : [0.28, 0.76]
      for (const [i, fraction] of rings.entries()) {
        const p = deck(r, j.s + j.gap * fraction)
        p.y = lip.y + 6.1 + i * 3.2
        p.bank = 0
        const radius = r.id ? 10.4 : 14.3
        const point = (a, r, z) => at(p, r * cos(a), r * sin(a) * 0.81, z)
        for (let k = 0; k < 48; k++) {
          const a = (k * PI) / 24,
            b = ((k + 1) * PI) / 24
          const color = k % 6 === 0 ? pearl : i ? mint : gold
          quad(
            point(a, radius, 0),
            point(b, radius, 0),
            point(b, radius + 0.81, 0),
            point(a, radius + 0.81, 0),
            color,
          )
          quad(
            point(a, radius, 0),
            point(b, radius, 0),
            point(b, radius, 1.1),
            point(a, radius, 1.1),
            ink,
          )
          quad(
            point(a, radius + 0.82, 0),
            point(b, radius + 0.82, 0),
            point(b, radius + 0.82, 1.1),
            point(a, radius + 0.82, 1.1),
            slate,
          )
          if (k % 6 < 4)
            quad(
              point(a, radius + 1.23, 0),
              point(b, radius + 1.23, 0),
              point(b, radius + 1.4, 0),
              point(a, radius + 1.4, 0),
              color,
            )
        }
      }
      paint.flush()
    }
  }

  // Vary the surface where the lap leaves a local road for paving, an
  // athletics lane or the narrower river walk. Keep sight lines open.
  function streetColour(r, d) {
    if (r.id) return 0x91656e
    const m = r.marks
    if ((d > m[1] - 22 && d < m[2] + 18) || (d > m[3] - 18 && d < m[4] + 18)) return 0xb9a489
    if (d > m[10] && d < m[14]) return 0xa55c48
    if (d > m[18] && d < m[20]) return 0x8d7660
    if (d > m[22] && d < m[26]) return 0x597b78
    if (d > m[20] && d < m[27]) return 0x7c8275
    return 0x616b72
  }
  function streetCorner(b, i) {
    const { start, end, apex, release, turnIn, sign } = b
    const w = main.width
    const pre = deck(main, start - min(24, (start - (main.bends[i - 1]?.end || 0)) * 0.42))
    const x = -sign * (w + 0.43)
    // Keep a main-road turn sign on the main side of a fork.
    const fork = main.branches.find((r) => r.entry < start && start - r.entry < 45)
    const signX = fork ? -(fork.side ?? 1) * (w + 0.43) : x
    const landmark = gates.find((g) => abs(g.s - apex) < 1)
    const title = landmark?.name || (b === main.apron ? '广场内切' : '')
    const span = title ? 5.58 : 2.54
    block(pre, signX, 1.4, 0, 0.16, 3, 0.16, slate)
    block(pre, signX, 2.69, 0, span, 1.46, 0.22, 0xe5deca)
    board(
      pre,
      signX,
      2.69,
      span - 0.11,
      1.32,
      sign > 0 ? '◀ ' + (title || '左') : (title || '右') + ' ▶',
      '#0d6554',
    )
    for (let d = turnIn; d <= turnIn + 6; d += 3)
      for (const k of [-1, 1]) {
        const w = k < 0 ? widthAt(main, d) : leftAt(main, d)
        if (w > 3) band(main, d, d + 0.55, k * 2.28, k * min(w - 0.6, 5.45), 0.048, orange)
      }
    if (b === main.apron) {
      // The arc begins on the original paving. Stagger the arrows into
      // the tight line so the downhill pad can be spotted before turning.
      for (let j = 0; j < 6; j++) {
        const d = start - 9 + j * 6
        chevron(main, d, 2.76 + j * 0.66, 1.28, 0x19dcf0, 0.086, 1.56)
      }
    }
    for (let d = start; d < end; d += 2) {
      const e = min(d + 2, end)
      if (abs(d - apex) < 10)
        band(main, d, e, sign * insideLine, sign * (insideLine + 0.38), 0.056, gold)
      if (Math.round((d - start) / 2) % 4 === 1) {
        const p = deck(main, d)
        block(p, x, 0.89, 0, 0.19, 1.76, 0.19, 0x354649)
        const edge = -sign * (w + 0.18)
        for (const k of [-1, 1]) {
          const a = at(p, edge, 1.26 + k * 0.51, -1),
            u = at(p, edge, 1.26, 0)
          pole(a, u, 0.32, d > release ? mint : 0xff742f)
        }
      }
    }
    for (let d = release; d < end - 1; d += 3.8) chevron(main, d, 0, 1.3, mint, 0.088, 1.04)
    paint.flush()
  }
  function streetGates() {
    // The library fills the opening straight. No overhead truss between
    // the starting grid and the facade. Put flags along the grass instead.
    for (const k of [-1, 1]) {
      const x = k * (main.width + 0.8)
      for (let j = 0; j < 4; j++) {
        const p = deck(main, 3 + j * 25)
        const green = j % 2 === 0
        block(p, x, 2.82, 0, 0.13, 5.84, 0.13, 0xf3ebd3)
        const u = x + k * 0.61
        block(p, u, 3.9, 0, 1.15, 3.5, 0.08, green ? 0x007660 : 0xdd4c31)
        board(
          p,
          u,
          3.9,
          1.18,
          3.48,
          (ctx) => {
            const { width: w, height: h } = ctx.canvas
            ctx.fillStyle = '#fff7de'
            ctx.font = '900 ' + floor(w * 0.62) + 'px sans-serif'
            for (const [i, c] of [...(green ? '东校飞车' : '校园街赛')].entries())
              ctx.fillText(c, w * 0.5, h * (0.2 + i * 0.205))
          },
          green ? '#007660' : '#dd4c31',
        )
      }
    }
    for (const [i, g] of gates.entries()) {
      if (!i || main.bends.some((b) => abs(b.apex - g.s) < 1)) continue
      const d = g.s - 30,
        p = deck(main, d)
      const x = main.width + 1.3
      block(p, x, 1.34, 0, 0.18, 3, 0.18, slate)
      block(p, x, 2.6, 0, 5.36, 1.32, 0.2, 0xe6dbc2)
      board(p, x, 2.6, 5.22, 1.21, g.name, '#15584e')
    }
    for (const j of [1, 2, 3, 4, 5, 10, 11, 27, 28, 31]) {
      const d = main.marks[j] - 32
      for (let k = -5; k <= 5; k++) band(main, d, d + 2.75, k - 0.23, k + 0.23, 0.042, 0xe0dbc6)
    }
  }
  function driftCorner(b, i) {
    const { start, turnIn, apex, release, end, sign, radius, degrees } = b
    const w = main.width
    const hairpin = abs(degrees) === 180,
      spiral = abs(degrees) === 270
    const dir = sign > 0 ? '左' : '右'
    const approach = start - min(25, (start - (main.bends[i - 1]?.end || 0)) * 0.4)
    const pre = deck(main, approach)
    // Where the left edge splits into the bridge, keep the main-road
    // instruction on the right so it cannot mask the bridge's launch cue.
    const outside = (leftAt(main, approach) < w ? -1 : -sign) * (w + 0.23)
    const label =
      dir +
      (spiral
        ? '螺旋'
        : b.exitRadius < radius
          ? '收紧'
          : hairpin
            ? '回头'
            : radius < 30
              ? '急弯'
              : '宽弯')
    // Keep the sign clear of the preceding bend in a rapid chicane.
    block(pre, outside, 2.4, 0, 0.39, 6.5, 0.36, ink)
    block(pre, outside, 4.16, 0, 5.9, 2.94, 0.88, ink)
    for (const h of [2.76, 5.56]) block(pre, outside, h, -0.45, 5.86, 0.14, 0.13, orange)
    board(pre, outside, 4.16, 5.68, 2.57, (ctx) => {
      const { width: u, height: v } = ctx.canvas
      ctx.fillStyle = '#ff653f'
      ctx.fillRect(0, 0, u * 0.34, v)
      ctx.fillStyle = '#fff9e9'
      ctx.font = 'italic 900 ' + floor(v * 0.49) + 'px sans-serif'
      ctx.fillText(String(i + 1).padStart(2, '0'), u * 0.17, v * 0.54, u * 0.29)
      ctx.font = '900 ' + floor(v * 0.34) + 'px sans-serif'
      ctx.fillText(label, u * 0.67, v * 0.36, u * 0.6)
      ctx.fillStyle = '#ffb556'
      ctx.font = '900 ' + floor(v * 0.25) + 'px Arial'
      ctx.fillText(
        abs(degrees) + '° / ' + (spiral ? 'R' + radius + '→' + b.exitRadius : radius + ' m'),
        u * 0.67,
        v * 0.75,
        u * 0.61,
      )
    })
    for (const d of [turnIn, turnIn + 3.5, turnIn + 7]) {
      // Staggered aprons point towards the apex, visible from all three lanes.
      const p = deck(main, d)
      for (let k = -3; k <= 3; k++) {
        const x = k * 2.1
        quad(
          at(p, x - 0.76, 0.058, 0),
          at(p, x - 0.76, 0.058, 0.58),
          at(p, x + 0.76, 0.058, 0.58 + sign * 0.67),
          at(p, x + 0.76, 0.058, sign * 0.67),
          orange,
        )
      }
    }
    const edge = (d, x, y) => offset(deck(main, d), x, y)
    const arc = (d, e, x, x1, h, c) =>
      quad(edge(d, x, h), edge(e, x, h), edge(e, x1, h), edge(d, x1, h), c)
    const out = -sign * (w + 0.02)
    const count = Math.ceil((end - start) / 3.2)
    const step = (end - start) / count
    for (let n = 0; n < count; n++) {
      const d = start + n * step,
        e = d + step,
        mid = d + step * 0.5
      const hue = mid > release ? mint : orange
      const wall = (h, k, c) =>
        quad(edge(d, out, h), edge(e, out, h), edge(e, out, k), edge(d, out, k), c)
      if (n % 4 === 0) {
        wall(1.12, 2.47, ink)
        wall(2.47, 2.57, hue)
        const face = out + sign * 0.06
        for (const side of [1, -1]) {
          const y = 1.8 + side * 0.54
          quad(
            edge(d, face, y),
            edge(mid, face, y),
            edge(e, face, 1.8),
            edge(mid, face, 1.8),
            n % 2 ? hue : pearl,
          )
        }
        const p = deck(main, d)
        block(p, out - sign * 0.26, 1.24, 0, 0.26, 2.8, 0.31, slate)
      }
      if (abs(mid - apex) < 10) {
        // An amber inner apron marks the scoring line. Slice through the
        // banked road at the same density as the deck to avoid floating paint.
        for (let k = 0; k < 3; k++) {
          const from = d + (k * step) / 3,
            to = from + step / 3
          arc(from, to, sign * insideLine, sign * (insideLine + 0.24), 0.083, gold)
          arc(from, to, sign * (w - 2.3), sign * (w - 1.27), 0.081, n % 2 ? gold : orange)
        }
      }
      if (mid > release) {
        arc(d, mid, -sign * (w - 1.28), -sign * (w - 1.76), 0.092, mint)
        arc(mid, e, -sign * (w - 1.28), -sign * (w - 1.76), 0.092, mint)
      }
    }
    for (const k of [-1, 1]) {
      const q = deck(main, release)
      block(q, k * (w + 0.32), 2.62, 0, 0.46, 6.55, 0.5, ink)
      block(q, k * (w + 0.32), 3.68, -0.32, 0.3, 3.52, 0.24, mint)
    }
    for (let d = release; d < end - 2; d += 4.5) chevron(main, d, 0, 1.23, mint, 0.108, 1.1)
    // An illuminated number tower occupies the island of each hairpin.
    if (hairpin || spiral) {
      const island = deck(main, apex)
      island.bank = 0
      for (let n = 0; n < 12; n++) {
        const a = (n * PI) / 6
        const [x, y, z] = at(island, sign * radius + 5 * sin(a), 0, 5 * cos(a))
        const post = { x, y, z, yaw: island.yaw + a, bank: 0 }
        const high = spiral ? 30 : 9.8
        block(post, 0, (high - y) / 2, 0, 2.55, high + y, 0.61, n % 2 ? ink : slate)
        if (spiral) block(post, 0, 14, 0.34, 0.41, 26, 0.3, n % 2 ? mint : pink)
        for (const h of [high - 3.1, high - 1.5, high])
          block(post, 0, h, 0, 2.83, 0.5, 0.97, h === high ? pearl : spiral ? pink : orange)
      }
      board(
        island,
        sign * (radius - 6),
        4,
        5.5,
        3.6,
        spiral ? '270°' : String(i + 1).padStart(2, '0'),
        spiral ? '#cb286b' : '#ff5127',
        '#fff',
        (sign * PI) / 2,
      )
    }
    paint.flush()
  }
  if (wind) wind.corners()
  else if (street) main.bends.forEach(streetCorner)
  if (river) {
    main.bends.forEach(driftCorner)
    for (const { s, side } of main.chutes) {
      const p = deck(main, s)
      // The solid red half sits entirely behind the taper in the road mesh.
      block(p, -side * 4.65, 1.64, 0, 8.36, 5.2, 0.88, ink)
      for (const h of [0.38, 4.05]) block(p, -side * 4.65, h, -0.71, 8.4, 0.26, 0.34, orange)
      board(p, -side * 4.65, 2.25, 7.98, 2.66, side > 0 ? '◀  靠左' : '靠右  ▶', '#b32c28')
      for (let i = 0; i < 6; i++) {
        const d = s - 31 + i * 5
        chevron(main, d, side * 4.37, 2.42, i % 2 ? pearl : mint, 0.08)
      }
    }
    // A descending covered gallery frames the last two lane changes.
    for (let j = 0; j < 15; j++) {
      const d = lapLength - 146 + j * 9.1
      const p = deck(main, d),
        q = deck(main, d + 9.1)
      const hue = j < 8 ? 0xff7540 : 0x44eacc
      for (const side of [-1, 1]) {
        const x = side * 9.5
        block(p, x, 3.9, 0, 0.7, 10.4, 0.96, slate)
        pole(at(p, x, 6.1), at(p, x * 0.68, 9.25), 0.8, ink)
        pole(at(p, x * 0.97, 1, -0.46), at(p, x * 0.97, 6.25, -0.46), 0.27, hue)
        pole(at(p, x * 0.66, 9.15), at(q, x * 0.66, 9.15), 0.24, hue)
        quad(at(p, x, 6.68), at(q, x, 6.68), at(q, x, 7.1), at(p, x, 7.1), ink)
        if (j % 3 !== 1) quad(at(p, x, 9.6), at(q, x, 9.6), at(q, 0, 9.6), at(p, 0, 9.6), ink)
      }
      block(p, 0, 9.42, 0, 19.9, 0.55, 1.12, slate)
      block(p, 0, 9.1, -0.36, 8.6, 0.16, 0.37, pearl)
    }
    paint.flush()
    // The start straight passes through a line of cantilevered river lanterns.
    for (let i = 0; i < 6; i++) {
      const q = deck(main, 32 + i * 8)
      for (const k of [-1, 1]) {
        block(q, k * 9.5, 4, 0, 0.45, 10, 0.62, ink)
        block(q, k * 8.26, 8.7, 0, 3.1, 0.42, 0.6, slate)
        block(q, k * 7.08, 7.45, 0, 0.91, 1.99, 0.93, orange)
        block(q, k * 7.08, 7.45, 0, 0.95, 1.5, 0.96, gold)
        for (const h of [6.48, 8.47]) block(q, k * 7.08, h, 0, 1.09, 0.17, 1.08, ink)
      }
    }
  }

  function arch(d, name, number, isStart) {
    const p = deck(main, d)
    p.bank = 0
    const top = isStart ? 7.8 : 8
    const color = isStart ? orange : mint
    for (const k of [-1, 1]) {
      const x = k * (main.width + 1.1)
      block(p, x, top / 2 - 1, 0, 1.24, top + 4, 1.64, ink)
      pole(at(p, x, top - 4), at(p, k * 7.5, top), 0.74, slate)
      block(p, x, top * 0.44, -0.89, 0.61, top * 0.68, 0.18, color)
      for (let side of [-1, 1]) pole(at(p, x, top - 2), at(p, x, -2, side * 5), 0.54, pearl)
      block(p, x, top + 2, 0, 0.86, 5, 0.94, pearl)
      block(p, x, top + 4.1, 0, 0.91, 0.8, 0.99, color)
    }
    block(p, 0, top, 0, 25, 2.84, 1, ink)
    for (const h of [-1.4, 1.4]) block(p, 0, top + h, 0, 25.3, 0.21, 1.18, color)
    board(p, 0, top, 22.8, 2.48, (ctx) => {
      const { width: w, height: h } = ctx.canvas
      ctx.fillStyle = isStart ? '#ff512d' : '#25f4ce'
      const size = h / 4
      for (let i = 0; i < 20; i++) {
        const x = floor(i / 4) * size
        if (((i % 4) + floor(i / 4)) % 2 === 0)
          for (const j of [x, w - size - x]) ctx.fillRect(j, (i % 4) * size, size + 0.2, size + 0.2)
      }
      ctx.font = 'italic 900 ' + floor(h * 0.56) + 'px sans-serif'
      ctx.fillStyle = '#fff'
      ctx.fillText(
        isStart
          ? river
            ? '谷 河 回 旋  /  DRIFT'
            : '东 校 飞 车  /  SKY  GP'
          : String(number).padStart(2, '0') + '   /   ' + name,
        w / 2,
        h * 0.55,
        w * 0.65,
      )
    })
  }
  for (const r of routes) road(r)
  if (wind) wind.start()
  else if (street) streetGates()
  else gates.forEach((g, i) => arch(i ? g.s : 22, g.name, i, i === 0))
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 24; i++) {
      const x = ((i - 12) * main.width) / 12
      band(
        main,
        row * 0.92,
        row * 0.92 + 0.92,
        x,
        x + main.width / 12,
        0.044,
        (row + i) % 2 ? ink : pearl,
      )
    }
  for (const lane of [-4.4, 0, 4.4])
    for (const d of [lapLength - 2.5, lapLength - 8.5]) {
      for (const side of [-1, 1])
        band(
          main,
          d,
          d + 4.35 > lapLength ? lapLength : d + 4.35,
          lane + side * 1.41 - 0.05,
          lane + side * 1.41 + 0.05,
          0.046,
          pearl,
        )
      band(main, d, d + 0.13, lane - 1.45, lane + 1.45, 0.046, pearl)
    }
  paint.flush()
  for (const r of routes.slice(1)) {
    if (wind) {
      wind.fork(r)
      continue
    }
    // Long painted lead-in and goalposts make the branch a driving choice.
    const side = r.side ?? 1,
      x = (side * (splitLane + main.width)) / 2
    for (let i = 0; i < 20; i++) {
      const d = r.entry - 60 + i * 3
      band(main, d, d + 3, side * splitLane, side * (splitLane + 0.17), 0.05, pink)
      if (i % 2 === 1) chevron(main, d, x, street ? 1.56 : river ? 2.38 : 2.85, pink, 0.075)
    }
    const p = deck(main, r.entry)
    for (const side of [-1, 1]) {
      const u = x + (abs(x) - splitLane) * side
      block(p, u, 3, 0, 0.43, 6.6, 0.64, ink)
      block(p, u, 3, -0.35, 0.19, 6.2, 0.07, pink)
    }
    const span = main.width - splitLane + 0.6
    block(p, x, 6.6, 0, span, 2.12, 0.88, ink)
    board(
      p,
      x,
      6.6,
      span - 0.2,
      1.84,
      street
        ? r.banked
          ? '湖心弯 ↗'
          : '↖ 泳池南路'
        : river
          ? '↖ 凌波桥 · 留氮气'
          : '↖  ' + r.name + ' · 捷径',
      '#ce236d',
    )
    if (street) {
      block(p, -2.4 * side, 6.6, 0, 8.95, 2.12, 0.88, ink)
      block(p, -6.85 * side, 3, 0, 0.37, 6.6, 0.65, 0x167367)
      board(
        p,
        -2.4 * side,
        6.6,
        8.9,
        1.84,
        r.banked ? '↑ 逸仙道  /  北广场' : '↑ 泳池北路  /  谷河桥',
        '#136453',
      )
      if (r.banked) {
        const b = r.bends[0]
        for (let d = b.turnIn; d < b.turnIn + 7; d += 3) band(r, d, d + 0.55, -1.74, 1.74, 0.048, orange)
        for (let d = b.apex - 10; d < b.apex + 10; d += 1)
          band(r, d, d + 1, -insideLine, -insideLine - 0.38, 0.072, gold)
        for (let d = b.release; d < b.end + 4; d += 4)
          chevron(r, d, (d - b.release) * 0.09, 1.18, mint, 0.095)
      } else {
        const a = deck(r, 24)
        for (const k of [-1, 1]) block(a, k * 3.55, 2.4, 0, 0.25, 5, 0.36, 0x754251)
        block(a, 0, 5, 0, 7.44, 1.56, 0.75, 0x754251)
        board(a, 0, 5, 7.15, 1.46, '氮气起跳  /  ' + r.jumps[0].gap + ' m', '#9b294f')
      }
      paint.flush()
      continue
    }
    board(p, -4.7, 5.7, 8, 1.56, river ? '↑ 连环弯' : '↑  东校环线', '#12304a')
    if (river) {
      const q = deck(r, 40)
      for (const k of [-1, 1]) {
        block(q, k * 4.53, 2.6, 0, 0.35, 7.6, 0.5, ink)
        block(q, k * 4.53, 2.6, -0.32, 0.19, 6, 0.15, pink)
      }
      block(q, 0, 6.3, 0, 9.44, 2.12, 0.92, ink)
      board(q, 0, 6.3, 9, 1.85, '开氮气  /  断口 50 m', '#af2365')
      for (let d = 34; d < 53; d += 4.5) chevron(r, d, 0, 2.58, pink, 0.08)
    }
    for (const u of [-8.48, -0.9]) block(p, u, 6.9, 0, 0.15, 2.52, 0.18, slate)
    // Tie the right sign to the left gate.
    block(p, -3.5, 8.15, 0, 11.92, 0.28, 0.4, slate)
    paint.flush()
  }

  // Cable pylons frame the long climbs. Keep the cross beams outside the
  // flight paths, and leave the centre clear for an unobstructed chase view.
  const pylons = street
    ? []
    : river
      ? [main.jumps[0].s - 37]
      : [46, main.marks[5], main.marks[11], main.marks[20], main.marks[24]]
  for (const d of pylons) {
    const p = deck(main, d)
    p.bank = 0
    for (const k of [-1, 1]) {
      const x = k * 13.5
      pole(at(p, x, -5), at(p, x, 24), 1.4, pearl)
      block(p, x, 22, 0, 1.6, 5, 1.65, orange)
      for (let i = 1; i < 6; i++)
        for (const side of [-1, 1]) {
          const q = deck(main, d + i * 7 * side)
          pole(at(p, x, 12 + i * 2), at(q, k * 11.6, 0.21), 0.146, pearl)
        }
    }
  }
  // A single giant instance batch would draw every lamp and support on
  // the other side of campus in both the main and the shadow pass.
  const cells = new Map()
  for (const item of boxes) {
    const m = item[0].elements
    const cell = Math.floor(m[12] / 140) + ',' + Math.floor(m[14] / 140)
    if (!cells.has(cell)) cells.set(cell, [])
    cells.get(cell).push(item)
  }
  const steel = new T.MeshLambertMaterial()
  for (const items of cells.values()) {
    const props = new T.InstancedMesh(cube, steel, items.length)
    items.forEach(([m, c], i) => {
      props.setMatrixAt(i, m)
      props.setColorAt(i, new T.Color(c))
    })
    props.castShadow = true
    props.computeBoundingSphere()
    root.add(props)
  }
}
