import { roomTiming, activePeriod, nextDelay } from './roomTiming.js'
import { tableAt } from './venues.js'
import { freshToken } from './room-protocol.js'

const endpoint = '/api/room'
const failures = {
  expired: '这个房间已结束，或者邀请链接已失效。',
  full: '房间已经满了，请等朋友退出后再试。',
  invalid: '联机数据有误，请重新打开完整的邀请链接。',
  denied: '只有房主能结束房间。',
  origin: '请在游戏原网页打开邀请链接。',
}

async function request(data) {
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

// Cap the send rate and keep at most one exchange in flight. If the connection
// stalls we always send the latest pose, never a queue of out-of-date frames.
export function connectRoom({
  room,
  name,
  sample,
  fighting,
  match,
  travel,
  circuit,
  theatre,
  ready,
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
  const measure = roomTiming()
  let confirmedTable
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
    return request({ ...cmd, ...message(op) })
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
  const message = (op) => ({ op, session, room })
  function forget() {
    if (!room) return
    const body = JSON.stringify(message('leave'))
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
      const reply = await request({
        ...message(op),
        nickname: name,
        pose: previous,
        ...trip,
        circuit: race,
        yellow,
        match: op === 'sync' ? match() : null,
        fight: op === 'sync' ? fighting() : null,
        ...(op === 'sync' && completed & ~shared ? { theatre: completed } : {}),
        sequence: ++sequence,
      })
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
      // Walking now always carries health. Idle friends on opposite sides of
      // campus should still use the slower refresh rate.
      if (
        race ||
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
      ready(reply, room, initial, trip?.ride, timing, race)
      initial = false
      const delay = nextDelay(document.hidden, group, now < activeUntil, performance.now() - sentAt)
      // A hit or a receipt can be queued during this exchange. Flush it
      // before the next expensive WebGL frame, keeping one request in flight.
      if (urgent) queueMicrotask(exchange)
      else schedule(delay)
      urgent = false
    } catch (e) {
      if (ended) return
      if (e.message === 'rejoin') {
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
      return request({ ...cmd, ...message('duel') })
    },
    club: (kind, cmd) => table(kind, cmd),
    poker: (cmd) => table('poker', cmd),
    mahjong: (cmd) => table('mahjong', cmd),
    rename(value) {
      name = value
      if (!busy) schedule(0)
    },
    wake(immediate = false) {
      if (busy) urgent = true
      else if (immediate) {
        clearTimeout(timer)
        exchange()
      } else schedule(0)
    },
    async close() {
      if (!enrolled || ended) return
      await request(message('close'))
      stop('房间已结束，原邀请链接已失效。', false)
    },
    step(now) {
      if (
        ended ||
        busy ||
        failuresInRow ||
        !enrolled ||
        group < 2 ||
        document.hidden ||
        now - sentAt < activePeriod ||
        now < activeUntil
      )
        return
      const p = sample()
      if (
        theatre?.progress() & ~shared ||
        p.length !== previous.length ||
        p.some((v, i) => v !== previous[i])
      ) {
        activeUntil = now + 550
        exchange()
      }
    },
  }
}
