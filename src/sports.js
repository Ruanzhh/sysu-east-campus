import {
  T,
  S,
  U,
  W,
  pi,
  tau,
  abs,
  min,
  canvas,
  box,
  mesh,
  cube,
  rod,
  sign,
  block,
  cover,
  steel,
  cream,
  white,
  stone,
} from './engine.js'

// The same layout locates the court paint, nets, hoops, goals and minimap.
// All dimensions in this section use the drawing units of roads.js.
const fields = [
  [900, 728],
  [460, 885],
]
const tennis = [[785, 764], [807, 764], ...Array.from({ length: 4 }, (_, i) => [782 + i * 18.3, 801])]
const courtRows = [
  // west edge, north edge, columns, rows, width, length, sport
  [626, 696, 4, 1, 14.96, 26, 'basketball'],
  [611, 722, 5, 1, 14.96, 26, 'basketball'],
  [611, 748, 4, 1, 14.96, 26, 'basketball'],
  [595, 785, 5, 2, 15, 25.8, 'basketball'],
  [595, 836.6, 1, 1, 15, 25.8, 'basketball'],
  [520, 785, 5, 2, 13.25, 22.1, 'volleyball'],
  [520, 836, 4, 1, 16.4, 22.7, 'volleyball'],
  [520, 870, 2, 1, 16.4, 22.7, 'volleyball'],
]
const outdoor = []
for (const [u, w, cols, rows, dx, dz, type] of courtRows)
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) outdoor.push([u + (i + 0.5) * dx, w + (j + 0.5) * dz, dx, dz, type])

export function nearCourt(u, w) {
  if (fields.some(([x, z]) => Math.abs(u - x) < 46 && Math.abs(w - z) < 69)) return 'football'
  if (
    u >= 592 &&
    u <= 690 &&
    w >= 692 &&
    w < 866 &&
    outdoor.some(
      ([x, z, dx, dz, type]) =>
        type === 'basketball' && Math.abs(u - x) <= dx / 2 + 3 && Math.abs(w - z) <= dz / 2 + 3,
    )
  )
    return 'basketball'
}

function oval(c, x, z, r, straight, color) {
  c.beginPath()
  c.roundRect(x - r, z - straight - r, 2 * r, (straight + r) * 2, r)
  if (color) {
    c.fillStyle = color
    c.fill()
  } else c.stroke()
}
function circle(c, x, z, r) {
  c.beginPath()
  c.arc(x, z, r, 0, tau)
  c.stroke()
}
function pitch(c, x, z, mask, mini) {
  c.fillStyle = mask ? '#bbb' : '#ce8867'
  if (x === 460) {
    // The west field abuts the diagonal campus boundary. The track
    // itself stays oval within the clipped sandstone apron.
    if (!mask) c.fillStyle = '#cfb89a'
    c.beginPath()
    for (const [u, w] of [
      [414, 820],
      [441, 804],
      [512, 804],
      [512, 931],
      [467, 974],
      [414, 960],
    ])
      c.lineTo(u, w)
    c.fill()
  } else c.fillRect(x - 44, z - 80, 88, 160)
  oval(c, x, z, 42, 36, mask ? '#aaa' : '#bc634d')
  if (mask) return
  oval(c, x, z, 33, 36, '#d8ae7d')
  oval(c, x, z, 32.1, 36, '#6aa64b')
  if (!mini) {
    c.strokeStyle = '#f6dac3'
    c.lineWidth = 0.12
    for (let j = 0; j <= 8; j++) oval(c, x, z, 33 + 1.08 * j, 36)
    for (const i of [-1, 1]) {
      for (let j = -6; j <= 7; j++) {
        c.beginPath()
        c.moveTo(x + 33 * i, z + 32.8 * i + j * 0.83)
        c.lineTo(x + 41.65 * i, z + 32.8 * i + j * 0.83)
        c.stroke()
      }
      for (let j = 0; j < 9; j++) {
        c.fillStyle = '#f9edd9'
        c.fillRect(x + i * (33 + j * 1.08) - 0.28, z - 12, 0.57, 1.7)
      }
    }
  }
  for (let i = 0; i < 16; i++) {
    c.fillStyle = i % 2 ? '#62a24e' : '#69ad53'
    c.fillRect(x - 28.85, z - 46.4 + i * 5.8, 57.7, 5.8)
  }
  c.strokeStyle = '#fff9df'
  c.lineWidth = mini ? 0.58 : 0.18
  c.strokeRect(x - 28, z - 45, 56, 90)
  c.strokeRect(x - 28, z, 56, 45)
  circle(c, x, z, 7.6)
  for (let j of [-1, 1]) {
    c.strokeRect(x - 16.67, z + 45 * j, 33.34, -13.65 * j)
    c.strokeRect(x - 7.55, z + 45 * j, 15.1, -4.55 * j)
    if (!mini) {
      c.beginPath()
      c.arc(x, z + 36 * j, 7.6, j > 0 ? pi + 0.68 : 0.68, j > 0 ? tau - 0.68 : pi - 0.68)
      c.stroke()
      circle(c, x, z + 36 * j, 0.24)
    }
  }
}

