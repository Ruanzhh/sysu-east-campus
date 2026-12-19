import { T } from '../engine.js'
import { arrow, clockFace, plate, windowView } from './art.js'
import {
  locations,
  nextFloor,
  doorNames,
  lastFloor,
  landing,
  point,
  reflection,
  tile,
  at,
  route,
  heading,
} from './layout.js'
import { checked, unlocked, objective, tide } from './rules.js'
import { colors } from '../room-protocol.js'

function flat(texture, width, height) {
  const material = new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
  return new T.Mesh(new T.PlaneGeometry(width, height), material)
}

// Keep the cabin outside the traversable grid. Waiting players keep their
// submitted position on the landing and can step back out to rescue a friend.
export const cabinX = -110
export function cabin(kit, level) {
  const put = (x, y, z, w, h, d, color, light = false) =>
    kit.block(cabinX + x, y, z, w, h, d, color, 0, 1, light)
  put(0, -0.05, 0, 3.32, 0.1, 3.1, 0x3a3935)
  put(0, 2.79, 0, 3.32, 0.1, 3.1, 0x635c4c)
  put(0, 1.38, -1.52, 3.34, 2.8, 0.12, 0x373732)
  put(0, 1.38, 1.52, 3.34, 2.8, 0.12, 0x5b645b)
  for (const k of [-1, 1]) {
    put(1.66 * k, 1.38, 0, 0.14, 2.8, 3.1, 0x696e62)
    for (let j = -3; j <= 3; j++) {
      put(1.58 * k, 1.45, j * 0.42, 0.018, 2.95, 0.012, 0x34352e)
      put(k * (0.53 + 0.37 * j), 0.001, 0, 0.012, 0.004, 3.03, 0x20211e)
    }
    put(1.49 * k, 0.94, 0, 0.07, 0.09, 2.81, 0xb4a479)
    put(1.49 * k, 0.94, -1.39, 0.14, 0.15, 0.16, 0x4d4336)
    put(0.56 * k, 1.107, -1.42, 1.105, 2.225, 0.09, 0x898a80)
    put(0.046 * k, 1.115, -1.371, 0.013, 2.19, 0.01, 0x4b504a)
    put(1.158 * k, 1.163, -1.336, 0.084, 2.332, 0.121, 0xa5a592)
    put(1.405 * k, 1.39, -1.408, 0.404, 2.82, 0.149, 0x52605a)
    put(k * 0.72, 2.715, 0, 0.39, 0.08, 2.71, 0xebdeb8, true)
    put(k * 1.11, 2.73, 0, 0.04, 0.1, 3, 0x3d4239)
  }
  put(0, 1.0, 1.355, 3.16, 0.069, 0.081, 0xb4a479)
  put(0, 2.251, -1.333, 2.33, 0.102, 0.13, 0xb0ad99)
  put(0, 0.027, -1.23, 2.39, 0.046, 0.184, 0x9a9b92)
  for (let i = 0; i < 6; i++) put(0, 0.059, -1.29 + i * 0.024, 2.33, 0.009, 0.011, 0x383c36)
  put(1.345, 1.32, -1.32, 0.239, 0.812, 0.034, 0x262c2b)
  for (let j = 0; j < 4; j++) {
    put(1.345, 1.077 + j * 0.156, -1.272, 0.111, 0.104, 0.05, 0x79766a)
    put(
      1.345,
      1.077 + j * 0.156,
      -1.239,
      0.077,
      0.065,
      0.017,
      j === level ? 0xffca6e : 0x55514a,
      j === level,
    )
  }
  kit.panel(
    plate(
      '↓  ' + (locations[nextFloor(level)]?.number ?? '换乘'),
      '等 待 同 行　 /　 WAIT',
      '#ffc664',
      '#191d19',
    ),
    cabinX,
    2.515,
    -1.421,
    1.14,
    0.347,
    0,
  )
  kit.panel(
    plate('东校后勤　/　17 号梯', '核 载 六 人', '#ede5d7', '#21443b'),
    cabinX,
    1.67,
    1.432,
    1.13,
    0.39,
    Math.PI,
  )
}

