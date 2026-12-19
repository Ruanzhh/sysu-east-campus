import { startEstate, moveEstate, estateView } from './estate.js'
import { teamSize, minimum } from '../src/clubRules.js'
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
function start(g, msg) {
  resetClub(g)
  if (g.kind === 'estate') startEstate(g, msg.amount)
  else {
    g.turn = random(g.seats.length)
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
    start(g, msg)
  } else {
    need(i >= 0 && !waiting)
    if (g.kind === 'estate') moveEstate(g, i, msg)
    else council(g, i, msg)
  }
  g.rev++
}
export function clubView(g, id) {
  const me = g.seats.findIndex((p) => p.id === id),
    revealed = g.phase === 'end'
  if (g.kind === 'estate') return estateView(g, me)
  const { answers, seats, ...view } = g
  const voting = ['vote', 'mission'].includes(g.phase)
  return {
    ...view,
    me,
    submitted: voting && me in answers,
    count: voting ? Object.keys(answers).length : 0,
    seats: seats.map(({ name, spy }, i) => ({
      name,
      spy: revealed || i === me || seats[me]?.spy ? !!spy : undefined,
    })),
  }
}
