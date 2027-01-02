import { validVoice } from '../src/replay/speech.js'
import {validCue} from '../src/replay/cues.js'
import { identify, roomCommand, silence } from './room.js'
import { canMove, movement } from '../src/room-motion.js'
import { socketProtocol } from '../src/room-protocol.js'
import { hz } from '../src/skyDrive.js'

const encoder = new TextEncoder()
export const signalLimit = 12288
const peerId = (v) => typeof v === 'string' && /^[a-f0-9]{16}$/.test(v)

// A peer can only negotiate one data stream or return a small latency probe.
// Never forward an arbitrary envelope, credentials or a client-supplied sender.
function validSignal(message, from, to) {
  if (!Array.isArray(message)) return false
  const [type, key, data] = message
  if (type === 'ping' || type === 'pong')
    return message.length === 2 && Number.isSafeInteger(key) && key > 0
  if (!peerId(key)) return false
  if (type === 'stop') return message.length === 2
  if (message.length !== 3 || typeof data !== 'string') return false
  if (type === 'ice') return data.startsWith('candidate:') && data.length <= 1200 && !/[\r\n]/.test(data)
  return (
    type === (from < to ? 'offer' : 'answer') &&
    data.startsWith('v=0') &&
    /^m=application /m.test(data) &&
    data.match(/^m=/gm)?.length === 1
  )
}
export function socketChannel(request) {
  const url = new URL(request.url)
  const protocol = request.headers.get('Sec-WebSocket-Protocol') || ''
  if (
    request.method !== 'GET' ||
    url.pathname !== '/api/room/ws' ||
    request.headers.get('Origin') !== url.origin ||
    request.headers.get('Sec-Fetch-Site') === 'cross-site' ||
    request.headers.get('Upgrade')?.toLowerCase() !== 'websocket' ||
    !protocol.startsWith(socketProtocol)
  )
    return null
  const channel = protocol.slice(socketProtocol.length)
  return /^[0-9a-f]{64}$/.test(channel) ? channel : null
}

// The subprotocol only identifies a shard. The invitation and private session
// travel once, inside the encrypted connection, never in the URL or a roster.
async function authenticate(db, channel, room, session) {
  const identity = await identify(room, session)
  if (identity?.id !== channel) return
  const { results } = await db
    .prepare(
      'SELECT p.updated,r.expires FROM players p JOIN rooms r ON p.room=r.id WHERE p.room=? AND p.member=?',
    )
    .bind(channel, identity.member)
    .all()
  const seat = results[0]
  if (!seat || Math.min(seat.updated + silence, seat.expires) <= Date.now()) return
  return { ...identity, expires: seat.expires, until: seat.updated + silence }
}

function live(state, now) {
  return state?.until > now && state.expires > now
}

function send(ws, packet) {
  if (ws.readyState !== 1) return
  try {
    ws.send(JSON.stringify(packet))
  } catch {
    ws.close(1011, 'connection')
  }
}

function snapshot(state, reply, now) {
  const p = reply.players.find((u) => u.id === reply.self)
  const { round, paused } = reply.match
  state.until = p.tick + silence
  state.host = !!p.host
  if(!state.host)state.recording=false
  Object.assign(state, movement(p, reply.match))
  // A receiver pulls its own view on significant events. Never forward one
  // player's private loot, hand, clue or personalized match data to another.
  const changed = JSON.stringify([
    p.name,
    p.ready,
    p.nightReady,
    p.shiftReady,
    p.shiftDifficulty,
    p.playing,
    p.captain,
    p.game,
    p.ghost,
    p.entities?.length,
    p.nightGear,
    p.entities?.[0]?.[0] === 4 && p.entities[0][8] > 0,
    p.driver,
    p.trip,
    p.pose[4],
    p.pose[6],
    p.pose[11],
    p.pose[4] <= 1 && p.pose[7],
    p.fight?.hp,
    p.fight?.action,
    round,
    paused,
    reply.theatre,
    reply.circuit?.phase,
    reply.circuit?.mode,
    reply.otherCircuit?.phase,
  ])
  const notify = state.changes !== undefined && state.changes !== changed
  state.changes = changed
  // Read exclusively from the accepted room transaction. A retry of the same
  // sync, a rejected shot or a lingering hit in the roster is not a new event.
  const hit = p.strike
  const ack = p.fight?.receipt
  const strike = hit && hit.seq === reply.sequence && hit.at === now && hit.at !== state.hitAt
  const receipt = ack && p.tick === now && (ack.at !== state.ackAt || ack.to !== state.ackTo)
  if (strike) state.hitAt = hit.at
  if (receipt) {
    state.ackAt = ack.at
    state.ackTo = ack.to
  }
  return { notify, strike: strike ? hit : null, receipt: receipt ? ack : null }
}

