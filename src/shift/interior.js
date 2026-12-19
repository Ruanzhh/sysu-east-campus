import { paint, plate } from './art.js'
import { randomFor, tile, point, hub, lab, dorm, stacks, gym, canal, district } from './layout.js'

export const heights = [2.82, 3.65, 3.14, 3.4, 3.82, 4.55, 3.39, 3.18, 3.75, 9.75, 3.5, 14.4]
export function finishSurface(level, kind) {
  if (level < hub) return
  return paint(512, 512, (c, w, h) => {
    const rand = randomFor(level * 672 + 31),
      rect = (x, y, a, b, f) => {
        c.fillStyle = f
        c.fillRect(x, y, a, b)
      }
    const palette = {
      [hub]: ['#989784', '#215254', '#c9c3a8'],
      [lab]: ['#475063', '#374459', '#a1abbb'],
      [dorm]: ['#858470', '#b9af91', '#949586'],
      [stacks]: ['#665c4b', '#41453e', '#68675a'],
      [gym]: ['#c88a50', '#245061', '#514d44'],
      [canal]: ['#2c5a5b', '#375059', '#445753'],
      [district]: ['#53595f', '#605149', '#aaaaaa'],
    }[level]
    const floor = kind === 'floor',
      wall = kind === 'wall'
    const primary = palette[floor ? 0 : wall ? 1 : 2]
    rect(0, 0, w, h, primary)
    const col = floor ? (level === gym ? 19 : level === district ? 1 : 5) : level === hub ? 9 : 4
    const row = floor ? (level === gym ? 2 : level === district ? 1 : 5) : level === dorm ? 9 : 5
    for (let x = 0; x < col; x++)
      for (let z = 0; z < row; z++) {
        const a = (x * w) / col,
          b = (z * h) / row,
          u = w / col,
          v = h / row
        rect(a, b, u, v, '#00000037')
        rect(a + 1.25, b + 1.25, u - 2, v - 2, primary)
        rect(a + 2, b + 2, u - 3, v - 3, 'rgba(17,16,9,' + rand() * 0.08 + ')')
        rect(a + 2, b + 2, u - 3, 1, '#ffffff33')
        if (level === lab || level === stacks)
          for (let i of [6, u - 6]) rect(a + i, b + 6, 2, 2, '#151b1d')
      }
    if (wall && level === dorm) {
      rect(0, 269, w, 242, '#63705ce0')
      rect(0, 269, w, 5, '#e6dab0')
    }
    if (wall && level === lab) {
      for (const k of [108, 382]) rect(0, k, w, 9, '#9d8bea')
      for (let z = 0; z < 10; z++) rect(40, 210 + z * 9, 71, 3, '#0e1b2d')
    }
    if (floor && level === hub) {
      for (const r of [110, 115]) {
        c.strokeStyle = '#e0ce92'
        c.lineWidth = 2
        c.strokeRect(r, r, w - 2 * r, h - 2 * r)
      }
      for (let q = 0; q < 4; q++) {
        c.translate(256, 256)
        c.rotate(Math.PI / 2)
        c.translate(-256, -256)
        rect(0, 0, 23, 23, '#29403b')
      }
    }
    for (let i = 0; i < 46000; i++)
      rect(
        rand() * w,
        rand() * h,
        rand() * 2.5,
        level === gym && floor ? 6 : 2,
        rand() < 0.57 ? '#14181317' : '#fcf4e812',
      )
  })
}

