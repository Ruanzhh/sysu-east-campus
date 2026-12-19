import { distance, heading, visible } from './layout.js'
import { bytes, samples, head, hz } from './mic.js'

export function proximity(map, self, peer) {
  const d = distance(self, peer)
  if (d >= 18) return 0
  const clear = visible(map, self, peer)
  return Math.max(0, 1 - d / (clear ? 18 : 8)) * (clear ? 1 : 0.34)
}

// Opt-in is scoped to a single round. Capture exists only during one press.
// Both ends apply range and membership before sending or playing any samples.
export function radio({ status, team, openAudio, say, wake }) {
  let output,
    serial = 0,
    pending = false,
    stream,
    source,
    work,
    loaded,
    sequence = 0
  let heard = 0,
    voices = new Map()
  function drop() {
    serial++
    pending = false
    if (work) {
      work.port.onmessage = null
      work.port.close()
    }
    stream?.getTracks().forEach((track) => track.stop())
    source?.disconnect()
    work?.disconnect()
    source = stream = work = null
    heard = 0
  }
  function mute() {
    drop()
    for (const item of voices.values()) {
      item.bus.gain.value = 0
      item.bus.disconnect()
    }
    voices.clear()
  }
  function disable() {
    output = null
    mute()
  }
  function peers() {
    const current = status()
    if (!current || !output) return []
    const { map, hero, crew, state } = current
    const near = []
    for (const a of crew) {
      const bag = state.people[a.seat]
      if (
        !a.id ||
        !a.hp ||
        !a.present ||
        !bag?.voice ||
        bag.voice <= state.at ||
        bag.hidden ||
        bag.waiting ||
        !team()?.direct(a.id)
      )
        continue
      const gain = proximity(map, hero, a)
      if (gain > 0)
        near.push({ id: a.id, pan: Math.sin(heading(hero, a) - hero.yaw), gain, name: a.name })
    }
    return near
  }
  function enable() {
    // Listening is an explicit choice independent of environmental effects.
    const ctx = openAudio()
    if (!ctx) return say('当前浏览器不支持语音')
    if (!navigator.mediaDevices?.getUserMedia || !ctx.audioWorklet || !isSecureContext) {
      return say('近讲需要使用支持麦克风的安全网页')
    }
    output = ctx
    wake()
  }
  function emit(data) {
    const active = status()
    if (!active || !output || !stream || document.hidden) {
      drop()
      return
    }
    const targets = peers()
    if (!targets.length) {
      drop()
      return
    }
    let sum = 0
    for (const sample of data) sum += sample * sample
    if (sum / samples > 195 ** 2) {
      const start = heard < performance.now()
      heard = performance.now() + 260
      if (start) wake()
    }
    if (heard < performance.now()) return
    const frame = new ArrayBuffer(bytes)
    const h = new DataView(frame)
    h.setFloat64(0, active.round)
    h.setUint32(8, ++sequence)
    h.setUint8(12, active.state.level)
    h.setUint16(13, Math.floor(active.state.at * 10))
    new Int16Array(frame, head).set(data)
    for (const a of targets) team().voice(a.id, frame)
  }

  async function press() {
    if (!output || stream || pending || !status()) return
    const ctx = output
    if (!peers().length) return say('附近暂无直连听众')
    pending = true
    const request = ++serial
    ctx.resume().catch(() => {})
    try {
      const mic = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      })
      if (request !== serial || !status() || !peers().length) {
        mic.getTracks().forEach((track) => track.stop())
        if (request === serial) drop()
        return
      }
      stream = mic
      if (ctx !== loaded) {
        await ctx.audioWorklet.addModule('/shift-input.js')
        loaded = ctx
      }
      if (request !== serial) return
      if (!status() || !peers().length) return drop()
      source = ctx.createMediaStreamSource(mic)
      work = new AudioWorkletNode(ctx, 'shift-input', {
        numberOfInputs: 1,
        numberOfOutputs: 0,
        channelCount: 1,
      })
      work.port.onmessage = (e) => emit(e.data)
      source.connect(work)
      pending = false
      mic.getAudioTracks()[0].onended = () => {
        if (request === serial) drop()
      }
    } catch (e) {
      if (request !== serial) return
      drop()
      say(e.name === 'NotAllowedError' ? '麦克风未获授权，仍可收听' : '暂时无法使用麦克风')
    }
  }
  function receive(id, frame) {
    const active = status()
    if (!output || !active || !(frame instanceof ArrayBuffer) || frame.byteLength !== bytes) return
    const peer = peers().find((a) => a.id === id)
    const h = new DataView(frame)
    if (
      !peer ||
      active.round !== h.getFloat64(0) ||
      active.state.level !== h.getUint8(12) ||
      Math.abs(active.state.at - h.getUint16(13) / 10) > 1.25
    )
      return
    const ctx = output
    if (ctx.state !== 'running') return
    let item = voices.get(id)
    if (!item) {
      const bus = ctx.createGain(),
        pan = ctx.createStereoPanner()
      pan.connect(bus).connect(ctx.destination)
      item = { bus, pan, time: 0, last: -1 }
      voices.set(id, item)
    }
    const n = h.getUint32(8)
    if ((n <= item.last && item.time > ctx.currentTime - 1) || item.time > ctx.currentTime + 0.19) return
    const buffer = ctx.createBuffer(1, samples, hz)
    const pcm = buffer.getChannelData(0),
      values = new Int16Array(frame, head)
    for (let i = 0; i < samples; i++) pcm[i] = values[i] / 32768
    item.pan.pan.value = peer.pan
    item.bus.gain.value = peer.gain * 0.84
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.connect(item.pan)
    const at = item.time >= ctx.currentTime ? item.time : ctx.currentTime + 0.05
    src.start(at)
    item.time = at + samples / hz
    item.last = n
    item.speaker = peer.name
    item.spoke = performance.now() + 320
  }
  return {
    receive,
    enable,
    disable,
    press,
    drop,
    mute,
    get enabled() {
      return !!output
    },
    get pressed() {
      return !!(stream || pending)
    },
    check() {
      if (!output) return
      if (!status()) {
        if (stream || pending || voices.size) mute()
        return
      }
      if ((pending || stream) && !peers().length) drop()
      if (!voices.size) return
      const targets = peers()
      for (const [id, item] of voices)
        if (!targets.some((t) => t.id === id)) {
          item.bus.disconnect()
          voices.delete(id)
        }
    },
    get code() {
      return output && status() ? (stream && heard > performance.now() ? 2 : 1) : undefined
    },
    speakers() {
      if (!output || !voices.size) return ''
      const now = performance.now()
      return Array.from(voices.values())
        .filter((v) => v.spoke > now)
        .map((v) => (v.pan.pan.value < -0.26 ? '‹ ' : v.pan.pan.value > 0.26 ? '› ' : '') + v.speaker)
        .join('、')
    },
    label(touch) {
      if (!status()) return '近讲暂停'
      if (pending) return '连接中 · 松开取消'
      if (stream) return heard > performance.now() ? '正在讲话' : '麦克风已开'
      return (touch ? '按住说话　' : '按住 T　') + peers().length + ' 人'
    },
  }
}
