import { shadowInk } from '../shadow.js'
import { hand } from '../opening/hand.js'
import * as T from 'three'
import { put, tile, scene, tileFaces } from '../opening/room.js'
const pi = Math.PI,
  smooth = (x) => {
    x = Math.min(1, Math.max(0, x))
    return x * x * (3 - 2 * x)
  }
export const turns = [0.4, 2, 3.5, 5.15]
const play = put(scene, new T.Group(), 0, 0, 0)
// Timing is shared with the soundtrack. Seat zero belongs to X.
export const plays = {
  2: [
    [2, 17.35],
    [0, 19.66],
  ],
  3: [
    [1, 11.43],
    [2, 12.47],
    [0, 14.38],
  ],
  4: turns.map((start, i) => [i, 25 + start]),
}
const live = window.screening
if (live) {
  const n = live.cast.length - (live.id === 2 ? live.boarded.length : 0)
  const order = live.id === 2 ? [2, 1, 3] : [3, 1, 2]
  const available = [0, ...order.slice(0, n)]
  // X sits on the right. Players sit near, far, then left in cast order.
  const occupied = [0, 1, 3, 2].slice(0, n + 1).sort((a, b) => a - b)
  plays[4] = turns.map((start, i) => [occupied[(i + 1) % occupied.length], 25 + start])
  for (const seq of [plays[2], plays[3]])
    seq.forEach((v, i) => {
      if (!available.includes(v[0])) v[0] = available[(i + 1) % available.length]
    })
}
const actions = Object.entries(plays).map(([id, sequence]) => {
  const group = put(play, new T.Group(), 0, 0, 0)
  const moves = sequence.map(([seat, start], index) => {
    const p = put(group, new T.Group(), 0, 0, 0)
    p.rotation.y = ((1 - seat) * pi) / 2
    const arm = put(p, new T.Group(), 0, 0, 0)
    const move = hand(arm, seat)
    const piece = tile(p, 0.32, 0.47, index, false)
    const shared = id === '4'
    if (shared) tileFaces.at(-1).featured = true
    const repeat = sequence.slice(0, index).filter(([other]) => other === seat).length
    if (seat === 0)
      arm.traverse((o) => {
        if (o.isMesh) o.material = shadowInk()
      })
    return (t, close) => {
      const u = t - start
      const push = smooth(u / 0.68),
        release = smooth((u - 0.68) / 0.2),
        back = smooth((u - 0.79) / 0.54)
      const second = id === '2' && index === 1
      const from = shared ? 0.365 + repeat * 0.046 : second ? 0.365 : 0.32
      const target = shared ? 0.193 + repeat * 0.048 : second ? 0.198 : 0.145
      const x = from + (target - from) * push,
        z = 0.47 - 0.251 * push
      const y = 0.786 + 0.095 * Math.sin(pi * push) - 0.016 * push
      piece.position.set(x, y, z - 0.069 * release)
      piece.rotation.x = (-pi / 2) * push
      arm.visible =
        close && (shared ? u >= -0.6 && u < 1.45 : id !== '2' || (second ? u >= -0.82 : u < 1.48))
      const approach = shared ? 1 - smooth((u + 0.6) / 0.58) : 1 - smooth((u + 0.82) / 0.74)
      move(
        x + (from - x) * back,
        y + 0.013 + 0.052 * Math.sin(back * pi) + 0.02 * back + 0.04 * approach,
        z + 0.31 * back + 0.29 * approach,
        1 - release - approach,
      )
    }
  })
  return (film, t, close) => {
    group.visible = film === Number(id)
    if (!group.visible) return
    moves.forEach((move) => move(t, close))
  }
})
export function round(id, t, close) {
  play.visible = !!plays[id]
  if (play.visible) actions.forEach((fn) => fn(id, t, close))
}
