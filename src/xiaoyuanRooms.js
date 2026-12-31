import { resident } from './campusLife.js'
// The outdoor galleries are visible from the opposite bank. Cull only
// fittings and signs hidden behind the slabs, never the walls or the stairs.
import {
  pi,
  sin,
  block,
  placement,
  box,
  mesh,
  panelLight,
  cyl,
  sign,
  rod,
  cream,
  white,
  stone,
  steel,
} from './engine.js'
import { chair as roomChair, indoorPlant, softPanel, tumbler } from './furnishings.js'
import { bookRun, slabBox, glassPane } from './roomLight.js'
import { roomBlock } from './diningPlan.js'
import { storeys, pitchY, hall, depth, annex, roomNumber, riser } from './xiaoyuanPlan.js'

export const palette = {
  C: { sign: '#125449', color: 0x286b5b, chair: 0x52766c },
  B: { sign: '#204b64', color: 0x265975, chair: 0x516f7f },
  A: { sign: '#712f2c', color: 0x89483d, chair: 0x925d4d },
}
const ash = 0xb98a5e,
  oak = 0x905e40,
  brick = 0xaa5540,
  silver = 0xabb7b8,
  dark = 0x243739

export function planter(x, z) {
  indoorPlant(x, z, 1.07)
  roomBlock(x, z, 0.62, 0.62, 1.26)
}
function seat(x, z, color, side = 1) {
  roomChair(x, 0, z, side > 0 ? 0 : pi, color, steel, true, 1.08, 1.1)
}
function desk(x, z, width, d = 0.75) {
  box(ash, x, 0.775, z, width, 0.088, d)
  box(oak, x, 0.711, z, width - 0.11, 0.063, d - 0.1)
  for (const k of [-1, 1]) box(steel, x + (width / 2 - 0.13) * k, 0.346, z, 0.082, 0.71, d - 0.11)
}
function shelves(x, z) {
  box(oak, x, 1.03, z, 2.44, 2.06, 0.47)
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 8; j++) {
      const c = [0xc09664, 0x415e65, 0xe8dbc2, 0x81403d, 0x62795a][(j + 2 * i) % 5]
      mesh(bookRun, c, x - 1 + j * 0.286, 0.29 + i * 0.47, z + 0.15, 0.255, j % 2 ? 0.34 : 0.4, 0.25)
    }
    box(ash, x, 0.076 + i * 0.47, z + 0.1, 2.43, 0.055, 0.45)
  }
  roomBlock(x, z, 2.44, 0.54, 2.06)
}
// Original illustrations for the three departments. Reuse the existing
// sign texture so each noticeboard costs one plane and no external image.
function notice(x, z, id, ink) {
  sign((g) => paintNotice(g, id, ink), x, 1.78, z, 2.96, 1.46, 0, ink)
}
function paintNotice(g, id, ink) {
  g.scale(g.canvas.width / 360, g.canvas.height / 178)
  g.fillStyle = '#ffefd1'
  g.font = 'bold 15px "PingFang SC",sans-serif'
  g.fillText(
    {
      C: '视 知 觉   /   等 长 错 觉',
      B: '管 理 学 院   /   南 学 院 楼 旧 址',
      A: '法 学 院   /   模 拟 法 庭',
    }[id],
    180,
    24,
  )
  g.fillRect(18, 43, 324, 116)
  g.strokeStyle = ink
  g.lineWidth = 3
  if (id === 'C') {
    for (const j of [-1, 1]) {
      const y = 101 + 26 * j
      g.beginPath()
      g.moveTo(88, y)
      g.lineTo(272, y)
      for (const k of [-1, 1]) {
        const a = 180 + 92 * k
        g.moveTo(a + 22 * j * k, y - 16)
        g.lineTo(a, y)
        g.lineTo(a + 22 * j * k, y + 16)
      }
      g.stroke()
    }
  } else if (id === 'B') {
    g.fillStyle = ink
    g.font = 'bold 17px "PingFang SC",sans-serif'
    g.fillText('东校园    ·    2020 年', 180, 72)
    g.font = '14px "PingFang SC",sans-serif'
    g.fillText('D202   本科教务办公室', 180, 103)
    g.fillText('D207 / D208   学生事务与职业发展办公室', 180, 132)
  } else {
    g.beginPath()
    g.moveTo(180, 60)
    g.lineTo(180, 142)
    g.moveTo(126, 142)
    g.lineTo(234, 142)
    g.moveTo(100, 74)
    g.lineTo(260, 74)
    for (const x of [111, 249]) {
      g.moveTo(x, 74)
      g.lineTo(x - 22, 116)
      g.lineTo(x + 22, 116)
      g.closePath()
      g.arc(x, 116, 22, 0, Math.PI)
    }
    g.stroke()
  }
}
function chalkboard(x, label) {
  const topics = {
    C202: ['知觉与判断', '两条线段，哪一条更长？'],
    C305: ['心理学论坛', '研究问题     实验设计     讨论'],
    D209: ['管理案例研讨', '团队决策  /  信息与分工'],
    D501: ['算法与数据结构', '图的遍历   ·   BFS  /  DFS'],
    A207: ['诉讼法教研室', '模拟庭审   /   举证与质证'],
    A208: ['刑法教研室', '案例讨论   /   事实与证据'],
  }
  const topic = topics[label]
  if (!topic) {
    for (let j = 0; j < 4; j++) {
      const d = 1.11 + 0.29 * sin(j + x)
      box(0xcddbc3, x, 2.38 - j * 0.241, -4.18 + d / 2, 0.012, 0.031, d)
      box(j ? 0xa5c2ab : 0xffdc8c, x, 2.38 - j * 0.241, -2.22 + d * 0.55, 0.012, 0.025, 1.12 * d)
    }
    return
  }
  sign((g) => paintLesson(g, label, topic), x, 1.85, -2, 4.98, 1.62, -pi / 2, '#254e44')
}
function paintLesson(g, label, topic) {
  g.scale(g.canvas.width / 490, g.canvas.height / 160)
  g.textAlign = 'left'
  g.fillStyle = '#ffdd84'
  g.font = 'bold 22px "PingFang SC",sans-serif'
  g.fillText(topic[0], 26, 36)
  g.fillRect(27, 57, 201, 2)
  g.font = '17px "PingFang SC",sans-serif'
  g.fillStyle = '#e9ebd9'
  g.fillText(topic[1], 26, 88)
  g.font = '12px sans-serif'
  g.fillText('SYSU     /     ' + label, 27, 132)
  if (label === 'C202') {
    // The same two line segments as the experiment on the corridor board.
    g.strokeStyle = '#f8eedb'
    g.lineWidth = 3
    for (const j of [-1, 1]) {
      const y = 80 + 29 * j
      g.beginPath()
      g.moveTo(310, y)
      g.lineTo(435, y)
      for (const k of [-1, 1]) {
        const mid = 372.5 + 62.5 * k
        g.moveTo(mid + 17 * j * k, y - 15)
        g.lineTo(mid, y)
        g.lineTo(mid + 17 * j * k, y + 15)
      }
      g.stroke()
    }
  } else {
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = i === 0 ? '#f1d59b' : '#c1dfd5'
      g.strokeRect(298 + i * 39, 29 + 32 * i, 65, 26)
    }
  }
}

