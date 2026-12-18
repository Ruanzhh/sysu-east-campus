import { T, scene, cam, pi, sin, cos, clamp, paintedTexture } from './engine.js'
import { ceiling } from './flight.js'

// Keep the tail and the landing site visible. When a building gets between
// camera and pilot, swing up before retracting horizontally toward the hub.
export function chaseHelicopter(f, x, z, view, tilt, mobile, sky, dt) {
  const pitch = clamp(0.365 + Math.min(0.32, (f.y - f.ground) * 0.006) - tilt, 0.09, 1.23)
  const r = (mobile ? 17.2 : 12.4) * cos(pitch)
  const dx = sin(view),
    dz = cos(view)
  let room = r
  for (let i = 1; i < r + 1; i++) {
    const u = Math.min(i, r)
    if (sky.surface(x - dx * u, z - dz * u, 0.52) > f.y + 1 + u * Math.tan(pitch)) {
      room = Math.max(1, u - 1.2)
      break
    }
  }
  f.arm = Math.min(room, (f.arm ?? room) + dt * 11)
  const lift = Math.sqrt(Math.max(0, r * r - f.arm * f.arm))
  cam.position.set(x - dx * f.arm, f.y + 1.85 + r * Math.tan(pitch) + lift, z - dz * f.arm)
  cam.lookAt(x + dx * 2.6, f.y + 0.72, z + dz * 2.6)
}

export function inHelicopter(model, pilot, look, tilt, f, speed) {
  const { body, instruments } = model
  const height = Math.max(0, f.y - f.ground)
  const values = [height / ceiling, f.rpm, (f.climb + 11) / 24, Math.abs(speed) / 46]
  for (let i = 0; i < values.length; i++)
    instruments[i].rotation.z = -2.26 - 4.94 * clamp(values[i], 0, 1)
  body.updateWorldMatrix(true, false)
  cam.position.set(pilot ? 0.39 : -0.39, 1.227, 0.032)
  cam.rotation.set(0, pi + clamp(look, -1.55, 1.55), 0, 'YXZ')
  // Angle down at altitude, compensating for the forward tilt under power.
  cam.rotateX(clamp(tilt - 0.18 - Math.min(0.21, height * 0.004) + f.pitch * 0.55, -0.82, 0.42))
  cam.applyMatrix4(body.matrixWorld)
  cam.updateMatrixWorld()
}

export function downwash() {
  const tex = paintedTexture(384, 384, (c) => {
    c.translate(192, 192)
    const tint = c.createRadialGradient(0, 0, 3, 0, 0, 191)
    tint.addColorStop(0, '#041a23ad')
    tint.addColorStop(0.62, '#041a2339')
    tint.addColorStop(1, '#041a2300')
    c.fillStyle = tint
    c.fillRect(-192, -192, 384, 384)
    for (let i = 0; i < 20; i++) {
      c.lineWidth = i % 2 ? 1.6 : 3
      c.strokeStyle = i % 2 ? '#e5ffff7a' : '#fffcdf9d'
      const a = i * 2.4
      c.beginPath()
      c.arc(0, 0, 105 + (i % 6) * 13, a, a + 0.48)
      c.stroke()
    }
  })
  const wash = new T.Mesh(
    new T.PlaneGeometry(9.4, 9.4),
    new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  )
  wash.rotation.x = -pi / 2
  wash.visible = false
  scene.add(wash)
  wash.update = (pos, f, t) => {
    const h = Math.max(0, f.y - f.ground)
    wash.visible = f.pad && h < 16
    if (!wash.visible) return
    wash.position.set(pos.x, f.ground + 0.09, pos.z)
    wash.rotation.z = t * 1.86
    wash.scale.setScalar(0.9 + 0.026 * h)
    wash.material.opacity = (1 - h / 16) * f.rpm
  }
  return wash
}

// Blade pulses modulate a filtered rush of air. Ramp gain on every start
// and stop so dismount, pause and mute never leave a sustained oscillator.
export function rotorSound(ac) {
  const engine = ac.createOscillator(),
    pulse = ac.createOscillator()
  const gate = ac.createGain(),
    amp = ac.createGain(),
    out = ac.createGain()
  const wind = ac.createBufferSource(),
    filter = ac.createBiquadFilter()
  wind.buffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
  const samples = wind.buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  wind.loop = true
  engine.type = 'triangle'
  engine.connect(gate)
  wind.connect(filter).connect(gate)
  gate.gain.value = 0.62
  amp.gain.value = 0.36
  pulse.connect(amp).connect(gate.gain)
  out.gain.value = 0
  gate.connect(out).connect(ac.destination)
  const sources = [engine, wind, pulse]
  for (const s of sources) s.start()
  return {
    update(rpm, speed, climb) {
      const t = ac.currentTime
      engine.frequency.setTargetAtTime(39 + 51 * rpm + Math.abs(speed) * 0.16, t, 0.09)
      pulse.frequency.setTargetAtTime(12.4 * rpm, t, 0.06)
      filter.frequency.setTargetAtTime(460 + rpm * 620 + Math.abs(speed) * 19, t, 0.1)
      out.gain.setTargetAtTime(0.014 + 0.039 * rpm + 0.0007 * Math.abs(climb), t, 0.08)
    },
    stop() {
      out.gain.setTargetAtTime(0, ac.currentTime, 0.014)
      for (const s of sources) s.stop(ac.currentTime + 0.085)
    },
  }
}
