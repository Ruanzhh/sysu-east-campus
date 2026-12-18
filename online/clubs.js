import { cards, stops, campus, price, rent, teamSize, minimum } from '../src/clubRules.js'
const need = (ok) => {
  if (!ok) throw Error('invalid move')
}
const random = (n) => Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * n)
function note(g, text) {
  g.log = [text, ...g.log].slice(0, 8)
}
export function emptyClub(kind) {
  return { kind, rev: 0, phase: 'lobby', seats: [], log: [] }
}
export function resetClub(g) {
  const seats = g.seats.map(({ name, id }) => ({ name, id })),
    rev = g.rev
  const fresh = emptyClub(g.kind)
  for (const k of Object.keys(g)) delete g[k]
  Object.assign(g, fresh, { seats, rev })
}
function start(g) {
  resetClub(g)
  g.turn = random(g.seats.length)
  if (g.kind === 'estate') {
    g.phase = 'roll'
    g.tiles = campus.map(() => null)
    g.moves = 0
    for (const p of g.seats) Object.assign(p, { cash: 800, pos: 0, hand: ['pick', 'shield'] })
  } else {
    g.phase = 'propose'
    g.round = 0
    g.reject = 0
    g.results = []
    const pool = g.seats.slice()
    for (let i = 0; i < (g.seats.length === 4 ? 1 : 2); i++)
      pool.splice(random(pool.length), 1)[0].spy = true
  }
  note(g, g.seats[g.turn].name + ' 先手')
}
function assets(g, i) {
  return g.tiles.reduce(
    (v, t, j) => v + (t?.owner === i ? (price(j) * (t.level + 1)) / 2 : 0),
    g.seats[i].cash,
  )
}

