import { T, scene, cam } from './engine.js'

// Keep all attachments on the apparition's skeleton, never on the shared student mesh.
export function apparition(rig) {
  const bone = new T.MeshBasicMaterial({ color: 0xd6c7b7 })
  const black = new T.MeshBasicMaterial({ color: 0x100912 })
  const blood = new T.MeshBasicMaterial({ color: 0x990c19 })
  const ember = new T.MeshBasicMaterial({ color: 0xff4324, fog: false })
  const sphere = new T.SphereGeometry(1, 14, 10)
  function shape(parent, material, x, y, z, w, h, d) {
    const mesh = new T.Mesh(sphere, material)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    parent.add(mesh)
    return mesh
  }
  const face = new T.Group()
  rig.head.add(face)
  shape(face, black, 0, 0.1, -0.03, 0.24, 0.34, 0.205)
  shape(face, bone, 0, 0.104, 0.082, 0.17, 0.22, 0.147)
  shape(face, blood, 0, 0.018, 0.218, 0.063, 0.096, 0.014)
  shape(face, black, 0, 0.018, 0.23, 0.045, 0.079, 0.009)
  for (const s of [-1, 1]) {
    shape(face, black, 0.072 * s, 0.162, 0.21, 0.055, 0.044, 0.02).rotation.z = 0.27 * s
    shape(face, ember, 0.072 * s, 0.159, 0.23, 0.015, 0.018, 0.009)
    for (let i = 0; i < 3; i++) {
      shape(
        face,
        blood,
        s * (0.079 + i * 0.009),
        0.095,
        0.207 - i * 0.007,
        0.006,
        0.057 + i * 0.015,
        0.006,
      ).rotation.z = 0.14 * s
      shape(
        face,
        black,
        s * (0.17 + i * 0.027),
        -0.055,
        0.07 - i * 0.044,
        0.026,
        0.25 + i * 0.083,
        0.042,
      ).rotation.z = s * 0.1
      shape(face, bone, s * (0.008 + i * 0.013), 0.08, 0.24, 0.005, 0.011 + i * 0.004, 0.004)
    }
  }
  for (let i = 0; i < 4; i++) {
    shape(
      face,
      black,
      0.018 * (i % 2),
      0.32 - i * 0.027,
      0.134 + i * 0.019,
      0.003,
      0.023,
      0.006,
    ).rotation.z = i % 2 ? 0.65 : -0.65
  }
  const faces = [face]
  rig.masks = faces
  for (let i = 1; i <= 3; i++) {
    const mask = new T.Group()
    faces.push(mask)
    rig.head.add(mask)
    shape(mask, black, 0, 0.12, 0, 0.24, 0.3, 0.23)
  }
  // A dislocated, vertical maw lined with uneven fangs.
  const maw = faces[1]
  shape(maw, blood, 0, -0.035, 0.19, 0.16, 0.32, 0.09)
  shape(maw, black, 0, -0.035, 0.22, 0.14, 0.29, 0.09)
  for (const side of [-1, 1]) {
    shape(maw, ember, side * 0.1, 0.225, 0.213, 0.062, 0.009, 0.02)
    for (let i = 0; i < 7; i++)
      shape(
        maw,
        bone,
        side * (0.096 - 0.004 * (i - 3) ** 2),
        0.13 - i * 0.057,
        0.294,
        0.043,
        0.012,
        0.014,
      ).rotation.z = side * 0.38
  }
  // Hooded inspector with one burning eye behind an iron cage.
  const hood = faces[2]
  shape(hood, black, 0, 0.05, 0, 0.34, 0.52, 0.27)
  shape(hood, blood, 0, 0.14, 0.246, 0.23, 0.12, 0.05)
  shape(hood, ember, 0, 0.14, 0.28, 0.108, 0.088, 0.04)
  shape(hood, black, 0, 0.14, 0.32, 0.018, 0.08, 0.01)
  for (let i = -3; i <= 3; i++)
    shape(hood, bone, i * 0.062, -0.108, 0.268, 0.01, 0.16 + 0.025 * (3 - Math.abs(i)), 0.01)
  // The impostor's grin stretches across both cheeks.
  const grin = faces[3]
  shape(grin, bone, 0, 0.116, 0.082, 0.218, 0.24, 0.157)
  for (const side of [-1, 1]) shape(grin, black, side * 0.09, 0.17, 0.232, 0.06, 0.063, 0.024)
  for (let i = -8; i <= 8; i++) {
    const y = 0.0015 * i * i
    shape(grin, blood, i * 0.023, y, 0.237, 0.027, 0.046, 0.02)
    shape(grin, bone, i * 0.023, y, 0.26, 0.009, 0.03, 0.01)
  }
  const claws = []
  for (const { fore } of rig.sides) {
    for (let i = -1; i <= 1; i++) {
      const claw = shape(fore, blood, i * 0.031, -0.438, 0.036, 0.011, 0.123, 0.014)
      claw.rotation.z = i * 0.12
      claws.push(claw)
    }
  }
  return (kind, time) => {
    for (const [i, mask] of faces.entries()) mask.visible = i === kind
    for (const claw of claws) claw.visible = kind >= 0
    if (kind < 0) return
    maw.scale.y = 1 + 0.14 * Math.sin(time * 11)
    hood.rotation.y = 0.28 * Math.sin(time * 2)
    rig.head.rotation.z = [0.54, -0.28, 0.18, -0.48][kind] + 0.06 * Math.sin(time * 4)
    rig.head.rotation.x = 0.1
    for (const [i, { arm, fore }] of rig.sides.entries()) {
      arm.rotation.x = -0.66 - 0.32 * Math.sin(time * 3 + i * 2)
      fore.rotation.x = -0.49
    }
  }
}

