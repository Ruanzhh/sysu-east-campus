// 至善园 11 号. Clockwise along the perimeter, negative z is the street.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {
  T,
  scene,
  pi,
  atan2,
  hypot,
  placement,
  mesh,
  cube,
  box,
  block,
  cyl,
  oval,
  rod,
  sign,
  white,
  steel,
  canvas,
} from './engine.js'
import {
  frame,
  third,
  thirdFrame,
  thirdOutline,
  planShape,
  rotunda,
  kitchenEnd,
  cafeEnd,
  treeBays,
  siteSide,
  northSide,
  porches,
  stairs3,
  well,
  wells,
  levelHeight,
  storey,
  sill,
  slab,
  stair,
  riser,
  tread,
} from './diningPlan.js'
import { thirdRooms } from './thirdRooms.js'

const red = 0xa56053,
  joint = 0x874839,
  dark = 0x203c42,
  enamel = 0x285156,
  stone = 0xd8cfb9,
  metal = 0x96a5a2
const roof = storey(3) + 0.68,
  cap = roof + 0.59
const lit = new T.Color(1.86, 2.03, 1.94)

// Stretching one brick image to fit each bay would change the brick size.
// Use metres for the texture coordinates and merge all wall pieces in one draw.
const masonry = []
function wall(x, y, z, w, h, d) {
  const part = new T.BoxGeometry(w, h, d)
  const { position: p, normal: n, uv } = part.attributes
  for (let i = 0; i < p.count; i++) {
    const u = n.getX(i) ? z + p.getZ(i) : x + p.getX(i)
    const v = n.getY(i) ? z + p.getZ(i) : y + p.getY(i)
    uv.setXY(i, u / 1.92, v / 1.92)
  }
  const t = frame(placement.tr, x, z)
  masonry.push(part.rotateY(t.a).translate(t.x, y, t.z))
}
function finishWalls() {
  const img = canvas(384, 384),
    ctx = img.getContext('2d')
  ctx.fillStyle = '#b37e6d'
  ctx.fillRect(0, 0, 384, 384)
  for (let row = 0; row < 16; row++)
    for (let col = -1; col < 6; col++) {
      ctx.fillStyle = ['#a55d51', '#a26052', '#a56053', '#a66151', '#a15d50'][
        (row * 31 + (col + 2) * 37 + row * col) % 5
      ]
      ctx.fillRect(col * 64 + (row % 2) * 32, row * 24, 62, 22)
    }
  const map = new T.CanvasTexture(img)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  map.colorSpace = T.SRGBColorSpace
  const shell = new T.Mesh(mergeGeometries(masonry), new T.MeshLambertMaterial({ map }))
  shell.castShadow = shell.receiveShadow = true
  scene.add(shell)
  masonry.length = 0
}

