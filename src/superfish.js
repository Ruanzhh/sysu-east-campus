import { T, V, group, oval, rod, combine, paintedTexture, cam, mu, mw } from './engine.js'
import { terrain } from './terrain.js'

function badge(alert) {
  const map = paintedTexture(512, 144, (c) => {
    const accent = alert ? '#ff6871' : '#62ecd8'
    c.fillStyle = alert ? '#471327' : '#082830'
    c.strokeStyle = accent
    c.lineWidth = 5
    c.beginPath()
    c.roundRect(5, 5, 502, 109, 54)
    c.fill()
    c.stroke()
    c.fillStyle = accent
    c.beginPath()
    c.moveTo(238, 122)
    c.lineTo(274, 122)
    c.lineTo(256, 141)
    c.fill()
    c.beginPath()
    c.arc(63, 59, 41, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = '#102630'
    for (const s of [-1, 1]) {
      c.beginPath()
      c.ellipse(63 + 12 * s, 45, 6, 17, s * 0.34, 0, 2 * Math.PI)
      c.fill()
    }
    c.beginPath()
    c.ellipse(63, 67, 19, 17, 0, 0, 2 * Math.PI)
    c.fill()
    c.fillStyle = '#fff'
    for (const s of [-1, 1]) c.fillRect(60 + s * 8, 63, 6, 5)
    c.font = 'bold 77px Arial, sans-serif'
    c.fillText('superfish', 125, 84, 350)
  })
  return new T.SpriteMaterial({ map, depthWrite: false, fog: false })
}

// Local roaming character, like the pedestrians. The room receives the resulting player pose.
function kangaroo() {
  const root = group()
  const body = group(root),
    legs = group(root),
    arms = group(root),
    tail = group(root)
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
    oval(fur, 0.32 * t * t, 0.58 * (1 - t) ** 2 + 0.075, -0.21 - 1.35 * t, r, r, r + 0.135, tail)
  }
  shape(teal, 0, 1.57, 0, 0.365, 0.115, 0.329)
  shape(0xffc340, 0, 1.56, 0.32, 0.091, 0.091, 0.045)
  shape(fur, 0, 1.96, 0.03, 0.39, 0.415, 0.353)
  shape(cream, 0, 1.836, 0.328, 0.258, 0.177, 0.235)
  shape(dark, 0, 1.924, 0.535, 0.113, 0.073, 0.065)
  for (const s of [-1, 1]) {
    oval(fur, s * 0.31, 0.68, 0.07, 0.225, 0.383, 0.306, legs).rotation.x = 0.44
    rod(fur, [s * 0.31, 0.6, 0.17], [s * 0.33, 0.16, -0.2], 0.117, legs)
    oval(dark, s * 0.33, 0.105, 0.13, 0.153, 0.111, 0.445, legs)
    rod(fur, [s * 0.294, 1.426, 0], [s * 0.494, 1.13, 0.126], 0.119, arms)
    rod(fur, [s * 0.494, 1.13, 0.126], [s * 0.365, 1.318, 0.409], 0.089, arms)
    oval(teal, s * 0.358, 1.32, 0.423, 0.131, 0.149, 0.144, arms)
    shape(fur, s * 0.229, 2.44, 0, 0.127, 0.396, 0.098).rotation.z = -s * 0.31
    shape(0xffad8d, s * 0.229, 2.46, 0.055, 0.081, 0.312, 0.059).rotation.z = -s * 0.31
    shape(dark, s * 0.18, 2.052, 0.324, 0.102, 0.113, 0.068)
    shape(0xff4939, s * 0.18, 2.052, 0.378, 0.062, 0.066, 0.039)
    shape(cream, s * 0.164, 2.079, 0.41, 0.02, 0.02, 0.012)
    shape(dark, s * 0.178, 2.175, 0.303, 0.122, 0.023, 0.031).rotation.z = s * 0.24
  }
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  for (const [part, pivot] of [
    [body, 0.8],
    [arms, 1.42],
    [legs, 0.72],
    [tail, 0.62],
  ]) {
    combine(part, material)
    part.children[0].position.y = -pivot
    part.children[0].castShadow = true
    part.position.y = pivot
  }
  const normal = badge(false),
    alert = badge(true)
  const label = new T.Sprite(normal)
  root.add(label)
  const lasers = group(body, 0, -0.8, 0)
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
  function pose(x, y, z, firing, time, lift, bend) {
    const breath = 0.023 * Math.sin(4 * time)
    const rise = lift - bend + breath
    legs.position.y = 0.72 + lift
    legs.rotation.x = -0.58 * lift
    body.position.y = 0.8 + rise
    body.rotation.x = firing ? 0.13 : 0.26 * lift + bend
    arms.position.y = 1.42 + rise
    arms.rotation.x = firing ? -0.68 : 0.71 * lift + 3 * breath
    tail.position.y = 0.62 + lift
    tail.rotation.x = 0.46 * lift + bend
    tail.rotation.y = 0.22 * Math.sin(time * 3)
    label.material = firing ? alert : normal
    label.position.y = 3.18 + lift
    const w = T.MathUtils.clamp(cam.position.distanceTo(root.position) * 0.19, 1.45, 4.6)
    label.scale.set(w, (w * 144) / 512, 1)
    label.position.y += (w - 1.45) * 0.14
    lasers.visible = firing
    if (firing) {
      lasers.worldToLocal(target.set(x, y + 1.25, z))
      for (const ray of lasers.children) {
        const delta = target.clone().sub(ray.position)
        ray.scale.y = delta.length()
        ray.quaternion.setFromUnitVectors(axis, delta.normalize())
      }
    }
  }
  return { root, pose }
}

