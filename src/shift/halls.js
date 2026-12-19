import { finishSurface, facade, floorDetail, heights } from './interior.js'
import { skin, hub, district } from './wings.js'
import { T } from '../engine.js'
import { tile, point, landing, directions, randomFor } from './layout.js'
import { surface, stacks, plate, notice, windowView } from './art.js'

// Bake ceiling spill and contact shadows into the corridor vertices. The only
// moving light with a shadow map is the player's torch.
export function halls(map, world) {
  const level = map.level,
    half = tile / 2,
    height = heights[level],
    theme = skin(level)
  const rand = randomFor(map.gate + map.start)
  const lit = new T.MeshLambertMaterial(),
    glow = new T.MeshBasicMaterial()
  const cube = new T.BoxGeometry(),
    flat = new T.PlaneGeometry()
  const painted = new Map(),
    instances = new Map()
  const fixtures = new Set(
    map.cells.filter(
      (i) =>
        i === map.start ||
        map.nodes.some((n) => n.i === i) ||
        rand() < [0.6, 0.5, 0.38, 0.75, 1, 0.88, 0.34, 0.56, 0.58, 0.78, 0.68, 0.4][level],
    ),
  )
  fixtures.add(map.start - map.w)
  const tx = (kind) => finishSurface(level, kind) ?? surface(level, kind)
  const floor = tx('floor'),
    wall = tx('wall'),
    ceiling = level === district ? null : tx('ceiling')
  const pages = new Map()
  const muted = theme === 2
  function sheet(kind, tx, x, y, z, w, h, turn, intensity, occlusion = 0) {
    if (!pages.has(kind)) pages.set(kind, { pos: [], uv: [], rgb: [], idx: [], tx })
    const { pos, uv, rgb, idx } = pages.get(kind)
    const n = 6,
      start = pos.length / 3,
      horizontal = kind !== 'wall'
    for (let row = 0; row <= n; row++)
      for (let col = 0; col <= n; col++) {
        const u = col / n,
          v = row / n,
          a = (u - 0.5) * w,
          b = (v - 0.5) * h
        let light = intensity
        if (horizontal) {
          pos.push(x + a, y, z + (kind === 'ceiling' ? b : -b))
          const near = (1 - u) ** 4 * (occlusion & 8 ? 1 : 0) + u ** 4 * (occlusion & 2 ? 1 : 0)
          const side = kind === 'ceiling' ? 1 - v : v
          const ends = side ** 4 * (occlusion & 1 ? 1 : 0) + (1 - side) ** 4 * (occlusion & 4 ? 1 : 0)
          light *= 1 - 0.33 * Math.min(1.6, near + ends)
        } else {
          pos.push(x + Math.cos(turn) * a, y + b, z - Math.sin(turn) * a)
          light *= (1 - 0.22 * Math.abs(2 * u - 1) ** 3) * (0.67 + 0.46 * v)
        }
        uv.push(u, v)
        rgb.push(light, light, light)
        if (row === n || col === n) continue
        const k = start + row * (n + 1) + col
        idx.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1)
      }
  }
  const dummy = new T.Object3D()
  function instance(mat, shape, x, y, z, w, h, d, angle, color) {
    if (!instances.has(mat)) instances.set(mat, { shape, mats: [], colors: [] })
    const group = instances.get(mat)
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(0, angle, 0)
    dummy.updateMatrix()
    group.mats.push(dummy.matrix.clone())
    group.colors.push(color)
  }
  const textures = new Map()
  function pic(name, draw) {
    if (!textures.has(name)) textures.set(name, draw())
    return textures.get(name)
  }
  function panel(texture, x, y, z, w, h, angle, b = 1) {
    if (!painted.has(texture)) painted.set(texture, new T.MeshBasicMaterial({ map: texture }))
    instance(painted.get(texture), flat, x, y, z, w, h, 1, angle, new T.Color(b, b, b))
  }
  function block(x, y, z, w, h, d, c, angle = 0, b = 1, emissive = false) {
    instance(emissive ? glow : lit, cube, x, y, z, w, h, d, angle, new T.Color(c).multiplyScalar(b))
  }
  function mount(i, side, brightness = 1) {
    const [dx, dz] = directions[side],
      center = point(map, i),
      angle = (-side * Math.PI) / 2
    const pos = (u, v) => [center.x - dz * u + dx * (half - v), center.z + dx * u + dz * (half - v)]
    return {
      pos,
      angle,
      box(u, y, v, w, h, d, c, bright = false) {
        const [x, z] = pos(u, v)
        block(x, y, z, w, h, d, c, angle, bright ? 1 : brightness, bright)
      },
      image(texture, u, y, v, w, h, b = brightness) {
        const [x, z] = pos(u, v)
        panel(texture, x, y, z, w, h, angle, b)
      },
    }
  }
  function classroom({ box, image }, i) {
    const u = i % 3 ? -0.57 : 0.62
    box(u, 1.2, 0.04, 1.18, 2.4, 0.09, 0x513f2d)
    box(u, 1.15, 0.094, 1.04, 2.3, 0.037, 0x826644)
    box(u, 1.66, 0.12, 0.67, 0.63, 0.052, 0x352e24)
    box(u, 1.66, 0.154, 0.57, 0.54, 0.025, 0x949780)
    for (let j = 0; j < 6; j++) box(u, 1.46 + j * 0.084, 0.17, 0.57, 0.01, 0.01, 0x514f45)
    box(u + 0.36, 1.06, 0.16, 0.19, 0.048, 0.07, 0xc8b17f)
    box(u, 0.19, 0.12, 0.96, 0.22, 0.036, 0x5f5043)
    image(
      pic('door' + (i % 4), () => plate('D50' + ((i % 4) + 1), '公共课室', '#fff3ce', '#273c35')),
      u - 0.01,
      2.51,
      0.06,
      0.74,
      0.23,
    )
    if (i % 3 !== 2)
      image(
        pic('notice', () => notice(i)),
        u > 0 ? -0.9 : 0.91,
        1.53,
        0.06,
        1.15,
        0.86,
      )
  }
  function flume({ box, image }, i) {
    for (let j = 0; j < 2; j++) {
      box(-1.22 + j * 0.32, 1.82, 0.13, 0.145, 3.62, 0.145, j === 0 ? 0x36555b : 0xb44722)
      for (const y of [0.58, 2.68, 3.2]) box(-1.22 + j * 0.32, y, 0.13, 0.2, 0.076, 0.2, 0x312f2b)
    }
    if (i % 3 === 0) {
      box(0.34, 1.86, 0.08, 1.36, 0.78, 0.15, 0x273435)
      for (let j = 0; j < 8; j++) box(0.34, 1.58 + 0.08 * j, 0.167, 1.25, 0.025, 0.048, 0x8b9c94)
    } else if (i % 2)
      image(
        pic('security', () => plate('当 心 触 电', 'PUMP   /   02', '#2e2420', '#dfab3c')),
        0.5,
        1.7,
        0.04,
        1.13,
        0.35,
      )
  }
  function rails({ box, image }, i) {
    box(0, 0.24, 0.08, 3.6, 0.16, 0.13, 0xdfad42)
    if (i % 2 === 0) {
      box(0, 1.68, 0.1, 0.2, 3.4, 0.2, 0x857c74)
      for (let j = 0; j < 6; j++) box(0, 0.28 + j * 0.2, 0.21, 0.21, 0.09, 0.02, 0x392620)
    }
    if (i % 3 === 1)
      image(
        pic('stop', () => plate('校园隧道', 'EAST    /    00', '#efe4d4', '#ab251a')),
        0.8,
        1.85,
        0.04,
        1.15,
        0.36,
      )
  }
  function library({ box, image }, i) {
    box(0, 1.31, 0.12, 3.38, 2.61, 0.25, 0x3c2a21)
    box(0, 2.64, 0.17, 3.5, 0.1, 0.32, 0x724b2a)
    box(0, 0.14, 0.17, 3.44, 0.22, 0.31, 0x573728)
    image(
      pic('book' + (i % 4), () => stacks(i)),
      0,
      1.42,
      0.253,
      3.24,
      2.32,
    )
    if (i % 2)
      image(
        pic('records', () => plate('教务 · 存档', '1996 – 2004', '#eedebb', '#633226')),
        0,
        2.76,
        0.035,
        0.8,
        0.25,
      )
  }

  const wallSides = new Set(map.nodes.map((n) => 4 * n.i + n.face))
  for (const i of map.cells) {
    const { x, z } = point(map, i)
    const on = fixtures.has(i)
    const spill = map.links[i].filter((j) => fixtures.has(j)).length
    const light = on
      ? [1.02, 0.73, 0.68, 0.85, 1, 1, 0.63, 0.66, 0.84, 1.16, 0.77, 1][level]
      : [0.27, 0.165, 0.09, 0.25, 0.8, 0.59, 0.21, 0.21, 0.23, 0.74, 0.37, 0.74][level] + spill * 0.09
    let occlusion = 0
    for (let side = 0; side < 4; side++) {
      if (map.open[i + map.delta[side]]) continue
      occlusion |= 1 << side
      const f = mount(i, side, light * 0.92)
      const [a, b] = f.pos(0, 0)
      sheet('wall', wall, a, height / 2, b, tile, height, f.angle, light)
      f.box(0, 0.072, 0.028, 3.605, 0.145, 0.059, level === 0 ? 0x62513b : 0x364647)
      f.box(0, height - 0.047, 0.033, 3.605, 0.105, 0.07, level === 0 ? 0xbca572 : 0x485455)
      const used = wallSides.has(i * 4 + side)
      if (level >= hub && !muted) {
        facade(map, i, f, { pic, height }, rand, used)
        continue
      }
      if (used) continue
      if (level === 0) {
        if (rand() < 0.24) classroom(f, i)
        else if (rand() < 0.12)
          f.image(
            pic('notice', () => notice(i)),
            0,
            1.5,
            0.06,
            1.3,
            0.96,
          )
        else if (rand() < 0.25) f.box(-1.05, 1.33, 0.04, 0.098, 0.14, 0.03, 0xe4dabb)
      } else if (level === 1 && rand() < 0.54) flume(f, i)
      else if (muted && rand() < 0.87) library(f, i)
      else if (level === 3) rails(f, i)
      else if (level === landing) {
        f.box(0, 1.98, 0.04, 3.52, 3.52, 0.08, 0x293733)
        f.image(
          pic('river' + (i % 4), () => windowView(null, null, i)),
          0,
          1.95,
          0.09,
          3.34,
          3.25,
          1.04,
        )
        for (const u of [-1.62, 1.62]) f.box(u, 1.97, 0.15, 0.15, 3.66, 0.25, 0x252c2c)
        f.box(0, 0.81, 0.18, 3.6, 0.07, 0.16, 0x433937)
      }
    }
    if (level >= hub) floorDetail(map, i, { block, height }, light)
    if (level !== district)
      sheet('ceiling', ceiling, x, height, z, tile, tile, 0, light * 0.78, occlusion)
    sheet('floor', floor, x, 0, z, tile, tile, 0, light * 0.8, occlusion)
    if (level === 1 && map.dry.has(i)) {
      block(x, 0.039, z, 3.58, 0.12, 3.58, 0xd89f22, 0, 1.1)
      block(x, 0.106, z, 3.34, 0.018, 3.34, 0x7a847c, 0, light)
      for (let k = -8; k <= 8; k++) block(x, 0.119, z + k * 0.18, 3.14, 0.012, 0.018, 0x47585a, 0, light)
    }
    if (level === district) continue
    if (on || rand() < 0.47) {
      const cross = map.links[i].includes(i + 1) && !map.links[i].includes(i - map.w)
      const a = cross ? Math.PI / 2 : 0
      const color = [0xffefc5, 0xa1f2ff, 0xfcd5a0, 0xffccb0, 0xfff7e4][theme]
      block(x, height - 0.07, z, 0.52, 0.132, 1.65, 0x4f554e, a, light)
      for (const k of [-0.12, 0.12])
        block(
          x + k * Math.cos(a),
          height - 0.141,
          z - k * Math.sin(a),
          0.153,
          0.045,
          1.5,
          on ? color : 0x555947,
          a,
          on ? 1 : 0.4,
          on,
        )
      for (const t of [-0.66, 0.66])
        block(
          x + t * Math.sin(a),
          height - 0.17,
          z + t * Math.cos(a),
          0.52,
          0.026,
          0.035,
          0x6e7065,
          a,
          light,
        )
    }
    if (level === 1 || level === 3) {
      for (const k of [-1, 1]) {
        block(
          x + k * 1.32,
          height - 0.21,
          z,
          0.109,
          0.112,
          3.62,
          k === 1 ? 0xb14e27 : 0x425d58,
          0,
          light,
        )
        block(x + k * 1.32, height - 0.22, z, 0.19, 0.17, 0.06, 0x333d41, 0, light)
        if (level === 3) block(x + k * 1.33, height - 0.36, z, 0.083, 0.11, 3.1, 0xfa5934, 0, 0.9, true)
      }
      block(x, height - 0.28, z - 1.72, 3.6, 0.16, 0.12, 0x33383a, 0, light)
    }
  }
  function finish() {
    for (const [name, { pos, uv, idx, rgb, tx }] of pages) {
      const g = new T.BufferGeometry()
      for (const [key, values, size] of [
        ['position', pos, 3],
        ['uv', uv, 2],
        ['color', rgb, 3],
      ])
        g.setAttribute(key, new T.Float32BufferAttribute(values, size))
      g.setIndex(idx)
      g.computeVertexNormals()
      const mat = new T.MeshLambertMaterial({ vertexColors: true, map: tx })
      const mesh = new T.Mesh(g, mat)
      mesh.castShadow = name === 'wall'
      mesh.receiveShadow = true
      world.add(mesh)
    }
    for (const [material, { shape, mats, colors }] of instances) {
      const mesh = new T.InstancedMesh(shape, material, mats.length)
      mats.forEach((m, i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, colors[i])
      })
      mesh.receiveShadow = material === lit
      world.add(mesh)
    }
  }
  return { height, fixtures, block, pic, panel, mount, finish }
}
