import * as T from 'three'
import { floorAt, levels, overlaps } from './plan.js'

function reader() {
  // Narrow shoulders, a bowed head, a hanging card and dark wet hems.
  // Keep the face out of the direct light. The shelf ends do the reveal.
  const root = new T.Group()
  const cloth = new T.MeshLambertMaterial({ color: 0x66716b, emissive: 0x0d1617 })
  const dark = new T.MeshLambertMaterial({ color: 0x151718, emissive: 0x030407 })
  const pale = new T.MeshLambertMaterial({ color: 0xb2ada0, emissive: 0x272924 })
  const head = new T.Group()
  root.add(head)
  head.position.set(0, 1.476, 0.076)
  head.rotation.x = 0.486
  const clothTube = new T.CylinderGeometry(0.74, 1, 1, 12)
  const ball = new T.SphereGeometry(1, 13, 9)
  const cube = new T.BoxGeometry()
  function part(geo, mat, x, y, z, w, h, d, tilt = 0, roll = 0, parent = root) {
    const mesh = new T.Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    mesh.rotation.set(tilt, 0, roll)
    mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }
  part(clothTube, cloth, 0, 1.149, 0.013, 0.21, 0.584, 0.138, 0.185)
  part(ball, cloth, 0, 1.4, 0.069, 0.241, 0.117, 0.139)
  part(clothTube, dark, 0, 1.419, 0.091, 0.071, 0.17, 0.061, 0.286)
  part(ball, pale, 0, 0.141, 0.038, 0.116, 0.162, 0.124, 0, 0, head)
  part(ball, dark, 0, 0.196, 0.007, 0.143, 0.166, 0.157, 0, 0, head)
  for (let j = -5; j <= 5; j++)
    part(
      clothTube,
      dark,
      j * 0.022,
      0.036 + (j % 3) * 0.045,
      0.139 - Math.abs(j) * 0.009,
      0.018,
      0.287,
      0.022,
      -0.32,
      0,
      head,
    )
  const limbs = []
  for (const s of [-1, 1]) {
    part(clothTube, cloth, s * 0.223, 1.078, 0.109, 0.061, 0.723, 0.078, -0.09, s * 0.031)
    part(ball, pale, s * 0.238, 0.637, 0.151, 0.039, 0.108, 0.043)
    part(cube, dark, s * 0.045, 1.295, 0.21, 0.013, 0.306, 0.016, 0.049, s * -0.293)
    const leg = new T.Group()
    leg.position.set(s * 0.096, 0.897, 0)
    root.add(leg)
    part(clothTube, dark, 0, -0.418, 0, 0.083, 0.88, 0.084, 0, 0, leg)
    part(ball, dark, 0, -0.841, 0.05, 0.081, 0.059, 0.157, 0, 0, leg)
    limbs.push(leg)
  }
  part(cube, pale, 0, 1.092, 0.211, 0.077, 0.112, 0.016, 0.027)
  part(cube, dark, 0, 1.105, 0.22, 0.045, 0.056, 0.012)
  root.visible = false
  root.scale.setScalar(1.12)
  return { root, limbs, head }
}
const smooth = (t) => t * t * (3 - 2 * t)
// A glance through a wall in 318 must not spend 317's one-time reveal.
// Test the line to the reader at the real glass and sliding leaf.
function visibleInRoom(p, room, x, z) {
  const { entrance, half, glassStart } = room
  if (p.z <= entrance.z) return Math.abs(p.x - room.x) < half
  const crossing = p.x + (x - p.x) * ((entrance.z - p.z) / (z - p.z))
  if (crossing > glassStart && crossing < room.x + half) return true
  const leaf = Math.abs(crossing - entrance.leaf.x)
  return Math.abs(crossing - entrance.x) < 0.69 && (leaf < 0.47 || leaf > 0.7)
}
export function presence(library) {
  const actor = reader()
  library.scene.add(actor.root)
  const lamp = new T.Vector4()
  const stride = library.floors[3].stride
  let callback,
    projection = 0
  const events = library.floors.flatMap((f) => f.events.map((event) => ({ ...event, i: f.i })))
  function tick(p, t, dt, sound) {
    const floor = floorAt(p.y)
    lamp.w = 0
    stride.w = 0
    projection = 0
    actor.root.visible = false
    for (const d of library.floors[floor].doors) {
      if (d.t === Number(d.open)) continue
      // Reopen if somebody walks into a closing panel. The moving leaf
      // runs in front of the fixed jamb, never traps the player in the gap.
      const old = d.t
      d.t = T.MathUtils.clamp(old + dt * (d.open ? 1.72 : -1.41), 0, 1)
      d.move(smooth(d.t))
      if (overlaps(d.leaf, p.x, p.z)) {
        d.open = true
        d.move(smooth(old))
        d.t = old
      }
    }
    function dim(x, y, z, amount) {
      lamp.set(x, y, z, Math.min(1, Math.max(0, amount)))
    }
    for (const e of events) {
      if (e.i !== floor && !(e.type === 'chair' && floor === 1)) continue
      const dist = Math.hypot(p.x - e.x, p.z - e.z)
      const look = ((e.x - p.x) * Math.sin(p.yaw) + (e.z - p.z) * Math.cos(p.yaw)) / (dist || 1)
      const trigger = (name) => {
        if (e.start == null) {
          e.start = t
          sound?.play(name, p, e.x, e.z)
        }
      }
      if (e.type === 'chair') {
        if (p.y > 0.5 && p.y < 5.33 && Math.hypot(p.x, p.z) < 14.2) trigger('chair')
        if (e.start != null && !e.done) {
          const s = Math.min(1, (t - e.start) * 1.27)
          e.move(smooth(s))
          e.done = s === 1
        }
      }
      if (e.type === 'projector' && Math.abs(p.x) < 10.92 && p.z < -15.12) {
        if (look > 0.58) trigger('relay')
        if (e.start == null) continue
        const elapsed = t - e.start
        projection = elapsed < 1.18 || elapsed > 9.7 ? 0 : elapsed < 4.5 ? 1 : 2
        if (projection === 2) {
          if (!e.done) {
            sound?.play('relay', p, 0, -17)
            e.done = true
          }
          actor.root.visible = true
          actor.root.position.set(0.85, 0, 0.12)
          actor.root.rotation.y = -0.19
          actor.head.rotation.y = 0.016
          for (const limb of actor.limbs) limb.rotation.x = 0
        }
      }
      if (e.type === 'booking') {
        const x = e.x + 0.486,
          z = e.z - 2.85
        if (dist < 8.9 && look > 0.66 && Math.abs(p.pitch) < 0.58 && visibleInRoom(p, e, x, z))
          trigger('knocks')
        const elapsed = e.start == null ? 0 : t - e.start
        if (elapsed > 1.9) dim(e.x, levels[2] + 2, e.z, (elapsed - 1.9) * 4.3)
        if (elapsed < 2.12 && dist > 1.3) {
          actor.root.visible = true
          actor.root.position.set(x, levels[2] + 0.04, z)
          actor.root.rotation.y = 0.38
          actor.head.rotation.y = 0.186 + Math.min(1.12, elapsed)
          for (const l of actor.limbs) l.rotation.x = 0
        }
      }
      if (e.type === 'stacks') {
        if (
          dist < 10.52 &&
          look > 0.82 &&
          Math.abs(p.pitch) < 0.56 &&
          p.z < -2.9 &&
          p.x > 15.47 &&
          p.x < 17.73
        )
          trigger('stacks')
        if (e.start != null) {
          const elapsed = t - e.start
          const travel = T.MathUtils.clamp((elapsed - 0.38) / 1.6, 0, 1)
          if (elapsed < 2 && dist > 1.43) {
            const angle = 0.438 * Math.sin(elapsed * 8.5)
            const sine = Math.abs(Math.sin(angle)),
              cosine = Math.cos(angle)
            // Lower the pelvis during a long stride. Match the bottom of
            // the tilted shoe ellipsoid to the floor, not its centre.
            const sole = 0.897 - 0.841 * cosine - 0.05 * sine - Math.hypot(0.059 * cosine, 0.157 * sine)
            actor.root.visible = true
            actor.root.position.set(14.61 + 5.43 * travel, levels[3] - sole * actor.root.scale.y, -0.294)
            actor.root.rotation.y = 1.5
            actor.head.rotation.y = -0.69
            actor.limbs[0].rotation.x = angle
            actor.limbs[1].rotation.x = -angle
            stride.set(
              actor.root.position.x + 0.05,
              actor.root.position.z,
              0.841 * sine * actor.root.scale.y,
              1,
            )
          }
          // A single breaker drop after the last step, then a slow return.
          const pulse =
            T.MathUtils.smoothstep(elapsed, 1.5, 1.79) *
            (1 - T.MathUtils.smoothstep(elapsed, 2.33, 3.69))
          if (pulse) dim(e.x, levels[3] + 2, e.z, pulse)
        }
      }
      if (e.type === 'paper' && dist < 4.2) trigger('paper')
    }
    if (callback != null && floor === 1) {
      const t0 = t - callback
      if (t0 > 2.3) callback = undefined
      else dim(-7.28, levels[1] + 2, -17.94, Math.min(t0 * 2.72, (2.3 - t0) * 2))
    }
    return lamp
  }
  return {
    tick,
    get projection() {
      return projection
    },
    phone(t) {
      callback = t
    },
  }
}
