import { pool } from './pool.js'
import { clubMove, clubView, emptyClub, resetClub } from './clubs.js'
import { tableAt } from '../src/venues.js'
import { emptyPoker, pokerMove, pokerView, resetPoker } from './poker.js'
// A tile is its face (0..26). Duplicate copies are indistinguishable.
const suit = (t) => Math.floor(t / 9)
const count = (hand, t) => hand.filter((x) => x === t).length
const sorted = (hand) => hand.sort((a, b) => a - b)
const faces = Array.from({ length: 27 }, (_, i) => i)
const valid = (t) => Number.isInteger(t) && t >= 0 && t < 27
function melds(c) {
  const t = c.findIndex((n) => n > 0)
  if (t < 0) return true
  if (c[t] >= 3) {
    c[t] -= 3
    if (melds(c)) return true
    c[t] += 3
  }
  if (t % 9 <= 6 && c[t + 1] && c[t + 2]) {
    c[t]--
    c[t + 1]--
    c[t + 2]--
    if (melds(c)) return true
    c[t]++
    c[t + 1]++
    c[t + 2]++
  }
  return false
}
export function winning(hand, missing, groups = []) {
  if (hand.length !== 14 - 3 * groups.length || !hand.every(valid)) return null
  const all = hand.concat(groups.flat())
  const suits = new Set(all.map(suit))
  if (suits.has(missing) || suits.size > 2 || all.some((t) => count(all, t) > 4)) return null
  const c = faces.map((t) => count(hand, t))
  let base
  if (!groups.length && c.every((n) => n % 2 === 0)) base = c.includes(4) ? '龙七对' : '七对'
  else if (c.filter((n) => n === 2).length === 1 && c.every((n) => n === 0 || n === 2 || n === 3))
    base = hand.length === 2 ? '金钩钓' : '对对胡'
  else if (
    faces.some((t) => {
      if (c[t] < 2) return false
      const rest = c.slice()
      rest[t] -= 2
      return melds(rest)
    })
  )
    base = '平胡'
  if (!base) return null
  return suits.size === 1 ? '清一色' + (base === '平胡' ? '' : ' · ' + base) : base
}
function shuffle() {
  const wall = faces.flatMap((t) => Array(4).fill(t))
  for (let i = wall.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
    ;[wall[i], wall[j]] = [wall[j], wall[i]]
  }
  return wall
}
export function emptyTable() {
  return { rev: 0, phase: 'lobby', seats: [], log: [], wall: [], turn: 0 }
}
function note(g, text) {
  g.log = [text, ...g.log].slice(0, 6)
}
function requireMove(ok) {
  if (!ok) throw new Error('invalid move')
}
function remove(hand, t, n = 1) {
  requireMove(valid(t) && count(hand, t) >= n)
  while (n--) hand.splice(hand.indexOf(t), 1)
}
function next(g, i) {
  do {
    i = (i + 1) % g.seats.length
  } while (g.seats[i].win)
  return i
}
function draw(g, i) {
  if (!g.wall.length) {
    g.phase = 'end'
    note(g, '牌墙已空 · 流局')
    return
  }
  g.turn = i
  g.phase = 'play'
  const p = g.seats[i]
  p.drawn = g.wall.pop()
  p.hand.push(p.drawn)
}
function finish(g) {
  if (g.seats.filter((p) => !p.win).length > 1) return false
  g.phase = 'end'
  note(g, '本局结束')
  return true
}
function win(g, p, kind, pattern) {
  p.win = kind + ' · ' + pattern
  note(g, p.name + ' ' + p.win)
}
function choices(g, p) {
  const t = g.last.tile
  if (p.win || p === g.seats[g.last.from] || suit(t) === p.missing) return []
  const opts = []
  if (winning([...p.hand, t], p.missing, p.groups)) opts.push('hu')
  if (count(p.hand, t) >= 2) opts.push('pong')
  if (count(p.hand, t) === 3 && g.wall.length) opts.push('kong')
  return opts
}
function resolve(g) {
  if (g.seats.some((p) => p.reply === null)) return
  const { tile: t, from } = g.last
  const winners = g.seats.filter((p) => p.reply === 'hu')
  const claimant = g.seats.find((p) => p.reply === 'pong' || p.reply === 'kong')
  g.last = null
  if (winners.length) {
    for (const p of winners) {
      p.hand.push(t)
      win(g, p, '接炮', winning(p.hand, p.missing, p.groups))
    }
    if (!finish(g)) draw(g, next(g, from))
  } else if (claimant) {
    const kong = claimant.reply === 'kong'
    remove(claimant.hand, t, kong ? 3 : 2)
    claimant.groups.push(Array(kong ? 4 : 3).fill(t))
    g.seats[from].river.pop()
    g.turn = g.seats.indexOf(claimant)
    g.phase = 'play'
    note(g, claimant.name + (kong ? ' 明杠' : ' 碰牌'))
    if (kong) draw(g, g.turn)
  } else draw(g, next(g, from))
}
function kongs(g, p) {
  if (!g.wall.length || p.drawn == null) return []
  return faces.filter(
    (t) =>
      suit(t) !== p.missing &&
      (count(p.hand, t) === 4 ||
        (p.hand.includes(t) && p.groups.some((a) => a[0] === t && a.length === 3))),
  )
}
function moves(g, p) {
  if (!p) return g.phase === 'lobby' && g.seats.length < 4 ? ['sit'] : []
  if (g.phase === 'lobby') return g.seats[0] === p && g.seats.length >= 2 ? ['start'] : []
  if (g.phase === 'end' || p.win) return []
  if (g.phase === 'exchange') return p.offer ? [] : ['exchange']
  if (g.phase === 'choose') return p.missing == null ? ['choose'] : []
  if (g.phase === 'react') return p.reply === null ? [...choices(g, p), 'pass'] : []
  if (g.seats[g.turn] !== p) return []
  const opts = ['discard']
  if (p.drawn != null && winning(p.hand, p.missing, p.groups)) opts.push('self')
  if (kongs(g, p).length) opts.push('quad')
  return opts
}
function act(g, user, { action, tile: t, tiles }) {
  const p = g.seats.find((s) => s.id === user.id)
  if (action === 'leave') {
    requireMove(p)
    g.seats = g.seats.filter((s) => s !== p)
    if (g.phase !== 'lobby') reset(g)
    return
  }
  if (action === 'reset') {
    requireMove(p && g.seats[0] === p)
    reset(g)
    return
  }
  requireMove(moves(g, p).includes(action))
  if (action === 'sit') {
    g.seats.push({ ...user, hand: [], groups: [], river: [] })
  } else if (action === 'start') {
    g.wall = shuffle()
    for (const s of g.seats) s.hand = sorted(g.wall.splice(0, 13))
    g.phase = 'exchange'
    note(g, '各选三张同花色的牌，传给下家')
  } else if (action === 'exchange') {
    requireMove(
      Array.isArray(tiles) &&
        tiles.length === 3 &&
        tiles.every((x) => valid(x) && suit(x) === suit(tiles[0])),
    )
    const rest = p.hand.slice()
    for (const x of tiles) remove(rest, x)
    p.offer = tiles
    if (g.seats.every((s) => s.offer)) {
      for (const [i, s] of g.seats.entries()) {
        for (const x of s.offer) remove(s.hand, x)
        s.hand.push(...g.seats.at(i - 1).offer)
        sorted(s.hand)
      }
      for (const s of g.seats) delete s.offer
      g.phase = 'choose'
      note(g, '换牌完成 · 选择缺门')
    }
  } else if (action === 'choose') {
    requireMove([0, 1, 2].includes(t))
    p.missing = t
    if (g.seats.every((s) => s.missing != null)) {
      draw(g, 0)
      note(g, '定缺完成 · 庄家先打')
    }
  } else if (action === 'discard') {
    requireMove(suit(t) === p.missing || !p.hand.some((x) => suit(x) === p.missing))
    remove(p.hand, t)
    p.drawn = null
    p.river.push(t)
    g.last = { tile: t, from: g.turn }
    g.phase = 'react'
    note(g, p.name + ' 打出 ' + tileName(t))
    for (const s of g.seats) s.reply = choices(g, s).length ? null : 'pass'
    resolve(g)
  } else if (action === 'self') {
    win(g, p, '自摸', winning(p.hand, p.missing, p.groups))
    if (!finish(g)) draw(g, next(g, g.turn))
  } else if (action === 'quad') {
    requireMove(kongs(g, p).includes(t))
    const group = p.groups.find((a) => a[0] === t)
    remove(p.hand, t, group ? 1 : 4)
    if (group) group.push(t)
    else p.groups.push([t, t, t, t])
    note(g, p.name + (group ? ' 补杠' : ' 暗杠'))
    draw(g, g.turn)
  } else {
    p.reply = action
    resolve(g)
  }
}
function tileName(t) {
  return (t % 9) + 1 + '万筒条'[suit(t)]
}
function reset(g) {
  const seats = g.seats.map(({ id, name }) => ({ id, name, hand: [], river: [], groups: [] }))
  Object.assign(g, emptyTable(), { rev: g.rev, seats, last: null })
}
export function move(g, user, cmd) {
  const phase = g.phase
  act(g, user, cmd)
  g.rev++
  if (phase !== g.phase) g.phaseRev = g.rev
}
// Do not serialize the wall, offers, reply choices or another player's concealed hand.
export function view(g, id) {
  const me = g.seats.find((s) => s.id === id)
  const actions = moves(g, me)
  return {
    rev: g.rev,
    phase: g.phase,
    turn: g.turn,
    last: g.last,
    remaining: g.wall.length,
    log: g.log,
    me: g.seats.indexOf(me),
    actions,
    quads: actions.includes('quad') ? kongs(g, me) : [],
    seats: g.seats.map((p) => ({
      name: p.name,
      n: p.hand.length,
      river: p.river,
      groups: p.groups,
      missing: g.phase === 'choose' && me !== p ? null : p.missing,
      win: p.win,
      hand: p === me || p.win || g.phase === 'end' ? p.hand : undefined,
      drawn: p === me ? p.drawn : undefined,
      ready: !!p.offer || p.missing != null,
    })),
  }
}

