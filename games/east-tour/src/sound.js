// All sounds are synthesized locally. Audio is unlocked by a user gesture.
export class Sound {
  constructor(prefs) {
    this.prefs = prefs
    this.beat = 0
  }
  close() {
    clearInterval(this.musicClock)
    this.ctx?.close().catch(() => {})
    this.ctx = null
  }
  unlock() {
    try {
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext
        if (!C) return
        this.ctx = new C()
        this.gain = this.ctx.createGain()
        this.gain.gain.value = 0.46
        this.gain.connect(this.ctx.destination)
        this.music = this.ctx.createGain()
        this.music.gain.value = this.prefs.music ? 0.25 : 0
        this.music.connect(this.ctx.destination)
        this.musicClock = setInterval(() => this.playMusic(), 300)
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {})
    } catch {}
  }
  playMusic() {
    if (!this.prefs.music || document.hidden || this.ctx.state !== 'running') return
    const k = this.beat++ % 64
    const melody = [
      76, 0, 79, 83, 81, 79, 76, 74, 72, 0, 74, 76, 79, 0, 74, 0, 72, 76, 79, 0, 76, 74, 72, 0, 71, 74, 79,
      81, 79, 76, 74, 0, 76, 0, 79, 83, 84, 0, 83, 79, 81, 0, 76, 74, 72, 0, 69, 0, 67, 71, 74, 76, 74, 72,
      71, 0, 69, 72, 74, 79, 76, 74, 72, 0,
    ]
    const chord = [48, 43, 41, 43, 48, 45, 43, 41][Math.floor(k / 8)]
    if (k % 4 === 0) this.note(chord, 0, 0.67, 0.22, 'triangle', true)
    if (k % 2 === 1) this.note(chord + 19, 0, 0.18, 0.07, 'sine', true)
    if (melody[k]) this.note(melody[k], 0, 0.5, 0.13, 'sine', true)
  }
  note(m, delay, duration, volume = 0.14, wave = 'sine', music = false) {
    if (!this.ctx || (!music && !this.prefs.sound) || document.hidden) return
    const c = this.ctx,
      at = c.currentTime + delay,
      osc = c.createOscillator(),
      a = c.createGain()
    osc.type = wave
    osc.frequency.value = 440 * 2 ** ((m - 69) / 12)
    a.gain.setValueAtTime(0.0001, at)
    a.gain.exponentialRampToValueAtTime(volume, at + 0.012)
    a.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    osc.connect(a)
    a.connect(music ? this.music : this.gain)
    osc.start(at)
    osc.stop(at + duration + 0.025)
  }
  cue(type, e = {}) {
    if (!this.ctx) return
    if (type === 'toggle')
      this.music.gain.setTargetAtTime(this.prefs.music ? 0.25 : 0, this.ctx.currentTime, 0.05)
    if (!this.prefs.sound) return
    if (type === 'step') {
      this.note(58 + (e.left % 6) * 2, 0, 0.084, 0.072, 'triangle')
      return
    }
    if (type === 'dice') {
      for (let k = 0; k < 6; k++) this.note(55 + [2, 12, 3, 7, 1, 16][k], k * 0.052, 0.082, 0.1, 'triangle')
      return
    }
    const tunes = {
      tap: [76],
      open: [71, 78],
      card: [69, 73, 80],
      build: [64, 67, 72, 79],
      day: [72, 76, 79],
      land: [60, 67],
      cash: e.amount < 0 ? [72, 65, 60] : [84, 91, 96],
      rent: [84, 79, 72, 69],
      draw: [72, 79, 83],
      blast: [44, 38, 32],
      demolish: [58, 51, 46],
      spirit: e.god >= 4 && e.god <= 6 ? [59, 55, 51, 47] : [67, 71, 74, 79],
      lotto: [76, 79, 83, 88],
      hit: [80, 87],
      shield: [78, 86, 90],
      select: [71, 74],
      end: [60, 64, 67, 72, 76, 79, 84, 88],
    }
    const seq = tunes[type]
    if (!seq) return
    seq.forEach((m, i) =>
      this.note(
        m,
        i * (type === 'end' ? 0.118 : 0.064),
        type === 'tap' ? 0.1 : 0.33,
        0.12,
        type === 'blast' || type === 'demolish' ? 'triangle' : 'sine'
      )
    )
  }
}
