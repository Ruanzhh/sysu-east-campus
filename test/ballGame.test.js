import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ballMatch,
  ballStep,
  playKey as key,
  grounds,
  aimInfo,
  leaveBallMatch,
  reboundSpot,
} from '../src/ballGame.js'
import { playUntil, queueInput } from '../src/duelTimeline.js'

function start(sport, mode = 'practice') {
  const g = ballMatch(sport, mode)
  while (g.stage === 'intro') ballStep(g, [0, 0])
  return g
}
function frames(g, n, bits = 0, other = 0) {
  while (n-- > 0) ballStep(g, [bits, other])
}
function release(g, x, diff = 0, bits = 0) {
  const p = g.players[g.ball.owner]
  p.x = x
  const t = aimInfo(g, p).ideal + diff
  frames(g, Math.max(1, t - 1), bits | key.shoot)
  frames(g, 1, bits)
  return g.ball
}
function resolve(g) {
  for (let i = 0; i < 150 && g.stage === 'play' && g.ball.owner < 0; i++) frames(g, 1)
}
for (const sport of Object.keys(grounds)) {
  test(sport + ' · 传球切换到接应者，防守方切人，冲刺消耗体力', () => {
    const g = start(sport, 'versus')
    frames(g, 1, key.pass, key.pass)
    assert.deepEqual(g.active, [2, 3])
    assert.equal(g.ball.type, 'pass')
    resolve(g)
    assert.equal(g.ball.owner, 2)
    assert.equal(g.stats[0].passes, 1)
    frames(g, 15, key.sprint | key.right)
    assert.ok(g.players[2].energy < 1)
    const hand = g.players[2].hand
    frames(g, 1, key.skill | key.down)
    assert.equal(g.players[2].action, 'cut')
    assert.equal(g.players[2].hand, -hand)
  })
  test(sport + ' · 客户端补帧与裁判逐帧一致，序列化后仍可继续', () => {
    let g = ballMatch(sport)
    const state = { game: ballMatch(sport), held: [0, 0], edges: [0, 0], queue: [[], []] }
    let seed = 13
    for (let tick = 1; tick <= 2460; tick++) {
      const input = [0, 1].map((t) => {
        seed = (seed * 16807) % 2147483647
        return tick % 59 < 28 ? key.shoot | (t ? key.left : key.right) : seed & 0xff
      })
      for (const t of [0, 1]) queueInput(state, t, tick, input[t])
      ballStep(g, input)
      if (tick % 20 === 0) {
        playUntil(state, tick)
        assert.deepEqual(JSON.parse(JSON.stringify(state.game)), JSON.parse(JSON.stringify(g)))
        g = JSON.parse(JSON.stringify(g))
      }
    }
    leaveBallMatch(g, 0, '离开球场')
    assert.equal(g.winner, 1)
    assert.equal(g.stage, 'end')
  })
  test(sport + ' · 同分加时、金球胜负和比分冻结', () => {
    const g = start(sport)
    g.mode = 'versus'
    g.left = 1
    frames(g, 1)
    assert.equal(g.extra, true)
    release(g, g.hoop ? 5 : 10)
    resolve(g)
    assert.equal(g.stage, 'point')
    frames(g, 180)
    assert.equal(g.stage, 'end')
    assert.equal(g.winner, 0)
    const copy = JSON.stringify(g)
    frames(g, 40, key.shoot, key.shoot)
    assert.equal(JSON.stringify(g), copy)
  })
}
test('足球 · 指向两侧的弧线劲射、门将扑救和反击', () => {
  for (const bit of [key.up, key.down]) {
    const g = start('football')
    const b = release(g, 10, 0, bit)
    assert.equal(Math.sign(b.spin), bit === key.up ? -1 : 1)
    resolve(g)
    assert.equal(g.score[0], 1)
  }
  const g = start('football')
  g.mode = 'versus'
  release(g, 2)
  resolve(g)
  assert.equal(g.ball.owner, 5)
  frames(g, 37)
  assert.equal(g.ball.type, 'pass')
  assert.equal(g.offense, 1)
})
test('足球 · 横梁、门柱、过高偏出和底线内进球分开判断', () => {
  const c = grounds.football
  for (const [y, z, kind] of [
    [c.bar, 0, 'iron'],
    [0.5, c.goal, 'iron'],
    [3, 0, 'miss'],
    [0.94, 0.46, 'score'],
  ]) {
    const g = start('football')
    Object.assign(g.ball, { owner: -1, x: 16.92, z, y, vx: 27, vy: 0, vz: 0, type: 'shot', age: 20 })
    frames(g, 1)
    assert.equal(g.events.at(-1).type, kind)
    assert.equal(g.score[0], Number(kind === 'score'))
    if (kind !== 'score') assert.ok(g.ball.vx < 0)
  }
})
test('篮球 · 起投点决定分值，近筐上篮与冲刺扣篮，压哨球算分', () => {
  for (const [x, value, style] of [
    [5, 3, '三分'],
    [6.7, 2, '两分'],
    [10, 2, '上篮'],
    [11.3, 2, '扣篮'],
  ]) {
    const g = start('basketball')
    g.mode = 'versus'
    const b = release(g, x, 0, style === '扣篮' ? key.sprint : 0)
    assert.equal(b.style, style)
    g.left = 1
    frames(g, 1)
    assert.equal(g.stage, 'play')
    resolve(g)
    assert.equal(g.score[0], value)
    frames(g, 120)
    assert.equal(g.winner, 0)
  }
})
test('篮球 · 压哨扳平进入加时、仍落后时按总分结算', () => {
  for (const deficit of [3, 4]) {
    const g = start('basketball')
    g.mode = 'versus'
    g.score[1] = deficit
    release(g, 5)
    g.left = 1
    resolve(g)
    assert.deepEqual(g.score, [3, deficit])
    const copy = structuredClone(g)
    frames(g, 120)
    if (deficit === 3) {
      assert.equal(g.extra, true)
      assert.equal(g.stage, 'play')
      assert.equal(g.offense, 1)
    } else {
      assert.equal(g.winner, 1)
      leaveBallMatch(copy, 1, '离开球场')
      assert.equal(copy.winner, 1)
    }
  }
})
test('篮球 · 防守压缩绿区，偏晚打铁可抢前场篮板，超时换球', () => {
  const g = start('basketball')
  const a = g.players[0],
    d = g.players[1]
  const open = aimInfo(g, a)
  d.out = false
  d.x = a.x + 0.8
  d.z = a.z
  assert.ok(aimInfo(g, a).width < open.width * 0.8)
  d.out = true
  release(g, 5, 8)
  resolve(g)
  assert.ok(g.events.some((e) => e.type === 'iron'))
  assert.equal(g.score[0], 0)
  assert.equal(g.stats[0].boards, 1)
  g.mode = 'versus'
  g.clock = 1
  frames(g, 1)
  assert.equal(g.stage, 'reset')
  frames(g, 70)
  assert.equal(g.offense, 1)
})
test('篮球 · 进攻时限内出手，打铁后可抢板，前场篮板重新计时', () => {
  for (const offset of [-8, 8]) {
    const g = start('basketball')
    g.mode = 'versus'
    release(g, 5, offset)
    g.clock = 1
    for (let i = 0; i < 105 && g.ball.type === 'shot'; i++) frames(g, 1)
    assert.equal(g.clock, 16 * 60)
    if (offset > 0) {
      // A long release bounces off the far rim and then the glass.
      for (let i = 0; i < 18 && !g.ball.bank; i++) frames(g, 1)
      assert.equal(g.ball.bank, true)
    }
    const pos = reboundSpot(g.ball)
    assert.ok(pos && pos.x < grounds.basketball.rim)
    resolve(g)
    assert.equal(g.stage, 'play')
    assert.equal(g.stats[0].boards, 1)
    assert.equal(g.offense, 0)
    assert.equal(g.clock, 16 * 60)
    assert.equal(reboundSpot(g.ball), undefined)
  }
})
test('篮球 · 电脑阅读防守，空篮能扣，最后一攻落后三分时选择远投', () => {
  for (const late of [false, true]) {
    const g = start('basketball', 'cpu')
    g.offense = 1
    g.ball.owner = 1
    g.players[1].x = -5.3
    g.players[1].z = 0
    g.players[1].yaw = -Math.PI / 2
    if (late) {
      g.left = 8 * 60
      g.score[0] = 3
    }
    for (let i = 0; i < 170 && g.ball.type !== 'shot'; i++) frames(g, 1)
    assert.equal(g.ball.style, late ? '三分' : '扣篮')
  }
})
test('篮球 · 真实起跳封盖改变球路，贴防抢断有冷却', () => {
  const g = start('basketball', 'versus')
  const d = g.players[1],
    a = g.players[0]
  d.x = -2.22
  d.z = 0.04
  frames(g, 15, key.shoot, key.shoot)
  frames(g, 1)
  assert.equal(g.stats[1].blocks, 1)
  const u = start('basketball', 'versus')
  u.players[1].x = u.players[0].x + 0.92
  u.players[1].z = 0
  u.players[0].grace = 0
  frames(u, 7, 0, key.skill)
  assert.equal(u.offense, 1)
  assert.ok(u.players[1].cool > 0)
})
