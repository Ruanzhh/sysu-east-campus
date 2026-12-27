import { shadowOpacity, silhouetteDepth } from '../shadow.js'
import { loft } from '../../src/loft.js'
import * as T from 'three'
import { box, put, paint } from '../opening/room.js'
import { makeNPC, makeX } from '../../src/people.js'
import { stroll, dormDistance } from './walk.js'

const { sin, cos, PI } = Math
const smooth = (t, a, b) => T.MathUtils.smoothstep(t, a, b)
const wood = 0xa66c47,
  metal = 0x334552,
  paper = 0xffefd3
const glow = (color) => new T.MeshBasicMaterial({ color })
function chair(parent, x, z) {
  box(parent, wood, x, 0.45, z, 0.48, 0.07, 0.46, 0.018)
  box(parent, wood, x, 0.79, z - 0.22, 0.48, 0.29, 0.045, 0.012)
  for (const s of [-1, 1])
    for (const d of [-1, 1])
      box(
        parent,
        metal,
        x + s * 0.19,
        d < 0 ? 0.44 : 0.22,
        z + 0.19 * d,
        0.032,
        d < 0 ? 0.88 : 0.44,
        0.032,
      )
}
// The middle section stays in place when the adjacent reading stations fade.
const centerWidth = 2.42
const readerOffset = 0.81
function desk(parent, x, z, id) {
  box(parent, 0xb07948, x, 0.74, z, centerWidth, 0.08, 0.92, 0.018)
  for (const d of [-1, 1]) box(parent, metal, x + d * 1.06, 0.35, z, 0.05, 0.7, 0.59)
  chair(parent, x, z - (id === 9 ? readerOffset : 0.6))
  if (id === 10) {
    box(parent, metal, x, 0.98, z, 0.06, 0.43, 0.06)
    box(parent, 0x122130, x, 1.21, z + 0.1, 0.84, 0.52, 0.06, 0.018)
    box(parent, glow(0x38617b), x, 1.21, z + 0.063, 0.78, 0.45, 0.008)
    for (let j = 0; j < 8; j++)
      box(
        parent,
        glow(j % 3 ? 0x87dfdf : 0xffda87),
        x - 0.18,
        1.36 - 0.04 * j,
        z + 0.056,
        0.13 + 0.18 * Math.abs(sin(j)),
        0.012,
        0.003,
      )
    box(parent, 0x323237, x, 0.8, z - 0.25, 0.51, 0.036, 0.17)
    box(parent, 0x202a33, x + 0.55, 0.99, z, 0.18, 0.43, 0.37)
  } else if (id === 11) {
    box(parent, 0x708484, x, 0.793, z - 0.08, 0.62, 0.026, 0.41, 0.01)
    for (let k = 0; k < 3; k++) {
      const bowl = put(
        parent,
        new T.Mesh(
          new T.CylinderGeometry(0.09, 0.055, 0.07, 20),
          new T.MeshStandardMaterial({ color: paper }),
        ),
        x + (k - 1) * 0.19,
        0.842,
        z - 0.08,
      )
      box(bowl, [0xeac793, 0x61894c, 0xa14a2b][k], 0, 0.036, 0, 0.115, 0.023, 0.118, 0.01)
    }
    for (let k = 0; k < 2; k++)
      box(parent, wood, x + 0.35 + k * 0.024, 0.809, z - 0.1, 0.012, 0.012, 0.33)
  } else {
    box(parent, 0x7e422b, x, 0.798, z - 0.09, 0.57, 0.032, 0.33)
    box(parent, paper, x, 0.823, z - 0.09, 0.56, 0.02, 0.32)
    for (let j = 0; j < 5; j++)
      box(parent, j % 2 ? 0x824337 : 0x2e6d73, x + 0.48, 0.804 + j * 0.055, z, 0.26, 0.05, 0.34)
    box(parent, metal, x - 0.49, 1, z, 0.032, 0.47, 0.032)
    box(parent, glow(0xffdf95), x - 0.4, 1.22, z, 0.28, 0.064, 0.12)
  }
}
function bedroom(room, vanishing, glazing) {
  const finish = { birch: 0xe0bd8b, ivory: 0xfff5dc, oak: 0xba8156, steel: 0x26424a }
  for (const side of [-1, 1]) {
    const x = side * 1.5
    for (const k of [0, 1]) {
      const parent = side === -1 && k === 0 ? room : vanishing
      loft(
        (...args) => box(parent, ...args),
        finish,
        x,
        k * 2.18,
        side,
        [0x859fba, 0x6fa69b, 0x976b6d, 0xd59c6b][side + 1 + k],
      )
    }
    box(room, finish.birch, x, 1.08, -1.72, 0.94, 2.15, 1.12)
    box(room, finish.oak, x - side * 0.49, 1.1, -1.69, 0.054, 2.05, 0.024)
    box(room, 0xf0e8d8, side * 2.15, 1.5, 0.7, 0.1, 3, 6.8)
    box(room, finish.ivory, x, 1.5, -2.56, 1.12, 3, 0.12)
    box(room, 0x714f3e, side * 0.96, 1.19, -2.56, 0.106, 2.39, 0.2)
    box(room, 0x52878b, x, 1.5, 3.98, 1.12, 3, 0.12)
    box(room, glazing, x, 1.49, 3.98, 1, 1.86, 0.18)
  }
  box(room, 0x743e2b, 0, 2.36, -2.56, 2.1, 0.12, 0.2)
  box(room, finish.ivory, 0, 2.74, -2.56, 2, 0.63, 0.12)
  box(room, 0x6b382c, -1.01, 1.13, -1.85, 0.086, 2.26, 1.34)
  box(room, 0x52878b, 0, 1, -4.5, 7, 2, 0.15)
  box(room, finish.ivory, 0, 2.45, -4.5, 7, 1, 0.15)
  box(room, 0xf0e8d8, 0, 3, 0.7, 5, 0.1, 7)
  box(room, glow(0xffeed1), 0, 2.91, 0.53, 0.33, 0.06, 2.28)
  box(room, paper, -1.53, 0.797, 0.13, 0.29, 0.024, 0.4)
}
function readingHall(room, vanishing, person) {
  // Central aisle on 3F, measured from the clue desk.
  for (const x of [0, -17])
    for (const z of [-8.9, 0, 8.9]) {
      const shelf = z + 4
      box(room, 0x764d35, x, 0.687, shelf, 5.4, 1.374, 0.57)
      for (let k = 0; k < 3; k++) {
        const y = 0.14 + k * 0.408
        box(room, 0xba8156, x, y, shelf, 5.4, 0.054, 0.77)
        for (let i = 0; i < 18; i++)
          for (const side of [-1, 1])
            box(
              room,
              [0x39535c, 0xeee1bc, 0x9b4c3d, 0xb58d55][(i + k) % 4],
              x - 2.54 + i * 0.299,
              y + 0.19,
              shelf + side * 0.31,
              0.278,
              0.32 - 0.02 * (i % 3),
              0.08,
            )
      }
      box(room, glow(0xffefd3), x, 4.23, z + 2, 5.2, 0.06, 1.2)
      const central = x === 0 && z === 0
      if (!central) box(vanishing, 0xcc996b, x, 0.755, z, 5.4, 0.083, 1.32)
      for (const side of [-1, 1]) {
        if (central) {
          const wing = (5.4 - centerWidth) / 2
          box(vanishing, 0xb07948, (side * (centerWidth + wing)) / 2, 0.74, z, wing, 0.08, 1.32)
        }
        box(vanishing, metal, x + side * 2.57, 0.37, z, 0.096, 0.74, 1.23)
        for (const dx of [-1.94, 1.94]) {
          const station = put(vanishing, new T.Group(), x + dx, 0, z)
          station.rotation.y = side === 1 ? PI : 0
          chair(station, 0, -1.01)
          box(station, metal, 0, 0.99, -0.14, 0.095, 0.39, 0.078)
          box(station, metal, 0, 1.21, -0.14, 0.78, 0.51, 0.081)
          box(station, glow(0x577f8a), 0, 1.21, -0.19, 0.71, 0.42, 0.025)
          if (x === 0 && z <= 0)
            person(dx > 0 ? 1 : 2, x + dx, z + 1.01 * side, true, station.rotation.y)
        }
      }
    }
}
// D301 looks towards the open gallery. The board and the empty doorway
// remain in the same shot after the neighbouring desks have gone.
function workstationRoom(room, glazing) {
  const plaster = 0xe3d6bd
  for (const s of [-1, 1]) {
    box(room, plaster, 6.3 * s, 1.92, 0, 0.16, 3.84, 8)
    box(room, wood, 6.19 * s, 0.1, 0, 0.06, 0.2, 8)
  }
  box(room, 0xbab7a8, -6.14, 1.85, 0, 0.12, 1.86, 5.3)
  box(room, 0x224741, -6.06, 1.85, 0, 0.05, 1.72, 5.12)
  box(room, metal, -6, 0.95, 0, 0.2, 0.08, 5.4)
  for (const x of [-3.65, 0, 3.65]) box(room, glazing, x, 3.43, 0, 0.31, 0.06, 2.87)
  // Project the evening light through a single bank of windows.
  box(room, plaster, 0, 0.57, 4, 12.6, 1.14, 0.13)
  for (let j = -2; j <= 2; j++) {
    box(room, metal, 2.5 * j, 2.42, 4, 2.5, 2.68, 0.15)
    box(room, glazing, 2.5 * j, 2.42, 3.91, 2.32, 2.51, 0.04)
    box(room, metal, 2.5 * j, 2.86, 3.86, 2.34, 0.06, 0.05)
  }
  for (const [left, right] of [[-6.3, 2.68], [5.06, 6.3]]) {
    const x = (left + right) / 2
    box(room, plaster, x, 1.92, -4, right - left, 3.84, 0.18)
    box(room, wood, x, 0.1, -3.88, right - left, 0.2, 0.06)
  }
  box(room, 0x334e54, 3.87, 3.1, -4, 2.4, 1.5, 0.2)
  for (const x of [2.73, 5.01]) box(room, 0x523938, x, 1.2, -4, 0.12, 2.4, 0.26)
  box(room, 0x78503a, 4.88, 1.18, -3.3, 0.1, 2.36, 1.31)
  box(room, 0x425664, 3.87, 0.55, -7.6, 5.6, 1.1, 0.16)
  box(room, 0x204b64, 3.87, 2.78, -3.86, 1.32, 0.52, 0.06)
  const plate = paint(g => {
    g.fillStyle = '#204b64'
    g.fillRect(0, 0, 512, 512)
    g.scale(1, 2.6)
    g.fillStyle = '#e6e0c5'
    g.font = 'bold 142px sans-serif'
    g.textAlign = 'center'
    g.fillText('D301', 256, 149)
  })
  box(room, plate, 3.87, 2.78, -3.82, 1.22, 0.45, 0.02)
}

