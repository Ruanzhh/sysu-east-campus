import { T, cam, scene } from './engine.js'
import { makePerson, animatePerson } from './people.js'
import { clearLine } from './nightRules.js'

// A personal glimpse at the edge of vision. Keep it out of combat and its seeded RNG.
export function mistGlimpse(ground, blocks) {
  const veil = new T.MeshBasicMaterial({
    color: 0xa3b5be,
    transparent: true,
    depthWrite: false,
    fog: false,
  })
  const point = new T.Vector3()
  let body, next, path

  function reset() {
    if (body) body.p.visible = false
    path = null
    next = 9 + Math.random() * 7
  }

  function findPath(x, z, h, yaw) {
    const level = ground.floorAt(x, z, h)
    const side = Math.random() < 0.5 ? -1 : 1
    for (let i = 0; i < 6; i++) {
      const angle = yaw + side * (i % 2 ? -1 : 1) * (0.14 + Math.random() * 0.28)
      const d = 17 + Math.random() * 8
      const a = x + Math.sin(angle) * d
      const b = z + Math.cos(angle) * d
      const dx = Math.cos(angle) * side
      const dz = -Math.sin(angle) * side
      let clear = true
      for (const offset of [-2, 0, 2]) {
        const u = a + dx * offset
        const v = b + dz * offset
        const y = ground.floorAt(u, v, h)
        point.set(u, y + 1.3, v)
        if (
          Math.abs(y - level) > 2 ||
          ground.collision(u, v, 0, 0, h) ||
          !clearLine(cam.position, point, blocks)
        ) {
          clear = false
          break
        }
        point.project(cam)
        if (Math.abs(point.x) > 0.96 || Math.abs(point.y) > 0.88 || Math.abs(point.z) > 1) {
          clear = false
          break
        }
      }
      if (clear) return { a, b, dx, dz, h }
    }
  }

  function frame(clock, allowed, x, z, h, yaw) {
    if (!allowed) {
      if (body) body.p.visible = false
      path = null
      next = Math.max(next, clock + 3)
      return
    }
    if (!path && clock >= next) {
      path = findPath(x, z, h, yaw)
      next = clock + (path ? 24 + Math.random() * 22 : 4)
      if (!path) return
      path.start = clock
      if (!body) {
        body = makePerson()
        body.p.children.find((child) => child.isSkinnedMesh).material = veil
        body.p.scale.set(0.87, 1.16, 0.87)
      }
      body.p.rotation.y = Math.atan2(path.dx, path.dz)
    }
    if (!path) return
    const t = Math.max(0, (clock - path.start) / 0.85)
    if (t >= 1) {
      body.p.visible = false
      path = null
      return
    }
    const u = path.a + (4 * t - 2) * path.dx
    const v = path.b + (4 * t - 2) * path.dz
    body.p.position.set(u, ground.floorAt(u, v, path.h), v)
    body.p.visible = true
    animatePerson(body, t * 11, 4.7, null, clock)
    veil.opacity = 0.46 * Math.sin(Math.PI * t) * (0.88 + 0.12 * Math.cos(35 * t))
  }
  return { frame, reset }
}
