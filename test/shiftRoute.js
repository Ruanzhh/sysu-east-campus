import {
  hub,
  lab,
  dorm,
  stacks,
  gym,
  canal,
  district,
  landing,
  lastFloor,
  mirrorSteps,
  reflection,
  route,
} from '../src/shift/layout.js'

// Build an itinerary with the optional shortcut in each investigative wing.
// The game itself only receives WASD, action and puzzle button inputs.
export const shortRoute = [0, hub, 1, landing, hub, 2, hub, lastFloor]
export const fullRoute = [0, hub, 1, landing, hub, lab, dorm, hub, stacks, gym, hub, 2, hub, lastFloor]
export const orderedClocks = (m) => m.bells.map((t) => m.tasks.find((n) => n.minute === t))
export function tour(round, m, destination) {
  if (m.level === hub) return [m.tasks.find((n) => n.to === destination)]
  if (m.level === landing)
    return Array.from({ length: mirrorSteps }, (_, j) => m.nodes[reflection(round, j).right])
  if (m.level === lastFloor) return [m.exit]
  if (m.level === lab || m.level === canal || m.level === district) return [...m.tasks, m.exit]
  if (m.level === dorm || m.level === gym)
    return [...(m.rooms ?? m.rhythm).map((i) => m.tasks[i]), m.exit]
  if (m.level === stacks)
    return [...m.tasks.flatMap((n, i) => Array((m.through[i] + 3 - m.lanes[i]) % 3).fill(n)), m.exit]
  const tasks = m.level === 0 ? orderedClocks(m) : m.tasks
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
    for (const n of left) {
      if (n.type === 'clock' && n !== left.find((q) => q.type === 'clock')) continue
      choose(
        n.other ?? n.i,
        left.filter((q) => q !== n),
        [...path, n],
        length + route(m, i, n.i).length,
      )
    }
  }
  for (const n of m.nodes.filter((n) => n.type === 'seam')) choose(m.start, [...tasks, n], [], 0)
  return stops
}
