// The exhibit plays short synthetic demonstrations, never historical recordings.
// Keep the signal descriptions and levels available with audio completely off.
export const signals = [
  {
    label: '两下金属轻响',
    hear: [0.35, 0],
    tones: [
      [530, 0.026, 0.04],
      [730, 0.14, 0.06],
    ],
  },
  {
    label: '低沉的一记闷响',
    hear: [1, 0],
    tones: [
      [83, 0, 0.38],
      [58, 0.056, 0.44],
      [163, 0, 0.13],
    ],
  },
  {
    label: '短促的一声脆响',
    hear: [1, 0.84],
    tones: [
      [187, 0.01, 0.14],
      [96, 0.04, 0.25],
    ],
  },
  {
    label: '碎响，余音长',
    hear: [0.57, 0.16],
    tones: [
      [1231, 0.01, 0.25],
      [1700, 0.07, 0.54],
      [2040, 0.135, 0.39],
      [1152, 0.237, 0.32],
    ],
  },
]
export const positions = ['床边', '门外', '园中']
export const strength = (id, ear) =>
  ear === 0 ? 1 : signals[id].hear[ear - 1] * (ear === 1 ? 0.73 : 0.49)
export const playback = [
  '床边　·　低而重的一响，紧跟一声脆响。',
  '门外　·　先闷，后脆。',
  '园中　·　头一声辨不出，只听见后面一声。',
]
export function makeAudio() {
  let ctx, master, noise, output
  function prepare() {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return false
    if (!ctx) {
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = 0.52
      master.connect(ctx.destination)
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return true
  }
  function envelope(source, target, at, length, level) {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(level, at + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    source.connect(gain).connect(output)
    target.start(at)
    target.stop(at + length + 0.01)
  }
  function tone(hz, at, length, level = 0.147) {
    const o = ctx.createOscillator()
    o.frequency.value = hz
    envelope(o, o, at, length, level)
  }
  function rush(hz, at, length, level = 0.2) {
    const n = ctx.createBufferSource()
    n.buffer = noise
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = hz
    n.connect(f)
    envelope(f, n, at, length, level)
  }
  function play(id, delay = 0, ear = 0) {
    if (!prepare()) return
    output = master
    const at = ctx.currentTime + 0.012 + delay
    if (typeof id === 'number') {
      const level = strength(id, ear)
      if (!level) return
      if (ear !== 0) {
        const filter = ctx.createBiquadFilter(),
          gain = ctx.createGain()
        filter.type = 'lowpass'
        filter.frequency.value = ear === 1 ? 2750 : 1540
        gain.gain.value = level
        filter.connect(gain).connect(master)
        output = filter
      }
      const burst = [
        [4200, 0.085, 0.2],
        [720, 0.36, 0.63],
        [3600, 0.199, 0.56],
        [7300, 0.36, 0.25],
      ][id]
      rush(burst[0], at, burst[1], burst[2])
      for (const [pitch, offset, duration] of signals[id].tones)
        tone(pitch, at + offset, duration, id === 1 ? 0.25 : 0.076)
      if (id === 2) rush(1180, at + 0.16, 0.43, 0.115)
    } else if (id === 'needle') {
      for (let n = 0; n < 4; n++) rush(3900, at + n * 0.083, 0.031, 0.054)
    } else if (id === 'hinge') {
      for (const [i, frequency] of [348, 322, 306, 352, 319, 280, 267].entries())
        tone(frequency, at + i * 0.067, 0.2, 0.032)
      rush(940, at, 0.55, 0.086)
    } else if (id === 'drag') {
      rush(365, at, 0.74, 0.28)
      for (let n = 0; n < 6; n++) tone(86 + n * 7, at + n * 0.078, 0.195, 0.055)
      rush(520, at + 0.47, 0.24, 0.26)
    } else if (id === 'door') {
      rush(622, at, 0.68, 0.23)
      for (const n of [0, 1, 2, 3]) tone(101 + n * 13, at + n * 0.077, 0.27, 0.038)
    } else if (id === 'mark') {
      tone(392, at, 0.72, 0.064)
      tone(588, at + 0.138, 0.88, 0.052)
    } else if (id === 'paper') rush(4700, at, 0.29, 0.067)
    else if (id === 'start') {
      tone(110, at, 2.1, 0.08)
      tone(164.81, at + 0.24, 1.7, 0.047)
      tone(232.87, at + 0.58, 1.4, 0.04)
    } else {
      rush(2400, at, 0.063, 0.12)
      tone(381, at, 0.067, 0.06)
    }
  }
  // Silence both the current sound and any scheduled second sound when
  // moving to a new listening point or lifting the needle.
  function hush() {
    if (!ctx) return
    master.disconnect()
    master = ctx.createGain()
    master.gain.value = 0.52
    master.connect(ctx.destination)
  }
  function stop() {
    if (ctx) {
      master.disconnect()
      ctx.close().catch(() => {})
      ctx = master = noise = output = null
    }
  }
  return { play, stop, hush }
}