// The front travels continuously along the marked route. Loose attendance
// slips are drawn back into it. Two instanced draws cover the rolling edge.
function blackout(map, world) {
  const group = new T.Group(),
    pose = new T.Object3D()
  const slabs = new T.Mesh(
    new T.BoxGeometry(3.62, 3.46, 3.5),
    new T.MeshBasicMaterial({ color: 0x080505 }),
  )
  slabs.position.set(0, 1.69, 2)
  const ash = new T.InstancedMesh(new T.SphereGeometry(1, 10, 7), new T.MeshLambertMaterial(), 55)
  const slips = new T.InstancedMesh(
    new T.PlaneGeometry(0.08, 0.154),
    new T.MeshBasicMaterial({ color: 0xb39469, side: T.DoubleSide }),
    34,
  )
  ash.frustumCulled = slips.frustumCulled = false
  for (let i = 0; i < ash.count; i++)
    ash.setColorAt(i, new T.Color([0x1d1012, 0x281415, 0x0c090c, 0x180f12][i % 4]))
  group.add(slabs, ash, slips)
  world.add(group)
  return (s, view, t) => {
    const u = Math.min(map.path.length - 1, tide(s) / tile)
    const j = Math.min(map.path.length - 2, Math.floor(u))
    const a = point(map, map.path[j]),
      b = point(map, map.path[j + 1])
    group.visible = u > 0 && Math.hypot(a.x - view.x, a.z - view.z) < 35
    if (!group.visible) return
    group.position.set(a.x + (b.x - a.x) * (u - j), 0, a.z + (b.z - a.z) * (u - j))
    group.rotation.y = -heading(a, b)
    for (let i = 0; i < ash.count; i++) {
      const x = ((i % 9) - 4) * 0.42,
        y = 3.93 * ((i * 0.137 + t * 0.197) % 1) - 0.23
      const r = 0.46 + 0.181 * Math.cos(i * 1.3 + t * 3)
      pose.position.set(x + 0.162 * Math.sin(i + t * 3), y, 0.1 + 0.325 * Math.sin(i * 8.4 - t * 2.1))
      pose.rotation.set(i - t * 0.19, t * 0.43, i)
      pose.scale.set(r, r * 1.43, r * 1.19)
      pose.updateMatrix()
      ash.setMatrixAt(i, pose.matrix)
    }
    pose.scale.setScalar(1)
    for (let i = 0; i < slips.count; i++) {
      const phase = i * 4.72 + t * 2.1,
        d = 1 - ((t * 0.71 + i * 0.381) % 1)
      pose.position.set(1.58 * Math.cos(phase), 1.7 + 1.51 * Math.sin(phase * 1.2), -d * 4.26)
      pose.rotation.set(phase, t * 4 + i, phase * 0.57)
      pose.updateMatrix()
      slips.setMatrixAt(i, pose.matrix)
    }
    ash.instanceMatrix.needsUpdate = slips.instanceMatrix.needsUpdate = true
  }
}

