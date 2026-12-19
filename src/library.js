import { libraryRoof } from './libraryRoof.js'
import { buildSouthEntrance, inSouthEntry, southHeight, southRear } from './southEntrance.js'
import {
  T,
  pi,
  tau,
  sin,
  cos,
  abs,
  min,
  hypot,
  lerp,
  cube,
  ball,
  rise,
  placement,
  grade,
  mesh,
  box,
  cyl,
  oval,
  rod,
  cream,
  stone,
  steel,
  block,
  canvas,
} from './engine.js'

import { readingRooms } from './readingRooms.js'
// North elevation. The campus plan fixes the footprint. Heights and the stair count
// are proportional estimates from the frontal and reverse views, not survey data.
const floorH = 4.96,
  tread = 0.34,
  riser = floorH / 32,
  foot = -16.1,
  mid = foot + tread * 16,
  top = mid + 1.72 + 16 * tread
function stairs(z) {
  if (z < foot) return 0
  if (z < mid) return riser * (1 + Math.floor((z - foot) / tread))
  if (z < mid + 1.72) return floorH / 2
  if (z < top) return min(floorH, floorH / 2 + riser * (1 + Math.floor((z - mid - 1.72) / tread)))
  return floorH
}
function isEntry(a, b, margin = 0) {
  return (abs(a) < 12.7 && b >= foot - margin && b < 3.25) || inSouthEntry(a, b, margin)
}
function floorAt(a, b) {
  if (inSouthEntry(a, b)) return southHeight(b)
  return grade(b, a) + (isEntry(a, b) ? stairs(b) : 0)
}
export function buildLibrary() {
  placement.level = rise
  const sandstone = 0xb47860,
    brickRed = 0xa96951,
    reveal = 0x302d34,
    pearl = 0xe9e7e0,
    pale = 0xf6f6f0,
    pane = 0x244450,
    alloy = 0xa9b5b5,
    lip = 0xe2c0a2
  const plan = readingRooms(rise + floorH)
  const { halfWidth, north, south, height, thickness } = libraryRoof
  // The main plan already handles the stairs. Only add collision for the overhangs.
  for (const [a, b] of [
    [north, plan.z - plan.d],
    [plan.z + plan.d, south],
  ]) {
    block(0, (a + b) / 2, 2 * halfWidth, b - a, thickness, '图书馆屋檐', height - thickness)
  }
  // Keep the stairwell clear through the upper stacks.
  for (const j of [-1, 1])
    box(0x815044, j * 46.94, 31.63, (southRear + 5) / 2, 0.12, 7.14, southRear - 5)
  for (const j of [-1, 1]) {
    block(30 * j, 1, 34, 7, 36).wallOnly = true
    block(j * 28.1, (southRear + 91) / 2, 37.8, 91 - southRear, 37).wallOnly = true
    box(0x815044, j * 28.05, 14.9, (southRear + 91) / 2, 37.7, 40.6, 91 - southRear)
  }
  box(0x493637, 0, 21.15, 4.94, 87, 26.6, 0.3)
  for (const j of [-1, 1]) box(0x493637, j * 26.88, 3.95, 4.94, 33.2, 7.9, 0.3)
  box(0x393738, 0, 2.24, 3.1, 86, 4.5, 0.9)
  box(sandstone, 0, 4.2, 0.8, 86, 1.45, 6)
  box(0xe0aa86, 0, 4.91, 0.85, 86, 0.1, 6.2)
  // One roof surface. Cut the actual stair footprint out of the sandstone.
  const roof = new T.Shape()
  roof.moveTo(-halfWidth, -north)
  roof.lineTo(halfWidth, -north)
  roof.lineTo(halfWidth, -south)
  roof.lineTo(-halfWidth, -south)
  roof.closePath()
  const eye = new T.Path()
  eye.absellipse(0, -4.6, 10.05, 10.05, 0, tau, true)
  const hatch = new T.Path()
  const stair = plan.stairs[0]
  const left = stair.x - stair.half,
    right = stair.x + stair.half
  const start = -(plan.z + stair.z),
    end = start - stair.dir * stair.depth
  hatch.moveTo(left, start)
  hatch.lineTo(right, start)
  hatch.lineTo(right, end)
  hatch.lineTo(left, end)
  hatch.closePath()
  roof.holes.push(eye, hatch)
  const rg = new T.ExtrudeGeometry(roof, { depth: thickness, bevelEnabled: false, curveSegments: 48 })
  const top = height - rise
  mesh(rg, sandstone, 0, top - thickness, 0, 1, 1, 1, 0, -pi / 2)
  // Keep the deep cornice outside the eighth-floor headroom.
  const trim = 1.85 - thickness
  for (const j of [-1, 1]) {
    box(
      sandstone,
      j * (halfWidth - 0.09),
      top - thickness - trim / 2,
      (south + north) / 2,
      0.18,
      trim,
      south - north,
    )
    box(
      sandstone,
      0,
      top - thickness - trim / 2,
      j < 0 ? north + 0.09 : south - 0.09,
      2 * halfWidth - 0.36,
      trim,
      0.18,
    )
  }
  // Load-bearing glass at the same elevation as the surrounding roof.
  mesh(new T.CylinderGeometry(10.05, 10.05, 0.14, 96), 0x54808a, 0, top - 0.07, 4.6, 1, 1, 1)
  box(0xc28b72, 0, 36.56, -6.91, 94, 0.22, 0.36)
  for (let i = -45; i <= 45; i += 1.8) box(0x95614c, i, 35.51, -7.01, 0.032, 1.81, 0.03)
  for (let i = -9; i <= 9; i++) {
    const length = 2 * Math.sqrt(100 - i * i)
    box(steel, i, top - 0.035, 4.6, 0.073, 0.09, length)
    box(steel, 0, top - 0.035, 4.6 + i, length, 0.09, 0.073)
  }
  mesh(new T.TorusGeometry(10, 0.18, 8, 64), alloy, 0, top - 0.12, 4.6, 1, 1, 1, 0, pi / 2)
  // Curtain wall with recessed floor bands and mullions
  box(0x224754, 0, 18.93, 3.88, 22.4, 22.04, 0.52)
  for (let k = 1; k < 5; k++) {
    let y = 5.5 + k * 4.23
    box(0x20404e, 0, y + 1.3, 3.39, 22, 2.96, 0.17)
    box(0x487c82, 0, y + 3.15, 3.33, 22, 1.06, 0.24)
    box(0x9db9b4, 0, y + 2.62, 3.15, 22, 0.12, 0.33)
    for (let i = -5; i <= 5; i++) {
      box((i * 3 + k) % 4 === 0 ? 0x426573 : 0x335763, 1.92 * i, y + 1.85, 3.284, 1.86, 1.14, 0.09)
      box(0x91a7a6, 1.92 * i, y + 1.26, 3.19, 1.91, 0.039, 0.1)
    }
  }
  for (let i = -11; i <= 11; i++) box(0x629090, i * 0.96, 18.92, 3.16, 0.041, 21.81, 0.13)
  for (let j of [-1, 1]) box(0x86a7a6, j * 6.6, 18.92, 3.08, 0.41, 21.81, 0.23)
  box(0x366e76, 0, 28.3, 3.03, 22.1, 3.35, 0.31)
  box(pearl, 0, 8.27, 2.84, 22.5, 1.1, 0.46)
  for (let i = -5; i <= 5; i++) {
    if (i === 0 || abs(i) === 4) continue
    let X = i * 1.91
    box(0x26444d, X, 6.33, 2.82, 1.87, 2.69, 0.18)
    box(0x4c7075, X, 6.53, 2.69, 1.74, 1.85, 0.1)
    box(alloy, X + 0.91, 6.4, 2.62, 0.065, 2.73, 0.15)
    box(alloy, X + 0.61, 6.18, 2.51, 0.049, 0.75, 0.14)
  }
  // Small round medallion, drawn for the game
  const seal = canvas(512, 512),
    brush = seal.getContext('2d')
  brush.translate(256, 256)
  brush.fillStyle = '#d7ded8'
  brush.beginPath()
  brush.arc(0, 0, 252, 0, tau)
  brush.fill()
  brush.strokeStyle = '#354f59'
  brush.lineWidth = 11
  for (let r of [227, 147]) {
    brush.beginPath()
    brush.arc(0, 0, r, 0, tau)
    brush.stroke()
  }
  brush.fillStyle = '#273f4a'
  brush.font = 'bold 49px sans-serif'
  brush.textAlign = 'center'
  for (let [i, c] of [...'中山大学'].entries()) {
    brush.save()
    brush.rotate((i - 1.5) * 0.67)
    brush.fillText(c, 0, -167)
    brush.restore()
  }
  brush.fillText('1924', 0, 205)
  for (let j of [-1, 1]) {
    brush.beginPath()
    brush.moveTo(0, -42)
    brush.lineTo(105 * j, -99)
    brush.lineTo(105 * j, 29)
    brush.lineTo(0, 91)
    brush.fill()
  }
  const emblem = new T.CanvasTexture(seal)
  emblem.colorSpace = T.SRGBColorSpace
  const sealMaterial = new T.MeshBasicMaterial({ map: emblem, transparent: true, alphaTest: 0.3 })
  mesh(new T.PlaneGeometry(3.08, 3.08), sealMaterial, 0, 28, 2.78, 1, 1, 1, pi)
  // Real openings: horizontal stone spandrels and rows of piers stand in front of recessed glazing.
  for (let j of [-1, 1]) {
    const cx = j * 11.05
    cyl(pearl, cx, 19.45, -2.34, 0.82, 30.3)
    for (let y = 5; y < 34; y += 2.65) cyl(0xb8b6b0, cx, y, -2.34, 0.836, 0.055)
    mesh(new T.CylinderGeometry(1.4, 0.83, 1.55, 28), pale, cx, 33.87, -2.34, 1, 1, 1)
    cyl(stone, cx, 5.06, -2.34, 1.04, 0.47)
    box(sandstone, 44.95 * j, 14.68, 42, 4.1, 40, 98)
    for (let k = 0; k < 28; k++) box(0x935943, 44.95 * j, 0.7 + 1.24 * k, -7.015, 4.11, 0.036, 0.032)
    for (let n of [43.6, 45, 46.4]) box(0x976250, n * j, 17.2, -7.01, 0.03, 34.5, 0.036)
    for (let k = 0; k < 6; k++) cyl(pearl, j * (15 + 5 * k), 2.08, 0.3, 0.48, 4.18)
    box(0x263e49, 27 * j, 6.68, 0.75, 31, 3.38, 0.6)
    for (let k = 0; k < 17; k++) box(alloy, j * (11 + k * 1.9), 6.7, 0.36, 0.075, 3.2, 0.2)
    box(0x23434d, j * 41.2, 18.3, 0.2, 3.3, 21.4, 0.63)
    for (let k = 0; k < 12; k++) box(alloy, j * 41.2, 8.35 + 1.89 * k, -0.21, 3.39, 0.07, 0.12)
    const wing = (x) => 1.02 - 4.57 * (1 - ((40 - x) / 29.5) ** 2)
    for (let i = 0; i < 19; i++) {
      const step = 29.5 / 19,
        xx = 10.5 + (i + 0.5) * step,
        Z = wing(xx),
        a = -j * Math.atan(wing(xx + 0.5) - wing(xx - 0.5)),
        width = step / cos(a)
      function panel(c, y, h, b, depth, offset = 0, inset = 0) {
        box(
          c,
          j * xx + offset * cos(a) + inset * sin(a),
          y,
          Z - offset * sin(a) + inset * cos(a),
          b,
          h,
          depth,
          a,
        )
      }
      panel(0x819093, 19.42, 22.5, width + 0.06, 0.29, 0, 0.48)
      const open = i > 0 && i < 16
      for (let k = 0; k < 4; k++) {
        let y = 8.35 + 4.95 * k
        panel(i % 3 ? pearl : pale, y + 1.06, 2.12, width + 0.012, 0.68)
        panel(0xbfc2bf, y + 1.06, 0.032, width + 0.017, 0.045, 0, -0.346)
        for (let m = 0; m < 2; m++) {
          let h = y + 2.84 + m * 1.415
          panel(pearl, h + 0.565, 0.308, width + 0.015, 0.68)
          if (open) {
            for (let side of [-1, 1])
              panel(pearl, h - 0.142, 1.125, (width - 0.94) / 2, 0.68, (side * (width + 0.94)) / 4)
            panel((i + 2 * k) % 4 ? 0x253c49 : 0x425566, h - 0.142, 1.13, 1.01, 0.09, 0, 0.24)
            panel(0x869eaa, h - 0.539, 0.095, 0.95, 0.12, 0, 0.11)
          } else panel(pearl, h - 0.139, 1.13, width + 0.014, 0.68)
        }
      }
      panel(pearl, 29.39, 2.52, width + 0.025, 0.68)
      panel(0xc5c6c1, 29.35, 0.04, width + 0.03, 0.035, 0, -0.345)
      panel(0xbbc1c3, 19.52, 22.18, 0.021, 0.045, j * (width / 2 - 0.008), -0.35)
    }
  }
  // Stepped approaches with an intermediate landing, parapets, accessible crest and return.
  box(0xc9b397, 0, floorH - 0.21, 0, 24.4, 0.42, 7.6)
  for (let j of [-1, 1]) {
    let X = j * 7.24
    for (let k = 0; k < 32; k++) {
      let Z = foot + (k + 0.5) * tread + (k >= 16 ? 1.72 : 0),
        Y = (k + 1) * riser
      box(k % 2 ? 0xd0b193 : 0xc6a88c, X, Y / 2, Z, 7.78, Y, tread + 0.007)
      box(0xefe0c8, X, Y - 0.019, Z - 0.162, 7.72, 0.043, 0.041)
      for (let l = -2; l <= 2; l++) box(0x9b856f, X + l * 1.29, Y + 0.002, Z, 0.013, 0.006, 0.31)
    }
    box(0xd6b99c, X, floorH / 4, mid + 0.86, 7.74, floorH / 2, 1.72)
    for (let X of [j * 3.35, j * 11.32]) {
      block(X, (foot + top) / 2, 0.41, top - foot, 1.2)
      for (let [z1, h1, z2, h2] of [
        [foot, 0, mid, floorH / 2],
        [mid, floorH / 2, mid + 1.72, floorH / 2],
        [mid + 1.72, floorH / 2, top, floorH],
      ]) {
        let a = -Math.atan2(h2 - h1, z2 - z1),
          L = hypot(h2 - h1, z2 - z1)
        mesh(cube, sandstone, X, (h1 + h2) / 2 + 0.35, (z1 + z2) / 2, 0.49, 1.18, L, 0, a)
        mesh(cube, lip, X, (h1 + h2) / 2 + 0.976, (z1 + z2) / 2, 0.54, 0.1, L + 0.05, 0, a)
        rod(0x716960, [X, h1 + 1.18, z1], [X, h2 + 1.18, z2], 0.047)
        for (let k = 0; k < 4; k++)
          cyl(0x766652, X, lerp(h1, h2, k / 4) + 1.025, lerp(z1, z2, k / 4), 0.036, 0.3)
      }
      box(sandstone, X, 1, foot + 0.7, 1, 2, 1.8)
      cyl(steel, X, 2.36, foot, 0.088, 0.87)
      oval(cream, X, 2.91, foot, 0.265, 0.265, 0.265)
    }
    for (let k = 0; k < 4; k++) {
      let Z = -14.6 + k * 3,
        H = 0.6 + k * 0.56
      cyl(0x735033, j * 1.44, H / 2, Z, 0.25, H)
      for (let n = 0; n < 13; n++) {
        let a = (tau * n) / 13,
          px = j * 1.44,
          pz = Z
        for (let l = 0; l < 5; l++) {
          const r = 0.22 + l * 0.36,
            h = H + 0.84 + sin(l * 0.76) * 0.55
          mesh(
            ball,
            [0x31633b, 0x54843d, 0x457235][n % 3],
            px + r * sin(a),
            h,
            pz + r * cos(a),
            0.165,
            0.082,
            0.55,
            a,
            -cos(l * 0.76) * 0.85,
          )
        }
      }
    }
    box(sandstone, j * 11.5, 2.47, top - 2.88, 0.4, 4.95, 5.9)
    block(j * 11.75, -1.8, 0.44, 3.4, 1)
  }
  box(0x4b682a, 0, 0.14, -9.75, 6.4, 0.3, 12.4)
  block(0, -9.95, 6.63, 12.2, 1.1)
  for (let j of [-1, 1]) {
    block(j * 12, -9.8, 0.95, 12.4, 1.2)
    block(j * 12.1, -0.6, 0.75, 6.1, 1.2)
    for (let k = 0; k < 7; k++) {
      let X = j * (4 + k * 1.17)
      box(0xebe0c9, X, floorH + 0.004, -1.26, 0.023, 0.021, 4.9)
    }
  }
  box(sandstone, 0, 2.73, -3.89, 6.6, 5.46, 0.36)
  for (let i = -3; i <= 3; i++) box(stone, i * 1.6, floorH + 0.01, -0.1, 0.03, 0.027, 6.84)
  // Flank elevations follow the two sloping approaches.
  for (let j of [-1, 1]) {
    box(0x6b5350, 47.03 * j, -1, 43, 0.15, 9.4, 96)
    for (let k = 0; k < 8; k++) {
      let Y = -2.93 + k * 4.58
      for (let b = 0; b < 3; b++) {
        const Z = 10 + b * 29
        box(0x264b59, 47.14 * j, Y, Z, 0.24, 2.82, 24.7)
        box(pearl, j * 47.28, Y - 1.52, Z, 0.64, 0.25, 25)
        box(0xa3b9b8, 47.31 * j, Y + 0.57, Z, 0.16, 0.13, 24.7)
        for (let n = -6; n <= 6; n++) box(0xc6c8bb, j * 47.32, Y, Z + 2 * n, 0.31, 2.84, 0.12)
      }
    }
    for (let k = 0; k <= 3; k++) box(0xc08062, 47.55 * j, 14.52, -4.45 + 29 * k, 1.25, 39.5, 2.68)
  }
  return buildSouthEntrance(sealMaterial)
}

export { isEntry, floorAt, foot }
