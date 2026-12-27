import { T, cam, scene } from './engine.js'
import { makeX } from './people.js'
import { clearLine, corridorClear } from './nightRules.js'

// A personal glimpse at the edge of vision. Keep it out of combat and its seeded RNG.
export function mistGlimpse(ground, blocks) {
  const veil = new T.MeshBasicMaterial({
    // Cool charcoal separates X from the blue-black campus fog without a halo.
    color: 0x494d59,
    transparent: true,
    depthWrite: false,
    fog: false,
  })
  // Fade from the feet into the fog. Use bind-pose height to keep the fade anchored to the legs.
  veil.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying float solidity;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nsolidity = smoothstep(-0.08, 0.92, position.y);',
      )
    shader.fragmentShader =
      'varying float solidity;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'diffuseColor.a *= solidity;\n#include <opaque_fragment>',
      )
  }
  const point = new T.Vector3()
  let body, next, path
  const smooth = T.MathUtils.smoothstep
  function hide() {
    if (body) body.p.visible = false
    path = null
  }

  function reset() {
    hide()
    next = 2 + Math.random() * 2
  }

  function findPath(x, z, h, yaw, device, chase) {
    const level = ground.floorAt(x, z, h)
    // Follow the actual view, including free-look, rather than placing X off-screen.
    cam.getWorldDirection(point)
    if (Math.hypot(point.x, point.z) > 0.1) yaw = Math.atan2(point.x, point.z)
    const side = Math.random() < 0.5 ? -1 : 1
    // Prefer the fog boundary. A narrow corridor should delay a sighting, never
    // force one into the player's immediate surroundings.
    const distance = T.MathUtils.clamp(0.95 / scene.fog.density, 26, 36)
    for (let i = 0; i < 22; i++) {
      const spread = chase ? .37 + Math.random()*.18 : i < 10 ? 0.09 + Math.random() * 0.22 : Math.random() * 0.13
      const angle = yaw + side * (i % 2 ? -1 : 1) * spread
      const d = i < 10 ? distance + Math.random() * 4 : i < 16 ? 22 + Math.random() * 4 : 17 + Math.random() * 5
      // In the third chapter, try a clear patch beside the active device first.
      const waiting = device && i < 6 && Math.abs(device.level-h) < 1
      const a = waiting ? device.x + 2.4*Math.sin(i*1.047) : x + Math.sin(angle) * d
      const b = waiting ? device.z + 2.4*Math.cos(i*1.047) : z + Math.cos(angle) * d
      if (waiting && (Math.hypot(x-a,z-b)<15 || Math.hypot(x-a,z-b)>35)) continue
      const y = ground.floorAt(a, b, h)
      if (Math.abs(y - level) > 2 || ground.collision(a, b, 0, 0, h)) continue
      point.set(a, y + 1.35, b)
      // A floor plan's outer box covers the entire room. Probe its actual walls inside.
      if (h ? !corridorClear(ground, cam.position, point, h) : !clearLine(cam.position, point, blocks)) continue
      point.project(cam)
      if (Math.abs(point.x) > 0.72 || Math.abs(point.y) > 0.82 || Math.abs(point.z) > 1) continue
      return { a, b, y, side }
    }
  }

  function frame(clock, allowed, x, z, h, yaw, device, chase) {
    if (!allowed) {
      hide()
      next = clock + 1.5
      return
    }
    if (!path && clock >= next) {
      path = findPath(x, z, h, yaw, device, chase)
      next = clock + (path ? (chase ? 17 : device ? 5 : 6) + Math.random()*2.5 : 0.5)
      if (!path) return
      path.start = clock
      if (!body) {
        body = makeX()
        body.p.scale.set(0.76, 1.08, 1)
        for (const [i, limb] of body.sides.entries()) {
          limb.arm.rotation.z = i ? 0.09 : -0.09
          limb.fore.rotation.x = -0.06
        }
        const model = body.p.children.find((child) => child.isSkinnedMesh)
        model.material = veil
        model.castShadow = false
        // One depth pass keeps overlapping limbs from darkening the translucent figure.
        const depth = model.clone(false)
        depth.material = new T.MeshBasicMaterial({ transparent: true, colorWrite: false })
        depth.renderOrder = -1
        depth.castShadow = false
        body.p.add(depth)
        body.p.name = 'X · 雾中剪影'
      }
      body.p.position.set(path.a, path.y, path.b)
      body.p.rotation.y = Math.atan2(x - path.a, z - path.b) + path.side * 0.82
    }
    if (!path) return
    const t = clock - path.start
    const distance = Math.hypot(x - path.a, z - path.b)
    if (t >= 4 || distance <= 11) {
      if (!chase && t < 2) next = clock + 1.5
      return hide()
    }

    // The body stays still. Only the head turns toward the camera.
    const turn = smooth(t, 0.68, 1.23)
    const look = Math.atan2(cam.position.x - path.a, cam.position.z - path.b) - body.p.rotation.y
    body.head.rotation.set(
      0.38 - 0.4 * turn,
      Math.atan2(Math.sin(look), Math.cos(look)) * turn,
      path.side * (0.05 + 0.32 * turn),
      'YXZ',
    )
    body.p.visible = true
    const near = smooth(distance, 11, 16)
    veil.opacity = 0.86 * near * smooth(t, 0, 0.5) * (1 - smooth(t, 3.1, 4))
  }
  return { frame, reset }
}
