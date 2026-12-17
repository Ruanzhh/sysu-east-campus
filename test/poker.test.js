import { test } from 'node:test'
import assert from 'node:assert/strict'
import { best, emptyPoker, pokerMove, pokerView } from '../online/poker.js'
function start(stacks) {
  const g = emptyPoker()
  stacks.forEach((stack, i) => {
    pokerMove(g, { id: String(i), name: '玩家' + i }, { action: 'sit' })
    g.seats[i].stack = stack
  })
  pokerMove(g, g.seats[0], { action: 'start' })
  return g
}
test('七选五，A2345 小于六高顺，葫芦胜同花，皇家同花顺胜四条', () => {
  const wheel = best([48, 1, 6, 11, 12, 23, 28])
  assert.ok(wheel < best([0, 5, 10, 15, 16, 27, 32]))
  assert.ok(best([0, 1, 2, 6, 7, 20, 25]) > best([0, 8, 20, 32, 48, 15, 23]))
  assert.ok(best([32, 36, 40, 44, 48, 1, 2]) > best([48, 49, 50, 51, 1, 2, 3]))
})
test('单挑庄位小盲、行动顺序、加注下限、底牌保密、弃牌结算和轮庄', () => {
  const g = start([1000, 1000])
  assert.equal(g.turn, 0)
  const [a, b] = g.seats
  assert.equal(a.bet, 10)
  assert.equal(pokerView(g, a.id).seats[1].cards, undefined)
  assert.throws(() => pokerMove(g, b, { action: 'call' }))
  assert.throws(() => pokerMove(g, a, { action: 'raise', amount: 25 }))
  pokerMove(g, a, { action: 'call' })
  pokerMove(g, b, { action: 'call' })
  assert.equal(g.phase, 'flop')
  assert.equal(g.turn, 1)
  pokerMove(g, b, { action: 'raise', amount: 60 })
  pokerMove(g, a, { action: 'fold' })
  assert.equal(b.stack, 1020)
  assert.equal(pokerView(g, a.id).seats[1].cards, undefined)
  pokerMove(g, a, { action: 'start' })
  assert.equal(g.button, 1)
})
test('三家全下按投入分主池、边池和未跟注筹码', () => {
  const g = start([300, 200, 100])
  const [a, b, c] = g.seats
  c.cards = [48, 49]
  b.cards = [44, 45]
  a.cards = [40, 41]
  g.deck = [0, 9, 18, 27, 32]
  pokerMove(g, a, { action: 'raise', amount: 300 })
  pokerMove(g, b, { action: 'call' })
  pokerMove(g, c, { action: 'call' })
  assert.equal(g.phase, 'end')
  assert.deepEqual(
    g.seats.map((p) => p.stack),
    [100, 200, 300],
  )
})
test('六人牌局洗牌无重复，公共牌同花顺平分底池', () => {
  const g = start(Array(6).fill(1000))
  assert.equal(new Set([...g.deck, ...g.seats.flatMap((p) => p.cards)]).size, 52)
  g.deck = [32, 36, 40, 44, 48]
  for (let i = 0; i < 24 && g.phase !== 'end'; i++) pokerMove(g, g.seats[g.turn], { action: 'call' })
  assert.equal(g.phase, 'end')
  assert.ok(g.seats.every((p) => p.stack === 1000))
})
