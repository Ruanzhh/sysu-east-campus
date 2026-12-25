import * as T from 'three'
import { animatePerson, makePerson } from './people.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const { sin, cos, PI, abs, max } = Math
const V = (...v) => new T.Vector3(...v)
const black = 0x100e16,
  red = 0x7c1520,
  skin = 0xbba69b,
  ivory = 0xe6d8b6,
  green = 0x294039,
  brass = 0xba975d
const cloth = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide })
const glow = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
function joint(p, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  p.add(g)
  return g
}
function part(p, geo, c, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, c < 0 ? glow : cloth)
  m.position.set(x, y, z)
  m.tint = new T.Color(abs(c))
  p.add(m)
  return m
}
function oval(p, c, x, y, z, a, b, d) {
  const m = part(p, new T.SphereGeometry(1, 12, 9), c, x, y, z)
  m.scale.set(a, b, d)
  return m
}
function box(p, c, x, y, z, a, b, d) {
  return part(p, new T.BoxGeometry(a, b, d), c, x, y, z)
}
function rod(p, c, a, b, r, s = r) {
  const A = V(...a),
    B = V(...b),
    mid = A.clone().lerp(B, 0.5)
  const m = part(p, new T.CylinderGeometry(s, r, A.distanceTo(B), 7), c, ...mid)
  m.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize())
  return m
}
// Uneven stitched fabric rings. A jagged edge is baked into the last row.
function fabric(p, c, rows, tear = 0) {
  const pts = [],
    ids = [],
    n = 40
  rows.forEach(([y, w, d], j) => {
    for (let i = 0; i < n; i++) {
      const a = (2 * PI * i) / n,
        r = 1 + 0.041 * cos(12 * a)
      pts.push(
        w * r * sin(a),
        y + (j === rows.length - 1 ? tear * (0.5 + 0.5 * sin(i * 42.1)) : 0),
        d * r * cos(a),
      )
      if (j) {
        const k = j * n + i,
          l = j * n + ((i + 1) % n)
        ids.push(k, l, k - n, l, l - n, k - n)
      }
    }
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setIndex(ids)
  part(p, g, c)
}
// Bake all rigid details on a joint together, including teeth, hair and keys.
function bake(p) {
  for (const child of [...p.children]) if (child.isGroup) bake(child)
  for (const mat of [cloth, glow]) {
    const pieces = p.children.filter((m) => m.tint && m.material === mat)
    if (!pieces.length) continue
    const chunks = pieces.map((m) => {
      m.updateMatrix()
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry
      g.applyMatrix4(m.matrix)
      g.deleteAttribute('uv')
      g.computeVertexNormals()
      const n = g.attributes.position.count,
        colors = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) m.tint.toArray(colors, i * 3)
      g.setAttribute('color', new T.BufferAttribute(colors, 3))
      p.remove(m)
      return g
    })
    p.add(new T.Mesh(mergeGeometries(chunks), mat))
  }
}
function teeth(p, w, h) {
  for (let i = -6; i <= 6; i++)
    for (const s of [-1, 1]) {
      const x = (i * w) / 7,
        y = s * h * (1 - (i / 7) ** 2) ** 0.5
      rod(p, ivory, [x, y, 0.008], [x * 0.87, y * (0.36 + 0.28 * cos(i * 8 + s)), 0.014], w / 14, 0.001)
    }
}
// Only the head is needed for the camera scare. Player geometry uses one rigid
// bone per vertex and contiguous triangles per bone. Keep the shared skin untouched.
const heads = new WeakMap()
function copiedHead(rig) {
  const model = rig.p.children.find((o) => o.isSkinnedMesh)
  const source = model.geometry
  if (!heads.has(source)) {
    const bone = rig.bones.indexOf(rig.head)
    const joints = source.attributes.skinIndex
    let first = 0
    while (first < joints.count && joints.getX(first) !== bone) first++
    let end = first
    while (end < joints.count && joints.getX(end) === bone) end++
    const face = new T.BufferGeometry()
    for (const name of ['position', 'normal', 'color']) {
      const attr = source.attributes[name]
      face.setAttribute(name, new T.BufferAttribute(attr.array.slice(first * 3, end * 3), 3))
    }
    face.applyMatrix4(rig.skeleton.boneInverses[bone])
    heads.set(source, face)
  }
  const face = new T.Mesh(heads.get(source), model.material)
  for (const child of rig.head.children) face.add(child.clone())
  return face
}
function copy(style) {
  const r = makePerson(style)
  const grin = joint(r.head, 0, 0.065, 0.137),
    eyes = joint(r.head, 0, 0.14, 0.134)
  for (const s of [-1, 1]) {
    oval(eyes, black, s * 0.047, 0, 0, 0.038, 0.026, 0.009)
    oval(eyes, -0xffbb92, s * 0.047, 0, 0.009, 0.004, 0.004, 0.003)
    for (let i = 0; i < 5; i++)
      rod(
        grin,
        red,
        [s * 0.053, 0.008, 0],
        [s * (0.096 + i * 0.005), 0.036 + i * 0.004, -0.049],
        0.011,
        0.001,
      )
  }
  oval(grin, red, 0, 0, 0, 0.093, 0.045, 0.012)
  oval(grin, black, 0, 0, 0.005, 0.087, 0.038, 0.013)
  const row = joint(grin, 0, 0, 0.011)
  teeth(row, 0.083, 0.037)
  bake(grin)
  bake(eyes)
  const throat = joint(r.body, 0, 0.49, 0)
  oval(throat, skin, 0, 0.25, 0, 0.062, 0.31, 0.061)
  bake(throat)
  const height = r.head.position.y
  return {
    root: r.p,
    rig: r,
    face: () => copiedHead(r),
    pose(t, speed, attack, m) {
      const greeting = m === 0 && t % 8 < 1.4 ? { kind: 'wave', progress: (t % 8) / 1.4 } : null
      animatePerson(r, t * (speed > 1 ? 12 : 6), speed * 2.5, greeting, t)
      const k = m * m
      r.head.position.y = height + 0.46 * k
      throat.visible = grin.visible = eyes.visible = m > 0
      throat.scale.y = k
      grin.scale.set(m, m * (1 + attack * 0.54), 1)
      eyes.scale.setScalar(k)
      r.head.rotation.z += m * (-0.68 + 0.1 * sin(8 * t))
      r.head.rotation.x -= attack * 0.45
      r.body.rotation.x += k * 0.18 + attack * 0.57
      for (const [i, l] of r.sides.entries()) {
        l.arm.rotation.z += (2 * i - 1) * k * (0.49 + 0.17 * sin(4 * t + i))
        l.arm.rotation.x -= attack * 1.4
        l.fore.scale.y = 1 + 0.52 * k
      }
    },
  }
}
export function figure(kind, style = 7) {
  if (kind === 3) return copy(style)
  const girl = kind === 0,
    crawl = kind === 1
  const root = new T.Group(),
    pelvis = joint(root),
    body = joint(pelvis)
  const W = girl ? 0.21 : crawl ? 0.255 : 0.47,
    H = girl ? 0.64 : crawl ? 0.72 : 0.95
  const suit = girl ? 0xcac4b6 : crawl ? 0x293750 : green
  fabric(
    body,
    suit,
    [
      [H, 0.13, 0.11],
      [H - 0.12, W, W * 0.63],
      [H * 0.4, W * 0.82, W * 0.58],
      [0, W * 0.87, W * 0.58],
      [-0.16, W * 0.98, W * 0.66],
    ],
    0.055,
  )
  const neck = joint(body, 0, H - 0.05, 0)
  const head = joint(neck, 0, girl ? 0.39 : crawl ? 0.12 : 0.22, 0)
  oval(neck, skin, 0, 0.13, 0, 0.078, girl ? 0.27 : 0.16, 0.08)
  const jaw = joint(head, 0, 0, 0.165)
  const hair = joint(head),
    keys = joint(pelvis, 0.36, 0.05, 0.21)
  const lamp = joint(root)
  const eye = joint(head, 0, 0.018, 0.195)
  if (girl) {
    fabric(
      pelvis,
      0xbeb9ae,
      [
        [0.14, 0.16, 0.117],
        [-0.12, 0.24, 0.18],
        [-0.64, 0.31, 0.25],
        [-1.07, 0.42, 0.34],
      ],
      0.21,
    )
    for (let i = 0; i < 28; i++) {
      const a = (2 * PI * i) / 28,
        y = 0.42 + 0.51 * sin(i * 13) ** 2
      rod(
        pelvis,
        i % 3 ? 0x681e20 : 0x40171c,
        [0.415 * sin(a), -1 + 0.09 * sin(i * 22), 0.34 * cos(a)],
        [(0.18 + y * 0.23) * sin(a), -y, (0.138 + y * 0.208) * cos(a)],
        0.039,
        0.003,
      )
    }
    for (let i = 0; i < 9; i++)
      rod(
        body,
        red,
        [0.02 * i - 0.1, 0.53, 0.14],
        [i * 0.019 - 0.13, 0.45 - 0.43 * sin(i * 4) ** 2, 0.122],
        0.018,
        0.002,
      )
    // A cracked porcelain mask. The eyes stay fixed while the lower half stretches.
    oval(head, 0xbab7a7, 0, 0.028, 0, 0.147, 0.212, 0.15)
    for (const side of [-1, 1]) {
      const x = side * 0.062, y = side > 0 ? 0.045 : 0.026
      const socket = joint(head, x, y, 0.137)
      socket.rotation.z = side * 0.25
      oval(socket, 0x492531, 0, 0, 0, 0.061, 0.046, 0.019)
      oval(socket, 0x090810, 0, 0, 0.01, 0.055, 0.038, 0.018)
      oval(socket, -0xffe1b9, -side * 0.01, 0.002, 0.027, 0.009, 0.011, 0.004)
      oval(socket, black, -side * 0.01, 0.002, 0.031, 0.003, 0.008, 0.002)
      for (let i = 0; i < 3; i++) {
        const u = x + side * (i - 1) * 0.017
        rod(head, i === 1 ? 0x271823 : 0x601d26, [u, y - 0.022, 0.15],
          [u + side * 0.01, -0.046 - i * 0.023, 0.128 - i * 0.012], 0.007, 0.001)
      }
    }
    const crack = [[0.064,0.078,0.133],[0.018,0.114,0.15],[0.028,0.136,0.129],
      [-0.019,0.158,0.118],[-0.028,0.196,0.091]]
    for (let i = 1; i < crack.length; i++)
      rod(head, 0x362e36, crack[i-1], crack[i], 0.0035, 0.0016)
    // Anchor the top lip just beneath the eyes as the jaw opens.
    jaw.position.set(0.004, -0.014, 0.127)
    jaw.rotation.z = 0.12
    oval(jaw, 0x591421, 0, -0.092, 0, 0.066, 0.105, 0.036)
    oval(jaw, 0x07050a, 0, -0.093, 0.012, 0.055, 0.096, 0.031)
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.0105, bend = x * x * 15
      for (const side of [-1, 1]) {
        const y = -0.092 + side * (0.083 - bend)
        rod(jaw, 0xcab799, [x, y, 0.031], [x * 0.88, y - side * (0.015 + 0.012 * sin(i*7+side)**2), 0.043], 0.005, 0.001)
      }
    }
    for (let i = 0; i < 6; i++)
      rod(hair, black, [-0.12 + i*0.018, 0.174, 0.132],
        [-0.144 + i*0.016, -0.17 - 0.07*sin(i*12), 0.18], 0.009, 0.001)
    oval(hair, black, 0, 0.114, -0.036, 0.186, 0.18, 0.185)
    for (let i = 0; i < 34; i++) {
      const a = 1.07 + i * 0.139,
        x = 0.169 * sin(a),
        z = 0.17 * cos(a),
        y = 0.49 + 0.55 * sin(i * 14) ** 2
      const tip = [x - 0.56 * y, -y, z - 0.11 + 0.048 * cos(i * 7)]
      rod(hair, i % 4 ? black : 0x241b23, [x, 0.17, z], [x - 0.12, -0.22, z + 0.018], 0.042, 0.031)
      rod(hair, black, [x - 0.12, -0.22, z + 0.018], tip, 0.032, 0.002)
    }
  } else if (crawl) {
    oval(head, skin, 0, 0.03, 0, 0.178, 0.214, 0.167)
    oval(head, black, 0, 0.164, -0.025, 0.202, 0.135, 0.19)
    for (let i = -6; i <= 6; i++)
      rod(
        head,
        black,
        [i * 0.026, 0.2, 0.08],
        [i * 0.024, 0.075 + 0.035 * sin(i * 41), 0.169],
        0.04,
        0.002,
      )
    for (const s of [-1, 1]) {
      oval(head, black, s * 0.077, 0.047, 0.146, 0.068, 0.042, 0.023)
      oval(head, -0xff662e, s * 0.075, 0.047, 0.168, 0.031, 0.006, 0.005)
      rod(body, ivory, [s * 0.157, 0.622, 0.138], [s * 0.134, 0.072, 0.117], 0.019)
      box(body, black, s * 0.161, 0.405, 0.137, 0.063, 0.575, 0.042)
    }
    box(body, 0x421622, 0, 0.325, -0.214, 0.45, 0.57, 0.26)
    box(body, 0x813331, 0, 0.24, -0.36, 0.38, 0.22, 0.064)
    box(body, brass, 0, 0.3, -0.4, 0.092, 0.046, 0.02)
    oval(jaw, red, 0, -0.143, 0, 0.15, 0.219, 0.066)
    oval(jaw, black, 0, -0.143, 0.026, 0.133, 0.204, 0.062)
    for (const s of [-1, 1])
      for (let i = 0; i < 10; i++) {
        const y = i * 0.036 - 0.303,
          x = 0.118 * s * Math.sqrt(1 - ((y + 0.143) / 0.2) ** 2)
        rod(jaw, ivory, [x, y, 0.072], [x * 0.47, y + 0.018 * sin(i * 9), 0.103], 0.016, 0.001)
      }
  } else {
    oval(head, 0x988b77, 0, 0, 0, 0.209, 0.292, 0.2)
    oval(head, green, 0, 0.239, -0.02, 0.284, 0.102, 0.255)
    box(head, black, 0, 0.189, 0.151, 0.454, 0.047, 0.267)
    box(head, brass, 0, 0.254, 0.235, 0.058, 0.054, 0.02)
    oval(eye, red, 0, -0.03, 0, 0.064, 0.211, 0.032)
    oval(eye, -0xff6719, 0, 0, 0.028, 0.051, 0.098, 0.029)
    oval(eye, black, 0, 0, 0.056, 0.011, 0.077, 0.008)
    for (let i = 0; i < 5; i++) oval(body, brass, 0, 0.073 + i * 0.156, 0.291, 0.017, 0.017, 0.013)
    for (const s of [-1, 1]) {
      box(body, brass, s * 0.33, 0.852, 0, 0.25, 0.03, 0.17)
      box(body, 0x162b28, s * 0.206, 0.5, 0.251, 0.202, 0.194, 0.038)
      rod(body, black, [s * 0.2, 0.814, 0.227], [0, 0.555, 0.296], 0.045, 0.014)
    }
    box(body, 0xbfaa7d, -0.21, 0.62, 0.275, 0.158, 0.052, 0.012)
    box(body, black, 0, 0.053, 0, 0.863, 0.086, 0.595)
    box(body, brass, 0, 0.05, 0.31, 0.137, 0.09, 0.028)
    for (let i = 0; i < 6; i++) {
      const x = 0.043 * i,
        y = -0.16 - 0.088 * sin(i) ** 2
      rod(keys, brass, [0, 0, 0], [x, y, 0.1], 0.012)
      box(keys, brass, x + 0.018, y, 0.1, 0.051, 0.04, 0.025)
    }
    box(lamp, black, 0, 0, 0.075, 0.153, 0.15, 0.34)
    oval(lamp, brass, 0, 0, 0.24, 0.119, 0.119, 0.069)
    oval(lamp, -0xffcc80, 0, 0, 0.271, 0.106, 0.106, 0.06)
    const light = new T.SpotLight(0xffbd71, 13, 8, 0.32, 0.55, 1.4)
    light.position.z = 0.38
    light.target = joint(lamp, 0, 0, 3)
    lamp.add(light)
    const cone = new T.Mesh(
      new T.ConeGeometry(1, 3.4, 24, 1, true),
      new T.MeshBasicMaterial({ color: 0xffb96c, transparent: true, opacity: 0.067, depthWrite: false }),
    )
    cone.rotation.x = -PI / 2
    cone.position.z = 1.96
    lamp.add(cone)
    lamp.lens = light
    lamp.beam = cone
  }
  const arms = [],
    legs = []
  function limb(s, arm) {
    const upper = joint(root),
      lower = joint(root),
      end = joint(root)
    const w = (girl ? 0.044 : crawl ? 0.064 : 0.112) * (arm ? 1 : 1.27)
    for (const [i, b] of [upper, lower].entries()) {
      const c = i && arm && kind !== 2 ? skin : !arm && kind === 2 ? 0x182326 : suit
      rod(b, c, [0, 0, 0], [0, 1, 0], w * (i ? 1 : 1.36), w * 0.78)
      oval(b, c, 0, 0, 0, w * 1.03, 0.115, w * 1.03)
      if (crawl) rod(b, i && arm ? red : ivory, [s * w, 0.04, 0], [s * w * 0.74, 0.97, 0], 0.013)
    }
    if (arm) {
      oval(end, skin, 0, -0.043, 0, w, w * 1.36, w * 0.8)
      for (let i = -2; i <= 2; i++) {
        const x = i * w * 0.41
        rod(end, skin, [x, -0.05, 0], [x * 1.7, -0.17, 0.042], 0.015, 0.012)
        rod(end, red, [x * 1.7, -0.17, 0.042], [x * 2, -0.235 - 0.065 * cos(i), 0.12], 0.013, 0.001)
      }
      if (kind === 2 && s < 0) {
        box(end, 0x491722, 0, -0.04, 0.057, 0.347, 0.457, 0.096)
        box(end, ivory, 0, 0.038, 0.111, 0.211, 0.082, 0.01)
        for (let i = 0; i < 3; i++) box(end, red, -0.067 + 0.068 * i, 0.038, 0.12, 0.032, 0.049, 0.01)
      }
    } else oval(end, black, 0, -0.044, 0.068, w * 1.13, 0.091, 0.205)
    const axis = V(0, 1, 0)
    function fit(obj, a, b) {
      const v = b.clone().sub(a)
      obj.position.copy(a)
      obj.scale.y = v.length()
      obj.quaternion.setFromUnitVectors(axis, v.normalize())
    }
    return (a, b, pole, length) => {
      const axis = b.clone().sub(a).normalize()
      pole.addScaledVector(axis, -pole.dot(axis)).normalize()
      const mid = a
        .clone()
        .lerp(b, 0.5)
        .addScaledVector(pole, Math.sqrt(max(0.001, length ** 2 - a.distanceToSquared(b) / 4)))
      fit(upper, a, mid)
      fit(lower, mid, b)
      end.position.copy(b)
      if (arm && crawl) end.rotation.x = -1.13
      return end
    }
  }
  for (const s of [-1, 1]) {
    arms.push(limb(s, true))
    legs.push(limb(s, false))
  }
  bake(root)
  let crouch = 0,
    lastTime
  return {
    root,
    resetPose() {
      crouch = 0
      lastTime = undefined
    },
    face: () => head.clone(),
    lamp: lamp.lens ? lamp : null,
    pose(t, speed, attack) {
      // A sprinting latecomer stays on all fours when it stops to strike.
      const run = speed / 2
      const target = speed === 0 ? crouch : run ** 3
      const dt = lastTime == null || t < lastTime ? 1 : t - lastTime
      lastTime = t
      crouch += (target - crouch) * (1 - Math.exp(-13 * dt))
      const low = crawl ? max(crouch, attack) : 0
      const phase = t * (girl ? 2.4 + speed * 1.7 : crawl ? 4 + run * 7 : 3.55 + run * 2.8)
      const gait = Math.min(1, speed)
      const y =
        (girl ? 1.09 : crawl ? 0.93 - 0.31 * low : 1.28) +
        0.023 * sin(2 * t) +
        gait * 0.042 * cos(2 * phase) +
        attack * 0.13
      pelvis.position.set(0.045 * gait * sin(phase), y, attack * 0.74)
      body.rotation.x =
        (girl ? 0.068 : crawl ? 0.45 + low * 0.96 : 0.083) + attack * (crawl ? 0.12 : 0.5)
      body.rotation.z = 0.035 * sin(phase)
      neck.rotation.z = girl ? 0.46 + 0.09 * sin(2 * t) : 0
      head.rotation.z = girl
        ? 0.52 + 0.22 * sin(t * 2.3) - attack * 0.6
        : crawl
          ? 0.17 * sin(phase)
          : 0.08 * cos(t)
      head.rotation.x = -body.rotation.x * 0.93 + 0.08 * cos(3 * t)
      head.rotation.y = 0.28 * sin(1.6 * t)
      hair.rotation.z = -0.14 + run * 0.12 * sin(phase)
      jaw.scale.y = girl ? 0.78 + 0.08 * sin(t * 3) + attack * 0.54 : 0.69 + 0.1 * sin(t * 6) + run * 0.26 + attack * 0.34
      keys.rotation.x = 0.45 * gait * sin(phase)
      eye.scale.x = 0.68 + 0.22 * cos(t * 3) + 0.9 * attack
      body.updateMatrix()
      pelvis.updateMatrix()
      for (const [i, s] of [-1, 1].entries()) {
        const stride = sin(phase) * s * gait,
          lift = max(0, s * cos(phase)) * gait
        const ankle = V(s * W * 0.66, 0.13 + 0.22 * lift, 0.32 * stride - 0.41 * low)
        legs[i](
          V(s * W * 0.47, y, attack * 0.74),
          ankle,
          V(s * 0.37, 0, 1),
          girl ? 0.51 : crawl ? 0.44 : 0.615,
        )
        const shoulder = V(s * W * 0.91, H - 0.13, 0)
          .applyMatrix4(body.matrix)
          .applyMatrix4(pelvis.matrix)
        const wrist = girl
          ? V(s * (0.33 + 0.07 * sin(phase)), 0.44 + 0.075 * s * sin(phase), -0.18 * stride)
          : crawl
            ? V(
                s * (0.48 + 0.12 * low),
                0.33 - 0.23 * low + 0.29 * (gait ? max(0, -s * cos(phase)) : 0),
                0.37 + low * 0.6 - 0.35 * stride,
              )
            : V(s * 0.62, s > 0 ? 1.59 : 1.25, (s > 0 ? 0.67 : 0.39) - 0.18 * stride)
        wrist.lerp(V(s * 0.39, y + 0.29, 1.94), attack)
        const hand = arms[i](shoulder, wrist, V(s * 0.63, 0, -1), girl ? 0.617 : crawl ? 0.59 : 0.572)
        if (kind === 2 && s > 0) {
          lamp.position.copy(hand.position)
          lamp.rotation.set(0.32 + 0.12 * cos(t * 1.3) - attack * 0.27, 0.58 * sin(t * 1.6), 0, 'YXZ')
          lamp.lens.color.setHex(speed === 2 || attack > 0.3 ? 0xff1609 : 0xffc786)
          lamp.beam.material.color.copy(lamp.lens.color)
        }
      }
    },
  }
}