function seminar(a, b, id, i, kind, label) {
  const { color, chair } = palette[id],
    width = b - a
  const center = (a + b) * 0.5
  const boardX = b - 0.138
  box(0x2a5049, boardX, 1.85, -2, 0.096, 1.72, 5.12)
  chalkboard(boardX - 0.055, label)
  for (const d of [-4.601, 0.601]) box(silver, boardX, 1.85, d, 0.123, 1.74, 0.08)
  box(0x7f624c, boardX, 0.1, -2, 0.12, 0.2, 7.69)
  box(silver, boardX - 0.045, 0.96, -2, 0.18, 0.076, 5.38)
  box(silver, boardX - 0.04, 2.74, -2, 0.14, 0.09, 5.38)
  for (let j = -1; j <= 1; j++) box(0xe6efdb, boardX - 0.15, 1, -2 + j * 0.25, 0.054, 0.028, 0.17)
  if (kind === 1) {
    // A discussion table with a clear passage along both ends.
    desk(center, -2, width * 0.46, 1.62)
    roomBlock(center, -2, width * 0.46 + 0.1, 3.23)
    for (let j = -1; j <= 1; j++)
      for (const s of [-1, 1]) {
        seat(center + j * 1.63, -2 + s * 1.24, chair, s)
        if (j === 0 || j === s)
          resident('discuss', center + j * 1.63, -2 + s * 1.24, s > 0 ? pi : 0, {
            desk: 0.82,
            reach: 0.54,
          })
        box(0xf7efd7, center + j * 1.63, 0.83, -2 + s * 0.5, 0.44, 0.017, 0.29, 0.18 * j * s)
      }
    shelves(b - 2.05, -5.45)
  } else if (kind === 2) {
    // D301 keeps its board, windows and shelves when the workstations disappear.
    const chapter = placement.chapter
    if (label === 'D301') placement.chapter = 3
    for (let j = 0; j < 2; j++) {
      const x = a + 2.64 + j * (width - 5.28)
      desk(x, -3.24, 3.6, 0.88)
      for (const k of [-1, 1]) {
        const q = x + k * 0.87
        seat(q, -2.39, chair)
        if (k === 1 || j === 1) resident('pc', q, -2.39, pi, { desk: 0.84, reach: 0.59 })
        box(dark, q, 1.31, -3.48, 1.01, 0.62, 0.087)
        box(i % 2 ? 0x518596 : 0x6c9fa3, q, 1.31, -3.43, 0.935, 0.548, 0.023)
        box(dark, q, 0.97, -3.5, 0.094, 0.32, 0.065)
        box(dark, q, 0.84, -3.11, 0.71, 0.035, 0.21)
      }
      roomBlock(x, -2.86, 3.64, 1.88, 1.65)
    }
    placement.chapter = chapter
    shelves(b - 2.15, 1.63)
  } else {
    // Classroom rows face the writing surface on the east wall.
    const rows = width > 14 ? 4 : 3
    resident('teach', b - 1.16, -0.59, -pi / 2)
    const start = a + 4.81
    for (let row = 0; row < rows; row++) {
      const x = start + (row * (width - 7.38)) / (rows - 1)
      box(ash, x, 0.765, -2, 0.63, 0.09, 4.3)
      box(0xede7cf, x, 0.827, -2.08 - 0.72 * (row % 2), 0.42, 0.024, 0.39, 0.15 * row)
      box(
        row % 2 ? 0x42787c : 0x88392c,
        x,
        0.854,
        -2.08 - 0.72 * (row % 2),
        0.443,
        0.024,
        0.39,
        0.15 * row,
      )
      box(0xf5eed5, x, 0.821, -3.48, 0.41, 0.016, 0.34, -0.13)
      box(color, x + 0.25, 0.45, -2, 0.08, 0.58, 4.14)
      for (const d of [-3.86, -0.14]) box(steel, x, 0.38, d, 0.46, 0.76, 0.082)
      for (const d of [-3.44, -2, -0.56]) {
        roomChair(x - 0.66, 0, d, -pi / 2, chair, steel, false, 1.18, 1.08)
        if ((row + i + Math.round(d * 2)) % 2 === 0)
          resident('note', x - 0.66, d, pi / 2, { desk: 0.81, reach: 0.49 })
      }
      roomBlock(x - 0.32, -2, 1.39, 4.29)
    }
    box(oak, b - 1.15, 0.566, -2, 0.61, 1.12, 1.38)
    box(ash, b - 1.15, 1.15, -2, 0.77, 0.09, 1.51)
    roomBlock(b - 1.15, -2, 0.72, 1.5, 1.17)
  }
  for (let j = -1; j <= 1; j++) {
    box(0xbab8ae, center + j * width * 0.29, 3.49, -2, 0.38, 0.095, 3.01)
    mesh(panelLight, 0xffffef, center + j * width * 0.29, 3.43, -2, 0.31, 0.049, 2.87)
  }
}

