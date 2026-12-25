import * as T from 'three'
import { makeNPC } from '../../src/people.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(52, 2.1, 0.01, 30),
  r = new T.WebGLRenderer({ antialias: true })
// A point light renders six shadow faces. Limit their cost on live clients.
const height = window.screening ? Math.min(640, Math.max(320, Math.round(innerWidth / 2.1))) : 720
r.setSize(Math.round(height * 2.1), height, false)
document.body.prepend(r.domElement)
r.shadowMap.enabled = true
scene.background = new T.Color(0x081529)
const pi = Math.PI,
  wood = 0x713e2c,
  ivory = 0xffefd1
function put(p, o, x, y, z) {
  p.add(o)
  o.position.set(x, y, z)
  return o
}
function box(p, c, x, y, z, w, h, d, b = 0) {
  const m = put(
    p,
    new T.Mesh(
      b ? new RoundedBoxGeometry(w, h, d, 2, b) : new T.BoxGeometry(w, h, d),
      c.isMaterial ? c : new T.MeshStandardMaterial({ color: c }),
    ),
    x,
    y,
    z,
  )
  m.receiveShadow = m.castShadow = true
  return m
}
function paint(draw) {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  draw(c.getContext('2d'))
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshBasicMaterial({ map })
}
scene.add(new T.HemisphereLight(0xabcfff, 0x61433a, 0.85))
const light = put(scene, new T.PointLight(0xffdeb1, 7, 6), 0, 2.3, 0)
light.castShadow = true
light.shadow.mapSize.setScalar(window.screening ? 384 : 1024)
light.shadow.bias = -0.001
put(scene, new T.PointLight(0x739dff, 5, 6), 2, 1.8, -1)
export const entranceWall = [],
  chairs = [],
  tileFaces = []
for (let i = -5; i < 5; i++)
  for (let j = -5; j < 5; j++)
    box(scene, 0x807c71, i * 0.6 + 0.3, -0.04, j * 0.6 + 0.3, 0.595, 0.08, 0.595)
for (let i = 0; i < 4; i++) {
  const p = put(scene, new T.Group(), 0, 0, 0)
  p.rotation.y = (i * pi) / 2
  box(p, 0xaca895, 0, 1.6, -3, 6, 3.2, 0.08)
  box(p, 0x294e4a, 0, 0.44, -2.94, 6, 0.88, 0.05)
  box(p, wood, 0, 0.9, -2.9, 6, 0.04, 0.07)
  if (i === 2) entranceWall.push(...p.children)
  if (i === 3 || i === 0) {
    const x = i === 0 ? -1.48 : 0
    box(
      p,
      paint((g) => {
        g.fillStyle = '#142746'
        g.fillRect(0, 0, 512, 512)
        for (let a = 0; a < 8; a++) {
          let y = 140 + 90 * Math.sin(a * 5)
          g.fillStyle = '#091833'
          g.fillRect(a * 70, y, 67, 512)
          for (let k = 0; k < 24; k++)
            if (Math.cos(k * 7 + a) > 0) {
              g.fillStyle = k % 3 ? '#d3a473' : '#507da2'
              g.fillRect(a * 70 + (k % 4) * 16 + 4, y + 10 + Math.floor(k / 4) * 32, 8, 12)
            }
        }
      }),
      x,
      1.76,
      -2.86,
      2.6,
      1.66,
      0.05,
    )
    for (let j = -2; j <= 2; j++) box(p, 0x23282c, x + j * 0.65, 1.76, -2.8, 0.04, 1.7, 0.06)
    box(p, 0x23282c, x, 1.55, -2.8, 2.64, 0.04, 0.06)
    for (let j = 0; j < 8; j++)
      box(p, 0x375356, x - 1.35 + j * 0.06, 1.69, -2.71, 0.08, 2.1, 0.13 + (j % 2) * 0.08)
  }
  const chair = put(p, new T.Group(), 0, 0, i === 3 ? -1.04 : -0.84)
  chairs.push(chair)
  box(chair, wood, 0, 0.43, 0, 0.52, 0.07, 0.5, 0.025)
  box(chair, wood, 0, 0.91, -0.22, 0.52, 0.29, 0.05, 0.02)
  for (let a of [-1, 1])
    for (let b of [-1, 1])
      box(chair, wood, a * 0.215, b < 0 ? 0.52 : 0.21, b * 0.21, 0.04, b < 0 ? 1.04 : 0.42, 0.04)
}
const clock = paint((g) => {
  g.fillStyle = '#efe2c7'
  g.fillRect(0, 0, 512, 512)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#242126'
  g.font = 'bold 39px Arial'
  for (let i = 1; i <= 12; i++)
    g.fillText(i, 256 + 205 * Math.sin((i * pi) / 6), 256 - 205 * Math.cos((i * pi) / 6))
  g.font = '24px serif'
  g.fillText('东 校', 256, 338)
})
const disk = put(
  scene,
  new T.Mesh(new T.CylinderGeometry(0.38, 0.38, 0.06, 80), [
    new T.MeshStandardMaterial({ color: wood }),
    clock,
    clock,
  ]),
  0.62,
  2,
  -2.84,
)
disk.rotation.x = pi / 2
disk.rotateOnWorldAxis(new T.Vector3(0, 0, 1), pi / 2)
const hands = [0, pi / 3, 0].map((a, i) => {
  const p = put(scene, new T.Group(), 0.62, 2, -2.8 + i * 0.009)
  p.rotation.z = -a
  const h = [0.253, 0.17, 0.31][i]
  box(p, i === 2 ? 0xaf2b1c : 0x201919, 0, h / 2, 0, i === 2 ? 0.005 : 0.018, h, 0.006)
  return p
})
box(scene, wood, 0, 0.68, 0, 1.2, 0.14, 1.2, 0.03)
box(scene, 0x136454, 0, 0.747, 0, 1.12, 0.012, 1.12)
for (const x of [-1, 1])
  for (const z of [-1, 1]) box(scene, wood, x * 0.51, 0.32, z * 0.51, 0.075, 0.64, 0.075)
