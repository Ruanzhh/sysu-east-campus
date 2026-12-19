import { landing, lastFloor, reflection, route } from '../src/shift/layout.js'

// Build an itinerary with the optional shortcut in each investigative wing.
// The game itself only receives WASD, action and puzzle button inputs.
export function tour(round, m) {
  if (m.level === landing) return [0, 1].map((j) => m.nodes[reflection(round, j).right])
  if (m.level === lastFloor) return [m.exit]
  const tasks = m.tasks.filter((n) => n.type !== 'clock' || n.minute === 17)
  let best = Infinity,
    stops
  function choose(i, left, path, length) {
    if (length >= best) return
    if (!left.length) {
      const cost = length + route(m, i, m.gate).length
      if (cost < best) {
        best = cost
        stops = [...path, m.exit]
      }
      return
    }
    for (const n of left)
      choose(
        n.other ?? n.i,
        left.filter((q) => q !== n),
        [...path, n],
        length + route(m, i, n.i).length,
      )
  }
  for (const n of m.nodes.filter((n) => n.type === 'seam')) choose(m.start, [...tasks, n], [], 0)
  return stops
}
