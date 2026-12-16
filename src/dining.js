import {
  T,
  U,
  W,
  S,
  pi,
  abs,
  sin,
  cos,
  atan2,
  clamp,
  placement,
  group,
  box,
  block,
  mesh,
  cyl,
  sign,
  white,
  cream,
  steel,
  stone,
  rod,
  scene,
  cube,
} from './engine.js'
import {
  west,
  east,
  frame,
  fromEast,
  cx,
  cz,
  joinX,
  drum,
  outline,
  slab,
  levelHeight,
  sill,
  storey,
  stair,
  riser,
  tread,
  doorCoords,
  roomBlock,
} from './diningPlan.js'
import { diningRooms } from './diningRooms.js'

const plaster = 0xfff9e8,
  windowBlue = 0x335e68,
  aluminium = 0xc2ced0
const sand = 0xe2b47c,
  grout = 0xc39c70,
  trim = 0xeee7d7,
  mullion = 0x295364
const roof = storey(3),
  light = new T.Color(2.1, 2.45, 2.8)
const guard = 0x71848a
// All fixed glazing, including the twenty faces of the projecting drum, is
// drawn in one batch. The tint darkens at the top but still admits a view out.
function glazing() {
  const g = new T.PlaneGeometry(1, 1)
  const cols = [0x345e70, 0x345e70, 0x77bbaf, 0x77bbaf].flatMap((c) => new T.Color(c).toArray())
  g.setAttribute('color', new T.Float32BufferAttribute(cols, 3))
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.53,
    depthWrite: false,
    side: T.DoubleSide,
  })
  mat.forceSinglePass = true
  const panes = []
  function pane(x, y, z, w, h) {
    const p = frame(placement.tr, x, z)
    const matrix = new T.Matrix4().makeRotationY(p.a)
    matrix.scale(new T.Vector3(w, h, 1)).setPosition(p.x, y + (placement.level || 0), p.z)
    panes.push(matrix)
  }
  function finish() {
    const m = new T.InstancedMesh(g, mat, panes.length)
    panes.forEach((matrix, i) => m.setMatrixAt(i, matrix))
    scene.add(m)
  }
  return { pane, finish }
}
// Rectangular window reveals in ochre tile, projecting white vertical piers.
// Positive local z always faces outside.
function windows(width, n, pane, curtains = false) {
  const bay = width / n
  for (let i = 1; i < 3; i++) {
    const y = storey(i)
    box(sand, width / 2, y + 0.48, 0, width, 0.96, 0.41)
    box(sand, width / 2, y + 3.96, 0, width, 1.08, 0.41)
    box(grout, width / 2, y + 3.81, 0.258, width, 0.2, 0.146)
    box(trim, width / 2, y + 3.99, 0.293, width, 0.15, 0.24)
    box(mullion, width / 2, y + 2.88, 0, width, 0.089, 0.18)
    for (const h of [0.94, 3.46]) box(trim, width / 2, y + h, 0.16, width, 0.1, 0.25)
    for (let j = 0; j < n; j++) {
      const x = (j + 0.5) * bay,
        w = bay - 1.14
      for (const k of [-1, 1]) {
        box(sand, x + (k * (bay - 0.6)) / 2, y + 2.19, 0, 0.61, 2.56, 0.414)
        box(white, x + (k * w) / 2, y + 2.2, 0.16, 0.065, 2.58, 0.15)
      }
      pane(x, y + 2.19, 0.025, w, 2.49)
      for (let f = 0; f <= 6; f++)
        box(mullion, x + (f / 6 - 0.5) * w, y + 2.19, 0.049, 0.067, 2.48, 0.087)
      if (i === 1 && curtains && j !== 1) {
        const count = j % 2 ? 6 : 13
        for (let k = 0; k < count; k++)
          box(
            k % 2 ? 0x9cbdb2 : 0x84aca7,
            x - w / 2 + ((k + 0.5) * w) / 13,
            y + 1.91,
            -0.173,
            w / 13 + 0.01,
            1.86,
            0.081,
          )
      }
    }
  }
  for (let j = 0; j <= n; j++)
    cyl(white, j * bay, (roof + storey(1)) * 0.5, 0.237, 0.168, levelHeight * 2)
  box(sand, width / 2, roof + 0.31, 0, width, 0.65, 0.4)
  box(trim, width / 2, roof + 0.69, 0, width + 0.12, 0.12, 0.55)
  box(white, width / 2, roof - 0.15, 0.157, width + 0.12, 0.25, 0.83)
}
// Outside edge of the glazed galleries under the broad white fascia.
function facade(t, w, n, pane, curtains = false) {
  placement.tr = t
  windows(w, n, pane, curtains)
  block(w / 2, 0, w, 0.28, roof, '明德园 11 号')
  box(0x938571, w / 2, 1, 0, w, 2, 0.26)
  box(steel, w / 2, storey(1) - 0.59, 0, w, 1.14, 0.3)
  pane(w / 2, 2.96, 0.022, w, 2.03)
  for (let j = 0; j <= n * 4; j++) box(mullion, (j * w) / (n * 4), 2.96, 0, 0.085, 2.06, 0.156)
  box(trim, w / 2, storey(1) - 0.26, 0.59, w + 0.04, 0.53, 1.69)
  for (let i = 0; i <= n; i++) {
    const x = (i * w) / n
    cyl(trim, x, 2.38, 0.53, 0.24, 4.55)
    cyl(0xb3aaa0, x, 0.46, 0.53, 0.27, 0.84)
    block(x, 0.53, 0.46, 0.46, 4.54)
  }
}
function streetFront(pane) {
  facade(frame(west, -10.8, cz), cx - 17.7 + 10.8, 5, pane, true)
  facade(frame(east, 17.7, 0), 67 - 17.7, 7, pane, true)
  facade(frame(east, 67, 0, pi / 2), 34.8, 5, pane)
  // Narrow chamfered window near the west stair end.
  placement.tr = frame(west, -10.8, 30.68)
  box(sand, 0, 7.29, 0, 0.38, 14.6, 7.66)
  block(0, 0, 0.4, 7.66, 14.6)
  for (const i of [0, 1, 2]) {
    const y = storey(i)
    box(windowBlue, -0.2, y + 2.12, 0, 0.22, 3.17, 4.57)
    for (let k = -2; k <= 2; k++) box(aluminium, -0.35, y + 2.12, 1.08 * k, 0.1, 3.16, 0.07)
    box(cream, 0, y + 3.99, 0, 0.8, 0.19, 7.69)
  }
  placement.tr = west
  for (let j = 1; j < drum.length; j++) {
    const [x, z] = drum[j - 1],
      [a, b] = drum[j]
    const w = Math.hypot(a - x, b - z)
    placement.tr = frame(west, (x + a) / 2, (z + b) / 2, atan2(z - b, a - x))
    block(0, 0, w + 0.02, 0.24, roof, '明德园 11 号')
    box(0x50605d, 0, 0.63, 0, w + 0.06, 1.26, 0.32)
    for (let i = 0; i < 3; i++) {
      const y = storey(i)
      pane(0, y + 2.07, 0, w + 0.012, 4.18)
      for (const h of [1.12, 2.97, 3.67]) box(mullion, 0, y + h, 0.02, w + 0.03, 0.069, 0.158)
      box(0x487577, 0, y + 0.32, 0.013, w + 0.02, 0.58, 0.23)
      box(mullion, 0, y + 4.25, 0, w + 0.015, 0.5, 0.28)
    }
    box(mullion, 0, 7.25, 0.051, 0.058, 13.42, 0.116)
    const pier = j % 4 === 1 || j === drum.length - 1
    box(pier ? 0xaac9c7 : mullion, -w / 2, 7.28, 0.064, pier ? 0.29 : 0.089, 13.46, pier ? 0.38 : 0.17)
    for (const [h, H, d] of [
      [storey(1) - 0.21, 0.42, 0.86],
      [roof - 0.17, 0.47, 0.92],
      [roof + 0.52, 0.98, 0.4],
      [roof + 1.01, 0.14, 0.66],
    ]) {
      box(h < roof ? white : trim, 0, h, d * 0.25, w + 0.18, H, d)
    }
  }
  // Circular smoked skylight with a continuous raised curb.
  placement.tr = west
  const ring = new T.CylinderGeometry(1, 1, 1, 48)
  mesh(ring, 0x697778, cx, roof + 0.2, cz, 7.54, 0.43, 7.54)
  const dome = new T.SphereGeometry(1, 48, 9, 0, pi * 2, 0, pi / 2)
  mesh(dome, 0x569793, cx, roof + 0.375, cz, 7.42, 1.015, 7.42)
  for (let i = 0; i < 16; i++) {
    const a = (i * pi) / 8
    for (let j = 0; j < 4; j++) {
      const point = (k) => [
        cx + 7.44 * sin((k * pi) / 8) * sin(a),
        roof + 0.401 + 1.018 * cos((k * pi) / 8),
        cz + 7.44 * sin((k * pi) / 8) * cos(a),
      ]
      rod(0x81ada1, point(j), point(j + 1), 0.04)
    }
  }
}

