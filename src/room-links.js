import { freshToken, recentSequence } from './room-protocol.js'
import { canMove, movement, validAim } from './room-motion.js'
import { dataChannel } from './room-rtc.js'

// The WebSocket remains the membership authority. Each pair independently
// graduates to a data channel after a successful round trip on that channel.
export function roomLinks({ signal, motion, visual, changed, voice }) {
  const capability = typeof RTCPeerConnection === 'function' ? 'rtc' : 'ws'
  const peers = new Map()
  let local, timer
  let serial = 0,
    frame = 0

  function probe(p, lane) {
    lane.token = ++serial
    lane.sent = performance.now()
    const ping = ['ping', lane.token]
    if (lane === p.ws) signal(p.id, ping)
    else p.channel?.send(ping)
  }
  function echo(p, lane, [kind, token]) {
    if (!Number.isSafeInteger(token) || token < 1) return
    if (kind === 'ping') {
      const pong = ['pong', token]
      if (lane === p.ws) signal(p.id, pong)
      else p.channel?.send(pong)
    } else if (kind === 'pong' && token === lane.token) {
      lane.token = null
      lane.seen = performance.now()
      lane.rtt = Math.round(lane.seen - lane.sent)
      const upgrade = lane === p.rtc && !p.direct
      if (upgrade) {
        p.direct = true
        p.failures = 0
      }
      changed(upgrade)
    }
  }
  function fallback(p, notify = true) {
    if (notify && p.channel) signal(p.id, ['stop', p.channel.key])
    p.channel?.close()
    p.channel = null
    p.rtc = null
    p.retry = performance.now() + Math.min(60000, 3000 * 2 ** Math.min(p.failures++, 5))
    if (p.direct) {
      p.direct = false
      p.ws = {}
      probe(p, p.ws)
      changed(true)
    }
  }
  function speaking(p) {
    return p?.direct && local?.pose && local.round && p.state?.round === local.round && p.state.pose
  }
  function received(p, message) {
    if (message instanceof ArrayBuffer) {
      if (speaking(p)) voice?.(p.id, message)
      return
    }
    const [kind, n, round, seq, pose] = message
    if (kind === 'ping' || kind === 'pong') return echo(p, p.rtc, message)
    if (!p.state.pose || round !== local.round || round !== p.state.round) return
    if (kind === 'swing') {
      // Only the animation is speculative. Never accept a hit, target, weapon,
      // health, score or inventory change from another browser.
      const [, cue, , form, aim] = message
      if (
        !recentSequence(p.seq, cue) ||
        !Number.isInteger(form) ||
        form < 0 ||
        form > 5 ||
        (aim != null && !validAim(aim)) ||
        p.state.pose[4]
      )
        return
      return visual(p.id, cue, form, aim)
    }
    if (
      kind !== 'move' ||
      !Number.isSafeInteger(n) ||
      n <= p.rtc.last ||
      !recentSequence(p.seq, seq) ||
      !canMove(p.state, pose)
    )
      return
    p.rtc.last = n
    p.rtc.moved = performance.now()
    motion(p.id, undefined, pose, p.rtc.rtt, seq, message[5])
  }
  function begin(p, key, offer) {
    p.rtc = { started: performance.now(), last: 0 }
    try {
      p.channel = dataChannel({
        key,
        signal: (message) => signal(p.id, message),
        failed: () => fallback(p),
        opened() {
          p.rtc.opened = performance.now()
          probe(p, p.rtc)
        },
        received: (message) => received(p, message),
      })
      p.channel.negotiate(offer ? 'offer' : undefined, offer)
    } catch {
      fallback(p)
    }
  }
  function dial(p, now) {
    // Stable seat IDs elect exactly one caller, even on simultaneous joins.
    if (p.call && p.ready && !p.channel && now >= p.retry) begin(p, freshToken().slice(0, 16))
  }
  function check() {
    const now = performance.now()
    for (const p of peers.values()) {
      const rtc = p.rtc
      if (rtc) {
        if (rtc.opened != null) {
          if (now - (rtc.seen ?? rtc.opened) > 4500) fallback(p)
          else if (now - rtc.sent >= 1500) probe(p, rtc)
        } else if (now - rtc.started > 9000) fallback(p)
      }
      if (!p.direct && p.ws && now - p.ws.sent >= 3000) probe(p, p.ws)
      dial(p, now)
    }
  }
  function clear() {
    clearInterval(timer)
    timer = null
    for (const p of peers.values()) p.channel?.close()
    peers.clear()
    local = null
  }
  return {
    capability,
    clear,
    sync({ self: id, match, players, links, streaming }) {
      local = movement(
        players.find((u) => u.id === id),
        match,
      )
      for (const [key, p] of peers) {
        if (!players.some((u) => u.id === key) || p.mode !== links?.[key]) {
          p.channel?.close()
          peers.delete(key)
        }
      }
      for (const u of players) {
        if (u.id === id) continue
        let p = peers.get(u.id)
        if (!p) {
          const mode = links?.[u.id]
          const compatible = mode === 'rtc' || mode === 'ws'
          p = {
            id: u.id,
            mode,
            ws: compatible ? {} : null,
            call: mode === 'rtc' && capability === 'rtc' && id < u.id,
            retry: 0,
            failures: 0,
          }
          peers.set(u.id, p)
          if (p.ws) probe(p, p.ws)
        }
        p.legacy = (!links && streaming) || p.mode === 'legacy'
        p.seq = u.seq
        p.state = movement(u, match)
      }
      if (!peers.size || ![...peers.values()].some((p) => p.ws)) {
        clearInterval(timer)
        timer = null
      } else if (!timer) timer = setInterval(check, 500)
    },
    receive(id, message) {
      const p = peers.get(id)
      if (!p?.ws || !Array.isArray(message)) return
      const [type, key, data] = message
      if (type === 'ping' || type === 'pong') {
        echo(p, p.ws, message)
        p.ready = true
        dial(p, performance.now())
        return
      }
      if (p.mode !== 'rtc' || capability !== 'rtc') return
      if (type === 'offer' && !p.call && !p.channel) return begin(p, key, data)
      if (!p.channel || p.channel.key !== key) return
      if (type === 'answer' && p.call) p.channel.negotiate('answer', data)
      if (type === 'ice') p.channel.ice(data)
      if (type === 'stop') fallback(p, false)
    },
    relay(id, tick, pose, serverPing, stamp) {
      const p = peers.get(id)
      // Ignore a delayed duplicate from the previous path during handover.
      if (p?.direct && performance.now() - p.rtc.moved < 350) return
      motion(id, tick, pose, p?.ws?.rtt ?? serverPing, undefined, stamp ?? tick)
    },
    voice(id, frame) {
      const peer = peers.get(id)
      if (speaking(peer)) peer.channel.voice(frame)
    },
    swing(sequence, form, aim) {
      if (!local?.pose || local.pose[4]) return
      const message = ['swing', sequence, local.round, form ?? 0, aim]
      for (const p of peers.values())
        if (p.direct && p.state.round === local.round && p.state.pose) p.channel.send(message)
    },
    move(pose, sequence, stamp) {
      const direct = []
      if (local && canMove(local, pose)) {
        const message = ['move', ++frame, local.round, sequence, pose, stamp]
        for (const p of peers.values()) {
          if (p.direct && p.state.round === local.round && p.channel.send(message)) direct.push(p.id)
        }
      }
      // Omit the server frame altogether when everyone already has a copy.
      return direct.length && direct.length === peers.size ? null : direct
    },
    info(id) {
      const p = peers.get(id)
      if (p?.direct) return { mode: 'rtc', rtt: p.rtc.rtt }
      if (p?.ws) return { mode: 'ws', rtt: performance.now() - p.ws.seen < 6000 ? p.ws.rtt : undefined }
      return { mode: p?.legacy ? 'legacy' : 'http' }
    },
  }
}