function curve(points, build) {
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1],
      [b, d] = points[i],
      w = hypot(b - x, d - z)
    placement.tr = frame(third, x, z, atan2(z - d, b - x))
    build(w, i)
    block(w / 2, 0, w + 0.04, 0.33, roof, '至善园 11 号')
  }
}
// Deep green glass facing the island. Spandrels, blinds and slim vertical
// bars continue around the bend without a second wall behind the panes.
function curtain(w, i, pane) {
  const x = w / 2
  box(dark, x, 0.35, 0, w + 0.08, 0.7, 0.43)
  box(enamel, x, roof + 0.03, 0, w + 0.08, 1.16, 0.5)
  box(dark, x, cap + 0.03, 0, w + 0.11, 0.09, 0.58)
  for (let l = 0; l < 3; l++) {
    const y = storey(l),
      h = levelHeight + (l === 2 ? 0.68 : 0)
    pane(x, y + h / 2, 0.015, w + 0.01, h - 0.62)
    box(enamel, x, y + 0.02, 0, w + 0.08, l === 0 ? 0.48 : 1.16, 0.36)
    for (const a of [y + 0.63, y + h - 1.24, y + h - 0.6]) box(dark, x, a, -0.055, w + 0.07, 0.075, 0.2)
    const drop = l === 0 ? 1.19 : 0.31 + ((i * 3 + l) % 5) * 0.205
    box(l === 0 ? 0xe8ebe1 : 0xb6c5b7, x, y + h - 0.67 - drop / 2, 0.177, w - 0.13, drop, 0.046)
    box(metal, x, y + h - 0.67 - drop, 0.162, w - 0.13, 0.031, 0.05)
    if (l > 0 && i % 4 !== 0) box(0xe1dfd3, x - 0.28, y + 1.88, 0.193, 0.31, 2.5, 0.045)
  }
  box(dark, 0, roof * 0.5, -0.085, 0.106, roof, 0.21)
  box(metal, 0, roof * 0.5, -0.197, 0.025, roof, 0.019)
  // Low planted strip between the curved window and the red footpath.
  box(0x768c4a, x, 0.114, -1.13, w + 0.38, 0.22, 1.9)
  box(0xb8ad97, x, 0.141, -2.15, w + 0.41, 0.279, 0.18)
  oval(i % 2 ? 0x518649 : 0x6b9647, x, 0.41, -1.13, 0.92, 0.46, 0.82)
  if (i % 3 === 2) oval(0xdb9665, x, 0.768, -1.32, 0.24, 0.16, 0.18)
}
function trim(start, end) {
  const x = (start + end) / 2,
    w = end - start
  wall(x, (cap + roof - 0.2) / 2, 0, w + 0.07, cap - roof + 0.22, 0.48)
  box(stone, x, cap + 0.039, 0, w + 0.12, 0.109, 0.58)
  box(joint, x, roof - 0.195, -0.23, w + 0.09, 0.16, 0.081)
}
function pier(x, w, offset = 0) {
  wall(x, cap / 2, offset, w, cap, 0.66)
  box(joint, x, 0.51, offset - 0.31, w, 1.01, 0.26)
  box(stone, x, 0.97, offset - 0.45, w, 0.13, 0.072)
  for (let j = 1; j <= 2; j++) box(0xa45342, x, storey(j) - 0.19, offset - 0.334, w, 0.13, 0.021)
}
function ribbon(a, b, pane, first = 0, service = false) {
  const count = Math.max(1, Math.round((b - a) / 8.4)),
    bay = (b - a) / count
  for (let l = first; l < 3; l++) {
    const y = storey(l),
      h = levelHeight + (l === 2 ? 0.68 : 0)
    const low = service ? 1.58 : l === 0 ? 0.84 : 1.03,
      win = service ? 1.53 : 2.28
    const top = low + win
    wall((a + b) / 2, y + (low - 0.45) / 2, 0, b - a + 0.01, low + 0.45, 0.41)
    wall((a + b) / 2, y + (h + top - 0.44) / 2, 0, b - a + 0.01, h - top - 0.44, 0.41)
    for (let j = 0; j < count; j++) {
      const x = a + (j + 0.5) * bay,
        w = bay - (service ? 1.73 : 1.25)
      for (const k of [-1, 1])
        wall(x + (k * (bay + w)) / 4, y + (low + top) / 2, 0, (bay - w) / 2 + 0.02, win + 0.02, 0.41)
      if (service) box(dark, x, y + (low + top) / 2, 0.077, w, win, 0.15)
      else pane(x, y + (low + top) / 2, 0.057, w, win)
      for (let k = 0; k <= 5; k++)
        box(metal, x + (k / 5 - 0.5) * w, y + (low + top) / 2, -0.049, 0.071, win, 0.1)
      box(dark, x, y + top - 0.48, -0.07, w, 0.067, 0.12)
      box(0xc1afa1, x, y + low, -0.125, w + 0.15, 0.117, 0.43)
      box(joint, x, y + top + 0.082, -0.19, w + 0.19, 0.174, 0.16)
    }
  }
  block(
    (a + b) / 2,
    0,
    b - a,
    0.4,
    roof - (first ? storey(first) : 0),
    '至善园 11 号',
    first ? storey(first) : 0,
  )
}
// Sliding leaves are shown parked against the fixed panes. Leave the whole
// clear opening free in both the glazing and the collision geometry.
function lobby(pane, rail, { side, start, end, setback, doors }) {
  const width = end - start,
    mid = (start + end) / 2
  placement.tr = thirdFrame(side)
  for (let i = 0; i < 3; i++) {
    const d = 2.7 - i * 0.4
    box(i ? 0xd5d0c1 : 0xb3a997, mid, 0.075 + 0.15 * i, -d / 2, width, 0.15, d)
    box(0x867e79, mid, 0.151 + 0.15 * i, -d + 0.084, width, 0.007, 0.066)
  }
  const north = side === northSide
  if (north) {
    // The upper landings on the north side sit behind the red masonry.
    for (let i = 1; i <= 2; i++) {
      const y = storey(i)
      box(0xa8a59c, mid, y - 0.21, 0, width, 0.43, 0.68)
      box(stone, mid, y - 0.045, -0.32, width, 0.106, 0.164)
      rail([start, y, -0.18], [end, y, -0.18], 1.04, 13)
      box(enamel, mid, y + 0.41, 0.071, width, 0.75, 0.11)
      block(mid, 0, width, 0.25, 1.1, '', y)
      pane(mid, y + 2, setback, width, 4)
      box(dark, mid, y + 3.87, setback, width, 0.42, 0.18)
      for (let i = 0; i <= 10; i++)
        box(metal, start + (i * width) / 10, y + 1.95, setback, 0.09, 3.9, 0.14)
      block(mid, setback, width, 0.21, 4.1, '', y)
    }
  } else ribbon(start, end, pane, 1)
  const n = north ? 2 : Math.round(width / 8)
  const out = side === siteSide ? 2.87 : north ? 0.62 : 2.33
  // Wide segmented concrete shade and deep column bases.
  for (let j = 0; j < n; j++) {
    const x = start + ((j + 0.5) * width) / n
    box(0xc2c2b4, x, 4.6, -out / 2 + 0.05, width / n - 0.066, 0.32, out + 0.49)
    box(stone, x, 4.76, -out - 0.15, width / n - 0.054, 0.19, 0.24)
    box(0xa59481, x, 4.39, -out - 0.15, width / n - 0.034, 0.105, 0.19)
    for (const d of [-0.51, 1.69]) box(lit, x, 4.37, d, 1.66, 0.088, 0.23)
  }
  for (let j = 0; j <= n; j++) {
    const x = start + (j * width) / n
    if (doors.some((d) => Math.abs(d - x) < 2.4)) continue
    const h = north ? roof : 4.68
    box(north ? red : 0xc9baaa, x, h / 2, -0.21, 0.69, h, 0.89)
    box(0x736c64, x, 0.74, -0.21, 0.78, 1.47, 0.96)
    block(x, -0.21, 0.68, 0.86, h)
  }
  for (const x of [start, end]) {
    wall(x, 2.48, setback / 2, 0.44, 4.94, setback + 0.46)
    block(x, setback / 2, 0.44, setback, 4.9)
  }
  function fixed(a, b) {
    if (b <= a) return
    const x = (a + b) / 2,
      w = b - a
    pane(x, 1.99, setback, w, 3.09)
    block(x, setback, w, 0.17, 4.48)
    const n = Math.ceil(w / 1.56)
    for (let i = 0; i <= n; i++) box(dark, a + (i * w) / n, 1.99, setback, 0.089, 3.1, 0.14)
    box(steel, x, 0.57, setback, w, 0.26, 0.24)
    box(0x699688, x, 1.62, setback, w, 0.121, 0.083)
    box(white, x, 1.73, setback, w, 0.061, 0.08)
  }
  const gap = 1.98
  let last = start
  for (const [index, x] of doors.entries()) {
    fixed(last, x - gap)
    last = x + gap
    for (const s of [-1, 1]) {
      box(metal, x + s * gap, 1.97, setback - 0.045, 0.14, 3.02, 0.2)
      cyl(0xb29059, x + s * (gap + 0.19), 1.99, setback - 0.182, 0.041, 1.05)
    }
    box(dark, x, 3.58, setback, 4.49, 0.2, 0.29)
    box(0x3f8067, x, 3.34, setback, 1, 0.35, 0.12)
    sign('出 口', x, 3.34, setback + 0.07, 0.87, 0.32, 0, '#1c785b')
    sign(
      index % 2 === 0 ? '第三食堂' : '二楼第四食堂  →',
      x,
      4.105,
      setback - 0.152,
      5.18,
      0.88,
      pi,
      '#24463f',
      '#f7d7a1',
    )
  }
  fixed(last, end)
  box(0x374d47, mid, 4.096, setback, width, 1.15, 0.28)
  box(steel, mid, 3.505, setback, width, 0.082, 0.24)
}

