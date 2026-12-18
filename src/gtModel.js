// 木棉 GT. All dimensions are local metres. +Z points through the bonnet.
// Bodywork is drawn once, then shared by the local car and all room copies.
import {
  T,
  scene,
  pi,
  tau,
  sin,
  cos,
  clamp,
  group,
  box,
  rod,
  combine,
  sign,
  paintedTexture,
} from './engine.js'
import { makePerson } from './people.js'
import { lookFor } from './looks.js'

const red = 0xe63721,
  scarlet = 0xff512c,
  wine = 0x9b201d,
  black = 0x151e29,
  carbon = 0x242d36,
  ice = 0x94e6ee,
  silver = 0xcdd4d4,
  ivory = 0xffedca
const axle = 1.35,
  tyre = 0.349

// Small flat-shaded panels fit the rest of the campus. Pack all the panels
// of a moving part into a single draw, including mirrored wheel arches.
function panels() {
  const vertices = [],
    colors = []
  const color = new T.Color()
  function face(tint, ...p) {
    color.setHex(tint)
    for (let i = 2; i < p.length; i++) {
      vertices.push(...p[0], ...p[i - 1], ...p[i])
      for (let j = 0; j < 3; j++) colors.push(color.r, color.g, color.b)
    }
  }
  function finish(parent, lit = true) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.computeVertexNormals()
    const opts = { vertexColors: true, side: T.DoubleSide }
    const mesh = new T.Mesh(
      g,
      lit
        ? new T.MeshPhongMaterial({ ...opts, specular: 0x393a40, shininess: 46 })
        : new T.MeshBasicMaterial(opts),
    )
    mesh.castShadow = mesh.receiveShadow = lit
    parent.add(mesh)
    return mesh
  }
  return { face, finish }
}