function rail(a, b, h = 1.03, postCount = 4) {
  const [x, y, z] = a,
    [X, Y, Z] = b
  for (const lift of [h - 0.69, h - 0.45, h - 0.22, h]) {
    rod(guard, [x, y + lift, z], [X, Y + lift, Z], lift === h ? 0.046 : 0.025)
  }
  for (let n = 0; n <= postCount; n++) {
    const k = n / postCount
    cyl(guard, x + (X - x) * k, y + (Y - y) * k + h / 2, z + (Z - z) * k, 0.033, h)
  }
}
function entrance(pane) {
  placement.tr = west
  const doors = []
  const glassDoor = new T.MeshLambertMaterial({
    color: 0x86c9c8,
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
  })
  const w = stair.right * -1 + 3.6
  const main = group(undefined, west.x, sill, west.z)
  main.rotation.y = west.a
  for (const q of [0, -7.2]) {
    const pair = []
    for (const side of [-1, 1]) {
      const door = group(main, q + side * 0.85, 0, -0.124)
      pair.push(door)
      box(glassDoor, 0, 1.46, 0, 1.7, 2.92, 0.045, 0, door)
      for (const j of [-1, 1]) box(aluminium, j * 0.832, 1.46, 0, 0.04, 2.91, 0.055, 0, door)
      cyl(0xd2c8b3, -side * 0.714, 1.43, -0.098, 0.034, 1.11, door)
      for (const h of [0.046, 2.88]) box(aluminium, 0, h, 0, 1.704, 0.088, 0.089, 0, door)
      const x = q + side * 2.65
      pane(x, 1.92, 0, 1.9, 2.95)
      block(x, 0, 1.9, 0.17, 4.57)
      box(aluminium, x + side * 0.29, 1.93, 0, 0.073, 2.94, 0.098)
      box(aluminium, q + side * 3.12, 1.91, 0, 0.23, 2.98, 0.19)
      box(steel, x, 0.51, 0, 1.89, 0.11, 0.18)
      for (const [h, color] of [
        [1.06, 0xc45150],
        [1.23, 0x138571],
      ]) {
        box(color, 0, h, 0, 1.69, 0.065, 0.073, 0, door)
        box(color, x, sill + h, 0, 1.92, 0.065, 0.078)
      }
    }
    doors.push([q, pair])
    box(aluminium, q, 3.45, 0, 6.38, 0.23, 0.2)
    box(0x365352, q, 4.04, 0, 7.13, 0.99, 0.24)
    if (q === 0)
      sign(
        '中山大学东校区学生第一食堂',
        q,
        4.045,
        -0.126,
        6.96,
        0.95,
        pi,
        '#394e49',
        '#f5b78c',
        null,
        '"STKaiti","Kaiti SC",serif',
      )
    else for (let j = 0; j < 4; j++) box(0x52716a, q - 2.52 + j * 1.68, 4.023, -0.133, 1.6, 0.9, 0.02)
    // Continuous glass above the sill at street level, solid wall upstairs.
    block(q, 0, 7.2, 0.21, roof - storey(1), '', storey(1))
  }
  for (const x of [-10.8, -3.6, 3.6]) {
    cyl(white, x, 2.46, -0.21, 0.221, 4.2)
    cyl(steel, x, 0.51, -0.21, 0.235, 0.132)
    for (let i = 1; i < 18; i++) cyl(0xcfc7b3, x, sill + i * 0.22, -0.21, 0.224, 0.012)
  }
  placement.tr = frame(west, 3.6, 0, pi)
  windows(w, 2, pane, true)
  placement.tr = west
  box(white, -3.6, 4.65, -0.8, w + 0.32, 0.58, 2.41)
  for (let j = 0; j < 4; j++) box(0xcbc6ba, -3.6, 4.44 + 0.12 * j, -2.011, w + 0.3, 0.018, 0.016)
  for (let j = 0; j < 6; j++) cyl(light, 2.4 - 2.4 * j, 4.35, -1.27, 0.119, 0.04)
  // The stacked condensing unit is visible in the left second-storey window.
  box(0xd3d5cc, -1.34, 6.68, -0.386, 0.95, 1.65, 0.53)
  for (const h of [6.31, 7.07]) {
    mesh(new T.CylinderGeometry(0.34, 0.34, 0.05, 14), 0x747f80, -1.34, h, -0.655, 1, 1, 1, 0, pi / 2)
    for (let i = -2; i <= 2; i++) box(aluminium, -1.34, h + i * 0.105, -0.694, 0.64, 0.025, 0.023)
  }
  // Pale threshold, tiled apron and the separate rail along the left-hand ramp.
  box(0xdcd6cb, -7.5, sill / 2, -1.61, 22.2, sill, 3.22)
  for (let i = 0; i < 2; i++)
    box(trim, -8.34, 0.075 * (2 - i), -3.42 - i * 0.4, 20.52, 0.15 * (2 - i), 0.4)
  for (let i = 0; i < 3; i++)
    box(0x988e7c, -8.34, sill - 0.15 * i - 0.017, -3.22 - i * 0.4, 20.51, 0.035, 0.035)
  for (let i = 0; i < 22; i++) box(0xb5ae9e, -18.35 + i, sill + 0.002, -1.61, 0.014, 0.005, 3.18)
  const len = Math.hypot(5.4, sill)
  mesh(cube, 0xd1cbc0, 2.76, 0.151, -5.92, 1.68, 0.15, len, 0, -atan2(sill, 5.4))
  rail([1.92, 0.02, -8.62], [1.92, sill, -3.22], 0.91)
  rail([1.92, sill, -3.22], [1.92, sill, -1.05], 0.91, 2)
  block(1.92, -4.88, 0.08, 7.57, 1.38)
  // Twin-leaf doors sense only pedestrians on this floor.
  return (X, Z, dt, height) => {
    const [x, z] = doorCoords(X, Z)
    for (const [q, [L, R]] of doors) {
      const target = height < storey(1) && abs(x - q) < 2.87 && abs(z) < 4.8 ? 2.56 : 0.85
      R.position.x += clamp(q + target - R.position.x, -6.6 * dt, 6.6 * dt)
      L.position.x = 2 * q - R.position.x
    }
  }
}