function exterior(pane, rail) {
  curve(rotunda, (w, i) => curtain(w, i, pane))
  curve(cafeEnd, (w, i) => {
    if (i <= 4) pier(w / 2, w + 0.121)
    else curtain(w, i + 1, pane)
    trim(0, w)
  })
  curve(kitchenEnd, (w, i) => {
    if (i > 4 && i < 10) pier(w / 2, w + 0.13)
    else ribbon(0, w, pane, 0, true)
    trim(0, w)
  })
  for (const p of porches) {
    const { side, start, end } = p
    placement.tr = thirdFrame(side)
    const left = side === siteSide || side === northSide ? 0 : 3.9
    trim(left, side.length)
    // The solid blades framing the glazed end run past the parapet.
    function blade(a, b) {
      pier((a + b) / 2, b - a, -0.09)
      block((a + b) / 2, -0.09, b - a, 0.66, cap)
      for (const x of [a + 0.18, b - 0.18]) box(joint, x, cap * 0.5, -0.44, 0.113, cap, 0.103)
      wall((a + b) / 2, cap - 0.12, -0.07, b - a, 0.72, 0.8)
      box(stone, (a + b) / 2, cap + 0.285, -0.07, b - a, 0.11, 0.89)
    }
    if (side === siteSide) {
      blade(0, 2.28)
      ribbon(2.28, 7.4, pane)
      ribbon(7.4, start, pane)
      ribbon(end, side.length, pane, 0, true)
      // Service loading bay and tall exhaust risers, well away from the doors.
      for (const x of [48, 71]) {
        box(0x73665b, x, 1.76, -0.33, 4.66, 3.59, 0.28)
        for (let j = 0; j < 11; j++) box(0x928879, x, 0.24 + j * 0.285, -0.494, 4.36, 0.263, 0.055)
        box(0xb4b1a7, x, 3.52, -1.24, 5.68, 0.18, 2.24)
        for (const k of [-1, 1])
          rod(metal, [x + k * 2.2, 4.65, -0.22], [x + k * 2.2, 3.52, -2.28], 0.038)
      }
      for (const x of [56, 76.2, 84.4]) {
        box(joint, x, cap / 2, -0.16, 1.56, cap, 0.84)
        box(0x9c5849, x, cap / 2, -0.55, 1.15, cap, 0.27)
        cyl(0x81807b, x + 0.94, cap / 2, -0.379, 0.099, cap)
        block(x, -0.36, 1.79, 0.62, cap)
      }
      box(stone, 23.7, storey(2) - 0.25, -0.96, 21.81, 0.286, 2.27)
      rail([12.89, storey(2) - 0.09, -1.94], [34.51, storey(2) - 0.09, -1.94], 0.98, 17)
    } else if (side === northSide) {
      ribbon(0, start, pane, 0, true)
      ribbon(end, side.length, pane)
      for (const x of [start, end, 9.55]) blade(x - 0.61, x + 0.61)
    } else {
      ribbon(left, start, pane)
      for (const x of [16.9, 30.5, start - 0.66]) blade(x - 0.64, x + 0.64)
      blade(end, side.length)
      sign('至善园  11', 45.66, 3.03, -0.7, 3.19, 0.71, pi, '#6e3b30')
      box(joint, 45.66, 2.45, -0.55, 3.42, 4.52, 0.22)
      block(45.66, -0.55, 3.42, 0.25, 4.5)
    }
    lobby(pane, rail, p)
  }
}
// Open switchbacks. Two adjoining flights meet on a level half-landing.
// A player can approach the same stairwell from any floor in either direction.
function staircase(t, rail) {
  placement.tr = thirdFrame(t)
  const { run, length, width } = well,
    half = levelHeight / 2,
    bay = width / 2
  for (const z of [0, width]) {
    block(length / 2, z, length, 0.125)
    box(0xb7b1a4, length / 2, sill + 0.29, z, length, 0.58, 0.19)
    for (let f = 1; f <= 2; f++) {
      const y = storey(f)
      box(stone, length / 2, y - 0.158, z, length, 0.33, 0.23)
      rail([0, y, z], [length, y, z], 1.03, 6)
    }
  }
  block(length, bay, 0.135, width)
  block(run / 2, bay, run, 0.117)
  block(0.075, bay * 1.5, 0.13, bay, 3.24)
  block(0.075, bay * 0.5, 0.13, bay, 1.1, '', storey(2))
  box(0xede4d0, 0.105, sill + 1.39, bay * 1.5, 0.18, 2.78, bay)
  sign('1F   第三食堂', -0.012, sill + 1.79, bay * 1.5, 2.74, 0.79, -pi / 2, '#ede4d0', '#28514a')
  box(steel, 0.006, sill + 0.31, bay * 1.5, 0.04, 0.62, bay)
  rail([0, storey(2), 0], [0, storey(2), bay])
  for (let f = 0; f < 2; f++) {
    const y = storey(f),
      mid = y + half
    box(stone, (length + run) / 2, mid - 0.125, bay, length - run, 0.25, width)
    rail([length, mid, 0], [length, mid, width], 1, 5)
    for (let j = 0; j < 2; j++) {
      const z = (j + 0.5) * bay,
        dir = j ? -1 : 1
      const a = j ? y + levelHeight : y
      const len = hypot(half, run)
      mesh(
        cube,
        0xafa99d,
        run / 2,
        (a + mid) / 2 - 0.137,
        z,
        len,
        0.24,
        bay,
        0,
        0,
        dir * atan2(half, run),
      )
      for (let i = 0; i < stair.steps; i++) {
        const q = (i + 0.5) * tread,
          h = a + dir * i * riser + (j ? 0 : riser)
        box(i % 2 ? 0xd7d2c0 : 0xdad6c6, q, h - 0.111, z, tread + 0.005, 0.222, bay)
        box(
          i === 0 || i === stair.steps - 1 ? 0xe3993c : 0x706964,
          q - dir * 0.124,
          h + 0.006,
          z,
          0.054,
          0.012,
          bay - 0.12,
        )
      }
      for (const side of [-1, 1]) {
        const d = z + side * (bay / 2 - 0.118)
        rail([0, a + 0.046, d], [run, mid + 0.046, d], 1, 5)
      }
    }
    for (const d of [0.118, width - 0.118]) rail([run, mid, d], [length, mid, d], 1, 2)
    box(0xa1a9a3, length + 0.06, mid + 0.43, bay, 0.16, 1.32, width)
    sign(f ? '3F  学生活动中心  →' : '2F  第四食堂  →', length - 0.04, mid + 0.68, bay, 4, 0.73, -pi / 2)
    box(steel, 0.11, y + 3.29, bay, 0.184, 0.78, width)
    box(lit, -0.009, y + 2.895, bay, 0.118, 0.054, width - 0.23)
    sign(
      f ? '↑  三楼活动中心' : '↑  二楼四饭',
      -0.012,
      y + 3.29,
      bay / 2,
      2.89,
      0.696,
      -pi / 2,
      '#264b45',
    )
    sign(
      f ? '↓  一楼三饭' : '2F  ·  第四食堂',
      -0.012,
      y + 3.29,
      bay * 1.5,
      2.89,
      0.696,
      -pi / 2,
      '#264b45',
    )
  }
  box(steel, 0.11, storey(2) + 3.27, bay, 0.184, 0.75, width)
  sign('3F  活动中心      ↓  二楼四饭', -0.012, storey(2) + 3.27, bay, 5.87, 0.699, -pi / 2, '#264b45')
}

