// Small hand-held objects share geometry across rooms and floors. All positions
// are in the character's frame (+Z forward), in metres above the floor.
import { T, box, cyl, oval, rod, combine, sin, cos, clamp, atan2, pi, lerp } from './engine.js'

const material = new T.MeshLambertMaterial({ vertexColors: true })
const objects = new Map()
function makeObject(key) {
  const g = new T.Group()
  const slab = (c, x, y, z, w, h, d) => box(c, x, y, z, w, h, d, 0, g)
  const paper = 0xfff8e2,
    ink = 0x234661,
    jade = 0x24857e,
    white = 0xf1eee3
  if (key === 'book') {
    slab(jade, 0, 0, 0, 0.434, 0.014, 0.284)
    for (const s of [-1, 1]) {
      slab(paper, s * 0.106, 0.014, 0, 0.2, 0.018, 0.268)
      slab(ink, s * 0.11, 0.024, 0.086, 0.124, 0.002, 0.016)
      for (let i = 0; i < 6; i++)
        slab(0x879496, s * 0.106, 0.024, 0.048 - 0.022 * i, 0.151, 0.002, 0.005)
    }
    slab(0xd45c4a, 0.01, 0.025, -0.086, 0.021, 0.003, 0.17)
  } else if (key === 'files' || key === 'linen') {
    const stack = key === 'files' ? [0x8b4f37, ink, jade] : [ink, white, 0xc97255]
    stack.forEach((c, i) => {
      const y = i * 0.064
      slab(c, 0, y, 0, 0.4, 0.063, 0.272)
      if (key === 'files') slab(paper, 0, y, 0.131, 0.383, 0.043, 0.016)
      else slab(white, 0.094, y, 0.137, 0.027, 0.059, 0.004)
    })
  } else if (key === 'phone') {
    slab(0x1d2838, 0, 0, 0, 0.1, 0.172, 0.017)
    slab(0x8ad8da, 0, 0, -0.009, 0.088, 0.149, 0.003)
    slab(white, -0.009, 0.024, -0.011, 0.053, 0.022, 0.003)
    slab(jade, 0.008, -0.014, -0.011, 0.056, 0.022, 0.003)
  } else if (key === 'tray') {
    slab(0x658589, 0, 0, 0, 0.55, 0.033, 0.319)
    slab(white, 0, 0.021, 0, 0.511, 0.016, 0.295)
    cyl(white, 0.112, 0.071, 0.013, 0.087, 0.085, g)
    cyl(0xa26c38, 0.112, 0.116, 0.013, 0.078, 0.005, g)
    oval(paper, -0.12, 0.055, -0.046, 0.103, 0.053, 0.073, g)
    for (let i = 0; i < 3; i++)
      oval([0x468850, 0xf39e46, 0x5ea757][i], -0.19 + i * 0.058, 0.051, 0.077, 0.045, 0.036, 0.047, g)
    for (const x of [0.218, 0.235]) rod(ink, [x, 0.04, -0.118], [x, 0.04, 0.121], 0.006, g)
  } else if (key === 'ball') {
    oval(0xe6782e, 0, 0, 0, 0.141, 0.12, 0.12, g)
    for (let j = 0; j < 3; j++) {
      const hoop = new T.Mesh(
        new T.TorusGeometry(0.12, 0.004, 4, 22),
        new T.MeshBasicMaterial({ color: 0x33252a }),
      )
      hoop.rotation.set(j === 0 ? pi / 2 : 0, j === 1 ? pi / 2 : 0, 0)
      if (j !== 1) hoop.scale.x = 1.18
      g.add(hoop)
    }
  } else if (key === 'pen') {
    rod(ink, [0, -0.059, 0.018], [-0.025, 0.099, -0.027], 0.008, g)
    rod(0xf0c462, [0, -0.064, 0.02], [0, -0.046, 0.015], 0.009, g)
  } else if (key === 'spoon') {
    rod(white, [0, 0, -0.047], [0.024, -0.021, 0.09], 0.008, g)
    oval(white, 0.024, -0.018, 0.098, 0.026, 0.008, 0.042, g)
  } else if (key === 'board') {
    slab(ink, 0, 0, 0, 0.29, 0.02, 0.35)
    slab(paper, 0, 0.012, -0.01, 0.254, 0.005, 0.312)
    slab(0x83a3a1, 0, 0.022, 0.152, 0.113, 0.018, 0.036)
    for (let i = 0; i < 5; i++) slab(0x94a4a7, 0, 0.016, 0.074 - 0.042 * i, 0.205, 0.003, 0.007)
  }
  combine(g, material)
  return g.children[0]
}

