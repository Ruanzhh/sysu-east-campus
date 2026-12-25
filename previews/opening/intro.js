import { shadowInk } from '../shadow.js'
import * as T from 'three'
import { hand } from './hand.js'
import { artifact } from '../../src/absence/evidence.js'
import { replaySeconds } from '../../src/absence/chapters.js'
import { scene, cam, r, rigs, hands, last, put } from './room.js'
export const shadowArm = new T.Group()
scene.add(shadowArm)
const opposite = window.screening?.cast.length === 1
shadowArm.rotation.y = opposite ? Math.PI : Math.PI / 2
const pose = hand(shadowArm, 0)
const ink = shadowInk()
shadowArm.traverse((part) => {
  if (part.isMesh) part.material = ink
})
function ease(t) {
  const u = Math.min(1, Math.max(0, t))
  return u * u * (3 - 2 * u)
}
function discard(t) {
  // The hand and tile share the same trajectory until the fingers open.
  const reach = ease((t - 2.46) / 0.68)
  const release = ease((t - 3.14) / 0.21)
  const back = ease((t - 3.28) / 0.55)
  const x = 0.23 - 0.18 * reach
  const z = 0.84 - 0.619 * reach
  const y = 0.77 + 0.126 * (1 - reach * reach)
  last.visible = t >= 2.46
  last.position.set(x, y, z - 0.153 * release).applyQuaternion(shadowArm.quaternion)
  last.rotation.set((-Math.PI / 2) * reach, shadowArm.rotation.y, 0, 'YXZ')
  shadowArm.visible = t >= 2.46 && t < 3.83
  pose(x + 0.18 * back, y + 0.013 + 0.17 * Math.sin((back * Math.PI) / 2), z + 0.73 * back, 1 - release)
}
const shots = [
  [0, 0, 1.28, 0.52, 0, 0.76, 0.19, 33],
  [2.3, 0, 1.29, 0.45, 0, 0.76, 0.04, 29],
  [3.44, 0, 1.29, 0.43, opposite ? -0.04 : 0.087, 0.77, opposite ? -0.13 : 0.045, opposite ? 28 : 25],
  [3.83, 0, 1.29, 0.43, opposite ? -0.04 : 0.087, 0.77, opposite ? -0.13 : 0.045, opposite ? 28 : 25],
  [4.72, 0.06, 1.31, 0.69, opposite ? 0 : 1, 0.86, opposite ? -0.97 : -0.04, opposite ? 26 : 36],
  [6.5, 0.08, 1.29, 0.7, opposite ? 0 : 1, 0.84, opposite ? -0.97 : -0.04, opposite ? 22 : 32],
  [8.6, 0, 1.32, 0.81, 0, 1, -0.27, 64],
  [10, 0, 1.32, 0.81, 0, 1, -0.27, 64],
  [11.6, 0, 1.32, 0.81, 0.62, 2, -2.8, 64],
  [17.5, 0, 1.32, 0.81, 0.62, 2, -2.8, 64],
  [20.3, 0, 1.32, 0.81, 0, 1.15, -0.8, 64],
  [22, 0, 1.32, 0.81, 0, 1.15, -0.8, 64],
]
// A quiet insert after the table shot. Use the actual pickup artwork.
const replay = window.screening?.replay
if (replay) {
  const pot = put(scene, new T.Group(), 2.18, 0, -2.34)
  function part(shape, color, x, y, z) {
    const mesh = put(pot, new T.Mesh(shape, new T.MeshStandardMaterial({ color })), x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
  part(new T.CylinderGeometry(0.336, 0.285, 0.59, 48), 0xe7dfca, 0, 0.295, 0)
  part(new T.CylinderGeometry(0.351, 0.35, 0.055, 48), 0xf8f0dc, 0, 0.575, 0)
  part(new T.CylinderGeometry(0.322, 0.322, 0.02, 48), 0x493627, 0, 0.605, 0)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3
    const leaf = part(
      new T.SphereGeometry(1, 16, 12),
      i % 2 ? 0x71a548 : 0x52873e,
      0.18 * Math.cos(a),
      0.94 + (i % 3) * 0.09,
      0.18 * Math.sin(a),
    )
    leaf.scale.set(0.174, 0.304, 0.157)
    leaf.rotation.z = -0.4 * Math.cos(a)
    part(new T.CylinderGeometry(0.018, 0.018, 0.4), 0x588442, 0.1 * Math.cos(a), 0.77, 0.1 * Math.sin(a))
  }
  const card = artifact('water', window.screening.seed, true)
  const map = new T.CanvasTexture(card)
  map.colorSpace = T.SRGBColorSpace
  const pass = part(
    new T.PlaneGeometry(0.135, (0.135 * card.height) / card.width),
    0xffffff,
    0.462,
    0.006,
    0.116,
  )
  pass.material.map = map
  pass.rotation.set(-Math.PI / 2, 0.31, 0, 'YXZ')
  put(pot, new T.PointLight(0xb8dbff, 1.25, 2.6), 0.32, 1.03, 0.55)
  shots.pop()
  shots.push(
    [21.49, 0, 1.32, 0.81, 0, 1.15, -0.8, 64],
    [21.5, 1.87, 1.32, -0.71, 2.27, 0.53, -2.32, 47],
    [24.9, 2.46, 0.39, -1.76, 2.598, 0.02, -2.234, 31],
    [replaySeconds, 2.47, 0.38, -1.78, 2.598, 0.02, -2.234, 31],
  )
}
const captions = [
  [1, 2.45, '到你了，快出！'],
  [5.12, 7.8, opposite ? '哎，奇怪了，明明记得对面有人啊。' : '哎，奇怪了，明明记得旁边有人啊。'],
  [11.5, 13.4, '不知不觉都两点了。'],
  [13.5, 16.8, '明天放假，得赶紧去搭最后一班校车回家。'],
  [17, 20.3, '可我怎么不记得……该去哪儿坐车了？'],
]
export function draw(t) {
  let i = shots.findIndex((a) => a[0] > t)
  if (i < 0) i = shots.length - 1
  const a = shots[i - 1],
    b = shots[i],
    u = (t - a[0]) / (b[0] - a[0]),
    v = u * u * (3 - 2 * u)
  const [, x, y, z, X, Y, Z, f] = a.map((n, k) => n + (b[k] - n) * v)
  cam.position.set(x, y + 0.004 * Math.sin(t * 2), z)
  cam.lookAt(X, Y, Z)
  cam.fov = f
  cam.updateProjectionMatrix()
  hands[2].rotation.z = t > 12 && t < 12.4 ? 0.028 * Math.sin(30 * (t - 12)) : 0
  rigs.forEach((a, j) => {
    a.head.rotation.x = 0.31 + 0.04 * Math.sin(t * 2 + j)
    a.head.rotation.y = 0.16 * Math.sin(t + j)
    a.sides[0].arm.rotation.x = -0.86 - 0.19 * Math.max(0, 1 - Math.abs(t - 1.7) * 2)
  })
  discard(t)
  const cut = replay ? Math.abs(t - 21.495) / 0.22 : 1
  r.domElement.style.opacity = Math.min(1, cut, t / 0.85, ((replay ? replaySeconds : 22) - t) / 0.55)
  document.querySelector('aside').textContent = captions.find(([s, e]) => s <= t && t < e)?.[2] || ''
  r.render(scene, cam)
}
