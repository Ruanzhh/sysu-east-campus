// 云雀 H2 · local +Z is the nose. Static parts share geometry and materials
// across the showroom, the pilot and remote players. The two rotors spin independently.
import {
  T,
  group,
  scene,
  pi,
  tau,
  sin,
  cos,
  clamp,
  box,
  rod,
  oval,
  cyl,
  combine,
  paintedTexture,
} from './engine.js'
import { panels, seatsFor } from './gtModel.js'
import { HELI } from './flight.js'

const yellow = 0xffb424,
  orange = 0xf56815,
  ivory = 0xfff8e6,
  teal = 0x087477,
  ink = 0x102431,
  steel = 0x516576,
  nickel = 0xb1c5c9,
  rubber = 0x14202a

function bake(part) {
  combine(part, new T.MeshPhongMaterial({ vertexColors: true, shininess: 38, specular: 0x393b40 }))
  part.children[0].castShadow = part.children[0].receiveShadow = true
}

// Octagonal cross sections leave the forward quarter panels and the doors glazed.
function shell(parent, trim) {
  const skin = panels(),
    panes = panels(),
    line = panels()
  // station, half-width, keel, sill, shoulder, roof
  const sections = [
    [-1.96, 0.24, 1.29, 1.4, 1.65, 1.79],
    [-1.5, 0.58, 0.84, 1.18, 1.88, 2.04],
    [-0.9, 0.94, 0.53, 0.96, 1.95, 2.16],
    [-0.16, 1.02, 0.45, 0.94, 1.98, 2.19],
    [0.92, 1.01, 0.45, 0.93, 1.98, 2.18],
    [1.55, 0.89, 0.51, 0.88, 1.81, 2.04],
    [2.08, 0.63, 0.68, 0.88, 1.41, 1.62],
    [2.36, 0.28, 0.77, 0.88, 0.97, 1.035],
  ]
  const rings = sections.map(([z, w, b, l, h, t]) => [
    [0, t, z],
    [0.71 * w, t - 0.02, z],
    [0.95 * w, h, z],
    [w, l, z],
    [0.69 * w, b + 0.06, z],
    [0, b, z],
    [-0.69 * w, b + 0.06, z],
    [-w, l, z],
    [-0.95 * w, h, z],
    [-0.71 * w, t - 0.02, z],
  ])
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1],
      b = rings[i]
    for (let j = 0; j < 10; j++) {
      const k = (j + 1) % 10,
        side = Math.min(j, 9 - j)
      const glass = i >= 3 && (side === 2 || (side === 1 && i > 3) || (side === 0 && i >= 6))
      const color = glass
        ? [0x89dfea, 0x57a8b7, 0x357487][side]
        : side === 4
          ? ink
          : side === 3
            ? i > 2
              ? yellow
              : teal
            : i === 2 && side === 2
              ? ivory
              : yellow
      ;(glass ? panes : skin).face(color, a[j], a[k], b[k], b[j])
    }
    for (const s of [1, -1]) {
      const side = s > 0 ? 3 : 7
      const stripe = (r, u) => [
        s * (Math.abs(r[side][0]) * (1 - u * 0.31) + 0.008),
        r[side][1] * (1 - u) + r[5][1] * u + u * 0.06,
        r[0][2],
      ]
      line.face(ivory, stripe(a, 0), stripe(a, 0.25), stripe(b, 0.25), stripe(b, 0))
      line.face(teal, stripe(a, 0.25), stripe(a, 0.41), stripe(b, 0.41), stripe(b, 0.25))
      if (i >= 3) {
        rod(ink, a[side], b[side], 0.029, trim)
        if (i <= 5) rod(ink, a[side - s], b[side - s], 0.025, trim)
      }
    }
    if (i >= 6) rod(ink, a[0], b[0], 0.018, trim)
  }
  skin.face(ink, ...rings[0])
  skin.face(yellow, ...rings.at(-1))
  for (const i of [2, 3, 4, 5, 7]) {
    const r = rings[i]
    for (const s of [1, -1]) {
      const j = s === 1 ? 3 : 7
      rod(i === 3 ? yellow : ink, r[j], r[j - s], i === 3 ? 0.054 : 0.022, trim)
      rod(ink, r[j - s], r[j - 2 * s], 0.021, trim)
      if (i === 5) rod(ink, r[j - 2 * s], r[0], 0.035, trim)
    }
  }
  for (const s of [-1, 1]) {
    box(ink, 1.017 * s, 0.866, 0.095, 0.037, 0.055, 0.235, 0, trim)
    box(nickel, 1.036 * s, 0.876, 0.095, 0.024, 0.023, 0.17, 0, trim)
    // Twin turbos, screened intakes and rear exhausts.
    oval(yellow, s * 0.33, 2.157, -0.57, 0.354, 0.35, 1.14, trim)
    oval(ink, s * 0.332, 2.251, 0.361, 0.235, 0.176, 0.065, trim)
    for (let j = -2; j <= 2; j++)
      box(steel, s * 0.332 + j * 0.069, 2.26, 0.425, 0.019, 0.206, 0.022, 0, trim)
    rod(steel, [s * 0.34, 2.13, -1.18], [s * 0.36, 2.23, -1.756], 0.173, trim)
    rod(rubber, [s * 0.36, 2.23, -1.756], [s * 0.36, 2.232, -1.77], 0.137, trim)
    for (let j = 0; j < 4; j++)
      box(ink, s * 0.926, 1.415, -0.912 - j * 0.067, 0.049, 0.335, 0.037, 0, trim).rotation.z = -s * 0.12
    // Canted legs and upswept skids.
    for (const z of [-0.78, 0.95]) {
      rod(steel, [0.49 * s, 0.577, z], [1.04 * s, 0.101, z - 0.11], 0.066, trim)
      rod(ink, [1.04 * s, 0.086, z - 0.23], [1.04 * s, 0.086, z + 0.02], 0.09, trim)
    }
    rod(rubber, [s * 1.04, 0.073, -1.67], [s * 1.04, 0.073, 1.59], 0.064, trim)
    rod(steel, [s * 1.04, 0.073, 1.56], [s * 1.04, 0.2, 1.89], 0.063, trim)
    rod(yellow, [s * 1.04, 0.2, 1.89], [s * 1.04, 0.31, 2.01], 0.06, trim)
    rod(yellow, [s * 1.04, 0.073, -1.67], [s * 1.04, 0.073, -1.45], 0.067, trim)
    rod(nickel, [s * 1.115, 0.325, -0.42], [s * 1.115, 0.325, 0.73], 0.049, trim)
    for (const z of [-0.42, 0.73]) rod(steel, [s * 1.115, 0.325, z], [s * 0.626, 0.57, z], 0.035, trim)
  }
  oval(ink, 0, 0.665, 1.879, 0.207, 0.213, 0.212, trim)
  oval(0xb5f5ff, 0, 0.637, 2.033, 0.131, 0.096, 0.111, trim)
  skin.finish(parent)
  line.finish(parent)
  const windows = panes.finish(parent)
  Object.assign(windows.material, {
    transparent: true,
    opacity: 0.47,
    depthWrite: false,
    shininess: 96,
    side: T.BackSide,
  })
  windows.castShadow = false
}