export function memory(id, view) {
  const dorm = id === 8,
    library = id === 9,
    lab = id === 10,
    food = id === 11
  const room = new T.Scene()
  room.background = new T.Color(0x172137)
  const sky = new T.HemisphereLight(0xffefd5, 0x8781ae, 1.25)
  room.add(sky)
  const light = put(room, new T.PointLight(0xffd798, 27, 12), -0.6, 3, 1)
  const cold = put(room, new T.PointLight(0x779ada, 8, 10), 2, 2, -3)
  const vanishing = put(room, new T.Group(), 0, 0, 0)
  box(room, dorm ? 0xf1d6b0 : 0x695b50, 0, -0.05, 0, 50, 0.1, 35)
  for (let i = -9; i <= 9; i++) box(room, 0x453f3c, 0, 0.002, i * 0.75, 17, 0.003, 0.012)
  if (!dorm) {
    const h = library ? 4.36 : 4
    box(room, 0xddd7c9, 0, h, 0, 50, 0.14, 35)
    for (const side of [-1, 1]) {
      box(room, 0xd1caba, side * (library ? 23 : 8), h / 2, 0, 0.2, h, 34)
      if (library)
        for (const z of [-12, -4, 4, 12]) {
          box(room, 0xded4bf, side * 11.5, 2.2, z, 0.84, 4.4, 0.84)
          box(room, glow(0xffefd3), side * 7.8, 4.23, z, 3, 0.06, 0.85)
        }
    }
  }
  const glazing = glow(0xffc281)
  if (lab) workstationRoom(room, glazing)
  else if (!dorm)
    for (const s of [-1, 1]) {
      const wall = s * (library ? 15 : 5.7)
      box(room, 0x97877a, 0, 2.2, wall, 50, 4.4, 0.13)
      box(room, 0x355958, 0, 0.59, wall - s * 0.09, 50, 1.18, 0.1)
      for (let i = -2; i <= 2; i++) {
        box(room, metal, i * 2.6, 2, wall - s * 0.2, 2.35, 2.28, 0.15)
        box(room, glazing, i * 2.6, 2, wall - s * 0.31, 2.21, 2.13, 0.04)
        box(room, metal, i * 2.6, 2, wall - s * 0.36, 0.052, 2.15, 0.04)
        box(room, metal, i * 2.6, 2.45, wall - s * 0.36, 2.21, 0.053, 0.04)
      }
    }
  if (food) {
    box(room, 0x794332, 0, 2.54, -5, 8.6, 0.76, 0.24)
    box(
      room,
      paint((g) => {
        g.fillStyle = '#794332'
        g.fillRect(0, 0, 512, 512)
        g.textAlign = 'center'
        g.fillStyle = '#fff6c2'
        g.font = 'bold 156px serif'
        g.fillText('小 炒', 256, 318)
      }),
      0,
      2.55,
      -4.84,
      1.55,
      0.73,
      0.05,
    )
    box(room, 0x9a9281, 0, 0.54, -4.76, 9, 1.08, 0.88)
    for (let i = -2; i <= 2; i++) box(room, metal, i * 2, 1.62, -4.52, 0.08, 1.18, 0.08)
  }
  const figures = []
  function person(i, x, z, sitting, angle = 0) {
    const a = i
      ? makeNPC(dorm ? [1, 3, 7][i - 1] : (figures.length + id) % (lab ? 10 : 8))
      : makeX(dorm ? 'normal' : 'memory')
    put(i ? vanishing : room, a.p, x, 0, z)
    a.p.rotation.y = angle
    a.hips.position.y = sitting ? 0.53 : 0.86
    for (const s of a.sides) {
      s.leg.rotation.x = sitting ? -1.53 : 0
      s.knee.rotation.x = sitting ? 1.53 : 0
      s.arm.rotation.x = sitting ? -0.74 : 0
      s.fore.rotation.x = sitting ? -0.93 : -0.15
    }
    figures.push(a)
    return a
  }
  const X = person(0, 0, library ? -readerOffset : -0.6, true, dorm ? PI : 0)
  const fadingX = []
  X.p.traverse((o) => {
    if (!o.isSkinnedMesh) return
    const m = o.material.clone()
    m.transparent = true
    fadingX.push(m)
    if (!dorm) m.color?.setScalar(library ? 0.48 : lab ? 0.135 : 0.027)
    o.material = m
  })
  if (dorm) {
    bedroom(room, vanishing, glazing)
    for (let i = 1; i <= 3; i++) person(i, 0, 0, false)
    X.p.position.set(-1.02, 0, 0)
    X.hips.position.y = 0.57
    X.p.rotation.y = -PI / 2
  } else {
    if (library) readingHall(room, vanishing, person)
    const seat = put(room, new T.Group(), 0, 0, 0)
    desk(seat, 0, 0, id)
    if (lab) {
      for (const [i, x] of [-2.53, 2.53, -5.01].entries()) {
        desk(vanishing, x, 0, id)
        person(i + 1, x, -0.6, true)
      }
    } else if (!library)
      for (const [i, [x, z]] of [
        [-2.8, 0],
        [2.8, 0],
        [-2.8, -2.6],
        [0, -2.6],
        [2.8, -2.6],
        [-5.6, 0],
        [5.6, 0],
        [-5.6, -2.6],
        [5.6, -2.6],
      ].entries()) {
        desk(vanishing, x, z, id)
        person(i + 1, x, z - 0.6, true)
      }
  }
  const leaf = put(room, new T.Group(), 0, 0.84, -0.09)
  if (library) box(leaf, 0xfdf3cb, 0.136, 0, 0, 0.27, 0.005, 0.32)
  if (library)
    for (let j = 0; j < 7; j++)
      for (const x of [-0.14, 0.14]) {
        box(room, 0x83604a, x, 0.834, -0.19 + j * 0.033, 0.16 + 0.042 * cos(j), 0.002, 0.006)
      }
  // Two places set for one meal. The unused chopsticks outlast the crowd.
  const opposite = put(vanishing, new T.Group(), 0, 0, 0.72)
  opposite.rotation.y = PI
  if (food) {
    chair(opposite, 0, 0)
    for (const x of [-0.013, 0.013]) box(room, wood, x, 0.79, 0.236, 0.012, 0.01, 0.238)
  }
  const phone = put(room, new T.Group(), -0.456, 0.8, -0.17)
  let updatePhone
  if (food) {
    const calls = [
      ['138****0721', '21:37'],
      ['186****6530', '18:05'],
      ['135****2418', '17:42'],
      ['159****3086', '14:16'],
      ['137****5291', '09:23'],
    ]
    const screen = paint(() => {})
    const g = screen.map.image.getContext('2d')
    let previous = -1
    updatePhone = (t) => {
      const lit = smooth(t, 16.1, 16.25) * (1 - smooth(t, 20.25, 20.55))
      screen.color.setScalar(lit)
      if (!lit) return
      // Reconstruct from film time so scrubbing and late joins show the same list.
      const frame = Math.round(Math.max(0, Math.min(3, t - 16.9)) * 30)
      if (previous === frame) return
      previous = frame
      g.setTransform(1, 0, 0, 0.55, 0, 0)
      g.fillStyle = '#142535'
      g.fillRect(0, 0, 512, 940)
      g.fillStyle = '#dcefef'
      g.textAlign = 'center'
      g.font = 'bold 54px sans-serif'
      g.fillText('通话记录', 256, 110)
      calls.forEach(([number, time], i) => {
        const y = 230 + 144 * i
        const age = frame / 30 - i * 0.58
        g.globalAlpha = 1 - smooth(age, 0, 0.43)
        g.fillStyle = '#405160'
        g.fillRect(26, y - 67, 460, 2)
        g.fillStyle = '#8ab7bc'
        g.font = '44px sans-serif'
        g.fillText(i % 2 ? '↗' : '↙', 58, y + 14)
        g.fillStyle = '#edf6ef'
        g.font = 'bold 40px sans-serif'
        g.textAlign = 'left'
        g.fillText(number, 96, y + 14, 258)
        g.textAlign = 'right'
        g.fillStyle = '#adc4ce'
        g.font = '34px sans-serif'
        g.fillText(time, 472, y + 14)
        g.textAlign = 'center'
        g.globalAlpha = 1
      })
      screen.map.needsUpdate = true
    }
    box(phone, 0x11161a, 0, 0, 0, 0.098, 0.015, 0.184, 0.007)
    const display = put(phone, new T.Mesh(new T.PlaneGeometry(0.088, 0.16), screen), 0, 0.01, 0)
    display.rotation.x = -PI / 2
    phone.rotation.y = -0.18
  }
  silhouetteDepth(X)
  // Readers fade first. Hold the desks in the same shot until the page turns.
  const fades = []
  if (library) {
    const readers = new Map(figures.slice(1).map((a, i) => [a.p, i]))
    for (const obj of vanishing.children) {
      const i = readers.get(obj)
      // Keep all readers present through the last word. The desks outlast them.
      const start = i === undefined ? 11.65 : 9.85 + i * 0.19
      const mats = []
      obj.traverse((o) => {
        if (!o.isMesh) return
        o.material = o.material.clone()
        o.material.transparent = true
        mats.push(o.material)
      })
      fades.push((t) => {
        const alpha = 1 - smooth(t, start, start + (i === undefined ? 1.75 : 1.55))
        obj.visible = alpha > 0
        for (const m of mats) m.opacity = alpha
      })
    }
  }
  const chapter = (id - 8) / 4
  const at = dorm ? 11 : library ? 13.4 : lab ? 11.6 : 15.2
  const beat = (t, a, b, c, d) => smooth(t, a, b) - smooth(t, c, d)
  return (t) => {
    const dusk = library ? smooth(t, 9.25, 13.6) : smooth(t, food ? 2 : at - 1, food ? 15 : at + 0.8)
    const progress = chapter + 0.25 * smooth(t, at - 2, at + 2)
    for (const m of fadingX) m.opacity = 1 - (1 - shadowOpacity) * progress
    glazing.color.set(0xffc281).lerp(new T.Color(0x18253e), dusk)
    sky.intensity = 1.16 - 0.88 * dusk
    light.intensity = 28 - 23 * dusk
    cold.intensity = 4 + dusk * 9
    vanishing.visible = t < at
    if (dorm) {
      sky.intensity = 1.16 - 1.1 * dusk
      light.intensity = 28 - 27.25 * dusk
      cold.intensity = 4 + 1.8 * dusk
      cold.color.setHex(0x5477c4)
    }
    if (library) for (const update of fades) update(t)
    X.body.rotation.set(0.13 + 0.009 * cos(t * 2), 0, 0)
    X.head.rotation.set(0.2 + 0.026 * sin(4 * t), 0, 0)
    let fade = 1
    const cut = (a, d = 0.27) => (fade *= smooth(Math.abs(t - a), 0, d))
    if (!food && !library) cut(at, lab ? 0.38 : 0.3)
    if (dorm) {
      figures.slice(1).forEach((a, j) => {
        const late = j === 2
        const step = dormDistance(t, j)
        a.p.position.set([0.42, 0.12, -0.34][j], 0, [0, 0.67, 0.32][j] - step)
        const turn = late ? beat(t, 3.3, 4.25, 7.1, 8.15) : 0
        a.p.rotation.y = PI * 1.06 + turn * PI
        stroll(a, step, j)
        const wave = late ? beat(t, 4.2, 4.9, 6.2, 7.1) : 0
        a.sides[1].arm.rotation.z = wave * (1.82 + 0.08 * sin(t * 7))
        a.sides[1].fore.rotation.z = wave * (0.78 + 0.34 * sin(t * 6))
        if (late && t >= 3.7 && t <= 7.85)
          for (const s of a.sides) {
            s.leg.rotation.x = 0
            s.knee.rotation.x = 0
            s.shoe.rotation.x = 0
          }
        a.p.visible = a.p.position.z > -2.78
      })
      const answer = beat(t, 6.3, 7.5, 7.65, 8.5)
      const late = beat(t, 10.3, 12.6, 14.3, 17.7)
      X.p.rotation.y = -PI / 2 - 1.03 * beat(t, 1, 4, 15, 18)
      X.head.rotation.y = -1.18 * beat(t, 2, 4, 14.2, 17)
      X.head.rotation.x += 0.43 * beat(t, 6.9, 8, 9, 10.7) + 0.35 * smooth(t, 15, 18)
      X.sides[0].arm.rotation.set(-0.4 - 0.25 * answer, 0, -0.18 - 0.81 * answer - 1.91 * late)
      X.sides[0].fore.rotation.x = -0.31 - 0.64 * answer - 0.23 * late
      if (t < 6.2) view(room, 0.38, 1.46, 3.47 - 0.34 * t, -0.24, 1.12, -0.63, 50)
      else if (t < at) view(room, 0.47, 1.24, 0.73, -0.9, 1.08, 0, 40)
      else {
        // The window is at z=3.98. Widen the lens as the dolly settles just inside it.
        const pull = smooth(t, at, 18.9)
        view(
          room,
          0.46 - 0.3 * pull,
          1.34 + 0.58 * pull,
          1.17 + 2.63 * pull,
          -0.45 + 0.24 * pull,
          1,
          -0.24,
          50 + 12 * pull,
        )
      }
      cut(6.2)
    } else {
      figures.slice(1).forEach((a, j) => {
        const invite = lab && j === 0 ? beat(t, 3, 4.4, 8.1, 9.4) : 0
        a.head.rotation.set(0.13 + 0.14 * sin(t + j), 0.32 * sin(t + j) + invite * 0.54, 0)
        a.body.rotation.y = lab ? 0.38 * cos(j) + invite * 0.74 : 0.1 * sin(t + j)
        a.sides[0].fore.rotation.x = -1 + 0.18 * sin(t * 3 + j)
        a.sides[1].arm.rotation.set(-0.8 - invite * 0.55, 0.34 * invite, 0.39 * invite)
        if (food) a.p.visible = t < (j === 4 ? 13.5 : j === 5 ? 12.6 : 10.4 - j * 0.82)
      })
      if (library) {
        // Lift elbows above the writing surface before the forearms reach it.
        for (const a of figures) {
          for (const side of a.sides) {
            side.arm.rotation.x = -1.29
            side.fore.rotation.x = -0.52 + 0.028 * sin(3 * t)
          }
        }
        sky.intensity *= 1 - 0.47 * beat(t, 6, 8.4, 9.1, 10.3)
        const look = beat(t, 3, 4.2, 6, 7)
        X.head.rotation.y = -0.63 * look + 0.78 * beat(t, 10, 12, 14, 16)
        X.head.rotation.x += 0.37 * smooth(t, 13, 16.25)
        X.sides[0].arm.rotation.x = -1.29 - 0.23 * beat(t, 7.8, 8.86, 9.35, 10.2)
        leaf.rotation.z = PI * smooth(t, 8.25, 9.64)
        // Stay in the reading room after the last line. No cut to the card.
        const pull = smooth(t, 8, 20)
        view(
          room,
          -2.4 + 2.8 * smooth(t, 0, 10) + 2.85 * pull,
          2.24 - 0.45 * smooth(t, 0, 8) + 0.93 * pull,
          3.44 - 0.6 * sin((PI * t) / 20) + 1.35 * smooth(t, 13, 20),
          0,
          1,
          -0.45,
          46,
        )
      } else if (lab) {
        const turn = beat(t, 9.6, 12.6, 15.5, 18.6)
        X.body.rotation.y = -0.93 * turn
        X.head.rotation.y = -0.45 * beat(t, 5.2, 6, 7.2, 8) - 0.46 * turn
        X.head.rotation.x += 0.35 * beat(t, 7, 8, 9, 10) + 0.28 * smooth(t, 16, 18)
        for (const [i, s] of X.sides.entries()) {
          s.fore.rotation.x = -1 + 0.075 * sin(16 * t + PI * i) * (1 - smooth(t, 6.4, 7.7))
          s.arm.rotation.x = -0.76 + 0.46 * turn
        }

        const sweep = beat(t, 8.2, 10.4, 10.65, 11.56)
        cold.intensity += sweep * 36
        X.head.rotation.x += sweep * 0.29
        X.sides[0].arm.rotation.x -= sweep * 0.82
        X.sides[0].fore.rotation.x -= sweep * 0.51
        if (t < 7.7) view(room, -1.37, 1.92, -2.28 + 0.035 * t, -1.36, 1.04, -0.29, 55)
        else if (t < 14.6) view(room, -1.47, 1.27, 0.03, 0, 1.14, -0.51, 33)
        else {
          const pull = smooth(t, 14.6, 22)
          view(room, -2.48 - 2.8 * pull, 1.84 + 0.82 * pull, 2.2 + 0.28 * pull,
            0.1, 1.14, -0.83, 44 + 12 * pull)
        }
        cut(7.7)
        cut(14.6)
      } else {
        const notice = beat(t, 10.1, 11.7, 13.7, 14.5)
        X.head.rotation.y = 0.67 * notice - 0.43 * beat(t, 15.4, 16.7, 18, 19)
        X.body.rotation.y = 0.83 * notice
        X.sides[1].fore.rotation.x = -1 - 0.74 * Math.max(0, sin(1.8 * t)) * (1 - smooth(t, 8, 10))
        // X looks away first. The same diner stays until the cut to the empty seat.
        const diner = figures[5]
        const avert = beat(t, 11.85, 12.45, 13.12, 13.95)
        X.head.rotation.y -= 0.86 * avert
        X.head.rotation.x += 0.35 * avert
        diner.head.rotation.z = 0.12 * beat(t, 10.7, 11.5, 12.4, 13.5)
        diner.head.rotation.y = -0.85 * beat(t, 10, 11.5, 13.5, 14)
        opposite.visible = t < 9.8
        updatePhone(t)
        if (t < 5) view(room, -1.18, 1.53, 2.27, 0, 0.94, -0.1, 38)
        else if (t < 10) view(room, 1.8, 1.94, 3.51, 0, 1, -0.67, 46)
        else if (t < 15.2) view(room, -0.6, 1.49, 1.63, 1.54, 1.05, -2.63, 34)
        else if (t < 20.8) view(room, -0.49, 1.22, -0.08, -0.456, 0.81, -0.17, 29)
        else view(room, 2.86 + 0.28 * (t - 20.8), 2.2, 4.15 + 0.32 * (t - 20.8), 0, 0.94, -0.54, 46)
        for (const c of [5, 10, 13.5, 15.2, 20.8]) cut(c, 0.2)
      }
    }
    return fade
  }
}
