import { T, gl } from '../engine.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import {
  paint,
  wallpaper,
  boards,
  carpet,
  landscape,
  trace,
  leaflet,
  dialFace,
  sunrise,
  lampGlass,
  bough,
} from './art.js'
const pi = Math.PI
const wood = 0x552b1d,
  cherry = 0x803e21,
  shadow = 0x21171b,
  black = 0x15191a,
  gold = 0xc69149,
  gilt = 0xffd687,
  ivory = 0xfbe3b4,
  caramel = 0xb77838,
  wine = 0x621e1d,
  teal = 0x284644

// Each station has a camera position and a look target. The player can also
// inspect the rest of the room by dragging away from the composed view.
export const shots = {
  home: [-0.12, 1.56, 3.22, -0.08, 1.16, -2.44],
  intro: [-2.78, 1.56, 3.16, 0.62, 1.32, -1.84],
  door: [-0.92, 1.53, -0.89, -0.59, 1.4, -3.57],
  lamp: [-0.7, 1.38, -3.24, 1.15, 1, 1.45],
  shutter: [-1.71, 1.49, -0.49, -4.45, 1.61, -0.65],
  bed: [1.25, 1.54, 0.62, 3.2, 1.12, -2.24],
  floor: [1.82, 1.41, -2.65, 3.11, 0.09, -3.04],
  plate: [1.24, 1.47, 1.43, 4.07, 1.22, 1.88],
  glass: [1.93, 2.02, 2.7, 3.88, 1.95, 1.86],
  plaster: [1.13, 1.61, -2.39, 0.91, 1.57, -3.6],
  bolt: [-0.57, 1.33, -2.57, -0.12, 1.18, -3.38],
  ceiling: [2.08, 2.17, -1.59, 2.16, 3.96, -2.18],
  bedside: [1.98, 1.31, -0.11, 1.82, 0.67, -2.45],
  lab: [-2.32, 1.56, -6.96, -0.93, 1.41, -3.69],
  garden: [-10.03, 1.41, -2.23, -4.5, 1.76, -0.58],
  stone: [0.41, 1.26, -0.55, 1.5, 0.44, -2.14],
  sound: [-1.09, 1.45, 1.2, -3.34, 1.24, 2.34],
  press: [-1.47, 1.37, -1.02, -2.78, 1.18, -3.01],
  leave: [-0.75, 1.58, -4.79, -0.73, 1.68, -9.11],
}
export const pins = {
  door: [-0.75, 1.61, -3.46],
  shutter: [-4.24, 1.52, -0.68],
  bed: [3.08, 1.03, -2.66],
  plate: [3.77, 1.48, 1.86],
  stone: [1.38, 0.52, -2.08],
  sound: [-3.28, 1.4, 2.41],
  press: [-2.65, 1.27, -2.89],
}
export function makeRoom() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(57, 1, 0.04, 38)
  scene.background = new T.Color(0x11100d)
  scene.fog = new T.FogExp2(0x351f13, 0.046)
  const cache = new Map()
  const plain = (color) => {
    if (color.isMaterial) return color
    if (!cache.has(color))
      cache.set(
        color,
        new T.MeshPhongMaterial({
          color,
          shininess: color === gold || color === gilt ? 44 : 11,
          specular: color === gold || color === gilt ? 0xad8e54 : 0x211716,
        }),
      )
    return cache.get(color)
  }
  const printed = (map, extra = {}) => new T.MeshLambertMaterial({ map, ...extra })
  const luminous = (color, map = null) => new T.MeshBasicMaterial({ map, color })
  const rectangular = new T.BoxGeometry(),
    tube = new T.CylinderGeometry(1, 1, 1, 26),
    orb = new T.SphereGeometry(1, 18, 12)
  function put(parent, g, c, x, y, z, w = 1, h = 1, d = 1, cast = true) {
    const m = new T.Mesh(g, plain(c))
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.castShadow = cast
    m.receiveShadow = true
    parent.add(m)
    return m
  }
  const box = (p, c, x, y, z, w, h, d) => put(p, rectangular, c, x, y, z, w, h, d)
  const cyl = (p, c, x, y, z, r, h) => put(p, tube, c, x, y, z, r, h, r)
  const ball = (p, c, x, y, z, w, h = w, d = w) => put(p, orb, c, x, y, z, w, h, d)
  function cone(p, c, x, y, z, a, b, h) {
    return put(p, new T.CylinderGeometry(a, b, h, 36), c, x, y, z)
  }
  function group(p, x, y, z, a = 0) {
    const q = new T.Group()
    q.position.set(x, y, z)
    q.rotation.y = a
    p.add(q)
    return q
  }
  function face(p, c, x, y, z, w, h, yaw = 0, tilt = 0) {
    const m = put(p, new T.PlaneGeometry(w, h), c, x, y, z, 1, 1, 1, false)
    m.rotation.set(tilt, yaw, 0, 'YXZ')
    return m
  }
  const smudge = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: paint(64, 64, (c) => {
      let g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
      g.addColorStop(0, '#100806db')
      g.addColorStop(0.51, '#12070299')
      g.addColorStop(1, '#14070100')
      c.fillStyle = g
      c.fillRect(0, 0, 64, 64)
    }),
  })
  const shade = (x, z, w, d) => face(scene, smudge, x, 0.022, z, w, d, 0, -pi / 2)
  // Brocade above recessed, stained oak wainscoting.
  const paper = printed(wallpaper())
  function wall(x, z, a, span, left, right) {
    const g = group(scene, x, 0, z, a)
    const segment = (u, v, b, t) => {
      const w = v - u,
        X = (u + v) / 2
      if (w <= 0) return
      face(g, paper, X, (b + t) / 2, 0, w, t - b)
      if (!b) {
        box(g, wood, X, 0.427, 0.043, w, 0.854, 0.09)
        for (const [y, h, d, c] of [
          [0.09, 0.18, 0.19, shadow],
          [0.19, 0.031, 0.17, caramel],
          [0.78, 0.043, 0.143, caramel],
          [0.86, 0.11, 0.18, cherry],
          [0.923, 0.019, 0.185, gold],
        ]) {
          box(g, c, X, y, d / 2, w, h, d)
        }
        const n = Math.max(1, Math.round(w / 0.91))
        for (let i = 0; i < n; i++) {
          const dx = u + ((i + 0.5) * w) / n
          box(g, cherry, dx, 0.482, 0.093, w / n - 0.099, 0.489, 0.052)
          box(g, wood, dx, 0.482, 0.122, w / n - 0.172, 0.41, 0.015)
        }
      }
    }
    if (left == null) segment(-span / 2, span / 2, 0, 3.96)
    else {
      segment(-span / 2, left, 0, 3.96)
      segment(right, span / 2, 0, 3.96)
      segment(left, right, 2.91, 3.96)
    }
    for (const [y, h, d, c] of [
      [3.56, 0.06, 0.055, wood],
      [3.62, 0.072, 0.078, gold],
      [3.78, 0.28, 0.15, cherry],
      [3.89, 0.16, 0.31, wood],
    ])
      box(g, c, 0, y, d * 0.5, span, h, d)
    return g
  }
  face(scene, printed(boards()), 0, 0, 0, 9, 7.2, 0, -pi / 2)
  face(scene, printed(carpet()), 0, 0.011, -0.08, 7.44, 5.41, 0, -pi / 2)
  const roof = group(scene, 0, 3.96, 0)
  face(roof, 0xb39775, 0, 0, 0, 9, 7.2, 0, pi / 2)
  for (let i = -3; i <= 3; i++) box(roof, wood, i * 1.35, -0.04, 0, 0.108, 0.093, 7.2)
  for (let j = -2; j <= 2; j++) box(roof, cherry, 0, -0.071, j * 1.45, 9, 0.094, 0.1)
  const back = wall(0, -3.6, 0, 9, -1.58, 0.08)
  wall(0, 3.6, pi, 9)
  wall(4.5, 0, -pi / 2, 7.2)
  wall(-4.5, 0, pi / 2, 7.2)
  const door = group(back, -1.58, 0, 0.1)
  for (const j of [-1, 1]) {
    box(back, wood, -0.75 + j * 0.934, 1.46, 0.093, 0.21, 2.92, 0.2)
    box(back, gold, -0.75 + j * 0.834, 1.46, 0.15, 0.038, 2.91, 0.18)
    box(back, cherry, -0.75, 2.96 + j * 0.08, 0.109, 2.22, 0.13, 0.225)
  }
  box(door, wood, 0.83, 1.455, 0, 1.66, 2.91, 0.135)
  for (const k of [0, 1])
    for (const [y, h] of [
      [0.51, 0.671],
      [1.761, 1.642],
      [2.702, 0.201],
    ]) {
      box(door, cherry, 0.461 + k * 0.75, y, 0.075, 0.637, h, 0.04)
      box(door, wood, 0.461 + k * 0.75, y, 0.1, 0.552, h - 0.112, 0.04)
    }
  const handle = group(door, 1.41, 1.031, 0.125)
  box(handle, black, 0, 0, 0, 0.177, 0.404, 0.05)
  ball(handle, gold, 0, 0.061, 0.118, 0.098)
  cyl(handle, gilt, 0, -0.104, 0.05, 0.02, 0.072)
  box(door, black, 1.431, 1.238, 0.143, 0.382, 0.13, 0.065)
  const latch = group(door, 1.512, 1.239, 0.198)
  cyl(latch, gold, 0, 0, 0, 0.034, 0.462).rotation.z = pi / 2
  ball(latch, black, -0.046, 0.005, 0.036, 0.024)
  for (const x of [1.36, 1.56]) box(door, caramel, x, 1.239, 0.243, 0.033, 0.117, 0.023)
  const letter = face(
    door,
    printed(leaflet('晨  报', '一桩超自然的罪案', '剪 报')),
    0.831,
    1.687,
    0.153,
    0.562,
    0.749,
  )
  letter.rotation.z = -0.066
  ball(door, gold, 0.845, 2.015, 0.17, 0.021)
  // Beyond the threshold, the laboratory described in chapters VI and XI.
  const day = group(scene, -0.75, 0, -3.6)
  const wallLab = 0x6e7569
  for (const j of [-1, 1]) {
    box(day, wallLab, j * 3.2, 2, -0.05, 4.64, 4, 0.085)
    box(day, wood, j * 0.94, 1.45, -0.16, 0.17, 2.91, 0.21)
    box(day, wood, j * 3.29, 0.45, -0.16, 4.5, 0.9, 0.14)
    for (const h of [0.53, 1.67, 2.61]) {
      box(door, cherry, 0.83 + j * 0.371, h, -0.082, 0.65, h === 1.67 ? 1.28 : 0.46, 0.045)
    }
  }
  box(day, wallLab, 0, 3.43, -0.05, 1.8, 1.12, 0.085)
  box(day, cherry, 0, 2.95, -0.153, 2.17, 0.16, 0.2)
  // The key plate on the professor's side has no sliding bolt.
  box(door, shadow, 1.41, 1.03, -0.098, 0.146, 0.38, 0.044)
  box(door, gold, 1.41, 1.03, -0.13, 0.123, 0.321, 0.026)
  ball(door, black, 1.41, 0.957, -0.15, 0.021, 0.023, 0.009)
  box(door, black, 1.41, 0.935, -0.158, 0.023, 0.046, 0.005)
  ball(door, gold, 1.41, 1.086, -0.218, 0.085)
  for (const j of [-1, 1]) {
    box(day, caramel, j * 3.29, 0.93, -0.2, 4.48, 0.073, 0.16)
    box(day, caramel, j * 0.86, 1.48, -0.26, 0.046, 2.97, 0.058)
  }
  for (const h of [0.29, 1.5, 2.68]) cyl(door, gold, 0.032, h, -0.11, 0.025, 0.165)
  box(day, caramel, 0, 3.07, -0.19, 2.32, 0.086, 0.25)
  box(day, wood, 0, 3.15, -0.11, 2.46, 0.078, 0.44)
  box(day, luminous(0xffc578), 0, 0.009, -0.09, 1.62, 0.018, 0.16)
  const sconce = group(day, 1.39, 1.94, -0.165)
  cyl(sconce, wood, 0, 0, 0, 0.108, 0.072).rotation.x = pi / 2
  cyl(sconce, gold, 0, 0, -0.162, 0.021, 0.26).rotation.x = pi / 2
  cyl(sconce, gold, 0, 0.02, -0.276, 0.123, 0.051)
  cone(sconce, luminous(0xffdb97), 0, 0.201, -0.276, 0.102, 0.157, 0.306)
  cyl(sconce, gold, 0, 0.364, -0.276, 0.111, 0.025)
  box(day, wallLab, 0, 2, -6.78, 11, 4, 0.12)
  box(day, wallLab, 0, 4, -3.4, 11, 0.1, 6.8)
  box(day, wood, 0, 0.43, -6.67, 11, 0.86, 0.18)
  box(day, caramel, 0, 0.88, -6.53, 11, 0.086, 0.095)
  box(day, shadow, 0, -0.065, -3.4, 11, 0.12, 6.8)
  const tiles = paint(
    128,
    128,
    (c) => {
      c.fillStyle = '#665648'
      c.fillRect(0, 0, 128, 128)
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i === 0 || i === 3 ? '#d6be94' : '#7f7369'
        c.fillRect(64 * (i % 2) + 1, 64 * (i >> 1) + 1, 62, 62)
      }
    },
    9,
    6,
  )
  face(day, printed(tiles), 0, 0.002, -3.4, 11, 6.8, 0, -pi / 2)
  const vista = luminous(0xfffbec, sunrise())
  for (let j of [-1, 1]) {
    box(day, wallLab, j * 5.46, 2, -3.4, 0.1, 4, 6.81)
    const window = group(day, 1.75 * j, 2.18, -6.67)
    face(window, vista, 0, 0, 0.026, 2.16, 2.1)
    for (const a of [-1, 1]) {
      box(window, wood, 1.12 * a, 0, 0.08, 0.126, 2.34, 0.21)
      box(window, wood, 0, a * 1.103, 0.082, 2.34, 0.145, 0.21)
    }
    box(window, cherry, 0, -1.13, 0.23, 2.56, 0.1, 0.31)
    for (let n = -2; n <= 2; n++) cyl(window, black, n * 0.343, 0, 0.15, 0.018, 2.09)
    box(window, shadow, 0, 0.26, 0.171, 2.16, 0.046, 0.048)
    box(window, wood, 0, 0, 0.175, 0.071, 2.13, 0.069)
  }
  const clock = group(day, 0, 2.35, -6.46)
  box(clock, wood, 0, -0.178, 0, 0.67, 1.11, 0.27)
  for (const j of [-1, 1])
    box(clock, cherry, 0.168 * j, 0.454, 0, 0.462, 0.091, 0.438).rotation.z = -0.47 * j
  cyl(clock, gold, 0, 0, 0.17, 0.316, 0.082).rotation.x = pi / 2
  const clockFace = put(
    clock,
    new T.CircleGeometry(0.277, 40),
    luminous(0xffedbc, dialFace()),
    0,
    0,
    0.214,
  )
  clockFace.castShadow = false
  box(clock, black, 0, -0.484, 0.157, 0.312, 0.363, 0.043)
  const swing = group(clock, 0, -0.31, 0.195)
  cyl(swing, gold, 0, -0.131, 0, 0.012, 0.245)
  ball(swing, gold, 0, -0.251, 0, 0.081, 0.081, 0.016)
  const bench = group(day, -0.1, 0, -3.68)
  box(bench, wood, 0, 0.669, 0, 4.36, 0.36, 1.43)
  box(bench, cherry, 0, 0.884, 0, 4.57, 0.096, 1.5)
  box(bench, teal, 0, 0.949, 0, 4.6, 0.073, 1.51)
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      box(bench, wood, a * 2.02, 0.311, b * 0.592, 0.16, 0.601, 0.16)
      cyl(bench, gold, a * 2.02, 0.109, b * 0.592, 0.119, 0.025)
    }
  for (let i = 0; i < 5; i++)
    book(bench, -1.55, 0.99 + 0.054 + i * 0.104, -0.021, 0.659, 0.562, 0.104, i % 2 ? wine : teal)
  const paperSheet = face(bench, ivory, -0.44, 1.001, 0.197, 0.73, 0.698, 0, -pi / 2)
  paperSheet.rotation.z = 0.154
  for (let j = 0; j < 4; j++) {
    const x = 0.66 + j * 0.386,
      h = [0.42, 0.24, 0.58, 0.37][j]
    const c = j % 2 ? 0x648883 : 0x995526
    ball(bench, c, x, 1.124, 0.11, 0.131, 0.146, 0.133)
    cyl(bench, c, x, 1.113 + h * 0.5, 0.11, 0.044, h)
    cyl(bench, caramel, x, 1.12 + h, 0.11, 0.057, 0.068)
    cyl(bench, ivory, x, 1.14, 0.11, 0.137, 0.068)
  }
  const rod = group(bench, -0.92, 0.99, -0.22)
  cyl(rod, gold, 0, 0.012, 0, 0.234, 0.032)
  cyl(rod, gold, 0, 0.537, 0, 0.021, 1.068)
  cyl(rod, gold, 0.123, 0.871, 0, 0.02, 0.49).rotation.z = pi / 2
  ball(rod, teal, 0.323, 0.613, 0, 0.135, 0.144, 0.135)
  cyl(rod, teal, 0.323, 0.811, 0, 0.046, 0.31)
  const ink = group(day, -1.37, 0, -1.31, 0.45)
  box(ink, wood, -0.5, 0.311, 0, 1.121, 0.622, 0.889)
  box(ink, cherry, -0.5, 0.711, 0, 1.291, 0.178, 1.011)
  book(ink, -0.18, 0.852, 0, 0.55, 0.711, 0.111, teal)
  cyl(ink, black, -0.804, 0.881, 0.008, 0.088, 0.168)
  cyl(ink, gold, -0.84, 1.033, 0.008, 0.014, 0.472).rotation.z = -0.49
  const rack = group(day, 1.89, 0, -0.553)
  for (const side of [-1, 1]) box(rack, wood, side * 0.59, 0.76, 0, 0.075, 1.53, 0.51)
  for (let i = 0; i < 3; i++) {
    const h = 0.126 + i * 0.58
    box(rack, cherry, 0, h, 0, 1.376, 0.069, 0.58)
    for (let j = 0; j < 4; j++) {
      const x = -0.395 + j * 0.258,
        neck = h + 0.239 + 0.048 * ((i + j) % 4)
      const glass = [teal, 0xb07135, 0x445d66, 0x544428][(j + i) % 4]
      cyl(rack, glass, x, h + 0.156, 0, 0.089, 0.242)
      cyl(rack, glass, x, neck, 0, 0.047, 0.156)
      cyl(rack, caramel, x, neck + 0.086, 0, 0.049, 0.04)
      cyl(rack, ivory, x, h + 0.16, 0, 0.091, 0.071)
    }
  }

  for (const j of [-1, 1]) box(back, wood, -0.75 + 0.829 * j, 1.48, -0.24, 0.055, 2.96, 0.69)
  const print = face(
    back,
    printed(trace(), { transparent: true, depthWrite: false }),
    0.758,
    1.61,
    0.01,
    1.43,
    0.715,
  )
  print.rotation.z = 0.163
  // Cracked plaster is legible in grazing light. The brass stud above moves
  // with the bolt and has no fracture rim.
  function crater(parent, x, y, z, angle) {
    const hole = group(parent, x, y, z)
    hole.rotation.x = angle
    ball(hole, 0x22120d, 0, 0, 0.005, 0.031, 0.028, 0.007)
    const chips = group(hole, 0, 0, 0.009)
    for (let i = 0; i < 12; i++) {
      const arm = group(chips, 0, 0, 0)
      arm.rotation.z = (i * pi) / 6 + 0.21 * Math.cos(i * 13.7)
      const l = 0.025 + 0.022 * (1 + Math.cos(i * 34))
      const crack = group(arm, 0.021, 0, 0)
      crack.rotation.z = 0.22 * Math.sin(i * 11)
      box(crack, 0x643918, l * 0.28, 0, 0, l * 0.56, 0.003, 0.003)
      box(
        crack,
        0x724a2a,
        l * 0.76,
        l * 0.069 * (i % 2 ? 1 : -1),
        0,
        l * 0.47,
        0.002,
        0.002,
      ).rotation.z = i % 2 ? 0.31 : -0.31
      box(arm, i % 3 ? 0xdcb985 : 0x966837, 0.031, 0, 0.004, 0.015, 0.013, 0.012).rotation.y = i * 0.78
    }
    return chips
  }
  const chips = crater(back, 0.61, 1.49, 0.019, 0)
  const pit = crater(roof, 2.16, -0.007, -2.18, pi / 2)
  const win = group(scene, -4.5, 0, -0.68, pi / 2)
  const outside = face(win, luminous(0xbbdeff, landscape()), 0, 1.984, 0.074, 2.44, 2.371)
  const garden = group(scene, -4.5, 0, -0.68, -pi / 2)
  box(garden, 0x756856, 0, 2, 0.05, 13, 5.52, 0.082)
  box(garden, 0x483828, 0, 0.42, 0.11, 13, 0.82, 0.163)
  box(garden, 0x18231b, 0, -0.054, 2.9, 19, 0.103, 9)
  box(garden, 0xa58963, 0, 0.88, 0.2, 2.8, 0.17, 0.41)
  face(garden, luminous(0xffffff, lampGlass()), 0, 1.99, 0.122, 2.38, 2.15)
  const branches = face(
    garden,
    new T.MeshBasicMaterial({ map: bough(), transparent: true, depthWrite: false }),
    0,
    2.31,
    1.45,
    4.64,
    3.2,
  )
  box(garden, 0x827254, 0, 3.26, 0.193, 3.18, 0.134, 0.32)
  box(garden, 0x9b8869, 0, 3.37, 0.205, 3.35, 0.071, 0.49)
  box(garden, black, 0, 2.35, 0.217, 2.32, 0.057, 0.059)
  for (let i = -3; i <= 3; i++) {
    cyl(garden, black, 0.343 * i, 2, 0.21, 0.026, 2.27)
    cyl(garden, 0x463932, 0.343 * i, 2.35, 0.21, 0.046, 0.084)
  }
  for (const j of [-1, 1]) {
    box(garden, wood, j * 1.25, 1.99, 0.17, 0.145, 2.37, 0.198)
    box(garden, wood, 0, 1.99 + j * 1.08, 0.17, 2.6, 0.16, 0.15)
    for (let i = 0; i < 7; i++)
      box(garden, i % 2 ? 0x978364 : 0x8b7a61, 1.421 * j, 1.116 + 0.314 * i, 0.163, 0.265, 0.303, 0.141)
    box(garden, 0x47372a, j * 3.75, 1.6, 1.38, 0.28, 3.62, 0.31)
    for (let i = 0; i < 16; i++)
      ball(
        garden,
        i % 2 ? 0x294333 : 0x39503d,
        j * (1.12 + i * 0.23),
        0.26 + 0.12 * Math.cos(i * 17),
        0.65 + 0.22 * Math.sin(i),
        0.48,
        0.32 + i * 0.033,
        0.42,
      )
  }
  box(win, wood, 0, 0.896, 0.15, 2.84, 0.18, 0.5)
  for (const j of [-1, 1]) {
    box(win, wood, j * 1.274, 2, 0.13, 0.17, 2.473, 0.22)
    box(win, caramel, j * 1.205, 2, 0.215, 0.042, 2.433, 0.109)
    box(win, wood, 0, 2 + j * 1.139, 0.133, 2.646, 0.142, 0.189)
  }
  for (let i = -3; i <= 3; i++) cyl(win, black, i * 0.343, 2, 0.151, 0.026, 2.266)
  box(win, black, 0, 2.35, 0.184, 2.32, 0.057, 0.059)
  const shutters = [-1, 1].map((j) => {
    const p = group(win, j * 1.188, 0, 0.22)
    box(p, 0x272626, -j * 0.593, 2, 0, 1.188, 2.1, 0.062)
    for (let i = 0; i < 13; i++)
      box(p, 0x44352a, -j * 0.592, 1.065 + i * 0.154, 0.049, 1.107, 0.138, 0.056).rotation.x = -0.22
    for (const k of [-0.078, -1.107]) box(p, wood, k * j, 2, 0.056, 0.112, 2.142, 0.099)
    for (const y of [1, 1.92, 3]) box(p, cherry, -j * 0.594, y, 0.071, 1.184, 0.11, 0.077)
    box(p, gold, -j * 1.108, 1.78, 0.125, 0.152, 0.13, 0.041)
    return p
  })
  // A gathered pair of curtains. Use a curved strip, so real lamp light catches each pleat.
  function curtain(p, j) {
    const g = new T.PlaneGeometry(0.87, 3.496, 28, 24)
    const a = g.attributes.position
    for (let i = 0; i < a.count; i++) {
      const t = (a.getY(i) + 1.748) / 3.496,
        dx = a.getX(i)
      const fullness = 0.19 + 0.87 * Math.abs(t - 0.39) * 1.56
      a.setXYZ(
        i,
        dx * fullness + j * (1.84 - fullness * 0.29),
        a.getY(i),
        Math.cos(dx * 33) * (0.11 * fullness + 0.017),
      )
    }
    g.computeVertexNormals()
    const cloth = new T.MeshPhongMaterial({ color: 0x6a1e1b, specular: 0x522718, side: T.DoubleSide })
    put(p, g, cloth, 0, 1.803, 0.51)
    box(p, gold, j * 1.776, 1.48, 0.532, 0.279, 0.102, 0.119)
    cyl(p, caramel, j * 1.664, 1.31, 0.627, 0.02, 0.26)
    cone(p, gold, j * 1.664, 1.122, 0.627, 0.045, 0.078, 0.185)
  }
  for (const j of [-1, 1]) curtain(win, j)
  cyl(win, caramel, 0, 3.54, 0.52, 0.042, 4.31).rotation.z = pi / 2

  function book(p, x, y, z, w, d, h, tint) {
    box(p, ivory, x, y, z, w - 0.026, h, d - 0.022)
    for (const j of [-1, 1]) box(p, tint, x, y + (j * h) / 2, z, w, 0.011, d)
    box(p, tint, x, y, z + d / 2, w, h, 0.043)
    for (let j of [-0.38, -0.31, 0.31, 0.38])
      box(p, gold, x + w * j, y, z + d / 2 + 0.024, 0.01, h, 0.01)
  }
  function desk(x, z, angle, width) {
    const p = group(scene, x, 0, z, angle)
    for (const j of [-1, 1])
      for (const k of [-1, 1]) {
        const a = j * (width / 2 - 0.135),
          b = 0.38 * k
        cone(p, wood, a, 0.41, b, 0.056, 0.073, 0.821)
        for (const v of [0.1, 0.62]) ball(p, cherry, a, v, b, 0.094)
        cyl(p, gold, a, 0.158, b, 0.081, 0.026)
      }
    box(p, wood, 0, 0.773, 0, width - 0.1, 0.29, 0.948)
    box(p, cherry, 0, 0.923, 0, width, 0.098, 1.068)
    box(p, caramel, 0, 0.86, 0, width - 0.018, 0.032, 1.042)
    for (let j of [-1, 1]) {
      box(p, cherry, width * 0.234 * j, 0.738, 0.482, width * 0.422, 0.144, 0.037)
      ball(p, gold, width * 0.234 * j, 0.734, 0.526, 0.042)
    }
    return p
  }
  // The only upright table in the original bedroom.
  const dresser = desk(3.79, 1.86, -pi / 2, 2.45)
  shade(3.89, 1.86, 2.64, 3.7)
  const framePivot = group(dresser, 0, 1.95, -0.143)
  ball(framePivot, wood, 0, 0, -0.089, 0.78, 0.94, 0.066)
  ball(framePivot, gold, 0, 0, -0.056, 0.724, 0.878, 0.066)
  const silver = ball(framePivot, 0x626f6e, 0, 0, 0, 0.694, 0.849, 0.052)
  // Only render a second camera during the examination. Keep a readable
  // reflection on devices without a filterable floating point render target.
  const mirror = gl.extensions.has('EXT_color_buffer_float')
    ? new Reflector(new T.CircleGeometry(1, 64), {
        color: 0xaba497,
        textureWidth: 768,
        textureHeight: 768,
        multisample: 0,
        clipBias: 0.003,
      })
    : null
  if (mirror) {
    mirror.scale.set(0.687, 0.84, 1)
    mirror.position.z = 0.054
    framePivot.add(mirror)
  }
  const reflection = mirror
    ? null
    : face(framePivot, printed(trace(), { transparent: true }), -0.11, 0, 0.059, 0.95, 0.48)
  for (const j of [-1, 1]) {
    cyl(dresser, wood, j * 0.782, 1.537, -0.15, 0.055, 1.16)
    ball(dresser, gold, j * 0.782, 2.12, -0.15, 0.088)
  }
  for (let j = 0; j < 4; j++) {
    const x = 0.91 - 1.61 * (j % 2) + 0.08 * j
    cyl(dresser, j % 2 ? gold : teal, x, 1.086, 0.16 - 0.09 * j, 0.086, 0.215)
    cyl(dresser, ivory, x, 1.25, 0.16 - 0.09 * j, 0.041, 0.121)
  }
  box(dresser, black, 0, 1.019, 0.244, 1.036, 0.112, 0.508)
  const panel = box(dresser, luminous(0x785c39), 0, 1.08, 0.244, 1, 0.018, 0.477)
  for (let j of [-1, 1]) box(dresser, teal, j * 0.243, 1.094, 0.244, 0.417, 0.021, 0.404)
  const cot = group(scene, 3.146, 0, -1.761)
  const bedShade = shade(3.087, -1.76, 3.64, 4.41)
  // Show where the iron feet used to rest when the bed is pushed out.
  for (const offset of [-0.986, 0.986]) {
    const track = 3.146 + offset
    ball(scene, 0x472618, track, 0.029, -3.25, 0.07, 0.005, 0.07)
    box(scene, 0x986532, track, 0.027, -2.96, 0.026, 0.004, 0.56)
  }
  for (let j of [-1, 1]) {
    for (let k of [-1, 1]) {
      const h = j === -1 ? 1.79 : 1.08,
        X = k * 0.986,
        Z = j * 1.49
      cyl(cot, shadow, X, h / 2, Z, 0.053, h)
      for (let a of [0.127, 0.53, h - 0.17, h - 0.025]) cyl(cot, gold, X, a, Z, 0.072, 0.047)
      ball(cot, gold, X, h + 0.054, Z, 0.101)
    }
    const bar = j === -1 ? 1.632 : 0.95
    const end = group(cot, 0, 0, 1.49 * j)
    for (const y of [0.411, bar, bar - 0.084]) cyl(end, shadow, 0, y, 0, 0.036, 1.97).rotation.z = pi / 2
    for (let k = -4; k <= 4; k++) {
      cyl(end, shadow, k * 0.188, (bar + 0.41) / 2, 0, 0.018, bar - 0.41)
      ball(end, gold, k * 0.188, bar - 0.14, 0, 0.034)
    }
    box(cot, shadow, j * 0.928, 0.413, 0, 0.113, 0.18, 2.92)
  }
  box(cot, ivory, 0, 0.604, 0, 1.953, 0.294, 2.88)
  ball(cot, ivory, 0.122, 0.784, -1.086, 0.76, 0.158, 0.38).rotation.y = 0.127
  const sheet = new T.PlaneGeometry(2.826, 2.6, 52, 44)
  const pos = sheet.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const a = pos.getX(i),
      b = pos.getY(i),
      u = Math.abs(a),
      t = Math.max(0, u - 0.968)
    const x = Math.sign(a) * (Math.min(0.968, u) + 0.076 * (1 - Math.exp(-t * 29)))
    const y =
      0.78 +
      0.028 * Math.cos(b * 15 + a * 3) +
      0.022 * Math.sin(11 * a + 5 * b) +
      0.123 * Math.exp(-Math.pow((b - 0.845 - a * 0.17) * 10, 2)) -
      t * 1.24
    pos.setXYZ(i, x, y, -b + 0.276 + 0.1 * Math.sin(a * 2.66))
  }
  sheet.computeVertexNormals()
  put(cot, sheet, new T.MeshPhongMaterial({ color: 0xb8996d, side: T.DoubleSide }), 0, 0, 0)
  const table = group(scene, 1.435, 0, -2.12, -0.39)
  const fallen = group(table, 0, 0.471, 0)
  fallen.rotation.z = pi / 2
  shade(1.475, -2.12, 2.24, 1.7)
  box(fallen, ivory, 0, 0.49, 0, 0.928, 0.088, 0.739)
  box(fallen, caramel, 0, 0.413, 0, 0.86, 0.099, 0.683)
  for (let j of [-1, 1])
    for (let k of [-1, 1]) {
      cyl(fallen, cherry, 0.383 * j, -0.021, 0.293 * k, 0.051, 0.802)
      ball(fallen, wood, 0.383 * j, -0.37, 0.293 * k, 0.071)
    }
  ball(fallen, wine, 0.432, 0.536, 0.322, 0.033, 0.005, 0.041)
  const spill = ball(scene, 0x43251c, -1.32, 0.025, 1.177, 0.47, 0.004, 0.22)
  spill.rotation.y = 0.26
  const toppled = group(scene, -1.37, 0.069, 1.144, 0.43)
  cyl(toppled, gold, 0, 0, 0, 0.049, 0.46).rotation.z = pi / 2
  cyl(toppled, wood, 0.166, 0.002, 0, 0.094, 0.061).rotation.z = pi / 2
  const round = group(scene, -0.49, 0.697, 1.018, -0.67)
  round.rotation.z = 1.91
  cyl(round, cherry, 0, 0.273, 0, 0.692, 0.104)
  cyl(round, caramel, 0, 0.354, 0, 0.666, 0.053)
  cyl(round, wood, 0, -0.062, 0, 0.088, 0.62)
  ball(round, caramel, 0, -0.157, 0, 0.139, 0.136, 0.139)
  for (let i = -1; i <= 1; i++)
    box(round, wood, 0, -0.379, 0, 0.863, 0.095, 0.078).rotation.y = (i * pi) / 3
  shade(-0.79, 1.02, 2.49, 1.64)
  function chair(x, z, a) {
    const g = group(scene, x, 0, z, a)
    shade(x, z, 1.536, 1.787)
    g.rotation.x = pi / 2
    g.position.y = 0.308
    box(g, wood, 0, 0.548, 0, 0.593, 0.126, 0.6)
    box(g, wine, 0, 0.622, 0, 0.576, 0.053, 0.573)
    for (let q of [-1, 1]) {
      box(g, cherry, q * 0.251, 0.563, 0.242, 0.066, 1.116, 0.065)
      box(g, wood, q * 0.251, 0.259, -0.232, 0.066, 0.523, 0.064)
    }
    for (let i = -2; i <= 2; i++) box(g, caramel, 0.104 * i, 0.866, 0.266, 0.027, 0.49, 0.04)
    box(g, wood, 0, 1.15, 0.266, 0.586, 0.142, 0.08)
  }
  chair(-1.59, 0.5, 0.3)
  chair(1.529, 0.535, -1.39)
  const press = desk(-2.881, -2.972, 0, 2.093)
  shade(-2.89, -2.95, 3.16, 2.18)
  box(press, teal, 0, 1.012, 0, 1.121, 0.079, 0.774)
  for (let j of [-1, 1]) {
    cyl(press, black, j * 0.51, 1.543, -0.23, 0.046, 1.06)
    for (const y of [1.11, 1.88]) cyl(press, gold, j * 0.51, y, -0.23, 0.064, 0.118)
    ball(press, gold, j * 0.51, 2.084, -0.23, 0.074)
  }
  box(press, teal, 0, 1.393, -0.023, 1.131, 0.088, 0.599)
  box(press, teal, 0, 1.92, -0.219, 1.173, 0.142, 0.211)
  for (let i = 0; i <= 10; i++)
    cyl(press, i % 2 ? caramel : gold, 0, 1.478 + i * 0.057, -0.197, i % 2 ? 0.087 : 0.111, 0.056)
  cyl(press, gold, 0, 2.018, -0.191, 0.022, 1.424).rotation.z = 1.318
  for (const j of [-1, 1]) ball(press, wood, j * 0.681, 2.018 - j * 0.18, -0.191, 0.089)
  const key = group(press, 0.061, 1.101, 0.332, 0.23)
  put(key, new T.TorusGeometry(0.054, 0.011, 10, 28), gilt, -0.116, 0, 0).rotation.x = pi / 2
  cyl(key, gilt, 0.053, 0, 0, 0.013, 0.246).rotation.z = pi / 2
  for (let i of [0.117, 0.168]) box(key, gold, i, 0, 0.026, 0.023, 0.027, 0.068)
  const proof = face(
    press,
    printed(leaflet('夜间号外', '密室悬案', '校 样')),
    0,
    1.062,
    0.262,
    0.625,
    0.481,
    0,
    -pi / 2,
  )
  for (let i = 0; i < 3; i++)
    book(press, 0.785, 1.034 + i * 0.107, 0.09, 0.398, 0.548, 0.108, i % 2 ? teal : wine)
  const horn = desk(-3.437, 2.271, pi / 2, 1.805)
  shade(-3.32, 2.23, 2.2, 2.8)
  box(horn, wood, 0, 1.121, 0, 1.211, 0.29, 0.754)
  for (const y of [0.996, 1.271]) box(horn, caramel, 0, y, 0, 1.298, 0.061, 0.79)
  for (let j of [-1, 1]) box(horn, black, j * 0.4, 1.353, 0, 0.051, 0.29, 0.169)
  const spindle = group(horn, 0, 1.441, 0)
  cyl(spindle, gold, 0, 0, 0, 0.141, 0.735).rotation.z = pi / 2
  // A nick in the wax catches the stylus once per turn.
  box(spindle, 0x57321b, 0.134, 0.145, 0, 0.146, 0.009, 0.016).rotation.y = 0.11
  const pickup = group(horn, 0.126, 1.743, -0.221)
  cyl(pickup, gold, 0, -0.059, 0.128, 0.022, 0.326).rotation.x = -1.13
  cyl(pickup, black, 0, -0.116, 0.266, 0.066, 0.047).rotation.x = pi / 2
  cyl(pickup, gilt, 0, -0.165, 0.249, 0.008, 0.067)
  for (let i = -10; i <= 10; i++) cyl(spindle, shadow, i * 0.031, 0, 0, 0.146, 0.012).rotation.z = pi / 2
  cyl(horn, caramel, -0.46, 1.632, -0.246, 0.055, 0.782)
  const bell = group(horn, -0.458, 1.906, -0.248)
  bell.rotation.set(0.736, 0, -0.98)
  for (let i = 0; i < 5; i++) {
    const r = (k) => 0.056 + 0.45 * (k / 5) ** 3
    cone(bell, i % 2 ? gold : caramel, 0, 0.09 + i * 0.179, 0, r(i + 1), r(i), 0.18)
  }
  cyl(bell, shadow, 0, 0.894, 0, 0.464, 0.022)
  const rim = put(bell, new T.TorusGeometry(0.49, 0.024, 8, 56), gilt, 0, 0.92, 0)
  rim.rotation.x = pi / 2

  // Light pools, shafts and contact shadows. Only the key lamp needs a
  // shadow pass, avoiding six full re-renders for a point light.
  const ambient = new T.HemisphereLight(0xffedd1, 0x976055, 0.7)
  scene.add(ambient)
  function lamp(parent, x, y, z, brightness) {
    const g = group(parent, x, y, z)
    cyl(g, wood, 0, 0.046, 0, 0.165, 0.094)
    cyl(g, gold, 0, 0.165, 0, 0.061, 0.224)
    ball(g, caramel, 0, 0.222, 0, 0.121, 0.078, 0.121)
    const light = new T.PointLight(0xffaf4a, brightness, 6, 1.8)
    light.position.set(0.128, 0.548, 0.154)
    g.add(light)
    const glass = luminous(0xffdf88)
    const shade = cone(g, glass, 0, 0.484, 0, 0.128, 0.241, 0.298)
    shade.castShadow = false
    for (let j of [-1, 1]) cyl(g, gold, 0, 0.484 + 0.15 * j, 0, j === 1 ? 0.132 : 0.245, 0.027)
    ball(g, gold, 0, 0.684, 0, 0.041)
    const t = paint(128, 128, (c) => {
      const grad = c.createRadialGradient(64, 64, 0, 64, 64, 63)
      grad.addColorStop(0, '#ffd78dc9')
      grad.addColorStop(0.27, '#ffbf4e4f')
      grad.addColorStop(1, '#ffb22e00')
      c.fillStyle = grad
      c.fillRect(0, 0, 128, 128)
    })
    const halo = new T.Sprite(
      new T.SpriteMaterial({
        map: t,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    halo.position.set(0.06, 0.54, 0.12)
    halo.scale.setScalar(1.17)
    g.add(halo)
    return { light, halo, glass }
  }
  const flame = lamp(press, -0.791, 0.962, 0.024, 3.3)
  const mirrorLamp = lamp(dresser, -0.861, 0.97, 0.13, 3.6)
  // Replay the one-match experiment before the shutters open (chapter VII).
  // Reuse the press light so the three.js program keeps the same light count.
  const usualFlame = flame.light.position.clone()
  const wick = group(scene, 0, 0, 0)
  const spark = ball(wick, luminous(0xffefb2), 0, 0, 0, 0.024, 0.061, 0.024)
  spark.castShadow = false
  const aura = flame.halo.clone()
  aura.scale.setScalar(0.63)
  aura.position.set(0, 0, 0)
  wick.add(aura)
  const stick = cyl(wick, 0xe0b175, 0.036, -0.095, 0, 0.009, 0.146)
  stick.rotation.z = 0.53
  const matchPositions = [
    [3.75, 1.35, 1.81],
    [-0.56, 1.1, 1.075],
    [1.42, 1.03, -2.06],
  ]
  const pendant = group(scene, 0.319, 0, 0.345)
  cyl(pendant, shadow, 0, 3.511, 0, 0.014, 0.827)
  cone(pendant, wood, 0, 3.135, 0, 0.092, 0.341, 0.201)
  const dome = luminous(0xffcd6a)
  cone(pendant, dome, 0, 2.982, 0, 0.29, 0.352, 0.165).castShadow = false
  cyl(pendant, gold, 0, 2.896, 0, 0.357, 0.034)
  const main = new T.SpotLight(0xffc076, 37, 11, 1.39, 0.88, 1.57)
  main.position.set(0.319, 2.849, 0.34)
  main.target.position.set(0, 0, -1.89)
  main.castShadow = true
  main.shadow.mapSize.set(1024, 1024)
  main.shadow.bias = -0.00054
  main.shadow.normalBias = 0.014
  main.shadow.camera.near = 0.084
  main.shadow.camera.far = 12
  main.shadow.autoUpdate = false
  main.shadow.needsUpdate = true
  scene.add(main, main.target)
  const moon = new T.PointLight(0x80c7ff, 1, 9, 1.56)
  moon.position.set(-3.92, 2.31, -0.693)
  scene.add(moon)
  const glow = new T.PointLight(0xffdfb6, 0, 9, 1.42)
  glow.position.set(-1.21, 2.86, -6.18)
  scene.add(glow)
  const handLight = new T.PointLight(0xffe1a9, 0, 1.65, 1.7)
  scene.add(handLight)
  const dust = new T.BufferGeometry()
  dust.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 480 }, (_, i) => {
        const a = Math.sin(872.42 * i + 0.72) * 911.27
        return (a - Math.floor(a)) * (i % 3 === 1 ? 3.52 : 6.94) - (i % 3 === 1 ? 0 : 3.47)
      }),
      3,
    ),
  )
  const particles = new T.Points(
    dust,
    new T.PointsMaterial({
      color: 0xeacc96,
      size: 0.013,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    }),
  )
  scene.add(particles)
  const spot = new T.Vector3(),
    ray = new T.Vector3(),
    projected = new T.Vector3(),
    to = new T.Quaternion()
  let shadowStamp = -1
  let creakAt = -Infinity,
    playAt = -Infinity,
    jam = false
  let yaw = 0,
    pitch = 0,
    stage = '',
    at = 0,
    slide = 0,
    open = 0,
    shiftX = 0,
    shiftY = 0
  function frame(s, station, dt, markers, instant = false) {
    if (station === 'bed' && s.done.includes('bed')) station = 'floor'
    if (station === 'survey') station = ['glass', 'plaster', 'bolt', 'ceiling'][s.sight]
    if (station === 'sound' && s.needle) station = ['bedside', 'lab', 'garden'][s.ear]
    const [x, y, z, a, b, c] = shots[station] ?? shots.home
    if (station !== stage) {
      yaw = pitch = 0
      // Cut across solid walls instead of moving the camera through them.
      if (!stage || stage === 'lab' || stage === 'garden' || station === 'lab' || station === 'garden')
        instant = true
      stage = station
    }
    const now = performance.now()
    const turn = s.soft ? Infinity : (now - playAt) / 1780
    const creak = s.soft ? Infinity : (now - creakAt) / 1670
    const motion = turn < 1 ? Math.sin(Math.PI * turn) ** 2 : 0
    const k = instant || s.soft ? 1 : 1 - Math.exp(-14 * dt)
    cot.position.z += (-1.761 + (station === 'floor' ? 0.92 : 0) - cot.position.z) * k
    bedShade.position.z = cot.position.z
    const looking = station === 'glass'
    const tilted = s.done.includes('plate') && !(looking && s.pivot)
    const sway = looking && tilted && creak < 1 ? Math.sin(2 * Math.PI * creak) * (1 - creak) : 0
    framePivot.rotation.y += ((tilted ? -0.34 + 0.21 * sway : 0) - framePivot.rotation.y) * k
    if (mirror) mirror.visible = looking || (station === 'plate' && tilted)
    silver.visible = !mirror?.visible
    if (reflection) reflection.visible = looking && tilted
    latch.position.x += ((station === 'bolt' && s.latch ? 1.31 : 1.512) - latch.position.x) * k
    chips.visible = station === 'plaster' && s.beam
    pit.visible = station === 'ceiling' && s.beam
    handLight.intensity = chips.visible || pit.visible ? 1.52 : looking ? 2.4 : 0
    if (looking) handLight.position.set(1.05, 1.81, -2.95)
    if (chips.visible) handLight.position.set(0.24, 1.57, -3.39)
    if (pit.visible) handLight.position.set(1.81, 3.78, -2.33)
    spindle.rotation.x = turn < 1 ? -2 * pi * turn : 0
    const skip = jam && turn < 1 ? Math.sin(pi * Math.max(0, (turn - 0.74) / 0.26)) ** 2 : 0
    pickup.position.x = 0.126 + skip * 0.036
    const up = s.needle && turn >= 1
    pickup.rotation.x += ((up ? -0.7 : -0.26 * skip) - pickup.rotation.x) * k
    if (!s.soft) at += dt
    const dark = station === 'lamp'
    const target = !dark && s.done.includes('shutter') ? 1 : 0
    slide += (target - slide) * k * 0.59
    open += ((s.unlocked ? 1 : 0) - open) * k * 0.49
    if (s.soft || instant) {
      slide = target
      open = s.unlocked ? 1 : 0
    }
    shutters[0].rotation.y = -slide * 1.585
    shutters[1].rotation.y = slide * 1.585
    panel.material.color.setHex(target ? 0xc7efff : 0x574831)
    door.rotation.y = -open * 1.47
    day.visible = open > 0.005 || station === 'lab'
    garden.visible = station === 'garden'
    // Keep the number of active lights stable between shots.
    if (garden.visible) {
      glow.color.setHex(0x92cfff)
      glow.position.set(-7.4, 3.8, 0.52)
      glow.intensity = 11
      branches.rotation.z = 0.012 * Math.sin(at * 1.34)
    } else {
      glow.color.setHex(0xffdfb6)
      glow.position.set(-1.21, 2.86, -6.18)
      glow.intensity = station === 'lab' ? 12 : open * 15
      if (station === 'lab') {
        handLight.position.set(0.62, 2.16, -4.246)
        handLight.intensity = 1.62
      }
    }
    swing.rotation.z = Math.sin(at * 3.2) * 0.143
    letter.visible = !s.done.includes('door')
    proof.visible = !s.key
    key.visible = s.done.includes('press') && !s.key
    outside.material.color.setRGB(0.6 + slide * 0.2, 0.7 + slide * 0.25, 1)
    moon.intensity = dark ? 0.19 : 2.4 + slide * 11
    const dip =
      looking && creak < 1 ? Math.sin(pi * creak) ** 2 : station === 'sound' && jam ? motion : 0
    main.intensity = dark ? 0.55 : 37 - 13 * dip
    ambient.intensity = dark ? 0.14 : 0.7
    flame.halo.visible = mirrorLamp.halo.visible = !dark
    dome.color.setHex(dark ? 0x392518 : 0xffcd6a)
    flame.glass.color.setHex(dark ? 0x392518 : 0xffdf88)
    mirrorLamp.glass.color.copy(flame.glass.color)
    mirrorLamp.light.intensity = dark ? 0 : 3.6 - 1.7 * dip
    const place = matchPositions[s.match]
    wick.visible = dark && !!place
    if (wick.visible) {
      wick.position.set(...place)
      spark.scale.y = 0.055 + 0.011 * Math.sin(7 * at)
      flame.light.parent.worldToLocal(flame.light.position.copy(wick.position))
    } else flame.light.position.copy(usualFlame)
    particles.position.y = Math.sin(at * 0.35) * 0.17
    particles.rotation.y = 0.02 * at
    flame.light.intensity =
      dark && !place ? 0 : (dark ? 6.4 : 3.3) + 0.17 * Math.sin(at * 4.2) + 0.187 * Math.cos(at * 6.1)
    const stamp =
      s.done.length * 8 + Number(s.key) + 2 * Number(s.unlocked) + 4 * Number(station === 'floor')
    if ((slide > 0.001 && slide < 0.999) || (open > 0.001 && open < 0.999) || shadowStamp !== stamp) {
      main.shadow.needsUpdate = true
      shadowStamp = stamp
    }
    const aspect = innerWidth / innerHeight
    camera.aspect = aspect
    camera.fov = aspect < 1 ? Math.min(81, 57 + 27 * (1 - aspect)) : 57
    // Leave room for the evidence sheet without skewing perspective.
    const small = innerWidth <= 660
    const inspecting = station !== 'intro' && station !== 'home'
    const targetX = !small && inspecting ? Math.min(innerWidth * 0.233, 272) : 0
    const targetY = small && station !== 'home' ? innerHeight * (station === 'intro' ? 0.216 : 0.2) : 0
    shiftX += (targetX - shiftX) * k
    shiftY += (targetY - shiftY) * k
    camera.setViewOffset(innerWidth, innerHeight, shiftX, shiftY, innerWidth, innerHeight)
    camera.position.lerp(spot.set(x, y, z), k)
    // A camera faces local -Z. This rotation stays continuous across +/-pi.
    ray.set(x - a, y - b, z - c).normalize()
    const forward = Math.atan2(ray.x, ray.z)
    to.setFromEuler(new T.Euler(-Math.asin(ray.y) + pitch, forward + yaw, 0, 'YXZ'))
    camera.quaternion.slerp(to, k)
    camera.updateMatrixWorld()
    for (const [id, button] of markers) {
      projected.fromArray(pins[id]).project(camera)
      const px = ((projected.x + 1) / 2) * innerWidth,
        py = ((1 - projected.y) / 2) * innerHeight
      button.hidden =
        projected.z > 1 ||
        projected.z < 0 ||
        px < 37 ||
        px > innerWidth - 37 ||
        py < 76 ||
        py > innerHeight - 110
      if (!button.hidden) {
        button.style.left = px + 'px'
        button.style.top = py + 'px'
      }
    }
    gl.render(scene, camera)
  }
  return {
    frame,
    creak() {
      creakAt = performance.now()
    },
    play(stuck) {
      playAt = performance.now()
      jam = stuck
    },
    lift() {
      playAt = -Infinity
    },
    look(dx, dy) {
      yaw -= dx * 0.006
      pitch = T.MathUtils.clamp(pitch - dy * 0.004, -0.86, 0.89)
    },
    center() {
      yaw = pitch = 0
    },
    dispose() {
      const items = new Set()
      mirror?.dispose()
      scene.traverse((o) => {
        if (o.isLight) o.dispose()
        if (o.geometry) items.add(o.geometry)
        if (o.material) {
          items.add(o.material)
          if (o.material.map) items.add(o.material.map)
        }
      })
      for (const obj of items) obj.dispose()
    },
  }
}
