import { T, combine } from './engine.js'
const white = 0xf2ecdb,
  green = 0x147b77,
  black = 0x173747,
  red = 0xdc532c,
  gold = 0xffc150
const surface = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.77, side: T.DoubleSide })
function kit() {
  const group = new T.Group()
  function put(geo, color, x, y, z) {
    const part = new T.Mesh(geo, new T.MeshBasicMaterial({ color }))
    part.position.set(x, y, z)
    group.add(part)
    return part
  }
  const box = (c, x, y, z, w, h, l) => put(new T.BoxGeometry(w, h, l), c, x, y, z)
  const tube = (c, x, y, z, front, back, l) => {
    const part = put(new T.CylinderGeometry(front, back, l, 16), c, x, y, z)
    part.rotation.x = Math.PI / 2
    return part
  }
  const rod = (a, b, r, c) => {
    const v = b.clone().sub(a)
    const beam = put(new T.CylinderGeometry(r, r, v.length(), 5), c, 0, 0, 0)
    beam.position.copy(a).lerp(b, 0.5)
    beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  }
  return {
    put,
    box,
    tube,
    rod,
    finish() {
      combine(group, surface)
      return group
    },
  }
}

export function transportModel() {
  const { put, box, tube, finish } = kit()
  tube(white, 0, 0, 1.4, 1.44, 1.44, 9.8)
  tube(green, 0, 0.39, -6, 0.59, 1.44, 5.8).rotation.x += 0.14
  tube(gold, 0, 0, 5.2, 1.47, 1.47, 0.55)
  put(new T.SphereGeometry(1.44, 18, 14), white, 0, 0, 6.18).scale.z = 1.26
  put(new T.SphereGeometry(1, 14, 10), black, 0, 0.65, 6.53).scale.set(1.28, 0.79, 1.04)
  box(green, 0, 2.04, -8.12, 0.35, 3.6, 2.64).rotation.x = -0.42
  box(gold, 0, 3.74, -8.87, 0.38, 0.36, 2.69)
  for (const side of [-1, 1]) {
    box(green, side * 5.63, 0.77, 1.12, 9.53, 0.42, 3.22).rotation.z = side * 0.057
    box(gold, side * 10.62, 1.04, 1.12, 0.82, 0.46, 3.22)
    box(green, side * 2.28, 0.93, -7.71, 4.6, 0.32, 1.62).rotation.z = side * 0.053
    for (let i = 0; i < 7; i++) box(black, side * 1.429, -0.08, 4.48 - i * 0.98, 0.071, 0.42, 0.59)
    for (const x of [3.5, 7.1]) {
      tube(green, side * x, 0.41, 1.61, 0.7, 0.51, 3.9)
      tube(gold, side * x, 0.41, 3.55, 0.72, 0.72, 0.18)
      tube(black, side * x, 0.41, 3.89, 0.19, 0.6, 0.6)
    }
  }
  const model = finish()
  const props = []
  for (const x of [-7.1, -3.5, 3.5, 7.1]) {
    const p = new T.Group()
    p.position.set(x, 0.41, 4.08)
    for (const angle of [0, Math.PI / 2]) {
      const blade = new T.Mesh(
        new T.BoxGeometry(0.22, 3.48, 0.087),
        new T.MeshStandardMaterial({ color: black }),
      )
      blade.rotation.z = angle
      p.add(blade)
    }
    model.add(p)
    props.push(p)
  }
  model.userData.props = props
  return model
}

let canopy
export function chuteModel() {
  if (!canopy) {
    const { put, rod, finish } = kit()
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * i) / 8
      const cap = put(
        new T.SphereGeometry(1, 4, 9, angle, Math.PI / 8, 0, Math.PI / 2),
        [green, white, green, gold][i % 4],
        0,
        4.56,
        0,
      )
      cap.scale.set(3.14, 1.36, 2.29)
      const x = -3.14 * Math.cos(angle),
        z = 2.29 * Math.sin(angle)
      rod(new T.Vector3(x, 4.56, z), new T.Vector3(x < 0 ? -0.22 : 0.22, 1.34, 0), 0.014, black)
    }
    canopy = finish()
  }
  return canopy.clone()
}

export function crateModel() {
  const { box, finish } = kit()
  box(red, 0, 0.66, 0, 1.62, 1.27, 1.45)
  box(black, 0, 0.14, 0, 1.68, 0.21, 1.48)
  box(0x365d7c, 0, 1.26, 0, 1.68, 0.32, 1.5)
  for (const offset of [-0.58, 0.58]) {
    box(black, offset, 0.8, 0, 0.11, 1.33, 1.55)
    box(black, 0, 0.8, offset, 1.74, 1.33, 0.1)
  }
  for (const dir of [-1, 1]) {
    box(white, 0, 0.72, dir * 0.73, 0.55, 0.14, 0.032)
    box(white, 0, 0.72, dir * 0.73, 0.14, 0.55, 0.033)
    box(gold, dir * 0.82, 0.66, 0, 0.04, 0.12, 0.9)
  }
  return finish()
}

export function signalSmoke() {
  const group = new T.Group(),
    canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const c = canvas.getContext('2d')
  const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.32, '#ffffffdb')
  g.addColorStop(1, '#ffffff00')
  c.fillStyle = g
  c.fillRect(0, 0, 96, 96)
  const map = new T.CanvasTexture(canvas)
  for (let i = 0; i < 16; i++) {
    const plume = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color: i % 2 ? 0xff411a : 0xfa2842,
        transparent: true,
        depthWrite: false,
      }),
    )
    group.add(plume)
  }
  return group
}
export function rise(group, ms) {
  for (const [i, s] of group.children.entries()) {
    const f = (ms / 4900 + i / 16) % 1
    s.material.opacity = 0.86 * (1 - f)
    s.scale.setScalar(1.2 + f * 8)
    s.position.set(Math.sin(f * 7 + i) * f + f * f * 6, 1 + f * 24, Math.cos(f * 6 + i) * f)
  }
}
