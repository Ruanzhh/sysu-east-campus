import {
  T,
  pi,
  rnd,
  pick,
  wheel,
  group,
  mesh,
  box,
  cyl,
  oval,
  rod,
  sign,
  cream,
  white,
  steel,
  dark,
  S,
  U,
  W,
  canvas,
  combine,
} from './engine.js'

import { bridgePoint } from './bridge.js'

function promenade([u, w], [v, b]) {
  return [U(u), W(w), (v - u) * S, (b - w) * S]
}
// Keep the hands and feet attached in scooter space, including on slopes.
// Shared with the multiplayer copies, whose positions are in world metres.
export function seatRider(bike, person) {
  person.position
    .set(0, 0, -0.1 * bike.scale.z)
    .applyQuaternion(bike.quaternion)
    .add(bike.position)
  person.quaternion.copy(bike.quaternion)
}
export function createActors() {
  const orange = 0xff551e,
    skin = 0xf5aa73,
    jeans = 0x204265,
    yellow = 0xffad19,
    mint = 0x128575
  const bike = group()
  bike.scale.setScalar(0.81)
  for (let z of [-0.66, 0.67]) {
    for (let [c, r, w] of [
      [dark, 0.306, 0.165],
      [0xd8e4dc, 0.188, 0.18],
      [steel, 0.091, 0.19],
    ])
      mesh(wheel, c, 0, 0.314, z, r, w, r, 0, 0, pi / 2, bike)
    oval(orange, 0, 0.53, z, 0.16, 0.155, 0.35, bike)
  }
  box(steel, 0, 0.36, 0.01, 0.45, 0.13, 1.17, 0, bike)
  oval(orange, 0, 0.64, -0.4, 0.365, 0.31, 0.62, bike)
  oval(0x422e2a, 0, 0.91, -0.35, 0.34, 0.11, 0.49, bike)
  oval(orange, 0, 0.79, 0.45, 0.345, 0.49, 0.18, bike)
  cyl(steel, 0, 1.13, 0.52, 0.052, 0.5, bike)
  oval(orange, 0, 1.32, 0.52, 0.26, 0.17, 0.15, bike)
  oval(cream, 0, 1.32, 0.61, 0.155, 0.126, 0.087, bike)
  box(steel, 0, 1.33, 0.46, 0.98, 0.063, 0.071, 0, bike)
  const brake = new T.MeshBasicMaterial({ color: 0xff3832 })
  oval(brake, 0, 0.69, -0.973, 0.216, 0.078, 0.041, bike)
  box(dark, 0, 0.47, -0.97, 0.36, 0.18, 0.065, 0, bike)
  sign('E · 1924', 0, 0.47, -1.006, 0.32, 0.135, pi, '#ffda74', '#162d35', bike)
  for (let j of [-1, 1]) {
    rod(steel, [j * 0.32, 1.33, 0.46], [j * 0.49, 1.62, 0.49], 0.018, bike)
    oval(steel, j * 0.51, 1.62, 0.49, 0.09, 0.07, 0.04, bike)
    oval(0xb3e5ed, j * 0.51, 1.62, 0.469, 0.075, 0.057, 0.031, bike)
    rod(cream, [j * 0.31, 0.82, -0.24], [j * 0.31, 0.82, -0.74], 0.024, bike)
    oval(yellow, j * 0.272, 0.63, -0.83, 0.059, 0.045, 0.077, bike)
  }
  const npcMat = new T.MeshLambertMaterial({ vertexColors: true })
  const heroOval = oval
  const pedestrianShape = new T.SphereGeometry(1, 9, 7)
  function person(hero, color, ride) {
    const oval = hero
      ? heroOval
      : (c, x, y, z, w, h, d, p) => mesh(pedestrianShape, c, x, y, z, w, h, d, 0, 0, 0, p)
    const p = group(),
      body = group(p, 0, ride ? 0.96 : 0.84, 0),
      legs = []
    // Preserve the walking hip pivot. The crown of the head is 1.75 m
    // above the ground at rest, and the helmet tops out just below it.
    if (ride) p.scale.copy(bike.scale)
    else body.scale.set(0.82, 0.873, 0.84)
    oval(color, 0, 0.29, 0, 0.289, 0.416, 0.204, body)
    oval(color, 0, 0.54, -0.086, 0.29, 0.15, 0.23, body)
    cyl(skin, 0, 0.62, 0, 0.095, 0.19, body)
    const headStart = body.children.length
    oval(skin, 0, 0.826, 0.03, 0.204, 0.244, 0.196, body)
    oval(dark, 0, 0.91, -0.038, 0.229, 0.237, 0.2, body)
    if (!ride) {
      oval(dark, 0, 1, 0.083, 0.213, 0.092, 0.16, body)
      for (let j of [-1, 1]) oval(dark, j * 0.081, 0.837, 0.213, 0.017, 0.027, 0.014, body)
    }
    if (ride) {
      oval(cream, 0, 0.943, 0.015, 0.274, 0.274, 0.275, body)
      oval(orange, 0, 0.946, 0.016, 0.063, 0.284, 0.283, body)
      oval(steel, 0, 0.824, 0.066, 0.275, 0.063, 0.287, body)
      oval(cream, 0, 0.96, 0.247, 0.267, 0.049, 0.168, body)
    }
    // Scale face, hair and helmet together about the neck before merging.
    for (const piece of body.children.slice(headStart)) {
      piece.position.multiplyScalar(0.8)
      piece.position.y += 0.62 * (1 - 0.8)
      piece.scale.multiplyScalar(0.8)
    }
    box(mint, 0, 0.288, -0.226, 0.426, 0.464, 0.163, 0, body)
    oval(mint, 0, 0.51, -0.226, 0.214, 0.084, 0.083, body)
    box(0x085963, 0, 0.205, -0.323, 0.36, 0.184, 0.061, 0, body)
    box(cream, 0, 0.21, -0.359, 0.141, 0.06, 0.012, 0, body)
    for (let j of [-1, 1]) {
      rod(steel, [j * 0.205, 0.49, -0.24], [j * 0.196, 0.56, 0.146], 0.031, body)
      rod(color, [j * 0.209, 0.465, 0], [j * 0.337, 0.217, 0.1], 0.095, body)
      rod(
        color,
        [j * 0.337, 0.217, 0.1],
        [j * (ride ? 0.416 : 0.32), ride ? 0.376 : -0.02, ride ? 0.56 : 0.064],
        0.081,
        body,
      )
      oval(
        skin,
        j * (ride ? 0.416 : 0.32),
        ride ? 0.376 : -0.038,
        ride ? 0.56 : 0.064,
        0.074,
        0.085,
        0.076,
        body,
      )
      const leg = group(p, j * (ride ? 0.21 : 0.111), ride ? 0.969 : 0.87, 0)
      legs.push(leg)
      if (ride) {
        rod(jeans, [0, 0, 0], [j * 0.047, -0.19, 0.37], 0.117, leg)
        rod(jeans, [j * 0.047, -0.19, 0.37], [j * 0.047, -0.45, 0.213], 0.096, leg)
      } else cyl(jeans, 0, -0.373, 0, 0.093, 0.773, leg)
      oval(
        white,
        ride ? j * 0.047 : 0,
        ride ? -0.45 : -0.772,
        ride ? 0.255 : 0.069,
        0.101,
        0.083,
        0.162,
        leg,
      )
      combine(leg, npcMat)
      leg.children[0].castShadow = true
    }
    combine(body, npcMat)
    body.children[0].castShadow = true
    return { p, legs, body }
  }
  const rider = person(true, yellow, true),
    walker = person(true, yellow, false)
  // Clones share the merged geometry. Only the leg transforms are animated.
  const students = new Map()
  function student(color) {
    if (!students.has(color)) {
      const model = person(false, color, false)
      students.set(color, model)
      return model
    }
    const source = students.get(color),
      p = group(),
      body = source.body.clone()
    const legs = source.legs.map((leg) => leg.clone())
    p.add(body, ...legs)
    return { p, body, legs }
  }
  const npcs = []
  const south = []
  for (const j of [-1, 1]) {
    // Fifth value selects a constant lateral offset along the curved sidewalk.
    for (const q of [6.49, 7.67]) south.push([-155, 0, 292, 0, j * q])
    south.push(promenade(bridgePoint(4, j * 2.3), bridgePoint(74, j * 2.3)))
    south.push(promenade([761 + j * 1.9, 1250], [772 + j * 1.9, 1366]))
    south.push(promenade([560 + j * 1.9, 1197 + j * 1.9], [598 + j * 1.9, 1163 + j * 1.9]))
  }
  for (let i = 0; i < 31 + south.length; i++) {
    const n = student(pick([0xe56c50, 0x3685bb, 0xffe69c, 0xfffed9, 0x63b8a9]))
    const j = i % 2 ? 1 : -1
    let a =
      i < 12
        ? [U((i < 7 ? 709 : 752) + j * 1.9), W(364), 0, 167 * S]
        : i < 19
          ? [U(685), W(421), 115 * S, 0]
          : i < 23
            ? [U(675), W(541), 111 * S, 0]
            : i < 27
              ? promenade([623.25 + j * 1.66, 1024], [633.9 + j * 1.66, 1144])
              : i < 31
                ? [U(517), W(779), 174 * S, 0]
                : south[i - 31]
    npcs.push({ ...n, a, t: rnd(0, 400), v: rnd(0.85, 1.64) })
  }
  const shadowC = document.createElement('canvas')
  shadowC.width = shadowC.height = 128
  let ctx = shadowC.getContext('2d'),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, '#281b18aa')
  grad.addColorStop(1, '#281b1800')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const blob = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadowC),
    transparent: true,
    depthWrite: false,
  })
  for (let p of [bike, walker.p])
    mesh(new T.PlaneGeometry(1, 1), blob, 0, 0.066, 0, 1.5, p === bike ? 3.2 : 1.4, 1, 0, -pi / 2, 0, p)
  return { bike, brake, rider, walker, npcs }
}