function tail(parent, trim) {
  const skin = panels()
  const stations = [
    [-1.55, 1.515, 0.365],
    [-2.25, 1.57, 0.289],
    [-3.94, 1.79, 0.18],
    [-4.07, 1.819, 0.176],
    [-4.21, 1.84, 0.168],
    [-4.33, 1.859, 0.165],
    [-5.36, 2.01, 0.123],
  ]
  const point = ([z, y, r], i) => [r * cos((i * pi) / 4), y + r * sin((i * pi) / 4), z]
  for (let j = 1; j < stations.length; j++)
    for (let i = 0; i < 8; i++) {
      const c = j === 3 || j === 5 ? ivory : j === 4 ? teal : i < 4 ? yellow : teal
      const a = stations[j - 1],
        b = stations[j]
      skin.face(c, point(a, i), point(b, i), point(b, i + 1), point(a, i + 1))
    }
  // A swept stabilizer and a striped vertical fin framing the tail rotor.
  for (const s of [1, -1]) {
    const p = (y, z) => [0.063 * s, y, z]
    skin.face(teal, p(1.43, -5.15), p(1.47, -5.34), p(2.47, -5.52), p(2.0, -4.83))
    skin.face(yellow, p(2.0, -4.83), p(2.47, -5.52), p(3.016, -5.64), p(3.04, -5.165))
    skin.face(ivory, p(3.04, -5.165), p(3.016, -5.64), p(3.18, -5.665), p(3.207, -5.22))
    skin.face(yellow, p(3.207, -5.22), p(3.18, -5.665), p(3.46, -5.71), p(3.48, -5.31))
    if (s > 0)
      skin.face(ink, p(2.0, -4.83), p(3.48, -5.31), [-s * 0.063, 3.48, -5.31], [-s * 0.063, 2.0, -4.83])
    skin.face(
      yellow,
      [0, 1.85, -3.43],
      [s * 1.52, 1.89, -3.97],
      [s * 1.52, 1.89, -4.27],
      [0, 1.84, -4.13],
    )
    rod(teal, [0, 1.85, -3.43], [s * 1.526, 1.89, -3.97], 0.047, trim)
    box(teal, s * 1.51, 1.98, -4.12, 0.032, 0.231, 0.334, 0, trim).rotation.x = -0.25
    oval(s > 0 ? 0xff3930 : 0x51ffc1, s * 1.51, 2.12, -4.16, 0.063, 0.056, 0.092, trim)
  }
  skin.face(
    ink,
    [0.063, 3.46, -5.71],
    [-0.063, 3.46, -5.71],
    [-0.063, 1.47, -5.34],
    [0.063, 1.47, -5.34],
  )
  skin.finish(parent)
  rod(ink, [-0.16, 2.1, -5.23], [0.3, 2.1, -5.23], 0.126, trim)
  // Registration on both faces of the tail boom.
  const decal = new T.MeshBasicMaterial({
    map: paintedTexture(512, 104, (c) => {
      c.textAlign = 'center'
      c.fillStyle = '#092535'
      c.font = 'italic 900 90px Arial'
      c.fillText('EC–02', 256, 84)
    }),
    transparent: true,
    depthWrite: false,
  })
  for (const s of [1, -1]) {
    const tag = new T.Mesh(new T.PlaneGeometry(1.11, 0.226), decal)
    tag.position.set(s * 0.255, 1.705, -2.928)
    tag.rotation.set(-0.13, (s * pi) / 2, s * -0.13, 'YXZ')
    parent.add(tag)
  }
}

