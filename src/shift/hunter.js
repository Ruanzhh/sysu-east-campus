import { makePerson, animatePerson } from '../people.js'
import { lookFor } from '../looks.js'
import { colors } from '../room-protocol.js'
import { dorm, gym } from './wings.js'
import { T } from '../engine.js'
import { paint } from './art.js'

export function contactShadow() {
  const image = paint(96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 1, 48, 48, 48)
    g.addColorStop(0, '#08050af0')
    g.addColorStop(1, '#07030900')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
  })
  const m = new T.Mesh(
    new T.PlaneGeometry(1.65, 1.48),
    new T.MeshBasicMaterial({ map: image, transparent: true, depthWrite: false }),
  )
  m.rotation.x = -Math.PI / 2
  return m
}

// Independent rigs. The listening horn tips toward a sound, the drifting weed
// folds its fronds, and the bound reader stops mid-stride under someone's gaze.
export function apparition(level) {
  const root = new T.Group(),
    shadow = contactShadow()
  root.add(shadow)
  shadow.position.y = level === 1 ? 0.134 : 0.014
  const box = new T.BoxGeometry(),
    oval = new T.SphereGeometry(1, 15, 10)
  const mats = new Map()
  function group(parent, x, y, z) {
    const node = new T.Group()
    parent.add(node)
    node.position.set(x, y, z)
    return node
  }
  function piece(parent, g, x, y, z, w, h, d, color, glow = false) {
    const id = color + (glow ? 0x1000000 : 0)
    if (!mats.has(id))
      mats.set(id, glow ? new T.MeshBasicMaterial({ color }) : new T.MeshLambertMaterial({ color }))
    const node = new T.Mesh(g, mats.get(id))
    parent.add(node)
    node.position.set(x, y, z)
    node.scale.set(w, h, d)
    node.castShadow = !glow
    return node
  }
  const dark = 0x141218,
    bone = 0x776756,
    brown = 0x413331
  const ring = new T.TorusGeometry(1, 0.052, 5, 24)
  const taper = new T.CylinderGeometry(0.49, 1, 1, 9)
  function cord(parent, points, r, color) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    return piece(parent, new T.TubeGeometry(curve, 16, r, 5), 0, 0, 0, 1, 1, 1, color)
  }
  if (level === 1) {
    // A mat of roots curls in around a broken inspection lamp. Its probes
    // unfurl first, before the whole cluster rises out of the water.
    const bell = group(root, 0, 0.83, 0)
    piece(bell, oval, 0, 0, 0, 0.31, 0.52, 0.335, 0x0d2b28)
    const lens = group(bell, 0, 0.099, -0.214)
    lens.rotation.z = -0.52
    piece(lens, box, 0, 0, 0, 0.43, 0.25, 0.217, 0x153938)
    piece(lens, box, 0, 0, -0.119, 0.397, 0.188, 0.033, 0x577269)
    const tube = piece(lens, box, 0, 0, -0.141, 0.37, 0.14, 0.022, 0xabffdc, true)
    for (let j = -2; j <= 2; j++) piece(lens, box, j * 0.074, 0, -0.16, 0.013, 0.157, 0.018, 0x23342d)
    const fronds = []
    for (let j = 0; j < 11; j++) {
      const angle = (j * 2 * Math.PI) / 11
      const node = group(bell, 0, 0, 0)
      node.rotation.y = -angle
      const len = 0.7 + 0.26 * Math.cos(j * 2.2)
      cord(
        node,
        [
          [0.14, -0.28, 0],
          [0.27, 0.04, -0.035],
          [0.15, 0.36, 0],
          [0.39, len * 0.69, 0.034],
          [0.31, len, 0.13],
        ],
        0.022,
        j % 2 ? 0x145649 : 0x10342c,
      )
      piece(node, oval, 0.31, len, 0.13, 0.024, 0.054, 0.022, 0x6fa896, true)
      const chain = []
      let tip = group(node, 0.193, -0.117, 0)
      for (let k = 0; k < 6; k++) {
        const size = 0.063 - k * 0.009
        tip = group(tip, 0, k ? -0.198 : 0, 0)
        const limb = piece(tip, taper, 0, -0.101, 0, size, 0.234, size, k % 2 ? 0x10453c : 0x152b27)
        limb.rotation.z = Math.PI
        if (k === 2) piece(tip, oval, 0, -0.116, 0, 0.028, 0.044, 0.057, 0x49b88f, true)
        chain.push(tip)
      }
      piece(tip, oval, 0, -0.241, 0, 0.017, 0.065, 0.017, 0x7af9ca, true)
      fronds.push({ node, chain })
    }
    return {
      root,
      pose(h, t) {
        const raise = h.attack || 0,
          reach = h.mode === 'hunt' ? 1 : 0
        bell.position.y = 0.79 + 0.071 * Math.sin(t * 2.3) + 0.142 * reach + 0.4 * raise
        bell.rotation.z = 0.19 * Math.sin(t * 1.43)
        bell.rotation.x = 0.16 * reach + 0.52 * raise ** 3
        tube.material.color.setHex(raise > 0.1 ? 0xffb971 : 0x80ffe1)
        fronds.forEach(({ node, chain }, j) => {
          node.rotation.z = 0.15 * Math.sin(t * 2 + j) - raise * 0.62
          chain.forEach((n, k) => {
            n.rotation.z =
              0.087 + 0.29 * Math.sin(t * 4.2 + j - k * 0.85) + (k === 0 ? 0.46 + 0.51 * raise : -0.08)
            n.rotation.x = 0.2 * Math.sin(t * 2 + j + k * 0.7)
          })
        })
      },
    }
  }
  const reader = level === 2
  const trunk = group(root, 0, 1.11, 0),
    chest = group(trunk, 0, 0.55, 0)
  // Folded coat, uneven torn hem, with a faded vertical strip of student numbers.
  const cloth = new T.CylinderGeometry(0.27, 0.317, 1.08, 36, 10, true)
  const pos = cloth.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const t = ((i % 37) / 36) * Math.PI * 2,
      k = Math.floor(i / 37) / 10
    const fold = 1 + 0.071 * Math.cos(t * 9) - 0.25 * Math.sin(k * Math.PI)
    pos.setXYZ(
      i,
      pos.getX(i) * fold,
      pos.getY(i) - k ** 7 * (0.15 * Math.sin(t * 4) + 0.076 * Math.cos(t * 7)),
      pos.getZ(i) * fold * 0.754 + 0.18 * k * k,
    )
  }
  cloth.computeVertexNormals()
  const coat = piece(chest, cloth, 0, -0.464, 0, 1, 1, 1, reader ? 0x272023 : 0x232321)
  coat.material.side = T.DoubleSide
  piece(chest, oval, 0, 0.02, 0, 0.306, 0.11, 0.15, reader ? 0x2c2727 : 0x1f2022)
  const strip = paint(128, 512, (c) => {
    c.fillStyle = reader ? '#a79a7d' : '#796343'
    c.fillRect(0, 0, 128, 512)
    c.fillStyle = '#32281f'
    c.font = 'bold 51px serif'
    c.fillText(reader ? '借阅' : '点名', 9, 59)
    c.font = '23px monospace'
    for (let i = 0; i < 13; i++) {
      c.fillRect(5, 76 + i * 32, 118, 2)
      c.fillText('2024' + (614 + i), 12, 101 + i * 32)
    }
    c.fillStyle = '#802a1b'
    c.fillRect(7, 376, 113, 11)
  })
  const slip = piece(chest, box, reader ? -0.13 : 0.144, -0.17, -0.19, 0.088, 0.364, 0.009, 0xddd3b1)
  slip.material.map = strip
  slip.rotation.z = reader ? 0.21 : -0.18
  piece(chest, oval, 0, 0.283, 0.047, 0.076, 0.315, 0.091, 0x41332c)
  const head = group(chest, 0, 0.427, -0.094)
  const paper = []
  if (reader) {
    // A blank mask swaddled in lending slips, pages folding over its shoulders.
    piece(head, oval, 0, 0.047, 0, 0.169, 0.263, 0.18, 0x766857)
    for (let j = 0; j < 6; j++) {
      const y = 0.191 - j * 0.074,
        k = 1 - (j - 2) ** 2 * 0.041
      const wrap = piece(
        head,
        new T.CylinderGeometry(0.164, 0.172, 0.084, 18, 1, true),
        0,
        y,
        -0.027,
        k,
        1,
        k * 1.12,
        j % 2 ? 0x93816d : 0xb0a085,
      )
      wrap.rotation.z = 0.06 + j * 0.026
      wrap.rotation.x = 0.031
    }
    piece(head, box, 0.053, 0.026, -0.222, 0.022, 0.242, 0.015, 0x391716)
    piece(head, box, 0.039, 0.057, -0.228, 0.059, 0.112, 0.01, 0x751c15)
    const pageInk = paint(96, 512, (c) => {
      c.fillStyle = '#c4b18a'
      c.fillRect(0, 0, 96, 512)
      c.fillStyle = '#493627'
      c.fillRect(12, 10, 73, 4)
      for (let i = 0; i < 25; i++) c.fillRect(11, 63 + i * 17, 58 + 14 * Math.sin(i), 2)
      c.fillStyle = '#742816'
      c.fillRect(45, 24, 39, 25)
    })
    const leaf = new T.PlaneGeometry(0.134, 0.88, 2, 10)
    const v = leaf.attributes.position
    for (let j = 0; j < v.count; j++) v.setZ(j, 0.091 * Math.sin(v.getY(j) * 6) + 0.18 * v.getY(j))
    leaf.computeVertexNormals()
    for (const d of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const pivot = group(chest, d * 0.076, 0.134, 0.081)
        const page = piece(
          pivot,
          leaf,
          0,
          0.424,
          0.002 * i,
          1,
          0.74 + 0.2 * Math.sin(i * 4),
          1,
          0xa39b85,
        )
        page.material.map = pageInk
        page.material.side = T.DoubleSide
        pivot.rotation.x = 0.45 * Math.sin(i * 4.3) + 0.3
        pivot.rotation.y = d * 0.15 * Math.cos(i * 2)
        paper.push({ pivot, d, i })
      }
    for (const d of [-1, 1])
      cord(
        chest,
        [
          [d * 0.1, 0.045, -0.21],
          [d * 0.15, -0.298, -0.15],
          [d * 0.24, -0.644, 0.076],
          [d * 0.19, -0.93, -0.11],
        ],
        0.011,
        0x3f0e13,
      )
  } else {
    // The rusted public-address horn opens where a face should be.
    const horn = piece(
      head,
      new T.LatheGeometry(
        [
          [0.062, 0],
          [0.083, 0.23],
          [0.14, 0.318],
          [0.252, 0.376],
          [0.31, 0.395],
        ].map(([x, y]) => new T.Vector2(x, y)),
        30,
      ),
      0,
      0.077,
      0.051,
      1,
      1,
      1,
      0x736352,
    )
    horn.material.side = T.DoubleSide
    horn.rotation.x = -Math.PI / 2
    piece(head, box, 0, 0.075, 0.111, 0.24, 0.231, 0.236, 0x363530)
    piece(head, oval, 0, 0.076, -0.284, 0.166, 0.163, 0.032, 0x100c0b)
    piece(head, ring, 0, 0.078, -0.344, 0.315, 0.315, 0.342, brown)
    for (let j = -4; j <= 4; j++) {
      const y = 0.078 + j * 0.056
      piece(head, box, 0, y, -0.344, 2 * Math.sqrt(0.093 - (j * 0.056) ** 2), 0.011, 0.014, 0x181317)
    }
    for (const d of [-1, 1]) {
      cord(
        head,
        [
          [0.075 * d, 0.05, 0.086],
          [0.26 * d, 0.012, 0.093],
          [0.336 * d, -0.382, 0.128],
          [0.2 * d, -0.69, 0.056],
          [0.23 * d, -0.89, 0.044],
        ],
        0.018,
        dark,
      )
      piece(head, box, 0.181 * d, -0.019, -0.339, 0.031, 0.032, 0.028, 0xf78032, true)
    }
    const hook = group(chest, 0.276, -0.015, 0.044)
    cord(
      hook,
      [
        [0, 0, 0],
        [0.167, -0.18, 0.065],
        [0.141, -0.52, 0.12],
        [0.053, -0.71, 0.062],
      ],
      0.013,
      0x302b2a,
    )
    piece(hook, taper, 0.053, -0.776, 0.062, 0.069, 0.129, 0.069, 0x9a6536)
    piece(hook, oval, 0.053, -0.85, 0.062, 0.027, 0.042, 0.027, brown)
    paper.push({ pivot: hook, d: 1, i: 1 })
  }
  const sides = []
  for (const d of [-1, 1]) {
    const hip = group(trunk, d * 0.094, 0.01, 0),
      knee = group(hip, 0, -0.516, 0)
    piece(hip, oval, 0, -0.25, 0, 0.077, 0.304, 0.096, dark)
    piece(knee, taper, 0, -0.25, 0.011, 0.062, 0.57, 0.065, brown)
    piece(knee, oval, 0, -0.187, 0.002, 0.057, 0.272, 0.061, dark)
    piece(knee, oval, 0, -0.518, -0.064, 0.071, 0.069, 0.168, 0x1b1616)
    const arm = group(chest, d * 0.248, 0.03, 0.008),
      wrist = group(arm, 0, -0.684, 0)
    const cuff = piece(arm, taper, 0, -0.321, 0, 0.122, 0.712, 0.127, 0x232225)
    cuff.rotation.z = Math.PI
    piece(arm, oval, 0, -0.079, 0, 0.127, 0.151, 0.136, 0x232225)
    piece(wrist, oval, 0, -0.251, 0, 0.056, 0.312, 0.062, 0x211c1b)
    piece(wrist, taper, 0, -0.542, 0, 0.044, 0.247, 0.043, bone)
    piece(wrist, oval, 0, -0.673, 0, 0.068, 0.123, 0.046, 0x544138)
    const grasp = group(wrist, 0, -0.746, 0)
    for (let k = 0; k < 5; k++) {
      const joint = group(grasp, (k - 2) * 0.029, 0, 0)
      joint.rotation.z = (k - 2) * 0.13
      const len = 0.131 + 0.044 * Math.cos((k - 2) * 1.16)
      piece(joint, oval, 0, -len * 0.43, 0, 0.015, len * 0.65, 0.016, k % 2 ? brown : bone)
      const tip = piece(joint, taper, 0, -len - 0.057, -0.036, 0.013, 0.143, 0.016, dark)
      tip.rotation.x = 0.562
    }
    sides.push({ hip, knee, arm, wrist, grasp, d })
  }
  let frozenTime
  return {
    root,
    pose(h, t) {
      // Hold even the pages and head turn at the instant eye contact is made.
      if (h.mode !== 'still') frozenTime = t
      const stride = h.walk * 2.8,
        s = (frozenTime ??= t)
      const windup = h.attack || 0,
        alert = h.mode === 'hunt'
      const swingUp = Math.min(1, windup * 2)
      trunk.position.y = 1.068 + 0.032 * Math.abs(Math.cos(stride))
      chest.rotation.x = -0.253 - (alert ? 0.18 : 0) + 0.22 * swingUp - 0.56 * windup ** 5
      chest.rotation.y = Math.sin(stride) * 0.166
      chest.rotation.z = 0.072 * Math.cos(s * 2.24)
      head.rotation.x = 0.174 + 0.081 * Math.sin(s * 2.1)
      head.rotation.y = alert ? 0 : Math.sin(s * 1.75) * 0.56
      head.rotation.z = reader ? -0.35 + 0.187 * Math.sin(s * 2.8) : 0.2 + 0.15 * Math.sin(s)
      for (const { pivot, d, i } of paper)
        pivot.rotation.z = reader
          ? d * (0.21 + i * 0.194 + 0.064 * Math.sin(i + s * 3) + 0.39 * swingUp)
          : Math.sin(s * 4) * 0.23
      for (const { hip, knee, arm, wrist, grasp, d } of sides) {
        const swing = Math.sin(stride) * d
        hip.rotation.x = 0.55 * swing + 0.123
        knee.rotation.x = -Math.max(0, 0.795 * Math.cos(stride) * d) - 0.071
        arm.rotation.z = d * (0.34 + 0.17 * Math.sin(2 * s + d) + swingUp * 0.549 - 0.46 * windup ** 4)
        arm.rotation.x = 0.175 - 0.37 * swing + swingUp * 1.55
        wrist.rotation.x = 0.56 + 0.19 * Math.sin(s * 2.9 + d) + 0.47 * swingUp
        wrist.rotation.z = -d * (0.155 + 0.21 * Math.sin(2.4 * s) + 0.58 * swingUp)
        grasp.rotation.x = 0.25 + 0.485 * Math.sin(2.59 * s + d) + 0.47 * windup
      }
    },
  }
}

