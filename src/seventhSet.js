import {
  T,
  scene,
  group,
  cam,
  pi,
  box,
  cyl,
  oval,
  rod,
  canvas,
  combine,
  sun,
  sin,
  cos,
  clamp,
} from './engine.js'
import shadowCloth from './theatre/screen.webp'
import { makePerson, animatePerson } from './people.js'
import { third, storey } from './diningPlan.js'
import { wingDoor } from './thirdRooms.js'
import { GATE, CALL, LIGHT, SOUND, PLAY, ROW, BOX, SYNC, END } from './seventhRules.js'

const ground = storey(2),
  c = cos(third.a),
  s = sin(third.a)
export function world(q, d) {
  return [third.x + c * q + s * d, third.z + c * d - s * q]
}
export function local(x, z) {
  return [(x - third.x) * c - (z - third.z) * s, (x - third.x) * s + (z - third.z) * c]
}
const brass = 0xc79655,
  iron = 0x262126,
  shadow = 0x151219,
  oak = 0x814834,
  velvet = 0x792032
const merge = (p) => combine(p, new T.MeshLambertMaterial({ vertexColors: true }))
function solid(parent) {
  return {
    b: (color, x, y, z, w, h, d, r = 0) => box(color, x, y, z, w, h, d, r, parent),
    cy: (color, x, y, z, r, h) => cyl(color, x, y, z, r, h, parent),
    o: (color, x, y, z, w, h, d) => oval(color, x, y, z, w, h, d, parent),
    line: (color, a, b, r) => rod(color, a, b, r, parent),
  }
}
function ink(w, h, paint) {
  const sheet = canvas(w, h),
    ctx = sheet.getContext('2d', { willReadFrequently: true })
  paint(ctx, w, h)
  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
const flat = new T.PlaneGeometry()
function card(parent, texture, x, y, z, w, h, rotation = pi, alpha = false) {
  const mat = new T.MeshBasicMaterial({ map: texture, transparent: alpha, depthWrite: !alpha })
  const m = new T.Mesh(flat, mat)
  m.rotation.y = rotation
  m.position.set(x, y, z)
  m.scale.set(w, h, 1)
  parent.add(m)
  return m
}
function text(parent, str, x, y, z, w, h, rotation = pi, fg = '#fbd99c', bg = '#381c21') {
  const width = 512,
    height = Math.max(56, Math.round((width * h) / w))
  const texture = ink(width, height, (ctx, W, H) => {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = ctx.strokeStyle = fg
    ctx.lineWidth = Math.max(2, H * 0.014)
    ctx.strokeRect(H * 0.07, H * 0.07, W - H * 0.14, H * 0.86)
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.font = '700 ' + Math.round(0.6 * H) + 'px "Songti SC","SimSun",serif'
    ctx.fillText(str, W / 2, H * 0.54, W - H * 0.23)
  })
  return card(parent, texture, x, y, z, w, h, rotation)
}
let vaporMap
function haze(parent, x, y, z, r, color, opacity) {
  vaporMap ??= ink(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [at, a] of [
      [0, 1],
      [0.08, 0.7],
      [0.32, 0.24],
      [0.6, 0.06],
      [1, 0],
    ])
      g.addColorStop(at, 'rgba(255,255,255,' + a + ')')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  })
  const mat = new T.SpriteMaterial({
    map: vaporMap,
    transparent: true,
    color,
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity,
  })
  const m = new T.Sprite(mat)
  m.scale.set(r, r, 1)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
