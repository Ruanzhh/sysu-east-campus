import {
  T,
  pi,
  sin,
  cos,
  box,
  cube,
  cyl,
  mesh,
  oval,
  rod,
  sign,
  white,
  steel,
  orb,
  placement,
  combine,
  scene,
} from './engine.js'
import { west, east, frame, storey, roomBlock, cx, cz, bend, slab, outline } from './diningPlan.js'
const wood = 0xb67546,
  aluminium = 0xc4cbc5,
  ink = 0x283b3e
const glow = new T.Color(2.5, 2.93, 3.14),
  warm = new T.Color(2.79, 1.75, 0.64)
const seats = [0x6e7485, 0x74a03f, 0x248374]
import { campusHead, campusLook, flattenDetails } from './campusCast.js'
// Static diners share batched portraits, so they still disappear with the dining room.
const portraits = new Map()
let diner = 0
function diningHead(n,x,y,z,yaw){
  if(!portraits.has(n)){
    const p=new T.Group()
    flattenDetails(p,h=>campusHead(h,n))
    combine(p)
    portraits.set(n,p.children[0].geometry)
  }
  mesh(portraits.get(n),0xffffff,x,y,z,campusLook(n).width,1,1,yaw)
}
const tones = [0x82b699, 0xe49063, 0x739db7, 0xe8c96f, 0xcb807b]
export function seated(x, z, j, shirt) {
  placement.diningPerson = true
  const n=diner++ % 8
  const {skin}=campusLook(n)
  oval(shirt, x, 0.732, z, 0.236, 0.301, 0.163)
  cyl(skin, x, 1.008, z, 0.08, 0.156)
  diningHead(n,x,1.022,z-j*.038,j>0?pi:0)
  for (const d of [-1, 1]) {
    rod(shirt, [x + d * 0.178, 0.906, z], [x + d * 0.328, 0.78, z - j * 0.17], 0.085)
    rod(skin, [x + d * 0.328, 0.78, z - j * 0.17], [x + d * 0.21, 0.91, z - j * 0.46], 0.065)
    rod(0x334755, [x + d * 0.115, 0.568, z], [x + d * 0.116, 0.512, z - j * 0.37], 0.098)
    cyl(0x334755, x + d * 0.116, 0.306, z - j * 0.37, 0.092, 0.427)
    oval(white, x + d * 0.116, 0.093, z - j * 0.425, 0.11, 0.082, 0.171)
  }
  placement.diningPerson = false
}