function bodywork(body) {
  const skin = panels(),
    windows = panels(),
    { face } = skin
  const trim = group(body)
  // Station, half beam, spine height, shoulder height, lower edge. The
  // underside follows the tyre envelope instead of burying the wheels.
  const sections = [
    [-2.17, 0.78, 0.76, 0.7, 0.25],
    [-2.02, 0.91, 0.84, 0.78, 0.18],
    [-1.77, 0.973, 0.83, 0.83, 0.156],
    [-1.74, 0.979, 0.828, 0.84, 0.44],
    [-1.63, 0.991, 0.818, 0.854, 0.62],
    [-1.49, 0.994, 0.81, 0.866, 0.724],
    [-1.35, 0.992, 0.81, 0.87, 0.755],
    [-1.19, 0.986, 0.815, 0.855, 0.716],
    [-1.036, 0.963, 0.826, 0.83, 0.584],
    [-0.956, 0.945, 0.834, 0.81, 0.416],
    [-0.92, 0.94, 0.836, 0.805, 0.164],
    [-0.48, 0.915, 0.82, 0.78, 0.146],
    [0.42, 0.903, 0.76, 0.74, 0.146],
    [0.92, 0.944, 0.72, 0.77, 0.164],
    [0.956, 0.953, 0.714, 0.788, 0.416],
    [1.036, 0.964, 0.697, 0.8, 0.584],
    [1.19, 0.979, 0.669, 0.82, 0.716],
    [1.35, 0.983, 0.642, 0.837, 0.755],
    [1.49, 0.98, 0.621, 0.829, 0.724],
    [1.63, 0.972, 0.597, 0.792, 0.62],
    [1.74, 0.956, 0.572, 0.744, 0.44],
    [1.77, 0.947, 0.56, 0.725, 0.156],
    [2.03, 0.89, 0.51, 0.577, 0.17],
    [2.22, 0.665, 0.475, 0.448, 0.204],
  ]
  // Greenhouse. The shoulder line, roof rail and crown curve independently.
  const glass = [
    [-1.54, 0.676, 0.812, 0.59, 0.87, 0.895],
    [-0.62, 0.79, 0.79, 0.586, 1.208, 1.275],
    [-0.29, 0.802, 0.774, 0.596, 1.247, 1.316],
    [0.29, 0.8, 0.732, 0.58, 1.209, 1.271],
    [1.154, 0.694, 0.672, 0.575, 0.745, 0.804],
  ]
  for (const j of [-1, 1]) {
    const pt = (x, y, z) => [j * x, y, z]
    function hull([z, w, h, k, b]) {
      return [
        pt(0, h, z),
        pt(w * 0.62, h - 0.012, z),
        pt(w * 0.818, k + 0.012, z),
        pt(w * 0.964, k, z),
        pt(w, k - 0.045, z),
        pt(w - 0.026, b, z),
        pt(w - 0.108, b - 0.012, z),
      ]
    }
    for (let i = 1; i < sections.length; i++) {
      const a = hull(sections[i - 1]),
        b = hull(sections[i])
      const cabin = sections[i - 1][0] >= -0.92 && sections[i][0] <= 0.92
      for (const [k, c] of [red, red, scarlet, red, red, wine].entries()) {
        if (!cabin || k >= 2) face(c, a[k], b[k], b[k + 1], a[k + 1])
      }
      if (cabin) {
        face(carbon, a[2], b[2], pt(0.72, 0.22, b[2][2]), pt(0.72, 0.22, a[2][2]))
        continue
      }
      const stripe = ([z, , h], x) => pt(x, h + 0.005 - x * 0.022, z)
      for (const [s, e, col] of [
        [0.021, 0.126, ivory],
        [0.146, 0.16, black],
      ])
        face(
          col,
          stripe(sections[i - 1], s),
          stripe(sections[i - 1], e),
          stripe(sections[i], e),
          stripe(sections[i], s),
        )
      if (sections[i][4] > 0.4 || sections[i - 1][4] > 0.4)
        face(
          black,
          a[5],
          b[5],
          pt(b[5][0] * j - 0.11, 0.26, b[5][2]),
          pt(a[5][0] * j - 0.11, 0.26, a[5][2]),
        )
    }
    function roof([z, w, b, r, h, k]) {
      return [
        pt(w, b, z),
        pt(r + 0.029, h - 0.004, z),
        pt(r, h + 0.017, z),
        pt(0.47, k - 0.019, z),
        pt(0, k, z),
      ]
    }
    for (let i = 1; i < glass.length; i++) {
      const a = roof(glass[i - 1]),
        b = roof(glass[i])
      const screen = i === 1 || i === 4
      for (let k = 0; k < 4; k++) {
        const pane = (k === 0 && i > 1) || (k >= 2 && screen) || k === 3
        if (pane) windows.face(screen || !k ? 0x6cbaca : 0x275263, a[k], a[k + 1], b[k + 1], b[k])
        else face(k === 1 ? red : black, a[k], a[k + 1], b[k + 1], b[k])
      }
      rod(black, a[0], b[0], 0.019, trim)
    }
    const edge = roof(glass.at(-1))
    face(0x233f50, edge[4], edge[3], edge[2], pt(0.584, 0.665, 1.185), pt(0, 0.648, 1.202))
    // Side glass, A and B pillars, intake behind the door, mirror stalk.
    rod(red, pt(0.79, 0.78, -0.642), pt(0.608, 1.21, -0.609), 0.038, trim)
    rod(black, pt(0.807, 0.781, -0.477), pt(0.622, 1.235, -0.46), 0.024, trim)
    rod(red, pt(0.613, 1.211, 0.284), pt(0.722, 0.725, 1.133), 0.033, trim)
    face(
      wine,
      pt(0.944, 0.69, -0.935),
      pt(0.927, 0.497, -0.342),
      pt(0.93, 0.21, -0.436),
      pt(0.951, 0.184, -0.91),
    )
    face(
      black,
      pt(0.95, 0.64, -0.916),
      pt(0.932, 0.457, -0.51),
      pt(0.94, 0.255, -0.611),
      pt(0.953, 0.206, -0.899),
    )
    face(
      scarlet,
      pt(0.944, 0.628, -0.89),
      pt(0.907, 0.635, 0.36),
      pt(0.959, 0.696, 0.954),
      pt(0.916, 0.65, 0.357),
    )
    box(black, j * 0.922, 0.69, -0.279, 0.031, 0.026, 0.175, 0, trim)
    box(carbon, j * 0.893, 0.158, 0, 0.143, 0.079, 1.91, 0, trim)
    box(scarlet, j * 0.967, 0.173, 0, 0.014, 0.019, 1.829, 0, trim)
    rod(black, pt(0.771, 0.805, 0.671), pt(1.009, 0.926, 0.638), 0.021, trim)
    box(red, j * 1.043, 0.937, 0.625, 0.206, 0.089, 0.159, -j * 0.25, trim)
    box(0xa3d4df, j * 1.046, 0.938, 0.544, 0.182, 0.06, 0.01, -j * 0.25, trim)
    // Front fascia, outer corner intakes, lamps and hood vents.
    face(black, pt(0, 0.481, 2.219), pt(0.67, 0.45, 2.219), pt(0.676, 0.194, 2.22), pt(0, 0.197, 2.22))
    face(red, pt(0, 0.48, 2.227), pt(0.65, 0.462, 2.225), pt(0.637, 0.39, 2.226), pt(0, 0.334, 2.228))
    // Deep-set grille, vanes and a body-colour splitter. Follow the
    // individual bonnet facets so the lamp recesses cannot sink into them.
    face(
      carbon,
      pt(0.33, 0.202, 2.242),
      pt(0.497, 0.416, 2.239),
      pt(0.567, 0.432, 2.239),
      pt(0.431, 0.203, 2.242),
    )
    face(
      red,
      pt(0.431, 0.203, 2.243),
      pt(0.575, 0.421, 2.242),
      pt(0.609, 0.427, 2.24),
      pt(0.482, 0.201, 2.244),
    )
    for (let k = 0; k < 3; k++) {
      box(
        0x434b51,
        j * (0.19 + 0.017 * k),
        0.222 + 0.044 * k,
        2.232,
        0.38 + 0.034 * k,
        0.012,
        0.013,
        0,
        trim,
      )
      box(
        0x434b51,
        j * (0.576 + 0.016 * k),
        0.241 + 0.05 * k,
        2.235,
        0.14 - 0.027 * k,
        0.016,
        0.015,
        0,
        trim,
      )
    }
    face(
      0x202731,
      pt(0.703, 0.227, 2.199),
      pt(0.839, 0.224, 2.084),
      pt(0.839, 0.457, 2.084),
      pt(0.719, 0.381, 2.196),
    )
    rod(red, pt(0.663, 0.198, 2.247), pt(0.866, 0.197, 2.07), 0.018, trim)
    function lamp(section, t, lift = 0) {
      const [z, w, h, k] = sections[section]
      const u = Math.min(1, (t - 0.62) / 0.198)
      const y = (h - 0.012) * (1 - u) + (k + 0.012) * u - Math.max(0, t - 0.818) * 0.082
      return pt(t * w, y + 0.01 + lift, z)
    }
    for (const i of [19, 20, 21]) {
      for (const [a, b] of [
        [0.648, 0.818],
        [0.818, 0.953],
      ])
        face(0x152331, lamp(i, a), lamp(i, b), lamp(i + 1, b), lamp(i + 1, a))
      rod(0xd4ffff, lamp(i, 0.934, 0.01), lamp(i + 1, 0.934, 0.01), 0.019, trim)
    }
    for (const [a, b] of [
      [0.66, 0.818],
      [0.818, 0.934],
    ]) {
      rod(0xc3ffff, lamp(22, a, 0.02), lamp(22, b, 0.02), 0.024, trim)
      rod(ice, lamp(20, a, 0.01), lamp(20, b, 0.01), 0.012, trim)
    }
    face(
      black,
      pt(0.311, 0.672, 1.164),
      pt(0.477, 0.666, 1.163),
      pt(0.394, 0.616, 1.542),
      pt(0.31, 0.61, 1.547),
    )
    // Back deck louvers and short floating wing.
    for (let n = 0; n < 4; n++) {
      const z = -1.451 + n * 0.126
      box(carbon, j * 0.296, 0.94 + n * 0.052, z, 0.456, 0.029, 0.072, 0, trim)
    }
    rod(carbon, pt(0.548, 0.82, -1.94), pt(0.541, 1.021, -2.061), 0.04, trim)
    box(red, 0.883 * j, 1.049, -2.018, 0.027, 0.126, 0.287, 0, trim)
    // Rear valance folds around a recessed black light panel.
    face(red, pt(0, 0.768, -2.17), pt(0.779, 0.7, -2.17), pt(0.78, 0.24, -2.17), pt(0, 0.25, -2.17))
    face(
      black,
      pt(0, 0.735, -2.179),
      pt(0.784, 0.683, -2.179),
      pt(0.74, 0.505, -2.179),
      pt(0, 0.545, -2.179),
    )
    face(
      black,
      pt(0.782, 0.684, -2.179),
      pt(0.929, 0.715, -2.002),
      pt(0.924, 0.592, -2.001),
      pt(0.739, 0.505, -2.179),
    )
    face(
      carbon,
      pt(0, 0.519, -2.18),
      pt(0.474, 0.496, -2.18),
      pt(0.705, 0.203, -2.18),
      pt(0, 0.156, -2.18),
    )
    for (const px of [0.15, 0.339, 0.503])
      box(black, j * px, 0.195, -2.116, 0.035, 0.165, 0.244, 0, trim)
    for (const r of [0.105, 0.077])
      rod(
        r > 0.09 ? silver : black,
        pt(0.625, 0.356, -2.148),
        pt(0.625, 0.356, -2.21 + (r - 0.11) * 0.27),
        r,
        trim,
      )
  }
  box(carbon, 0, 0.155, 0, 1.434, 0.167, 4.29, 0, trim)
  box(black, 0, 0.168, 2.097, 1.75, 0.064, 0.307, 0, trim)
  box(0xbd3022, 0, 0.162, 2.256, 1.38, 0.015, 0.022, 0, trim)
  box(black, 0, 0.426, 2.236, 0.155, 0.065, 0.017, 0, trim)
  box(0xffcf7e, 0, 0.431, 2.25, 0.096, 0.017, 0.019, 0, trim)
  box(black, 0, 1.039, -2.031, 1.77, 0.054, 0.174, 0, trim)
  box(scarlet, 0, 1.036, -2.126, 1.721, 0.028, 0.025, 0, trim)
  box(black, 0, 0.609, -2.187, 0.33, 0.097, 0.02, 0, trim)
  box(ivory, 0, 0.627, -2.201, 0.125, 0.025, 0.02, 0, trim)
  box(scarlet, 0, 0.598, -2.201, 0.051, 0.026, 0.02, 0, trim)
  sign('GT·1924', 0, 0.398, -2.192, 0.518, 0.17, pi, '#ffdd89', '#101e2a', body)
  const glassMesh = windows.finish(body, false)
  Object.assign(glassMesh.material, {
    transparent: true,
    opacity: 0.19,
    depthWrite: false,
    forceSinglePass: true,
  })
  cabin(trim, body)
  skin.finish(body).name = 'paint'
  combine(trim, new T.MeshPhongMaterial({ vertexColors: true, shininess: 36 }))
  trim.children[0].castShadow = trim.children[0].receiveShadow = true
}

