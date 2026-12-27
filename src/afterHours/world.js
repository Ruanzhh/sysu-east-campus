import * as T from 'three'
import { floorKit } from './builder.js'
import { press } from './print.js'
import { nightSky, softDot } from './nightSky.js'
import { gritTexture, randomStream } from './light.js'
import { levels, floorAt } from './plan.js'
import { shell } from './shell.js'
import { furnish } from './rooms.js'
import { prints } from './traces.js'
import { projector } from './projector.js'

export function makeLibrary(gl, compact = false) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x142932)
  scene.fog = new T.FogExp2(0x152631, 0.027)
  const eye = new T.PerspectiveCamera(68, 1, 0.048, 110)
  const clock = { value: 0 }
  const uniforms = {
    stains: { value: gritTexture() },
    exposure: { value: 1 },
    outage: { value: new T.Vector4() },
  }
  const assets = {
    uniforms,
    maps: [],
    press: press(compact ? 0.65 : 1),
    window: nightSky(clock),
    glow: softDot(),
    glass: new T.MeshPhongMaterial({
      color: 0x89b4af,
      emissive: 0x163239,
      opacity: 0.25,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      specular: 0xacddd7,
      shininess: 60,
    }),
  }
  const floors = levels.map((_, i) => {
    const stage = floorKit(i, assets)
    shell(stage)
    furnish(stage)
    const floor = stage.build()
    scene.add(floor.room)
    return floor
  })
  prints(scene)
  const film = projector(floors[0].contents, clock)
  const beam = new T.SpotLight(0xffefcd, 8.1, 23, 0.43, 0.63, 1.23)
  beam.shadow.mapSize.set(768, 768)
  beam.shadow.camera.near = 0.155
  beam.shadow.bias = -0.00014
  beam.shadow.normalBias = 0.023
  scene.add(beam, beam.target)
  // A few motes are visible in the beam, especially against the dark stacks.
  const rand = randomStream(43),
    particles = new T.BufferGeometry()
  const flecks = []
  for (let j = 0; j < 1700; j++) flecks.push(rand() * 24 - 12, rand() * 11 - 5.5, rand() * 24 - 12)
  particles.setAttribute('position', new T.Float32BufferAttribute(flecks, 3))
  const dust = new T.Points(
    particles,
    new T.PointsMaterial({
      color: 0xd4d9cf,
      size: 0.022,
      map: assets.glow,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(dust)
  const forward = new T.Vector3()
  let head
  function draw(p, options, dt) {
    const { time = 0, sway = 0, torch = true, exposure = 1, shadows = true, outage } = options
    const active = floorAt(p.y)
    // All five balconies remain visible across the atrium. Furniture is
    // batched separately from the shell and culled outside the nearer levels.
    for (const f of floors) f.contents.visible = Math.abs(f.i - active) <= 1
    const aspect = gl.domElement.width / gl.domElement.height
    if (eye.aspect !== aspect) {
      eye.aspect = aspect
      eye.fov = aspect < 0.9 ? 82 : 68
      eye.updateProjectionMatrix()
    }
    clock.value = time
    uniforms.exposure.value = exposure
    if (outage) uniforms.outage.value.copy(outage)
    else uniforms.outage.value.w = 0
    if (head == null || !dt || Math.abs(head - p.y) > 1) head = p.y
    else head = T.MathUtils.damp(head, p.y, 22, dt)
    eye.position.set(p.x, head + 1.615 + sway, p.z)
    eye.rotation.set(p.pitch, p.yaw + Math.PI, 0, 'YXZ')
    eye.getWorldDirection(forward)
    beam.castShadow = shadows
    beam.intensity = torch ? 8.1 : 0
    beam.position.copy(eye.position).addScaledVector(forward, 0.05)
    beam.position.y -= 0.12
    beam.target.position.copy(eye.position).addScaledVector(forward, 8)
    dust.visible = torch
    dust.position.set(
      Math.round(p.x / 10) * 10,
      head + Math.sin(time * 0.5) * 0.24,
      Math.round(p.z / 10) * 10,
    )
    dust.rotation.y = time * 0.021
    film.update(gl, scene, options.projection ?? 0, beam, dust)
    gl.render(scene, eye)
  }
  function dispose() {
    film.dispose()
    const trash = new Set([beam.shadow, uniforms.stains.value, ...assets.maps, ...assets.press.sheets])
    scene.traverse((o) => {
      if (o.isInstancedMesh) trash.add(o)
      if (o.geometry && !o.isSprite) trash.add(o.geometry)
      if (o.material) {
        trash.add(o.material)
        if (o.material.map && !o.material.map.isRenderTargetTexture) trash.add(o.material.map)
      }
    })
    for (const r of trash) r.dispose()
    scene.clear()
  }
  return { floors, scene, draw, dispose }
}
