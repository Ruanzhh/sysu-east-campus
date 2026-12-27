import { T, scene, cam, paintedTexture, clamp } from './engine.js'

// Visual only. The actual boarding radius stays centred on the existing diamond.
export function lastBus() {
  const bus = new T.Group()
  const cube = new T.BoxGeometry()
  const paint = (color) => new T.MeshBasicMaterial({ color })
  const shell = paint(0x653634),
    glass = paint(0x100e1a),
    trim = paint(0xb68a65)
  const amber = paint(0xffc277),
    headlight = paint(0xfff5ce)
  function panel(mat, x, y, z, w, h, d) {
    const mesh = new T.Mesh(cube, mat)
    mesh.scale.set(w, h, d)
    mesh.position.set(x, y, z)
    bus.add(mesh)
  }
  panel(shell, 0, 1.64, 0, 7.6, 2.56, 2.35)
  panel(trim, 0, 2.96, 0, 7.7, 0.1, 2.42)
  panel(glass, 0, 1.99, 0, 7.64, 1.29, 2.38)
  panel(trim, 0, 1.17, 0, 7.68, 0.11, 2.41)
  const sign = paint(0xffffff)
  sign.map = paintedTexture(512, 96, (c) => {
    c.fillStyle = '#170e13'
    c.fillRect(0, 0, 512, 96)
    c.font = 'bold 66px sans-serif'
    c.fillStyle = '#ffcb78'
    c.textAlign = 'center'
    c.fillText('04:00　末班车', 256, 72)
  })
  panel(sign, 0, 2.67, 1.22, 2.36, 0.44, 0.03)
  const wheels = new T.CylinderGeometry(0.47, 0.47, 2.44, 16)
  for (const s of [-1, 1]) {
    const wheel = new T.Mesh(wheels, glass)
    wheel.rotation.x = Math.PI / 2
    wheel.position.set(s * 2.39, 0.47, 0)
    bus.add(wheel)
    for (let i = 0; i < 3; i++) {
      const u = s * (1.35 + i * 0.94)
      panel(shell, u + 0.45, 2, 0, 0.075, 1.35, 2.42)
      panel(amber, u, 2.48, 1.2, 0.81, 0.055, 0.02)
    }
    panel(headlight, 3.84, 0.86, s * 0.82, 0.055, 0.23, 0.47)
    panel(amber, -3.84, 0.99, s * 0.85, 0.06, 0.43, 0.19)
  }
  panel(glass, 0, 1.42, 1.21, 1.67, 2.22, 0.08)
  panel(amber, 0, 1.62, 1.26, 1.34, 1.62, 0.04)
  for (let i = 0; i < 3; i++) panel(trim, 0, 0.16 + i * 0.23, 1.58 - i * 0.13, 1.48, 0.13, 0.46)
  const glow = paintedTexture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#ffefba')
    g.addColorStop(0.25, '#ffbb5477')
    g.addColorStop(1, '#ff863100')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const halo = new T.SpriteMaterial({
    map: glow,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  for (const [x, y, z, size] of [
    [0, 1.7, 1.48, 5],
    [3.95, 0.86, 0.82, 3],
    [3.95, 0.86, -0.82, 3],
  ]) {
    const light = new T.Sprite(halo)
    light.position.set(x, y, z)
    light.scale.setScalar(size)
    bus.add(light)
  }
  const surfaces = new Set(bus.children.filter(o => o.isMesh).map(o => o.material))
  return { bus, halo, surfaces }
}

export function nightChase(ground, sound) {
  let returning=false
  let coach, ash, start, called
  const red = new T.Color(0x831e28),
    dark = new T.Color(0x281021)
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  function begin(gate, clock) {
    returning=!!gate.level
    start = clock
    called = false
    sound.siren()
    coach ??= lastBus()
    const { bus } = coach
    // Keep the vehicle centered on the shared boarding point. Only rotate for clearance.
    const y = ground.floorAt(gate.x, gate.z, 0)
    bus.position.set(gate.x, y, gate.z)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 6,
        c = Math.cos(a),
        s = Math.sin(a)
      bus.rotation.y = a
      let free = true
      for (const u of [-3.8, -2, 0, 2, 3.8])
        for (const v of [-1.2, 0, 1.2]) {
          const x = bus.position.x + c * u + s * v,
            z = bus.position.z - s * u + c * v
          if (ground.collision(x, z, 0, 0, 0) || Math.abs(ground.floorAt(x, z, 0) - y) > 0.45)
            free = false
        }
      if (free) break
    }
    if (!ash) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(180 * 3), 3))
      ash = new T.Points(
        geo,
        new T.PointsMaterial({
          color: 0xffad74,
          size: 0.043,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        }),
      )
      ash.frustumCulled = false
    }
    scene.add(bus, ash)
  }
  function frame(clock, x, z, h, meters, active) {
    const rush = clamp(1 - meters / 100, 0, 1)
    const t = Math.max(0, clock - start)
    const pulse = (1 + Math.sin(clock * 3.6)) * 0.5
    const intensity = motion.matches
      ? 0.35
      : 0.18 + 0.28 * pulse + 0.3 * Math.max(0, 1 - t / 6) + 0.16 * rush
    scene.fog.color.copy(dark).lerp(red, intensity)
    scene.background.copy(scene.fog.color)
    const { bus, halo } = coach
    // Keep the bus visible at boarding range. Fade only when the camera crosses the body.
    const dx = cam.position.x - bus.position.x, dz = cam.position.z - bus.position.z
    const c = Math.cos(bus.rotation.y), s = Math.sin(bus.rotation.y)
    const clearance = Math.max(Math.abs(dx*c - dz*s) - 3.85, Math.abs(dx*s + dz*c) - 1.22,
      cam.position.y - bus.position.y - 3.01)
    const fade = clamp(clearance / 1.2, 0, 1) * clamp((110 - meters) / 30, 0, 1)
    bus.visible = !returning&&fade > 0
    for (const mat of coach.surfaces) {
      mat.transparent = fade < 1
      mat.opacity = fade
    }
    halo.opacity = (motion.matches ? 0.8 : 0.68 + 0.25 * pulse) * fade
    if (!returning && active && !called && meters < 44 && Math.abs(h) < 1) {
      called = true
      sound.horn()
    }
    ash.visible = active && !motion.matches
    if (ash.visible) {
      ash.position.set(x, ground.floorAt(x, z, h), z)
      const pos = ash.geometry.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const speed = 1 + (i % 7) / 7
        pos.setXYZ(
          i,
          ((i * 17.71 + clock * speed * 2) % 30) - 15,
          10 - ((i * 3.29 + clock * speed) % 11),
          ((i * 11.93 + clock * 0.6) % 30) - 15,
        )
      }
      pos.needsUpdate = true
    }
    return active ? rush : 0
  }
  function reset() {
    if (coach) scene.remove(coach.bus, ash)
  }
  return { begin, frame, reset }
}
