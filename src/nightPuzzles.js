// Both the room and the player replay the same short input sequence.
export function puzzleFor(round, point) {
  let seed = (round + point.i * 257) >>> 0
  const roll = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  const list = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
  const kind = point.game
  if (kind === 'card') {
    const pool = list(5, (i) => 101 + i * 100 + roll(80))
    const numbers = list(5, () => pool.splice(roll(pool.length), 1)[0])
    return { kind, numbers, goal: list(5, (i) => i).sort((a, b) => numbers[a] - numbers[b]) }
  }
  if (kind === 'echo') return { kind, goal: list(4, () => roll(4)) }
  if (kind === 'panel') {
    const initial = [1, 1, 1, 1, 1]
    for (const i of [roll(2), 2, 3 + roll(2)]) flip(initial, i)
    return { kind, initial, goal: [1, 1, 1, 1, 1] }
  }
  const size = kind === 'key' ? 4 : 2
  return { kind, initial: list(size, () => 0), goal: list(size, () => 1 + roll(kind === 'key' ? 3 : 5)) }
}
function flip(row, i) {
  for (let j = Math.max(0, i - 1); j <= Math.min(i + 1, row.length - 1); j++) row[j] ^= 1
}
export function replay(p, inputs) {
  if (!Array.isArray(inputs) || inputs.length > 48) return null
  const row = p.initial?.slice() || []
  for (const i of inputs) {
    if (!Number.isInteger(i) || i < 0 || i >= p.goal.length) return null
    if (!p.initial) {
      if (i !== p.goal[row.length]) return null
      row.push(i)
    } else if (p.kind === 'panel') flip(row, i)
    else row[i] = (row[i] + 1) % (p.kind === 'key' ? 4 : 6)
  }
  return { row, solved: p.goal.every((n, i) => row[i] === n) }
}