function prop(n, key, x, y, z, pitch = 0) {
  const slot = key === 'book' ? 'pages' : 'item'
  let item = n[slot]
  if (item?.name !== key) {
    item?.removeFromParent()
    if (!objects.has(key)) objects.set(key, makeObject(key))
    item = n[slot] = objects.get(key).clone()
    item.name = key
    n.p.add(item)
  }
  item.visible = true
  item.position.set(x, y, z)
  item.rotation.x = pitch
}

// Solve a bent elbow from the desk/prop position, taking torso lean into
// account. Rotating the shoulder first keeps both wrists above the tabletop.
function hand(n, i, x, y, z) {
  const { arm, fore } = n.sides[i],
    pitch = n.body.rotation.x
  const dx = x - arm.position.x,
    dy = y - n.hips.position.y
  const below = arm.position.y - dy * cos(pitch) - z * sin(pitch)
  const ahead = z * cos(pitch) - dy * sin(pitch)
  const horizontal = Math.hypot(dx, ahead)
  const bend = Math.acos(
    clamp(
      (horizontal * horizontal + below * below - 0.302 ** 2 - 0.319 ** 2) / (2 * 0.302 * 0.319),
      -0.97,
      1,
    ),
  )
  const upper = atan2(horizontal, below) - atan2(0.319 * sin(bend), 0.302 + 0.319 * cos(bend))
  arm.rotation.set(-upper, atan2(dx, ahead), 0, 'YXZ')
  fore.rotation.set(-bend, 0, 0)
}

