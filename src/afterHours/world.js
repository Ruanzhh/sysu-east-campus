import * as T from 'three'
import { floorKit } from './builder.js'
import { press } from './print.js'
import { nightSky, softDot, contactMap } from './nightSky.js'
import { gritTexture, randomStream } from './light.js'
import { levels, floorAt } from './plan.js'
import { shell } from './shell.js'
import { furnish } from './rooms.js'
import { prints } from './traces.js'
import { projector } from './projector.js'
import surfaceUrl from './surfaces/surface.webp'
import finishUrl from './surfaces/finish.webp'

// Decode only when entering this mode. Keep the original base colours
// until both maps are ready, including on slow or disconnected clients.
function surfaces(compact) {
  const loader = new T.TextureLoader()
  const mapsReady = { value: 0 }
  function load(url) {
    const tex = loader.load(url, (t) => {
      if (compact) {
        const c = document.createElement('canvas')
        c.width = c.height = t.image.width / 2
        c.getContext('2d').drawImage(t.image, 0, 0, c.width, c.height)
        t.image = c
      }
      mapsReady.value++
    })
    tex.anisotropy = compact ? 2 : 4
    return { value: tex }
  }
  return { mapsReady, surfaces: load(surfaceUrl), finishes: load(finishUrl) }
}

export function makeLibrary(gl, compact = false) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x071318)
  scene.fog = new T.FogExp2(0x0a191e, 0.032)
  const eye = new T.PerspectiveCamera(68, 1, 0.048, 110)
  const clock = { value: 0 }
  const uniforms = {
    ...surfaces(compact),
    stains: { value: gritTexture() },
    exposure: { value: 1 },
    outage: { value: new T.Vector4() },
    circuit: { value: new T.Vector3() },
  }
  const assets = {
    uniforms,
    maps: [uniforms.surfaces.value, uniforms.finishes.value],
    press: press(compact ? 0.65 : 1),
    window: nightSky(clock),
    glow: softDot(),
    contact: contactMap(),
    glass: new T.MeshPhongMaterial({
      color: 0x89b4af,
      emissive: 0x0b1619,
      opacity: 0.15,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      specular: 0x587a78,
      shininess: 41,
    }),
  }
  // Smudges belong to the glazing and only pick up the light on the pane.
  // Mirror alternate panels to avoid a repeating wipe across the corridor.
  assets.glass.onBeforeCompile = (shader) => {
    shader.uniforms.wipe = { value: assets.contact }
    shader.vertexShader =
      'varying vec2 vPane;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\nvPane=vec2(gl_InstanceID%2==0?uv.x:1.-uv.x,uv.y);',
      )
    shader.fragmentShader =
      'varying vec2 vPane; uniform sampler2D wipe;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nfloat marks=texture2D(wipe,vec2(.504,.004)+vPane*.492).a;\ndiffuseColor.a*=.9+1.45*marks;',
      )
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
  const beam = new T.SpotLight(0xffefd6, 1, 20, 0.42, 0.51, 1.32)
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
    const cut = uniforms.outage.value,
      area = uniforms.circuit.value
    cut.w = 0
    if (outage?.w) {
      cut.copy(outage)
      // The same circuit feeds an entire fluorescent fitting. Include the
      // light projected past the 317 window, but leave adjacent rooms live.
      if (active === 2) {
        cut.z += 1.63
        area.set(3.19, 2.24, 6.72)
      } else if (active === 3) area.set(3.38, 2.24, 4.69)
      else area.set(3.84, 2.24, 3.84)
    }
    // All five balconies remain visible across the atrium. Furniture is
    // batched separately from the shell and culled outside the nearer levels.
    for (const f of floors) {
      f.contents.visible = Math.abs(f.i - active) <= 1
      // Keep the heavy book and desk batches out of both the main and
      // the torch passes on other floors. Load them before a stair landing.
      f.detail.visible = Math.abs(p.y - levels[f.i]) < 3.9
      // Halos are additive sprites. They must follow the power cut too,
      // especially the work lamp on the book cart.
      for (const sprite of f.halos) {
        const q = sprite.position
        const distance = cut.w
          ? Math.max(
              Math.abs(q.x - cut.x) - area.x,
              Math.abs(q.y + levels[f.i] - cut.y) - area.y,
              Math.abs(q.z - cut.z) - area.z,
            )
          : 1
        const drop = cut.w * (1 - T.MathUtils.smoothstep(distance, 0, 0.86))
        sprite.material.opacity = sprite.userData.peak * (1 - drop)
      }
    }
    const aspect = gl.domElement.width / gl.domElement.height
    if (eye.aspect !== aspect) {
      eye.aspect = aspect
      eye.fov = aspect < 0.9 ? 82 : 68
      eye.updateProjectionMatrix()
    }
    clock.value = time
    uniforms.exposure.value = exposure
    if (head == null || !dt || Math.abs(head - p.y) > 1) head = p.y
    else head = T.MathUtils.damp(head, p.y, 22, dt)
    eye.position.set(p.x, head + 1.615 + sway, p.z)
    eye.rotation.set(p.pitch, p.yaw + Math.PI, 0, 'YXZ')
    eye.getWorldDirection(forward)
    beam.castShadow = shadows
    beam.intensity = torch ? 7.65 : 0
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
  return { floors, scene, draw, dispose, grain: uniforms.stains.value }
}
