import {cue,emit} from './replay/cues.js'
import solitude from './night-music/walk-1.mp3'
import unease from './night-music/walk-2.mp3'
import dread from './night-music/walk-3.mp3'
import danger from './night-music/danger.mp3'
import escape from './night-music/escape.mp3'

export const tracks=[solitude,unease,dread,danger,escape]
export function nightMusic(audio) {
  const layers = new Map()
  // Muted seats still supply their mix to the replay without opening a device.
  const silent={get currentTime(){return performance.now()/1000}}
  let context, alertUntil = 0

  function stop() {
    for(const url of layers.keys())emit(cue.mix,tracks.indexOf(url),-1,0)
    for (const layer of layers.values()) {
      layer.controller.abort()
      layer.source?.stop()
      layer.gain?.disconnect()
    }
    layers.clear()
    alertUntil = 0
    context = null
  }

  async function load(url, layer, ctx) {
    try {
      let bytes
      if (url.startsWith('data:')) {
        // Local previews embed the MP3. Their connect-src only permits same-origin requests.
        const binary = atob(url.slice(url.indexOf(',') + 1))
        const data = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i++) data[i] = binary.charCodeAt(i)
        bytes = data.buffer
      } else {
        const response = await fetch(url, { signal: layer.controller.signal })
        if (!response.ok) throw Error(response.status)
        bytes = await response.arrayBuffer()
      }
      const buffer = await ctx.decodeAudioData(bytes)
      if (layers.get(url) !== layer) return
      const source = (layer.source = ctx.createBufferSource())
      source.buffer = buffer
      source.loop = true
      source.connect(layer.gain)
      layer.gain.gain.setTargetAtTime(layer.level, ctx.currentTime, 0.65)
      source.start()
    } catch (err) {
      if (!layer.controller.signal.aborted) {
        console.warn('校园配乐加载失败', err)
        layer.retryAt = ctx.currentTime + 5
      }
    }
  }

  function mix(url, level) {
    let layer = layers.get(url)
    const now = context.currentTime
    if (!layer) {
      if (!level) return
      const gain = context.createGain?.()
      if(gain){
        gain.gain.value = 0
        gain.connect(context.destination)
      }
      layer = { gain, level, controller: new AbortController() }
      emit(cue.mix,tracks.indexOf(url),Math.round(level*1000),1)
      layers.set(url, layer)
      if(gain)load(url, layer, context)
    } else if (level && now >= layer.retryAt) {
      delete layer.retryAt
      layer.level = level
      load(url, layer, context)
    } else if (Math.abs(layer.level - level) > 0.01 || (!level && layer.level)) {
      layer.level = level
      emit(cue.mix,tracks.indexOf(url),Math.round(level*1000),0)
      layer.until = now + 3
      if (layer.source) layer.gain.gain.setTargetAtTime(level, now, 0.45)
    } else if (!level && now >= layer.until) {
      layer.controller.abort()
      layer.source?.stop()
      layer.gain?.disconnect()
      emit(cue.mix,tracks.indexOf(url),-1,0)
      layers.delete(url)
    }
  }

  function update(stage, threat, rush, quiet, duck = false) {
    const ctx = audio()||silent
    if (context !== ctx) stop()
    context = ctx
    if (threat) alertUntil = ctx.currentTime + 3
    const chasing = stage >= 2 && stage < 4 && ctx.currentTime < alertUntil
    const level = quiet ? 0.24 : 1
    const bed = level * (chasing ? 0.26 : duck ? 0.16 : 1)
    // The opening room and the first errand share the quiet piano loop.
    mix(solitude, stage === 0 || stage === 1 ? bed * 0.32 : 0)
    mix(unease, stage === 2 ? bed * 0.36 : 0)
    mix(dread, stage === 3 ? bed * 0.25 : 0)
    mix(danger, chasing ? level * 0.72 : 0)
    mix(escape, stage === 4 ? level * (0.6 + 0.19 * rush) : 0)
  }
  return { update, stop }
}
