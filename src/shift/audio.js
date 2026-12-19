import { distance, heading, visible, lastFloor } from './layout.js'
import { voltage, margin, isDry } from './rules.js'

export function acoustics(audio) {
  let ctx, bus, hum, air, buffer, echo, feedback
  let foot = 0,
    steps = 0,
    heartbeat = 0,
    alarm = 0,
    bell = 0,
    last = -1,
    change = -1,
    lastHurt = 0
  let previous = -1,
    heardNoise,
    charging = false
  const companionStep = []
  function stop() {
    if (bus) {
      hum.stop()
      air.stop()
      bus.disconnect()
      feedback.disconnect()
      echo.disconnect()
      bus = null
    }
  }
  function noise() {
    const node = ctx.createBufferSource()
    node.buffer = buffer
    return node
  }
  function start(ac, level) {
    stop()
    ctx = ac
    bus = ctx.createGain()
    bus.gain.value = 0.74
    bus.connect(ctx.destination)
    echo = ctx.createDelay(1)
    echo.delayTime.value = level === 1 ? 0.27 : 0.145
    feedback = ctx.createGain()
    feedback.gain.value = 0.153
    echo.connect(feedback).connect(echo)
    feedback.connect(bus)
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    hum = ctx.createOscillator()
    hum.frequency.value = [50, 64, 42, 77, 94][level]
    hum.type = level === 0 ? 'sawtooth' : 'triangle'
    const power = ctx.createGain()
    power.gain.value = level === 0 ? 0.015 : 0.026
    hum.connect(power).connect(bus)
    air = noise()
    air.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = [238, 560, 104, 390, 1024][level]
    const hiss = ctx.createGain()
    hiss.gain.value = level === 1 ? 0.047 : 0.018
    air.connect(filter).connect(hiss).connect(bus)
    air.start()
    hum.start()
  }
  function sound(hz, end, length, gain, pan = 0, delay = 0, type = 'sine') {
    if (!bus) return
    const time = ctx.currentTime + delay
    const source = type === 'noise' ? noise() : ctx.createOscillator()
    const shape = ctx.createGain(),
      dir = ctx.createStereoPanner()
    dir.pan.value = pan
    let out = source
    if (type === 'noise') {
      out = ctx.createBiquadFilter()
      out.type = 'lowpass'
      source.connect(out)
    } else source.type = type
    out.frequency.setValueAtTime(hz, time)
    out.frequency.exponentialRampToValueAtTime(end, time + length)
    shape.gain.setValueAtTime(0.0001, time)
    shape.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), time + 0.011)
    shape.gain.exponentialRampToValueAtTime(0.0001, time + length)
    out.connect(shape).connect(dir).connect(bus)
    dir.connect(echo)
    source.start(time)
    source.stop(time + length)
  }

  function buzzer(volume, pan) {
    sound(160, 124, 0.47, volume * 0.66, pan, 0, 'triangle')
    sound(157, 109, 0.58, volume * 0.56, pan, 0.2, 'triangle')
  }

  function step(map, s, p, a, t, mute, crew) {
    const ac = !mute && audio()
    if (!ac) return stop()
    const l = s.level
    // The clock can move back to the entrance on a retry of the same wing.
    const restart = t < previous - 0.5
    previous = t
    if (!bus || ac !== ctx || last !== l || restart) {
      start(ac, l)
      if (last !== l || restart) {
        companionStep.length = 0
        heardNoise = change = -1
        charging = false
        foot = steps = alarm = heartbeat = bell = lastHurt = 0
        last = l
        for (let i = 0; i < 3; i++) sound(636 - i * 61, 620 - i * 61, 1.85, 0.024, 0, i * 0.47)
      }
    }
    if (p.waiting) return
    if (t >= foot && a.speed > 0.1 && !p.hidden) {
      foot = t + (a.speed > 4 ? 0.29 : a.speed < 2 ? 0.64 : 0.48)
      const wet = l === 1 && !isDry(map, a)
      const volume = a.speed > 4 ? 0.083 : a.speed < 2 ? 0.015 : 0.046
      sound(wet ? 2800 : 950, wet ? 270 : 94, wet ? 0.42 : 0.18, volume, 0, 0, 'noise')
      sound(116, 39, 0.15, volume * 0.7)
    }
    for (const b of crew) {
      if (
        b === a ||
        !b.hp ||
        !b.present ||
        b.speed < 2 ||
        s.people[b.seat]?.hidden ||
        companionStep[b.seat] > t
      )
        continue
      const d = distance(a, b)
      if (d > 14) continue
      const run = b.speed > 4,
        pan = Math.sin(heading(a, b) - a.yaw)
      const volume = (run ? 0.066 : 0.033) * (1 - d / 14) * (visible(map, a, b) ? 1 : 0.28)
      companionStep[b.seat] = t + (run ? 0.29 : 0.48)
      sound(l === 1 && !isDry(map, b) ? 2400 : 730, 120, 0.27, volume, pan, 0, 'noise')
    }
    if (s.noise && heardNoise !== s.noise.end) {
      heardNoise = s.noise.end
      const pan = Math.sin(heading(a, s.noise) - a.yaw)
      const volume =
        0.081 * Math.max(0, 1 - distance(a, s.noise) / 39) * (visible(map, a, s.noise) ? 1 : 0.48)
      if (s.noise.error) buzzer(volume, pan)
      else {
        sound(930, 852, 1.41, volume, pan)
        sound(1505, 1422, 0.98, volume * 0.5, pan, 0.14)
      }
    }
    if (p.hurt > lastHurt) {
      lastHurt = p.hurt
      sound(180, 29, 0.72, 0.14, 0, 0, 'triangle')
      sound(560, 110, 0.39, 0.22, 0, 0, 'noise')
    }
    const h = s.hunter
    if (h) {
      const d = distance(a, h),
        pan = Math.sin(heading(a, h) - a.yaw)
      const volume =
        Math.max(0, 1 - d / 23) ** 1.45 * (visible(map, a, h) ? 1 : 0.34) * (p.hidden ? 0.53 : 1)
      if (t > steps && h.mode !== 'still' && h.mode !== 'rest') {
        steps = t + (h.mode === 'hunt' ? 0.31 : 0.67)
        sound(l === 1 ? 3200 : 410, 52, 0.28, 0.23 * volume, pan, 0, 'noise')
        sound(98, 38, 0.39, 0.107 * volume, pan, 0, 'triangle')
      }
      if (h.attack && !charging) {
        sound([260, 1810, 3300][l], 112, 0.84, volume * 0.215, pan, 0, 'noise')
        sound([129, 99, 228][l], 550, 0.88, volume * 0.101, pan, 0, 'triangle')
      }
      charging = !!h.attack
      if (h.mode !== change) {
        change = h.mode
        if (h.mode === 'hunt' || h.mode === 'still' || h.mode === 'listen') {
          const f = [380, 216, 660][l]
          sound(f, f * 0.41, 1.27, 0.045 * volume, pan, 0, l === 0 ? 'sawtooth' : 'triangle')
          sound(f + 8, f * 0.36, 1.53, 0.062 * volume, pan, 0.05)
          sound(1750, 100, 0.64, 0.14 * volume, pan, 0, 'noise')
          if (l === 2)
            for (let j = 1; j <= 4; j++) sound(5300, 1890, 0.16, 0.098 * volume, pan, j * 0.105, 'noise')
        }
      }
      if (t > heartbeat && (d < 7 || p.focus < 27)) {
        heartbeat = t + (h.mode === 'hunt' ? 0.54 : 0.94)
        sound(87, 35, 0.3, 0.09)
        sound(72, 39, 0.23, 0.064, 0, 0.18)
      }
    }
    if (s.lure && t > bell) {
      bell = t + 0.78
      const pan = Math.sin(heading(a, s.lure) - a.yaw)
      sound(1190, 1102, 0.5, 0.047, pan)
      sound(1730, 1500, 0.33, 0.02, pan, 0.053)
    }
    if (t > alarm && (voltage(s) < 5 || (l === lastFloor && margin(s, map, a) < 16))) {
      alarm = t + 0.86
      sound(520, 392, 0.62, 0.048)
      sound(530, 405, 0.52, 0.021)
    }
  }
  return {
    step,
    stop,
    click: () => sound(930, 190, 0.09, 0.05),
    chime: (mistake = false) => {
      if (mistake) return buzzer(0.11, 0)
      sound(522, 521, 1, 0.05)
      sound(776, 772, 1.15, 0.05, 0, 0.19)
    },
  }
}