export function dailyPose(n, clock, me, metres, speaking) {
  const { spot, hips, head, body, action } = n
  const { job, seat } = spot
  const t = clock + spot.phase * 21
  const nod = sin(t * 2.1),
    sway = sin(t * 0.9)
  if (n.item) n.item.visible = false
  if (n.pages) n.pages.visible = false
  if (seat) {
    hips.position.set(0, 0.554 + spot.cushion, 0)
    for (let i = 0; i < 2; i++) {
      const { leg, knee, shoe } = n.sides[i],
        s = i * 2 - 1
      leg.rotation.set(-1.407, 0, s * 0.056)
      knee.rotation.set(1.55 + s * 0.1, 0, 0)
      shoe.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
    }
  }
  const close = metres < 14
  const top = spot.desk ?? 0.793,
    reach = spot.reach ?? 0.445
  const typing = job === 'search' || job === 'pc' || (job === 'roommate' && reach > 0.5)
  if (close && (job === 'note' || job === 'read' || (job === 'roommate' && !typing)))
    prop(n, 'book', 0, top + 0.011, reach)
  const carrying =
    job === 'tray' ||
    job === 'laundry' ||
    job === 'desk' ||
    job === 'lab' ||
    job === 'record' ||
    job === 'ball' ||
    job === 'shelf'
  if (action && !(carrying && action.kind === 'wave')) {
    if (seat) {
      const diff = atan2(me.x - n.x, me.z - n.z) - n.yaw
      const turn = clamp(atan2(sin(diff), cos(diff)), -1.25, 1.25)
      body.rotation.y = turn * 0.34
      head.rotation.y = turn * 0.66
      if (action.kind === 'wave') head.rotation.x = -0.13 + 0.065 * sin(t * 6)
    }
    return
  }
  if (seat) {
    if (job === 'listen') {
      body.rotation.set(-0.026, 0, 0)
      head.rotation.set(-0.08 + 0.05 * nod, 0.12 * sway, 0)
      for (let i = 0; i < 2; i++) hand(n, i, (2 * i - 1) * 0.122, 0.651, 0.276)
      return
    }
    const listen = job === 'note' ? clamp(0.4 + 1.4 * sin(t * 0.74), 0, 1) : 0
    body.rotation.set(0.132 + 0.023 * sway - 0.083 * listen, 0, 0)
    head.rotation.set(
      (typing ? 0.05 : job === 'discuss' ? 0.015 : 0.364) + 0.043 * nod - 0.44 * listen,
      0.093 * sway,
      0,
    )
    hand(n, 1, 0.167, top + 0.082 + (typing ? 0.014 * sin(t * 15) : 0), reach)
    let x = -0.126,
      y = top + 0.084,
      z = reach
    if (job === 'eat') {
      const bite = clamp(1.64 * nod - 0.47, 0, 1)
      x += 0.091 * bite
      y = lerp(top + 0.086, 1.16, bite)
      z = lerp(reach, 0.237, bite)
      head.rotation.x -= bite * 0.18
      if (close) prop(n, 'spoon', x, y, z)
    } else if (typing) {
      y += 0.017 * sin(t * 18)
    } else if (job === 'note') {
      x += 0.051 * sin(t * 3.2)
      z += 0.04 * sin(t * 5)
      if (close) prop(n, 'pen', x, y, z)
    } else if (job === 'discuss') {
      y += 0.17 * Math.max(0, nod)
      head.rotation.y = sway * 0.48
    } else {
      x += 0.15 * Math.max(0, sin(t * 1.6)) ** 8
    }
    hand(n, 0, x, y, z)
    if (speaking) {
      head.rotation.x = -0.09 + 0.07 * sin(t * 5)
      if (job === 'note') {
        n.sides[0].arm.rotation.set(-1.77, 0, -0.45, 'XYZ')
        n.sides[0].fore.rotation.set(-1.02, 0, 0)
        if (n.item) n.item.visible = false
      }
    }
    return
  }
  if (job === 'walk' || job === 'run') return
  if (!spot.walk) {
    hips.position.x = 0
    body.rotation.set(0.028, 0, 0)
    head.rotation.set(0.033 * nod, 0.24 * sway, 0)
  }
  if (job === 'phone' || job === 'line') {
    head.rotation.x = 0.37
    hand(n, 0, -0.055, 1.143, 0.342)
    hand(n, 1, 0.047, 1.133 + 0.018 * nod, 0.31)
    if (close) prop(n, 'phone', 0, 1.171, 0.344, 0.445)
  } else if (job === 'ball') {
    const y = 1.031 + 0.016 * nod
    hand(n, 0, -0.16, y, 0.353)
    hand(n, 1, 0.16, y, 0.353)
    if (close) prop(n, 'ball', 0, y, 0.353)
  } else if (job === 'tray' || job === 'laundry' || job === 'desk' || job === 'shelf') {
    const stack = job === 'shelf' ? 0.34 * Math.max(0, sway) : 0
    const y = job === 'desk' ? 1.2 : 1.027 + 0.013 * nod + stack
    const side = job === 'tray' ? 0.263 : 0.208
    hand(n, 0, -side, y, 0.383)
    hand(n, 1, side, y, 0.383)
    if (close) prop(n, job === 'tray' ? 'tray' : job === 'laundry' ? 'linen' : 'files', 0, y, 0.383)
    if (job === 'shelf') head.rotation.x = 0.19 * sin(t * 0.71)
  } else if (job === 'record' && spot.look === 13 && !action) {
    body.rotation.x = 0.17
    head.rotation.x = 0.24 + 0.095 * nod
    hand(n, 0, -0.22, 1.05, 0.544)
    hand(n, 1, 0.14, 1.084 + 0.023 * nod, 0.55)
    if (close) prop(n, 'board', 0, 1.019, 0.64)
  } else if (job === 'lab' || job === 'record') {
    head.rotation.x = 0.195 + 0.144 * nod
    hand(n, 0, -0.075, 1.17, 0.39)
    hand(n, 1, 0.117, 1.206 + 0.032 * sin(7 * t), 0.339)
    if (close) prop(n, 'board', -0.035, 1.158, 0.381, -0.32)
  } else {
    const gesture = clamp(1.4 * sway + 0.12, 0, 1)
    head.rotation.y = 0.43 * sin(0.88 * t)
    const y = lerp(0.808, job === 'teach' ? 1.474 : 1.235, gesture)
    hand(n, 0, -0.262 - 0.161 * gesture, y, 0.202 + 0.287 * gesture)
    if (job === 'teach' && close) prop(n, 'pen', -0.262 - 0.161 * gesture, y, 0.202 + 0.287 * gesture)
  }
  if (speaking || action?.kind === 'wave') head.rotation.x = 0.068 * sin(t * 5)
}
