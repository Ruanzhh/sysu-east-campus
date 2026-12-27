import { face } from '../../src/mahjongFaces.js'
import { faces, paint, tileFaces, tile, scene, put } from '../opening/room.js'
import * as T from 'three'
const sets = [...faces]
for (let i = 9; i < 27; i++) {
  const img = new Image()
  const mat = paint((g) => {
    g.fillStyle = '#fff1d6'
    g.fillRect(0, 0, 512, 512)
    img.onload = () => {
      g.drawImage(img, 24, 24, 464, 464)
      mat.map.needsUpdate = true
    }
    img.src =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        face(i).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="336" '),
      )
  })
  sets.push(mat)
}
import {releases} from './timing.js'
export {releases}
const solo = releases.map((at, i) => {
  const local = put(scene, new T.Group(), 0, 0, 0)
  local.rotation.y = (-i * Math.PI) / 2
  const piece = tile(local, 0.32, 0.47, 0, false)
  tileFaces.at(-1).featured = true
  return (t) => {
    local.visible = t >= 0
    const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
    const push = smooth((t - at + 0.74) / 0.74),
      slide = smooth((t - at) / 0.25)
    piece.position.set(
      0.32 - 0.175 * push,
      0.786 + 0.095 * Math.sin(push * Math.PI) - 0.016 * push,
      0.47 - 0.235 * push - 0.085 * slide,
    )
    piece.rotation.x = (-Math.PI / 2) * push
  }
})
// Shuffle once per screening, keeping the same pieces during pauses and seeks.
export function deal() {
  const pool = Array.from({ length: 108 }, (_, i) => i % 27)
  for (let k = pool.length - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1))
    ;[pool[k], pool[j]] = [pool[j], pool[k]]
  }
  const visible = tileFaces.filter((a) => a.flat)
  for (let suit = 0; suit < 3; suit++) {
    const j = pool.findIndex((n) => Math.floor(n / 9) === suit)
    visible[suit].dealt = sets[pool.splice(j, 1)[0]]
  }
  // Reserve distinct faces for the four solo and four shared discards.
  const used = new Set()
  for (const a of tileFaces.filter((a) => a.featured)) {
    const index = pool.findIndex((n) => !used.has(n))
    const [value] = pool.splice(index, 1)
    used.add(value)
    a.dealt = sets[value]
  }
  for (const a of tileFaces)
    if (!a.featured && !visible.slice(0, 3).includes(a)) a.dealt = sets[pool.pop()]
}
export function table(id, t) {
  for (const a of tileFaces) a.front.material = id === 1 ? a.original : a.dealt
  solo.forEach((move) => move(id === 4 ? t : -1))
}
