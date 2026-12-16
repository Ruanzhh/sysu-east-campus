// Procedural foley and a short three-note score. No downloads / microphone.
// A low master level, soft attacks and a compressor keep surprises musical.
export function theatreSound() {
  let ctx,
    main,
    bed,
    noise,
    source,
    effects,
    muted = false,
    quiet = false,
    voice = null,
    speaking = false
  const speech = globalThis.speechSynthesis
  function localVoice() {
    if (!speech) return null
    return speech.getVoices().find((v) => v.localService && /^zh[-_]CN/i.test(v.lang))
  }
  function chain(node, gain, pan, into) {
    node.connect(gain)
    if (!ctx.createStereoPanner) return gain.connect(into)
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    gain.connect(stereo)
    stereo.connect(into)
  }
  function bus() {
    const gain = ctx.createGain()
    gain.connect(main)
    return gain
  }
  function boot() {
    if (muted || !window.AudioContext) return
    if (!ctx) {
      try {
        ctx = new AudioContext()
        main = ctx.createGain()
        main.gain.value = 0.55
        const limiter = ctx.createDynamicsCompressor()
        limiter.threshold.value = -21
        limiter.ratio.value = 6
        main.connect(limiter)
        limiter.connect(ctx.destination)
        noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 3.14), ctx.sampleRate)
        const buffer = noise.getChannelData(0)
        for (let i = 0; i < buffer.length; i++) buffer[i] = Math.random() * 2 - 1
        effects = bus()
      } catch {
        ctx = null
        return
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  }
  function envelope(at, level, attack, len) {
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(level, at + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, at + len)
    return g
  }
  function tone(freq, delay, len, level, pan = 0, end = freq, shape = 'sine', rise = 0.009) {
    const o = ctx.createOscillator(),
      t = ctx.currentTime + delay
    o.type = shape
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(end, t + len)
    chain(o, envelope(t, level, rise, len), pan, effects)
    o.start(t)
    o.stop(t + len + 0.02)
  }
  function rustle(freq, delay, len, level, pan = 0, attack = 0.011) {
    const n = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      t = ctx.currentTime + delay
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = 0.69
    n.buffer = noise
    n.connect(filter)
    chain(filter, envelope(t, level, attack, len), pan, effects)
    n.start(t, 0.06)
    n.stop(t + len)
  }
  function ambient(on) {
    if (!ctx) return
    if (!on || muted) {
      if (bed) {
        bed.gain.cancelScheduledValues(ctx.currentTime)
        bed.gain.setTargetAtTime(0, ctx.currentTime, 0.085)
        for (const o of source) o.stop(ctx.currentTime + 0.38)
        bed = null
        source = []
      }
      return
    }
    if (bed) return
    bed = bus()
    bed.gain.setValueAtTime(0, ctx.currentTime)
    bed.gain.setTargetAtTime(quiet ? 0.41 : 0.68, ctx.currentTime, 1)
    source = []
    for (const [pitch, level, pan] of [
      [680, 0.088, -0.75],
      [1840, 0.037, 0.62],
      [264, 0.064, 0.1],
    ]) {
      const rain = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        gain = ctx.createGain()
      rain.buffer = noise
      rain.loop = true
      rain.playbackRate.value = 0.73 + pitch * 0.00022
      filter.type = 'bandpass'
      filter.frequency.value = pitch
      rain.connect(filter)
      gain.gain.value = level
      chain(filter, gain, pan, bed)
      rain.start()
      source.push(rain)
    }
    for (const f of [73.42, 110, 110.6]) {
      const o = ctx.createOscillator(),
        gain = ctx.createGain()
      o.frequency.value = f
      gain.gain.value = 0.022
      o.connect(gain)
      gain.connect(bed)
      o.start()
      source.push(o)
    }
  }
  function shake(t = 0, pan = 0.34) {
    for (const [r, vol] of [
      [1, 0.105],
      [2.012, 0.037],
      [3.43, 0.013],
      [5.1, 0.004],
    ])
      tone(994 * r, t, 1.93 / r ** 0.31, vol, pan)
    rustle(2850, t, 0.053, 0.054, pan)
  }
  function knock(t, pan) {
    tone(139, t, 0.315, 0.18, pan, 62, 'triangle')
    rustle(479, t, 0.162, 0.125, pan)
  }
  function play(name, i = 0) {
    if (!ctx || muted) return
    switch (name) {
      case 'tick':
        tone(420, 0, 0.073, 0.047, 0, 231, 'triangle')
        rustle(1620, 0, 0.065, 0.086)
        break
      case 'page':
        rustle(1410, 0, 0.31, 0.107, 0.32, 0.12)
        rustle(980, 0.1, 0.23, 0.11, -0.14)
        break
      case 'stamp':
        knock(0, -0.05)
        tone(606, 0.046, 0.13, 0.027)
        break
      case 'turn':
        rustle(1400, 0, 0.17, 0.148)
        tone(743, 0.072, 0.23, 0.042, 0, 899)
        break
      case 'door':
        rustle(197, 0, 1.52, 0.46, 0.15, 0.3)
        tone(105, 0.06, 1.26, 0.107, 0.31, 52, 'triangle', 0.21)
        knock(1, 0.37)
        break
      case 'phone':
        for (const when of [0, 0.51])
          for (let k = 0; k < 5; k++) {
            const at = when + k * 0.074
            tone(842, at, 0.099, 0.044, 0.55)
            tone(1269, at, 0.12, 0.031, 0.58)
          }
        break
      case 'receive':
        tone(433, 0, 0.26, 0.045, -0.4)
        rustle(1750, 0, 0.53, 0.148, -0.43)
        break
      case 'error':
        tone(161, 0, 0.28, 0.103, 0, 89, 'triangle')
        rustle(581, 0.027, 0.15, 0.091)
        break
      case 'win':
        for (const [j, n] of [293.66, 440, 659.26].entries())
          tone(n, j * 0.136, 1.2, 0.089, (j - 1) * 0.2)
        break
      case 'bell':
        shake()
        break
      case 'unfold':
        for (let i = 0; i < 5; i++) {
          const at = 0.48 + 0.377 * i
          rustle(495, at, 0.43, 0.116, i * 0.3 - 0.6, 0.15)
          tone(191 + i * 4, at, 0.32, 0.037, i * 0.3 - 0.6, 430, 'triangle', 0.073)
          knock(at + 0.21, i * 0.32 - 0.64)
        }
        break
      case 'chair':
        rustle(521, 0, 0.51, 0.169, -0.48, 0.15)
        tone(193, 0, 0.38, 0.062, -0.31, 451, 'triangle', 0.09)
        knock(0.21, -0.2)
        break
      case 'step':
        rustle(266, 0, 0.2, 0.16, i)
        tone(98, 0, 0.15, 0.05, i, 61)
        break
      case 'cough':
        rustle(1877, 0, 0.23, 0.142, 0.3, 0.049)
        rustle(831, 0.39, 0.15, 0.165, 0.25)
        tone(184, 0.4, 0.16, 0.068, 0.27, 252, 'triangle')
        tone(312, 0.67, 0.5, 0.033, 0.27, 171)
        break
      case 'strip':
        // Solo the magnetic track. Rain heard here must actually be on the
        // recording, otherwise the dry rehearsal sounds like a stage take.
        if (bed) {
          const t = ctx.currentTime
          bed.gain.cancelScheduledValues(t)
          bed.gain.setTargetAtTime(0.015, t, 0.018)
          bed.gain.setTargetAtTime(quiet ? 0.41 : 0.68, t + 2.25, 0.24)
        }
        if (i !== 1) rustle(949, 0, 1.84, 0.101, -0.1, 0.23)
        if (i === 0 || i === 1) play('cough')
        if (i === 2 || i === 4) {
          const t = i === 2 ? 0.874 : 0
          knock(t, -0.14)
          knock(t + 0.24, -0.14)
        }
        if (i === 0 || i === 4) tone(490, i === 0 ? 0 : 1, 0.51, 0.048, -0.25, 183, 'triangle', 0.05)
        if (i === 0 || i === 3) rustle(87, i === 3 ? 0 : 1.26, 1.75, 0.51, 0.08, 0.092)
        if (i === 3) shake(0.94, -0.23)
        break
      case 'shadow':
        if (!quiet) {
          rustle(311, 0, 1.54, 0.269, -0.89, 0.336)
          tone(82, 0, 2.4, 0.185, 0.42, 38, 'triangle', 0.29)
          knock(0.76, 0.86)
          knock(1.1, 0.79)
          knock(1.8, 0.85)
        }
        break
      case 'thunder':
        if (!quiet) {
          rustle(79, 0, 2.9, 0.318, -0.55, 0.28)
          rustle(191, 0.18, 1.9, 0.091, 0.57, 0.085)
        }
        break
      case 'morning':
        for (const [t, pan] of [
          [0.27, -0.62],
          [0.42, -0.59],
          [1.26, 0.57],
          [1.44, 0.56],
        ]) {
          tone(2109, t, 0.19, 0.021, pan, 3249, 'sine', 0.061)
          tone(2920, t + 0.07, 0.25, 0.015, pan, 1747, 'sine', 0.035)
        }
        break
      case 'music':
        for (const [idx, n] of [293.66, 440, 659.26, 587.33, 493.88, 440, 369.99, 293.66].entries()) {
          tone(n, idx * 0.448, 2.3, 0.088, 0.33 * Math.sin(idx * 1.82))
          tone(n / 2, idx * 0.448, 2.53, 0.051, -0.18, n / 2, 'triangle', 0.013)
        }
    }
  }
  function cut() {
    if (speaking && speech) {
      speech.cancel()
      speaking = false
    }
    if (!ctx) return
    const old = effects
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.018)
    setTimeout(() => old.disconnect(), 125)
    effects = bus()
  }
  function say(text) {
    if (!voice || muted || !speech) return
    if (speaking) speech.cancel()
    const u = new SpeechSynthesisUtterance(text.replace(/【[^】]*】/g, ''))
    u.voice = voice
    u.lang = voice.lang
    u.rate = 0.9
    u.volume = quiet ? 0.52 : 0.65
    speaking = true
    u.onend = u.onerror = () => {
      speaking = false
    }
    speech.speak(u)
  }
  function configure(state, inHall) {
    muted = state.muted
    quiet = state.soft
    if (!muted) boot()
    if (muted) cut()
    if (ctx) main.gain.setTargetAtTime(muted ? 0 : quiet ? 0.39 : 0.58, ctx.currentTime, 0.024)
    if (bed) bed.gain.setTargetAtTime(quiet ? 0.41 : 0.68, ctx.currentTime, 0.25)
    ambient(inHall)
  }
  function stop() {
    ambient(false)
    cut()
  }
  return {
    play,
    configure,
    cut,
    stop,
    say,
    ambient,
    localVoice,
    setVoice(enabled) {
      voice = enabled ? localVoice() : null
      return !!voice
    },
  }
}
