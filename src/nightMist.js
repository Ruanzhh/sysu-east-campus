import { T, cam, scene } from './engine.js'
import { wings, roomNumber, pitchY } from './xiaoyuanPlan.js'
import { frame as worldPoint } from './diningPlan.js'
import { dormDoor718, sidePoint } from './absence/story.js'
import { animatePerson, makeX } from './people.js'
import { clearLine, corridorClear } from './nightRules.js'

const wing = wings.find(w => w.id === 'B')
const lab = wing.rooms.find(r => roomNumber(wing.id, 2, r.n) === 'D301')
const labDoor = { ...worldPoint(wing.t, lab.gate, 2.95), level: wing.base + 2 * pitchY }
// The table switches sides with the round. Leave its chair and both pickups clear.
const library = [0, 1].map(seed => {
  const desk = sidePoint(seed, 2)
  return { ...desk, z: desk.z - 1.35 }
})
export function guideSpot(side, seed) {
  if (side === 1) return dormDoor718
  if (side === 2) return library[seed % 2]
  if (side === 3) return labDoor
}

// A personal glimpse at the edge of vision. Keep it out of combat and its seeded RNG.
export function mistGlimpse(ground, blocks) {
  let veil
  const point = new T.Vector3()
  let body, next, path, guiding
  const reached = new Set()
  const smooth = T.MathUtils.smoothstep
  function hide() {
    if (body) body.p.visible = false
    path = null
  }

  function reset() {
    hide()
    reached.clear()
    guiding = null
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
      // Walk across the view, trying the opposite direction near a wall.
      for (const sign of [side, -side]) {
        const dx = sign * Math.cos(angle) * 3.6, dz = -sign * Math.sin(angle) * 3.6
        if (walkable(a, b, dx, dz, h, y)) return { a, b, y, side, dx, dz }
      }
    }
  }

  function walkable(a, b, dx, dz, h, y) {
    for (let i = 1; i <= 16; i++) {
      const x = a + dx * i / 16, z = b + dz * i / 16
      if (ground.collision(x, z, 0, -.15, h) || Math.abs(ground.floorAt(x, z, h) - y) > .32) return false
    }
    return true
  }

  function guidePath(spot, x, z) {
    let { x: a, z: b, level: y } = spot
    let dx = 0, dz = -3.8
    if (spot === dormDoor718) {
      dx = 3.2 * Math.sin(.092)
      dz = 3.2 * Math.cos(.092)
    } else if (spot !== labDoor) {
      // Approach either desk from the west stair landing (-17.9, 35.5).
      dx = 4
      dz = (b - 35.5) * dx / (a + 17.9)
      a -= dx
      b -= dz
    }
    if (Math.hypot(x - a, z - b) < 2.8) return
    point.set(a, y + 1.3, b).project(cam)
    if (Math.abs(point.x) > .94 || Math.abs(point.y) > .94 || Math.abs(point.z) > 1) return
    point.set(a, y + 1.3, b)
    if (corridorClear(ground, cam.position, point, y) && walkable(a, b, dx, dz, y, y))
      return { a, b, y, dx, dz, side: 1 }
  }

  function frame(clock, allowed, x, z, h, yaw, device, chase, spot = null) {
    if (guiding !== spot) {
      guiding = spot
      hide()
      next = clock + (guiding ? .25 : 1.5)
    }
    if (spot && Math.hypot(x - spot.x, z - spot.z) <= 2.8) reached.add(spot)
    if (!allowed || reached.has(spot)) {
      hide()
      next = clock + 1.5
      return
    }
    if (!path && clock >= next) {
      path = guiding ? guidePath(spot, x, z) : findPath(x, z, h, yaw, device, chase)
      if (guiding) next = clock + (path ? 5.5 : 0.2)
      else next = clock + (path ? (chase ? 17 : device ? 5 : 6) + Math.random() * 2.5 : 0.5)
      if (!path) return
      path.start = clock
      if (!body) {
        ;({body, veil} = mistActor())
      }
      body.p.position.set(path.a, path.y, path.b)
      body.p.rotation.y = Math.atan2(path.dx, path.dz)
    }
    if (!path) return
    const t = clock - path.start
    // Ease into a steady walk and stop before fading. Sample stride by distance.
    const u = T.MathUtils.clamp(t - .6, 0, 3)
    const f = (u < .4 ? u*u/.8 : u > 2.6 ? 2.6 - (3-u)**2/.8 : u-.2) / 2.6
    const a = path.a + path.dx*f, b = path.b + path.dz*f
    const distance = Math.hypot(x - a, z - b)
    if (t >= 4 || distance <= (guiding ? 1.8 : 11)) {
      if (!chase && t < 2) next = clock + 1.5
      return hide()
    }

    const length = Math.hypot(path.dx, path.dz)
    body.p.position.set(a, ground.floorAt(a, b, h), b)
    animatePerson(body, length*f*3.85, length/2.6 * Math.min(1, u/.4, (3-u)/.4), null, clock)
    const turn = smooth(t, 0.68, 1.23)
    const look = Math.atan2(cam.position.x - a, cam.position.z - b) - body.p.rotation.y
    body.head.rotation.set(
      0.38 - 0.4 * turn,
      T.MathUtils.clamp(Math.atan2(Math.sin(look), Math.cos(look)), -.65, .65) * turn,
      path.side * (0.05 + 0.32 * turn),
      'YXZ',
    )
    body.p.visible = true
    const near = guiding ? smooth(distance, 1.8, 3.2) : smooth(distance, 11, 16)
    veil.opacity = 0.86 * near * smooth(t, 0, 0.5) * (1 - smooth(t, 3.1, 4))
  }
  return { frame, reset }
}

export function mistActor(){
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
  const body = makeX()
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
  return {body, veil}
}