function stairwell(pane) {
  const { left, mid, right, foot, turn, returnAt, end, steps } = stair
  const width = right - left,
    outer = (left + mid) / 2,
    inner = (mid + right) / 2,
    half = levelHeight / 2
  const H = cz / 2,
    span = cz - 2 * end
  placement.tr = west
  // A covered common gallery. Each floor opens directly onto the aisle
  // between tables. Keep the bicycle racks below it out of the foot route.
  block(left, H, 0.12, cz - 2 * foot)
  block(right, H, 0.3, span, 4.63)
  box(sand, right, 2.27, H, 0.39, 4.54, span)
  for (const y of [storey(1), storey(2)]) {
    box(trim, mid, y - 0.28, H, width, 0.53, span)
    rail([left, y, end], [left, y, cz - end])
    box(0xb7aa94, mid, y + 0.003, H, width - 0.08, 0.018, span)
    box(trim, right, y + 3.59, H, 0.41, 1.44, span)
    for (const s of [-1, 1]) {
      const z = H + (s * (span + 3.2)) / 4
      box(mullion, right, y + 1.45, z, 0.17, 2.9, (span - 3.2) / 2)
      block(right, z, 0.21, (span - 3.2) / 2, 3, '', y)
      box(aluminium, right, y + 1.43, H + s * 1.61, 0.43, 2.86, 0.098)
    }
    sign(
      y === storey(1) ? '2F  第二食堂' : '3F  第五食堂',
      right - 0.234,
      y + 3.3,
      H,
      3.18,
      0.71,
      -pi / 2,
    )
    sign('出口  ·  外梯', right + 0.232, y + 3.3, H, 3.11, 0.64, pi / 2)
  }
  // Mirror the two sets of stairs about the midline of the short elevation.
  for (const dir of [1, -1]) {
    const z = (d) => (dir > 0 ? d : cz - d)
    const wall = frame(west, right, dir > 0 ? 0 : cz - end, -pi / 2)
    placement.tr = wall
    windows(end, 2, pane, true)
    box(sand, end / 2, 2.52, 0, end, 4.89, 0.29)
    box(windowBlue, end / 2, 2.29, 0.159, end - 0.82, 2.85, 0.21)
    for (let j = 0; j < 13; j++)
      box(mullion, 0.68 + (j * (end - 1.36)) / 12, 2.31, 0.291, 0.07, 2.89, 0.088)
    block(end / 2, 0, end, 0.37, roof)
    placement.tr = west
    const flight = (x, a, b, y) => {
      const run = b - a
      for (let j = 1; j <= steps; j++) {
        const d = a + (run * (j - 0.5)) / steps
        box(0xcab89c, x, y + j * riser - 0.144, z(d), width / 2, 0.288, tread + 0.006)
        box(
          guard,
          x,
          y + j * riser - 0.013,
          z(d - Math.sign(run) * tread * 0.4),
          width / 2 - 0.09,
          0.027,
          0.047,
        )
      }
      mesh(
        cube,
        trim,
        x,
        y + half / 2 - 0.325,
        z((b + a) / 2),
        width / 2,
        0.22,
        Math.hypot(run, half),
        0,
        -dir * Math.atan(half / run),
      )
      for (const offset of [-1, 1]) {
        const q = x + offset * (width / 4 - 0.133)
        rail([q, y, z(a)], [q, y + half, z(b)], 1.04, 5)
        rod(trim, [q, y - 0.16, z(a)], [q, y + half - 0.16, z(b)], 0.193)
      }
    }
    flight(outer, foot, turn, sill)
    // Split the first run as seen from the pavement at 13:42. The wide
    // landing joins the two channels again, leaving space to turn around.
    rail([outer, sill, z(foot)], [outer, sill + half, z(turn)], 0.94, 5)
    block(outer, z((foot + turn) / 2), 0.076, turn - foot)
    flight(outer, returnAt, end, sill + half)
    flight(inner, end, returnAt, storey(1))
    flight(outer, returnAt, end, storey(1) + half)
    const landing = (turn + returnAt) / 2
    for (const y of [sill + half, storey(1) + half]) {
      box(trim, mid, y - 0.17, z(landing), width, 0.34, returnAt - turn)
      rail([left, y, z(turn)], [left, y, z(returnAt)], 1, 2)
    }
    box(trim, mid, sill / 2, z(turn / 2), width, sill, turn)
    block(mid, z((returnAt + foot) / 2), 0.12, returnAt - foot, 4.89)
    block(mid, z((returnAt + end) / 2), 0.12, end - returnAt)
    block(inner, z(turn), width / 2, 0.15, 2.68)
    rail([inner - width / 4, sill, z(turn)], [right, sill, z(turn)])
    rail([left, storey(1) + half, z(turn)], [right, storey(1) + half, z(turn)], 1.06, 5)
    block(mid, z(turn), width, 0.09, 1.19, '', storey(1) + half)
    rail([mid, storey(2), z(end)], [right, storey(2), z(end)])
    block(inner, z(end), width / 2, 0.12, 1.19, '', storey(2))
    for (const x of [left + 0.19, right - 0.21])
      for (const d of [turn + 0.48, end + 0.15]) {
        box(trim, x, roof / 2, z(d), 0.48, roof, 0.48)
        block(x, z(d), 0.46, 0.46, roof)
      }
    for (const [h, label] of [
      [storey(1) + 0.48, '中山大学东校区学生第二食堂'],
      [roof - 0.07, '中山大学东校区学生第五食堂'],
    ]) {
      box(0x397979, mid, h, z(turn + 0.09), width + 0.15, 0.77, 0.24)
      sign(label, mid, h, z(turn - 0.04), width, 0.75, dir > 0 ? pi : 0, '#205052', '#9ad7c3')
      for (const dy of [-0.396, 0.396])
        box(guard, mid, h + dy, z(turn - 0.041), width + 0.13, 0.044, 0.047)
    }
    // The long flight reaches the centre. For the next storey turn back
    // alongside it, then turn once more at the high landing.
    sign('↑ 3F  五饭', inner, storey(1) + 3.97, z(end - 0.137), 2.56, 0.48, dir > 0 ? 0 : pi)
    box(0x28504a, inner, storey(1) + 3.97, z(end - 0.21), 2.6, 0.53, 0.13)
  }
  box(trim, mid, roof - 0.092, H, width + 0.3, 0.38, cz - 2 * turn + 0.44)
  for (let j = 0; j < 9; j++) {
    const z = turn + (j * (cz - 2 * turn)) / 8
    box(0xe4decb, mid, roof - 0.35, z, width, 0.21, 0.21)
    for (let k = 0; k < 3; k++) cyl(light, left + 1.43 + k * 2.45, roof - 0.286, z + 0.63, 0.155, 0.06)
  }
  for (const x of [mid, left]) box(white, x, roof - 0.35, H, 0.19, 0.26, cz - 2 * turn)
  // Three low steps at the pavement on 中二横路.
  const spanW = width + 3.3
  box(0xe5dcd0, left + spanW / 2, sill / 2, cz + 1.61, spanW, sill, 3.22)
  for (let i = 0; i < 2; i++)
    box(trim, left + spanW / 2, 0.075 * (2 - i), cz + 3.42 + i * 0.4, spanW, 0.15 * (2 - i), 0.4)
}