// A repeatable floor material on a single plane. Use the same stair holes
// as the structural slab underneath, including on the third floor.
function finishFloor(points, y, holes, wood = false) {
  const img = canvas(256, 256),
    ctx = img.getContext('2d')
  const n = wood ? 16 : 4
  ctx.fillStyle = wood ? '#b99066' : '#a9a89e'
  ctx.fillRect(0, 0, 256, 256)
  for (let row = 0; row < n; row++)
    for (let j = -1; j < 4; j++) {
      const w = wood ? 128 : 64,
        h = 256 / n
      ctx.fillStyle = wood
        ? ['#e5c193', '#e2bd91', '#dbb788', '#e8c598'][(j + 4 + row * 3) % 4]
        : y > 12
          ? '#d6d3be'
          : '#ded8c9'
      ctx.fillRect(j * w + (row % 2 && wood ? 64 : 0), row * h, w - 1, h - 1)
    }
  const map = new T.CanvasTexture(img)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.setScalar(y > 12 ? 1 / 16 : 1 / 3.48)
  map.anisotropy = 4
  const top = planShape(points, holes)
  const material = new T.MeshLambertMaterial({ map })
  mesh(new T.ShapeGeometry(top), material, 0, y + 0.009, 0, 1, 1, 1, 0, -pi / 2)
}
function roofPlant() {
  const back = [[4.15, 33], [75.8, 33], ...kitchenEnd]
  const high = roof + 1.76
  slab(back, high, 1.83, red)
  finishFloor(back, high, [])
  box(stone, 40, high - 0.03, 33, 72, 0.164, 0.21)
  const hood = (x, z, y, w, d, h) => {
    box(0x92746a, x, y + h / 2, z, w, h, d)
    box(0xc6bdb1, x, y + h, z, w + 0.21, 0.188, d + 0.17)
    for (let i = 0; i < 5; i++) box(0x786660, x, y + 0.2 + i * 0.134, z + d / 2, w - 0.44, 0.069, 0.075)
  }
  hood(32, 4.45, roof, 23.11, 3.44, 1.44)
  hood(64, 4.45, roof, 16.22, 3.44, 1.25)
  hood(27, 59, high, 14.64, 5.1, 2.43)
  hood(28.5, 37, high, 26.6, 2.51, 1.53)
  function cooling(x, z, y) {
    for (const s of [-1, 1]) box(steel, x + s * 0.91, y + 0.33, z, 0.31, 0.68, 2.71)
    cyl(0x515a62, x, y + 0.81, z, 1.32, 0.64)
    cyl(0xd9dfdb, x, y + 1.75, z, 1.44, 1.37)
    for (const h of [1.22, 2.34]) cyl(metal, x, y + h, z, 1.46, 0.12)
    cyl(white, x, y + 2.6, z, 0.99, 0.44)
    cyl(steel, x, y + 2.827, z, 0.842, 0.036)
    for (let i = 0; i < 6; i++) box(metal, x, y + 2.869, z, 1.63, 0.031, 0.038, (i * pi) / 6)
  }
  for (const x of [61, 64.57]) cooling(x, 28.94, roof)
  cooling(25, 48.67, high)
  const units = [
    [9, 5, 3],
    [24, 25.2, 3],
    [46, 5, 3],
    [73, 21, 2],
    [88, 10.2, 2],
    [42, 40, 3],
    [19, 45, 2],
  ]
  for (const [q, z, n] of units) {
    const y = z > 33 ? high : roof
    for (let j = 0; j < n; j++) {
      const x = q + j * 1.93
      box(0x47616a, x, y + 0.234, z, 1.65, 0.38, 2.1)
      box(0xaabcc3, x, y + 1.05, z, 1.59, 1.43, 1.95)
      box(0xe6e1d6, x, y + 1.8, z, 1.64, 0.167, 2.01)
      cyl(0x44545b, x, y + 1.899, z, 0.616, 0.065)
      for (let k = 0; k < 5; k++) box(steel, x, y + 0.64 + k * 0.172, z + 0.979, 1.37, 0.098, 0.071)
    }
  }
  for (const [x, z, w, d, y] of [
    [35.77, 24.5, 29, 1.03, roof],
    [55.55, 27.5, 1, 6.96, roof],
    [62.26, 30.64, 14.4, 0.91, roof],
    [21.2, 47, 1, 17, high],
    [32, 40, 21, 1, high],
  ]) {
    box(metal, x, y + 0.59, z, w, 0.76, d)
    const count = Math.ceil((w + d) / 3)
    for (let j = 0; j < count; j++) {
      const offset = (j + 0.5) / count - 0.5
      box(
        0xc7d0d2,
        x + (w > d ? w * offset : 0),
        y + 0.6,
        z + (d > w ? d * offset : 0),
        w > d ? 0.094 : w + 0.12,
        0.9,
        w > d ? d + 0.12 : 0.094,
      )
    }
  }
}
export function thirdHall(pane, rail, parkedCycles) {
  placement.tr = third
  for (const i of [0, 1, 2, 3]) {
    const holes = i > 0 && i < 3 ? wells : [],
      y = i === 3 ? roof : storey(i)
    slab(thirdOutline, y, i ? 0.3 : sill, [0xdbccb6, 0x737576, 0xe0dbca, 0xd1cbbb][i], holes)
    finishFloor(thirdOutline, y, holes, i === 0 || i === 2)
  }
  roofPlant()
  // Openings in the cycle racks line up with the doors and the planted bays.
  for (const [x, count] of [
    [16, 7],
    [29, 7],
    [40, 6],
    [76.5, 7],
  ]) {
    parkedCycles(frame(third, x, -4.77, pi / 2), count)
    for (const k of [-1, 1]) box(stone, x, 0.023, -4.77 + k * 1.41, count, 0.038, 0.082)
  }
  for (const x of treeBays) {
    box(0x899951, x, 0.098, -5.78, 1.71, 0.206, 1.74)
    for (const s of [-1, 1]) {
      box(0xbdb29d, x + s * 0.918, 0.093, -5.78, 0.146, 0.189, 1.97)
      box(0xbdb29d, x, 0.095, -5.78 + s * 0.918, 1.7, 0.19, 0.146)
    }
  }
  exterior(pane, rail)
  finishWalls()
  for (const t of stairs3) staircase(t, rail)
  thirdRooms()
  placement.tr = null
  placement.level = null
}
