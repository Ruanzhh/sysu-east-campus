// Synthetic room tone and foley. No audio file or microphone access. The
// shared AudioContext stays alive when leaving the library, its nodes don't.
export function librarySound(ctx) {
  if (!ctx || !ctx.createBuffer) return
  const root = ctx.createGain()
  root.gain.value = 0.52
  root.connect(ctx.destination)
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let k = 0; k < samples.length; k++) samples[k] = Math.random() * 2 - 1
  const sources = new Set()
  function source(hz, q = 1) {
    const n = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter()
    n.buffer = noise
    n.loop = true
    filter.type = 'bandpass'
    filter.frequency.value = hz
    filter.Q.value = q
    n.connect(filter)
    sources.add(n)
    n.onended = () => sources.delete(n)
    return [n, filter]
  }
  const [rain, rainTone] = source(1660, 0.5),
    air = ctx.createGain()
  rainTone.connect(air).connect(root)
  air.gain.value = 0.024
  rain.start()
  const [fan, fanTone] = source(126, 3.8),
    fanGain = ctx.createGain()
  fanTone.connect(fanGain).connect(root)
  fanGain.gain.value = 0.068
  fan.start()
  const echo = ctx.createDelay(0.18),
    reflection = ctx.createGain()
  echo.delayTime.value = 0.117
  reflection.gain.value = 0.173
  echo.connect(reflection).connect(root)
  // Sound sources stay at their touch point. x is positive to the left
  // when looking south.
  function play(name, pose, x = pose.x, z = pose.z) {
    const dx = x - pose.x,
      dz = z - pose.z,
      d = Math.hypot(dx, dz)
    const volume = 1 / (1 + 0.075 * d)
    const pan = Math.max(
      -0.95,
      Math.min(0.95, (dz * Math.sin(pose.yaw) - dx * Math.cos(pose.yaw)) / Math.max(d, 2)),
    )
    function burst(delay, hz, duration, gain, q = 1, to = hz, rise = 0.009) {
      const t = ctx.currentTime + delay
      const [n, filter] = source(hz, q),
        env = ctx.createGain()
      filter.frequency.setValueAtTime(hz, t)
      filter.frequency.exponentialRampToValueAtTime(to, t + duration)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.exponentialRampToValueAtTime(gain * volume, t + rise)
      env.gain.exponentialRampToValueAtTime(0.0001, t + rise + duration)
      const emitter = ctx.createStereoPanner()
      emitter.pan.value = pan
      filter.connect(env).connect(emitter)
      emitter.connect(root)
      emitter.connect(echo)
      n.start(t, Math.random() * 2)
      n.stop(t + duration + rise + 0.02)
    }
    if (name === 'step') {
      burst(0, 150 + Math.random() * 60, 0.204, 0.37, 0.7, 77)
      burst(0.042, 760 + Math.random() * 210, 0.125, 0.069, 0.67)
    } else if (name === 'carpet') {
      burst(0, 484, 0.184, 0.123, 0.55, 180, 0.039)
    } else if (name === 'chair' || name === 'door') {
      burst(0, 121, 0.43, 0.59, 1.7)
      burst(0.047, name === 'chair' ? 1020 : 567, 0.78, 0.264, 8.1, 240, 0.182)
      burst(0.519, 112, 0.4, 0.625, 1.35, 78)
      burst(0.516, 1359, 0.188, 0.14)
    } else if (name === 'knocks') {
      for (const delay of [0, 0.265, 0.658]) {
        burst(delay, 172, 0.371, 0.847, 1.345, 96)
        burst(delay, 1245, 0.121, 0.245, 1.67, 480)
      }
    } else if (name === 'relay') {
      burst(0, 1157, 0.115, 0.357, 1.08)
      burst(0.082, 180, 0.255, 0.58, 1.4)
      burst(0.21, 2387, 0.744, 0.119, 0.73, 967, 0.03)
    } else if (name === 'phone') {
      burst(0, 1951, 0.18, 0.21)
      burst(0.17, 370, 0.75, 0.26, 6, 841, 0.23)
      burst(0.36, 3256, 1.33, 0.087, 0.8, 1355, 0.28)
      burst(1.421, 140, 0.46, 0.65, 2.2)
    } else if (name === 'pencil') {
      for (let j = 0; j < 10; j++) burst(0.1 * j, 2531 + (j % 3) * 268, 0.091, 0.113, 0.98, 916, 0.027)
      burst(1.16, 679, 0.53, 0.181, 5.1, 263, 0.12)
    } else if (name === 'paper') {
      for (let j = 0; j < 5; j++) burst(0.124 * j, 3200, 0.367, 0.091, 0.6, 1133, 0.068)
    } else if (name === 'stacks') {
      for (let j = 0; j < 4; j++) {
        burst(j * 0.487, 132, 0.481, 0.526, 1.206, 84)
        burst(j * 0.487 + 0.042, 776, 0.213, 0.077, 0.75)
      }
      burst(1.849, 265, 0.592, 0.98, 1.6, 101)
    } else if (name === 'lift') {
      burst(0, 84, 0.905, 0.864, 0.88, 130, 0.061)
      burst(0.361, 822, 0.478, 0.248, 1, 312)
    } else {
      burst(0, 1640, 0.082, 0.18)
      burst(0.056, 390, 0.166, 0.24)
    }
  }
  let distance, quiet
  return {
    play,
    listen(p, paused) {
      const near = Math.max(0, Math.abs(p.x) - 23, Math.abs(p.z + 2) - 19)
      if (distance == null || Math.abs(distance - near) > 0.12) {
        distance = near
        air.gain.setTargetAtTime(0.022 + 0.006 * near, ctx.currentTime, 0.38)
      }
      if (quiet !== paused) {
        quiet = paused
        root.gain.setTargetAtTime(paused ? 0.045 : 0.52, ctx.currentTime, 0.075)
      }
    },
    dispose() {
      for (const node of sources) node.stop()
      root.disconnect()
    },
  }
}
