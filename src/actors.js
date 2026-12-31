import {
  T,
  pi,
  rnd,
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
} from './engine.js'

import { bridgePoint } from './bridge.js'
import { thirdPoint, third, storey } from './diningPlan.js'
import { cast } from './campusCast.js'
import { makeNPC, makePerson } from './people.js'

const [canteenU, canteenW] = thirdPoint(56, -6.2)
export const meetups = [
  ['草坪互动', -8, -77, 0, 0.13, false],
  ['三饭门前互动', U(canteenU), W(canteenW), third.a, 0.13, false],
]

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
    yellow = 0xffad19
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
  const rider = makePerson(0, true),
    walker = makePerson()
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
    const style = 1 + (i % 6)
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
    npcs.push({ ...makeNPC(i % 10), name: cast[i % 10][0], style, a, t: rnd(0, 400), v: rnd(0.85, 1.64) })
  }
  // A few stationary classmates make interactions easy to find. They use the
  // same movement and reactions as people on the long walking routes.
  function waiting(style, name, x, z, yaw) {
    npcs.push({ ...makeNPC(npcs.length % 8), style, name, a: [x, z, 0, 0], yaw, t: 0, v: 0 })
  }
  waiting(2, '阿林', -0.66, -88.92, pi - 0.54)
  for (const [label, x, z, h] of meetups) {
    const lawn = label === meetups[0][0]
    waiting(lawn ? 4 : 2, lawn ? '小程' : '阿杰', x + Math.sin(h) * 1.26, z + Math.cos(h) * 1.26, h + pi)
  }
  waiting(1, '小乔', -10.8, -74.9, 2.45)
  waiting(5, '阿然', -11.6, -75.6, 1.04)
  for (const level of [0, 1]) {
    const style = level ? 6 : 3
    npcs.push({
      ...makeNPC(10 + level),
      name: cast[10 + level][0],
      style,
      a: promenade(thirdPoint(22, 20.74), thirdPoint(49, 20.74)),
      level: storey(level),
      t: level ? 15 : 4,
      v: 1.06,
    })
  }
  // All modes (including replay and the night games) share these same roots.
  for (let i = 0; i < 32; i++) {
    const rig = makeNPC(i % cast.length)
    rig.p.visible = false
    npcs.push(Object.assign(rig, { reserve: true, hp: 3 }))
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
  const sheet = new T.PlaneGeometry(1, 1)
  walker.shadow = mesh(sheet, blob.clone(), 0, 0.066, 0, 1.5, 1.4, 1, 0, -pi / 2, 0, walker.p)
  for (let p of [bike, ...npcs.map((n) => n.p)])
    mesh(sheet, blob, 0, 0.066, 0, 1.5, p === bike ? 3.2 : 1.4, 1, 0, -pi / 2, 0, p)
  return { bike, brake, rider, walker, npcs }
}