// The +Z nose puts the left-hand steering wheel on local +X.
const seatX = 0.356
// The camera is just in front of the passenger's eyes. Keep its position
// fixed to the chassis, independent of the damped exterior chase camera.
export function passengerView(cam, x, y, z, yaw, pitch, bank, look, tilt) {
  cam.rotation.set(pitch, yaw, bank, 'YXZ')
  cam.position.set(-seatX, 1.093, -0.078).applyQuaternion(cam.quaternion)
  cam.position.x += x
  cam.position.y += y
  cam.position.z += z
  cam.rotateY(pi + clamp(look, -1.48, 1.77))
  cam.rotateX(clamp(0.018 - tilt, -0.49, 0.27))
}
function cabin(trim, body) {
  // Leave space below the dash for both pairs of knees and shoes.
  box(black, 0, 0.625, 0.736, 1.493, 0.155, 0.404, 0, trim)
  box(black, 0, 0.389, 0.872, 1.49, 0.351, 0.108, 0, trim)
  box(carbon, 0, 0.695, 0.706, 1.476, 0.061, 0.412, 0, trim)
  // Meet the lower edge of the windscreen without exposing the hood stripe.
  box(carbon, 0, 0.736, 1.001, 1.235, 0.046, 0.318, 0, trim).rotation.x = -0.249
  box(black, 0, 0.731, 0.856, 1.13, 0.012, 0.076, 0, trim)
  box(0x9eabb1, 0, 0.667, 0.501, 1.389, 0.007, 0.012, 0, trim)
  box(wine, 0, 0.655, 0.504, 1.39, 0.011, 0.012, 0, trim)
  box(carbon, -0.35, 0.602, 0.533, 0.441, 0.097, 0.015, 0, trim)
  sign('木棉 GT', -seatX, 0.698, 0.498, 0.128, 0.029, pi, '#222d38', '#ebd3a0', body)
  box(black, -0.35, 0.565, 0.522, 0.095, 0.012, 0.009, 0, trim)
  box(black, 0, 0.49, -0.735, 1.51, 0.595, 0.381, 0, trim)
  box(carbon, 0, 0.389, 0.01, 0.131, 0.287, 1.091, 0, trim)
  box(black, 0, 0.698, 0.475, 0.182, 0.17, 0.038, 0, trim).rotation.x = -0.35
  box(0x4eaec1, 0, 0.7, 0.45, 0.15, 0.1, 0.023, 0, trim).rotation.x = -0.35
  for (const s of [-1, 1]) {
    const x = s * seatX
    const vent = s * 0.647
    box(0x8896a1, vent, 0.599, 0.521, 0.122, 0.086, 0.022, 0, trim)
    box(black, vent, 0.599, 0.509, 0.113, 0.077, 0.012, 0, trim)
    for (let i = -1; i <= 1; i++)
      box(0x424c58, vent, 0.599 + i * 0.018, 0.499, 0.11, 0.005, 0.012, 0, trim)
    box(black, s * 0.724, 0.643, 0, 0.058, 0.158, 1.02, 0, trim)
    box(wine, s * 0.693, 0.665, 0, 0.01, 0.011, 1.01, 0, trim)
    box(silver, s * 0.681, 0.629, 0.21, 0.026, 0.019, 0.119, 0, trim)
    box(black, x, 0.277, -0.045, 0.515, 0.085, 0.605, 0, trim)
    box(carbon, x, 0.583, -0.326, 0.483, 0.644, 0.112, 0, trim).rotation.x = -0.23
    box(black, x, 0.97, -0.428, 0.261, 0.205, 0.121, 0, trim).rotation.x = -0.14
    for (const j of [-1, 1])
      rod(wine, [x + j * 0.222, 0.329, -0.182], [x + j * 0.201, 0.87, -0.363], 0.038, trim)
  }
  const hubY = 0.834
  rod(black, [seatX, hubY, 0.314], [seatX, 0.652, 0.61], 0.049, trim)
  const point = (i) => [
    seatX + sin((i * pi) / 10) * 0.158,
    hubY + cos((i * pi) / 10) * 0.15,
    0.324 + cos((i * pi) / 10) * 0.05,
  ]
  for (let i = 0; i < 20; i++) rod(black, point(i), point(i + 1), 0.019, trim)
  for (const i of [5, 10, 15]) rod(carbon, [seatX, hubY, 0.324], point(i), 0.023, trim)
  box(red, seatX, hubY, 0.318, 0.061, 0.064, 0.039, 0, trim)
}