export function teachingRooms(w, face) {
  const { id, length: L, rooms } = w
  const { color, sign: ink } = palette[id]
  const height = storeys * pitchY
  placement.tr = w.t
  for (const { a, b, n, gate } of rooms) {
    const panes = [
      [a, gate - 1.19],
      [gate + 1.19, b],
    ]
    for (const [l, r] of panes) block((l + r) / 2, 2, r - l, 0.21, height + w.base)
    for (const x of [a, ...(n === 2 || n === rooms.length - 1 ? [b] : [])]) {
      block(x, -1.97, 0.18, 8.03, height + w.base)
      placement.level = w.base
      box(0xf0dfc7, x, height / 2, -1.94, 0.17, height, 7.98)
    }
    for (let i = 0; i < storeys; i++) {
      placement.level = w.base + i * pitchY
      placement.interior = false
      for (const [l, r] of panes) {
        const mid = (l + r) / 2
        box(brick, mid, 1.2, 2, r - l, 2.4, 0.185)
        face(mid, i * pitchY + 1.44, 2.093, r - l, 1.92)
        box(0xefd8bd, mid, 1.22, 1.893, r - l, 2.44, 0.05)
        box(0x966448, mid, 0.096, 1.849, r - l, 0.19, 0.052)
        box(0x415e65, mid, 2.74, 2, r - l, 0.74, 0.14)
        box(brick, mid, 3.39, 2, r - l, 0.58, 0.21)
        face(mid, i * pitchY + 3.39, 2.106, r - l, 0.58)
        box(0x86503c, mid, 0.24, 2.08, r - l, 0.48, 0.11)
      }
      box(0x3d565d, gate, 2.94, 2, 2.4, 1.17, 0.2)
      for (const s of [-1, 1]) box(0x563b32, gate + 1.14 * s, 1.22, 2, 0.119, 2.46, 0.26)
      placement.interior = true
      // Recessed, open timber leaf, glazing and solid brass kick plate.
      box(oak, gate - 1.01, 1.18, 1.3, 0.1, 2.36, 1.31)
      box(0x68909a, gate - 0.94, 1.6, 1.3, 0.053, 0.73, 0.91)
      box(0xc2af83, gate - 0.942, 0.21, 1.3, 0.052, 0.26, 1.23)
      box(0xe2bd6f, gate - 0.86, 1.03, 0.84, 0.15, 0.063, 0.14)
      roomBlock(gate - 1.02, 1.3, 0.13, 1.3, 2.38)
      const special = id === 'B' && i === 1 && n === 3
      const label = roomNumber(id, i, n)
      sign(label, gate, 2.78, 2.132, 1.22, 0.447, 0, ink)
      if (special || (i === 1 && n === 1)) notice(b - 3.7, 2.115, id, ink)
      else {
        box(0x754635, b - 2.65, 1.72, 2.11, 2.56, 1.18, 0.067)
        box(color, b - 2.65, 1.72, 2.162, 2.48, 1.08, 0.05)
        for (let j = 0; j < 3; j++)
          box(j === 0 ? 0xffdfa3 : 0xf7f1dd, b - 3.38 + 0.73 * j, 1.73, 2.196, 0.53, 0.72, 0.016)
      }
      const kind =
        special || label === 'A207' || label === 'A208'
          ? 1
          : label === 'D501'
            ? 2
            : (i + n + (id === 'C' ? 1 : 0)) % 3
      seminar(a, b, id, i, kind, label)
    }
    placement.interior = false
  }
  for (let i = 0; i < storeys; i++) {
    placement.level = w.base + i * pitchY
    placement.interior = true
    const way =
      id === 'A'
        ? i < 1
          ? '↑ A101'
          : i === 1
            ? '↑ 研讨室'
            : '← B 座'
        : id === 'C'
          ? '↑ B 座'
          : '↑ A 座'
    sign('← 西梯   ' + way + '   东梯 →', hall, 2.84, 1.98, 4.74, 0.57, 0, ink)
    sign(id + ' 座 · ' + (i + 1) + ' 楼', hall, 2.84, 1.93, 4.74, 0.57, pi, ink)
    for (const x of [hall - 2.12, hall + 2.12]) box(steel, x, 3.37, 1.955, 0.026, 0.54, 0.026)
    if (i === 1 && id === 'B') sign('管理学院旧址', 61, 2.76, 2.14, 3.52, 0.56, 0, ink)
    if (i === 1 && id === 'C') sign('心理学系', 28.4, 2.76, 2.14, 2.83, 0.56, 0, ink)
    // A small reading alcove beside the east stair.
    const x = L - 3.81
    box(ash, x, 0.474, 2.71, 3.36, 0.119, 0.65)
    for (const k of [-1, 1]) box(steel, x + 1.28 * k, 0.22, 2.71, 0.13, 0.44, 0.48)
    roomBlock(x, 2.71, 3.36, 0.65, 0.6)
    planter(L - 1.22, 2.85)
  }
  placement.interior = false
}
// Following the A101 event photographs, the seating rises toward wooden
// doors. There is no floor cutting across the full-height projection screen.
function auditoriumSeats(w) {
  const { first, spacing, rows, lobby, middle: z, half, aisle } = annex
  const front = first + rows * spacing,
    backHeight = rows * riser
  const span = front - lobby
  placement.level = w.base
  box(0x956e52, (lobby + first) / 2, backHeight / 2, z, first - lobby, backHeight, 2 * half)
  box(0x76462e, lobby, 2.035, z, 0.22, 4.07, 2 * half)
  block(lobby, z, 0.24, half * 2, 2 * pitchY + w.base)
  // A pair of doors on the back wall. Both aisles open onto the landing.
  for (const s of [-1, 1]) {
    box(0x643b2a, lobby + 0.13, backHeight + 1.43, z + s * 1.23, 0.14, 2.86, 2.45)
    for (const v of [0.46, 1.42, 2.38]) {
      box(0x8e553b, lobby + 0.217, backHeight + v, z + s * 1.24, 0.052, 0.77, 2.08)
      box(0x75432b, lobby + 0.25, backHeight + v, z + s * 1.24, 0.052, 0.59, 1.9)
    }
    box(0xe4c189, lobby + 0.31, backHeight + 1.28, z + 0.24 * s, 0.105, 0.52, 0.061)
    const side = z + s * (half - 0.06)
    block((lobby + front) / 2, side, span, 0.09, 3.4, '', w.base)
    for (let i = 0; i < rows; i++) {
      const q = first + (i + 0.5) * spacing,
        y = (rows - i) * riser
      box(0xb89b7b, q, y + 0.39, side, spacing, 0.78, 0.1)
      box(0x795137, q, y + 0.8, side, spacing, 0.065, 0.135)
    }
    box(0x754632, (lobby + first) / 2, backHeight + 0.4, side, first - lobby, 0.8, 0.14)
  }
  for (let i = 0; i < rows; i++) {
    const q = first + (i + 0.5) * spacing,
      y = (rows - i) * riser
    box(0xb8ab9a, q, y / 2, z, spacing, y, 2 * half)
    box(0xd9d0bf, q, y - 0.02, z, spacing, 0.04, 2 * half)
    for (const s of [-1, 1])
      box(0xf3ca72, q + spacing / 2 - 0.08, y + 0.007, z + s * aisle, 0.089, 0.014, 1.39)
    placement.interior = true
    // Leave two full-width walking aisles through all eleven rows.
    for (const k of [-1, 0, 1]) {
      const c = z + k * 4.86,
        count = k === 0 ? 6 : 5
      const width = count * 0.55
      roomBlock(q, c, 1.01, width, y + 1.18)
      box(0x374a50, q - 0.29, y + 0.28, c, 0.124, 0.52, width)
      for (let seat = 0; seat < count; seat++) {
        const d = c + (seat - (count - 1) / 2) * 0.55
        softPanel(0x24445d, q - 0.31, y + 0.816, d, 0.16, 0.826, 0.492)
        softPanel(0x365c7c, q - 0.23, y + 0.946, d, 0.125, 0.52, 0.472)
        softPanel(0x305572, q, y + 0.51, d, 0.57, 0.154, 0.493)
        box(0x5a4136, q - 0.04, y + 0.69, d + 0.253, 0.57, 0.086, 0.071)
      }
    }
    placement.interior = false
  }
}

