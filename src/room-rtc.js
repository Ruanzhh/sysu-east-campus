import { bytes } from './shift/mic.js'

// One short-lived negotiation per pair. Both browsers agree on stream 0.
// Only newer poses matter, so never wait for a lost packet to be retransmitted.
export function dataChannel({ key, signal, opened, received, failed }) {
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] })
  let closed = false,
    local = false,
    remote = false,
    channel
  const outgoing = [],
    incoming = []
  function close() {
    if (closed) return
    closed = true
    channel?.close()
    pc.close()
  }
  function fail() {
    if (!closed) failed()
  }
  try {
    channel = pc.createDataChannel('campus-motion', {
      negotiated: true,
      id: 0,
      ordered: false,
      maxRetransmits: 0,
    })
  } catch (e) {
    close()
    throw e
  }
  channel.binaryType = 'arraybuffer'
  channel.onopen = () => {
    if (!closed) opened()
  }
  channel.onclose = channel.onerror = fail
  channel.onmessage = ({ data }) => {
    if (closed) return
    if (data instanceof ArrayBuffer) {
      if (data.byteLength === bytes) received(data)
      return
    }
    if (typeof data !== 'string' || data.length > 768) return
    let message
    try {
      message = JSON.parse(data)
    } catch {}
    if (Array.isArray(message)) received(message)
  }
  pc.onconnectionstatechange = () => {
    if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) fail()
  }
  pc.oniceconnectionstatechange = () => {
    if (['failed', 'disconnected'].includes(pc.iceConnectionState)) fail()
  }
  pc.onicecandidate = ({ candidate }) => {
    if (closed || !candidate?.candidate) return
    if (local) signal(['ice', key, candidate.candidate])
    else outgoing.push(candidate.candidate)
  }
  function add(candidate) {
    // A stale or unusable candidate must not discard a working LAN path.
    pc.addIceCandidate({ candidate, sdpMLineIndex: 0 }).catch(() => {})
  }
  async function negotiate(type, sdp) {
    if (type) {
      await pc.setRemoteDescription({ type, sdp })
      if (closed) return
      remote = true
      for (const candidate of incoming.splice(0)) add(candidate)
      if (type === 'answer') return
    }
    await pc.setLocalDescription()
    if (closed) return
    const description = pc.localDescription
    signal([description.type, key, description.sdp])
    local = true
    for (const candidate of outgoing.splice(0)) signal(['ice', key, candidate])
  }
  return {
    key,
    negotiate: (type, sdp) => negotiate(type, sdp).catch(fail),
    ice(candidate) {
      if (remote) add(candidate)
      else if (incoming.length < 32) incoming.push(candidate)
    },
    // Audio never takes the reliable/relayed fallback, and drops before a
    // growing queue could interfere with character motion.
    voice(frame) {
      if (
        closed ||
        channel.readyState !== 'open' ||
        channel.bufferedAmount > 1500 ||
        frame.byteLength !== bytes
      )
        return
      try {
        channel.send(frame)
      } catch {}
    },
    send(message) {
      if (closed) return false
      if (channel.readyState !== 'open' || channel.bufferedAmount > 4096) {
        fail()
        return false
      }
      try {
        channel.send(JSON.stringify(message))
        return true
      } catch {
        fail()
        return false
      }
    },
    close,
  }
}