export function createSuperfish(
  { collision, isEntry, roadHeight, toast, teleport },
  random = Math.random,
) {
  let model,
    delay = 12 + random() * 15,
    lifetime = 0,
    firing = 0,
    clock = 0,
    rest = 0,
    hop
  const { sin, cos, atan2, hypot } = Math
  function paved(x, z) {
    // The terrain mask uses 221 for plazas and 255 for roads.
    return terrain(mu(x), mw(z)) >= 220 && !isEntry(x, z, 1) && !collision(x, z, 0, 0.6, 0)
  }
  function planHop(bearing, chasing) {
    const p = model.root.position
    const stride = chasing ? 2.15 : 1.3 + random() * 0.65
    // Check the entire stride, including the space between takeoff and landing.
    for (const offset of [0, 0.46, -0.46, 1, -1, 1.57, -1.57, Math.PI]) {
      const angle = bearing + offset
      const dx = stride * sin(angle),
        dz = stride * cos(angle)
      let clear = true,
        height = p.y
      for (let i = 1; i <= 6; i++) {
        const X = p.x + (dx * i) / 6,
          Z = p.z + (dz * i) / 6
        const next = roadHeight(X, Z)
        if (!paved(X, Z) || Math.abs(next - height) > 0.14) {
          clear = false
          break
        }
        height = next
      }
      if (clear) return { angle, x: p.x, z: p.z, dx, dz, elapsed: 0, chasing }
    }
  }
  function move(dt, bearing, distance) {
    const root = model.root
    const chasing = distance < 16
    rest -= dt
    if (!hop && !firing && rest <= 0 && distance > 8) {
      const course = chasing ? bearing : root.rotation.y + (random() - 0.5) * 1.3
      hop = planHop(course, chasing)
      if (!hop) rest = 0.65
    }
    const aim = hop?.angle ?? (chasing ? bearing : root.rotation.y)
    const diff = aim - root.rotation.y
    const turn = atan2(sin(diff), cos(diff))
    root.rotation.y += T.MathUtils.clamp(turn, -dt * 6, dt * 6)
    if (!hop || (!hop.elapsed && Math.abs(turn) > 0.3 && !firing)) return [0, 0]
    hop.elapsed += dt
    // Crouch, follow a ballistic arc, then absorb the landing with planted feet.
    const u = T.MathUtils.clamp((hop.elapsed - 0.12) / 0.52, 0, 1)
    const lift = 4 * u * (1 - u) * (hop.chasing ? 0.55 : 0.39)
    const bend =
      0.12 * sin(Math.PI * Math.min(1, hop.elapsed / 0.12)) +
      0.1 * sin(Math.PI * T.MathUtils.clamp((hop.elapsed - 0.64) / 0.14, 0, 1))
    const X = hop.x + hop.dx * u,
      Z = hop.z + hop.dz * u
    root.position.set(X, roadHeight(X, Z), Z)
    if (hop.elapsed >= 0.78) {
      rest = hop.chasing ? 0.04 : 0.25 + random() * 0.85
      hop = null
    }
    return [lift, bend]
  }
  function vanish() {
    model.root.visible = false
    lifetime = firing = 0
    delay = 35 + random() * 50
  }
  let snapshot
  function step(dt, allowed, x, z, heading, remote) {
    snapshot = undefined
    if (remote) {
      lifetime = firing = 0
      const data = remote.state?.[0]
      if (remote.hide || data?.[0] !== 4) {
        if (model) model.root.visible = false
        return
      }
      const [, a, h, b, angle, tx, ty, tz, shot, t, lift, bend] = data.map((n) => n / 100)
      model ??= kangaroo()
      model.root.visible = true
      model.root.position.set(a, h, b)
      model.root.rotation.y = angle
      model.pose(tx, ty, tz, shot > 0, t, lift, bend)
      return
    }
    if (model && !lifetime) model.root.visible = false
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
        if (!paved(X, Z)) continue
        model ??= kangaroo()
        model.root.position.set(X, roadHeight(X, Z), Z)
        model.root.rotation.y = atan2(x - X, z - Z)
        hop = null
        rest = 0.55
        clock = 0
        model.root.visible = true
        lifetime = 22 + random() * 16
        break
      }
      if (!lifetime) return
    }
    const p = model.root.position
    clock += dt
    const [lift, bend] = move(dt, atan2(x - p.x, z - p.z), hypot(x - p.x, z - p.z))
    const distance = hypot(x - p.x, z - p.z)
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
    if (firing) model.root.rotation.y = atan2(x - p.x, z - p.z)
    snapshot = [
      [
        4,
        ...[p.x, p.y, p.z, model.root.rotation.y, x, y, z, firing, clock, lift, bend].map((n) =>
          Math.round(n * 100),
        ),
      ],
    ]
    model.pose(x, y, z, firing > 0, clock, lift, bend)
  }
  return {
    step,
    snapshot: () => snapshot,
    get position() {
      return model?.root.visible ? model.root.position : null
    },
  }
}