export function facade(map, i, f, kit, rand, used) {
  const { box: b, image: p } = f,
    { pic, height } = kit,
    l = map.level
  const label = (title, info, color, bg) => pic(title + info, () => plate(title, info, color, bg))
  if (l === district) {
    const z = Math.floor(i / map.w)
    const boundary = z === 2 || i % map.w === 1 || z === 14 || i % map.w === map.w - 2
    for (let k = 1; k < 5; k++) {
      const y = 0.1 + 3.12 * k
      b(0, y, 0.12, 3.605, 0.23, 0.31, 0x978572)
      for (let j = -1; j <= 1; j++) {
        b(j * 0.94, y + 1.3, 0.06, 0.85, 1.73, 0.08, 0x222c31)
        const on = rand() < 0.18
        b(j * 0.94, y + 1.3, 0.118, 0.73, 1.55, 0.07, on ? 0xe6af74 : 0x32434a, on)
        b(j * 0.94, y + 1.37, 0.155, 0.78, 0.046, 0.02, 0x151b21)
      }
    }
    if (!used) {
      b(0, 1.32, 0.04, 2.94, 2.64, 0.13, 0x24333a)
      for (let j = -2; j <= 2; j++) b(j * 0.63, 1.32, 0.172, 0.047, 2.65, 0.06, 0x868471)
      b(0, 2.83, 0.25, 3.6, 0.18, 0.64, 0x5b574c)
      if (!boundary && i % 4 === 1) {
        const west = i % map.w < 9
        const road = west ? '中一路' : '中二路'
        p(
          label(
            road + '　' + (z < 8 ? '北' : '南'),
            west ? 'WEST  /  01' : 'EAST  /  02',
            '#efd498',
            west ? '#173637' : '#23334a',
          ),
          0,
          2.4,
          0.19,
          1.98,
          0.55,
        )
      }
    }
    return
  }
  if (l === gym) {
    for (let j = 1; j <= 3; j++) {
      b(0, 4.6 + j, 0.07, 3.32, 0.86, 0.14, 0x65828a)
      b(0, 4.6 + j, 0.143, 0.08, 1, 0.03, 0x233643)
      b(0, 4.1 + j, 0.146, 3.5, 0.055, 0.04, 0x3b4d58)
    }
    b(0, 4.72, 0.12, 3.61, 0.28, 0.25, 0xe4c594)
    if (!used) for (let k = -2; k <= 2; k++) b(k * 0.675, 1, 0.1, 0.61, 1.89, 0.18, 0x244256)
    return
  }
  if (used) return
  if (l === hub) {
    b(0, 0.62, 0.06, 3.58, 1.21, 0.16, 0x483b30)
    b(0, 1.22, 0.16, 3.56, 0.06, 0.05, 0xdaac71)
    for (let x of [-1.66, 1.66]) {
      b(x, height / 2, 0.087, 0.22, height, 0.18, 0x243634)
      b(x - 0.06, height / 2, 0.195, 0.04, height, 0.025, 0xc79b57)
    }
    b(0, height - 0.59, 0.1, 3, 0.42, 0.23, 0x202e2d)
    b(0, height - 0.61, 0.203, 2.67, 0.16, 0.045, 0xffd99d, true)
    if (i % 3 === 0) {
      p(label('零 点 站', 'Z E R O    /    0 2 : 1 7', '#ffe6a8', '#163032'), 0, 2.3, 0.09, 2.44, 0.81)
    } else if (i % 2) {
      for (let x of [-1, 0, 1]) {
        b(x, 1.9, 0.18, 0.82, 0.96, 0.32, 0x946741)
        b(x, 1.9, 0.346, 0.72, 0.84, 0.04, 0x2f4238)
        for (let k = -2; k <= 2; k++) b(x, 1.9 + k * 0.14, 0.372, 0.56, 0.019, 0.017, 0xeac28c)
      }
    } else {
      for (let h = 0; h < 5; h++) b(0, 0.51 + h * 0.105, 0.19, 2.98, 0.087, 0.142, 0x99603e)
      for (let x of [-1.15, 1.15]) b(x, 0.26, 0.26, 0.095, 0.49, 0.34, 0x1d3335)
      b(0, 0.52, 0.308, 3.12, 0.1, 0.45, 0x895739)
    }
  }
  if (l === lab) {
    b(0, 2.87, 0.09, 3.58, 0.035, 0.11, 0x967bcd, true)
    if (i % 2 === 0) {
      for (let k = -2; k <= 2; k++) {
        b(k * 0.6, 1.27, 0.12, 0.56, 2.51, 0.23, 0x152232)
        for (let j = 0; j < 9; j++) {
          b(k * 0.6, 0.31 + j * 0.245, 0.24, 0.45, 0.156, 0.036, 0x373c52)
          if (rand() < 0.8)
            b(
              k * 0.6 + 0.11,
              0.309 + j * 0.245,
              0.269,
              0.081,
              0.031,
              0.019,
              rand() < 0.4 ? 0x95efde : 0xf39f4a,
              true,
            )
        }
      }
    } else {
      b(0, 0.54, 0.19, 3.46, 1.08, 0.39, 0x273447)
      b(0, 1.1, 0.233, 3.52, 0.09, 0.48, 0x8896a4)
      for (let j = -3; j <= 3; j++) {
        let y = 0.15 + rand() * 0.47
        b(j * 0.34, 1.14 + y * 0.5, 0.27, 0.16, y, 0.15, 0x86adb4)
        b(j * 0.34, 1.16 + y, 0.27, 0.14, 0.066, 0.14, 0x30374c)
      }
    }
  }
  if (l === dorm) {
    if (i % 3) {
      b(0, 1.56, 0.09, 3.06, 1.62, 0.19, 0x2b443f)
      for (let x of [-1, 0, 1])
        b(x, 1.6, 0.207, 0.91, 1.39, 0.07, rand() < 0.2 ? 0xffcb82 : 0x253d50, true)
      for (let x = -7; x <= 7; x++) b(x * 0.198, 1.55, 0.27, 0.022, 1.56, 0.031, 0x62685d)
      for (let y of [1, 1.5, 2]) b(0, y, 0.27, 2.98, 0.027, 0.04, 0x686459)
    } else {
      b(0, 1.21, 0.08, 1.36, 2.45, 0.19, 0x404541)
      b(0, 1.17, 0.193, 1.21, 2.35, 0.067, 0x794f37)
      for (let j = 0; j < 8; j++) b(0, 1.61 + j * 0.063, 0.24, 0.71, 0.032, 0.017, 0x383c31)
      b(0.42, 1, 0.29, 0.23, 0.062, 0.15, 0xb59152)
    }
  }
  if (l === canal) {
    b(0, 2.2, 0.083, 3.6, 0.103, 0.172, 0xfa9e48)
    b(0, 0.31, 0.069, 3.6, 0.07, 0.135, 0xece2a0, true)
    for (let x of [-1.57, 1.57]) b(x, 1.7, 0.127, 0.19, 3.5, 0.26, 0x46483c)
    for (let y of [1.24, 1.64]) b(0, y, 0.21, 3.6, 0.091, 0.12, 0x71503a)
  }
}