const clubTable = { empty: emptyClub, reset: resetClub, move: clubMove, view: clubView }
const handlers = {
  mahjong: { empty: emptyTable, reset, move, view },
  poker: { empty: emptyPoker, reset: resetPoker, move: pokerMove, view: pokerView },
  estate: clubTable,
  council: clubTable,
  pool,
}
export const tableOps = Object.keys(handlers)

// Compare-and-swap protects a discard from double clicks and concurrent claims.
export async function tableRequest(sql, room, member, msg, now, cutoff, names) {
  const column = msg.op
  if (!tableOps.includes(column)) return { error: 'invalid' }
  const table = handlers[column]
  for (let attempt = 0; attempt < 3; attempt++) {
    const rows = (
      await sql(
        `SELECT r.${column} AS game,p.pose,p.member,p.nickname,p.seat FROM rooms r
     JOIN players p ON p.room=r.id WHERE r.id=? AND r.expires>? AND p.updated>?`,
        room,
        now,
        cutoff,
      ).all()
    ).results
    const player = rows.find((p) => p.member === member)
    if (!player) return { error: 'expired' }
    const here = (p) => tableAt(JSON.parse(p.pose)) === column
    if (!here(player) && msg.action !== 'leave') return { error: 'venue' }
    const g = player.game ? JSON.parse(player.game) : table.empty(column)
    const rev = g.rev
    if (column === 'estate' && g.tiles) {
      resetClub(g)
      g.rev++
      note(g, '已升级到《东校环游》，座位已保留，请重新开局')
    }
    let error
    const present = g.seats.filter((s) => rows.some((p) => p.member === s.id && here(p)))
    if (present.length !== g.seats.length) {
      g.seats = present
      table.reset(g)
      g.rev++
      if (table !== pool) note(g, '有牌友离线，已回到候桌区')
    }
    if (msg.action) {
      // Other players may respond to the same discard or choose simultaneously.
      const simultaneous =
        (table === clubTable
          ? ['vote', 'mission'].includes(g.phase) && msg.action === g.phase
          : ['exchange', 'choose', 'react'].includes(g.phase)) &&
        !['reset', 'leave'].includes(msg.action) &&
        Number.isInteger(msg.rev) &&
        msg.rev >= g.phaseRev &&
        msg.rev < g.rev
      if (msg.rev !== g.rev && !simultaneous) error = 'stale'
      else {
        try {
          table.move(g, { id: member, name: player.nickname || names[player.seat] }, msg)
        } catch (e) {
          if (e.message !== 'invalid move') throw e
          error = 'illegal'
        }
      }
    }
    if (g.rev !== rev) {
      const result = await sql(
        `UPDATE rooms SET ${column}=? WHERE id=? AND expires>? AND coalesce(json_extract(${column},'$.rev'),0)=?`,
        JSON.stringify(g),
        room,
        now,
        rev,
      ).run()
      if (!result.meta.changes) continue
    }
    if (column === 'estate' && !msg.action && msg.rev === g.rev) return { unchanged: true }
    return { table: table.view(g, member), error }
  }
  return { error: 'busy' }
}
