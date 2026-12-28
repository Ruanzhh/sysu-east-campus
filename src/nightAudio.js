import {cue,emit,waves} from './replay/cues.js'
import { nightMusic } from './nightMusic.js'

const signatureGain = [1.52, 1.55, 1.29, 1.24]

// One bus per game. Disconnecting also silences notes already scheduled for a bell.
export function nightAudio(audio) {
  let bus,
    foot = -Infinity,
    cry = -Infinity,
    nextBeat = Infinity,
    lastTick = -1
  const music = nightMusic(audio)
  function stop() {
    music.stop()
    bus?.disconnect()
    foot = cry = -Infinity
    bus = null
  }
  function context() {
    const ac = audio()
    if (!ac) {
      bus?.disconnect()
      bus=null
      return
    }
    if (bus?.context !== ac) {
      bus?.disconnect()
      bus = ac.createGain()
      bus.connect(ac.destination)
    }
    return ac
  }
  function note(hz, end, duration, volume, delay = 0, type = 'sine', pan = 0) {
    emit(cue.note,Math.round(hz),Math.round(end),Math.round(duration*1000),Math.round(volume*100000),Math.round(delay*1000),waves.indexOf(type),Math.round(pan*100))
    const ac = context()
    if (!ac) return
    playTone(ac,bus,hz,end,duration,volume,delay,type,pan)
  }
  return {
    stop,
    tone: (hz, len = 0.6, gain = 0.06) => note(hz, hz * 0.53, len, gain),
    hush(mute) {
      emit(cue.hush,+!!mute)
      const ac = context()
      if (!ac) return
      const t = ac.currentTime
      bus.gain.cancelScheduledValues(t)
      bus.gain.setTargetAtTime(mute ? 0 : .3, t, .025)
      bus.gain.setTargetAtTime(1, t + (mute ? .5 : 2), .12)
    },
    heartbeat(level = 1) {
      note(98, 40, .24, .13 * level)
      note(80, 38, .19, .08 * level, .21)
    },
    shutter() {
      note(1180, 260, .065, .065, 0, 'triangle')
      note(740, 135, .088, .06, .075, 'triangle')
    },
    tile() {
      note(1600, 930, .075, .068, 0, 'triangle')
      note(510, 210, .13, .08, .018)
    },
    paper() {
      emit(cue.paper)
      const ac = context()
      if (!ac) return
      playPaper(ac,bus)
    },
    incident(kind) {
      const hz = { card: 980, panel: 94, key: 135 }[kind]
      for (const delay of [0, 0.27, 0.61])
        note(
          hz,
          hz * 0.38,
          0.19,
          0.036,
          delay,
          'triangle',
        )
    },
    siren() {
      for (const delay of [0, 1.8, 3.6]) {
        note(310, 710, 1.25, 0.034, delay, 'triangle')
        note(318, 718, 1.25, 0.018, delay, 'triangle')
        note(710, 310, 0.7, 0.024, delay + 1.1)
      }
    },
    horn() {
      for (const hz of [196, 247, 294]) {
        note(hz, hz * 0.98, 0.48, 0.032, 0, 'triangle')
        note(hz, hz * 0.96, 1.5, 0.041, 0.52, 'triangle')
      }
    },
    music: music.update,
    stopMusic: music.stop,
    bell(gain = 1) {
      for (const [i, hz] of [659, 523, 494].entries()) {
        note(hz, hz * 0.995, 2, 0.055 * gain, i * 0.46)
        note(hz * 2.71, hz * 2.68, 0.85, 0.012 * gain, i * 0.46)
      }
    },
    encounter(time, kind) {
      foot = -Infinity
      cry = time
      nextBeat = time + 0.5
      lastTick = -1
      if (kind === 2) this.bell(signatureGain[kind])
      this.voice(kind, kind === 3 ? 0.83 : 0.38, signatureGain[kind])
    },
    // One pulse per listener. Use the simulation clock so a pause or a
    // successful flash never leaves a scheduled countdown playing.
    warning(time, distance, inspectionStart) {
      if (inspectionStart != null) {
        const tick = Math.floor(time - inspectionStart)
        if (tick !== lastTick && tick >= 0 && tick < 3) {
          lastTick = tick
          this.tone(880, 0.14, 0.033 * signatureGain[2])
        }
      }
      if (time < nextBeat) return
      const pressure = Math.max(0, Math.min(1, (14 - distance) / 11))
      this.heartbeat(0.72 + 0.38 * pressure)
      nextBeat = time + 1.03 - 0.54 * pressure
    },
    approach(time, distance, kind, walking, disguised, pan = 0, finale = false) {
      if (distance > 32) return
      const pressure = Math.max(0, Math.min(1, (24 - distance) / 21))
      const gain = finale || disguised ? 1 : signatureGain[kind]
      const heavy = !finale && kind === 1
      const interval = heavy ? 0.61 - 0.32 * pressure : disguised ? 0.44 : 0.68 - 0.46 * pressure
      if (heavy && walking && time - foot >= interval) {
        foot = time
        note(146, 43, 0.24, gain * (0.038 + 0.045 * pressure), 0, 'triangle', pan)
        note(410, 108, 0.085, gain * (0.015 + 0.012 * pressure), 0.065, 'triangle', pan)
      } else if (walking && time - foot >= interval) {
        foot = time
        const weight = disguised ? 0.023 : gain * (0.015 + 0.091 * pressure ** 2)
        note(174 - 66 * pressure, disguised ? 79 : 38, 0.18, weight, 0, 'triangle', pan)
        note(320, 103, 0.054, weight * 0.38, 0.016, 'sine', pan)
        if (!disguised) note(91, 31, 0.27, weight * 0.68, 0.045, 'sine', pan)
      }
      if (!disguised && time - cry >= 5.4 - 3.65 * pressure) {
        cry = time
        this.voice(kind, pressure, gain)
      }
    },
    voice(kind, pressure = 1, gain = 1) {
      const pitch = 1.14 - 0.44 * pressure
      const call = (start, end, len, volume, delay = 0, type) =>
        note(
          start * pitch,
          end * pitch,
          len,
          volume * gain * (0.25 + 0.75 * pressure),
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

export function playTone(ac,bus,hz,end,duration,volume,delay,type,pan){
    const t = ac.currentTime + delay,
      o = ac.createOscillator(),
      g = ac.createGain()
    o.type = type
    o.frequency.setValueAtTime(hz, t)
    o.frequency.exponentialRampToValueAtTime(end, t + duration)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(volume, t + 0.018)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    o.connect(g)
    if (pan && ac.createStereoPanner) {
      const stereo = ac.createStereoPanner()
      stereo.pan.value = pan * .65
      g.connect(stereo).connect(bus)
    } else g.connect(bus)
    o.start(t)
    o.stop(t + duration)
    return o
}
export function playPaper(ac,bus,start=ac.currentTime){
      const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * .35), ac.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) {
        const t = i / data.length
        data[i] = (Math.random() - .5) * .14 * Math.sin(t * Math.PI) * (1 + .6 * Math.sin(17 * t))
      }
      const filter = ac.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(3200, start)
      filter.frequency.exponentialRampToValueAtTime(880, start + .35)
      const source = ac.createBufferSource()
      source.buffer = buffer
      source.connect(filter).connect(bus)
      source.start(start)
      return source
}
