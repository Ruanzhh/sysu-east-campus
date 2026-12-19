import { leftAt } from './skyTrack.js'
import { signs, tiles3d, grade } from './engine.js'

// A temporary road closure. Only move small props within the racing line,
// never rebuild the scene or alter campus collisions, routes or vegetation.
// A metre grid limits the work to a single pass over exterior batches.
export function closeStreets(routes, npcs) {
  const strip = new Set()
  const cell = (x, z) => Math.round(x) + 4096 * Math.round(z)
  const street = routes[0].street
  for (const road of routes) {
    const { rows, width } = road
    for (let k = 0; k < rows.length; k++) {
      const [x, z, y] = rows[k]
      const r = (road.apron ? Math.max(width, leftAt(road, (road.length * k) / road.n)) : width) + 0.7
      if (!street && y > grade(z, x) + 16) continue
      for (let i = Math.ceil(x - r); i <= x + r; i++)
        for (let j = Math.ceil(z - r); j <= z + r; j++)
          if ((i - x) ** 2 + (j - z) ** 2 <= r * r) strip.add(cell(i, j))
    }
  }
  const saved = []
  for (const { mesh, anchors, full, room } of tiles3d) {
    if (room !== null) continue
    const changed = []
    for (let i = 0; i < full; i++) {
      const e = mesh.instanceMatrix.array,
        at = i * 16,
        anchor = anchors?.[i]
      if (anchor?.outerParapet || (!street && !anchor)) continue
      const x = anchor?.x ?? e[at + 12],
        z = anchor?.z ?? e[at + 14]
      if (!strip.has(cell(x, z))) continue
      const h = e[at + 13] - grade(z, x)
      if (!anchor && (h < 0.04 || h > 5.35)) continue
      if (
        !anchor &&
        Math.max(
          Math.abs(e[at]),
          Math.abs(e[at + 2]),
          Math.abs(e[at + 5]),
          Math.abs(e[at + 8]),
          Math.abs(e[at + 10]),
        ) > 12
      )
        continue
      changed.push([i, e[at + 13]])
      e[at + 13] = -90
    }
    if (!changed.length) continue
    mesh.instanceMatrix.needsUpdate = true
    saved.push([mesh, changed])
  }
  const bystanders = street
    ? npcs.map((n) => n.p).filter((p) => p.visible && strip.has(cell(p.position.x, p.position.z)))
    : []
  for (const p of bystanders) p.visible = false
  const panels = street
    ? signs.filter(({ position: { x, y, z } }) => y < grade(z, x) + 5.4 && strip.has(cell(x, z)))
    : []
  for (const m of panels) m.userData.closed = true
  return () => {
    for (const p of bystanders) p.visible = true
    for (const m of panels) delete m.userData.closed
    for (const [mesh, changed] of saved) {
      for (const [i, y] of changed) mesh.instanceMatrix.array[16 * i + 13] = y
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}
