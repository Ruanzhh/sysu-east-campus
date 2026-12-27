import {
  broadcast,
  password,
  inventory,
  deviceAt,
  broadcastDuration,
  lit,
  switches,
  taskKind,
} from '../src/absence/tasks.js'
import { protectionMs, setTeamTask } from '../src/absence/story.js'

function leave(c, seat, now) {
  const room = c.ready[seat]
  delete c.ready[seat]
  if (c.kind === 'circuit' && c.lights[room]?.seat === seat)
    c.lights[room].until = Math.min(c.lights[room].until, now + 2000)
  if (c.kind === 'radio') {
    c.order = (c.order || Object.keys(c.ready).map(Number)).filter((id) => id !== seat)
    if (c.host !== seat) return
    c.host = c.order[0]
    c.progress = 0
    if (c.host == null) delete c.start
  }
}
export function resizeTask(s, seats, now) {
  const c = s.team
  if (!c || (c.seats.length === seats.length && seats.every((k) => c.seats.includes(k)))) return
  const kind = c.kind === 'circuit' && seats.length === 1 ? taskKind(c.seed, 2, 1, s.firstKind) : c.kind
  setTeamTask(s, kind, seats, now, c.seed)
  s.taskVersion = (s.taskVersion || 0) + 1
}
export function playTask(s, active, me, now, { op, value }) {
  const c = s.team
  const seat = me.seat
  const at = deviceAt(s, me.pose)
  for (const p of active) {
    const station = deviceAt(s, p.pose)
    if (c.ready[p.seat] && (!station || c.ready[p.seat] !== (station.room || 'desk')))
      leave(c, p.seat, now)
  }
  if (op === 'leave') return leave(c, seat, now)
  if (!at) return
  const room = at.room || 'desk'
  if (op === 'join') {
    c.ready[seat] = room
    if (c.kind === 'radio') {
      c.order ??= Object.keys(c.ready).map(Number)
      if (!c.order.includes(seat)) c.order.push(seat)
      c.host ??= seat
    }
    if (c.kind === 'code' && room === s.spots[0].room && !c.revealed) {
      c.at = now
      c.revealed = true
    }
    return
  }
  if (c.ready[seat] !== room) return
  if (c.kind === 'circuit') {
    if (op !== 'hold' && op !== 'release') return
    if (op === 'release' && c.lights[room]?.seat !== seat) return
    // One live contact per player. Heartbeats renew a held hardware switch.
    if (op === 'hold') {
      for (const [id, light] of Object.entries(c.lights)) if (light.seat === seat) delete c.lights[id]
    }
    c.lights[room] = { seat, until: now + (op === 'hold' ? 3000 : 2000) }
    if (!c.rooms.every((id) => lit(c, id, now))) return
    s.spots = switches.filter((p) => c.rooms.includes(p.room)).map((p) => ({ ...p, i: s.stage }))
  } else if (c.kind === 'radio') {
    if (seat !== c.host) return
    if (op === 'start' && !c.start) {
      c.start = now + 1500
      c.progress = 0
      delete c.error
      return
    }
    const answer = broadcast(c)
    if (c.start == null || now < c.start + broadcastDuration(c)) return
    if (op === 'progress' && Number.isInteger(value) && value >= 0 && value <= answer.length) {
      c.progress = value
      return
    }
    if (op !== 'answer') return
    if (value !== answer) {
      c.attempt++
      c.progress = 0
      delete c.start
      c.error = '信号不匹配'
      return
    }
  } else {
    if (op !== 'answer') return
    if (c.kind === 'count') {
      if (
        !Array.isArray(value) ||
        value.length !== 3 ||
        inventory(c.seed).some((n, i) => n !== value[i])
      ) {
        c.error = '数量不符'
        c.attempt++
        return
      }
    } else if (c.kind === 'code') {
      if (room !== c.destination.room || !c.revealed) return
      if (c.seats.length > 1 && !Object.values(c.ready).includes(s.spots[0].room)) {
        c.error = '发送端离线'
        c.attempt++
        return
      }
      if (value !== password(c, now)) {
        c.error = '密钥无效'
        c.attempt++
        return
      }
      s.spots = [{ ...c.destination, i: s.stage }]
    } else return
  }
  // One shared deadline on the paused room clock, including players away from the device.
  s.protectedUntil = now + protectionMs
  delete s.call
  s.mode = 'loot'
  delete s.team
}
