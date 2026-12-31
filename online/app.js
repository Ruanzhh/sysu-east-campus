import {replayRequest,cleanReplays} from './replay.js'
import { captureScript } from '../src/shift/mic.js'
import { feedbackAPI } from './feedback.js'
import { roomAPI } from './room.js'
import { socketChannel } from './socket.js'

// Only the playable bundle and same-origin APIs are served.
export function gameApp(html) {
  return {
    async scheduled(_event,env){ await cleanReplays(env) },
    async fetch(request, env) {
      const { pathname } = new URL(request.url)
      if (pathname === '/api/room/ws') {
        const channel = socketChannel(request)
        if (!channel) return new Response(null, { status: 403 })
        if (!env.ROOMS) return new Response(null, { status: 503 })
        const id = env.ROOMS.idFromName(channel)
        return env.ROOMS.get(id, { locationHint: 'apac' }).fetch(request)
      }
      if (pathname === '/api/room' || pathname === '/api/feedback'||pathname==='/api/replays') {
        try {
          if(pathname==='/api/replays')return await replayRequest(request,env)
          if (pathname === '/api/feedback')
            return await feedbackAPI(request, env.feedbackDB ?? env.DB)
          return await roomAPI(request, env.DB)
        } catch {
          return Response.json(
            { error: 'unavailable' },
            { status: 503, headers: { 'Cache-Control': 'no-store' } },
          )
        }
      }
      if (pathname === '/shift-input.js' && request.method === 'GET')
        return new Response(captureScript, {
          headers: {
            'Content-Type': 'text/javascript; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
            'Cross-Origin-Resource-Policy': 'same-origin',
          },
        })
      if (pathname === '/favicon.ico') return new Response(null, { status: 204 })
      if (pathname !== '/' || !['GET', 'HEAD'].includes(request.method))
        return new Response(null, { status: 404 })
      const url = new URL(request.url)
      const socket = (url.protocol === 'https:' ? 'wss://' : 'ws://') + url.host
      return new Response(request.method === 'GET' ? html : null, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
          'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
          'Content-Security-Policy': `default-src 'self'; base-uri 'none'; object-src 'none'; script-src 'unsafe-inline' ${url.origin}/shift-input.js; style-src 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' ${socket}; form-action 'none'`,
        },
      })
    },
  }
}
