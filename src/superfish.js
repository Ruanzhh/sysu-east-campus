import { T, V, group, oval, rod, combine, sign, cam, mu, mw } from './engine.js'
import { terrain } from './terrain.js'

// Local roaming character, like the pedestrians. The room receives the resulting player pose.
function kangaroo() {
  const root = group()
  const body = group(root)
  const fur = 0xc46a35,
    cream = 0xffdda0,
    dark = 0x392133,
    teal = 0x05636c
  const shape = (color, ...args) => oval(color, ...args, body)
  shape(fur, 0, 1.03, 0, 0.42, 0.65, 0.36)
  shape(cream, 0, 1.04, 0.16, 0.34, 0.53, 0.25)
  shape(0xe19a54, 0, 0.9, 0.29, 0.32, 0.26, 0.16)
  shape(cream, 0, 1.035, 0.357, 0.29, 0.045, 0.103)
  // Tapered tail balances the bent hind legs.
  for (let i = 0; i < 10; i++) {
    const t = i / 9,
      r = 0.238 - 0.187 * t
    shape(fur, 0.32 * t * t, 0.58 * (1 - t) ** 2 + 0.075, -0.21 - 1.35 * t, r, r, r + 0.135)
  }
  shape(teal, 0, 1.57, 0, 0.365, 0.115, 0.329)
  shape(0xffc340, 0, 1.56, 0.32, 0.091, 0.091, 0.045)
  shape(fur, 0, 1.96, 0.03, 0.39, 0.415, 0.353)
  shape(cream, 0, 1.836, 0.328, 0.258, 0.177, 0.235)
  shape(dark, 0, 1.924, 0.535, 0.113, 0.073, 0.065)
  for (const s of [-1, 1]) {
    shape(fur, s * 0.31, 0.68, 0.07, 0.225, 0.383, 0.306).rotation.x = 0.44
    rod(fur, [s * 0.31, 0.6, 0.17], [s * 0.33, 0.16, -0.2], 0.117, body)
    shape(dark, s * 0.33, 0.105, 0.13, 0.153, 0.111, 0.445)
    rod(fur, [s * 0.294, 1.426, 0], [s * 0.494, 1.13, 0.126], 0.119, body)
    rod(fur, [s * 0.494, 1.13, 0.126], [s * 0.365, 1.318, 0.409], 0.089, body)
    shape(teal, s * 0.358, 1.32, 0.423, 0.131, 0.149, 0.144)
    shape(fur, s * 0.229, 2.44, 0, 0.127, 0.396, 0.098).rotation.z = -s * 0.31
    shape(0xffad8d, s * 0.229, 2.46, 0.055, 0.081, 0.312, 0.059).rotation.z = -s * 0.31
    shape(dark, s * 0.18, 2.052, 0.324, 0.102, 0.113, 0.068)
    shape(0xff4939, s * 0.18, 2.052, 0.378, 0.062, 0.066, 0.039)
    shape(cream, s * 0.164, 2.079, 0.41, 0.02, 0.02, 0.012)
    shape(dark, s * 0.178, 2.175, 0.303, 0.122, 0.023, 0.031).rotation.z = s * 0.24
  }
  combine(body, new T.MeshLambertMaterial({ vertexColors: true }))
  const label = sign('superfish', 0, 3.12, 0, 1.64, 0.38, 0, '#073d46', '#ffdf88', root)
  const lasers = group(root)
  const axis = V(0, 1, 0)
  for (const s of [-1, 1]) {
    const ray = group(lasers, s * 0.18, 2.052, 0.38)
    for (const glow of [false, true]) {
      const r = glow ? 0.083 : 0.024
      const beam = new T.Mesh(
        new T.CylinderGeometry(r, r, 1, 8),
        new T.MeshBasicMaterial({
          color: glow ? 0xff1532 : 0xffebe0,
          transparent: glow,
          opacity: glow ? 0.52 : 1,
          depthWrite: !glow,
        }),
      )
      beam.position.y = 0.5
      ray.add(beam)
    }
  }
  const target = new T.Vector3()
  function face(x, y, z, firing) {
    root.rotation.y = Math.atan2(x - root.position.x, z - root.position.z)
    label.rotation.y =
      Math.atan2(cam.position.x - root.position.x, cam.position.z - root.position.z) - root.rotation.y
    lasers.visible = firing
    if (firing) {
      root.worldToLocal(target.set(x, y + 1.25, z))
      for (const ray of lasers.children) {
        const delta = target.clone().sub(ray.position)
        ray.scale.y = delta.length()
        ray.quaternion.setFromUnitVectors(axis, delta.normalize())
      }
    }
  }
  return { root, face }
}

export function createSuperfish(
  { collision, isEntry, roadHeight, toast, teleport },
  random = Math.random,
) {
  let model,
    delay = 12 + random() * 15,
    lifetime = 0,
    firing = 0
  function vanish() {
    model.root.visible = false
    lifetime = firing = 0
    delay = 35 + random() * 50
  }
  function step(dt, allowed, x, z, heading) {
    if (!allowed) {
      if (lifetime) vanish()
      return
    }
    if (!lifetime) {
      delay -= dt
      if (delay > 0) return
      delay = 3
      for (let i = 0; i < 48; i++) {
        const a = heading + (random() - 0.5) * (i < 24 ? 1.35 : 2 * Math.PI)
        const r = 13 + random() * 20
        const X = x + r * Math.sin(a),
          Z = z + r * Math.cos(a)
        // Paved plazas and road surfaces are 221 and 255 in the terrain mask.
        if (terrain(mu(X), mw(Z)) < 220 || isEntry(X, Z, 1) || collision(X, Z, 0, 0.6, 0)) continue
        model ??= kangaroo()
        model.root.position.set(X, roadHeight(X, Z), Z)
        model.root.visible = true
        lifetime = 22 + random() * 16
        break
      }
      if (!lifetime) return
    }
    const p = model.root.position
    const distance = Math.hypot(x - p.x, z - p.z)
    const y = roadHeight(x, z)
    if (!firing) {
      lifetime -= dt
      if (lifetime <= 0 || distance > 65) return vanish()
      if (distance <= 8 && Math.abs(y - p.y) < 1.8) {
        let clear = true
        for (let d = 0.4; d < distance; d += 0.4) {
          const t = d / distance
          if (collision(p.x + (x - p.x) * t, p.z + (z - p.z) * t, 1.9 - 0.65 * t, -0.49, 0)) {
            clear = false
            break
          }
        }
        if (clear) {
          firing = 0.75
          toast('superfish · 镭射眼锁定！')
        }
      }
    } else if ((firing -= dt) <= 0) {
      vanish()
      teleport()
      return
    }
    model.face(x, y, z, firing > 0)
  }
  return { step }
}