function light(parent, x, y, z, w, h, d, color) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color }))
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
function portal(parent) {
  const jamb = group(parent, 26.33, 0, 24.14),
    frame = group(jamb)
  const { b } = solid(frame)
  for (const side of [-1, 1]) {
    b(oak, 0.02, 1.34, side * 1.237, 0.4, 2.7, 0.241)
    b(brass, 0.231, 1.34, side * 1.12, 0.03, 2.66, 0.041)
  }
  b(iron, 0, 2.74, 0, 0.41, 0.18, 2.72)
  b(brass, 0.208, 2.82, 0, 0.052, 0.04, 2.72)
  b(0xd1a977, 0, 3.55, 0, 0.34, 1.42, 2.53)
  merge(frame)
  const panel = group(jamb)
  const wood = solid(panel)
  wood.b(0x67382a, 0, 1.33, 0, 0.17, 2.66, 2.24)
  for (let i = -7; i <= 7; i++)
    wood.b(i % 2 ? 0x9d5f3f : 0xa76947, 0.086, 1.32, i * 0.146, 0.028, 2.59, 0.133)
  for (const y of [0.22, 2.36]) {
    wood.b(oak, 0.11, y, 0, 0.067, 0.12, 2.23)
    wood.b(brass, 0.145, y, 0, 0.013, 0.02, 2.23)
  }
  wood.b(iron, 0.15, 1.4, 0, 0.16, 0.86, 0.74)
  wood.b(brass, 0.22, 1.4, 0, 0.07, 0.76, 0.66)
  wood.b(iron, 0.259, 1.4, 0, 0.028, 0.67, 0.569)
  wood.b(brass, 0.172, 1.14, 0.87, 0.068, 0.42, 0.045)
  merge(panel)
  text(jamb, '右  幕   /   验  票', 0.237, 3.15, 0, 1.79, 0.39, pi / 2)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      light(
        panel,
        0.28,
        1.31 + i * 0.103,
        -0.17 + j * 0.108,
        0.02,
        0.072,
        0.081,
        i === j || i + j === 3 ? 0xffd081 : 0x683b18,
      )
  text(panel, '07  •  01', 0.28, 1.16, 0, 0.49, 0.112, pi / 2)
  haze(panel, 0.32, 1.43, 0, 1.41, 0xff9238, 0.5)
  return panel
}
function playbill(parent) {
  const poster = ink(1152, 420, (ctx, W, H) => {
    const g = ctx.createRadialGradient(W * 0.51, H * 0.44, 0, W * 0.5, H * 0.4, W * 0.53)
    g.addColorStop(0, '#254948')
    g.addColorStop(1, '#09141e')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#b2573c'
    ctx.beginPath()
    ctx.arc(573, 192, 136, 0, 2 * pi)
    ctx.fill()
    ctx.strokeStyle = '#d2e4d644'
    ctx.lineWidth = 1
    for (let i = 0; i < 660; i++) {
      const x = (i * 11729) % W,
        y = (i * 11311) % H
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x - 3, y + ((i * 31) % 25))
      ctx.stroke()
    }
    ctx.strokeStyle = '#c8ae765e'
    ctx.lineWidth = 2
    ctx.strokeRect(16, 14, W - 32, H - 28)
    ctx.fillStyle = '#fae7bd'
    ctx.textAlign = 'center'
    ctx.font = '700 26px serif'
    ctx.fillText('雨   剧   社     /     毕   业   公   演', W / 2, 75)
    ctx.shadowBlur = 18
    ctx.shadowColor = '#130a08'
    ctx.font = '900 142px "Songti SC","SimSun",serif'
    ctx.fillText('等 雨 停', W / 2, 257)
    ctx.font = '600 24px monospace'
    ctx.fillText('1 7   J U N    ·    2 0 1 6        /        2 1   1 7', W / 2, 365)
  })
  return card(parent, poster, 42, 2.84, 30.54, 9.68, 3.53)
}
function auditorium(parent) {
  const aisle = group(parent)
  const { b, cy, o } = solid(aisle)
  // Lit end seats let the player actually count, from either end of the aisle.
  b(0x5c2031, 42, 0.009, 18.19, 2.65, 0.017, 14.87)
  for (const side of [-1, 1]) {
    for (const u of [1.164, 1.21]) b(brass, 42 + side * u, 0.022, 18.19, 0.018, 0.008, 14.87)
    for (let i = 0; i < 6; i++) {
      const x = 42 + side * 1.84,
        z = 13.6 + i * 1.87
      b(oak, x, 0.55, z, 0.17, 0.8, 0.5)
      b(brass, x, 0.965, z, 0.192, 0.04, 0.52)
      text(
        parent,
        '0' + (6 - i),
        x - side * 0.092,
        0.736,
        z,
        0.364,
        0.232,
        (-side * pi) / 2,
        '#ffdd98',
        '#43242a',
      )
      light(parent, x, 0.39, z - 0.263, 0.124, 0.043, 0.015, 0xffc076)
      haze(parent, x, 0.39, z - 0.28, 0.63, 0xff7841, 0.6)
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = 42 + side * (5.15 + i * 1.25)
      b(0x571421, x, 2.31, 30.83, 1.27, 3.21, 0.38)
      for (let j = -2; j <= 2; j++)
        cy((i + j) % 2 ? 0x7f2033 : 0x571421, x + j * 0.237, 2.31, 30.5, 0.185, 3.22)
    }
    for (let i = 0; i < 10; i++)
      cy(i % 2 ? 0x6e1728 : 0x8b2533, 42 + side * (11.32 + i * 0.415), 2.47, 26.11, 0.246, 3.57)
  }
  // A practical work light at the foot of the stage, kept on after the show.
  cy(iron, 42, 0.746, 26.55, 0.31, 0.088)
  cy(brass, 42, 1.48, 26.55, 0.032, 1.5)
  cy(iron, 42, 2.135, 26.55, 0.126, 0.14)
  merge(aisle)
  const halo = haze(parent, 42, 2.32, 26.34, 3.3, 0xffb450, 1.0)
  const bulb = new T.Mesh(new T.SphereGeometry(1, 18, 12), new T.MeshBasicMaterial({ color: 0xffeaaa }))
  bulb.scale.set(0.128, 0.18, 0.128)
  bulb.position.set(42, 2.31, 26.55)
  parent.add(bulb)
  const bill = playbill(parent)
  return { halo, bulb, bill }
}
// In the wing, the two side tables face each other. The mix desk faces
// the door. Bake all the stationary pieces into just a few draw calls.
function backstage(parent) {
  const p = group(parent),
    wall = group(p)
  const { b, cy, line, o } = solid(wall)
  const panel = 0x263733,
    pine = 0x522e26,
    edge = 0x936037,
    green = 0x176258
  b(shadow, 23, 3.52, 24.14, 6.6, 0.12, 8.05)
  b(panel, 19.875, 1.76, 24.14, 0.042, 3.5, 7.96)
  for (let j = 0; j <= 38; j++) {
    let d = 20.35 + j * 0.2
    b(j % 2 ? pine : oak, 19.92, 0.566, d, 0.1, 1.12, 0.187)
  }
  for (const z of [20.265, 28.015]) {
    const k = z < 24 ? 1 : -1
    b(panel, 23.07, 1.78, z, 6.45, 3.57, 0.05)
    for (let j = 0; j < 32; j++)
      b(j % 3 ? pine : oak, 19.98 + j * 0.199, 0.58, z + k * 0.055, 0.189, 1.17, 0.081)
    for (let j = 0; j < 5; j++) b(oak, 20 + j * 1.494, 2.24, z + k * 0.09, 0.055, 2.25, 0.14)
    for (const y of [0.11, 1.1, 1.19, 3.31])
      b(y === 1.19 ? brass : edge, 23.03, y, z + k * 0.095, 6.5, 0.058, 0.15)
    for (const y of [3.13, 3.23]) line(iron, [20, y, z + k * 0.17], [26.1, y, z + k * 0.17], 0.037)
  }
  for (const d of [21.63, 26.65]) {
    b(panel, 26.11, 1.74, d, 0.051, 3.46, 2.85)
    b(oak, 26.05, 0.53, d, 0.08, 1.06, 2.82)
    b(brass, 26.01, 1.08, d, 0.06, 0.024, 2.87)
    for (let j = -3; j <= 3; j++)
      cy(j % 2 ? 0x751f27 : 0x571a26, 25.88, 1.76, d + Math.sign(d - 24) * 0.43 + j * 0.197, 0.14, 3.39)
  }
  for (const y of [0.1, 1.11, 1.19, 3.3])
    b(y === 1.19 ? brass : edge, 19.99, y, 24.14, 0.15, 0.058, 7.68)
  for (let i = 0; i < 6; i++) b(pine, 20.16 + i * 1.147, 3.37, 24.14, 0.124, 0.201, 7.81)
  // Rug, double braid binding, a short run of chevrons.
  b(0x6a2830, 23.07, 0.016, 24.14, 4.03, 0.03, 3.47)
  for (const k of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      b(edge, 23.07, 0.038, 24.14 + k * (1.53 + i * 0.108), 3.83 + i * 0.107, 0.009, 0.031)
      b(edge, 23.07 + k * (1.88 + i * 0.074), 0.038, 24.14, 0.03, 0.009, 3.12 + i * 0.19)
    }
    for (let j = 0; j < 12; j++)
      b(0xb47347, 21.53 + j * 0.275, 0.036, 24.14 + k * 1.37, 0.074, 0.009, 0.074, pi / 4)
  }
  for (const z of [20.84, 27.44]) {
    const into = z < 24 ? 1 : -1
    b(pine, 22.38, 0.86, z, 2.69, 0.15, 1.09)
    b(edge, 22.38, 0.946, z, 2.75, 0.061, 1.12)
    for (const a of [-1, 1]) {
      for (const k of [-1, 1]) {
        b(oak, 22.38 + k * 1.15, 0.396, z + a * 0.36, 0.083, 0.826, 0.1)
        b(iron, 22.38 + k * 1.15, 0.106, z + a * 0.36, 0.1, 0.17, 0.111)
      }
      b(oak, 22.38 + a * 0.637, 0.67, z + into * 0.46, 1.226, 0.23, 0.14)
      b(brass, 22.38 + a * 0.637, 0.68, z + into * 0.54, 0.25, 0.033, 0.04)
    }
    for (let i = 0; i < 4; i++) {
      b(
        [0xae926e, 0x854833, 0x467164, 0xefe3bf][i],
        21.49,
        0.996 + i * 0.054,
        z,
        0.52,
        0.048,
        0.41,
        0.09 * i,
      )
    }
    // Enamel task lamps on hinged arms.
    cy(shadow, 23.39, 1, z - into * 0.24, 0.19, 0.051)
    line(brass, [23.39, 1, z - into * 0.24], [23.55, 1.71, z - into * 0.24], 0.024)
    line(brass, [23.55, 1.71, z - into * 0.24], [23.24, 1.88, z], 0.025)
    o(green, 23.24, 1.86, z, 0.249, 0.138, 0.19)
    cy(brass, 23.24, 1.81, z, 0.196, 0.022)
    light(p, 23.24, 1.785, z, 0.317, 0.036, 0.217, 0xffdfa7)
    haze(p, 23.24, 1.72, z + into * 0.11, 1.71, 0xffb757, 0.57)
    for (let j = 0; j < 3; j++) {
      b(iron, 20.33, 1.46 + j * 0.45, z, 0.66, 0.052, 0.97)
      for (let i = 0; i < 6; i++) {
        const h = 0.28 + ((i * j) % 3) * 0.049
        b(
          [oak, 0x30463b, 0xd29d55, velvet, 0x2d625c, 0x705a35][(i + j) % 6],
          20.33,
          1.49 + j * 0.45 + h / 2,
          z + (i - 2.5) * 0.147,
          0.421,
          h,
          0.133,
        )
        b(brass, 20.548, 1.55 + j * 0.45, z + (i - 2.5) * 0.147, 0.012, 0.012, 0.09)
      }
    }
  }
  // Mixer under the club clock. Name plates and twin VU meters.
  b(pine, 20.47, 0.436, 24.14, 1.13, 0.87, 2.56)
  b(edge, 20.51, 0.874, 24.14, 1.18, 0.075, 2.58)
  b(iron, 20.55, 0.982, 24.14, 0.979, 0.16, 2.32)
  for (let i = 0; i < 12; i++) {
    const z = 23.119 + i * 0.185
    b(0x0d1011, 20.76, 1.077, z, 0.44, 0.018, 0.04)
    b(
      i === 1 || i === 6 ? velvet : 0xd9ccb1,
      20.605 + ((i * 7) % 11) * 0.031,
      1.093,
      z,
      0.082,
      0.05,
      0.095,
    )
    for (let j = 0; j < 3; j++) {
      cy([brass, shadow, green][j], 20.43 - j * 0.108, 1.098, z, 0.041, 0.046)
    }
  }
  for (const side of [-1, 1]) {
    const z = 24.14 + side * 0.843
    b(0x392620, 20.194, 1.484, z, 0.453, 0.792, 0.632)
    b(iron, 20.433, 1.49, z, 0.027, 0.697, 0.542)
    o(shadow, 20.452, 1.43, z, 0.06, 0.217, 0.217)
    o(0x534737, 20.509, 1.43, z, 0.013, 0.095, 0.095)
    o(brass, 20.46, 1.715, z, 0.025, 0.045, 0.045)
    b(iron, 20.195, 1.32, 24.14 + side * 0.245, 0.334, 0.5, 0.465)
    light(p, 20.37, 1.39, 24.14 + side * 0.245, 0.022, 0.188, 0.365, 0xe8b266)
    b(shadow, 20.392, 1.41, 24.14 + side * 0.245, 0.012, 0.12, 0.02)
    for (let j = -3; j <= 3; j++)
      b(0x5d4320, 20.388, 1.452, 24.14 + side * 0.245 + j * 0.048, 0.01, 0.04, 0.008)
    cy(brass, 20.399, 1.188, 24.14 + side * 0.245, 0.041, 0.08)
    for (let k = 0; k < 6; k++)
      cy(k % 2 ? 0x591523 : 0x761d29, 20.13, 1.788, 24.14 + side * (1.19 + k * 0.14), 0.113, 3.08)
  }
  const clock = ink(400, 400, (g) => {
    g.fillStyle = '#e0cf9f'
    g.beginPath()
    g.arc(200, 200, 198, 0, pi * 2)
    g.fill()
    g.strokeStyle = '#794826'
    g.lineWidth = 19
    g.stroke()
    g.fillStyle = '#251f1d'
    g.textBaseline = 'middle'
    g.textAlign = 'center'
    g.font = 'bold 34px serif'
    for (let i = 1; i <= 12; i++) {
      const a = (i * pi) / 6
      g.fillText(i, 200 + 150 * sin(a), 200 - 150 * cos(a))
    }
    for (const [f, r, w] of [
      [17 / 60, 132, 7],
      [(9 + 17 / 60) / 12, 89, 13],
    ]) {
      g.strokeStyle = '#29110f'
      g.lineWidth = w
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(200, 200)
      g.lineTo(200 + sin(f * 2 * pi) * r, 200 - cos(f * 2 * pi) * r)
      g.stroke()
    }
  })
  card(p, clock, 20.015, 2.65, 24.14, 1.05, 1.05, pi / 2, true)
  const signal = ['●　 等 待 信 号', '●　 双 轨 待 机', '●　 现 场 接 通', '●　 排 练 中'].map(
    (label, i) =>
      text(
        p,
        label,
        20.025,
        1.9,
        24.14,
        1.15,
        0.239,
        pi / 2,
        i < 2 ? '#ffc87e' : '#abffca',
        i < 2 ? '#553132' : '#23423e',
      ),
  )
  text(p, '声　音　/　原 带', 22.42, 2.38, 20.407, 1.68, 0.36, 0, '#e3c791', '#23423e')
  text(p, '追　光　/　试 片', 22.42, 2.38, 27.87, 1.68, 0.36, pi, '#f3d6a4', '#4d2a22')
  // Compositor and two reels, on opposite sides of the room.
  b(iron, 22.32, 1.28, 20.72, 1.02, 0.591, 0.516)
  b(0xae936c, 22.32, 1.262, 20.989, 0.961, 0.458, 0.032)
  for (let i = 0; i < 7; i++)
    b(i === 1 ? velvet : shadow, 22.12 + i * 0.087, 1.154, 21.031, 0.063, 0.085, 0.034)
  for (const x of [21.98, 22.66]) o(iron, x, 1.203, 21.03, 0.063, 0.063, 0.028)
  const reels = []
  function spool(x, y, z, r) {
    const g = group(p, x, y, z)
    const { o, b } = solid(g)
    o(shadow, 0, 0, 0, r, r, 0.06)
    o(brass, 0, 0, 0.039, r * 0.927, r * 0.927, 0.029)
    for (let i = 0; i < 5; i++)
      o(
        iron,
        r * 0.58 * cos((2 * pi * i) / 5),
        r * 0.58 * sin((2 * pi * i) / 5),
        0.055,
        r * 0.215,
        r * 0.215,
        0.022,
      )
    o(0xdab786, 0, 0, 0.073, 0.041, 0.041, 0.022)
    merge(g)
    reels.push(g)
    return g
  }
  for (const x of [22.083, 22.556]) spool(x, 1.53, 21.053, 0.23)
  b(shadow, 22.37, 1.037, 27.43, 1.37, 0.103, 0.61)
  b(green, 22.37, 1.323, 27.43, 0.888, 0.521, 0.442)
  for (const x of [22.137, 22.63]) spool(x, 1.682, 27.37, 0.264).rotation.y = pi
  for (let i = 0; i < 5; i++) b(brass, 22.568 + i * 0.045, 1.32, 27.193, 0.014, 0.26, 0.02)
  o(iron, 22.24, 1.33, 27.215, 0.206, 0.206, 0.25)
  o(brass, 22.24, 1.33, 27.006, 0.171, 0.171, 0.094)
  const lens = light(p, 22.24, 1.33, 26.92, 0.174, 0.174, 0.02, 0x9d7b4f)
  const flare = haze(p, 22.24, 1.33, 26.86, 1.53, 0xffd171, 0.16)
  // The call box sits just beside the door, with its cord trailing down.
  b(oak, 25.555, 0.517, 22.33, 0.751, 1.025, 0.98)
  b(edge, 25.555, 1.053, 22.33, 0.818, 0.071, 1.011)
  const phone = 0xb01d22
  b(phone, 25.52, 1.184, 22.316, 0.423, 0.203, 0.644)
  o(0x8c1420, 25.52, 1.277, 22.316, 0.222, 0.075, 0.322)
  cy(iron, 25.41, 1.336, 22.316, 0.15, 0.022)
  cy(0xf8deb4, 25.41, 1.35, 22.316, 0.077, 0.014)
  for (let j = 0; j < 10; j++)
    cy(brass, 25.41 + 0.117 * sin((j * pi) / 5), 1.35, 22.316 + 0.117 * cos((j * pi) / 5), 0.017, 0.016)
  for (const k of [-1, 1]) o(phone, 25.639, 1.396, 22.316 + k * 0.284, 0.114, 0.094, 0.111)
  line(0x99131b, [25.639, 1.44, 22.021], [25.639, 1.44, 22.61], 0.059)
  for (let j = 0; j < 16; j++)
    o(
      shadow,
      25.602,
      1.36 - j * 0.065,
      21.982 - 0.29 * sin(pi * Math.min(j / 8, 0.5)),
      0.042,
      0.052,
      0.044,
    )
  text(p, '值 班　/　分 机  07', 25.81, 2.11, 22.311, 1.19, 0.265, -pi / 2)
  const ring = haze(p, 25.347, 1.43, 22.31, 0.99, 0xff4a1b, 0.8)
  // Couch, a thermos, and the forgotten umbrella.
  for (const c of [26.12, 26.62, 27.12]) {
    b(velvet, 20.52, 0.376, c, 0.834, 0.27, 0.493)
    b(0x861c2e, 20.124, 0.738, c, 0.23, 0.761, 0.49)
    o(0xad6042, 20.244, 0.826, c, 0.019, 0.022, 0.022)
  }
  for (const side of [-1, 1]) b(pine, 20.48, 0.518, 26.62 + side * 0.814, 0.945, 0.71, 0.147)
  b(iron, 20.49, 0.155, 26.62, 0.94, 0.24, 1.765)
  cy(brass, 20.455, 0.33, 22.301, 0.211, 0.644)
  cy(iron, 20.455, 0.66, 22.301, 0.202, 0.03)
  const folded = group(p, 20.45, 0.345, 22.301)
  const u = solid(folded)
  u.cy(0xa21c24, 0, 0.408, 0, 0.118, 0.715)
  u.cy(brass, 0, 0.829, 0, 0.027, 0.366)
  for (let j = 0; j < 8; j++)
    u.o(velvet, sin((j * pi) / 4) * 0.097, 0.405, cos((j * pi) / 4) * 0.097, 0.04, 0.359, 0.04)
  u.line(brass, [0, 0.975, 0], [0, 0.975, 0.14], 0.024)
  u.line(brass, [0, 0.975, 0.14], [0, 0.894, 0.14], 0.024)
  folded.rotation.z = -0.133
  merge(folded)
  merge(wall)
  return { ring, signal, reels, lens, flare, folded }
}

