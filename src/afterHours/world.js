import * as T from 'three'
import { floorKit } from './builder.js'
import { press } from './print.js'
import { nightSky, softDot, contactMap } from './nightSky.js'
import { gritTexture, randomStream } from './light.js'
import { levels, floorAt } from './plan.js'
import { shell } from './shell.js'
import { furnish } from './rooms.js'
import { prints } from './traces.js'
import { shaft, receiptPrint } from './foyer.js'
import { projector } from './projector.js'
import surfaceUrl from './surfaces/surface.webp'
import finishUrl from './surfaces/finish.webp'
import exhibitUrl from './surfaces/exhibit.webp'
import afterimageUrl from './surfaces/afterimage.webp'
import studentUrl from './surfaces/student.webp'

// Downsample before Three uploads anything. Only the two surface maps are
// linear data. The four colour images use sRGB and need not be square.
function libraryTexture(url, compact, dataReady) {
  const tex = new T.TextureLoader().load(url, (t) => {
    if (compact) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.floor(t.image.width / 2))
      canvas.height = Math.max(1, Math.floor(t.image.height / 2))
      canvas.getContext('2d').drawImage(t.image, 0, 0, canvas.width, canvas.height)
      t.image = canvas
    }
    if (dataReady) dataReady.value++
  })
  if (!dataReady) tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = compact ? 2 : 4
  return tex
}

// A second image follows the observer across the glass. The pane is one-sided,
// behind the glazing bars and depth tested against furniture and the jamb.
function ghostPane(parent, compact) {
  const map = libraryTexture(afterimageUrl, compact)
  const mat = new T.MeshBasicMaterial({
    map,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec2 q=(vMapUv-vec2(.205,.44))*vec2(3.,2.042)/.79+.5;
      q.x+=(cameraPosition.z+23.72)*.34;
      float edge = max(abs(q.x-.5),abs(q.y-.5));
      diffuseColor.rgb *= texture2D(map,q).rgb*(1.-smoothstep(.32,.5,edge));
    `,
    )
  }
  const ghost = new T.Mesh(new T.PlaneGeometry(3, 2.042), mat)
  ghost.position.set(9.329, 1.786, -23.4)
  ghost.rotation.y = Math.PI / 2
  ghost.visible = false
  ghost.renderOrder = 1
  parent.add(ghost)
  return ghost
}

// Decode only when entering this mode. Keep the original base colours
// until both maps are ready, including on slow or disconnected clients.
function surfaces(compact) {
  const mapsReady = { value: 0 }
  return {
    mapsReady,
    surfaces: { value: libraryTexture(surfaceUrl, compact, mapsReady) },
    finishes: { value: libraryTexture(finishUrl, compact, mapsReady) },
  }
}

export function makeLibrary(gl, compact = false) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x071318)
  scene.fog = new T.FogExp2(0x091317, 0.023)
  const eye = new T.PerspectiveCamera(68, 1, 0.048, 110)
  const clock = { value: 0 }
  const uniforms = {
    ...surfaces(compact),
    stains: { value: gritTexture() },
    exposure: { value: 1 },
    outage: { value: new T.Vector4() },
    circuit: { value: new T.Vector3() },
  }
  const exhibit = libraryTexture(exhibitUrl, compact)
  const student = libraryTexture(studentUrl, compact)
  const assets = {
    student,
    receiptPrint: receiptPrint(),
    uniforms,
    exhibit,
    maps: [uniforms.surfaces.value, uniforms.finishes.value, exhibit, student],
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
  uniforms.skyline = { value: assets.window.map }
  const floors = levels.map((_, i) => {
    const stage = floorKit(i, assets)
    shell(stage)
    furnish(stage)
    const floor = stage.build()
    scene.add(floor.room)
    return floor
  })
  const reflection = ghostPane(floors[2].contents, compact)
  prints(scene)
  // The south transom is behind the balcony. Short shafts emerge at its
  // inner edge so that the ceiling slab occludes them from the upper floor.
  for (const s of [-1, 0, 1])
    shaft(
      floors[0].structure,
      [-5.84 + s * 1.24, 5.41, 12.35],
      [0.67 + s * 1.24, -0.14, -1.45],
      0.506,
      1.082,
      s === 0 ? 0.29 : 0.157,
    )
  const cone = shaft(floors[0].contents, [0, 3.49, -19.91], [0, 2.65, -26.1], 0.073, 2.19, 0.481)
  const film = projector(floors[0].contents, clock, floors[0].seat)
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
      eye.fov = aspect < 0.9 ? 82 : 63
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
    cone.visible = !!options.projection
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
  return { floors, scene, draw, dispose, reflection, grain: uniforms.stains.value }
}