function pushCombat(ws, peer, state, reply, events) {
  const { strike, receipt } = events
  if ((!strike && !receipt) || !state.pose || peer.round !== state.round || !peer.pose) return
  const id = peer.member.slice(0, 16)
  // The sender's personalized roster already applies the round/visibility
  // rules. A private confirmation goes only to the player who made contact.
  const target = reply.players.find((p) => p.id === id)
  if (!target?.fight || target.down || target.ghost || target.driver) return
  const hit = strike && (!strike.target || strike.target === id) ? strike : undefined
  const ack = receipt?.to === id ? receipt : undefined
  if (hit || ack)
    send(ws, ['combat', { from: reply.self, round: state.round, sent: Date.now(), hit, ack }])
}

// A defender may already be waiting for a slow room reply. Send just the
// accepted race snapshot, without the sender's future inputs or room data.
function itemFrame(circuit) {
  if (!circuit?.itemPress) return
  const tick = Math.floor((circuit.elapsed * hz) / 1000)
  const drivers = circuit.drivers.map((d) =>
    d.keys ? { ...d, keys: d.keys.filter(([at]) => at < tick) } : d,
  )
  // A seat ahead of server time needs its own response, including any
  // accepted future inputs. Never acknowledge those with a filtered queue.
  const targets = drivers.filter((d) => !d.out && d.through <= tick).map((d) => d.id)
  return { targets, packet: ['items', { ...circuit, drivers }] }
}

