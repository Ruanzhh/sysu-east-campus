import { RoomHub, socketChannel } from './socket.js'

// Cloudflare WebSocket Hibernation API. Do not keep a timer running or
// depend on the isolate's lifetime to identify connected players.
export class CampusRoom {
  constructor(ctx, env) {
    this.ctx = ctx
    this.hub = new RoomHub(env.DB, () => ctx.getWebSockets())
  }
  fetch(request) {
    const channel = socketChannel(request)
    if (!channel) return new Response(null, { status: 403 })
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server)
    server.serializeAttachment({ channel })
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: { 'Sec-WebSocket-Protocol': request.headers.get('Sec-WebSocket-Protocol') },
    })
  }
  async webSocketMessage(ws, message) {
    try {
      await this.hub.message(ws, message)
    } catch {
      ws.close(1011, 'unavailable')
    }
  }
  webSocketClose(ws) {
    ws.close()
  }
  webSocketError(ws) {
    ws.close(1011, 'unavailable')
  }
}
