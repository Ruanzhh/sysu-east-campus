import { roomTiming, activePeriod, nextDelay } from './roomTiming.js'
import { tableAt } from './venues.js'
import { freshToken, sameBody, jumpHeight } from './room-protocol.js'
import { roomSocket } from './room-socket.js'

const endpoint = '/api/room'
const failures = {
  expired: '这个房间已结束，或者邀请链接已失效。',
  full: '房间已经满了，请等朋友退出后再试。',
  invalid: '联机数据有误，请重新打开完整的邀请链接。',
  denied: '只有房主能结束房间。',
  origin: '请在游戏原网页打开邀请链接。',
}

async function post(data) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(10000),
    cache: 'no-store',
  })
  if (res.status >= 500) throw Error('unavailable')
  const reply = await res.json()
  if (!res.ok) throw Error(reply.error || 'unavailable')
  return reply
}

// Keep at most one authoritative exchange in flight. Independent push frames
// need no database round trip, so a slow snapshot never stalls movement.
export function connectRoom({
  room,
  name,
  sample,
  entities,
  fighting,
  match,
  travel,
  circuit,
  items,
  theatre,
  ready,
  talk,
  voice,
  motion,
  visual,
  combat,
  linksChanged,
  status,
  stopped,
}) {
  // Only a departing document hands its private session to its replacement.
  // Ordinary invite links and newly opened tabs never carry the credential.
  const slot = 'east_room_resume'
  let session = freshToken(),
    suspended = false
  try {
    const saved = JSON.parse(sessionStorage.getItem(slot))
    sessionStorage.removeItem(slot)
    if (room && saved?.room === room && /^[0-9a-f]{32}$/.test(saved.session)) session = saved.session
  } catch {}
  let measure = roomTiming()
  let confirmedTable,
    socket,
    viaSocket,
    lastPose,
    lastMotion = 0,
    stopCopies = 0,
    streaming = false
  const changed = (p, old) => !old || p.length !== old.length || p.some((v, i) => v !== old[i])
  function request(data) {
    if (socket?.ready) return socket.request(data)
    return post({ ...data, session, room })
  }
  async function table(op, cmd) {
    if (!enrolled || ended) throw Error('expired')
    if (cmd.rev == null && confirmedTable !== op) {
      if (busy) urgent = true
      else {
        clearTimeout(timer)
        await exchange()
      }
      if (confirmedTable !== op) return { error: 'venue' }
    }
    return request({ ...cmd, op })
  }
  let urgent = false
  let sequence = 0,
    ended = false,
    initial = true,
    enrolled = false,
    failuresInRow = 0,
    timer = 0,
    busy = false,
    sentAt = 0,
    activeUntil = 0,
    previous = null,
    shared = 0,
    group = 1
  function wake(immediate = false) {
    if (busy) urgent = true
    else if (immediate) {
      clearTimeout(timer)
      exchange()
    } else schedule(0)
  }
  function forget() {
    if (!room) return
    const body = JSON.stringify({ op: 'leave', session, room })
    // A keepalive request can complete while the tab is unloading.
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {})
  }
  function stop(reason = '', leave = true) {
    if (ended) return
    ended = true
    clearTimeout(timer)
    socket?.close()
    if (leave) forget()
    stopped(reason)
  }
  function schedule(delay) {
    if (ended) return
    clearTimeout(timer)
    timer = setTimeout(exchange, delay)
  }
  async function exchange() {
    if (busy || ended) return
    busy = true
    const op = !room ? 'create' : enrolled ? 'sync' : 'join'
    sentAt = performance.now()
    previous = sample()
    const completed = theatre?.progress() || 0
    try {
      const trip = travel?.()
      const race = op === 'sync' ? circuit?.() : undefined
      const yellow = op === 'sync' ? theatre?.yellow?.message() : undefined
      const packet = {
        op,
        nickname: name,
        pose: previous,
        ...trip,
        circuit: race,
        yellow,
        match: op === 'sync' ? match() : null,
        entities: op === 'sync' ? entities?.() : undefined,
        fight: op === 'sync' ? fighting() : null,
        ...(op === 'sync' && completed & ~shared ? { theatre: completed } : {}),
        sequence: ++sequence,
      }
      let ws = !!socket?.ready
      let reply
      try {
        reply = await request(packet)
      } catch (e) {
        // A sync is guarded by its sequence even when the acknowledgement is
        // lost. Never replay unsequenced actions such as table or duel commands.
        if (ended || op !== 'sync' || e.message !== 'socket') throw e
        ws = false
        reply = await post({ ...packet, room, session })
      }
      if (reply.room) room = reply.room
      if (ended) {
        if (!suspended && op !== 'sync') forget()
        return
      }
      // The replacement page must advance the existing seat's sequence.
      if (Number.isSafeInteger(reply.sequence)) sequence = Math.max(sequence, reply.sequence)
      const now = performance.now()
      const players = reply.players
      group = players.length
      if (reply.channel && typeof WebSocket !== 'undefined' && !socket) {
        socket = roomSocket({
          channel: reply.channel,
          room,
          session,
          wake,
          voice,
          talk,
          motion,
          visual,
          combat,
          items,
          stop,
          changed(reroute) {
            if (reroute) lastPose = null
            linksChanged()
          },
        })
      }
      if (ws && socket.ready) socket.links.sync(reply)
      if (ws !== viaSocket) {
        viaSocket = ws
        lastPose = null
        measure = roomTiming()
      }
      streaming = ws && reply.streaming
      const realtime = !!(
        race ||
        (reply.match?.round && !reply.match.paused) ||
        players.some((p) => p.entities?.length || p.strike || p.fight?.action)
      )
      // Walking now always carries health. Idle friends on opposite sides of
      // campus should still use the slower refresh rate.
      if (
        realtime ||
        players.some(
          (p) =>
            Math.abs(p.pose[3]) > 0.08 ||
            p.pose[13] === 1 ||
            p.strike ||
            (p.fight &&
              (p.playing ||
                p.fight.action ||
                (p.id !== reply.self &&
                  Math.hypot(p.pose[0] - previous[0], p.pose[1] - previous[1]) < 6))),
        )
      )
        activeUntil = now + 550
      confirmedTable = tableAt(previous)
      enrolled = true
      failuresInRow = 0
      shared = reply.theatre || 0
      theatre?.sync(shared, initial)
      if (yellow) theatre.yellow.sync(reply, yellow)
      const timing = op === 'sync' && !document.hidden ? measure(now - sentAt, reply.serverMs) : null
      if (timing) {
        timing.transport = ws ? 'WebSocket' : 'HTTP'
        timing.ping = ws ? socket.latency : undefined
      }
      ready(reply, room, initial, trip?.ride, timing, race)
      initial = false
      const delay = nextDelay(
        document.hidden,
        // A solo shift still has a server-driven hunter on a short attack clock.
        reply.match?.night?.shift && realtime ? Math.max(2, group) : group,
        now < activeUntil,
        performance.now() - sentAt,
        streaming,
        realtime,
      )
      // A hit or a receipt can be queued during this exchange. Flush it
      // before the next expensive WebGL frame, keeping one request in flight.
      if (urgent) queueMicrotask(exchange)
      else schedule(delay)
      urgent = false
    } catch (e) {
      if (ended) return
      if (e.message === 'rejoin') {
        socket?.close()
        socket = null
        enrolled = false
        schedule(100)
      } else if (failures[e.message] || op === 'create') {
        stop(failures[e.message] || '房间创建失败，请检查网络后重试。', false)
      } else {
        failuresInRow++
        theatre?.yellow?.lag()
        status(failuresInRow)
        schedule(Math.min(8000, 650 * 2 ** Math.min(failuresInRow - 1, 4)))
      }
    } finally {
      busy = false
    }
  }
  exchange()
  return {
    stop,
    connection(id) {
      return socket?.ready && viaSocket ? socket.links.info(id) : { mode: 'http' }
    },
    authorizeReplay(code){
      return fetch('/api/replays',{method:'POST',body:code,signal:AbortSignal.timeout(10000),
        headers:{'X-Room':room,'X-Session':session,'X-Replay-Action':'verify'}})
    },
    uploadReplay(key,part,body){
      return fetch('/api/replays',{method:'POST',body,signal:AbortSignal.timeout(25000),
        headers:{'X-Room':room,'X-Session':session,'X-Replay-Key':key,'X-Replay-Part':String(part)}})
    },
    talk: packet => socket?.talk(packet),
    get talkReady() { return !!socket?.ready },
    voice(id, frame) {
      if (socket?.ready && viaSocket) socket.links.voice(id, frame)
    },
    swing(form, aim) {
      if (socket?.ready) socket.links.swing(sequence + 1, form, aim)
    },
    suspend() {
      if (room && enrolled) {
        try {
          sessionStorage.setItem(slot, JSON.stringify({ room, session }))
          suspended = true
        } catch {}
      }
      stop('', !suspended)
    },
    async duel(cmd) {
      if (!enrolled || ended) throw Error('expired')
      return request({ ...cmd, op: 'duel' })
    },
    club: (kind, cmd) => table(kind, cmd),
    poker: (cmd) => table('poker', cmd),
    mahjong: (cmd) => table('mahjong', cmd),
    rename(value) {
      name = value
      if (!busy) schedule(0)
    },
    wake,
    async close() {
      if (!enrolled || ended) return
      await request({ op: 'close' })
      stop('房间已结束，原邀请链接已失效。', false)
    },
    step(now) {
      if (ended || failuresInRow || !enrolled || group < 2 || document.hidden) return
      if (socket?.ready) {
        if (now - lastMotion < 50) return
        lastMotion = now
        const p = sample()
        if (changed(p, lastPose)) {
          if (socket.move(p, sequence)) {
            stopCopies =
              (lastPose?.[3] && !p[3]) || (jumpHeight(lastPose) != null && jumpHeight(p) == null) ? 2 : 0
            lastPose = p
          }
        } else if (stopCopies > 0) {
          // An unreliable channel can lose the last brake frame. Repeat
          // only to direct peers, without another room update or WS relay.
          socket.links.move(p, sequence, Math.round(performance.now()))
          stopCopies--
        }
        // A new vehicle/outfit, dismount or case event needs a prompt
        // authoritative update before peers can apply subsequent poses.
        if (streaming) {
          if (
            !busy &&
            now - sentAt >= activePeriod &&
            (theatre?.progress() & ~shared || !sameBody(previous, p))
          )
            exchange()
          return
        }
      }
      if (busy || now - sentAt < activePeriod || now < activeUntil) return
      const p = sample()
      if (theatre?.progress() & ~shared || changed(p, previous)) {
        activeUntil = now + 550
        exchange()
      }
    },
  }
}
