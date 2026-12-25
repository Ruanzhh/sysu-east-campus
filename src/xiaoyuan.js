// The south-facing open galleries, windowed court elevations, rooftop
// panels and striped stair towers follow the two opposing drone views.
import {
  T,
  pi,
  cos,
  sin,
  hypot,
  grade,
  placement,
  cube,
  panelLight,
  box,
  mesh,
  block,
  rod,
  sign,
  paintedTexture,
  cream,
  steel,
  stone,
  oval,
} from './engine.js'
import { glassPane } from './roomLight.js'
import { frame, planShape } from './diningPlan.js'
import {
  wings,
  links,
  stair,
  riser,
  storeys,
  pitchY,
  bendX,
  river,
  bankEnd,
  lift,
  hall,
  depth,
} from './xiaoyuanPlan.js'
import { teachingRooms, auditorium, planter, palette } from './xiaoyuanRooms.js'

const brick = 0xac5741,
  tile = 0xd9c7b1,
  iron = 0x405654,
  sill = 0xf3e7d2
const top = storeys * pitchY
function set(t, y, inside = false) {
  placement.tr = t
  placement.level = y
  placement.interior = inside
}
// Continuous walls use one barrier for all floors. Furniture, railings at
// openings and the ends of the stair runs have explicit vertical bounds.
function wall(x, z, w, d) {
  block(x, z, w, d, top + placement.level, '筱园 2 号')
}
function beam(x0, y0, x1, y1, z, h, d, c) {
  mesh(
    cube,
    c,
    (x0 + x1) / 2,
    (y0 + y1) / 2,
    z,
    hypot(x1 - x0, y1 - y0),
    h,
    d,
    0,
    0,
    Math.atan2(y1 - y0, x1 - x0),
  )
}
// A single repeating tile for the red masonry. Collect the actual visible
// faces as one indexed surface per wing instead of drawing individual bricks.
function paintBricks(c) {
  c.fillStyle = '#b77c60'
  c.fillRect(0, 0, 512, 512)
  for (let row = 0; row < 16; row++)
    for (let col = -1; col < 8; col++) {
      const x = col * 64 + (row % 2) * 32,
        y = row * 32
      c.fillStyle = ['#ae5b45', '#a45240', '#a75440', '#ae583f', '#b25c47'][
        (row * 7 + col * col + row * col) % 5
      ]
      c.fillRect(x + 1, y + 1, 62, 30)
      c.fillStyle = 'rgba(69,32,24,.18)'
      c.fillRect(x + 1, y + 1, 62, 2)
    }
}
function masonry() {
  const map = paintedTexture(512, 512, paintBricks)
  map.wrapS = map.wrapT = T.RepeatWrapping
  return new T.MeshLambertMaterial({
    map,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
}
function brickFaces(w, material) {
  const positions = [],
    uv = [],
    indices = []
  function face(x, y, z, width, height) {
    const n = positions.length / 3
    for (const j of [-1, 1])
      for (const k of [-1, 1]) {
        const u = x + (k * width) / 2,
          v = y + (j * height) / 2
        positions.push(u, v, z)
        uv.push(u / 2.64, v / 2.21)
      }
    indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
  }
  function finish() {
    const surface = new T.BufferGeometry()
    surface.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    surface.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    surface.setIndex(indices)
    surface.computeVertexNormals()
    set(w.t, w.base)
    mesh(surface, material, 0, 0, 0, 1, 1, 1)
  }
  return { face, finish }
}
function shell(w) {
  const floor = new T.ExtrudeGeometry(planShape(w.outline, w.holes), {
    depth: 0.25,
    bevelEnabled: false,
  })
  const cap = new T.ExtrudeGeometry(planShape(w.outline, w.holes), { depth: 0.38, bevelEnabled: false })
  set(w.t, w.base)
  // Leave two real voids in every suspended slab. A solid plinth below
  // the first storey meets the falling site without a floating foundation.
  const plinth = new T.ExtrudeGeometry(planShape(w.outline, []), {
    depth: w.base + 0.1,
    bevelEnabled: false,
  })
  floor.name = cap.name = plinth.name = 'slab'
  mesh(plinth, 0xb7aa99, 0, -w.base - 0.1, 0, 1, 1, 1, 0, -pi / 2)
  for (let i = 1; i < storeys; i++) mesh(floor, tile, 0, i * pitchY - 0.25, 0, 1, 1, 1, 0, -pi / 2)
  mesh(cap, stone, 0, top - 0.38, 0, 1, 1, 1, 0, -pi / 2)
  for (let i = 0; i < storeys; i++) {
    set(w.t, w.base + i * pitchY, true)
    box(0xd1bba1, w.length / 2, 0.009, 4.06, w.length, 0.018, 3.67)
    for (const z of [2.36, 5.64]) box(0x95816b, w.length / 2, 0.023, z, w.length, 0.016, 0.09)
    for (let q = 1; q < w.length; q += 1.6) box(0xb4a18a, q, 0.019, 4, 0.018, 0.008, 3.4)
    for (let q = 3.8; q < w.length; q += 6.35) {
      box(0x827f72, q, pitchY - 0.32, 3.84, 1.78, 0.12, 0.34)
      mesh(panelLight, 0xfffdec, q, pitchY - 0.402, 3.84, 1.62, 0.05, 0.26)
    }
    if (i === 0) {
      planter(hall - 3.63, 3.06)
      planter(hall + 3.63, 3.06)
    }
  }
}
function rail(a, b, z) {
  if (b - a < 0.1) return
  const x = (a + b) / 2
  block(x, z, b - a, 0.19, 1.17, '筱园 2 号', placement.level)
  box(sill, x, 0.405, z, b - a, 0.81, 0.19)
  box(0xc1b9ab, x, 0.81, z, b - a, 0.075, 0.24)
  box(iron, x, 1.13, z, b - a, 0.068, 0.087)
  box(iron, x, 0.95, z, b - a, 0.034, 0.04)
  const n = Math.ceil((b - a) / 1.7)
  for (let i = 0; i <= n; i++) box(iron, a + (i * (b - a)) / n, 0.97, z, 0.045, 0.36, 0.045)
}
function windowRun(a, b, z, i) {
  const n = Math.max(1, Math.round((b - a) / 3.24)),
    span = (b - a) / n
  const center = (a + b) / 2,
    band = i === storeys - 1
  const color = band ? sill : brick
  box(color, center, 0.46, z, b - a, 0.92, 0.28)
  box(color, center, 3.21, z, b - a, 0.95, 0.28)
  box(0x2b4550, center, 1.83, z, b - a, 1.84, 0.13)
  box(0x80a3ac, center, 2.5, z, b - a, 0.42, 0.17)
  // The fixed panes on the north wall have a separate room-facing surface.
  // The outer reflective glass and the gaps in open galleries stay as built.
  if (z === -5.91) {
    placement.interior = true
    for (let j = 0; j < n; j++) {
      mesh(glassPane, 0xfffefa, a + (j + 0.5) * span + 0.18, 1.85, z + 0.095, span - 0.39, 1.78, 0.014)
    }
    placement.interior = false
  }
  box(0xb3bcb5, center, 2.26, z, b - a, 0.064, 0.22)
  box(stone, center, 0.96, z, b - a, 0.107, 0.48)
  for (let j = 0; j < n; j++) {
    const x = a + (j + 0.5) * span
    box(color, x - 0.5 * span + 0.19, 1.83, z, 0.4, 1.86, 0.31)
    box(0xacc3c3, x + 0.1, 1.83, z, 0.065, 1.87, 0.24)
    if ((i + j) % 3 === 0) box(0x3e687a, x + 0.14 + span * 0.19, 1.62, z, span * 0.36, 1.16, 0.16)
  }
}
function tower(x, z, width, depth) {
  const y = top
  box(cream, x, y + 3.05, z, width + 0.95, 0.45, depth + 1)
  box(0x9f9c94, x, y + 3.32, z, width, 0.18, depth)
  for (const v of [-1, 1]) {
    box(sill, x, y + 2.52, z + (v * depth) / 2, width, 0.7, 0.39)
    box(sill, x + (v * width) / 2, y + 2.52, z, 0.39, 0.7, depth)
    for (const k of [-1, 1]) {
      const q = x + k * (width / 2 - 0.55),
        d = z + v * (depth / 2 - 0.55)
      box(brick, q, y - 1.12, d, 1.2, 7.7, 1.2)
      for (let j = 0; j < 13; j++) box(cream, q, y + 2.04 - j * 0.34, d, 1.5, 0.125, 1.51)
    }
  }
}
function solar(x, z, length, width) {
  const count = Math.floor(length / 2.26)
  box(0x576376, x, 0.41, z, length, 0.18, width)
  for (let i = 0; i < count; i++)
    box(
      0x41566f,
      x - length / 2 + ((i + 0.5) * length) / count,
      0.54,
      z,
      length / count - 0.055,
      0.095,
      width - 0.17,
    )
  for (const v of [-1, 1]) box(0xd1d2ca, x, 0.45, z + (v * width) / 2, length, 0.24, 0.15)
}
function facade(w, face) {
  const L = w.length
  set(w.t, w.base)
  const portal = hall
  // North openings at the bridge throat lead all the way through to the
  // open southern walk. The A auditorium only spans the first two storeys.
  wall((bendX + portal - 2.25) / 2, -5.91, portal - 2.25 - bendX, 0.22)
  wall((L + portal + 2.25) / 2, -5.91, L - portal - 2.25, 0.22)
  if (w.id === 'A') block(portal, -5.91, 4.5, 0.26, top - 2 * pitchY, '', w.base + 2 * pitchY)
  wall(L - 0.12, 0, 0.26, 12)
  const openings =
    w.id === 'C'
      ? [
          [-bendX, hall - 3.26],
          [hall + 3.26, L],
        ]
      : [
          [-bendX, -2.22],
          [2.22, hall - 3.26],
          [hall + 3.26, L],
        ]
  block(hall, 5.94, 6.52, 0.19, top - pitchY, '', w.base + pitchY)
  wall(L - 4.56, 6.14, 6.89, 0.68)
  for (let i = 0; i < storeys; i++) {
    set(w.t, w.base + pitchY * i)
    for (const [a, b] of openings) rail(a, b, 5.91)
    if (i) rail(hall - 3.27, hall + 3.27, 5.91)
    windowRun(bendX, hall - 2.25, -5.91, i)
    windowRun(hall + 2.25, L, -5.91, i)
    if (w.id === 'A' && i >= 2) windowRun(hall - 2.25, hall + 2.25, -5.91, i)
    box(cream, (L - bendX) / 2, -0.105, 6, L + bendX, 0.28, 0.48)
    box(0x95624b, (L - bendX) / 2, 3.39, 5.97, L + bendX, 0.27, 0.34)
    set(frame(w.t, L, 0, -pi / 2), w.base + pitchY * i)
    windowRun(-6, 6, 0.12, i)
  }
  set(w.t, w.base)
  for (const [a, b] of [
    [-bendX, hall - 3.5],
    [hall + 3.5, L - 0.26],
  ]) {
    const n = Math.round((b - a) / 6.15)
    for (let i = 0; i <= n; i++) {
      const x = a + ((b - a) * i) / n
      box(brick, x, top / 2, 5.81, 0.61, top, 0.76)
      face(x, top / 2, 6.191, 0.61, top)
      wall(x, 5.81, 0.6, 0.72)
      for (let j = 1; j <= storeys; j++) box(stone, x, j * pitchY - 0.32, 5.84, 0.83, 0.28, 0.93)
    }
  }
  // Wide brick masses at the offset and stair ends, overhanging fascia.
  for (const x of [hall - 3.56, hall + 3.56, L - 8.65, L - 0.45]) {
    box(brick, x, top / 2, 6.15, 0.94, top, 0.86)
    face(x, top / 2, 6.581, 0.94, top)
    wall(x, 6.15, 0.88, 0.8)
  }
  box(cream, (L - bendX) / 2, top, 6, L + bendX + 0.5, 0.48, 0.91)
  box(cream, (L + bendX) / 2, top, -6, L - bendX + 0.5, 0.48, 0.91)
  for (const z of [-5.68, 5.68]) box(stone, L / 2, top + 0.39, z, L, 0.69, 0.16)
  // Projecting brick bays break the rhythm of the open south galleries.
  // The central screen sits outside the rail, leaving the walk open.
  for (const j of [-1, 1]) {
    box(brick, hall + 1.81 * j, (top + pitchY) / 2, 6.28, 2.95, top - pitchY, 0.69)
    face(hall + 1.81 * j, (top + pitchY) / 2, 6.626, 2.95, top - pitchY)
    box(0x834333, hall + 3.27 * j, (top + pitchY) / 2, 6.55, 0.16, top - pitchY, 0.38)
    box(0xe1d5bf, hall + 1.81 * j, top + 0.04, 6.26, 3.05, 0.54, 1.27)
    box(0x4d6369, hall + 0.17 * j, (top + pitchY) / 2, 6.11, 0.34, top - pitchY, 0.25)
  }
  for (let i = 1; i <= storeys; i++) box(sill, hall, i * pitchY, 6.33, 0.83, 0.17, 0.5)
  // The end tower has deep horizontal sunshades above a narrow strip of windows.
  for (let i = 0; i < storeys; i++) {
    box(brick, L - 4.56, (i + 0.5) * pitchY, 6.14, 6.89, pitchY, 0.68)
    face(L - 4.56, (i + 0.5) * pitchY, 6.481, 6.89, pitchY)
    box(0x3d5962, L - 4.56, i * pitchY + 1.84, 6.52, 3.76, 1.48, 0.1)
    for (let j = -1; j <= 1; j++)
      box(cream, L - 4.56 + j * 0.92, i * pitchY + 1.84, 6.61, 0.085, 1.5, 0.09)
    box(sill, L - 4.56, i * pitchY + 1.08, 6.56, 4, 0.13, 0.48)
    if (i >= storeys - 2)
      for (let j = 0; j < 7; j++)
        box(cream, L - 4.56, i * pitchY + 0.28 + j * 0.48, 6.76, 7.99, 0.14, 0.44)
  }
  tower(L - 4.65, 0, 8.64, 11.8)
  set(w.t, w.base + top)
  solar((L - 10) / 2, -2.6, L - 12, 1.87)
  for (const z of [1.2, 1.66]) box(0xb6b4aa, (L - 9) / 2, 0.36, z, L - 9, 0.23, 0.28)
  for (let q = 4; q < L - 10; q += 9.4) {
    box(0xb7b1a6, q, 0.15, 1.43, 0.37, 0.3, 1.17)
    box(0xc4c5bc, q, 0.61, 3.35, 2.36, 1.22, 1.29)
    box(0x72807d, q, 1.25, 3.35, 1.78, 0.09, 1.04)
  }
  set(w.t, w.base + top + 3.43)
  solar(L - 4.65, 0, 7.95, 10.8)
}

// The two end towers turn to follow the river. The gallery meets an open
// landing on either side of the stair, not a wall through the intersection.
function buildLift(w) {
  set(lift.door, w.base)
  wall(0, -1.28, 2.5, 2.56)
  for (let i = 0; i < storeys; i++) {
    set(lift.door, w.base + i * pitchY, true)
    box(0x415457, 0, pitchY / 2, -1.28, 2.5, pitchY, 2.56)
    for (const s of [-1, 1]) {
      box(0xb8c6c8, s * 0.43, 1.18, 0, 0.84, 2.36, 0.08)
      box(0xe4c494, s * 0.91, 1.2, 0, 0.08, 2.4, 0.12)
    }
    box(0xe4c494, 0, 2.4, 0, 1.9, 0.08, 0.12)
    box(0x172b32, 1.11, 1.21, 0, 0.19, 0.46, 0.1)
    box(0x8affdc, 1.11, 1.21, 0.06, 0.09, 0.09, 0.03)
    sign('电梯  ·  ' + (i + 1) + 'F', 0, 2.8, 0.02, 1.72, 0.43, 0)
  }
}
function riverside(w) {
  if (w.id === 'B') buildLift(w)
  set(w.bend, w.base)
  const edge = bankEnd
  for (const j of [-1, 1]) {
    wall(j * 4.22, edge, 3.56, 0.2)
    box(brick, j * 4.22, top / 2, edge, 3.56, top, 0.35)
  }
  block(0, edge, 5, 0.2, top - pitchY, '', w.base + pitchY)
  for (let i = 1; i < storeys; i++) {
    set(w.bend, w.base + i * pitchY)
    windowRun(-2.46, 2.46, edge, i)
  }
  set(w.bend, w.base)
  box(cream, 0, top, edge, 12.9, 0.48, 0.78)
  tower(0, bankEnd + 4.11, 11.8, 7.85)
  for (const j of [-1, 1]) {
    const connected = j > 0 ? w.id !== 'A' : w.id !== 'C'
    const finish = -j * bendX
    const side = frame(w.bend, j * depth, 0, -pi / 2)
    const segments = connected
      ? [
          [edge, river - 3.35],
          [river + 3.35, finish],
        ]
      : [[edge, finish]]
    set(side, w.base)
    for (const [a, b] of segments) if (j > 0 || b !== finish) wall((a + b) / 2, j * 0.09, b - a, 0.23)
    for (const s of [edge, river + 3.61, (river + 3.61 + finish) / 2, finish]) {
      box(brick, s, top / 2, 0, 0.68, top, 0.62)
      if (j < 0) wall(s, 0, 0.68, 0.62)
    }
    box(cream, (edge + finish) / 2, top, 0, finish - edge + 0.55, 0.47, 0.85)
    for (let i = 0; i < storeys; i++) {
      set(side, w.base + i * pitchY)
      for (const [a, b] of segments) {
        if (j < 0 && b === finish) rail(a, b, 0.09)
        else windowRun(a, b, j * 0.09, i)
      }
      box(sill, (edge + finish) / 2, -0.09, 0, finish - edge, 0.28, 0.5)
    }
  }
}
function riverCrossing(l) {
  const { t, half, rise, run } = l.ramp
  const h = l.half
  set(l.t, 0)
  for (const side of [-1, 1]) {
    const z = side * (h - 0.12)
    for (const [a, b] of [
      [0, l.crossing - half],
      [l.crossing + half, l.length],
    ]) {
      const x = (a + b) / 2
      const width = b - a
      const ceiling = l.from.base + pitchY
      block(x, z, width, 0.26, ceiling)
      box(brick, x, 0.56, z, width, 1.12, 0.26)
      box(stone, x, 1.12, z, width, 0.1, 0.34)
      box(0x3f6470, x, 2.04, z, width, 1.8, 0.16)
      box(stone, x, 2.44, z, width, 0.08, 0.22)
      const bays = Math.ceil(width / 2.8)
      for (let i = 0; i <= bays; i++) box(brick, a + (i * width) / bays, 2.04, z, 0.32, 1.86, 0.27)
      box(brick, x, (ceiling + 2.93) / 2, z, width, ceiling - 2.93, 0.26)
    }
  }
  box(tile, l.length / 2, rise / 2, 0, l.length, rise, 2 * h)
  for (const side of [-1, 1]) {
    set(frame(t, 0, 0, (side * pi) / 2), 0)
    beam(h, rise / 2, h + run, -rise / 2, 0, rise, 2 * half, tile)
    for (const j of [-1, 1]) beam(h, rise, h + run, 0, j * (half - 0.09), 0.02, 0.16, cream)
  }
}
function bridge(l) {
  const { length: L, half: h, t, slope, from, bank } = l
  function strip(c, z, y, d, height, a = 0, b = L) {
    beam(a, y + a * slope, b, y + b * slope, z, height, d, c)
  }
  set(t, from.base)
  for (const j of [-1, 1]) {
    const z = j * (h - 0.09)
    // Keep the glazed side solid. Open sides follow the height of each
    // sloping gallery, including the clear lane under the first span.
    for (let i = l.crossing ? 1 : 0; i < storeys; i++) {
      const height = bank && j > 0 ? pitchY : 1.45
      const base = from.base + i * pitchY - 0.28 + (L * slope) / 2
      const bar = block(L / 2, z, L, 0.19, height, '', base)
      bar.slope = slope
      bar.overhead = !!l.crossing
    }
    for (let i = 0; i <= 6; i++) {
      // Keep the ground-level opening clear across the full paved width.
      let q = 0.18 + ((L - 0.36) * i) / 6
      if (l.crossing && Math.abs(q - l.crossing) < 2.95)
        q = l.crossing + Math.sign(q - l.crossing) * 2.95
      const side = j * (h - 0.14)
      const base = l.crossing ? -from.base : q * slope
      const height = top + q * slope - base
      box(bank ? brick : stone, q, base + height / 2, side, 0.34, height, 0.36)
      block(q, side, 0.34, 0.36, top + from.base + q * slope)
    }
  }
  if (l.crossing) {
    for (let k = 0; k < 6; k++) {
      const q = (L * (k + 0.5)) / 6
      box(0xfff4cd, q, 3.46 + q * slope, 0, 1.46, 0.086, 0.24)
    }
    for (const door of l.steps ?? []) entrySteps(door)
    if (l.ramp) riverCrossing(l)
  } else strip(0xa97d64, 0, -l.to.base / 2 - 0.1, h * 2, l.to.base + 0.14)
  for (let i = l.crossing ? 1 : 0; i <= storeys; i++) {
    set(t, from.base + i * pitchY)
    strip(i === storeys ? sill : tile, 0, -0.12, h * 2, 0.24)
    for (const j of [-1, 1]) {
      const z = j * (h - 0.1)
      strip(cream, z, -0.14, 0.5, 0.28)
      if (bank && j > 0 && i < storeys) {
        strip(brick, z, 0.46, 0.24, 0.94)
        strip(0x3f6470, z, 1.81, 0.16, 1.8)
        strip(brick, z, 3.18, 0.24, 0.96)
        strip(stone, z, 2.27, 0.23, 0.08)
        for (let k = 0; k < 18; k++) {
          const q = (L * (k + 0.5)) / 18
          box(brick, q, 1.81 + q * slope, z, 0.61, 1.8, 0.25)
        }
      } else {
        strip(bank ? brick : sill, z, 0.36, 0.18, 0.73)
        strip(cream, z, 0.75, 0.28, 0.1)
        strip(iron, z, 1.13, 0.082, 0.072)
        if (i < storeys) strip(iron, z, 0.93, 0.052, 0.046)
        for (let k = 0; k < 16; k++) {
          const q = (L * (k + 0.5)) / 16
          box(steel, q, 0.955 + q * slope, z, 0.05, 0.4, 0.05)
        }
      }
    }
    if (i === storeys) continue
    strip(0xad927a, 0, 0.013, 0.092, 0.014)
    // Give both approaches a destination. A sign placed only on the
    // landing would face away from a player returning across the court.
    for (const j of [-1, 1]) {
      const target = j < 0 ? l.to : from,
        x = j < 0 ? 1.72 : L - 1.72
      const y = 2.86 + slope * x
      const z = bank ? -0.73 : 0
      box(0x705b4c, x, y, z, 0.1, 0.69, 3.21)
      for (const s of [-1, 1]) box(steel, x, y + 0.49, z + s * 1.32, 0.045, 0.43, 0.045)
      placement.interior = true
      sign(
        '前往 ' + target.id + ' 座  ·  ' + (i + 1) + 'F',
        x + 0.059 * j,
        y,
        z,
        3.13,
        0.6,
        (j * pi) / 2,
        palette[target.id].sign,
      )
      placement.interior = false
    }
    for (let k = 0; k < 6; k++) {
      const q = (L * (k + 0.5)) / 6
      box(0xfff4cd, q, 3.46 + q * slope, 0, 1.46, 0.086, 0.24)
      if (!bank || k % 2) continue
      // Benches below the river windows do not obstruct the through lane.
      box(0x8d5034, q, 0.45 + q * slope, h - 0.73, 2.7, 0.14, 0.62)
      box(0x9c6040, q, 0.79 + q * slope, h - 0.45, 2.7, 0.55, 0.12)
      for (const s of [-1, 1]) box(steel, q + s, 0.21 + q * slope, h - 0.73, 0.12, 0.47, 0.47)
      if (!i) wall(q, h - 0.73, 2.7, 0.68)
    }
  }
}

function stairwell(w, well) {
  const { run, length, half, steps } = stair
  const tread = run / steps,
    mid = pitchY / 2
  const accent = palette[w.id].sign
  set(well, w.base)
  for (const j of [-1, 1]) {
    wall(length / 2, j * half, length, 0.11)
    box(0xb67256, length / 2, top / 2, j * half, length, top, 0.13)
  }
  wall(length, 0, 0.16, half * 2)
  box(0xe7d8c1, length, top / 2, 0, 0.16, top, half * 2)
  wall(run / 2, 0, run, 0.1)
  // Seal the under-stair void only.
  block(0, -half / 2, 0.16, half, 2.46, '', w.base)
  box(0xc7b8a1, 0, 1.22, -half / 2, 0.16, 2.44, half)
  for (let i = 0; i < storeys; i++) {
    set(well, w.base + i * pitchY)
    {
      box(tile, (run + length) / 2, mid - 0.115, 0, length - run, 0.23, half * 2)
      box(0xf6ce78, run + 0.12, mid + 0.006, 0, 0.18, 0.01, half * 2 - 0.12)
      for (const j of [-1, 1]) {
        const start = j > 0 ? 0 : pitchY
        const d = (j * half) / 2
        beam(0, start - 0.19, run, mid - 0.19, d, 0.285, half - 0.12, stone)
        for (let n = 0; n < steps; n++) {
          const h = start + j * (n + (j > 0 ? 1 : 0)) * riser
          const q = (n + 0.5) * tread
          box(0xd4c4ad, q, h - riser * 0.57, d, tread + 0.01, riser * 1.14, half - 0.105)
          box(
            n === 0 || n === steps - 1 ? 0xf4c360 : 0x81786c,
            q - j * (tread / 2 - 0.064),
            h + 0.006,
            d,
            0.058,
            0.012,
            half - 0.21,
          )
          if (n % 3 === 0) box(steel, q, h + 0.48, j * 0.13, 0.05, 1, 0.05)
        }
        for (const edge of [j * 0.13, j * (half - 0.16)]) {
          rod(0x75432f, [0, start + 1.05, edge], [run, mid + 1.05, edge], 0.058)
          rod(iron, [0, start + 0.59, edge], [run, mid + 0.59, edge], 0.031)
        }
      }
    }
    set(well, w.base + i * pitchY, true)
    const label = w.id + ' ' + (i + 1) + 'F · ' + (well === w.east ? '东梯' : '西梯')
    sign(label, -0.15, 2.73, -half / 2, 2.57, 0.6, -pi / 2, accent)
    box(0xe0d0b8, -0.061, 2.73, -half / 2, 0.13, 0.74, 2.79)
    for (const j of [-1, 1]) {
      const s = j * (half - 0.078)
      box(cream, (length + run) / 2, mid + 1.19, s, length - run, 0.13, 0.04)
      box(0x85523d, (length + run) / 2, mid + 0.09, s, length - run, 0.18, 0.04)
    }

    box(0xcee2d6, length - 0.11, mid + 1.52, 0, 0.09, 2.45, 5.1)
    sign(
      '← ' + (i + 2) + 'F     ' + (i + 1) + 'F →',
      length - 0.18,
      mid + 1.72,
      0,
      3.22,
      0.69,
      -pi / 2,
      accent,
    )
    box(0xfff8da, length - 0.24, mid + 2.8, 0, 0.18, 0.12, 2.4)
    for (const j of [-1, 1])
      box(0x96674a, (run + length) / 2, mid + 0.98, j * (half - 0.08), length - run, 0.08, 0.12)
  }
}

function forecourt(w, { t, length, halfWidth: r }) {
  const ink = palette[w.id].sign
  const z = length + 0.82
  const ground = grade(t.z + z)
  set(t, ground)
  for (const j of [-1, 1]) {
    const x = j * (r + 3.04)
    // Low stone planter and the timber seat on its outer face.
    box(0xb5a08e, x, 0.16, z, 5.41, 0.52, 1.46)
    box(sill, x, 0.46, z, 5.54, 0.14, 1.55)
    box(0x765443, x, 0.537, z, 5.26, 0.058, 1.31)
    for (let n = 0; n < 10; n++) {
      const q = x - 2.25 + 0.5 * n
      oval(n % 2 ? 0x386641 : 0x598b43, q, 0.91 + 0.04 * sin(2 * n), z, 0.53, 0.46 + 0.12 * cos(n), 0.61)
      if (n % 3) oval(0xeaa278, q, 1.16, z + 0.38, 0.15, 0.16, 0.17)
    }
    box(0x775033, x, 0.36, z + 0.96, 4.2, 0.12, 0.46)
    for (const s of [-1, 1]) box(stone, x + s * 1.82, 0.14, z + 0.92, 0.31, 0.36, 0.44)
    block(x, z + 0.16, 5.5, 1.95, ground + 1.24)
    // Stone wayfinding blade, visible above the shrubs on approach.
    if (j === 1 && w.id !== 'B') {
      box(0x8d8074, x, 1.46, z - 0.13, 4.08, 2.81, 0.33)
      sign('筱园 2 号  ·  ' + w.id + ' 座', x, 2.29, z + 0.046, 3.93, 0.9, 0, ink)
      sign(`西梯  ←    1–${storeys} F    →  东梯`, x, 1.59, z + 0.046, 3.93, 0.48, 0, '#e6d8ba', ink)
    }
  }
}
function entrySteps(door) {
  const { t, base, steps, rise, halfWidth: r, landing, length, tread } = door
  set(t, base)
  box(0xc4b198, 0, -base / 2, landing / 2, 2 * r, base, landing)
  for (let j = 1; j < steps; j++) {
    const y = -j * rise
    const z = landing + (j - 0.5) * tread
    box(stone, 0, y - 0.14, z, 2 * r, 0.28, tread + 0.01)
    box(0x938477, 0, y + 0.005, z + tread / 2 - 0.06, r * 2 - 0.03, 0.01, 0.068)
    box(0xb49e86, 0, (y - base) / 2 - 0.13, z, 2 * r - 0.02, base + y + 0.02, tread)
  }
  for (const j of [-1, 1]) {
    const x = j * (r - 0.107)
    box(steel, x, 0.53, landing, 0.085, 1.12, 0.085)
    for (let k = 1; k < steps; k++)
      if (k % 3 === 0 || k === steps - 1)
        box(steel, x, 0.53 - k * rise, landing + k * tread - 0.034, 0.085, 1.12, 0.085)
    rod(iron, [x, 1.06, 0], [x, 1.06, landing], 0.05)
    if (steps > 1) {
      rod(iron, [x, 1.06, landing], [x, 1.06 - (steps - 1) * rise, length], 0.055)
      rod(steel, [x, 0.58, landing], [x, 0.58 - (steps - 1) * rise, length], 0.033)
    }
    block(x, length / 2, 0.12, length, base + 1.1)
  }
}
function portico(w, door, i) {
  entrySteps(door)
  const r = door.halfWidth
  const ink = palette[w.id].sign
  for (const j of [-1, 1]) {
    const x = j * (r - 0.107)
    box(0x914934, x, 1.68, 0.05, 0.48, 3.36, 0.62)
    box(stone, x, 0.39, 0.05, 0.64, 0.78, 0.76)
    wall(x, 0.05, 0.42, 0.56)
  }
  box(stone, 0, 3.26, 1.01, 2 * r + 1.4, 0.25, 2.98)
  box(cream, 0, 3.92, 1.01, 2 * r + 1.64, 0.135, 3.24)
  box(0x554337, 0, 3.46, 2.37, 2 * r + 0.65, 0.97, 0.27)
  for (const j of [-1, 1]) box(0xa77b54, j * (r + 0.24), 3.46, 2.51, 0.17, 0.97, 0.085)
  box(0x52433d, 0, 3.09, 1.08, 2 * r + 0.94, 0.1, 2.78)
  for (let k = -1; k <= 1; k++) box(0xffefc6, 1.6 * k, 3.02, 1.07, 0.45, 0.04, 0.36)
  const title = i === 1 ? '筱园 2 号 · ' + w.id + ' 座' : i === 2 ? 'A101 · 模拟法庭' : w.title
  sign(title, 0, 3.42, 2.53, r * 2 + 0.27, 1.02, 0, ink, '#fff3d5')
  if (i === 0) {
    sign(w.id + ' 座', r - 0.02, 1.93, 0.39, 0.67, 0.51, 0, ink)
    forecourt(w, door)
  }
}
export function buildXiaoyuan() {
  const material = masonry()
  for (const w of wings) {
    const { face, finish } = brickFaces(w, material)
    shell(w)
    facade(w, face)
    riverside(w)
    for (const well of [w.west, w.east]) stairwell(w, well)
    w.doors.forEach((d, i) => portico(w, d, i))
    teachingRooms(w, face)
    finish()
    if (w.id === 'A') auditorium(w)
  }
  for (const l of links) bridge(l)
  set(null, null)
}
