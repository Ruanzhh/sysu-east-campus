import { T, scene, sin, cos, abs, min, clamp, paintedTexture } from './engine.js'

// Fixed-size world-space ribbons. A new pair starts after every break in
// traction, so a teleport, reset or trip through a tunnel cannot join marks.
export function tyreEffects() {
  const capacity = 160
  const vertices = new Float32Array(capacity * 4 * 3)
  const tint = new Float32Array(capacity * 4 * 4)
  const starts = new Float64Array(capacity).fill(-10)
  const indices = []
  for (let k = 0; k < capacity * 4; k += 4) indices.push(k, k + 1, k + 2, k + 2, k + 3, k)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.BufferAttribute(tint, 4))
  geometry.setIndex(indices)
  const tracks = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetUnits: -2,
      polygonOffsetFactor: -2,
    }),
  )
  tracks.frustumCulled = false
  tracks.visible = false
  scene.add(tracks)
  const smoke = paintedTexture(64, 64, (g) => {
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, '#fffdf1')
    gradient.addColorStop(0.55, '#e4e7ec90')
    gradient.addColorStop(1, '#eae8ec00')
    g.fillStyle = gradient
    g.fillRect(0, 0, 64, 64)
  })
  const clouds = Array.from({ length: 16 }, () => {
    const puff = new T.Sprite(new T.SpriteMaterial({ map: smoke, transparent: true, depthWrite: false }))
    puff.visible = false
    scene.add(puff)
    return puff
  })
  let head = 0,
    last = null,
    dust = 0,
    lastCloud = -1,
    until = -1
  function clear() {
    last = null
    tracks.visible = false
    for (const p of clouds) p.visible = false
    starts.fill(-10)
    until = -1
  }
  function step(x, z, yaw, now, dt, slide, ground) {
    if (!slide) last = null
    else if (!last || now - last.time >= 0.023) {
      const dx = cos(yaw),
        dz = -sin(yaw)
      const rearX = x + dz * 1.35,
        rearZ = z - dx * 1.35
      const left = rearX + dx * 0.853,
        right = rearX - dx * 0.853
      const strip = []
      for (const j of [-1, 1]) {
        const a = j > 0 ? left : right,
          b = rearZ + dz * j * 0.853
        const y = ground(a, b)
        const edge = [
          a - 0.106 * dx,
          y + 0.042,
          b - 0.106 * dz,
          a + 0.106 * dx,
          y + 0.042,
          b + 0.106 * dz,
        ]
        if (last && abs(y - last.y) < 0.6 && Math.hypot(last.x - rearX, last.z - rearZ) < 2.5) {
          const old = last.strip[strip.length]
          vertices.set(old, head * 12)
          vertices.set([edge[3], edge[4], edge[5], edge[0], edge[1], edge[2]], head * 12 + 6)
          starts[head] = now
          head = (head + 1) % capacity
          geometry.attributes.position.needsUpdate = true
        }
        strip.push(edge)
        if (now - lastCloud > 0.073) {
          const p = clouds[dust++ % clouds.length]
          p.visible = true
          p.position.set(a, y + 0.177, b)
          p.userData = { birth: now, x: dx * j, z: dz * j }
        }
      }
      if (now - lastCloud > 0.073) lastCloud = now
      last = { time: now, strip, x: rearX, z: rearZ, y: ground(rearX, rearZ) }
      until = now + 2.4
    }
    tracks.visible = now <= until
    if (!tracks.visible) return
    for (let i = 0; i < capacity; i++) {
      const opacity = 0.39 * clamp((2.4 - now + starts[i]) * 0.8, 0, 1)
      for (let j = 0; j < 4; j++) tint[i * 16 + 4 * j + 3] = opacity
    }
    geometry.attributes.color.needsUpdate = true
    for (const p of clouds)
      if (p.visible) {
        const age = now - p.userData.birth
        p.visible = age < 0.59
        p.position.x += p.userData.x * dt * 0.48
        p.position.z += p.userData.z * dt * 0.48
        p.position.y += dt * 0.56
        p.scale.setScalar(0.35 + age * 1.81)
        p.material.opacity = 0.5 * (1 - min(1, age / 0.59)) ** 2
      }
  }
  return { step, clear }
}

// Engine harmonics and filtered tyre/jet noise share the game's audio switch.
// Stop every source on dismount, pause or blur, even if rendering stops.
export function engineSound(ac) {
  const rev = ac.createOscillator(),
    overtone = ac.createOscillator()
  const motor = ac.createGain(),
    tone = ac.createBiquadFilter()
  const air = ac.createBufferSource(),
    filter = ac.createBiquadFilter(),
    hiss = ac.createGain()
  const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  air.buffer = noise
  air.loop = true
  rev.type = 'triangle'
  overtone.type = 'sawtooth'
  motor.gain.value = hiss.gain.value = 0
  tone.type = 'lowpass'
  filter.type = 'bandpass'
  rev.connect(tone)
  overtone.connect(tone)
  tone.connect(motor).connect(ac.destination)
  air.connect(filter).connect(hiss).connect(ac.destination)
  for (const source of [rev, overtone, air]) source.start()
  function update(speed, car) {
    const t = ac.currentTime
    const gear = min(4, Math.floor(abs(speed) / 10.5))
    const rpm = 38 + abs(speed) * 4.4 - gear * 31 + (car.gas ? 10 : 0)
    rev.frequency.setTargetAtTime(rpm, t, 0.06)
    overtone.frequency.setTargetAtTime(rpm * 2.012, t, 0.08)
    tone.frequency.setTargetAtTime(rpm * (car.gas ? 4 : 2.7), t, 0.12)
    motor.gain.setTargetAtTime(car.gas || car.nitro ? 0.042 : 0.017, t, 0.07)
    filter.frequency.setTargetAtTime(car.drift ? 1670 : 780, t, 0.04)
    filter.Q.value = car.drift ? 7 : 1.25
    hiss.gain.setTargetAtTime(car.drift ? 0.16 : car.nitro || car.boost ? 0.083 : 0, t, 0.052)
  }
  function stop() {
    const t = ac.currentTime
    for (const g of [motor, hiss]) g.gain.setTargetAtTime(0, t, 0.016)
    for (const source of [rev, overtone, air]) source.stop(t + 0.09)
  }
  return { update, stop }
}