function rearWing() {
  const m = cx + joinX(39.4),
    corner = joinX(26.5)
  const kitchen = [
    [3.6, -4.9],
    [m, -4.9],
    fromEast(44, -39.4),
    fromEast(44, -34.8),
    fromEast(67, -34.8),
    fromEast(67, -26.5),
    fromEast(-corner, -26.5),
    [3.6, 8],
  ]
  placement.tr = west
  slab(kitchen, roof, roof - 0.15, 0xd5af80)
  block(3.66, 1.55, 0.2, 12.9, roof)
  block((m + 3.6) / 2, -4.91, m - 3.6, 0.29, roof)
  block((cx + corner + 3.6) / 2, 8, cx + corner - 3.6, 0.26, roof)
  placement.tr = east
  block((67 - corner) / 2, -26.53, 67 + corner, 0.31, roof)
  block(55.5, -34.8, 23, 0.31, roof)
  block(44, -37.1, 0.4, 4.6, roof)
  block((44 - joinX(39.4)) / 2, -39.4, 44 + joinX(39.4), 0.31, roof)
  // A shallow setback on the hill side. Keep the plant behind the parapet.
  for (const [tr, x, z, w] of [
    [west, 3.6, -4.9, m - 3.6],
    [east, -joinX(39.4), -39.4, joinX(39.4) + 44],
    [east, 44, -34.8, 23],
  ]) {
    placement.tr = frame(tr, x, z)
    const bays = Math.round(w / 6.3)
    if (tr === west) {
      for (const h of [4.5, 8.96, 13.45, 17.06]) box(trim, -0.02, h, 2.4, 0.16, 0.159, 5.04)
      box(white, 0, 0.45, 2.46, 0.134, 0.15, 4.96)
    }
    for (const y of [2.9, 7.35, 11.85]) {
      box(cream, w / 2, y + 1.64, -0.086, w, 0.149, 0.27)
      if (tr === west) {
        for (let j = 0; j < 15; j++) {
          const q = 1.95 + (j * (w - 3.9)) / 14
          box(0xb79162, q, y, -0.056, 1.68, 2.81, 0.12)
          box(windowBlue, q, y, -0.147, 1.49, 2.61, 0.13)
          for (const h of [-0.48, 0.8]) box(0x6d8582, q, y + h, -0.225, 1.43, 0.06, 0.07)
          box(mullion, q, y, -0.228, 0.068, 2.6, 0.08)
          box(cream, q, y - 1.34, -0.152, 1.64, 0.09, 0.47)
        }
        continue
      }
      for (let j = 0; j < bays; j++) {
        const q = ((j + 0.5) * w) / bays
        box(windowBlue, q, y, -0.02, w / bays - 1.39, 2.21, 0.17)
        for (let k = -2; k <= 2; k++) box(aluminium, q + k * 0.79, y, -0.149, 0.058, 2.21, 0.09)
        box(0x88a69e, q, y + 0.74, -0.14, w / bays - 1.4, 0.56, 0.05)
      }
    }
    if (w < 24) continue
    box(0xd8ac77, w / 2, roof + 1.54, 5.02, w, 3.13, 10.02)
    box(trim, w / 2, roof + 3.1, 5.04, w + 0.26, 0.22, 10.38)
    for (let j = 0; j < bays; j++) {
      const q = ((j + 0.5) * w) / bays,
        d = w / bays
      box(0x578087, q, roof + 1.44, 10.08, d - 0.55, 2.06, 0.138)
      for (let k = -2; k <= 2; k++)
        box(aluminium, q + (k * (d - 0.55)) / 5, roof + 1.44, 10.18, 0.062, 2.04, 0.07)
      box(aluminium, q + 1.46, roof + 0.43, 10.6, 1, 0.84, 0.61)
      box(0x435957, q, roof + 1.58, -0.04, 1.3, 2.36, 0.14)
      if (j % 2 === 1) box(guard, q, roof + 3.52, 6.8, 2.46, 0.87, 1.98)
    }
    for (const d of [0.18, 9.91]) box(sand, w / 2, roof + 3.6, d, w, 0.96, 0.35)
    const shift = tr === west ? 1 : 6
    for (const i of [0, 1]) {
      const X = shift + i * 16.34
      box(0x6b777d, X + 8, roof + 0.18, 20.1, 15.76, 0.38, 4.22)
      box(0x508d8d, X + 8, roof + 0.44, 20.1, 15.61, 0.23, 4.08)
      for (let k = 1; k <= 7; k++) box(0x83aaa5, X + 2 * k, roof + 0.565, 20.1, 0.071, 0.036, 4.01)
      for (let j = 0; j < 3; j++) {
        box(0xd9ddce, X + 2 + j * 1.71, roof + 0.46, 24.2, 1.53, 0.91, 1.26)
        cyl(guard, X + 2 + j * 1.71, roof + 0.92, 24.2, 0.51, 0.1)
      }
    }
    for (const x of [w * 0.273, w * 0.703]) {
      cyl(0x9caaa8, x, 8, -0.46, 0.38, 16)
      rod(0x9caaa8, [x, 15.83, -0.46], [x, 17.5, 1.72], 0.38)
    }
  }
}
// The covered return runs along the short western elevation beside the
// exterior stair. The opposite end has a shallower open service overhang.
function colonnade(tr, width, depth) {
  placement.tr = tr
  for (const j of [1, 3]) {
    box(trim, width / 2, storey(j) - 0.15, depth / 2, width, 0.39, depth)
    if (j === 1) {
      box(0xccb69a, width / 2, storey(1) + 0.28, depth - 0.15, width, 0.64, 0.27)
      rail([0, storey(j) + 0.38, depth], [width, storey(j) + 0.38, depth], 0.61, 8)
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = 0.3 + (i * (width - 0.6)) / 3
    box(trim, x, roof / 2, depth - 0.29, 0.49, roof, 0.49)
    block(x, depth - 0.29, 0.5, 0.5, roof)
  }
}
function forecourt() {
  placement.tr = west
  const tire = new T.TorusGeometry(0.328, 0.034, 5, 14)
  // The free-standing menu board is tucked against the inner stringer.
  box(steel, -14.1, 0.517, 0.78, 0.82, 0.12, 0.55)
  box(0x85412c, -14.1, 1.37, 0.78, 0.84, 1.68, 0.141)
  sign('今日推荐', -14.1, 1.956, 0.7, 0.795, 0.279, pi, '#85412c', '#ffefae')
  sign('二楼  ↑', -14.1, 0.841, 0.7, 0.795, 0.279, pi, '#85412c', '#ffefae')
  const plate = new T.CircleGeometry(1, 16)
  mesh(plate, white, -14.1, 1.41, 0.701, 0.32, 0.32, 1, pi)
  for (let j = 0; j < 6; j++) {
    const a = (j * pi) / 3
    mesh(
      plate,
      [0x80a436, 0xebbc56, 0xc46437][j % 3],
      -14.1 + 0.146 * sin(a),
      1.41 + 0.146 * cos(a),
      0.684 - j * 0.001,
      0.109,
      0.109,
      1,
      pi,
    )
  }
  block(-14.1, 0.78, 0.84, 0.56, 2.21)
  // Parked cycles under the landing in the 03:08 side view.
  block(-15.42, cz / 2, 2.51, 6.82, 1.31)
  box(guard, -14.65, 0.29, cz / 2, 0.073, 0.076, 6.77)
  for (let j = 0; j < 7; j++) {
    const x = -15.39 + 0.12 * (j % 3),
      z = 14.24 + j
    const paint = [0x216978, 0xdaa337, 0x669585, 0xb45136][j % 4]
    for (const side of [-1, 1]) {
      mesh(tire, 0x223640, x + side * 0.61, 0.375, z, 1, 1, 1)
      cyl(aluminium, x + side * 0.61, 0.375, z, 0.068, 0.11)
    }
    rod(paint, [x - 0.61, 0.375, z], [x + 0.12, 0.36, z], 0.041)
    rod(paint, [x - 0.61, 0.375, z], [x - 0.26, 0.868, z], 0.039)
    rod(paint, [x - 0.26, 0.868, z], [x + 0.12, 0.36, z], 0.042)
    rod(paint, [x + 0.12, 0.36, z], [x + 0.47, 0.85, z], 0.049)
    rod(steel, [x + 0.61, 0.375, z], [x + 0.4, 1.19, z], 0.031)
    box(steel, x - 0.26, 0.91, z, 0.33, 0.081, 0.19)
    box(steel, x + 0.4, 1.168, z, 0.068, 0.068, 0.52)
    box(paint, x + 0.7, 0.87, z, 0.31, 0.246, 0.363)
  }
  // Raised grass border, tree pits and fine contrasting joints around the apron.
  box(0x77934a, -21.5, 0.024, 16, 5.16, 0.047, 31.9)
  for (const x of [-24.13, -18.86]) box(0xb6a88b, x, 0.04, 16, 0.134, 0.08, 31.9)
  for (const x of [-17.8, -13.3, -8.8, -4.3, 0.2]) box(0x9c8973, x, 0.006, -8.68, 0.091, 0.011, 8.96)
  for (const z of [-5.63, -11.47]) box(0xb09d83, -8.82, 0.006, z, 18.17, 0.013, 0.115)
  for (const [x, z] of [
    [5.64, -7.22],
    [8.37, -9.32],
    [-21.3, 2.5],
    [-21.3, 31],
  ]) {
    for (const s of [-1, 1]) {
      box(0xb7b29a, x + s * 0.916, 0.094, z, 0.151, 0.187, 2)
      box(0xb7b29a, x, 0.094, z + s * 0.916, 1.73, 0.187, 0.151)
    }
    box(0x6e844e, x, 0.042, z, 1.71, 0.085, 1.71)
  }
  // Freestanding tray cart and drinks cabinet beside the second glazed bay.
  placement.level = sill
  box(0xa83d34, -9.87, 1.09, 2, 0.922, 2.18, 1.57)
  box(0x425558, -9.396, 1.06, 2, 0.08, 1.59, 1.39)
  for (let k = 0; k < 4; k++) {
    box(aluminium, -9.304, 0.425 + k * 0.347, 2, 0.18, 0.046, 1.38)
    for (let j = 0; j < 6; j++)
      cyl(
        [0xf8bd51, 0xd4573d, 0x95ded1][(k + j) % 3],
        -9.279,
        0.57 + k * 0.347,
        1.45 + j * 0.215,
        0.081,
        0.22,
      )
  }
  sign('冷 饮', -9.348, 2, 2, 1.35, 0.278, pi / 2, '#b04136')
  roomBlock(-9.87, 2, 1.31, 1.62, 2.18)
  for (const s of [-1, 1])
    for (const d of [-1, 1]) {
      const x = -3.56 + s * 0.65,
        z = -1.13 + 0.237 * d
      cyl(guard, x, 0.56, z, 0.03, 1.01)
      box(steel, x, 0.099, z, 0.102, 0.19, 0.075)
    }
  for (let k = 0; k < 3; k++) box(aluminium, -3.56, 0.27 + k * 0.38, -1.13, 1.43, 0.074, 0.53)
  roomBlock(-3.56, -1.13, 1.41, 0.56)
  placement.level = null
}

function firstHall() {
  const { pane, finish } = glazing()
  placement.tr = west
  // The wedge-shaped centre and both wings share one slab, so there is
  // neither an overlapping seam nor a hidden wall across the joining aisle.
  for (let i = 0; i <= 3; i++)
    slab(outline, storey(i), i === 0 ? sill : 0.29, [0xe1dbcf, 0xd3d5cc, 0xcfa878, 0xe6e3d9][i])
  rearWing()
  streetFront(pane)
  colonnade(frame(east, 67, -1, pi / 2), 25, 4.28)
  const move = entrance(pane)
  stairwell(pane)
  forecourt()
  diningRooms()
  finish()
  placement.level = null
  placement.tr = null
  return move
}

function thirdHall() {
  // Tangents around the three rounded corners. Build the shell, glass and
  // collision from the same perimeter, leaving the diagonal lane open.
  const curve = new T.Shape()
  curve.moveTo(613, -1275)
  curve.quadraticCurveTo(606, -1267, 617, -1263)
  curve.lineTo(662, -1247)
  curve.quadraticCurveTo(672, -1243, 673, -1253)
  curve.lineTo(680, -1327)
  curve.quadraticCurveTo(681, -1341, 670, -1335)
  curve.lineTo(613, -1275)
  const points = curve.getPoints(5)
  const solid = new T.ExtrudeGeometry(curve, { depth: 13.51, bevelEnabled: false })
  placement.level = 0
  mesh(solid, 0xcb9265, U(0), 0, W(0), S, S, 1, 0, -pi / 2)
  placement.level = null
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1],
      q = points[i],
      w = p.distanceTo(q) * S
    if (w < 0.1) continue
    const x = U((p.x + q.x) / 2),
      z = W(-(p.y + q.y) / 2)
    placement.tr = { x, z, a: atan2(q.y - p.y, q.x - p.x), k: 1, y: 1 }
    block(0, 0, w + 0.1, 0.57, 13.51, '至善园 11 号')
    for (const h of [2.38, 6.72, 11.12]) {
      box(windowBlue, 0, h, 0, w + 0.21, 2.81, 0.54)
      box(plaster, 0, h + 1.59, 0, w + 0.48, 0.39, 1.12)
      box(0x83a8a8, 0, h + 0.896, -0.29, w + 0.057, 0.76, 0.092)
      box(cream, 0, h - 1.406, -0.23, w + 0.12, 0.126, 0.45)
    }
    const n = Math.ceil(w / 4.82)
    for (let k = 0; k < n; k++) {
      box(cream, w * (k / n - 0.5), 6.73, 0, 0.36, 13.49, 0.76)
      if (w > 4.25) box(0xb4c8c3, w * ((k + 0.5) / n - 0.5), 6.73, -0.318, 0.097, 13.49, 0.119)
    }
    box(cream, 0, 13.51, 0, w + 0.4, 0.49, 1.12)
    if (w > 40) {
      box(0x254e52, 0, 1.96, 0, 10, 3.93, 0.95)
      for (let m = -4; m <= 4; m++) box(aluminium, m * 1.23, 1.7, -0.487, 0.075, 3.37, 0.077)
      for (const h of [1.2, 1.39, 3.31])
        box(h === 1.2 ? 0xb75437 : aluminium, 0, h, -0.516, 9.91, 0.095, 0.054)
      for (const j of [-1, 1]) cyl(white, j * 0.26, 1.41, -0.658, 0.046, 1.19)
      box(stone, 0, 4.02, 0, 14.2, 0.38, 4.44)
      box(0x236362, 0, 4.03, -2.13, 14.23, 0.31, 0.23)
      for (const j of [-1, 1]) {
        box(0x164f51, j * 8.4, 1.54, -0.44, 1.93, 2.48, 0.2)
        box(0xf0e4c2, j * 8.4, 1.54, -0.562, 1.7, 2.16, 0.052)
        for (let row = 0; row < 5; row++) {
          box(
            row % 2 ? 0x81654a : 0x438178,
            j * 8.4,
            2.33 - row * 0.364,
            -0.61,
            1.31,
            row === 0 ? 0.24 : 0.058,
            0.06,
          )
        }
      }
      for (const j of [-1, 1]) {
        cyl(plaster, j * 6.48, 1.93, -1.69, 0.24, 3.9)
        block(j * 6.48, -1.69, 0.45, 0.45, 3.86)
      }
      sign(
        i === 12 ? '至善园 11 号' : '三饭  1F    ·    四饭  2F',
        0,
        4.37,
        -2.24,
        11,
        1.2,
        pi,
        '#17655d',
      )
    }
  }
  placement.tr = null
  // Fill the footprint on the map without a rectangular obstruction at the tip.
  for (let w = 1249; w < 1336; w += 3) {
    const cuts = []
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1],
        q = points[i]
      if (p.y > -w !== q.y > -w) cuts.push(p.x + ((q.x - p.x) * (-w - p.y)) / (q.y - p.y))
    }
    if (cuts.length === 2 && abs(cuts[1] - cuts[0]) > 7)
      block(U((cuts[0] + cuts[1]) / 2), W(w), (abs(cuts[1] - cuts[0]) - 6) * S, 3.03 * S, 13.51)
  }
}
export function dining() {
  const update = firstHall()
  thirdHall()
  return update
}