function finalRow(parent) {
  const row = group(parent, 37.86, 0, 11.18)
  const frames = group(row),
    { b, line, o } = solid(frames),
    pitch = 0.961
  const seats = [],
    tags = []
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * pitch
    for (const k of [-1, 1]) {
      const dx = x + k * 0.355
      line(iron, [dx, 0.04, 0.29], [dx, 0.81, -0.26], 0.039)
      line(iron, [dx, 0.04, -0.28], [dx, 0.615, 0.213], 0.039)
      b(oak, dx, 0.721, 0.035, 0.08, 0.076, 0.658)
      b(brass, dx, 0.762, 0.035, 0.061, 0.011, 0.625)
      line(iron, [dx, 0.416, 0.245], [dx, 0.694, 0.245], 0.027)
      o(brass, dx, 0.45, 0.048, 0.046, 0.046, 0.046)
    }
    b(0x4f1b1a, x, 0.954, -0.283, 0.71, 0.625, 0.14)
    b(velvet, x, 0.989, -0.204, 0.66, 0.57, 0.095)
    o(0x8e2130, x, 1.231, -0.231, 0.361, 0.136, 0.122)
    for (const u of [-1, 1]) o(0xc48653, x + u * 0.135, 0.973, -0.148, 0.023, 0.023, 0.018)
    text(row, '0' + (i + 1), x, 1.172, -0.101, 0.247, 0.138, 0, '#f8ddab', '#3c1912')
    const seat = group(row, x, 0.473, -0.206)
    const pad = solid(seat)
    pad.b(0x4f281c, 0.0, -0.034, 0.316, 0.66, 0.08, 0.613)
    pad.b(0x932432, 0.0, 0.025, 0.318, 0.659, 0.098, 0.59)
    pad.o(velvet, 0, 0.011, 0.579, 0.324, 0.059, 0.093)
    merge(seat)
    seats.push(seat)
    tags.push(text(row, [...'舟铃月鸟伞'][i], x, 0.862, -0.123, 0.257, 0.241, 0, '#5c1714', '#edcf94'))
  }
  // An unclaimed red umbrella, supported by the end chair.
  const prop = group(row, 2.5, 0.04, 0.19)
  const u = solid(prop)
  u.line(brass, [0, 0, 0], [0, 1.28, 0], 0.018)
  for (let k = 0; k < 9; k++)
    u.line(
      k % 2 ? 0xaf2623 : 0x681514,
      [0, 0.109, 0],
      [0.089 * sin(k * 0.698), 1, 0.089 * cos(k * 0.698)],
      0.046,
    )
  for (let k = 0; k < 12; k++) {
    const a = (k * pi) / 12,
      pt = (a) => [0.069 - 0.069 * cos(a), 1.25 + 0.084 * sin(a), 0]
    u.line(brass, pt(a), pt(a + pi / 12), 0.025)
  }
  prop.rotation.z = 0.161
  merge(prop)
  merge(frames)
  return { row, seats, tags, prop }
}
function shadowActor(parent) {
  const rig = makePerson(3)
  const skin = rig.p.children.find((o) => o.isSkinnedMesh)
  skin.material = new T.MeshBasicMaterial({ color: 0x130e16 })
  skin.castShadow = false
  parent.add(rig.p)
  const wrist = group(rig.sides[1].fore, 0, -0.31, 0.015)
  const bell = solid(wrist)
  bell.cy(brass, 0, -0.047, 0, 0.017, 0.098)
  bell.o(brass, 0, -0.129, 0, 0.057, 0.065, 0.057)
  bell.cy(0xc5872e, 0, -0.175, 0, 0.074, 0.032)
  bell.o(iron, 0, -0.201, 0, 0.026, 0.028, 0.026)
  merge(wrist)
  return { rig, wrist }
}
function curtain(parent) {
  // Drop the silk over the old campus sign for the performance. Split
  // travellers run along the fly rail in front of the performer.
  const map = new T.TextureLoader().load(shadowCloth)
  map.colorSpace = T.SRGBColorSpace
  const screen = card(parent, map, 42, 2.73, 30.36, 10.2, 3.89)
  const halves = [-1, 1].map((sign) => {
    const part = group(parent)
    const { b, cy } = solid(part)
    b(0x570f1b, sign * 3.78, 2.525, 26.961, 7.52, 3.94, 0.112)
    for (let i = 0; i < 30; i++)
      cy(i % 2 ? 0x9e2032 : 0x761426, sign * (0.125 + 0.252 * i), 2.525, 26.81, 0.16, 3.89)
    b(brass, sign * 0.06, 2.513, 26.633, 0.041, 3.88, 0.061)
    b(brass, sign * 3.7, 0.828, 26.644, 7.34, 0.041, 0.07)
    merge(part)
    return part
  })
  return (live) => {
    screen.visible = !!live
    screen.material.color.set(live?.step >= 3 ? 0xe5d9c5 : 0x8c796f)
    const closed = live?.step === 5 ? clamp(live.time / 1.07, 0, 1) : 0
    halves.forEach((g, i) => {
      g.visible = !!live
      g.position.x = 42 + (i ? 1 : -1) * 5.32 * (1 - closed * closed * (3 - 2 * closed))
    })
  }
}
function effects(p) {
  const close = curtain(p)
  const a = shadowActor(p)
  const row = finalRow(p)
  const shafts = []
  for (const x of [39.1, 45.1]) {
    const cone = new T.Mesh(
      new T.CylinderGeometry(0.097, 1.67, 3.58, 27, 1, true),
      new T.MeshBasicMaterial({
        transparent: true,
        color: 0xffce7f,
        opacity: 0.044,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    cone.position.set(x, 2.32, 27.45)
    cone.rotation.x = -0.48
    cone.rotation.z = x < 42 ? -0.42 : 0.42
    p.add(cone)
    shafts.push(cone)
  }
  const motes = new T.BufferGeometry()
  const coords = []
  for (let i = 0; i < 195; i++)
    coords.push(42 + sin(381 * i + 1.47) * 4.56, 0.78 + (i % 43) * 0.068, 26.87 + sin(177 * i) * 2.77)
  motes.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  const dust = new T.Points(
    motes,
    new T.PointsMaterial({
      color: 0xffca96,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      size: 0.018,
    }),
  )
  p.add(dust)
  // The theatre behind the audience remains dark through the first count.
  const black = group(p),
    { b, cy } = solid(black)
  b(0x18252a, 42, 2.24, 10.04, 30.95, 4.49, 0.167)
  for (let i = -14; i <= 14; i++) {
    b(0x3d2525, 42 + 1.033 * i, 0.69, 10.181, 0.997, 1.319, 0.115)
    b(brass, 42 + 1.033 * i, 1.373, 10.193, 1.039, 0.019, 0.126)
  }
  for (const x of [34.76, 40.93])
    for (let i = -1; i <= 1; i++) cy(velvet, x + 0.188 * i, 2.15, 10.44, 0.128, 4.02)
  merge(black)
  const title = text(p, '第   七   排', 37.86, 2.11, 10.215, 2.19, 0.368, 0)
  return (player, state, hall, t, dt) => {
    const { done, soft } = state,
      live = player.live
    const { q, d } = player,
      haunt = player.haunt || 0
    title.visible = row.row.visible = !!(done & PLAY) && !(done & END)
    for (let i = 0; i < 5; i++) {
      const seat = row.seats[i]
      const target = done & ROW && i === 1 ? -1.31 : 0
      seat.rotation.x += clamp(target - seat.rotation.x, -dt * 2.4, dt * 2.4)
      row.tags[i].visible = !!(done & ROW)
    }
    row.prop.visible = !(done & ROW)
    const { rig, wrist } = a
    const phantom = live?.step === -1
    const reveal = done & PLAY && !(done & ROW) && d < 18.9 && !soft
    const vanish = done & ROW && !(done & BOX) && q < 26.33 && !soft
    const start = !(done & GATE) && d >= 17.9 && q > 38 && !soft
    rig.p.visible = !!(live || reveal || start || vanish || (haunt && !soft))
    wrist.visible = !!live && live.step >= 3
    if (rig.p.visible) {
      const late = clamp(((live?.step || 0) - 2) / 2, 0, 1)
      const aisle = reveal || vanish
      rig.p.position.set(
        aisle ? 37.01 : live ? 40.23 : start ? 31.12 : 26.61,
        aisle ? 0.01 : live || start ? 0.72 : 0.015,
        aisle ? 10.69 : live ? 28.88 : start ? 26.99 : 24.13,
      )
      rig.p.rotation.y = aisle ? 0.25 : live ? pi - 0.34 : start ? pi - 0.64 : -pi / 2
      animatePerson(rig, t * 3.9, 0, null, t)
      rig.head.rotation.x =
        0.17 - 0.25 * late + (live?.step === 4 ? 0.31 * Math.sin(clamp(live.time, 0, 1) * pi) : 0)
      rig.head.rotation.y = aisle ? 0.78 : 0.12 * sin(t)
      rig.body.rotation.z = 0.027 * sin(t * 1.7)
      if (phantom) {
        const pos = soft ? 1 : clamp(live.time / 1.58, 0, 1)
        rig.p.position.set(40.85, 0.714, 30.21 - 2.89 * pos)
        rig.p.rotation.y = pi - 0.27
        animatePerson(rig, pos * 9.4, 1.83 * clamp(4 * (1 - pos), 0, 1), null, t)
        const arm = clamp((pos - 0.54) * 2.35, 0, 1)
        rig.sides[0].arm.rotation.x = -1.69 * arm
        rig.sides[0].fore.rotation.x = -0.037 * arm
        rig.head.rotation.y = 0.4 * arm
      }
      if (live?.step === -2) {
        // Step off the apron and down the aisle. Match the lit patch on the
        // stage to the approaching shadow without moving the player's camera.
        const u = clamp((live.time - 0.25) / 1.92, 0, 1)
        const walk = 1 - (1 - u) * (1 - u)
        const depth = 27.37 - 3.56 * walk
        const drop = clamp((26.23 - depth) / 1.19, 0, 1)
        rig.p.position.set(40.79 + 1.07 * walk, 0.714 * (1 - drop), depth)
        rig.p.rotation.y = pi - 0.24 + 0.24 * walk
        animatePerson(rig, walk * 11.5, 3.71 * (1 - u), null, t)
        rig.head.rotation.x = -0.14 + 0.24 * Math.sin(walk * pi)
        rig.head.rotation.z = 0.35 * walk
        rig.sides[0].arm.rotation.x = -1.14 * walk
        rig.sides[0].fore.rotation.x = -0.43 * walk
      }
      if (live && live.step >= 3) {
        rig.sides[1].arm.rotation.x = -0.68
        rig.sides[1].fore.rotation.x = -1.42
        wrist.rotation.x = 2.1 + 0.31 * sin(9 * t)
      }
    }
    hall.halo.material.opacity = live?.step >= 3 ? 1.12 : 0.74 + 0.035 * sin(3 * t)
    const burning = live?.lamp !== false && !(done & END)
    hall.halo.visible = burning
    hall.bulb.material.color.set(burning ? 0xffeaaa : 0x352c33)
    close(live)
    hall.bill.visible = !live
    dust.position.set(0.06 * sin(t * 0.57), 0.081 * sin(t * 0.43), 0.061 * cos(t))
    for (const shaft of shafts) shaft.material.opacity = live?.step >= 2 ? 0.081 : 0.032
  }
}

export function createSet() {
  const root = group(scene, third.x, ground, third.z)
  root.rotation.y = third.a
  const panel = portal(root)
  const play = group(root)
  play.visible = false
  const hemi = scene.children.find((m) => m.isHemisphereLight)
  const initial = {
    shadow: sun.castShadow,
    far: cam.far,
    sun: sun.intensity,
    sky: hemi.intensity,
    color: hemi.color.clone(),
    fog: scene.fog.color.clone(),
    density: scene.fog.density,
  }
  const warm = new T.PointLight(0xff994a, 14, 10, 1.7)
  const wash = new T.PointLight(0xffb464, 16, 11, 1.55)
  let hall,
    room,
    stageFX,
    entered = false
  function start() {
    if (entered) return
    entered = true
    if (!hall) {
      hall = auditorium(play)
      room = backstage(play)
      stageFX = effects(play)
    }
    play.add(warm, wash)
    play.visible = true
    scene.fog.color.set(0x08151a)
    scene.fog.density = 0.014
    hemi.color.set(0x90c6e8)
    sun.castShadow = false
    cam.far = 42
    cam.updateProjectionMatrix()
    sun.intensity = 0.081
  }
  function stop() {
    if (!entered) return
    entered = false
    sun.castShadow = initial.shadow
    cam.far = initial.far
    cam.updateProjectionMatrix()
    play.remove(warm, wash)
    play.visible = false
    hemi.intensity = initial.sky
    hemi.color.copy(initial.color)
    sun.intensity = initial.sun
    scene.fog.color.copy(initial.fog)
    scene.fog.density = initial.density
    panel.position.z = 0
    wingDoor.base = ground
  }
  function frame(player, state, t, dt) {
    const { q, d, angle, look } = player
    const { done, lit, soft } = state
    const slide = done & GATE ? 2.32 : 0
    if (q < 27.08) panel.position.z = slide
    panel.position.z += clamp(slide - panel.position.z, -dt * 2, dt * 2)
    wingDoor.base = panel.position.z > 2.06 ? ground + 2.7 : ground
    hemi.intensity = lit ? 1.6 : done & END ? 1.07 : soft ? 0.89 : 0.57
    const inside = q < 26.75
    warm.position.set(inside ? 23.11 : 27.5, inside ? 2.26 : 1.82, inside ? 25.54 : 24.14)
    warm.intensity = inside ? 7.8 : 6.9
    if (inside) {
      wash.position.set(23.13, 1.93, 22.2)
      wash.intensity = 6.7
      wash.color.set(0x93c8f9)
    } else {
      wash.position.set(42, 2.38, 26.32)
      wash.intensity = 20 + 1.2 * sin(4 * t)
      wash.color.set(0xffb464)
    }
    if (done & PLAY && !(done & END) && q > 30 && d < 19.5) {
      warm.position.set(38.7, 2.59, 12.47)
      warm.intensity = 10.5
    }
    if (done & END) {
      warm.color.set([0xff994a, 0x809cff, 0xfc6549][player.mood || 0])
      wash.color.set([0xf7cc93, 0x52cee7, 0xffaf9a][player.mood || 0])
    } else warm.color.set(0xff994a)
    if (player.haunt && !soft) hemi.intensity *= 1 - 0.61 * sin(player.haunt * pi)
    if (player.live) {
      wash.intensity = player.live.step >= 3 ? 30 : 10
      wash.color.set(player.live.step >= 3 ? 0xffc87e : 0x95b9cc)
      warm.position.set(40.25, 3.04, 29.7)
      warm.intensity = 12
      if (player.live.step === -2) {
        wash.color.set(0xf9442d)
        wash.intensity = 9 + 8 * clamp(player.live.time - 0.6, 0, 1)
        warm.position.set(42, 1.54, 26.25)
        warm.color.set(0xff4b26)
      }
    }
    stageFX(player, state, hall, t, dt)
    const channel = done & END ? 3 : done & SYNC ? 2 : done & BOX ? 1 : 0
    room.signal.forEach((m, i) => {
      m.visible = i === channel
    })
    room.ring.visible = !(done & CALL)
    room.ring.material.opacity = soft ? 0.43 : 0.35 + 0.37 * (1 + sin(t * 6))
    room.reels.forEach((m, i) => {
      if (done & (i < 2 ? SOUND : LIGHT)) m.rotation.z += dt * 1.9
    })
    room.lens.material.color.set(done & LIGHT ? 0xffe8a7 : 0x9d7b4f)
    room.flare.material.opacity = done & LIGHT ? 0.99 : 0.11
    room.folded.visible = !(done & END)
    const [x, z] = world(q, d)
    const a =
      third.a + angle + (player.sideView || 0) - (player.live ? (cam.aspect < 0.92 ? 0.166 : 0.096) : 0)
    const y =
      ground +
      (player.sitting ? 1.17 : 1.63) +
      player.bob +
      (cam.aspect < 0.98 ? clamp(12 - d, 0, 1) * 0.8 : 0)
    cam.position.set(x, y, z)
    const elevation = player.live ? (cam.aspect < 0.92 ? -0.035 : -0.102) : look
    cam.lookAt(x + sin(a), y + Math.tan(elevation), z + cos(a))
    cam.updateMatrixWorld()
  }
  return { start, stop, frame }
}