export function floorDetail(map, i, { block: b, height }, light) {
  const { x, z } = point(map, i),
    l = map.level
  if (l === hub) {
    b(x, height - 0.15, z, 3.611, 0.32, 0.14, 0x3a4034)
    b(x, height - 0.15, z, 0.14, 0.32, 3.611, 0x3a4034)
    if (i % map.w === 6 || Math.floor(i / map.w) === 5) {
      for (let a of [-1, 1]) b(x + a * 0.95, 0.015, z, 0.035, 0.017, tile, 0xc5ae72)
    }
  }
  if (l === lab || l === stacks) {
    const dark = l === lab ? 0x292e43 : 0x151f23
    for (let a of [-1, 1]) {
      b(x + a * 1.24, 0.012, z, 0.075, 0.019, tile, dark)
      b(x + a * 1.38, height - 0.21, z, 0.149, 0.32, tile, dark)
    }
  }
  if (l === gym && i % map.w === 6) {
    b(x, height - 1, z, 32.4, 0.12, 0.16, 0x2e3739)
    b(x, height - 0.35, z, 32.4, 0.12, 0.13, 0x323c3e)
  }
  if (l === district) {
    if (i % map.w === 9 || Math.floor(i / map.w) === 8)
      b(x, 0.015, z, 0.096, 0.015, 2.35, 0xe9ca83, i % map.w === 9 ? 0 : Math.PI / 2)
    const col = i % map.w,
      row = Math.floor(i / map.w)
    if ((col === 8 || col === 10) && row > 2 && row < 14 && row !== 8) {
      b(x + (col === 8 ? -1 : 1) * 1.54, 0.018, z, 0.078, 0.021, 3.605, 0xd0bc8f)
      b(x + (col === 8 ? -1 : 1) * 1.69, 0.053, z, 0.195, 0.105, 3.605, 0x948577)
    }
    if (Math.abs(row - 8) === 1 && Math.abs(col - 9) <= 1)
      for (let k = -2; k <= 2; k++) {
        if (col === 9 && k === 0) continue
        b(x + k * 0.72, 0.027, z, 0.367, 0.022, 2.46, 0xc9bfab)
      }
    if (map.shelter.has(i)) {
      b(x, 2.98, z, 3.51, 0.13, 3.42, 0x386263)
      b(x, 2.9, z, 2.66, 0.052, 0.37, 0xffd795, 0, 1, true)
      for (let j of [-1, 1])
        for (let k of [-1, 1]) b(x + j * 1.58, 1.48, z + k * 1.58, 0.063, 2.93, 0.064, 0x1b353a)
      b(x, 0.021, z, 3.56, 0.025, 3.56, 0x9c8266)
    }
  }
}