function cockpit(parent, trim) {
  const body = group(parent, 0, 0.55, 0.638)
  body.name = 'cockpit'
  box(ink, 0, 0.619, 0.258, 1.486, 0.148, 2.317, 0, trim)
  box(ink, 0, 1.267, -0.375, 1.72, 1.319, 0.16, 0, trim)
  for (const s of [1, -1]) {
    const x = s * 0.364
    box(steel, x, 0.878, 0.505, 0.597, 0.116, 0.516, 0, trim)
    box(ink, x, 1.163, 0.33, 0.572, 0.707, 0.132, 0, trim).rotation.x = -0.145
    box(rubber, x, 1.54, 0.259, 0.356, 0.252, 0.135, 0, trim)
    box(orange, x, 1.54, 0.181, 0.32, 0.036, 0.029, 0, trim)
    rod(steel, [s * 0.38, 0.65, 0.97], [s * 0.38, 1.22, 0.953], 0.023, trim)
    rod(ink, [s * 0.38, 1.171, 0.959], [s * 0.38, 1.278, 0.916], 0.042, trim)
  }
  box(ink, 0, 1.045, 1.42, 1.44, 0.414, 0.364, 0, trim).rotation.x = 0.22
  const dialX = [100, 295, 478, 663]
  const dash = new T.Mesh(
    new T.PlaneGeometry(1.27, 0.35),
    new T.MeshBasicMaterial({
      map: paintedTexture(768, 208, (c) => {
        c.fillStyle = '#071c26'
        c.fillRect(0, 0, 768, 208)
        for (const x of dialX) {
          c.lineWidth = 5
          c.strokeStyle = '#1c6066'
          c.beginPath()
          c.arc(x, 104, 82, 0, tau)
          c.stroke()
          c.strokeStyle = '#87ffe2'
          c.beginPath()
          c.arc(x, 104, 82, 2.26, 5.6)
          c.stroke()
          for (let i = 0; i < 20; i++) {
            const q = 2.26 + (4.94 * i) / 19
            c.fillStyle = i > 16 ? '#ffbf61' : '#d2ffff'
            c.fillRect(x + cos(q) * 69 - 3, 104 + sin(q) * 69 - 3, 6, 6)
          }
          c.font = 'bold 34px Arial'
          c.textAlign = 'center'
          c.fillStyle = '#9de8e0'
          c.fillText(x === 100 ? 'ALT' : x === 295 ? 'RPM' : x === 478 ? 'V/S' : 'IAS', x, 115)
          c.fillStyle = '#ffca61'
          c.fillRect(x - 22, 141, 44, 4)
        }
      }),
    }),
  )
  dash.rotation.set(-0.22, pi, 0, 'YXZ')
  dash.position.set(0, 1.088, 1.229)
  dash.name = 'instruments'
  const needle = new T.PlaneGeometry(0.057, 0.009).translate(0.103, 0, 0)
  const amber = new T.MeshBasicMaterial({ color: 0xffae35 })
  for (const x of dialX) {
    const hand = new T.Mesh(needle, amber)
    hand.position.set((x / 768 - 0.5) * 1.27, 0, 0.002)
    dash.add(hand)
  }
  parent.add(dash)
}