// Each instance has a single room's sockets. Only identity and permissions
// need to survive hibernation. Motion never writes D1 or Durable Object SQL.
export class RoomHub {
  constructor(db, sockets) {
    this.db = db
    this.sockets = sockets
    this.lastMotion = new WeakMap()
    this.talkRates = new WeakMap()
    this.signals = new WeakMap()
    this.pending = new WeakMap()
  }
  peers(sender, visit) {
    const now = Date.now()
    for (const ws of this.sockets()) {
      if (ws === sender || ws.readyState !== 1) continue
      const state = ws.deserializeAttachment()
      if (live(state, now)) visit(ws, state)
    }
  }
  refresh(sender) {
    this.peers(sender, (ws) => send(ws, ['refresh']))
  }
  signal(ws, state, to, message, now) {
    const from = state.member.slice(0, 16)
    if (!state.link || !peerId(to) || from === to || !validSignal(message, from, to)) return
    // Leave room for simultaneous trickle ICE from five peers at join time.
    let bucket = this.signals.get(ws)
    if (!bucket || now - bucket.at >= 5000) {
      bucket = { at: now, count: 0 }
      this.signals.set(ws, bucket)
    }
    if (++bucket.count > 120) return
    this.peers(ws, (other, peer) => {
      if (peer.id !== state.id || !peer.link || peer.member.slice(0, 16) !== to) return
      if (!['ping', 'pong'].includes(message[0]) && (state.link !== 'rtc' || peer.link !== 'rtc')) return
      send(other, ['peer', from, message])
    })
  }
  talk(ws, state, data, now) {
    if (!Array.isArray(data) || data.length !== 2) return
    const [type, value] = data
    const text = type === 'text' && typeof value === 'string' && value.trim() && value.length <= 160 && !/[\x00-\x1f]/.test(value)
    const mic = type === 'mic' && validVoice(value)
    const view = type === 'view' && Array.isArray(value) && value.length <= 24 && value.every(v => Number.isFinite(v) && Math.abs(v) < 1e10)
    const mode = (type === 'range'||type==='record') && state.host && typeof value === 'boolean'
    const effects=type==='effects' && Array.isArray(value) && value.length>0 && value.length<=24 && value.every(validCue)
    if (!text && !mic && !view && !mode && !effects) return
    let bucket = this.talkRates.get(ws)
    if (!bucket || now - bucket.at >= 1000) {
      bucket = {at:now, text:0, mic:0, effects:0, view:0, range:0, record:0}
      this.talkRates.set(ws,bucket)
    }
    if (++bucket[type] > (mic || effects ? 18 : view ? 8 : 4)) return
    if (mode) {
      if(type==='record')state.recording=value
      else state.range = value
      ws.serializeAttachment(state)
    }
    const event = ['talk',state.member.slice(0,16),[type,value]]
    if (text || mode) send(ws,event)
    this.peers(ws,(other,peer) => {
      if (peer.id !== state.id || ((view || effects) && !peer.host)) return
      if ((mic || view || effects) && other.bufferedAmount > 16384) return
      send(other,event)
    })
  }
  async message(ws, raw) {
    if (typeof raw !== 'string' || raw.length > signalLimit) return ws.close(1009, 'size')
    const size = encoder.encode(raw).length
    if (size > signalLimit) return ws.close(1009, 'size')
    let packet
    try {
      packet = JSON.parse(raw)
    } catch {}
    if (packet?.[0] !== 'peer' && size > 1024) {
      const voice = packet?.[0] === 'talk' && packet[1]?.[0] === 'mic' && validVoice(packet[1][1])
      if (!voice || size > 1792) return ws.close(1009, 'size')
    }
    if (!Array.isArray(packet)) return ws.close(1008, 'invalid')
    const [key, data] = packet
    const state = ws.deserializeAttachment()
    if (state?.channel) {
      if (key !== 'auth' || this.pending.has(ws)) return ws.close(1008, 'auth')
      this.pending.set(ws, 1)
      const member = await authenticate(this.db, state.channel, data, packet[2])
      if (!member) return ws.close(1008, 'auth')
      if (ws.readyState !== 1) return
      this.pending.delete(ws)
      if (packet[3] === 'rtc' || packet[3] === 'ws') member.link = packet[3]
      member.combat = packet[4] === 'combat.v1'
      ws.serializeAttachment(member)
      this.peers(ws, (other, peer) => {
        if (peer.member === member.member) other.close(4001, 'replaced')
        else send(other, ['refresh'])
      })
      return send(ws, ['ready'])
    }
    const now = Date.now()
    if (!live(state, now)) return ws.close(4002, 'expired')
    if (key === 'talk') return this.talk(ws,state,data,now)
    if (key === 'peer') return this.signal(ws, state, data, packet[2], now)
    if (key === 'move') {
      if (!canMove(state, data) || now - (this.lastMotion.get(ws) || 0) < 35) return
      this.lastMotion.set(ws, now)
      const event = ['move', state.member.slice(0, 16), now, data]
      if (Number.isSafeInteger(packet[3]) && packet[3] >= 0) event.push(packet[3])
      const direct = Array.isArray(packet[2]) ? packet[2].slice(0, 5) : []
      this.peers(ws, (other, peer) => {
        if (peer.round !== state.round || other.bufferedAmount > 8192) return
        if (!direct.includes(peer.member.slice(0, 16))) send(other, event)
      })
      return
    }
    if (key === 'ping') return send(ws, ['pong'])
    if (
      !Number.isSafeInteger(key) ||
      key <= 0 ||
      !data ||
      typeof data.op !== 'string' ||
      encoder.encode(JSON.stringify(data)).length > 960
    )
      return ws.close(1008, 'invalid')
    const count = this.pending.get(ws) || 0
    if (count >= 4) return ws.close(1008, 'busy')
    this.pending.set(ws, count + 1)
    try {
      const response = await roomCommand(data, this.db, state, now)
      const body = await response.json()
      if (response.ok && data.op === 'sync' && ws.readyState === 1) {
        const events = snapshot(state, body, now)
        const items = itemFrame(body.circuit)
        ws.serializeAttachment(state)
        const connected = new Set([body.self])
        body.recording=!!(state.host&&state.recording)
        if (state.host) body.talkRange = !!state.range
        if (state.link) body.links = {}
        this.peers(ws, (other, peer) => {
          const id = peer.member.slice(0, 16)
          connected.add(id)
          if (peer.host) { body.talkRange = !!peer.range; body.recording=!!peer.recording }
          if (body.links) body.links[id] = peer.link || 'legacy'
          if (peer.combat) pushCombat(other, peer, state, body, events)
          if (items?.targets.includes(id) && other.bufferedAmount < 16384) send(other, items.packet)
          if (
            events.notify ||
            data.yellow?.action ||
            (!peer.combat && (events.strike || events.receipt))
          )
            send(other, ['refresh'])
        })
        // A client without a socket still relies on frequent committed poses.
        body.streaming = body.players.every((u) => connected.has(u.id))
      } else if (response.ok && data.op === 'duel' && data.cmd !== 'keys' && data.cmd !== 'watch') {
        this.refresh(ws)
      }
      send(ws, [key, response.status, body])
      if (response.ok && data.op === 'close') {
        this.peers(ws, (other) => other.close(4003, 'closed'))
        ws.close(1000, 'closed')
      } else if ((response.ok && data.op === 'leave') || ['rejoin', 'expired'].includes(body.error)) {
        ws.close(4002, 'expired')
      }
    } catch {
      send(ws, [key, 503, { error: 'unavailable' }])
    } finally {
      this.pending.set(ws, this.pending.get(ws) - 1)
    }
  }
}
