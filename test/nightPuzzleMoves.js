import { replay } from '../src/nightPuzzles.js'
export function solve(p) {
  if (!p.initial) return p.goal
  if (p.kind === 'panel') {
    for (let k = 1; k < 32; k++) {
      const moves = p.goal.map((_, i) => i).filter((i) => k & (1 << i))
      if (replay(p, moves).solved) return moves
    }
  }
  return p.goal.flatMap((n, i) => Array(n).fill(i))
}
