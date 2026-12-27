import { T, scene, cam } from './engine.js'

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

// Keep the attacker’s face readable even when the player has turned off the flashlight.
export function jumpScare() {
  const portrait = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })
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
    show(face, kind) {
      clear()
      face.rotation.set(0, 0, 0)
      face.position.set(0, [0, 0.075, 0, -0.16][kind], 0)
      face.scale.setScalar([1.1, 0.83, 0.94, 1.5][kind])
      face.traverse((o) => {
        if (!o.isMesh) return
        o.material = o.material.vertexColors ? portrait : o.material
        o.castShadow = false
      })
      root.add(face)
      age = 0
      tilt = [0.48, -0.25, 0.12, -0.38][kind]
      attached = !cam.parent
      if (attached) scene.add(cam)
      cam.add(root)
      root.position.set(0, 0, -1.7)
    },
    frame(dt, absolute) {
      if (!root.parent) return
      age = absolute ?? age + dt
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
