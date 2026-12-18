import {
  T,
  S,
  abs,
  pi,
  box,
  mesh,
  cyl,
  cube,
  rod,
  paintedTexture,
  sign,
  placement,
  white,
  cream,
  panelLight,
} from './engine.js'
import { barrier, buildingPlan, buildFloors, partition, zone, viewpoint } from './indoorPlan.js'
import { iron, ivory, wallWithDoors } from './indoorKit.js'

// BV1XnhG6PEpY, 00:06 and 09:26. A varnished multi-use floor with green
// markings and portable nets. The recording shows part of the stands only.
function parquet() {
  const texture = paintedTexture(1024, 1280, (c) => {
    const amber = ['#cb8742', '#d5994c', '#d9a25f', '#c28645', '#e1a459', '#da984a']
    for (let i = 0; i < 256; i++)
      for (let k = -1; k < 31; k++) {
        const z = k * 44 + ((i * 13) % 44)
        c.fillStyle = amber[(i * i + 7 * k + 3 * i * k + 36) % 6]
        c.fillRect(i * 4, z, 4, 44)
        c.fillStyle = '#7d3d141e'
        c.fillRect(i * 4, z, 1, 44)
        c.fillRect(i * 4, z, 4, 1)
      }
  })
  const mat = new T.MeshPhongMaterial({ map: texture, shininess: 26, specular: 0x9b7046 })
  mesh(new T.PlaneGeometry(48, 60), mat, 0, 0.016, 0, 1, 1, 1, 0, -pi / 2)
}
function sportsFloor(f) {
  parquet()
  const thread = new T.MeshBasicMaterial({
    map: paintedTexture(512, 64, (c) => {
      c.fillStyle = '#152938a8'
      for (let i = 0; i < 512; i += 4) c.fillRect(i, 0, 1, 64)
      for (let i = 0; i < 64; i += 4) c.fillRect(0, i, 512, 1)
    }),
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const net = new T.PlaneGeometry(6.12, 0.76)
  for (const x of [-15, -5, 5, 15])
    for (const z of [-18, 0, 18]) {
      zone(f, x, z, 8.3, 15.5, '羽毛球场')
      for (const j of [-1, 1]) {
        for (const width of [2.59, 3.05]) box(0x45913b, x + j * width, 0.026, z, 0.067, 0.011, 13.43)
        for (const depth of [1.98, 5.94, 6.7]) box(0x468e3d, x, 0.026, z + j * depth, 6.11, 0.011, 0.063)
        box(0x468e3d, x, 0.027, z + j * 4.34, 0.055, 0.011, 4.7)
        const X = x + j * 3.13
        box(0x244d65, X, 0.159, z, 0.36, 0.29, 0.68)
        cyl(0x386a79, X, 0.8, z, 0.054, 1.56)
        box(0xf0c451, X, 1.36, z, 0.084, 0.27, 0.083)
      }
      mesh(net, thread, x, 1.17, z, 1, 1, 1)
      box(white, x, 1.553, z, 6.3, 0.042, 0.043)
      box(iron, x, 0.79, z, 6.23, 0.027, 0.025)
      barrier(f, x, z, 6.42, 0.19, 1.56)
    }
  for (const j of [-1, 1]) {
    box(white, j * 19.7, 0.03, 0, 0.081, 0.02, 53.87)
    box(white, 0, 0.03, j * 26.9, 39.4, 0.02, 0.082)
  }
}
const run = 0.52,
  rise = 0.16,
  steps = 18
const stepAt = (t) => Math.min(steps, Math.max(0, Math.floor((t - 24) / run) + 1))
function bleachers(f, side) {
  const edge = side * (24 + steps * run)
  for (let i = 0; i < steps; i++) {
    const x = side * (24 + (i + 0.5) * run),
      y = (i + 1) * rise
    box(0xacaa9f, x, y / 2, 0, run, y, 56.2)
    box(ivory, x - side * 0.217, y - 0.008, 0, 0.084, 0.033, 56.17)
    if (i % 2 === 0) continue
    for (let z = -26; z <= 26; z += 0.79) {
      if (Math.min(abs(z), abs(abs(z) - 17.4)) < 1.58) continue
      const X = x - side * 0.16
      box(0x294760, X, y + 0.19, z, 0.42, 0.38, 0.52)
      box(0x5089b1, X, y + 0.4, z, 0.57, 0.091, 0.69)
      box(i === 9 || i === 11 ? 0x7db3ce : 0x3c729d, X + side * 0.24, y + 0.657, z, 0.092, 0.55, 0.68)
    }
    for (const j of [-1, 1])
      for (const [z, length] of [
        [8.72, 14.25],
        [22.62, 7.08],
      ])
        barrier(f, x - side * 0.16, j * z, 0.58, length, y + 0.94)
  }
  box(0xbcb6a3, (edge + side * 36.68) / 2, 1.44, 0, 3.35, 2.88, 56.2)
  for (const j of [-1, 1]) {
    const x = side * 30.32
    partition(f, 0xc6bdaa, x, j * 28.18, 12.7, 0.17, 3.83)
    box(iron, x, 3.88, j * 28.18, 12.71, 0.12, 0.19)
  }
}
export function gymHall(cx, cz, north, south, front) {
  const p = buildingPlan(cx, cz, 61 * S, 66 * S, '体育馆', [north], 23.02)
  const staircase = (z) => Math.min(7, Math.max(0, Math.floor((z - 31.05) / 0.49) + 1))
  p.entries.push({ x: 0, side: -1, half: 2.94, length: front, height: () => north })
  p.portals = [
    [0, -p.d, pi],
    [0, p.d, 0],
  ]
  p.surface = (x, z) => {
    if (z >= 31.05) return north + (staircase(z) * (south - north)) / 7
    if (abs(x) >= 24 && abs(z) < 28.22) return north + stepAt(abs(x)) * rise
  }
  p.surfaceName = (x, z) => (z > 34.49 ? '南门门厅' : z >= 31.05 ? '南门内梯' : '看台')
  buildFloors(p, (f) => {
    f.name = '主场地'
    placement.interior = false
    box(0xb38752, 0, -north / 2, 0, p.w * 2, north, p.d * 2)
    box(0xe7d7b7, 0, -0.11, -p.d - front / 2, 6.03, 0.22, front)
    for (let k = 0; k < 7; k++) {
      const h = ((k + 1) * (south - north)) / 7
      box(0xb89e82, 0, h / 2, 31.05 + (k + 0.5) * 0.49, 2 * p.w, h, 0.49)
      box(cream, 0, h - 0.012, 31.08 + k * 0.49, 2 * p.w, 0.027, 0.054)
    }
    box(0xe6d9bf, 0, (south - north) / 2, (34.48 + p.d) / 2, 2 * p.w, south - north, p.d - 34.48)
    for (const j of [-1, 1]) {
      partition(f, ivory, j * (p.w - 0.29), 0, 0.58, p.d * 2)
      box(0xb86348, j * p.w, 9.42, 0, 0.37, 23.02, p.d * 2)
      const z = j * (p.d - 1.28)
      wallWithDoors(f, -p.w, p.w, z, [[0, j === 1 ? 3.78 : 2.91]], 0xf0d89f, 5.21)
      box(0xacaea7, 0, 6.91, z - j * 0.16, p.w * 2, 3.26, 0.29)
      for (let k = -7; k <= 7; k++) {
        box(0x6f848b, k * 4.75, 10.07, z - j * 0.16, 4.12, 2.87, 0.19)
        box(0xdcded6, k * 4.75, 10.07, z - j * 0.31, 0.11, 2.91, 0.09)
      }
      box(iron, 0, 14.41, z - j * 0.35, 15.63, 5.51, 0.57)
      sign(
        '博学    审问    慎思    明辨    笃行',
        0,
        6.64,
        z - j * 0.39,
        24.2,
        1.61,
        j === 1 ? pi : 0,
        '#a6a7a3',
        '#363a41',
      )
      sign(j === 1 ? '南门  ↑' : '北门  ↑', 0, 4.57, z - j * 0.23, 3.78, 0.69, j === 1 ? pi : 0)
      for (let k = -4; k <= 4; k++) {
        const Z = k * 8.38
        box(0x869799, j * 36.39, 12.68, Z, 0.16, 6.59, 7.48)
        box(white, j * 36.25, 12.68, Z, 0.17, 6.66, 0.17)
      }
    }
    for (let k = -4; k <= 4; k++) {
      const Z = k * 8.5
      for (const y of [17.65, 19.28]) box(0x718080, 0, y, Z, 73.41, 0.22, 0.23)
      for (let i = -9; i < 9; i++)
        rod(0x819190, [i * 4, 17.71, Z], [(i + 1) * 4, 19.25, Z], 0.118, null, cube)
      for (let i = -3; i <= 3; i++) {
        box(iron, i * 9.32, 17.29, Z, 3.36, 0.28, 1.37)
        mesh(panelLight, 0xfffeec, i * 9.32, 17.12, Z, 3.19, 0.14, 1.24)
      }
    }
    for (const j of [-1, 1]) bleachers(f, j)
    sportsFloor(f)
  })
  viewpoint(p, '体育馆主场地', 0.1, -28, 17, 1, 0.23)
  viewpoint(p, '体育馆看台', 24 + 12.4 * run, -0.35, -91, 1, 0.018)
}
