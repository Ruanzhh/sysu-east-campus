// Cards are rank-major (2 through ace). Scores compare lexicographically in base 15.
function five(cards) {
  const ranks = cards.map((c) => 2 + Math.floor(c / 4)).sort((a, b) => b - a)
  const count = (r) => ranks.filter((n) => n === r).length
  const groups = [...new Set(ranks)].sort((a, b) => count(b) - count(a) || b - a)
  const flush = cards.every((c) => c % 4 === cards[0] % 4)
  const straight =
    groups.length === 5 && (ranks[0] - ranks[4] === 4 ? ranks[0] : ranks.join() === '14,5,4,3,2' ? 5 : 0)
  const [a, b] = groups.map(count)
  const kind =
    straight && flush
      ? 8
      : a === 4
        ? 7
        : a === 3 && b === 2
          ? 6
          : flush
            ? 5
            : straight
              ? 4
              : a === 3
                ? 3
                : a === 2 && b === 2
                  ? 2
                  : a === 2
                    ? 1
                    : 0
  const key = straight ? [straight] : groups
  let score = kind
  for (let i = 0; i < 5; i++) score = score * 15 + (key[i] || 0)
  return score
}
export function best(cards) {
  if (cards.length === 5) return five(cards)
  return Math.max(...cards.map((_, i) => best(cards.filter((_, j) => i !== j))))
}
const labels = ['高牌', '一对', '两对', '三条', '顺子', '同花', '葫芦', '四条', '同花顺']
const check = (ok) => {
  if (!ok) throw Error('invalid move')
}
export const emptyPoker = () => ({
  rev: 0,
  seats: [],
  phase: 'lobby',
  board: [],
  button: -1,
  turn: -1,
  log: [],
})
const log = (g, line) => {
  g.log = [...g.log.slice(-3), line]
}
function pay(p, n) {
  const amount = Math.min(n, p.stack)
  p.stack -= amount
  p.bet += amount
  p.total += amount
}
function order(g, i) {
  return g.seats.map((_, j) => g.seats[(i + j + 1) % g.seats.length])
}
const live = (g) => g.seats.filter((p) => !p.fold)
function finish(g) {
  const left = live(g)
  g.phase = 'end'
  g.turn = -1
  g.show = left.length > 1
  for (const p of left) {
    p.score = g.show ? best([...g.board, ...p.cards]) : 0
    p.rank = g.show ? labels[Math.floor(p.score / 15 ** 5)] : '未被跟注'
  }
  // Each contribution level forms a separate side pot. Odd chips go left of the button.
  let prev = 0
  for (const cap of [...new Set(g.seats.map((p) => p.total))].sort((a, b) => a - b)) {
    const paid = g.seats.filter((p) => p.total >= cap)
    let pot = paid.length * (cap - prev)
    prev = cap
    if (!pot) continue
    const eligible = order(g, g.button).filter((p) => !p.fold && p.total >= cap)
    const high = Math.max(...eligible.map((p) => p.score))
    const winners = eligible.filter((p) => p.score === high)
    if (!winners.length) {
      for (const p of paid) p.stack += pot / paid.length
      continue
    }
    winners.forEach((p, i) => {
      const share = Math.floor(pot / winners.length) + (i < pot % winners.length ? 1 : 0)
      p.stack += share
      p.won = (p.won || 0) + share
    })
  }
  log(
    g,
    g.seats
      .filter((p) => p.won)
      .map((p) => p.name + ' 获得 ' + p.won)
      .join(' · '),
  )
}
function advance(g) {
  while (true) {
    const left = live(g)
    if (left.length === 1) return finish(g)
    const active = left.filter((p) => p.stack)
    const next = order(g, g.turn).find(
      (p) => !p.fold && p.stack && (p.bet < g.price || (!p.acted && active.length > 1)),
    )
    if (next && (active.length > 1 || left.some((p) => p.bet > next.bet))) {
      g.turn = g.seats.indexOf(next)
      return
    }
    if (g.phase === 'river') return finish(g)
    g.phase = { pre: 'flop', flop: 'turn', turn: 'river' }[g.phase]
    g.board.push(...g.deck.splice(0, g.phase === 'flop' ? 3 : 1))
    g.turn = g.button
    g.price = 0
    g.raise = 20
    for (const p of g.seats) {
      p.bet = 0
      p.acted = false
    }
  }
}
function deal(g) {
  check(g.seats.length >= 2)
  g.deck = Array.from({ length: 52 }, (_, i) => i)
  const random = crypto.getRandomValues(new Uint32Array(52))
  for (let i = 51; i > 0; i--) {
    const j = random[i] % (i + 1)
    ;[g.deck[i], g.deck[j]] = [g.deck[j], g.deck[i]]
  }
  Object.assign(g, {
    phase: 'pre',
    show: false,
    board: [],
    log: [],
    price: 20,
    raise: 20,
    button: (g.button + 1) % g.seats.length,
  })
  for (const p of g.seats)
    Object.assign(p, {
      cards: g.deck.splice(0, 2),
      stack: p.stack || 1000,
      fold: false,
      acted: false,
      total: 0,
      bet: 0,
      won: 0,
      rank: '',
    })
  const small = g.seats.length === 2 ? g.button : (g.button + 1) % g.seats.length
  g.turn = (small + 1) % g.seats.length
  pay(g.seats[small], 10)
  pay(g.seats[g.turn], 20)
  log(g, g.seats[small].name + ' 小盲 · ' + g.seats[g.turn].name + ' 大盲')
  advance(g)
}
export function resetPoker(g) {
  const seats = g.seats.map(({ id, name, stack, total }) => ({
    id,
    name,
    stack: stack + (g.phase === 'end' ? 0 : total || 0),
  }))
  Object.assign(g, emptyPoker(), { rev: g.rev, seats, deck: [], show: false })
}
function mayRaise(g, p) {
  return (!p.acted || g.price - p.bet >= g.raise) && live(g).some((q) => q !== p && q.stack)
}
export function pokerMove(g, user, { action, amount }) {
  const p = g.seats.find((s) => s.id === user.id)
  const waiting = ['end', 'lobby'].includes(g.phase)
  if (action === 'sit') {
    check(waiting && !p && g.seats.length < 6)
    g.seats.push({ ...user, stack: 1000 })
  } else if (action === 'leave') {
    check(p)
    g.seats = g.seats.filter((s) => s !== p)
    resetPoker(g)
    log(g, user.name + ' 离桌，未结算筹码已退回')
  } else if (action === 'start') {
    check(waiting && p && p === g.seats[0])
    deal(g)
  } else {
    check(!waiting && p && g.seats[g.turn] === p)
    if (action === 'fold') p.fold = true
    else if (action === 'call') pay(p, g.price - p.bet)
    else {
      check(
        action === 'raise' &&
          mayRaise(g, p) &&
          Number.isSafeInteger(amount) &&
          amount > g.price &&
          amount <= p.bet + p.stack,
      )
      const increment = amount - g.price
      check(increment >= g.raise || amount === p.bet + p.stack)
      pay(p, amount - p.bet)
      g.price = amount
      g.raise = Math.max(increment, g.raise)
    }
    p.acted = true
    log(
      g,
      p.name +
        (p.fold
          ? ' 弃牌'
          : !p.stack
            ? ' 全下 ' + p.bet
            : action === 'raise'
              ? ' 加至 ' + p.bet
              : p.bet
                ? ' 跟至 ' + p.bet
                : ' 过牌'),
    )
    advance(g)
  }
  g.rev++
}
export function pokerView(g, id) {
  const me = g.seats.findIndex((p) => p.id === id)
  return {
    me,
    rev: g.rev,
    phase: g.phase,
    board: g.board,
    log: g.log,
    button: g.button,
    turn: g.turn,
    price: g.price,
    raise: g.raise,
    canRaise: me >= 0 && me === g.turn && mayRaise(g, g.seats[me]),
    seats: g.seats.map(({ name, stack, bet, total, fold, rank, won, cards }, i) => ({
      name,
      stack,
      bet,
      total,
      fold,
      rank,
      won,
      cards: i === me || (g.show && !fold) ? cards : undefined,
    })),
  }
}