export function props(round, map, world, kit) {
  const pool = []
  const { mount, pic } = kit
  const doors = []
  // A suspended indicator over the first passage doubles as the clue.
  // The same two or three lamps above the lift show which contacts are live.
  const circuit = []
  if (map.level < lastFloor) {
    const entry = mount(map.start - map.w, 0)
    const y = kit.height - 0.46
    const time = map.level === 0
    const width = time ? 3.05 : 1.73
    for (const u of [-width * 0.4, width * 0.4])
      entry.box(u, y + 0.34, 0.34, 0.025, 0.4, 0.025, 0x252720)
    entry.box(0, y, 0.34, width, time ? 0.63 : 0.47, 0.119, 0x272b25)
    entry.box(0, y, 0.406, width - 0.12, time ? 0.57 : 0.39, 0.016, 0x0a1212)
    const symbols = [map.times, '↑ ↑ ↑', map.order.map((i) => doorNames[i]).join(' ')]
    const face = pic('indicator', () =>
      plate(symbols[map.level], '', ['#ffc172', '#8be4da', '#e7e1b9'][map.level], '#131c19'),
    )
    entry.image(face, -0.2, y, 0.422, time ? 2.35 : 1.18, time ? 0.56 : 0.355)
    const targets =
      map.level === 0 ? map.bells.map((v) => map.tasks.find((n) => n.minute === v)) : map.tasks
    function lights(f, offset, level, z) {
      for (const [index, target] of targets.entries()) {
        const lamp = new T.Mesh(
          new T.SphereGeometry(0.043, 10, 6),
          new T.MeshBasicMaterial({ color: 0x724535 }),
        )
        const [x, w] = f.pos(offset + 0.135 * (index - (targets.length - 1) / 2), z)
        lamp.position.set(x, level, w)
        circuit.push({ lamp, target })
        world.add(lamp)
      }
    }
    lights(entry, time ? 1.16 : 0.565, y, 0.418)
    lights(mount(map.gate, map.exit.face), -0.995, 1.85, 0.246)
  }
  const isTunnel = map.level === lastFloor
  let sign, lap
  for (const n of map.nodes) {
    const { box, image, pos, angle } = mount(n.i, n.face, 0.97)
    const tag = (name, info, c = '#fff4c9', base = '#376361') =>
      pic(name + info, () => plate(name, info, c, base))
    const top = (name, info, tone) => image(tag(name, info, undefined, tone), 0, 2.49, 0.2, 1.35, 0.42)
    const lights = (y = 2.18, x = 0, v = 0.35) => {
      const lamp = new T.Mesh(
        new T.SphereGeometry(0.06, 8, 6),
        new T.MeshBasicMaterial({ color: 0xffa432 }),
      )
      const [px, pz] = pos(x, v)
      lamp.position.set(px, y, pz)
      world.add(lamp)
      pool.push({ n, lamp })
    }
    if (n.type === 'clock') {
      top('公共教学楼', 'CLOCK    0' + (n.index + 1), '#805125')
      const mat = new T.MeshBasicMaterial({
        map: pic('time' + n.minute, () => clockFace(n.minute)),
        transparent: true,
      })
      const model = new T.Mesh(new T.CircleGeometry(0.49, 48), mat)
      const [x, z] = pos(0, 0.118)
      model.position.set(x, 1.66, z)
      model.rotation.y = angle
      world.add(model)
      box(0, 0.8, 0.16, 0.65, 0.49, 0.27, 0x59412b)
      box(0, 0.81, 0.313, 0.5, 0.36, 0.04, 0xe6cc99)
      image(tag('点 名 条', '02  /  ' + n.minute, '#583524', '#f0dfbe'), 0, 0.8, 0.338, 0.44, 0.15)
      lights(1.08, 0, 0.2)
    } else if (n.type === 'file') {
      top(doorNames[n.index] + ' · 借阅档案', 'XIAOYUAN   /   0' + (n.index + 1), '#7a2e22')
      box(0, 1.08, 0.176, 1.08, 2.16, 0.338, 0x353d36)
      for (let i = 0; i < 5; i++) {
        const y = 0.29 + i * 0.402
        box(0, y, 0.349, 1, 0.357, 0.075, 0x6d7664)
        box(0, y + 0.03, 0.401, 0.32, 0.094, 0.035, 0xdfd8af)
        box(0, y - 0.086, 0.424, 0.247, 0.048, 0.058, 0x3a4039)
      }
      image(tag('归 档', '阅 后 交 回', '#7c2d25', '#ead69c'), 0, 1.47, 0.472, 0.58, 0.18)
      lights(2.2)
    } else if (n.type === 'valve') {
      top('排水阀 ' + (n.index + 1), '谷 河      /      0' + (n.index + 1), '#9f4117')
      box(0, 1.26, 0.11, 1.26, 1.67, 0.21, 0x486264)
      box(0, 1.26, 0.218, 1.08, 1.43, 0.043, 0x344749)
      image(tag('校准 ↑ ↑ ↑', '别 让 指 针 倒 转', '#fcf2ca', '#733128'), 0, 1.77, 0.261, 0.91, 0.3)
      for (let k = -1; k <= 1; k++) {
        box(k * 0.33, 0.89, 0.2, 0.146, 1.52, 0.19, 0x88735b)
        const wheel = new T.Mesh(
          new T.TorusGeometry(0.147, 0.026, 8, 20),
          new T.MeshLambertMaterial({ color: 0xf66824 }),
        )
        const [x, z] = pos(k * 0.353, 0.375)
        wheel.position.set(x, 1.26, z)
        wheel.rotation.y = angle
        world.add(wheel)
        box(k * 0.353, 1.26, 0.369, 0.036, 0.315, 0.035, 0xc65828)
        box(k * 0.353, 1.26, 0.369, 0.32, 0.03, 0.033, 0xc65828)
      }
      lights(2.14)
    } else if (n.type === 'locker') {
      box(0, 1.081, 0.198, 1.02, 2.15, 0.395, 0x333d37)
      box(0, 1.089, 0.41, 0.922, 2.033, 0.048, 0x406b63)
      box(0, 1.089, 0.446, 0.78, 1.94, 0.024, 0x50796e)
      for (const y of [0.24, 1.73])
        for (let j = 0; j < 5; j++) box(0, y + j * 0.055, 0.464, 0.594, 0.029, 0.015, 0x142523)
      box(-0.31, 1.04, 0.493, 0.055, 0.24, 0.056, 0xd6cd96)
      image(tag('躲 藏', 'H I D E', '#baf2dc', '#1b4e40'), 0, 1.48, 0.465, 0.63, 0.2)
    } else if (n.type === 'supply') {
      box(0, 0.375, 0.245, 1.1, 0.56, 0.458, 0x645039)
      box(0, 0.679, 0.255, 1.15, 0.121, 0.503, 0xd18c30)
      for (const k of [-1, 1]) box(k * 0.34, 0.42, 0.49, 0.081, 0.5, 0.046, 0x5c4938)
      image(tag('补给', 'S U P P L Y', '#302621', '#ffc34c'), 0, 0.434, 0.52, 0.55, 0.17)
      image(tag('＋  饮水处', '东 校  /  值 班', '#ffe9bb', '#584029'), 0, 1.46, 0.055, 1.14, 0.356)
      lights(0.845, 0, 0.29)
    } else if (n.type === 'seam') {
      for (let j = 0; j < 12; j++)
        box(0.029 * Math.sin(j * 1.52), 0.13 + 0.224 * j, 0.012, 0.027, 0.26, 0.028, 0x99fbe9, true)
      box(0, 2.68, 0.04, 1.19, 0.043, 0.04, 0x7bffe6, true)
      image(tag('临时借道', '微 光  /  失 物', '#a6ffe1', '#1d3b39'), 0, 1.6, 0.07, 0.92, 0.287)
      for (let j = 0; j < 5; j++) box(-0.43 + j * 0.2, 0.046, 0.059, 0.09, 0.073, 0.09, 0x89edd0, true)
    } else if (n.type === 'choice') {
      box(0, 1.2, 0.06, 2.46, 2.4, 0.123, 0x263336)
      for (const k of [-1, 1]) {
        box(k * 0.549, 1.19, 0.14, 1.065, 2.22, 0.055, 0x487372)
        box(k * 0.553, 1.65, 0.18, 0.81, 0.87, 0.03, 0xf7c885, true)
        box(k * 0.14, 0.98, 0.24, 0.075, 0.44, 0.071, 0xac8964)
      }
      image(tag(n.index ? '≠   ↶' : '=   ↑', ''), 0, n.index ? 2.67 : 3.5, 0.25, 1.45, 0.45)
    } else if (n.type === 'gate') {
      const w = isTunnel ? 3.35 : 2.35
      box(0, 1.28, 0.086, w, 2.52, 0.168, isTunnel ? 0xd59a4f : 0x23343a)
      if (isTunnel) {
        box(0, 1.74, 0.22, 3.08, 0.93, 0.085, 0x213137)
        box(0, 0.948, 0.231, 3.23, 0.18, 0.064, 0xf9e8bf)
        box(0, 0.364, 0.283, 3.49, 0.265, 0.186, 0x18212a)
        for (const k of [-1, 1]) {
          box(k * 1.21, 0.65, 0.273, 0.55, 0.246, 0.086, 0xf53620, true)
          box(k * 1.24, 0.21, 0.14, 0.46, 0.42, 0.13, 0x141215)
          box(k * 0.42, 1.57, 0.287, 0.61, 0.25, 0.105, 0x111819)
        }
        image(tag('东校园末班车', '路 线  0 0', '#ffcb6c', '#302314'), 0, 2.42, 0.278, 1.98, 0.56)
      } else {
        for (const k of [-1, 1]) {
          const door = new T.Mesh(
            new T.BoxGeometry(0.866, 2.22, 0.06),
            new T.MeshLambertMaterial({ color: 0x8f9b94 }),
          )
          const [x, z] = pos(k * 0.444, 0.201)
          door.position.set(x, 1.126, z)
          door.rotation.y = angle
          world.add(door)
          doors.push({ k, door, pos })
        }
        image(
          tag(
            '↓　' + locations[nextFloor(map.level)].number,
            [map.times, '↑ ↑ ↑', map.order?.map((i) => doorNames[i]).join(' · ')][map.level] ??
              locations[nextFloor(map.level)].title,
            '#cafbd9',
            '#153d35',
          ),
          0,
          2.48,
          0.22,
          1.47,
          0.45,
        )
        box(1.025, 1.17, 0.23, 0.202, 0.446, 0.044, 0x15211e)
        lights(1.236, 1.03, 0.29)
      }
    }
  }
  if (map.level === landing) {
    // The glass at the far threshold is the only pane with a numbered sign.
    const plane = new T.Mesh(new T.PlaneGeometry(3.43, 2.97), new T.MeshBasicMaterial())
    plane.position.set(2 * tile, 1.701, tile * 0.5 + 0.42)
    world.add(plane)
    kit.block(2 * tile, 3.21, tile * 0.5 + 0.42, 3.6, 0.1, 0.15, 0x2a352f)
    kit.block(2 * tile, 0.18, tile * 0.5 + 0.42, 3.6, 0.1, 0.15, 0x25332c)
    sign = plane
  }

  const signs = new Map()
  function mark(i, yaw, color, y = 0.142) {
    const texture = pic('arrow' + color, () => arrow(color))
    const mesh = flat(texture, 1.26, 1.55)
    const { x, z } = point(map, i)
    mesh.position.set(x, y, z)
    mesh.rotation.set(-Math.PI / 2, -yaw, 0, 'YXZ')
    world.add(mesh)
    return mesh
  }
  for (const { i, dir } of map.signs) mark(i, (dir * Math.PI) / 2, '#9effba', 0.035)
  const beam = new T.Mesh(
    new T.SphereGeometry(0.094, 12, 8),
    new T.MeshBasicMaterial({ color: 0xffd28a }),
  )
  world.add(beam)
  const wave = isTunnel ? blackout(map, world) : null
  let last = ''
  return (s, p, a, t) => {
    const open = unlocked(s, map)
    for (const { lamp, target } of circuit)
      lamp.material.color.set(checked(s, target) ? 0x63f3ad : 0x9e4933)
    for (const { n, lamp } of pool) {
      const done = n.type === 'gate' ? open : n.type === 'supply' ? p.taken & (1 << n.id) : checked(s, n)
      const wrong = n.type === 'clock' && s.rejected === n.id && s.fault > s.at
      lamp.material.color.set(wrong ? 0xfb3a1c : done ? 0x4ef1bb : 0xff9631)
      lamp.scale.setScalar(done ? 1 : 1 + Math.sin(t * 4) * 0.18)
    }
    for (const { k, door, pos } of doors) {
      const [x, z] = pos(k * (open ? 0.91 : 0.444), 0.201)
      door.position.x = x
      door.position.z = z
    }
    beam.visible = !!s.lure
    if (beam.visible) beam.position.set(s.lure.x, 0.21 + Math.sin(t * 8) * 0.062, s.lure.z)
    wave?.(s, a, t)
    if (sign && lap !== s.lap) {
      lap = s.lap
      const mirrors = reflection(round, s.done)
      sign.material.map?.dispose()
      sign.material.map = windowView(mirrors.wall, mirrors.water, round, s.done)
      sign.material.needsUpdate = true
    }
    const index = at(map, a)
    const showing = s.difficulty === 0 && p.guide > s.at + 6 && s.level < lastFloor
    const key = (s.markVersion || 0) + ':' + (showing ? index + '_' + s.done : '-')
    if (last === key) return
    last = key
    const need = new Set()
    function put(i, angle, color, y) {
      const id = [i, angle, color].join(':')
      need.add(id)
      if (!signs.has(id)) signs.set(id, mark(i, angle, color, y))
    }
    for (const q of s.marks) put(q.i, q.yaw, colors[q.seat], 0.137)
    if (showing && map.open[index]) {
      const path = route(map, index, objective(s, map, a).i)
      for (let i = 0; i < Math.min(path.length - 1, 6); i++)
        put(path[i], heading(point(map, path[i]), point(map, path[i + 1])), '#ffce5e', 0.155)
    }
    for (const [id, mesh] of signs)
      if (!need.has(id)) {
        world.remove(mesh)
        mesh.geometry.dispose()
        mesh.material.dispose()
        signs.delete(id)
      }
  }
}