export function sentinel(level) {
  const root = new T.Group()
  const shadow = contactShadow()
  shadow.position.y = 0.019
  root.add(shadow)
  if (level === dorm) {
    const body = makePerson()
    body.p.rotation.y = Math.PI
    root.add(body.p)
    const badge = new T.Mesh(
      new T.OctahedronGeometry(0.087),
      new T.MeshBasicMaterial({ color: 0xf14427 }),
    )
    badge.position.set(0, 2.02, 0)
    root.add(badge)
    // The impostor has a crossed tag during a scan, even in monochrome.
    const mark = new T.Group()
    mark.position.copy(badge.position)
    for (const sign of [-1, 1]) {
      const arm = new T.Mesh(new T.BoxGeometry(0.38, 0.069, 0.04), badge.material)
      arm.rotation.z = (sign * Math.PI) / 4
      mark.add(arm)
    }
    root.add(mark)
    let style
    return {
      root,
      dispose() {
        root.remove(body.p)
        body.p.traverse((node) => node.skeleton?.dispose())
      },
      pose(h, t, a, crew, scan) {
        const target = crew.find((q) => q.seat !== a.seat && q.present && q.hp) ?? a
        if (style !== (target.look ?? 0)) {
          style = target.look ?? 0
          body.setStyle(lookFor(style).style)
        }
        badge.material.color.set(scan ? 0xff4433 : colors[target.seat])
        mark.visible = !!scan
        mark.rotation.y = Math.atan2(a.x - h.x, a.z - h.z) + h.yaw
        badge.visible = !scan && Math.hypot(a.x - h.x, a.z - h.z) < 12
        body.p.scale.set(1, h.attack ? 1 + h.attack * 0.55 : 1, 1)
        animatePerson(
          body,
          h.walk * 2.55,
          h.mode === 'still' ? 0 : h.mode === 'hunt' ? 4 : h.mode === 'shadow' ? 3.15 : 1.9,
        )
      },
    }
  }
  const hall = level === gym
  function add(geometry, color, x, y, z, lit = false, parent = root) {
    const mesh = new T.Mesh(
      geometry,
      lit ? new T.MeshBasicMaterial({ color }) : new T.MeshLambertMaterial({ color }),
    )
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const pivot = new T.Group()
  root.add(pivot)
  pivot.position.y = hall ? 2.73 : 2.3
  const legs = []
  for (const k of [-1, 1]) {
    const joint = new T.Group()
    joint.position.set(0.22 * k, 1.61, 0)
    root.add(joint)
    legs.push(joint)
    add(new T.CylinderGeometry(0.12, 0.063, 1.61, 7), 0x172126, 0, -0.8, 0, false, joint)
    add(new T.BoxGeometry(0.21, 0.113, 0.45), 0x181918, 0, -1.53, -0.11, false, joint)
    add(
      new T.BoxGeometry(0.1, 1.75, 0.085),
      hall ? 0x2b3632 : 0x261423,
      k * 0.45,
      -0.64,
      0.03,
      false,
      pivot,
    ).rotation.z = k * 0.126
  }
  add(new T.CylinderGeometry(0.32, 0.51, 1.48, 9), hall ? 0x263d35 : 0x241825, 0, 1.8, 0)
  if (hall) {
    for (let i = 0; i < 7; i++)
      add(new T.BoxGeometry(0.69, 0.083, 0.51), 0xeee4da, 0, -0.47 + i * 0.151, 0, false, pivot)
    add(new T.BoxGeometry(1.6, 0.78, 0.7), 0x232624, 0, 0.185, 0, false, pivot)
  } else {
    add(new T.ConeGeometry(1.24, 0.475, 12), 0x692c2a, 0, 0.64, 0, false, pivot)
    for (let k = 0; k < 12; k++)
      add(
        new T.BoxGeometry(0.024, 0.43, 0.026),
        0x9c4f36,
        1.14 * Math.sin(k * 0.5236),
        0.25,
        1.14 * Math.cos(k * 0.5236),
        false,
        pivot,
      )
  }
  const eye = add(new T.SphereGeometry(0.233, 13, 9), 0xffd25b, 0, 0.17, -0.382, true, pivot)
  add(new T.TorusGeometry(0.273, 0.026, 6, 22), 0xe1c392, 0, 0.163, -0.393, false, pivot)
  return {
    root,
    pose(h, t) {
      const walk = h.mode === 'still' ? 0 : Math.sin(h.walk * 2)
      legs[0].rotation.x = walk * 0.46
      legs[1].rotation.x = -walk * 0.46
      pivot.rotation.z = Math.sin(t * 1.83) * 0.043
      pivot.rotation.x = -h.attack * 0.68
      pivot.position.y = (hall ? 2.73 : 2.3) + 0.052 * Math.sin(t * 2.11)
      eye.material.color.setHex(
        h.mode === 'hunt' || h.attack ? 0xff431d : h.mode === 'still' ? 0x6bf5b3 : 0xffc154,
      )
    },
  }
}
