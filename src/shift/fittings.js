import { T } from '../engine.js'
import { point, directions } from './layout.js'
import { stacks as books } from './art.js'
import { canal } from './wings.js'

// Only temporary equipment is instanced here. The scene supplies all floors,
// railings, doors, room furniture and architectural detail.
export function fittings(map, world, ground) {
  const { level } = map
  const height = [3.65, 3.58, 3.6, 4, 3.55, 4, 3.35, 2.84, 3.82, 9.75, 3.5, 4.2][level]
  const fixtures = new Set([map.start, ...map.nodes.filter((n) => !n.local).map((n) => n.i)])
  const lit = new T.MeshLambertMaterial(),
    glow = new T.MeshBasicMaterial()
  const cube = new T.BoxGeometry(),
    flat = new T.PlaneGeometry()
  const painted = new Map(),
    instances = new Map()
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
    const half = 0.94,
      [dx, dz] = directions[side],
      center = point(map, i),
      base = ground(center.x, center.z),
      angle = (-side * Math.PI) / 2
    const pos = (u, v) => [center.x - dz * u + dx * (half - v), center.z + dx * u + dz * (half - v)]
    return {
      base,
      pos,
      angle,
      box(u, y, v, w, h, d, c, bright = false) {
        const [x, z] = pos(u, v)
        block(x, y + base, z, w, h, d, c, angle, bright ? 1 : brightness, bright)
      },
      image(texture, u, y, v, w, h, b = brightness) {
        const [x, z] = pos(u, v)
        panel(texture, x, y + base, z, w, h, angle, b)
      },
    }
  }
  // Only mark the artificial ends of a chapter. Leave the real railings,
  // doors and river banks alone, and leave campus entirely open at the hub.
  if (map.bounds && level !== canal) {
    const { left, top, right, bottom } = map.bounds
    for (const i of map.cells) {
      const { x, z } = point(map, i)
      if (x !== left && x !== right && z !== top && z !== bottom) continue
      for (const [dx, dz] of directions) {
        if (dx && (level === 1 || level === 3)) continue
        if (dx ? x !== (dx === 1 ? right : left) : z !== (dz === 1 ? bottom : top)) continue
        const a = x + 0.5 * dx,
          b = z + 0.5 * dz,
          y = ground(x, z),
          u = dx ? z : x
        const color = u % 2 === 0 ? 0xede4cb : 0xb94130
        block(a, y + 0.84, b, dx ? 0.032 : 1, 0.083, dx ? 1 : 0.032, color, 0, 0.64, true)
        if (u % 4 === 0 || !map.open[i + (dx ? map.w : 1)] || !map.open[i - (dx ? map.w : 1)]) {
          block(a, y + 0.51, b, 0.061, 1.02, 0.061, 0x343936)
          block(a, y + 0.071, b, 0.24, 0.142, 0.24, 0x363c39)
          block(a, y + 0.942, b, 0.068, 0.065, 0.068, 0xffbc51, 0, 0.68, true)
        }
      }
    }
  }
  for (const node of map.nodes) {
    const f = mount(node.i, node.face)
    if (
      [
        'seam',
        'clock',
        'file',
        'drum',
        'valve',
        'supply',
        'scope',
        'receiver',
        'crank',
        'room',
      ].includes(node.type)
    ) {
      const w = node.type === 'room' ? 2.04 : node.type === 'valve' ? 1.74 : 1.25
      f.box(0, 1.34, -0.074, w, 2.68, 0.16, 0x294044)
      f.box(0, 0.095, -0.043, w + 0.03, 0.19, 0.31, 0x141e20)
      f.box(0, 2.72, 0.047, w + 0.12, 0.08, 0.39, 0x183134)
      f.box(0, 2.668, 0.213, w - 0.1, 0.025, 0.028, 0xffdc9c, true)
    }
  }
  for (const { x, z, kind } of map.fittings) {
    if (kind === 'books') {
      block(x, 1.44, z, 1, 2.88, 0.978, 0x3b3933)
      for (const k of [-1, 1]) {
        const t = pic('book' + (x % 3), () => books(983 + (x % 3)))
        panel(t, x, 1.44, z + k * 0.499, 0.99, 2.78, k === 1 ? 0 : Math.PI, 0.67)
        panel(t, x + k * 0.502, 1.44, z, 0.98, 2.78, (k * Math.PI) / 2, 0.65)
      }
    } else if (kind === 'screen') {
      block(x, 1.65, z, 0.24, 3.3, 1, 0x212532)
      block(x, 1.6, z, 0.27, 0.055, 1, 0x9885ef, 0, 1, true)
    } else {
      const y = ground(x, z)
      block(x, y + 1.24, z, 1, 2.48, 0.92, 0x435251)
      for (const k of [-1, 1]) {
        for (const h of [0.25, 2.22]) {
          block(x, y + h, z + k * 0.47, 1, 0.12, 0.12, 0x83a6a9)
          block(x, y + h, z + k * 0.47, 0.063, 0.177, 0.178, 0x213632)
        }
        block(x, y + 2.52, z + k * 0.39, 0.86, 0.054, 0.065, 0xfb9b38, 0, 0.75, true)
      }
    }
  }
  if (level === 1)
    for (const i of map.dry)
      if (map.open[i]) {
        const { x, z } = point(map, i)
        const y = ground(x, z)
        block(x, y + 0.064, z, 1, 0.126, 1, 0x37443b)
        for (let k = 0; k < 4; k++)
          if (!map.dry.has(i + map.delta[k])) {
            const [u, v] = directions[k]
            block(
              x + u * 0.46,
              y + 0.13,
              z + v * 0.46,
              u ? 0.08 : 1,
              0.015,
              v ? 0.08 : 1,
              0xffc958,
              0,
              1,
              true,
            )
          }
      }
  if (level === canal)
    for (const i of map.cells) {
      if (map.flooded.has(i)) continue
      const { x, z } = point(map, i)
      block(x, -0.135, z, 0.992, 0.26, 0.979, (x + z) % 3 === 0 ? 0x9c8664 : 0x8d7059)
      for (const q of [-0.25, 0.25]) block(x + q, -0.003, z, 0.012, 0.013, 0.98, 0x423a2d)
      for (let k = 0; k < 4; k++)
        if (!map.open[i + map.delta[k]]) {
          const [u, v] = directions[k]
          block(x + u * 0.46, 0.03, z + v * 0.46, u ? 0.08 : 1, 0.076, v ? 0.08 : 1, 0xefbc55)
          if ((x + z) % 3 === 0) {
            block(x + u * 0.46, 0.42, z + v * 0.46, 0.083, 0.81, 0.083, 0x56636d)
            block(x + u * 0.46, 0.87, z + v * 0.46, 0.109, 0.118, 0.109, 0xffce78, 0, 0.85, true)
          }
          block(x + u * 0.46, 0.8, z + v * 0.46, u ? 0.05 : 1, 0.04, v ? 0.05 : 1, 0x60777e)
        }
    }

  function finish() {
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
  return { height, fixtures, ground, block, pic, panel, mount, finish }
}
