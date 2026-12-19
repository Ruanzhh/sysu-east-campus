import assert from 'node:assert/strict'
import { fresh, Game, resumable } from '../src/engine.js'
import { decide } from '../src/opponent.js'
import { current, rank, asset, board, deck, spirits as spiritCatalog, N } from '../src/catalog.js'
const repeats = +(process.argv[2] || 20),
  phases = {},
  cards = {},
  spirits = {},
  events = {}
const inc = (m, x) => (m[x] = (m[x] || 0) + 1)
const series = []
for (const days of [12, 30])
  for (const count of [2, 4, 8]) {
    const row = {
      days,
      count,
      avgTurns: 0,
      bankrupt: 0,
      early: 0,
      plots: 0,
      meanRent: 0,
      chains: 0,
      humanActions: 0,
      champion: 0,
    }
    for (let i = 1; i <= repeats; i++) {
      const s = fresh({
        count,
        days,
        seed: Math.imul(i * 300 + days + count, 2654435761) >>> 0,
        level: i % 3,
      })
      const g = new Game(s, (e) => {
        inc(events, e.type)
        if (e.type === 'spirit') inc(spirits, e.god)
        if (e.type === 'rent' && e.parts.length > 1) row.chains++
      })
      let n = 0,
        prev = 0
      while (s.phase !== 'end') {
        assert.ok(++n < days * count * 5)
        const p = current(s)
        assert(resumable(s), '存档必须可继续，种子 ' + s.seed + '，第 ' + s.day + ' 天，' + s.phase)
        if (!p.id) row.humanActions++
        assert.ok(!p.out)
        const k = decide(s)
        inc(phases, s.phase)
        if (k.key) inc(cards, k.key)
        try {
          g.run(k)
        } catch (e) {
          console.error('seed', s.seed, 'day', s.day, 'actor', p.id, s.phase, k)
          throw e
        }
        assert(s.turns >= prev)
        prev = s.turns
        assert(
          s.players.every(
            (a) =>
              a.cash >= 0 &&
              Number.isInteger(a.cash) &&
              a.pos >= 0 &&
              a.pos < N &&
              a.hand.length <= 6 &&
              (a.cash === 0) === a.out &&
              a.star >= 0 &&
              a.grace >= 0 &&
              a.shares.every((x) => x >= 0 && x <= 10)
          )
        )
        assert(
          s.tiles.every((t, i) =>
            t.owner < 0
              ? t.level === 0
              : !s.players[t.owner].out && t.level > 0 && t.level <= 4 && board[i].price > 0
          )
        )
        assert.equal(
          s.players.reduce((a, p) => a + p.stats.rent - p.stats.paid, 0),
          0
        )
      }
      assert(s.day <= s.days && s.champions.includes(rank(s)[0].id))
      row.avgTurns += s.turns / count
      row.plots += s.tiles.filter((x) => x.owner >= 0).length
      row.meanRent += s.players.reduce((x, p) => x + p.stats.paid, 0) / count
      row.bankrupt += s.players.filter((x) => x.out).length
      row.early += s.day < s.days ? 1 : 0
      row.champion += asset(s, rank(s)[0])
    }
    for (const k of Object.keys(row).slice(2)) row[k] = +(row[k] / repeats).toFixed(2)
    series.push(row)
  }
if (repeats >= 100) {
  assert(deck.every((c) => cards[c.key] > 0))
  assert(spiritCatalog.every((a) => spirits[a.id] > 0))
}
console.table(series)
console.log(repeats * 6, 'games', phases, cards, spirits, events)
