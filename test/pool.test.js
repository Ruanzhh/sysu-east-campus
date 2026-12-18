import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rack, strike, tick, settle, targets, canPlace, hz, radius } from '../src/poolGame.js'
import { trace, suggest } from '../src/poolAim.js'
import { poolSpot, tableAt } from '../src/venues.js'
import { pool } from '../online/pool.js'

const drive = { angle: 0, power: 1, spin: 0 }

function run(g, input) {
  const s = strike(g, input)
  assert.ok(s)
  while (!s.done) tick(s)
  assert.ok(s.steps < 8 * hz)
  return s
}

test('筱园庭院仅地面步行靠桌可开局，骑行和楼上不能隔空入座', () => {
  const x = ((poolSpot.u - 730) * 200) / 165,
    z = ((poolSpot.w - 570) * 200) / 165
  assert.equal(tableAt([x - 1.5, z - 2.55, 0, 0, 0]), 'pool')
  for (const [dx, ride, h] of [
    [0, 1, 0],
    [0, 2, 0],
    [0, 0, 4],
    [5, 0, 0],
  ])
    assert.equal(tableAt([x + dx, z, 0, 0, ride, h]), undefined)
})

test('开球、预判与不同帧率的重放一致，结算不污染初始桌面', () => {
  const g = rack()
  assert.equal(g.balls.length, 16)
  assert.equal(trace(g.balls, g.balls[0], 0).n, 1)
  const a = run(g, drive)
  assert.equal(a.first, 1)
  assert.ok(
    a.balls.slice(1).some((b) => b && b.x < 400),
    '开球应能散到球桌另一端',
  )
  assert.ok(a.rail || a.sunk.length)
  const b = strike(g, drive)
  while (!b.done) for (let i = 0; i < 7; i++) tick(b)
  assert.deepEqual(settle(g, a), settle(g, b))
  assert.deepEqual(g, rack())
  assert.equal(settle(g, a).solids, -1)
})

test('六个袋口可落袋，碰库反弹，低中高杆的白球落点依次向前', () => {
  const g = rack()
  g.shots = 1
  g.balls.fill(null)
  for (const [x, y] of [
    [0, 0],
    [500, 0],
    [1000, 0],
    [0, 500],
    [500, 500],
    [1000, 500],
  ]) {
    g.balls[0] = { x: 500, y: 250 }
    const a = Math.atan2(y - 250, x - 500)
    assert.ok(trace(g.balls, g.balls[0], a).pocket)
    assert.deepEqual(run(g, { ...drive, angle: a }).sunk, [0])
  }
  g.balls[0] = { x: 220, y: 250 }
  const bank = run(g, { ...drive, angle: Math.PI, power: 0.45 })
  assert.ok(bank.balls[0].x > 220)
  g.balls[1] = { x: 340, y: 250 }
  const end = [-1, 0, 1].map((spin) => run(g, { ...drive, power: 0.42, spin }).balls[0].x)
  assert.ok(end[0] + 15 < end[1] && end[1] + 15 < end[2])
})

function rules(g, first, sunk, rail = false) {
  return settle(g, { balls: g.balls.map((b, i) => (sunk.includes(i) ? null : b)), first, sunk, rail })
}
test('开球黑八重摆、合法分组连杆、先碰错色、无碰库、白球落袋及自由球', () => {
  let g = rules(rack(), 1, [2, 8])
  assert.equal(g.solids, -1)
  assert.ok(g.balls[8])
  assert.equal(g.turn, 0)
  g = rules(g, 9, [9, 5])
  assert.equal(g.solids, 1)
  assert.equal(g.turn, 0)
  assert.deepEqual(targets(g), [10, 11, 12, 13, 14, 15])
  for (const next of [
    rules(g, 1, [10]),
    rules(g, 0, [], true),
    rules(g, 10, []),
    rules(g, 10, [0, 10]),
  ]) {
    assert.ok(next.hand)
    assert.equal(next.turn, 1)
    assert.ok(canPlace(next.balls, next.balls[0]))
    assert.ok(strike(next, { ...drive, cue: next.balls[0] }))
    for (const cue of [
      undefined,
      next.balls[1],
      { x: 0, y: 0 },
      { x: 500, y: radius },
      { x: 999, y: 123 },
      { x: NaN, y: 111 },
    ])
      assert.equal(strike(next, { ...drive, cue }), undefined)
  }
  assert.equal(rules(g, 11, [], true).hand, false)
  assert.equal(rules(g, 11, [11]).turn, 0)
})

test('清完己方球后独立打进黑八才获胜，提前、同杆或带白球落袋都输', () => {
  const g = { ...rack(), solids: 0, shots: 1 }
  assert.equal(rules(g, 8, [8]).winner, 1)
  assert.equal(rules(g, 1, [1, 2, 3, 4, 5, 6, 7, 8]).winner, 1)
  const clean = rules(g, 1, [1, 2, 3, 4, 5, 6, 7])
  assert.deepEqual(targets(clean), [8])
  assert.equal(rules(clean, 8, [8]).winner, 0)
  assert.equal(rules(clean, 8, [0, 8]).winner, 1)
  assert.equal(strike(rules(clean, 8, [8]), drive), undefined)
})

test('电脑能处理自由球、绕开遮挡并完整打完多种开局', () => {
  for (const angle of [0, -0.016, 0.012, Math.PI / 2]) {
    let g = rack()
    while (g.winner < 0 && g.shots < 90) {
      const s = run(g, g.shots ? suggest(g) : { ...drive, angle })
      g = settle(g, s)
      for (const b of g.balls)
        if (b) assert.ok(b.x >= radius && b.y >= radius && b.x <= 1000 - radius && b.y <= 500 - radius)
    }
    assert.ok(g.winner >= 0, '未能结束对局')
  }
})

test('房间拒绝伪造力度、方向和越权摆球，双方确认再战后负方开球', () => {
  const g = pool.empty()
  const people = [
    { id: 'a', name: '甲' },
    { id: 'b', name: '乙' },
  ]
  for (const p of people) pool.move(g, p, { action: 'sit' })
  for (const bad of [
    { angle: Infinity },
    { angle: 10 },
    { power: 0 },
    { power: 2 },
    { spin: 2 },
    { cue: { x: 40, y: 70 } },
  ]) {
    assert.throws(() => pool.move(g, people[0], { action: 'shoot', ...drive, ...bad }), /invalid move/)
    assert.equal(g.rev, 2)
  }
  while (g.phase === 'play' && g.rev < 100)
    pool.move(g, people[g.game.turn], { action: 'shoot', ...suggest(g.game) })
  assert.equal(g.phase, 'end')
  const loser = 1 - g.game.winner
  pool.move(g, people[1], { action: 'again' })
  assert.equal(g.phase, 'end')
  assert.throws(() => pool.move(g, people[1], { action: 'again' }))
  pool.move(g, people[0], { action: 'again' })
  assert.deepEqual(g.game, rack(loser))
  assert.equal(g.last, null)
})