const rigs = [0, 1].map((i) => {
  const a = makeNPC(i + 1)
  put(scene, a.p, i ? -0.84 : 0, 0, i ? 0 : -0.84)
  a.p.rotation.y = (i * pi) / 2
  a.hips.position.y = 0.53
  for (const s of a.sides) {
    s.leg.rotation.x = -1.55
    s.knee.rotation.x = 1.55
    s.arm.rotation.x = -0.86
    s.fore.rotation.x = -0.84
  }
  return a
})
const faces = Array.from({ length: 9 }, (_, i) =>
  paint((g) => {
    g.fillStyle = '#fff1d6'
    g.fillRect(0, 0, 512, 512)
    g.textAlign = 'center'
    g.font = 'bold 210px serif'
    g.fillStyle = '#172b39'
    g.fillText('一二三四五六七八九'[i], 256, 212)
    g.fillStyle = '#ac251f'
    g.fillText('萬', 256, 439)
  }),
)
function tile(p, x, z, i, flat) {
  const o = put(p, new T.Group(), x, flat ? 0.77 : 0.786, z)
  box(o, ivory, 0, 0, 0, 0.042, 0.061, 0.025, 0.003)
  box(o, 0x15534b, 0, 0, -0.014, 0.041, 0.06, 0.006)
  const front = box(o, faces[i % 9], 0, 0, 0.0126, 0.039, 0.056, 0.0002)
  tileFaces.push({ front, flat, original: front.material })
  if (flat) o.rotation.x = -pi / 2
  return o
}
for (let i = 0; i < 4; i++) {
  const p = put(scene, new T.Group(), 0, 0, 0)
  p.rotation.y = (i * pi) / 2
  for (let j = 0; j < 13; j++) tile(p, (j - 6) * 0.044, 0.47, j + i, false)
  for (let j = 0; j < 5; j++) tile(p, (j - 2) * 0.048, 0.15, j + i, true)
  for (let j = 0; j < 11; j++)
    for (let k = 0; k < 2; k++) {
      box(p, ivory, (j - 5) * 0.045, 0.767 + k * 0.032, 0.31, 0.043, 0.027, 0.06, 0.003)
      box(p, 0x17695a, (j - 5) * 0.045, 0.782 + k * 0.032, 0.31, 0.043, 0.005, 0.06)
    }
}
const last = tile(scene, 0.04, 0.06, 7, true)
box(
  scene,
  paint((g) => {
    g.fillStyle = '#efe2c5'
    g.fillRect(0, 0, 512, 512)
    g.fillStyle = '#3d3029'
    g.font = 'bold 66px serif'
    g.fillText('学校传闻', 45, 107)
    for (let i = 0; i < 8; i++) g.fillRect(45, 160 + i * 38, i === 7 ? 253 : 420, 6)
  }),
  0.52,
  0.005,
  0.865,
  0.21,
  0.26,
  0.004,
).rotation.set(-pi / 2, 0, -1.56)
box(scene, 0x43838c, 1.04, 0.005, 0.07, 0.09, 0.008, 0.058)
export { faces, scene, cam, r, put, box, paint, light, rigs, hands, last, tile }