// Soft contact shadows are shared by all the chairs at one table. Indoor
// furniture is lit diffusely and does not need to enter the campus shadow map.
const shadows = []
export function contact(x, z, w, d) {
  const point = frame(placement.tr, x, z)
  shadows.push(
    new T.Matrix4()
      .makeRotationY(point.a)
      .scale(new T.Vector3(w, 1, d))
      .setPosition(point.x, placement.level + 0.021, point.z),
  )
}
export function bakeContacts() {
  const shape = new T.CircleGeometry(1, 16).rotateX(-pi / 2)
  const colors = new Float32Array(shape.attributes.position.count * 4)
  colors[3] = 0.32
  shape.setAttribute('color', new T.BufferAttribute(colors, 4))
  const mat = new T.MeshBasicMaterial({ transparent: true, vertexColors: true, depthWrite: false })
  const m = new T.InstancedMesh(shape, mat, shadows.length)
  shadows.forEach((matrix, i) => m.setMatrixAt(i, matrix))
  shadows.length = 0
  scene.add(m)
}
export function table(x, z, level, order, layout) {
  const bar = layout === 'long' && level === 1
  const wall = layout === 'lightWall'
  const w = bar ? 3.18 : 2.05,
    top = wall ? white : level === 0 ? 0xedeee3 : level === 1 ? 0xda965d : order % 4 ? 0xb28864 : white
  const frameColor = wall ? 0x3f5651 : level === 0 ? aluminium : level === 1 ? 0xe0b47e : 0x835b3c
  const chair = level === 1 && order % 2 ? 0xe87b39 : seats[level]
  contact(x, z, w * 0.86, 1.83)
  placement.interior = true
  box(ink, x, 0.74, z, w, 0.085, 0.96)
  box(top, x, 0.806, z, w + 0.03, 0.07, 1)
  roomBlock(x, z, w + 0.08, 2.2)
  for (const s of [-1, 1]) {
    box(level === 0 ? aluminium : ink, x + s * w * 0.33, 0.35, z, 0.089, 0.71, 0.1)
    box(ink, x + s * w * 0.33, 0.049, z, 0.13, 0.085, 0.66)
    for (const f of bar ? [-1, 0, 1] : [-1, 1]) {
      const q = x + w * f * (bar ? 0.32 : 0.235),
        d = z + s * 0.87
      box(chair, q, 0.474, d, 0.492, 0.093, 0.46)
      for (const a of [-1, 1]) box(frameColor, q + a * 0.202, 0.45, d + s * 0.18, 0.056, 0.9, 0.065)
      for (const a of [-1, 1]) box(frameColor, q + a * 0.202, 0.218, d - s * 0.165, 0.052, 0.43, 0.057)
      if (wall) oval(chair, q, 0.8, d + s * 0.21, 0.288, 0.286, 0.069)
      else
        box(
          level === 0 ? chair : frameColor,
          q,
          0.863,
          d + s * 0.21,
          0.496,
          level === 0 ? 0.29 : 0.13,
          0.077,
        )
    }
  }
  if (order % 8 === 1) {
    for (const side of [-1, 1]) {
      const q = x - 0.49 * side
      seated(q, z + side * 0.87, side, tones[(order + side + level * 2) % tones.length])
      box(0x8b948b, q, 0.854, z + 0.21 * side, 0.67, 0.032, 0.46)
      cyl(white, q, 0.91, z + 0.21 * side, 0.148, 0.103)
      cyl(side > 0 ? 0xd99b45 : 0x78a151, q, 0.964, z + 0.21 * side, 0.121, 0.023)
      cyl(0x5e999d, q + 0.32, 0.965, z + 0.23 * side, 0.071, 0.228)
    }
  }
  placement.interior = false
}
function booth(x, z) {
  contact(x, z, 2.02, 2.26)
  const slate = 0x797e80
  roomBlock(x, z, 2.62, 3.26, 2.32)
  box(ink, x, 0.38, z, 0.1, 0.76, 0.59)
  box(white, x, 0.78, z, 1.75, 0.087, 1.14)
  for (const j of [-1, 1]) {
    const d = z + j * 1.24
    box(wood, x, 0.2, d, 2.38, 0.39, 0.69)
    box(slate, x, 0.469, d, 2.37, 0.19, 0.71)
    box(slate, x, 0.98, d + j * 0.32, 2.36, 0.92, 0.18)
    box(0xc8ac7f, x, 1.458, d + j * 0.321, 2.36, 0.057, 0.213)
    for (let i = -5; i <= 5; i++) box(0x636d6d, x + i * 0.208, 0.965, d + j * 0.222, 0.024, 0.783, 0.021)
  }
  box(ink, x + 1.17, 1.24, z, 0.12, 2.48, 3.34)
  box(0xb1c6bf, x + 1.17, 1.916, z, 0.15, 1.02, 3.23)
  box(0x84a793, x + 1.17, 1.71, z, 0.164, 0.19, 3.23)
}
const menu = [
  ['广式点心', '汤粉面', '滑蛋饭', '自选菜', '扒饭', '小炒'],
  ['烧腊', '石锅拌饭', '面食', '麻辣烫', '西北风味', '饮品'],
  ['中华美食荟', '亚太美食荟', '无界美食荟', '自选餐', '烤鱼', '饮品'],
]
export function counters(tr, count, level, start = 0, stalls = null) {
  placement.tr = tr
  const bay = 5.95,
    w = bay * count
  roomBlock(w / 2, 0.89, w, 1.95, 3.59)
  const base = [0x357a71, 0xa0a7a0, 0x1a5949][level]
  box(base, w / 2, 0.522, 0.81, w, 1.044, 1.76)
  box(aluminium, w / 2, 1.108, 0.96, w, 0.136, 1.93)
  box(ink, w / 2, 1.83, 0.059, w, 1.84, 0.162)
  box(level === 2 ? ink : aluminium, w / 2, 3.18, 0.81, w, 1.62, 1.53)
  box(glow, w / 2, 2.34, 1.24, w, 0.063, 0.53)
  if (level === 2) {
    box(warm, w / 2, 0.075, 1.71, w, 0.08, 0.035)
    for (let i = 0; i < 3; i++) box(glow, w / 2, 3.35 + i * 0.279, 1.61, w, 0.237, 0.103)
    for (let i = 1; i < count * 3; i++) box(ink, (i * bay) / 3, 3.6, 1.68, 0.049, 0.914, 0.036)
  }
  for (let j = 0; j < count; j++) {
    const x = bay * (j + 0.5)
    placement.interior = true
    // The food warmers leave a narrow serving opening under the sign.
    if (j % 2 === 0) {
      placement.diningPerson = true
      const q = x - 0.47
      oval(white, q, 1.37, 0.56, 0.324, 0.364, 0.175)
      diningHead(10,q,1.594,.583,0)
      cyl(white, q, 1.913, 0.583, 0.214, 0.177)
      for (const s of [-1, 1]) {
        rod(white, [q + s * 0.21, 1.46, 0.59], [q + s * 0.35, 1.314, 0.88], 0.082)
      }
      placement.diningPerson = false
    }
    for (let k = 0; k < 6; k++) cyl(white, x + 1.51, 1.217 + k * 0.057, 1.434, 0.207, 0.045)
    placement.interior = !!stalls
    const label = stalls?.[j]?.[0] ?? menu[level][(start + j) % 6]
    const bg =
      stalls?.[j]?.[1] ??
      (level === 2 ? '#1e3031' : level === 1 ? '#646968' : j % 2 ? '#a75228' : '#1b685e')
    sign(
      label,
      x,
      level === 2 ? 2.851 : 2.98,
      1.599,
      bay - 0.08,
      level === 2 ? 0.659 : 1.009,
      0,
      bg,
      level === 1 ? '#ffdf68' : '#fffcf0',
    )
    if (level === 2) {
      for (let i = -1; i <= 1; i++) {
        const q = x + i * 1.93
        box(
          [0xa14f35, 0xdd942d, 0x499266, 0x41618a, 0xb54449][(j + i + 1) % 5],
          q,
          2.11,
          1.18,
          1.85,
          0.649,
          0.12,
        )
        for (let k = -1; k <= 1; k++) box(0xffe2ae, q + 0.23, 2.115 + k * 0.118, 1.248, 0.81, 0.04, 0.03)
        mesh(orb, white, q - 0.557, 2.116, 1.265, 0.25, 0.25, 0.054)
        mesh(orb, i === 1 ? 0x909e32 : 0xe49446, q - 0.557, 2.116, 1.285, 0.18, 0.18, 0.064)
      }
    }
    for (const j of [-1, 1]) {
      const q = x + j * 2.19
      cyl(steel, q, 1.332, 1.71, 0.043, 0.44)
      box(ink, q, 1.59, 1.737, 0.49, 0.37, 0.17)
      box(0x9fe9c3, q, 1.59, 1.826, 0.39, 0.252, 0.048)
      box(aluminium, x + j * 2.88, 1.78, 1.53, 0.077, 1.25, 0.093)
      box(level === 0 ? 0xd7e2d7 : ink, x + j * 2.88, 0.538, 1.7, 0.052, 0.87, 0.057)
    }
    for (let n = -3; n <= 3; n++) {
      const q = x + 0.664 * n
      box(0x858f89, q, 1.201, 1.22, 0.613, 0.071, 0.656)
      box([0x89a541, 0xeead59, 0xcf7144, 0xe4dc8e][(3 + j + n) % 4], q, 1.265, 1.22, 0.523, 0.084, 0.512)
    }
  }
  placement.interior = false
}
function pendant(x, z) {
  cyl(0x9b703d, x, 3.75, z, 0.028, 0.809)
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2
    box(0xb28955, x + 0.23 * sin(a), 3.39, z + 0.23 * cos(a), 0.037, 0.048, 0.48, a)
    mesh(orb, glow, x + 0.446 * sin(a), 3.248, z + 0.446 * cos(a), 0.135, 0.177, 0.135)
  }
}
function fan(x, z) {
  const teal = 0x278b7b
  cyl(teal, x, 3.753, z, 0.038, 0.78)
  cyl(teal, x, 3.36, z, 0.189, 0.18)
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * pi) / 3 + x
    box(teal, x + 0.62 * sin(a), 3.4, z + 0.62 * cos(a), 0.167, 0.049, 0.96, a)
  }
}
function ceiling(x, z, w, d, level) {
  const second = level === 1,
    third = level === 2
  const joint = third ? 0x957352 : second ? 0x97978f : 0xb5b1a7
  for (let q = 0; q < w; q += 1.15) box(joint, x + q, 0.003, z + d / 2, 0.014, 0.006, d)
  for (let r = 0; r < d; r += third ? 0.62 : 1.15) box(joint, x + w / 2, 0.003, z + r, w, 0.006, 0.014)
  if (second) {
    for (let q = 0; q < w; q += 0.48) box(0xd3b28a, x + q, 4.075, z + d / 2, 0.043, 0.126, d)
    for (let r = 0; r < d; r += 0.48) box(0xd3b28a, x + w / 2, 4.077, z + r, w, 0.125, 0.045)
    box(0x414e50, x + w / 2, 0.008, z + d * 0.5, w, 0.012, 0.338)
  }
  for (let q = 3; q < w; q += 6.4) {
    if (second || third) box(third ? ink : 0xaaa9a4, x + q, 3.96, z + d / 2, 0.66, 0.414, d)
    for (let r = 2; r < d; r += 5.1) {
      if (third) {
        // Leave a gap in the pendant row in front of the illuminated wall.
        if (!(x > 0 && q > 33 && q < 53 && Math.abs(z + r + 9) < 2)) pendant(x + q, z + r)
      } else {
        box(0x727a78, x + q, 3.797, z + r, 2.72, 0.14, 0.4)
        box(glow, x + q, 3.715, z + r, 2.6, 0.055, 0.325)
        if (second && (r < 3 || r > 14)) fan(x + q - 2.33, z + r + 0.83)
      }
    }
  }
}
// The backlit wall appears at 01:02 in the fifth canteen walk-through.
function lightWall() {
  placement.tr = frame(east, 51, -9, -pi / 2)
  box(0xa4aaa6, 0, 2.1, 0, 10.9, 4.2, 0.42)
  box(0x638968, 0, 0.68, 0, 10.94, 1.36, 0.46)
  box(warm, 0, 1.369, 0.23, 10.9, 0.037, 0.046)
  for (const x of [-3.33, 0, 3.33]) table(x, 1.83, 2, x === 0 ? 2 : 1, 'lightWall')
  for (const x of [-3.55, 3.55]) table(x, 5.74, 2, x > 0 ? 9 : 3, 'lightWall')
  roomBlock(0, 0, 10.93, 0.45, 4.21)
  for (let k = -4; k <= 4; k++) box(0x727b74, k * 1.22, 2.765, 0.215, 0.025, 2.82, 0.029)
  const glyphs = ['I', '♥', 'S', 'Y', 'S', 'U']
  const letters = {
    I: [[1, 1, 1, -1]],
    S: [
      [1, 1, -1, 1],
      [-1, 1, -1, 0],
      [-1, 0, 1, 0],
      [1, 0, 1, -1],
      [1, -1, -1, -1],
    ],
    Y: [
      [-1, 1, 0, 0],
      [1, 1, 0, 0],
      [0, 0, 0, -1],
    ],
    U: [
      [-1, 1, -1, -1],
      [-1, -1, 1, -1],
      [1, -1, 1, 1],
    ],
  }
  const tubeLight = new T.Color(4.8, 3.65, 1.19)
  glyphs.forEach((letter, i) => {
    const x = (i - 2.5) * 1.54
    if (letter === '♥') {
      const heart = new T.Shape()
      heart.moveTo(0, -0.81)
      heart.bezierCurveTo(-1.68, 0.54, -0.49, 1.18, 0, 0.61)
      heart.bezierCurveTo(0.49, 1.18, 1.68, 0.54, 0, -0.81)
      mesh(
        new T.ExtrudeGeometry(heart, { depth: 0.105, bevelEnabled: false }),
        0xf52b43,
        x,
        2.58,
        0.23,
        0.97,
        0.97,
        1,
      )
    } else
      for (const [a, b, c, d] of letters[letter]) {
        const X = x + (a + c) * 0.263,
          Y = 2.58 + (b + d) * 0.378
        const dx = (c - a) * 0.526,
          dy = (d - b) * 0.756,
          w = Math.hypot(dx, dy)
        const roll = Math.atan2(dy, dx)
        // Recess the warm tubes just inside the projecting brass channel.
        mesh(cube, 0xa77b35, X, Y, 0.286, w + 0.16, 0.161, 0.149, 0, 0, roll)
        mesh(cube, tubeLight, X, Y, 0.382, w + 0.112, 0.116, 0.054, 0, 0, roll)
      }
  })
  box(ink, 0, 3.759, 4.18, 3.71, 0.566, 0.15)
  for (const s of [-1, 1]) cyl(ink, 1.43 * s, 4.1, 4.18, 0.029, 0.24)
  sign('无界美食荟', 0, 3.759, 4.264, 3.67, 0.526, 0, '#24302e')
}