function paintCourt(c, x, z, w, d, type, mask, mini) {
  const basketball = type === 'basketball',
    tennisCourt = type === 'tennis'
  const a = basketball ? 6.2 : tennisCourt ? 4.55 : 3.76
  const b = basketball ? 11.43 : tennisCourt ? 9.85 : 7.52
  c.fillStyle = mask ? '#aaa' : tennisCourt ? '#b76749' : basketball ? '#bd6952' : '#488972'
  c.fillRect(x - w / 2, z - d / 2, w + 0.02, d + 0.02)
  if (mask) return
  c.fillStyle = basketball ? '#4b9274' : tennisCourt ? '#438765' : '#dc9255'
  c.fillRect(x - a, z - b, 2 * a, 2 * b)
  c.lineWidth = mini ? 0.36 : 0.115
  c.strokeStyle = '#fff4dc'
  c.strokeRect(x - a, z - b, 2 * a, 2 * b)
  c.strokeRect(x - a, z, 2 * a, b)
  if (mini) return
  if (basketball) {
    circle(c, x, z, 1.48)
    for (const j of [-1, 1]) {
      const end = z + j * b
      c.beginPath()
      c.arc(x, end - j * 1.23, 5.55, j > 0 ? pi : 0, j > 0 ? tau : pi)
      c.stroke()
      c.fillStyle = '#ba5f49'
      c.fillRect(x - 2.02, end, 4.04, -j * 4.82)
      c.strokeRect(x - 2.02, end, 4.04, -j * 4.82)
      circle(c, x, end - j * 4.82, 1.44)
    }
  } else if (tennisCourt) {
    c.strokeRect(x - 3.42, z - b, 6.84, 2 * b)
    c.strokeRect(x - 3.42, z - 5.25, 6.84, 10.5)
    c.fillStyle = '#f6ecdd'
    c.fillRect(x - 0.065, z - 5.25, 0.13, 10.5)
  } else c.strokeRect(x - a, z - 2.48, 2 * a, 4.96)
}
export function paintSports(c, mask, mini) {
  for (const [u, w] of fields) pitch(c, u, w, mask, mini)
  for (const [u, w, a, d, type] of outdoor) paintCourt(c, u, w, a, d, type, mask, mini)
  for (const [u, w] of tennis)
    paintCourt(c, u, w, w < 780 ? 21.8 : 18.1, w < 780 ? 37 : 29.9, 'tennis', mask, mini)
  c.fillStyle = mask ? '#000' : '#d8caaf'
  c.fillRect(539, 722, 67, 52)
  if (mask) return
  for (const x of [560.5, 590.1]) {
    c.fillStyle = '#409bad'
    c.fillRect(x - 11.2, 726.5, 22.4, 42)
    c.fillStyle = '#d2eddf'
    for (let j = 1; j < 8; j++) c.fillRect(x - 11.2 + 2.8 * j, 727, 0.22, 41)
  }
  if (!mini) {
    for (const [u, w, count] of [
      [774, 696, 16],
      [774, 710, 16],
      [773, 720, 15],
      [773, 736, 15],
    ]) {
      c.strokeStyle = '#fff6d7'
      c.lineWidth = 0.1
      for (let j = 0; j < count; j++) c.strokeRect(u + j * 2.57, w, 2.57, 4.53)
    }
    for (const x of [688, 773, 810]) {
      c.fillStyle = '#fbf2da'
      for (let j = 0; j < 6; j++) c.fillRect(x + j * 0.99, 779, 0.5, 2.65)
    }
  }
}

