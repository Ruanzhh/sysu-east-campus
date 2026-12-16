import {
  S,
  U,
  W,
  pi,
  hypot,
  sin,
  cos,
  atan2,
  box,
  cyl,
  mesh,
  cube,
  ball,
  cone,
  placement,
  sign,
  block,
  steel,
  cream,
  white,
} from './engine.js'

// Approximate corners digitised from the university's September 2026 works
// plan. The west end of 贝岗村大街 is closed between the two red areas.
const site = [
  [416, 1302],
  [525, 1206],
  [568, 1251],
  [587, 1266],
  [653, 1333],
  [526, 1420],
  [460, 1350],
  [447, 1334],
]
const street = [site[7], site[2], site[3], site[6]]
// The November notice specifies the building, not an exact fence position.
const tenth = [
  [723.6, 1432.8],
  [775.9, 1427.9],
  [778.4, 1455.2],
  [726.1, 1460.1],
]
function outline(c, points) {
  c.beginPath()
  for (const p of points) c.lineTo(...p)
  c.closePath()
}
export function paintConstruction(c, mask, mini) {
  const tr = c.getTransform()
  if (
    1200 * tr.d + tr.f > c.canvas.height ||
    415 * tr.a + tr.e > c.canvas.width ||
    tr.a * 785 + tr.e < 0
  )
    return
  for (const p of [site, tenth]) {
    c.save()
    outline(c, p)
    if (mask) {
      c.fillStyle = c.strokeStyle = '#000'
      c.lineWidth = 0.48
      c.fill()
      c.stroke()
    } else {
      c.fillStyle = mini ? '#cd8056' : '#bd9875'
      c.fill()
      if (mini) {
        c.strokeStyle = '#964431'
        c.lineWidth = 2.4
        c.stroke()
        c.clip()
        c.strokeStyle = '#ebb181'
        c.lineWidth = 3.4
        for (let i = 250; i < 811; i += 12) {
          c.beginPath()
          c.moveTo(i, 1462)
          c.lineTo(i + 132, 1200)
          c.stroke()
        }
      }
      if (p === site) {
        outline(c, street)
        // Keep the closure visually distinct from the yellow route overlay.
        c.fillStyle = mini ? '#a95032' : '#767570'
        c.fill()
        if (mini) {
          c.clip()
          c.strokeStyle = '#ffca74'
          c.lineWidth = 2.1
          for (let u = 392; u < 627; u += 8) {
            c.beginPath()
            c.moveTo(u, 1249)
            c.lineTo(u + 69, 1356)
            c.stroke()
          }
        }
      }
    }
    c.restore()
  }
}
const green = 0x235c59,
  cap = 0xd2e1dc,
  orange = 0xf2a530