function land(g, i, j, text) {
  const p = g.seats[i],
    t = g.tiles[j],
    cost = price(j)
  p.pos = j
  text += ' · ' + campus[j]
  g.phase = 'roll'
  if (!cost) {
    if (j === 6) g.phase = 'shop'
    else if (j === 15) g.phase = 'bus'
    else if (j === 8 || j === 20) {
      if (p.hand.length < 4) {
        const deck = Object.keys(cards)
        p.hand.push(deck[random(deck.length)])
        text += ' · 抽卡 +1'
      } else {
        p.cash += 50
        text += ' · 满手 +50'
      }
    } else {
      const bonus =
        j === 0
          ? 60
          : j === 12
            ? Math.max(40, Math.floor(p.cash * 0.15))
            : j === 18
              ? 160
              : [-100, -60, 80, 120][random(4)]
      p.cash += bonus
      text += ' ' + (bonus > 0 ? '+' : '') + bonus
    }
  } else if (t && t.owner !== i) {
    if (p.shield) {
      p.shield = false
      text += ' · 免租'
    } else {
      const fee = Math.min(p.cash, rent(j, t.level))
      p.cash -= fee
      g.seats[t.owner].cash += fee
      text += ' · 支付租金 ' + fee
    }
  } else if ((!t || t.level < 3) && p.cash >= (t ? cost / 2 : cost)) g.phase = 'buy'
  note(g, text)
}
function economy(g, i, { action, amount }) {
  const p = g.seats[i]
  need(g.turn === i)
  if (g.phase === 'roll') {
    if (action === 'card') {
      need(!g.used && typeof amount === 'string' && p.hand.includes(amount))
      if (amount === 'shield') {
        need(!p.shield)
        p.shield = true
      }
      if (amount === 'grant') p.cash += 120
      g.used = amount
      p.hand.splice(p.hand.indexOf(amount), 1)
      note(g, p.name + ' 使用了' + cards[amount][0])
      return
    }
    need(action === 'roll')
    const fixed = g.used === 'pick'
    if (fixed) need(Number.isInteger(amount) && amount >= 1 && amount <= 6)
    const dice = fixed ? amount : random(6) + 1 + (g.used === 'boost' ? random(6) + 1 : 0)
    const wrap = p.pos + dice >= campus.length
    if (wrap) p.cash += 180
    land(
      g,
      i,
      (p.pos + dice) % campus.length,
      p.name + ' 掷出 ' + dice + (wrap ? ' · 经过北门 +180' : ''),
    )
  } else {
    need(['shop', 'bus', 'buy'].includes(g.phase))
    if (action === 'buy' && g.phase === 'buy') {
      const t = g.tiles[p.pos]
      p.cash -= price(p.pos) / (t ? 2 : 1)
      g.tiles[p.pos] = { owner: i, level: (t?.level ?? 0) + 1 }
      note(g, p.name + (t ? ' 升级了' : ' 认领了') + campus[p.pos])
    } else if (action === 'shop' && g.phase === 'shop') {
      need(typeof amount === 'string' && Object.hasOwn(cards, amount))
      const cost = cards[amount][2]
      need(cost && p.hand.length < 4 && p.cash > cost)
      p.cash -= cost
      p.hand.push(amount)
      note(g, p.name + ' 购买了效果卡')
    } else if (action === 'bus' && g.phase === 'bus') {
      need(stops.includes(amount) && p.cash > 40)
      p.cash -= 40
      land(g, i, amount, p.name + ' 乘校车 −40')
      if (g.phase === 'buy') return
    } else need(action === 'pass')
    g.phase = 'roll'
  }
  if (g.phase !== 'roll') return
  delete g.used
  if (p.cash <= 0) {
    p.cash = 0
    p.out = true
    g.tiles = g.tiles.map((t) => (t?.owner === i ? null : t))
    note(g, p.name + ' 资金耗尽')
  }
  g.moves++
  if (g.moves >= g.seats.length * 12 || g.seats.filter((s) => !s.out).length <= 1) {
    const scores = g.seats.map((_, j) => assets(g, j))
    g.phase = 'end'
    g.result =
      '资产最高 · ' +
      g.seats
        .filter((_, j) => scores[j] === Math.max(...scores))
        .map((s) => s.name)
        .join('、')
    return
  }
  do {
    g.turn = (g.turn + 1) % g.seats.length
  } while (g.seats[g.turn].out)
  g.phase = 'roll'
}
function council(g, i, { action, amount }) {
  const n = g.seats.length
  if (g.phase === 'propose') {
    need(
      i === g.turn &&
        action === 'propose' &&
        Array.isArray(amount) &&
        amount.length === teamSize(n, g.round) &&
        new Set(amount).size === amount.length &&
        amount.every((j) => Number.isInteger(j) && j >= 0 && j < n),
    )
    g.squad = amount
    g.phase = 'vote'
    g.phaseRev = g.rev + 1
    g.answers = {}
    note(g, '提名 · ' + amount.map((j) => g.seats[j].name).join('、'))
    return
  }
  const vote = g.phase === 'vote'
  need(
    (vote || g.phase === 'mission') &&
      action === g.phase &&
      typeof amount === 'boolean' &&
      !(i in g.answers),
  )
  if (!vote) need(g.squad.includes(i) && (amount || g.seats[i].spy))
  g.answers[i] = amount
  if (Object.keys(g.answers).length < (vote ? n : g.squad.length)) return
  const yes = Object.values(g.answers).filter(Boolean).length
  if (vote) {
    note(g, '赞成 ' + yes + ' / ' + n)
    if (yes > n / 2) {
      g.phase = 'mission'
      g.phaseRev = g.rev + 1
      g.answers = {}
      return
    }
    g.reject++
    if (g.reject < 3) {
      g.phase = 'propose'
      g.turn = (g.turn + 1) % n
      return
    }
  }
  const success = !vote && yes === g.squad.length
  g.results.push(success)
  note(
    g,
    vote
      ? '连续三次否决，任务失败'
      : success
        ? '任务完成'
        : '任务失败 · ' + (g.squad.length - yes) + ' 张破坏票',
  )
  g.reject = 0
  g.round++
  g.turn = (g.turn + 1) % n
  if (g.results.filter((r) => r === success).length === 3) {
    g.phase = 'end'
    g.result = success ? '守灯人获胜' : '潜伏者获胜'
  } else g.phase = 'propose'
}
export function clubMove(g, user, msg) {
  const { action } = msg,
    i = g.seats.findIndex((p) => p.id === user.id)
  const waiting = ['lobby', 'end'].includes(g.phase)
  if (action === 'leave') {
    need(i >= 0)
    g.seats.splice(i, 1)
    resetClub(g)
    note(g, user.name + ' 离桌，本局结束')
  } else if (action === 'sit') {
    need(waiting && i < 0 && g.seats.length < 6)
    if (g.phase === 'end') resetClub(g)
    g.seats.push(user)
  } else if (action === 'start') {
    need(waiting && i === 0 && g.seats.length >= minimum(g.kind))
    start(g)
  } else {
    need(i >= 0 && !waiting)
    if (g.kind === 'estate') economy(g, i, msg)
    else council(g, i, msg)
  }
  g.rev++
}
export function clubView(g, id) {
  const me = g.seats.findIndex((p) => p.id === id),
    revealed = g.phase === 'end'
  const { answers, seats, ...view } = g
  const voting = ['vote', 'mission'].includes(g.phase)
  return {
    ...view,
    me,
    submitted: voting && me in answers,
    count: voting ? Object.keys(answers).length : 0,
    seats: seats.map(({ name, pos, cash, out, hand, shield, spy }, i) => ({
      name,
      pos,
      cash,
      out,
      hand: i === me ? hand : undefined,
      handSize: hand?.length,
      shield,
      assets: g.tiles ? assets(g, i) : undefined,
      spy: revealed || i === me || seats[me]?.spy ? !!spy : undefined,
    })),
  }
}
