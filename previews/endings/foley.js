import { walkingPhase, dormDistance, retreatDistance, escapeDistance, runPhase } from './walk.js'
import { sceneSeconds as durations, reunionWindows } from '../../src/absence/chapters.js'
import { releases } from './tiles.js'

// Non-musical Web Audio foley. All cue times are local to a single film.
export function foley(id, offset, ctx = new AudioContext()) {
  const end = durations[id]
  const bus = ctx.createGain()
  bus.gain.value = 0.68
  bus.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  let seed = 101 * id
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1
  const zero = ctx.currentTime + 0.02
  // Filtered friction/air or a resonant impact. Trim cues on seeks.
  function sound(t, len, hz, to, level, pan = 0, attack = 0.006, wave = 'noise', q = 0.8) {
    const elapsed = Math.max(0, offset - t)
    const span = Math.min(t + len, end) - t - elapsed
    if (span < 0.012) return
    const at = zero + Math.max(0, t - offset)
    const env = ctx.createGain(),
      spatial = ctx.createStereoPanner()
    spatial.pan.value = pan
    env.connect(spatial).connect(bus)
    let src, frequency
    if (wave === 'noise') {
      src = ctx.createBufferSource()
      src.buffer = noise
      src.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = q
      frequency = filter.frequency
      src.connect(filter).connect(env)
    } else {
      src = ctx.createOscillator()
      src.type = wave
      frequency = src.frequency
      src.connect(env)
    }
    frequency.setValueAtTime(hz * (to / hz) ** (elapsed / len), at)
    frequency.exponentialRampToValueAtTime(to, at + span)
    const peak = Math.min(span * 0.75, Math.max(0.004, attack - elapsed))
    env.gain.setValueAtTime(0, at)
    env.gain.linearRampToValueAtTime(
      level * Math.exp((-5 * Math.max(0, elapsed - attack)) / len),
      at + peak,
    )
    env.gain.exponentialRampToValueAtTime(0.00001, at + span)
    if (wave === 'noise') src.start(at, random() * 1.9)
    else src.start(at)
    src.stop(at + span)
  }
  function tile(t, p = 0, v = 1) {
    sound(t, 0.075, 3100, 1200, 0.24 * v, p, 0.002)
    sound(t, 0.105, 874, 646, 0.18 * v, p, 0.001, 'triangle')
    sound(t + 0.039, 0.095, 476, 370, 0.12 * v, p, 0.001, 'sine')
  }
  // A short heel impact followed by the sole settling. No pitched bass sweep.
  function foot(t, n, volume, pan, run = false) {
    const v = volume * (0.81 + random() * 0.28)
    const side = pan + (n % 2 ? 0.045 : -0.045)
    const center = (id === 8 ? 340 : 245) * (0.86 + random() * 0.28)
    sound(t, run ? 0.145 : 0.18, center, center, 0.42 * v, side, 0.005, 'noise', 1.12)
    sound(t + 0.005, 0.078, 1180, 890, 0.11 * v, side, 0.003)
    const roll = (run ? 0.028 : 0.052) + random() * 0.018
    sound(t + roll, 0.14, 530, 430, 0.16 * v, side, 0.009)
    if (random() < 0.55) sound(t + roll + 0.012, 0.16, 2150, 1670, 0.014 * v, side, 0.025)
  }
  // Locate heel strikes in the animation's phase, including stops and acceleration.
  function strikes(start, stop, phase, volume, pan, run = false) {
    let next = Math.floor(phase(start)) + 1
    for (let t = start; t < stop; t += 1 / 120) {
      if (phase(t) < next) continue
      foot(t, next++, volume, pan, run)
    }
  }
  const cast = window.screening?.cast?.length ?? 3
  function breath(t, p, v) {
    sound(t, 1.27, 510, 1560, 0.047 * v, p, 0.49)
    sound(t + 1.16, 2.12, 900, 280, 0.055 * v, p, 0.42)
  }
  function gust(t, p, v) {
    sound(t, 5, 119, 365, 0.073 * v, p, 1.88)
    sound(t + 0.7, 3.65, 298, 93, 0.081 * v, p, 1.1)
  }
  function pulse(t) {
    for (const delay of [0, 0.14]) sound(t + delay, 0.32, 95, 42, delay ? 0.13 : 0.21, 0, 0.02, 'sine')
  }
  // Small clusters of activity from different places, with real silence between them.
  function keys(t, pan, v) {
    sound(t, 0.063, 1380, 910, 0.112 * v, pan, 0.003)
    sound(t + 0.038, 0.056, 560, 410, 0.1 * v, pan, 0.004)
  }
  function crockery(t, p, v) {
    sound(t, 0.11, 1840, 1230, 0.13 * v, p)
    sound(t + 0.009, 0.36, 2390, 2350, 0.026 * v, p, 0.002, 'sine')
    sound(t + 0.018, 0.19, 723, 692, 0.044 * v, p, 0.003, 'triangle')
  }
  function latch(t, p, v) {
    sound(t, 0.09, 1730, 1140, 0.14 * v, p)
    sound(t + 0.082, 0.22, 306, 201, 0.25 * v, p)
  }
  function page(t, p, v) {
    sound(t, 0.24, 1720, 3200, 0.053 * v, p, 0.065)
    sound(t + 0.14, 0.31, 2540, 890, 0.071 * v, p, 0.06)
    sound(t + 0.34, 0.13, 730, 490, 0.12 * v, p)
  }
  if (id === 5) {
    tile(1.3, 0.5, 0.62)
    for (const t of [6.1, 6.48, 7.4, 10.8, 12.4, 14.1]) sound(t, 0.24, 4900, 370, 0.19, -0.45)
    strikes(8, 23.9, (t) => 2 * walkingPhase(t - 8, 0), 0.61, 0.12)
    latch(9.6, -0.64, 0.39)
    gust(14.5, 0.5, 1)
    breath(17, -0.58, 1.5)
    sound(19.4, 1.26, 380, 240, 0.036, -0.46, 0.24)
    sound(21.78, 1.54, 320, 215, 0.047, -0.45, 0.31)
  }
  if (id === 6 || id === 12) {
    const speed = id === 6 ? 0.55 : 0.8
    releases.forEach((release, i) => {
      const t = release / speed + (id === 12 && i === 3 ? 5.7 : 0),
        p = [0, -0.65, 0.12, 0.62][i]
      tile(t, p)
      if (i === 3) return
      sound(t + 0.65 / speed, 0.95, 380, 128, 0.11, p, 0.21, 'noise', 3)
      for (const [j, step] of [1.12, 1.52, 1.91].entries()) foot(t + step / speed, j, 0.38, p)
    })
  }
  if (id === 6) {
    strikes(24, 27.3, (t) => 2 * walkingPhase(t - 24, 0), 0.78, 0)
    gust(24.7, -0.6, 1)
    breath(27.45, 0, 1.55)
    sound(28.4, 0.56, 1800, 340, 0.105, 0.35, 0.06)
    for (let t = 28.45; t < 34; t += 0.57) pulse(t)

    foot(29.21, 0, 0.84, -0.14)
    strikes(30.1, 33.8, (t) => 2 * walkingPhase(retreatDistance(t), 0), 0.69, -0.18)
  }
  if (id === 7) {
    for (const t of [0.2, 0.85, 1.5]) page(t, 0, 0.8)
    sound(4, 3, 76, 54, 0.075, 0, 0.51, 'triangle')
    for (const t of [5.16, 5.59])
      for (const hz of [303, 412]) sound(t, 0.39, hz, hz * 0.98, 0.049, 0.22, 0.032, 'sawtooth')
    // Each brief reunion restores a different table action. Cut the room dead
    // when the friends disappear, then leave X with just one unanswered tile.
    for (const [i, [a, b]] of reunionWindows.entries()) {
      const seat = [-0.65, 0.58, -0.32][i]
      tile(a + 0.04, seat, 0.65)
      tile(a + 0.14, -seat, 0.4)
      crockery(a + 0.31, 0.32, 0.74)
      for (let t = a + 0.54; t < b - 0.2; t += 0.26 + random() * 0.28) {
        tile(t, random() * 1.44 - 0.72, 0.31 + random() * 0.32)
        if (t + 0.25 < b) tile(t + 0.068, -seat, 0.24)
      }
    }
    tile(14.84, 0.37, 0.22)
    gust(16, -0.56, 1.23)
    gust(17, 0.46, 1.35)
    for (let t = 18.12; t < 24; t += 0.48) pulse(t)
    for (let i = 0; i < Math.min(2, cast); i++)
      strikes(
        19.2,
        23.94,
        (t) => runPhase(escapeDistance(t - 19.2), i) / Math.PI + 0.5,
        i ? 0.43 : 0.91,
        i ? -0.31 : 0.16,
        true,
      )
  }
  if (id === 8) {
    latch(0.18, 0.52, 0.74)
    keys(0.76, -0.71, 0.64)
    keys(0.93, -0.71, 0.7)
    latch(4.67, 0.58, 0.49)
    for (let i = 0; i < 3; i++)
      strikes(
        0,
        10.8,
        (t) => 2 * walkingPhase(dormDistance(t, i), i),
        i === 2 ? 0.59 : 0.34,
        0.32 - i * 0.29,
      )
    sound(10.73, 0.43, 192, 54, 0.23, 0.2, 0.012, 'triangle')
    breath(13.45, 0, 0.43)
  }
  if (id === 9) {
    // Readers at the far tables stop first. Only X turns the final page.
    for (const [start, pan, until] of [
      [0.2, -0.71, 3.5],
      [0.85, 0.68, 5.8],
      [1.6, -0.29, 7.7],
    ]) {
      for (let t = start; t < until; t += 1.1 + random()) {
        keys(t, pan, 0.48)
        keys(t + 0.12, pan, 0.4)
        keys(t + 0.29, pan, 0.51)
      }
    }
    page(1.18, 0.54, 0.68)
    page(4.3, -0.54, 0.74)
    page(8.92, 0, 1)
    sound(11.28, 0.17, 740, 370, 0.082, 0.54)
  }
  if (id === 10) {
    for (const [pan, stop] of [
      [-0.65, 9.4],
      [0.5, 5.6],
      [0, 7.7],
    ]) {
      for (let t = random() * 0.47; t < stop; t += 0.07 + random() * 0.16) {
        keys(t, pan, pan === 0 ? 0.91 : 0.54)
        if (random() < 0.14) t += 0.53
      }
    }
    latch(11.17, 0.42, 0.86)
    sound(11.33, 0.67, 168, 44, 0.05, 0, 0.11, 'triangle')
  }
  if (id === 11) {
    for (const [p, last] of [
      [0.71, 5],
      [-0.68, 8.4],
      [0.31, 12.6],
    ]) {
      for (let t = random(); t < last; t += 0.78 + random() * 0.86) {
        crockery(t, p, 0.75 * (1 - t / 16))
        tile(t + 0.19, p, 0.19)
      }
    }
    crockery(13.32, 0, 0.35)
    for (const t of [16.1, 16.43]) sound(t, 0.29, 152, 135, 0.075, -0.2, 0.035, 'triangle')
  }
  if (id === 12) {
    breath(16, 0, 0.42)
    sound(20.36, 1.2, 450, 135, 0.085, 0.32, 0.38, 'noise', 4)
  }
  return ctx
}
