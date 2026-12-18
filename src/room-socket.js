import { socketProtocol } from './room-protocol.js'

// RPC replies, private to the sender, can arrive in a different order from
// motion, roster changes and other RPCs (for instance, a hand and a sync).
export function roomSocket({ channel, room, session, wake, motion, stop }) {
  const url = new URL('/api/room/ws', location.href)
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
  const pending = new Map()
  let socket,
    timer,
    ready = false,
    ended = false,
    retries = 0,
    serial = 0
  let pingAt = 0,
    latency
  function disconnect(code) {
    clearTimeout(timer)
    const old = socket
    socket = null
    if (old && old.readyState < 2) old.close()
    const online = ready
    ready = false
    latency = undefined
    for (const task of pending.values()) {
      clearTimeout(task.timer)
      task.reject(Error('socket'))
    }
    pending.clear()
    if (ended) return
    if (code === 4003) return stop('房间已结束，原邀请链接已失效。', false)
    if (code === 4001) return stop('同一席位已在其他页面恢复。', false)
    if (navigator.onLine)
      timer = setTimeout(connect, Math.min(30000, 1000 * 2 ** Math.min(retries++, 5)))
    if (online) wake()
  }
  function connect() {
    if (ended) return
    let ws
    try {
      ws = socket = new WebSocket(url, socketProtocol + channel)
    } catch {
      return disconnect()
    }
    timer = setTimeout(disconnect, 5000)
    ws.onopen = () => {
      if (socket === ws) ws.send(JSON.stringify(['auth', room, session]))
    }
    ws.onclose = (e) => {
      if (socket === ws) disconnect(e.code)
    }
    ws.onmessage = (e) => {
      if (socket !== ws) return
      let packet
      try {
        packet = JSON.parse(e.data)
      } catch {}
      if (!Array.isArray(packet)) return disconnect()
      const [key, status, body] = packet
      if (key === 'ready') {
        clearTimeout(timer)
        retries = 0
        pingAt = 0
        ready = true
        return wake()
      }
      if (!ready) return
      if (key === 'refresh') return wake()
      if (key === 'move') return motion(status, body, packet[3], latency)
      if (key === 'pong') {
        latency = Math.round(performance.now() - pingAt)
        return
      }
      const task = pending.get(key)
      if (!task) return
      pending.delete(key)
      clearTimeout(task.timer)
      if (status === 200) task.resolve(body)
      else task.reject(Error(body?.error || 'unavailable'))
    }
  }
  function reconnect() {
    if (ended || socket) return
    clearTimeout(timer)
    connect()
    wake()
  }
  addEventListener('offline', disconnect)
  addEventListener('online', reconnect)
  connect()
  return {
    get ready() {
      return ready && socket?.readyState === 1
    },
    get latency() {
      return latency
    },
    request(data) {
      return new Promise((resolve, reject) => {
        const id = ++serial
        pending.set(id, { resolve, reject, timer: setTimeout(disconnect, 5000) })
        try {
          if (data.op === 'sync' && (!pingAt || performance.now() - pingAt > 3000)) {
            pingAt = performance.now()
            socket.send('["ping"]')
          }
          socket.send(JSON.stringify([id, data]))
        } catch {
          disconnect()
        }
      })
    },
    move(pose) {
      // Drop a superseded transform under backpressure instead of queuing it.
      if (!this.ready || socket.bufferedAmount > 4096) return false
      try {
        socket.send(JSON.stringify(['move', pose]))
        return true
      } catch {
        disconnect()
        return false
      }
    },
    close() {
      ended = true
      removeEventListener('offline', disconnect)
      removeEventListener('online', reconnect)
      disconnect()
    },
  }
}
