import { T, paintedTexture } from './engine.js'
import { deck, offset, leftAt, widthAt, splitLane, insideLine } from './skyTrack.js'

const cream = 0xfff9e9,
  red = 0xe45733,
  teak = 0x965235,
  gold = 0xffc43f,
  jade = 0x14dfba,
  berry = 0xf15a9e
const { abs, min, floor } = Math

// From the stone quay to the raft, then north along the covered waterside.
export const pier = (r, d) => r.id === 3 || (!r.id && ((d > 1806 && d < 1970) || (d > 2014 && d < 2465)))
export const bridge = (r, d) => !r.id && d > 76 && d < 222

export function windRoad(root, routes, { block, pole, board, band, chevron, at, strip, paint }) {
  const [main] = routes
  const map = paintedTexture(1024, 512, (ctx) => {
    let seed = 5782
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 32; i++) {
      const y = i * 16
      ctx.fillStyle = 'hsl(' + (25 + rand() * 6) + ' 62% ' + (64 + rand() * 13) + '%)'
      ctx.fillRect(0, y, 1024, 16)
      ctx.fillStyle = '#57341e69'
      ctx.fillRect(0, y, 1024, 1.35)
      ctx.fillStyle = '#fff5b779'
      ctx.fillRect(0, y + 1.4, 1024, 1)
      for (let j = 0; j < 90; j++) {
        ctx.fillStyle = j % 2 ? '#7a30131c' : '#ffe4b529'
        ctx.fillRect(rand() * 1024, y + rand() * 15, rand() * 130, 0.8)
      }
      for (let j = 0; j < 4; j++) {
        const x = (i % 2) * 128 + j * 256
        ctx.fillStyle = '#784532'
        ctx.fillRect(x, y, 1.3, 16)
        ctx.fillRect(x + 5, y + 6, 2.5, 2.5)
        ctx.fillRect(x + 249, y + 6, 2.5, 2.5)
      }
    }
  })
  map.wrapT = T.RepeatWrapping
  const wood = strip(root, new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide }))
  function colour(r, m, ramp, timber) {
    if (timber) return ramp ? 0xffda94 : 0xffffff
    if (ramp) return 0xda9958
    if (r.id) return 0xf2bd94
    if (bridge(r, m)) return 0xe9b99d
    if (m > 650 && m < 1520) return 0xe9be82
    if (m > 2720 && m < 3520) return 0xf3cfac
    return 0xe5c495
  }
  // A low post-and-rail fence follows the actual camber, including both
  // sides of each split. The bottom fascia conceals the deck from the quay.
  function edge(r, m, a, b, s, t, side, line, ramp, timber) {
    const stripe = floor(m / 3) % 2,
      bend = abs(a.curve) > 0.012 && a.curve * side < 0
    const arch = bridge(r, m)
    const hue = r.id ? berry : ramp ? gold : bend ? red : 0xe6bf85
    const wall = (lo, hi, tint) =>
      paint.quad(offset(a, s, lo), offset(b, t, lo), offset(b, t, hi), offset(a, s, hi), tint)
    wall(
      ramp ? -4.6 : arch ? -1.95 : timber ? -0.72 : -1.42,
      0,
      arch ? 0xaf4026 : timber ? 0x83482e : 0xbc956e,
    )
    wall(0, 0.18, bend && stripe ? hue : cream)
    line(0, -0.25, 0.18, cream)
    line(0.2, 0.43, 0.024, cream)
    if (bend || ramp || r.id) line(0.48, 0.88, 0.026, bend && stripe ? cream : hue)
    if (!timber) {
      wall(0.48, 0.61, cream)
      wall(0.88, 1.04, arch ? cream : 0xfff3d8)
      line(0, -0.13, 1.04, cream)
    } else {
      wall(0.59, 0.65, 0x724d33)
      wall(0.92, 1.01, 0xffe9bb)
    }
  }
  function post(r, d, p, x, side) {
    const timber = pier(r, d),
      w = timber ? 0.33 : 0.235
    block(p, x, 0.48, 0, w, 1.44, w, timber ? teak : cream)
    block(p, x, 1.2, 0, w + 0.06, 0.16, w + 0.06, timber ? cream : bridge(r, d) ? red : 0xe3a758)
    if (timber && (d - 2) % 12 === 0) {
      const h = p.y + x * p.bank + 1
      block(p, x - side * 0.45, -h / 2, 0, 0.62, h, 0.65, 0x76432c)
      block(p, x - side * 0.45, -0.83, 0, 1.21, 0.35, 0.86, 0xd68444)
    }
  }
  function jump(r, j, p) {
    const w = r.width,
      landing = deck(r, j.s + j.gap)
    for (let d = j.s - 15; d < j.s - 2; d += 4.5) chevron(r, d, 0, w * 0.64, gold, 0.12, 1.85)
    for (const k of [-1, 1]) {
      block(p, k * w, 1.77, 0, 0.24, 4, 0.28, teak)
      block(p, k * w, 3.28, 0, 0.37, 1.6, 0.34, gold)
      block(landing, k * (w + 0.19), 2.05, 0, 0.36, 4.5, 0.39, 0x087568)
      block(landing, k * (w + 0.19), 3.65, 0, 0.48, 1.89, 0.45, jade)
      board(landing, k * (w + 0.19), 3.55, 1.03, 1.26, '▼', '#087564')
    }
    band(r, j.s - 0.78, j.s, -w, w, 0.06, gold)
    band(r, j.s + j.gap, j.s + j.gap + 0.95, -w, w, 0.06, jade)
    paint.quad(
      offset(p, -w),
      offset(p, w),
      offset(p, w, -j.lift - 0.62),
      offset(p, -w, -j.lift - 0.62),
      teak,
    )
    paint.quad(
      offset(landing, -w),
      offset(landing, w),
      offset(landing, w, -1),
      offset(landing, -w, -1),
      0xa36237,
    )
    paint.flush()
  }
  const width = (r, d, side) => (side > 0 ? leftAt(r, d) : widthAt(r, d))
  function corners() {
    for (const r of routes)
      for (const b of r.bends) {
        const { sign, start, apex, turnIn, end, release } = b
        for (let i = 0; i < 3; i++) {
          const d = Math.max(0, turnIn) + i * 2.4
          for (const k of [-1, 1]) {
            const w = width(r, d, k)
            if (w > 3) band(r, d, d + 0.53, k * (w * 0.34), k * (w - 0.99), 0.062, red)
          }
        }
        for (let d = start + 3; d < end; d += 8) {
          const p = deck(r, d),
            x = -sign * (width(r, d, -sign) + 0.16)
          block(p, x, 1.26, 0, 0.22, 1.76, 0.21, 0x71402d)
          for (const k of [-1, 1])
            pole(
              at(p, x, 1.66 + k * 0.54, -0.78),
              at(p, x, 1.66, 0.16),
              0.32,
              d > release ? jade : 0xff6a19,
            )
        }
        for (let d = apex - min(9, apex - start); d < min(apex + 9, end - 2); d += 2) {
          if (width(r, d, sign) > insideLine + 0.7)
            band(r, d, d + 2, sign * insideLine, sign * (insideLine + 0.4), 0.06, gold)
        }
        for (let d = release; d < end - 2; d += 3.8) chevron(r, d, 0, 1.22, jade, 0.089, 1.1)
        paint.flush()
      }
  }
  function fork(r) {
    const side = r.side,
      x = r.centre
    for (let d = r.entry - 26; d < r.entry - 1; d += 3.75) {
      band(main, d, d + 2.5, side * splitLane, side * (splitLane + 0.17), 0.065, berry)
      chevron(main, d, x, 1.36, berry, 0.084, 1.03)
    }
    const p = deck(main, r.entry)
    for (const i of [-1, 1]) {
      block(p, x + i * r.mouth, 2.5, 0, 0.25, 5.2, 0.36, teak)
      block(p, x + i * r.mouth, 1.73, 0, 0.29, 1.27, 0.42, berry)
    }
    block(p, x, 5.42, 0, 7.35, 1.74, 0.76, cream)
    board(p, x, 5.42, 7.18, 1.55, String.fromCharCode(64 + r.id) + '  ' + r.name, '#ae346c')
    paint.flush()
  }
  function start() {
    const p = deck(main, 6.5)
    for (const k of [-1, 1]) {
      block(p, k * 9.3, 3.3, 0, 0.72, 7.1, 1, red)
      block(p, k * 9.3, 1.1, 0, 1.15, 2.5, 1.49, cream)
      pole(at(p, k * 9.3, 4), at(p, k * 6.5, 6.6), 0.45, red)
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 3; j++)
          block(
            p,
            k * (5.12 + i * 0.67),
            5.89 + j * 0.67,
            0,
            0.68,
            0.68,
            0.82,
            (i + j) % 2 ? 0x144b4b : cream,
          )
    }
    block(p, 0, 6.56, 0, 9.64, 2.16, 0.88, cream)
    board(p, 0, 6.56, 9.42, 1.94, '风 起 谷 河', '#087468', '#fff8dc')
    block(p, 0, 7.82, 0, 19.55, 0.31, 1.2, red)
  }
  return { pier, colour, wood, edge, post, corners, jump, fork, start }
}
