import { T, gl } from '../engine.js'
import { campusPoint, localPoint } from './sites.js'
import { paint } from './art.js'
import { canal, hub, point } from './layout.js'

// One batched pool of light on the pavement, one camera-facing halo above.
// These follow the lamps that actually exist in landscape.js, including their
// individual ground levels. Only the three closest puzzle lamps need lights.
function nightLights(world, map, campus, y, ground) {
  const halos = [],
    pools = []
  for (const p of campus.streetLamps) {
    const q = localPoint(map.site, p.x, p.z)
    if (map.level !== hub && Math.hypot(q.x - map.w * 0.5, q.z - map.h * 0.5) > 150) continue
    const base = p.y - y
    const bulbs = p.bulbs ?? [
      [p.x - 0.58, 5.27, p.z],
      [p.x + 0.58, 5.27, p.z],
    ]
    for (const [X, height, Z] of bulbs) {
      const { x, z } = localPoint(map.site, X, Z)
      halos.push([x, base + height, z, 3.8, 0.78])
    }
    pools.push([q.x, base + 0.038, q.z, 10.4, 0.37])
  }
  for (const n of map.nodes) {
    const { x, z } = point(map, n.i)
    const level = ground(x, z)
    const radius = n.type === 'station' ? 5.3 : 3.5
    pools.push([x, level + (map.level === 1 ? 0.144 : 0.035), z, radius, 0.19])
  }
  const tex = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [stop, alpha] of [
      [0, 1],
      [0.09, 0.68],
      [0.22, 0.32],
      [0.45, 0.14],
      [0.76, 0.026],
      [1, 0],
    ])
      g.addColorStop(stop, 'rgba(255,255,255,' + alpha + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const mats = []
  for (const list of [halos, pools]) {
    if (!list.length) continue
    const mat = new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
    mats.push(mat)
    if (list === halos)
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <project_vertex>',
          `
       vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
       mvPosition.xy+=position.xy*length(instanceMatrix[0].xyz);
       gl_Position=projectionMatrix*mvPosition;
     `,
        )
      }
    const batch = new T.InstancedMesh(new T.PlaneGeometry(), mat, list.length)
    const tmp = new T.Object3D()
    if (list === pools) tmp.rotation.x = -Math.PI / 2
    list.forEach(([x, h, z, d, b], i) => {
      tmp.position.set(x, h, z)
      tmp.scale.setScalar(d)
      tmp.updateMatrix()
      batch.setMatrixAt(i, tmp.matrix)
      batch.setColorAt(i, new T.Color(0xffc880).multiplyScalar(b))
    })
    world.add(batch)
  }
  return (daylight) => {
    for (const mat of mats) mat.opacity = 1 - daylight
  }
}

export function canOccupy(map, campus, x, z) {
  const { site } = map

  if (map.level === canal) return true
  const p = campusPoint(site, x, z)
  if (
    map.level === hub &&
    map.nodes.some(
      (n) =>
        n.local && Math.abs(n.x - x) < 1.16 && Math.abs(n.z + (n.face === 2 ? 0.94 : -0.94) - z) < 0.38,
    )
  )
    return false
  return campus.clear(p.x, p.z, site.hint)
}

// Lights, atmosphere and interactive objects share one rigid frame. The
// grass, roads, trees, walls, signs, stairs and furniture stay in world space.
export function campusView(map, campus, eye, tint) {
  const { scene, scenery } = campus
  const { site } = map
  const world = new T.Group()
  world.name = '东校异闻录 · ' + site.name
  const from = point(map, map.start)
  const elevation = (x, z) => {
    const p = campusPoint(site, x, z)
    return campus.ground(p.x, p.z, site.hint)
  }
  const y = elevation(from.x, from.z) + (map.level === canal ? 0.12 : 0)
  const ground = (x, z) => (map.level === canal ? 0 : elevation(x, z) - y)
  const canStand = (x, z) => canOccupy(map, campus, x, z)
  world.rotation.y = -site.yaw
  world.position.set(site.left, y, site.top)
  world.add(eye)
  scene.add(world)
  const lighting = nightLights(world, map, campus, y, ground)
  const skyColor = new T.Color(tint),
    fog = new T.FogExp2(tint, 0.009)
  const dome = new T.Mesh(
    new T.SphereGeometry(325, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthTest: false,
      depthWrite: false,
      uniforms: { haze: { value: fog.color }, day: { value: 0 } },
      vertexShader: `varying vec3 ray;
    void main(){ray=mat3(modelMatrix)*position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 ray;uniform vec3 haze;uniform float day;
   void main(){
    vec3 p=normalize(ray);
    float up=max(0.,p.y);
    vec3 zenith=mix(vec3(.005,.012,.041),vec3(.14,.33,.57),day);
    vec3 color=mix(haze,zenith,smoothstep(0.,.52,up));
    float moon=max(0.,dot(p,normalize(vec3(.78,.31,.56))));
    color+=vec3(.62,.82,1.)*(.095*pow(moon,18.)+.19*pow(moon,230.)+1.24*smoothstep(.99945,.99951,moon));
    float star=fract(sin(dot(floor((p.xz/(up+.53))*346.),vec2(17.36,46.68)))*37212.2);
    color+=smoothstep(.99925,1.,star)*smoothstep(.1,.4,up)*.35*(1.-day);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`,
    }),
  )
  dome.renderOrder = -1000
  dome.frustumCulled = false
  world.add(dome)
  const moon = new T.DirectionalLight(0x98bdff, 0.86)
  moon.position.set(site.c * 78 + site.s * 56, 57, site.c * 56 - site.s * 78)
  world.add(moon, moon.target)
  // The tiny unlit blades would otherwise keep their daylight colour.
  const turf = campus.lawnBlades.material.color,
    daylightColor = turf.clone()
  const hidden = []
  function render(dt, day = 0) {
    lighting(day)
    dome.position.copy(eye.position)
    dome.material.uniforms.day.value = day
    moon.intensity = (site.hint ? 0.19 : 0.57) + day * 1.25
    const { x, z } = campusPoint(site, eye.position.x, eye.position.z)
    campus.refresh(x, z, y + eye.position.y, dt)
    // A room update can attach a new campus avatar even while a shift is in
    // progress. Hide it only for this draw and leave its real state intact.
    const background = scene.background,
      originalFog = scene.fog
    scene.fog = fog
    scene.background = skyColor
    for (const obj of scene.children)
      if (obj.visible && obj !== world && !scenery.has(obj)) {
        obj.visible = false
        hidden.push(obj)
      }
    try {
      turf.copy(daylightColor).multiplyScalar(0.105 + day * 0.895)
      gl.render(scene, eye)
    } finally {
      turf.copy(daylightColor)
      for (const o of hidden) o.visible = true
      hidden.length = 0
      scene.background = background
      scene.fog = originalFog
    }
  }
  return { world, ground, canStand, render, fog, skyColor }
}