function columns(tr, positions, level) {
  placement.tr = tr
  for (const [x, z] of positions) {
    contact(x, z, 1.41, 1.41)
    const w = level === 0 ? 0.69 : 0.88
    box([0xd9d5c3, 0xe9dcc2, 0x56625f][level], x, 2.105, z, w, 4.21, w)
    box(
      level === 1 ? 0x9da5a2 : steel,
      x,
      level === 1 ? 0.58 : 0.134,
      z,
      w + 0.035,
      level === 1 ? 1.16 : 0.27,
      w + 0.035,
    )
    box(level === 1 ? 0xa1a699 : ink, x, 3.87, z, w + 0.24, 0.18, w + 0.24)
    roomBlock(x, z, w, w, 4.2)
  }
}
export function diningRooms() {
  const drumDisc = new T.CylinderGeometry(1, 1, 1, 48)
  const ceilingRim = new T.RingGeometry(0.966, 1, 48)
  for (let i = 0; i < 3; i++) {
    placement.level = storey(i)
    placement.tr = west
    slab(outline, 4.205, 0.032, [0xeee7d8, 0x977457, 0x434c4b][i])
    ceiling(-10.4, 0.28, 13.8, 9.24, i)
    ceiling(-10.4, 9.52, 50.4, 24.46, i)
    columns(
      west,
      [
        [1.93, 3.54],
        [1.93, 11.36],
        [1.93, 22.73],
        [13.42, 22.73],
        [28.04, 22.73],
        [28.04, 11.36],
      ],
      i,
    )
    let n = 0
    for (const x of [-7.25, -3.61]) for (const z of [5.61, 9.08]) table(x, z, i, n++)
    for (const x of [-7.25, -3.61, 4.91, 9.17, 13.42, 18.42, 22.7, 26.24, 30.48]) {
      for (const z of [14.94, 19.23, 26.08, 29.73]) {
        if (i === 2 && (x === 13.42 || x === 26.24)) booth(x, z)
        else table(x, z, i, n++, x === 4.91 || x === 18.42 ? 'long' : undefined)
      }
    }
    // Small tray return and a directory at the end of the entrance aisle.
    box(steel, 3.18, 0.69, 4.57, 0.73, 1.38, 4.06)
    box(aluminium, 3.11, 1.35, 4.57, 0.86, 0.118, 4.12)
    for (let k = 0; k < 6; k++) box(0x4a5558, 3.187, 1.43 + k * 0.042, 4.91, 0.539, 0.031, 0.68)
    roomBlock(3.1, 4.57, 0.849, 4.05, 1.54)
    sign('餐具回收', 3.481, 2.41, 4.57, 3.12, 0.653, -pi / 2, '#1e564e')
    sign(
      i === 0 ? '一楼  ·  第一食堂' : i === 1 ? '二楼  ·  第二食堂' : '三楼  ·  第五食堂',
      -3.35,
      3.46,
      0.253,
      5.64,
      0.71,
      0,
    )
    counters(frame(west, 4.45, 8), 6, i)

    placement.tr = east
    ceiling(0.13, -25.73, 66.35, 25.21, i)
    columns(
      east,
      [
        [2, -17.7],
        [15.68, -12.86],
        [28.8, -12.86],
        [42.3, -12.86],
        [55.6, -12.86],
      ],
      i,
    )
    for (const x of [
      3.62, 7.51, 12.38, 19.12, 23.62, 27.45, 33.22, 37.93, 42.24, 46.12, 54.93, 59.36, 63.3,
    ])
      for (const z of [-19.85, -16.44, -8.97, -5.31]) {
        // Leave an approach between the booths and the photo wall.
        if (i === 2 && x < 51 && ((x >= 42 && z > -12) || (x >= 33 && z === -8.97))) continue
        if (i === 2 && x === 33.22) booth(x, z)
        else table(x, z, i, n++, x === 19.12 || x === 54.93 ? 'long' : undefined)
      }
    counters(frame(east, 1, -26.5), 6, i, 2)
    placement.tr = frame(west, cx, cz, -bend / 2)
    mesh(drumDisc, i === 2 ? ink : 0xf1e1c4, 0, 4.06, 0, 12.8, 0.18, 12.8)
    mesh(ceilingRim, warm, 0, 3.958, 0, 11.97, 11.97, 1, 0, pi / 2)
    mesh(drumDisc, i === 2 ? 0x7cb8b3 : 0xc5aa85, 0, 3.927, 0, 7.37, 0.129, 7.37)
    mesh(ceilingRim, glow, 0, 3.847, 0, 7.44, 7.44, 1, 0, pi / 2)
    for (let j = 0; j < 8; j++) box(0x888878, 0, 3.821, 0, 14.57, 0.064, 0.071, (pi * j) / 8)
    for (let j = 0; j < 3; j++) {
      const r = 6.45 + j * 4.3
      mesh(ceilingRim, 0xb8a079, 0, 0.012, 0, r, r, 1, 0, -pi / 2)
    }
    for (const x of [-8.4, -4.8, 4.8, 8.4]) for (const z of [3.8, 8.16]) table(x, z, i, n++)
    for (let j = -2; j <= 2; j++) {
      const a = 0.56 * j
      const x = sin(a) * 10,
        z = cos(a) * 10
      if (i === 2) pendant(x, z)
      else {
        cyl(steel, x, 4.08, z, 0.423, 0.25)
        cyl(glow, x, 3.927, z, 0.372, 0.06)
      }
    }
    if (i === 2) lightWall()
  }
  bakeContacts()
  placement.level = null
  placement.tr = null
}