function sit(body, driver, style) {
  const rig = makePerson(style)
  rig.p.name = driver ? 'driver' : 'passenger'
  body.add(rig.p)
  rig.p.position.set(driver ? seatX : -seatX, 0, -0.068)
  rig.hips.position.y = 0.42
  rig.body.rotation.x = -0.222
  rig.head.rotation.x = 0.195
  for (const [i, { arm, fore, leg, knee, shoe }] of rig.sides.entries()) {
    const side = i ? 1 : -1
    leg.rotation.set(-2.085, 0, side * 0.05)
    knee.rotation.x = 1.195
    shoe.rotation.x = 0.21
    arm.rotation.set(driver ? -0.72 : -0.13, 0, -side * 0.08)
    fore.rotation.set(driver ? -1.23 : -1.39, 0, -side * 0.13)
  }
  const sign = driver ? 1 : -1
  rod(0x242938, [sign * 0.166, 0.459, 0.115], [-sign * 0.14, 0.061, 0.132], 0.022, rig.body)
  return rig
}

function makeWheel() {
  const wheel = new T.Group()
  const rim = panels(),
    { face } = rim
  const p = (x, r, a) => [x, r * cos(a), r * sin(a)]
  const rings = [
    [-0.13, 0.243],
    [-0.13, 0.317],
    [-0.095, tyre],
    [0.082, tyre],
    [0.118, 0.324],
    [0.125, 0.266],
    [0.128, 0.235],
    [0.088, 0.224],
  ]
  const colors = [black, 0x262b32, 0x191d23, 0x34383d, black, 0xd6c8ab, 0x62656d]
  for (let i = 0; i < 32; i++) {
    const a = (tau * i) / 32,
      b = (tau * (i + 1)) / 32
    for (let k = 0; k < rings.length - 1; k++) {
      const r = rings[k],
        s = rings[k + 1]
      face(colors[k], p(...r, a), p(...s, a), p(...s, b), p(...r, b))
    }
    face(0x3a4249, p(0.085, 0, a), p(0.085, 0.23, a), p(0.085, 0.23, b))
    face(0xe45129, p(0.14, 0, a), p(0.14, 0.051, a), p(0.14, 0.051, b))
  }
  for (let k = 0; k < 5; k++) {
    const a = (k * tau) / 5
    for (const j of [-1, 1]) {
      const b = a + j * 0.24
      face(
        silver,
        p(0.126, 0.043, a - 0.38),
        p(0.123, 0.249, b - 0.066),
        p(0.123, 0.249, b + 0.066),
        p(0.125, 0.043, a + 0.38),
      )
    }
  }
  rim.finish(wheel)
  return wheel
}

