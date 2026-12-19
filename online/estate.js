// The campus room owns the dice, the deck, cash and turn order. Only transmit
// one public board plus the last move's cues, never the engine's random state.
import { current } from '../games/east-tour/src/catalog.js'
import { fresh, Game, InvalidAction } from '../games/east-tour/src/engine.js'

function need(ok) {
  if (!ok) throw Error('invalid move')
}

function sync(g) {
  g.turn = current(g.tour).id
  g.phase = g.tour.phase
}

export function startEstate(g, days = 30) {
  need(days === 12 || days === 30)
  const seed = crypto.getRandomValues(new Uint32Array(1))[0]
  g.tour = fresh({ names: g.seats.map((p) => p.name), days, seed })
  sync(g)
}

export function moveEstate(g, i, { action, amount }) {
  const s = g.tour
  need(s && i === g.turn)
  if (action === 'mini') {
    need(s.phase === 'arcade')
    const count = s.prompt === 'duck' ? 9 : 3
    g.mini = {
      at: Date.now(),
      targets: Array.from(crypto.getRandomValues(new Uint32Array(12)), (x) => x % count),
    }
    g.events = []
    return
  }
  need(action === 'move' && typeof amount?.type === 'string')
  const { type, key, n, target, numbers } = amount
  const cmd = { type, key, n, target, numbers }
  if (type === 'card' || type === 'shop') need(typeof key === 'string')
  if (type === 'quiz') {
    need(s.phase === 'quiz' && Number.isInteger(n) && n >= 0 && n < 3)
    cmd.n = s.prompt.order[n]
  }
  if (type === 'arcade') {
    // 轻松领取固定四分。手动挑战只接收每次按下的格子或接金币时的篮子位置。
    need(s.phase === 'arcade')
    if (!g.mini) need(n === 4)
    else {
      const { targets, at } = g.mini
      need(Date.now() - at >= 7500 && Array.isArray(numbers) && numbers.length === targets.length)
      cmd.n = targets.filter((x, j) => numbers[j] === x).length
    }
  }
  const events = []
  try {
    new Game(s, (e) => events.push(e)).run(cmd)
  } catch (err) {
    if (err instanceof InvalidAction) throw Error('invalid move')
    throw err
  }
  delete g.mini
  g.events = events
  sync(g)
}

export function estateView(g, me) {
  const { kind, rev, phase, seats, turn, log, tour, events = [] } = g
  const view = { kind, rev, phase, me, turn, log, seats: seats.map(({ name }) => ({ name })) }
  if (!tour) return view
  const { rng, seed, drawPile, players, tickets, prompt, ...board } = tour
  const hidden = (id) => players[id].name + ' 获得一张道具卡'
  view.game = {
    ...board,
    me,
    players: players.map((p) => (p.id === me ? p : { ...p, hand: Array(p.hand.length).fill(null) })),
    tickets: tickets.filter((t) => t.id === me),
    ticketCount: tickets.length,
    prompt: turn === me ? prompt : null,
    log: tour.log.map((row) =>
      row.private && row.id !== me ? { day: row.day, text: hidden(row.id), id: row.id } : row,
    ),
  }
  if (g.mini && me === turn) view.game.targets = g.mini.targets
  view.events = events.map((e) =>
    e.type === 'draw' && e.id !== me ? { type: 'notice', id: e.id, text: hidden(e.id) } : e,
  )
  return view
}
