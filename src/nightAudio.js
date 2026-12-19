// One bus per game. Disconnecting also silences notes already scheduled for a bell.
export function nightAudio(audio) {
  let bus,
    foot = -Infinity,
    cry = -Infinity,
    stage = -1,
    next = 0,
    index = 0
  function stop() {
    bus?.disconnect()
    foot = cry = -Infinity
    bus = null
    next = index = 0
  }
  function note(hz, end, duration, volume, delay = 0, type = 'sine') {
    const ac = audio()
    if (!ac) return stop()
    if (bus?.context !== ac) {
      bus?.disconnect()
      bus = ac.createGain()
      bus.connect(ac.destination)
    }
    const t = ac.currentTime + delay,
      o = ac.createOscillator(),
      g = ac.createGain()
    o.type = type
    o.frequency.setValueAtTime(hz, t)
    o.frequency.exponentialRampToValueAtTime(end, t + duration)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(volume, t + 0.018)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    o.connect(g).connect(bus)
    o.start(t)
    o.stop(t + duration)
  }
  return {
    stop,
    tone: (hz, len = 0.6, gain = 0.06) => note(hz, hz * 0.53, len, gain),
    music(time, phase) {
      if (!audio()) return stop()
      if (stage !== phase) {
        stage = phase
        index = next = 0
      }
      const second = phase > 0
      if (time < next) return
      const root = [55, 55, 58.27, 55, 41.2, 41.2, 38.89, 51.91][index++ % 8]
      next = time + [2.3, 0.46, 0.31][phase]
      note(root, root * 0.98, second ? 0.62 : 4, 0.052, 0, 'triangle')
      if (phase === 2) note(root * 8, root * 6, 0.28, 0.023, 0.135, 'triangle')
      if (second) note(92, 34, 0.24, 0.072, 0.18)
      else note(root * 4.04, root * 4, 3.8, 0.016, 0.31)
    },
    bell() {
      for (const [i, hz] of [659, 523, 494].entries()) {
        note(hz, hz * 0.995, 2, 0.055, i * 0.46)
        note(hz * 2.71, hz * 2.68, 0.85, 0.012, i * 0.46)
      }
    },
    encounter(time, kind) {
      foot = -Infinity
      cry = time
      if (kind !== 3) this.voice(kind, 0.38)
    },
    approach(time, distance, kind, walking, disguised) {
      if (distance > 32 || !audio()) return
      const pressure = Math.max(0, Math.min(1, (24 - distance) / 21))
      const interval = disguised ? 0.44 : 0.68 - 0.46 * pressure
      if (walking && time - foot >= interval) {
        foot = time
        const weight = disguised ? 0.023 : 0.015 + 0.091 * pressure ** 2
        note(174 - 66 * pressure, disguised ? 79 : 38, 0.18, weight, 0, 'triangle')
        note(320, 103, 0.054, weight * 0.38, 0.016)
        if (!disguised) note(91, 31, 0.27, weight * 0.68, 0.045)
      }
      if (!disguised && time - cry >= 5.4 - 3.65 * pressure) {
        cry = time
        this.voice(kind, pressure)
      }
    },
    voice(kind, pressure = 1) {
      const pitch = 1.14 - 0.44 * pressure
      const call = (start, end, len, volume, delay = 0, type) =>
        note(
          start * pitch,
          end * pitch,
          len,
          volume * (0.25 + 0.75 * pressure),
          delay * (1.2 - 0.55 * pressure),
          type,
        )

      if (kind === 0) {
        call(1200, 370, 1.4, 0.024)
        call(1170, 360, 1.6, 0.021)
      }
      if (kind === 1) for (let i = 0; i < 5; i++) call(150, 36, 0.22, 0.082, i * 0.18, 'triangle')
      if (kind === 2)
        for (let i = 0; i < 3; i++) {
          call(740, 698, 0.45, 0.045, i * 0.38)
          call(2030, 1990, 0.32, 0.013, i * 0.38)
        }
      if (kind === 3) {
        call(88, 480, 0.38, 0.041, 0, 'sawtooth')
        call(570, 49, 1.2, 0.07, 0.24, 'triangle')
      }
    },
  }
}