function rotors(root, trim) {
  cyl(steel, 0, 2.604, -0.137, 0.087, 0.573, trim)
  for (const y of [2.477, 2.62, 2.797]) cyl(ink, 0, y, -0.137, 0.176, 0.068, trim)
  for (const i of [-1, 1])
    rod(nickel, [i * 0.234, 2.384, -0.136], [i * 0.14, 2.836, -0.136], 0.026, trim)
  const rotor = group(root, 0, 2.891, -0.137)
  rotor.name = 'rotor'
  const blades = panels()
  for (let i = 0; i < 4; i++) {
    const q = (i * pi) / 2
    const pt = (u, v, y) => [cos(q) * u - sin(q) * v, y, sin(q) * u + cos(q) * v]
    const span = (c, a, b, z, w, h, k) =>
      blades.face(c, pt(a, z, h), pt(a, z + w, h), pt(b, z + w - 0.019, k), pt(b, z - 0.019, k))
    span(nickel, 0, 0.54, -0.07, 0.14, 0, 0)
    span(rubber, 0.441, 3.83, -0.057, 0.217, 0, 0.081)
    span(ivory, 3.83, 3.94, -0.076, 0.217, 0.081, 0.084)
    span(orange, 3.94, 4.197, -0.095, 0.216, 0.084, 0.09)
    span(yellow, 4.197, 4.4, -0.114, 0.215, 0.09, 0.098)
  }
  blades.finish(rotor)
  cyl(ink, 0, 0, -0.001, 0.203, 0.14, rotor)
  cyl(ivory, 0, 0.092, 0, 0.151, 0.05, rotor)
  const tailRotor = group(root, 0.297, 2.1, -5.23)
  tailRotor.name = 'antiTorque'
  const fans = panels()
  for (let i = 0; i < 4; i++) {
    const p = (a, b) => [
      0,
      a * cos((i * pi) / 2) - b * sin((i * pi) / 2),
      a * sin((i * pi) / 2) + b * cos((i * pi) / 2),
    ]
    for (const [a, b, c] of [
      [0, 0.618, ink],
      [0.618, 0.701, ivory],
      [0.701, 0.81, orange],
    ])
      fans.face(c, p(a, -0.073), p(a, 0.065), p(b, 0.065), p(b, -0.073))
  }
  fans.finish(tailRotor)
  oval(ivory, 0, 0, 0, 0.112, 0.093, 0.093, tailRotor)
  const disc = new T.Mesh(
    new T.CircleGeometry(4.405, 72),
    new T.MeshBasicMaterial({
      map: paintedTexture(512, 512, (c) => {
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 28; j++) {
            const angle = (i * pi) / 2 + j * 0.032
            c.beginPath()
            c.moveTo(256, 256)
            c.arc(256, 256, 255, angle, angle + 0.034)
            c.fillStyle = 'rgba(177,215,216,' + (28 - j) / 135 + ')'
            c.fill()
          }
        c.strokeStyle = '#ffdb805e'
        c.lineWidth = 3
        c.beginPath()
        c.arc(256, 256, 253, 0, tau)
        c.stroke()
      }),
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    }),
  )
  disc.name = 'disc'
  disc.rotation.x = -pi / 2
  disc.position.y = 0.067
  rotor.add(disc)
  const beacon = new T.Mesh(
    new T.SphereGeometry(0.069, 8, 6),
    new T.MeshBasicMaterial({ color: 0xff3320 }),
  )
  beacon.name = 'beacon'
  beacon.position.set(0, 3.53, -5.55)
  root.add(beacon)
}

let template
function build() {
  const root = new T.Group(),
    trim = group(root)
  shell(root, trim)
  tail(root, trim)
  cockpit(root, trim)
  rotors(root, trim)
  bake(trim)
  return root
}
export function makeHelicopter() {
  template ??= build()
  const root = template.clone(),
    body = root.getObjectByName('cockpit')
  const head = root.getObjectByName('rotor'),
    fan = root.getObjectByName('antiTorque')
  const beacon = root.getObjectByName('beacon'),
    disc = root.getObjectByName('disc')
  const crew = seatsFor(body)
  scene.add(root)
  return {
    root,
    body,
    instruments: root.getObjectByName('instruments').children,
    form: HELI,
    crew: crew.seat,
    remove() {
      root.removeFromParent()
      crew.remove()
    },
    pose(x, y, z, yaw, pitch, bank, v, steer, slip, brake, rpm, time, dt) {
      root.position.set(x, y + 0.017, z)
      root.rotation.set(pitch, yaw, bank, 'YXZ')
      head.rotation.y = (head.rotation.y + dt * rpm * 39) % tau
      fan.rotation.x = (fan.rotation.x - dt * rpm * 92) % tau
      disc.visible = rpm > 0.48
      beacon.visible = rpm > 0 && time % 1.4 < 0.16
      crew.steer(clamp(-bank * 3, -1, 1), 0, v)
    },
  }
}