function projection(w) {
  const { middle: z, right: b, back, first } = annex
  const high = 2 * pitchY
  placement.level = w.base
  placement.interior = true
  const mahogany = 0x7e402e
  box(mahogany, b - 0.24, high / 2, z, 0.24, high, 18.96)
  for (let i = -10; i <= 10; i++) box(0x603629, b - 0.382, high / 2, z + 0.86 * i, 0.028, high, 0.023)
  box(0x1c2327, b - 1.236, 3.71, z, 0.242, 5.78, 11.08)
  box(0xe3d9bf, b - 1.38, 3.71, z, 0.05, 5.46, 10.76)
  sign('中山大学法学院', b - 1.42, 4.32, z, 8.04, 1.42, -pi / 2, '#e7dfd1', '#672c2c')
  sign('A101   ·   模 拟 法 庭', b - 1.42, 3.07, z, 6.41, 0.76, -pi / 2, '#e7dfd1', '#753e33')
  roomBlock(b - 0.81, z, 1.45, 11.12, 6.64)
  // Lectern, microphone, panel table and the first row of conference seats.
  box(0x934329, b - 4, 0.6, z + 4.2, 0.81, 1.2, 1.61)
  box(0xb7663b, b - 4, 1.22, z + 4.2, 0.95, 0.13, 1.84)
  for (const j of [-1, 1])
    rod(steel, [b - 4, 1.29, z + 4.2 + j * 0.44], [b - 3.8, 1.67, z + 4.2 + j * 0.29], 0.024)
  roomBlock(b - 4, z + 4.2, 0.99, 1.85, 1.33)
  const x = b - 5.72
  box(mahogany, x, 0.42, z - 1.04, 0.94, 0.83, 7.64)
  box(0xa64c35, x, 0.88, z - 1.04, 1.02, 0.101, 7.82)
  roomBlock(x + 0.35, z - 1.04, 2.02, 7.76)
  for (let k = -2; k <= 2; k++) {
    const d = z - 1.04 + k * 1.45
    roomChair(x + 0.8, 0, d, pi / 2, 0x713c32, 0x533931, true, 1.29, 1.1)
    box(0xffb7a4, x - 0.24, 1.03, d, 0.067, 0.19, 0.43)
    tumbler(x + 0.08, 0.93, d + 0.48)
  }
  for (let i = 0; i < 9; i++) {
    const q = first - 2 + i * 3.98
    box(0x938e81, q, high - 0.412, z, 0.04, 0.05, 18.74)
    for (let j = -3; j <= 3; j++) {
      mesh(panelLight, 0xfffcee, q + 1.24, high - 0.46, z + j * 2.49, 1.85, 0.061, 1.06)
    }
  }
  box(steel, first + 6.8, high - 1, z, 0.08, 1.54, 0.08)
  box(0x474948, first + 6.8, high - 1.82, z, 0.8, 0.29, 0.63)
  box(white, first + 7.21, high - 1.82, z, 0.064, 0.17, 0.19)
  // Tall windows and pleated curtains on the side wall.
  for (let i = 0; i < 9; i++) {
    const q = first + 1.33 + 3.63 * i
    if (q > annex.entry - 4 && q < annex.entry + 3.25) continue
    for (let j = 0; j < 5; j++)
      box(
        j % 2 ? 0xc8b69a : 0xe0d1b7,
        q + 0.17 * j,
        3.91,
        back + 0.36 + (j % 2) * 0.068,
        0.174,
        6.17,
        0.16,
      )
    if (!(i % 3)) box(0x343738, q + 0.39, 5.65, back + 0.75, 0.62, 0.85, 0.49)
  }
  placement.interior = false
}