// One instanced shape per hoop, with a six-sided taper of cords below it.
const rim = new T.TorusGeometry(0.235, 0.033, 4, 14)
function baskets(u, w) {
  const x = U(u)
  for (const j of [-1, 1]) {
    const z = W(w + j * 12.05),
      board = W(w + j * 10.45)
    const paint = 0x28695b
    box(paint, x, 0.31, z, 1.08, 0.62, 0.87)
    box(paint, x, 1.63, z, 0.32, 3.15, 0.27)
    block(x, z, 1.07, 0.87, 3.4)
    rod(paint, [x, 2.11, z], [x, 3.39, board], 0.16, null, cube)
    box(paint, x, 3.34, (z + board) / 2, 0.18, 0.17, 2.03)
    box(white, x, 3.56, board, 1.87, 1.09, 0.12)
    box(0x59918b, x, 3.56, board - j * 0.071, 1.69, 0.9, 0.038)
    box(white, x, 3.35, board - j * 0.11, 0.68, 0.55, 0.05)
    box(0x66958d, x, 3.35, board - j * 0.145, 0.55, 0.42, 0.027)
    mesh(rim, 0xde5727, x, 3.05, board - j * 0.4, 1, 1, 1, 0, pi / 2)
    for (const d of [-1, 1]) {
      rod(
        cream,
        [x + d * 0.21, 3.05, board - j * 0.4],
        [x + d * 0.14, 2.65, board - j * 0.45],
        0.024,
        null,
        cube,
      )
      rod(
        cream,
        [x, 3.05, board - j * 0.4 + d * 0.21],
        [x, 2.65, board - j * 0.45 + d * 0.14],
        0.024,
        null,
        cube,
      )
    }
  }
}
function net(u, w, tennisCourt) {
  const x = U(u),
    z = W(w),
    top = tennisCourt ? 1.03 : 2.38
  const half = tennisCourt ? 6.57 : 5.6
  for (const j of [-1, 1]) {
    box(steel, x + half * j, top * 0.54, z, 0.1, top * 1.08, 0.1)
    box(tennisCourt ? 0x234f4a : 0x296aa5, x + half * j, 0.45, z, 0.25, 0.9, 0.25)
  }
  for (let i = 0; i < 5; i++) box(i === 0 ? white : steel, x, top - i * 0.206, z, half * 2, 0.037, 0.03)
  for (let i = -13; i <= 13; i++) box(steel, x + (half * i) / 14, top - 0.395, z, 0.022, 0.815, 0.028)
  block(x, z, 2 * half, 0.18, top)
}
// Share one small repeating mesh texture between short fence runs. The gaps
// at each baseline line up with the court entrances, away from the nets.
function courtFences() {
  const pattern = canvas(64, 64)
  const ctx = pattern.getContext('2d')
  ctx.strokeStyle = '#305e50'
  ctx.lineWidth = 3.6
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(64, 64)
  ctx.moveTo(64, 0)
  ctx.lineTo(0, 64)
  ctx.stroke()
  const tex = new T.CanvasTexture(pattern)
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  const mat = new T.MeshLambertMaterial({
    map: tex,
    transparent: true,
    opacity: 0.73,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const green = 0x225946
  const h = 3.39
  function panel(x1, z1, x2, z2) {
    const along = x1 !== x2,
      L = (along ? x2 - x1 : z2 - z1) * S
    const x = U((x1 + x2) / 2),
      z = W((z1 + z2) / 2)
    const g = new T.PlaneGeometry(L, h)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L * 4, uv.getY(i) * h * 4)
    mesh(g, mat, x, h / 2, z, 1, 1, 1, along ? 0 : pi / 2)
    for (const y of [0.28, h]) box(green, x, y, z, along ? L : 0.1, 0.1, along ? 0.1 : L)
    block(x, z, along ? L : 0.13, along ? 0.13 : L, h)
    const n = Math.ceil(L / 3.6)
    for (let k = 0; k <= n; k++) {
      const d = L * (k / n - 0.5)
      box(green, x + (along ? d : 0), h / 2, z + (along ? 0 : d), 0.13, h + 0.13, 0.13)
    }
  }
  for (const [l, n, r, s] of [
    [773, 744, 817.5, 781.3],
    [773, 787, 845.6, 816],
  ]) {
    panel(l, n, l, s)
    panel(r, n, r, s)
    // Leave room to enter along each side from the paths between the courts.
    for (const w of [n, s]) panel(l + 3.85, w, r - 3.85, w)
  }
}
function football(u, w) {
  for (const j of [-1, 1]) {
    const x = U(u),
      z = W(w + j * 45)
    for (const i of [-1, 1]) {
      const X = x + i * 3.66
      box(white, X, 1.22, z, 0.13, 2.44, 0.13)
      rod(white, [X, 2.43, z], [X, 0.13, z + j * 2], 0.081, null, cube)
      box(cream, X, 0.08, z + j, 0.12, 0.12, 2.1)
    }
    box(white, x, 2.44, z, 7.43, 0.14, 0.14)
    box(white, x, 0.08, z + j * 2, 7.4, 0.12, 0.12)
    for (let k = -9; k <= 9; k++)
      rod(white, [x + 0.36 * k, 2.43, z], [x + 0.36 * k, 0.14, z + j * 2], 0.029, null, cube)
    for (let k = 1; k <= 6; k++)
      box(white, x, 0.08 + k * 0.34, z + j * (2 - k * 0.28), 7.3, 0.023, 0.023)
    block(x, z + j, 7.4, 2, 2.45)
  }
}
function floodlight(u, w, direction, high = false) {
  const x = U(u),
    z = W(w),
    h = high ? 22.7 : 10.22
  box(0x586461, x, h / 2, z, 0.21, h, 0.21)
  box(0x98958a, x, 0.67, z, 0.65, 1.34, 0.65)
  box(steel, x, h, z, high ? 6.1 : 2.37, 0.44, 0.26)
  for (let k = 0; k < (high ? 2 : 1); k++)
    for (let i = 0; i < (high ? 6 : 2); i++) {
      const X = x + i - (high ? 2.5 : 0.5)
      mesh(cube, steel, X, h + k * 0.89, z, 0.86, 0.76, 0.54, 0, direction * 0.41)
      mesh(
        cube,
        white,
        X,
        h + k * 0.89 - 0.13,
        z + direction * 0.27,
        0.75,
        0.64,
        0.091,
        0,
        direction * 0.41,
      )
    }
  block(x, z, 0.63, 0.63, 1.47)
}

const stands = [
  [679, 701],
  [703, 723.8],
  [732.2, 753],
  [755, 777],
]
const aisles = [W(702), W(754)],
  deck = 4.6,
  steps = 24,
  run = 0.316,
  foot = U(851.6),
  top = foot - steps * run
export function standHeight(x, z, margin = 0) {
  if (x < U(843.1) - margin || x > foot + margin) return 0
  for (const mid of aisles) {
    if (abs(z - mid) < S + margin)
      return (deck / steps) * min(steps, 1 + Math.floor((foot + margin - x) / run))
  }
  if (x <= U(848.3) + margin && stands.some(([a, b]) => z >= W(a) && z <= W(b))) return deck
  return 0
}
function grandstand() {
  // Keep the central ground-level passage open from the gym to the running track.
  const mid = W(728)
  cover(U(836), mid, 32, 11.25, 4.42)
  for (const [a, b] of stands) {
    const z = W((a + b) / 2),
      len = (b - a) * S
    box(0xe6dfd1, U(837.7), 2.12, z, 25.5, 4.24, len)
    box(0x9f684e, U(827.2), 2.06, z, 4.9, 4.12, len + 0.42)
    block(U(832.5), z, 15.2 * S, len, 9.8, '体育场看台')
    block(U(841.7), z, 3.2 * S, len, 5.85)
    block(U(848.1), z, 0.28, len, 5.47)
    const end = W(a === 679 || a === 732.2 ? a : b)
    block(U(845.65), end, 5.18 * S, 0.18, 5.52)
    box(steel, U(845.65), 5.42, end, 5.18 * S, 0.13, 0.12)
    for (let m = 0; m < 5; m++) box(steel, U(844 + m), 5, end, 0.09, 0.87, 0.09)
    for (let k = 0; k < 15; k++) {
      const x = U(842.8) - k * 0.828,
        y = deck + 0.03 + k * 0.397
      box(0xd6cab4, x, y / 2, z, 0.831, y, len)
      const seatColor =
        a === 703 || a === 732.2
          ? k % 2
            ? 0xbf432e
            : 0xd84e3c
          : k < 5
            ? 0xeebd4a
            : k < 9
              ? 0xd85037
              : 0x3a86a9
      for (const j of [-1, 1]) {
        const Z = z + j * len * 0.245
        box(seatColor, x + 0.07, y + 0.19, Z, 0.52, 0.39, len / 2 - 1.48)
        box(seatColor, x - 0.18, y + 0.41, Z, 0.18, 0.48, len / 2 - 1.48)
        box(0x994c3b, x - 0.095, y + 0.47, Z, 0.036, 0.065, len / 2 - 1.51)
      }
    }
    box(cream, U(830.1), 5.63, z, 8.18, 9.96, len)
    box(0x476876, U(826.75), 6.74, z, 1.9, 2.76, len - 1)
    for (let i = 1; i < 7; i++) box(cream, U(825.97), 5.32, z + len * (i / 7 - 0.5), 2.13, 10.6, 0.65)
    box(cream, U(837), 4.39, z, 27.1, 0.42, len + 0.35)
    const wall = U(837.7) + 12.76
    box(0xc4b69f, wall, 0.45, z, 0.33, 0.91, len)
    for (let i = 0; i < 6; i++) {
      const Z = z + len * (i / 6 - 0.414)
      box(0xf3ebda, wall, 2.19, Z, 0.56, 4.19, 0.58)
      box(0x968d7b, wall + 0.1, 3.79, Z, 0.48, 0.52, 1)
    }
    for (let i = 0; i < 5; i++) {
      const Z = z + ((i - 2) * len) / 6
      box(0xb7aea1, wall, 2.23, Z, 0.25, 2.32, 2.94)
      box(0xefe5ce, wall + 0.11, 2.23, Z, 0.18, 2.16, 2.78)
    }
    box(steel, U(848), 5.28, z, 0.09, 0.12, len)
    for (let k = 0; k < 11; k++) box(steel, U(848), 4.87, z + len * (k / 10 - 0.5), 0.083, 0.84, 0.085)
  }
  // Two usable flights connect the track to the front-row gallery. The return
  // rails stop before the top step, so a walker can turn in either direction.
  for (const z of aisles) {
    for (let i = 0; i < steps; i++) {
      const x = foot - (i + 0.5) * run,
        y = (deck * (i + 1)) / steps
      box(0xc6bfae, x, y / 2, z, run + 0.005, y, 2 * S)
      box(cream, x + run / 2 - 0.032, y - 0.02, z, 0.072, 0.04, 2 * S)
    }
    const rear = U(825)
    box(0xc9bda3, (top + rear) / 2, deck / 2, z, top - rear, deck, 2 * S)
    block(U(834.25), z, 18.5 * S, 2 * S, deck)
    for (const j of [-1, 1]) {
      const Z = z + j * S
      block((foot + top) / 2, Z, foot - top, 0.1, 5.42)
      rod(steel, [foot, 1, Z], [top, deck + 1, Z], 0.069)
      for (let k = 0; k <= steps; k += 4)
        box(steel, foot - run * k, (deck * k) / steps + 0.5, Z, 0.08, 1, 0.08)
    }
  }
  box(0xece1ca, U(837.4), 5.12, mid, 28, 1.4, 10.15)
  box(0x426874, U(831), 8.27, mid, 13.2, 5.55, 10.45)
  for (let i = -2; i <= 2; i++) {
    box(cream, U(831) - 6.64, 8.22, mid + i * 2.29, 0.16, 5.59, 0.15)
    box(0xffeac2, U(837.4) + i * 5.11, 4.38, mid, 0.66, 0.13, 2.15)
  }
  box(cream, U(830.8), 11.38, mid, 15.62, 0.65, 11.6)
  box(stone, U(824.5), 4.84, mid, 6.43, 0.55, 15.33)
  sign('体 育 场', U(824.5) - 3.28, 5.23, mid, 8, 1.39, -pi / 2, '#95543b')
  // Shallow pitched canopy on rear columns, with a blue array on top.
  const X = U(837.5)
  for (let k = -4; k <= 4; k++) {
    const z = mid + k * 9.18
    const base = k === 0 ? 5.47 : 0
    box(cream, U(829), (16.64 + base) / 2, z, 0.69, 16.64 - base, 0.77)
    box(steel, U(834), 12.5, z, 0.38, 6.44, 0.4)
    rod(0x989b91, [U(829), 11.67, z], [U(847), 16.31, z], 0.31, null, cube)
    mesh(cube, 0xcfcabc, X, 15.89, z, 32.5, 0.61, 0.51, 0, 0, 0.078)
  }
  mesh(cube, 0xeee9d7, X, 16.42, mid, 33.16, 0.72, 75.7, 0, 0, 0.078)
  for (let i = -2; i < 3; i++)
    for (let j = -7; j <= 7; j++)
      mesh(
        cube,
        0x385b6b,
        X + i * 6.36,
        16.87 + i * 0.496,
        mid + 4.91 * j,
        6.13,
        0.22,
        4.63,
        0,
        0,
        0.078,
      )
  for (let i = -4; i <= 4; i++) box(white, X + 16.38, 17.28, mid + i * 9.15, 0.41, 1.24, 0.47)
  sign('中 山 大 学', X + 16.66, 17.47, mid, 13.5, 1.97, pi / 2, '#e3d5c0', '#993d26')
}

function pools() {
  const x = U(572.5),
    z = W(748)
  box(0xbe684c, x, 0.37, z, 67 * S, 0.74, 52 * S)
  box(0xeedec3, x, 0.81, z, 67 * S + 0.28, 0.2, 52 * S + 0.23)
  block(x, z, 67 * S, 52 * S, 1.52, '游泳池')
  for (const u of [560.5, 590.1]) {
    const X = U(u),
      Z = W(747.5)
    box(cream, X, 0.96, Z, 28.52, 0.16, 51.72)
    box(0x2e9da9, X, 1.05, Z, 27.6, 0.1, 50.5)
    for (let k = 0; k <= 8; k++) {
      const lane = X + (k - 4) * 3.41
      if (k < 8) {
        box(0x52b8cb, lane + 1.7, 1.11, Z, 3.36, 0.07, 49.9)
        box(0x258299, lane + 1.7, 1.152, Z, 0.28, 0.027, 46.21)
        for (const j of [-1, 1]) {
          box(0x258299, lane + 1.7, 1.152, Z + j * 23.12, 1.48, 0.027, 0.25)
          box(white, lane + 1.7, 1.29, Z + j * 25.47, 0.58, 0.61, 0.58)
          box(0x447496, lane + 1.7, 1.63, Z + j * 25.47, 0.76, 0.14, 0.73)
        }
      }
      box(k % 2 ? 0xf9c549 : 0xe5693b, lane, 1.17, Z, 0.098, 0.1, 50)
      for (const j of [-1, 1]) box(white, lane, 1.185, Z + j * 22.5, 0.109, 0.114, 4.96)
    }
  }
  for (const j of [-1, 1]) {
    for (let i = -10; i <= 10; i++) {
      box(steel, x + i * 3.99, 1.59, z + j * 31.22, 0.097, 1.4, 0.097)
      box(steel, x + j * 40.21, 1.59, z + i * 3.04, 0.097, 1.4, 0.097)
    }
    for (let k = 0; k < 3; k++) {
      box(steel, x, 1.39 + k * 0.43, z + j * 31.22, 80.46, 0.071, 0.075)
      box(steel, x + j * 40.21, 1.39 + k * 0.43, z, 0.071, 0.075, 62.54)
    }
  }
  for (let i = 0; i < 5; i++) {
    const X = U(545) - i * 1.14
    box(0xebdbc2, X, 1.07 + i * 0.17, z, 1.17, 0.32 + 0.34 * i, 49.8)
    box(0x5394a2, X, 1.25 + i * 0.34, z, 0.65, 0.33, 47.5)
  }
  for (let i = -3; i <= 3; i++) box(white, U(540.5), 3.35, z + i * 8.14, 0.29, 5.02, 0.36)
  mesh(cube, 0xe5e0cc, U(542.8), 5.98, z, 8.69, 0.39, 52, 0, 0, 0.1)
  box(0x31828f, U(574), 1.45, W(722), 10, 2.9, 0.63)
  sign('游 泳 池', U(574), 1.85, W(722) - 0.35, 9.46, 1.54)
}

export function sports() {
  grandstand()
  pools()
  courtFences()
  for (const [u, w] of fields) {
    football(u, w)
    for (const j of [-1, 1]) for (const k of [-1, 1]) floodlight(u + j * 37, w + k * 54, -k, true)
  }
  for (const [u, w, , , sport] of outdoor) {
    if (sport === 'basketball') baskets(u, w)
    else net(u, w, false)
  }
  for (const [u, w] of tennis) net(u, w, true)
  for (const [u, w, j] of [
    [626, 695, 1],
    [656, 695, 1],
    [685, 695, 1],
    [613, 775, -1],
    [641, 775, -1],
    [671, 775, -1],
    [595, 784, 1],
    [625, 784, 1],
    [655, 784, 1],
    [625, 838, -1],
    [655, 838, -1],
    [775, 742, 1],
    [814, 742, 1],
    [775, 818, -1],
    [810, 818, -1],
    [845, 818, -1],
    [540, 723, 1],
    [604, 723, 1],
    [540, 772, -1],
    [604, 772, -1],
  ])
    floodlight(u, w, j)
}