// One reusable transparent texture for pools, drag marks and scattered drops.
export function bloodTrail() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  const dot = (x, y, w, h, color) => {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fill()
  }
  for (let i = 0; i < 170; i++) {
    const a = Math.random() * Math.PI * 2,
      r = Math.random() ** 2 * 210
    const size = (1 - r / 215) ** 4 * 30 + Math.random() * 4
    dot(
      256 + Math.cos(a) * r,
      190 + Math.sin(a) * r * 0.67,
      size,
      size * 0.74,
      i % 4 ? '#66030aed' : '#910c11ca',
    )
  }
  dot(256, 190, 76, 52, '#39020bdd')
  for (let i = 0; i < 28; i++)
    dot(207 + Math.random() * 94, 285, 1 + Math.random() * 5, 80 + Math.random() * 132, '#740008a8')
  const mat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
  const plane = new T.PlaneGeometry(2.7, 2.7)
  const group = new T.Group()
  let index = 0
  for (let i = 0; i < 12; i++) {
    const stain = new T.Mesh(plane, mat)
    stain.visible = false
    group.add(stain)
  }
  return {
    begin() {
      scene.add(group)
    },
    add(x, y, z, angle) {
      const stain = group.children[index++ % group.children.length]
      stain.position.set(x, y + 0.022, z)
      stain.rotation.set(-Math.PI / 2, angle, 0, 'YXZ')
      stain.visible = true
    },
    reset() {
      scene.remove(group)
      for (const s of group.children) s.visible = false
    },
  }
}

// Clone only the attacking mask, sharing its geometry and materials with the pooled actor.
export function jumpScare() {
  const root = new T.Group()
  let age = 0,
    tilt = 0,
    attached = false
  function clear() {
    root.removeFromParent()
    root.clear()
    if (attached) cam.removeFromParent()
    attached = false
  }
  return {
    clear,
    show(mask, kind) {
      clear()
      const face = mask.clone()
      face.visible = true
      face.position.y = kind === 1 ? 0 : -0.105
      root.add(face)
      age = 0
      tilt = [0.48, -0.25, 0.12, -0.38][kind]
      attached = !cam.parent
      if (attached) scene.add(cam)
      cam.add(root)
      root.position.set(0, 0, -1.7)
    },
    frame(dt) {
      if (!root.parent) return
      age += dt
      if (age >= 0.78) return clear()
      const lunge = 1 - Math.pow(1 - Math.min(1, age / 0.16), 3)
      const recoil = Math.max(0, (age - 0.49) / 0.29)
      root.position.set(
        0.013 * Math.sin(age * 74),
        0.009 * Math.cos(age * 53),
        -1.7 + 1.08 * lunge - 2 * recoil ** 2,
      )
      root.rotation.set(
        0.05 * Math.cos(age * 39),
        0.07 * Math.sin(age * 40),
        tilt * (1 - 0.65 * lunge) + 0.04 * Math.sin(age * 72),
      )
      root.scale.setScalar(Math.min(1, cam.aspect * 1.5) * (1 - recoil ** 2))
    },
  }
}
