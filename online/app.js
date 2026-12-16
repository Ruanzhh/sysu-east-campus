import { roomAPI } from './room.js'

// Only the playable bundle and this same-origin endpoint are served.
export function gameApp(html) {
  return {
    async fetch(request, env) {
      const { pathname } = new URL(request.url)
      if (pathname === '/api/room') {
        try {
          return await roomAPI(request, env.DB)
        } catch {
          return Response.json(
            { error: 'unavailable' },
            { status: 503, headers: { 'Cache-Control': 'no-store' } },
          )
        }
      }
      if (pathname === '/favicon.ico') return new Response(null, { status: 204 })
      if (pathname !== '/' || !['GET', 'HEAD'].includes(request.method))
        return new Response(null, { status: 404 })
      return new Response(request.method === 'GET' ? html : null, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
          'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
          'Content-Security-Policy':
            "default-src 'self'; base-uri 'none'; object-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; form-action 'none'",
        },
      })
    },
  }
}