function fence([u, w], [v, b], label = '', closure = false) {
  const width = hypot(v - u, b - w) * S
  placement.tr = { x: U((u + v) / 2), z: W((w + b) / 2), a: atan2(w - b, v - u), k: 1, y: 1 }
  block(0, 0, width + 0.16, 0.26, 2.74, '施工围挡')
  box(0x606768, 0, 0.17, 0, width, 0.34, 0.41)
  box(green, 0, 1.45, 0, width + 0.06, 2.31, 0.19)
  box(cap, 0, 2.65, 0, width + 0.12, 0.13, 0.32)
  box(0xd1ad61, 0, 2.32, -0.111, width, 0.06, 0.04)
  const n = Math.ceil(width / 3.65)
  for (let i = 0; i < n; i++) {
    const x = width * (i / n - 0.5)
    box(cap, x, 1.49, -0.051, 0.137, 2.58, 0.23)
    box(0x96bdb4, x + (0.5 * width) / n, 0.55, -0.111, width / n - 0.175, 0.095, 0.044)
    if (i % 3 === 0) {
      box(steel, x, 2.79, 0, 0.19, 0.19, 0.21)
      cyl(orange, x, 2.94, 0, 0.093, 0.16)
    }
  }
  if (label) {
    const count = Math.ceil(width / 67)
    for (let i = 0; i < count; i++) {
      const x = width * ((i + 0.5) / count - 0.5)
      const len = Math.min(14.23, width * 0.88, label.length * 1.04)
      box(cream, x, 1.52, -0.174, len + 0.16, 1.2, 0.12)
      sign(label, x, 1.52, -0.24, len, 1.08, pi, closure ? '#b4492a' : '#225c59', '#fff3d2')
    }
  }
  if (!closure) return
  // Red-and-white barriers mark the closed street. The open route follows
  // the outside of the fence towards the dining hall and the roundabout.
  for (let i = -1; i <= 1; i++) {
    const x = 4.43 * i
    box(0xf3e8ca, x, 0.6, -0.77, 4.37, 0.85, 0.31)
    for (let k = -3; k <= 3; k++)
      mesh(cube, 0xd25732, x + k * 0.6, 0.6, -0.94, 0.27, 0.8, 0.04, 0, 0, -0.35)
    for (const j of [-1, 1]) {
      box(steel, x + j * 1.77, 0.12, -0.76, 0.2, 0.24, 0.71)
      cyl(orange, x + j * 1.77, 1.13, -0.77, 0.083, 0.2)
    }
  }
  block(0, -0.8, 13.28, 0.74, 1.2)
  for (const j of [-1, 1]) {
    const x = j * 7.49
    box(steel, x, 0.067, -0.93, 0.62, 0.129, 0.62)
    mesh(cone, 0xe46830, x, 0.5, -0.93, 0.278, 0.8, 0.278)
    cyl(white, x, 0.601, -0.93, 0.213, 0.159)
  }
  box(0x453c35, 0, 2.88, 0, 13.4, 1.24, 0.31)
  sign('贝岗村大街西段  ·  临时封闭', 0, 2.88, -0.172, 13.24, 1.12, pi, '#483d35', '#ffdf78')
}
// Site cabins and covered piles are indicative, not a reconstruction of the
// contractor's staging plan or a prediction of the finished apartment blocks.
function cabin(u, w, a) {
  placement.tr = { x: U(u), z: W(w), a, k: 1, y: 1 }
  for (let j = 0; j < 2; j++) {
    const h = j * 3.08
    box(0xe2e6df, 0, h + 1.53, 0, 24, 3, 6.48)
    box(0x476e83, 0, h + 3, 0, 24.5, 0.22, 6.87)
    for (const side of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        box(0x557884, 5 * i, h + 1.68, side * 3.24, 2.64, 1.54, 0.17)
        box(white, 5 * i, h + 1.68, side * 3.34, 0.078, 1.57, 0.09)
      }
      box(0x42637a, side * 12, h + 1.58, 0, 0.18, 1.51, 3.67)
    }
  }
}
export function buildConstruction() {
  const graduate = '研究生公寓  ·  施工围挡'
  const labels = [
    graduate,
    '施工区域  请勿进入',
    '请绕行东门或北门',
    graduate,
    '施工区域  请勿进入',
    graduate,
    '道路施工  请绕行',
    graduate,
  ]
  for (let i = 0; i < site.length; i++)
    fence(site[i], site[(i + 1) % site.length], labels[i], i === 2 || i === 6)
  for (let i = 0; i < tenth.length; i++)
    fence(tenth[i], tenth[(i + 1) % tenth.length], '至善园 10 号  ·  宿舍改造')
  cabin(528, 1333, 0.59)
  cabin(593, 1315, 0.57)
  cabin(488, 1267, 0.71)
  placement.tr = null
  for (const [u, w] of [
    [544, 1366],
    [468, 1300],
    [517, 1250],
    [616, 1331],
  ]) {
    for (let i = 0; i < 6; i++) {
      mesh(
        ball,
        i % 3 ? 0x789267 : 0xaa805a,
        U(u) + 7 * cos(i),
        0.6,
        W(w) + 4 * sin(i),
        6.3 + i,
        2.7 + 0.21 * i,
        5.1,
        i,
      )
    }
  }
}