function build() {
  const root = new T.Group(),
    body = group(root)
  bodywork(body)
  const lamp = panels()
  for (const j of [-1, 1]) {
    const pt = (x, y) => [j * x, y, -2.201]
    lamp.face(0xff3032, pt(0.181, 0.694), pt(0.754, 0.655), pt(0.74, 0.604), pt(0.177, 0.651))
    lamp.face(0xff4225, pt(0.69, 0.618), pt(0.744, 0.62), pt(0.617, 0.549), pt(0.452, 0.572))
    lamp.face(0xff9287, pt(0.244, 0.614), pt(0.492, 0.591), pt(0.453, 0.574), pt(0.239, 0.592))
  }
  lamp.finish(body, false).name = 'tail'
  const wheels = group(root),
    wheel = makeWheel()
  for (const a of [-1, 1])
    for (const j of [-1, 1]) {
      const hub = group(wheels, j * 0.852, tyre, a * axle)
      hub.scale.x = j
      hub.add(wheel.clone())
    }
  wheels.name = 'wheels'
  const jets = group(body)
  jets.name = 'jets'
  const core = new T.MeshBasicMaterial({ color: 0xf6fbff })
  const outer = new T.MeshBasicMaterial({
    color: 0x1cbfff,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  })
  const glow = paintedTexture(96, 96, (g) => {
    const brush = g.createRadialGradient(48, 48, 0, 48, 48, 48)
    brush.addColorStop(0, '#ffffff')
    brush.addColorStop(0.28, '#48e1ffbd')
    brush.addColorStop(1, '#008cff00')
    g.fillStyle = brush
    g.fillRect(0, 0, 96, 96)
  })
  const flare = new T.SpriteMaterial({
    map: glow,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  for (const j of [-1, 1]) {
    const nozzle = group(jets, j * 0.625, 0.356, -2.225)
    for (const [m, r, l] of [
      [outer, 0.115, 1.67],
      [core, 0.08, 0.94],
    ]) {
      const part = new T.Mesh(new T.ConeGeometry(r, l, 10), m)
      part.rotation.x = -pi / 2
      part.position.z = -l / 2
      nozzle.add(part)
    }
    const light = new T.Sprite(flare)
    light.scale.setScalar(0.94)
    light.position.z = -0.31
    nozzle.add(light)
  }
  const footprint = new T.Mesh(
    new T.PlaneGeometry(2.58, 5.39),
    new T.MeshBasicMaterial({
      map: glow,
      color: 0x1c131d,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  )
  footprint.rotation.x = -pi / 2
  footprint.position.y = 0.026
  root.add(footprint)
  return root
}

export function seatsFor(body) {
  // Template geometry is shared, but each occupied seat owns its skeleton.
  const occupants = []
  function seat(i, look) {
    let rig = occupants[i]
    if (look == null) {
      if (rig) rig.p.visible = false
      return
    }
    if (!rig) rig = occupants[i] = sit(body, i === 0, lookFor(look).style)
    rig.p.visible = true
    if (rig.look !== look) {
      rig.setStyle(lookFor(look).style)
      rig.look = look
    }
  }
  return {
    seat(driver, passenger) {
      seat(0, driver)
      seat(1, passenger)
    },
    remove() {
      for (const rig of occupants) rig?.skeleton.dispose()
    },
    steer(steer, slip, speed) {
      for (const [i, rig] of occupants.entries()) {
        if (!rig?.p.visible) continue
        rig.head.rotation.y = i ? -0.075 : 0.26 * steer - 0.5 * slip
        rig.body.rotation.z = clamp((steer + slip) * speed * 0.002, -0.075, 0.075)
      }
    },
  }
}
export { panels, cabin, makeWheel }

let template
export function makeGT() {
  template ??= build()
  const root = template.clone(),
    body = root.children[0]
  const tail = root.getObjectByName('tail'),
    jets = root.getObjectByName('jets')
  const wheels = root.getObjectByName('wheels').children
  tail.material = tail.material.clone()
  root.visible = false
  scene.add(root)
  const crew = seatsFor(body)
  let wheelAngle = 0
  return {
    root,
    body,
    wheels,
    jets,
    crew: crew.seat,
    remove() {
      root.removeFromParent()
      crew.remove()
      tail.material.dispose()
    },
    pose(x, y, z, yaw, pitch, bank, speed, steer, slip, brake, power, time, dt) {
      root.position.set(x, y + 0.014, z)
      root.rotation.set(pitch, yaw, bank, 'YXZ')
      wheelAngle = (wheelAngle + (speed * dt) / tyre) % tau
      for (const w of wheels) {
        if (w.position.z > 0) w.rotation.y = clamp(steer * 0.39 - slip * 1.12, -0.57, 0.57)
        w.children[0].rotation.x = wheelAngle
      }
      body.rotation.z = -clamp((steer + slip) * speed * 0.0019, -0.057, 0.057)
      body.rotation.x = clamp(brake ? speed * 0.002 : power ? -0.026 : 0, -0.038, 0.046)
      crew.steer(steer, slip, speed)
      tail.material.color.setRGB(brake ? 3.3 : 1, brake ? 6.8 : 0.74, brake ? 3.7 : 0.71)
      jets.visible = power > 0
      if (jets.visible)
        for (const [i, j] of jets.children.entries())
          j.scale.z = power * (1 + sin(time * 41 + i * 2) * 0.11 + cos(time * 29) * 0.066)
    },
  }
}
