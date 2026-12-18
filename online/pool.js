import { rack, settle, strike, tick } from '../src/poolGame.js'

function requireMove(ok) {
  if (!ok) throw new Error('invalid move')
}

function reset(g) {
  g.phase = 'lobby'
  g.game = g.last = null
  g.ready = []
}

function move(g, user, cmd) {
  const seat = g.seats.findIndex((s) => s.id === user.id)
  if (cmd.action === 'sit') {
    requireMove(seat < 0 && g.seats.length < 2)
    g.seats.push(user)
    if (g.seats.length === 2) {
      g.phase = 'play'
      g.game = rack()
    }
  } else if (cmd.action === 'leave') {
    requireMove(seat >= 0)
    g.seats.splice(seat, 1)
    reset(g)
  } else if (cmd.action === 'again') {
    requireMove(seat >= 0 && g.phase === 'end' && !g.ready.includes(seat))
    g.ready.push(seat)
    if (g.ready.length === 2) {
      const first = 1 - g.game.winner
      reset(g)
      g.phase = 'play'
      g.game = rack(first)
    }
  } else {
    requireMove(cmd.action === 'shoot' && g.phase === 'play' && seat === g.game.turn)
    // Persist only the validated stroke for peers to animate. Never trust
    // client-supplied ball positions, scores, pocket calls or turn changes.
    const s = strike(g.game, cmd)
    requireMove(s)
    const { angle, power, spin, cue } = cmd
    g.last = { angle, power, spin }
    if (g.game.hand) g.last.cue = { x: cue.x, y: cue.y }
    while (!s.done) tick(s)
    g.game = settle(g.game, s)
    if (g.game.winner >= 0) g.phase = 'end'
  }
  g.rev++
}

export const pool = {
  empty: () => ({ rev: 0, seats: [], phase: 'lobby', ready: [] }),
  reset,
  move,
  view(g, id) {
    return {
      ...g,
      me: g.seats.findIndex((s) => s.id === id),
      seats: g.seats.map(({ name }) => ({ name })),
    }
  },
}