export function auditorium(w) {
  const { left: a, right: b, entry, back, lobby, middle: mid, half } = annex
  const d = -depth,
    high = 2 * pitchY
  placement.tr = w.t
  placement.level = w.base
  const l = b - a
  mesh(slabBox, 0xc9ab94, (a + b) / 2, -w.base / 2, mid, l, w.base, d - back)
  for (const q of [a, b]) {
    box(brick, q, high / 2, mid, 0.34, high, d - back)
    block(q, mid, 0.36, d - back, high + w.base)
  }
  for (const [start, end] of [
    [a, entry - 3.25],
    [entry + 3.25, b],
  ]) {
    const q = (start + end) / 2
    block(q, back, end - start, 0.3, high + w.base)
    box(0x426373, q, high / 2, back, end - start, high - 0.54, 0.23)
    placement.interior = true
    mesh(glassPane, 0xf9f9f5, q, high / 2, back + 0.14, end - start, high - 1.8, 0.016)
    placement.interior = false
    for (let j = 0; j < 2; j++)
      box(j ? cream : brick, q, 0.45 + j * (high - 0.9), back, end - start, 0.9, 0.36)
    for (let x = start + 0.22; x < end; x += 3.19) box(brick, x, high / 2, back, 0.39, high, 0.51)
    box(stone, q, pitchY, back, end - start, 0.21, 0.54)
  }
  block(entry, back, 6.5, 0.35, pitchY, '', w.base + pitchY)
  box(0x3e6674, entry, pitchY * 1.5, back, 6.5, pitchY, 0.31)
  block((w.length + b) / 2, d, b - w.length, 0.3, high + w.base)
  box(brick, (w.length + b) / 2, high / 2, d, b - w.length, high, 0.3)
  mesh(slabBox, stone, (a + b) / 2, high - 0.17, mid, l + 0.56, 0.34, d - back + 0.43)
  mesh(slabBox, stone, (a + lobby) / 2, pitchY - 0.14, mid, lobby - a, 0.28, d - back)
  box(0xf2e6cf, lobby, (pitchY + high) / 2, mid, 0.18, pitchY, d - back)
  block(lobby, mid, 0.19, d - back, pitchY, '', w.base + pitchY)
  auditoriumSeats(w)
  projection(w)
  // The ground floor lobby opens onto the two side aisles. The upper
  // seminar room is reached from A's second floor and terminates at a wall.
  placement.level = w.base
  placement.interior = true
  sign('A101 · 模拟法庭', hall, 2.67, d - 0.14, 4.15, 0.67, 0, palette.A.sign)
  sign('←  两侧通道  →', lobby - 0.13, 1.77, mid, 3.4, 0.62, -pi / 2, palette.A.sign)
  for (const s of [-1, 1]) planter(lobby - 1.09, mid + s * (half - 1.06))
  placement.level = w.base + pitchY
  sign('案例研讨室', hall, 2.7, d - 0.14, 3.96, 0.65, 0, palette.A.sign)
  desk(51.95, mid, 3.16, 7.63)
  roomBlock(51.95, mid, 4.7, 7.83)
  for (const j of [-1, 1])
    for (let k = -2; k <= 2; k++) {
      roomChair(51.95 + 1.94 * j, 0, mid + 1.45 * k, (pi / 2) * j, 0x96543a, steel, true, 1.34, 1.15)
    }
  for (const q of [47.6, 51.1, 54.35]) mesh(panelLight, 0xfffdf2, q, 3.41, mid, 0.62, 0.091, 12.36)
  sign('案例研讨   /   事实与证据', lobby - 0.11, 1.86, mid, 6.15, 1.74, -pi / 2, '#244d45')
  placement.interior = false
}
