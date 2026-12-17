import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { prediction } from '../src/duelTimeline.js'
import {
  matchState,
  fightStep,
  key as k,
  roundTicks,
  introTicks,
  edge,
  coach,
  forfeit,
} from '../src/duel.js'

function play(d = 0.8, practice = false) {
  const g = matchState(practice)
  const act = (n, p = 0, q = 0, press = 0) => {
    for (let j = 0; j < n; j++) fightStep(g, [p, q], j === 0 ? [press, 0] : undefined)
  }
  act(introTicks)
  const [a, b] = g.players
  a.x = -d / 2
  b.x = d / 2
  return { g, act, a, b }
}
test('600 毫秒往返仍逐帧响应，回包间的下、前、拳不会合并成一次按键', () => {
  const { g } = play(1.7)
  const create = (tick) => {
    const game = structuredClone(g)
    game.tick = tick
    return { game, held: [0, 0], edges: [0, 0], queue: [[], []], running: true, clock: tick }
  }
  const predict = prediction(0)
  const p = create(124)
  predict.receive(p, 0, 600)
  predict.advance(1)
  const initial = p.game.tick
  predict.input(k.down, k.down, 20)
  predict.input(0, 0, 70)
  predict.input(k.right, k.right, 100)
  predict.input(k.right | k.jab, k.jab, 160)
  predict.input(0, 0, 200)
  predict.advance(595)
  assert.ok(p.game.tick - initial >= 35)
  assert.equal(p.game.players[1].hp, 86)
  assert.ok(p.game.events.some((e) => e.move === 'rush' && e.kind === 'hit'))
  const cmd = predict.take(600)
  assert.deepEqual(
    cmd.changes.map((c) => c[1]),
    [8, 0, 2, 18, 0],
  )
  assert.equal(cmd.held, 0)
  assert.equal(predict.dirty, false)
  // A new input during the next request must survive a clock correction.
  predict.input(k.kick, k.kick, 1190)
  const corrected = create(180)
  predict.receive(corrected, 1200, 400)
  predict.advance(1210)
  assert.equal(corrected.game.players[0].move, 'kick')
  const after = predict.take(1210)
  assert.equal(after.changes.length, 1)
  assert.ok(after.changes[0][0] <= after.through + 1)
})

test('空挥不接连招，长按轻拳三段确认，收招前不能无条件取消', () => {
  const far = play(3)
  far.act(40, k.jab)
  assert.equal(far.b.hp, 100)
  assert.ok(far.g.events.every((e) => e.move === 'jab'))
  const t = play(1.04)
  t.act(49, k.jab)
  assert.deepEqual(
    t.g.events.filter((e) => e.kind === 'hit').map((e) => [e.move, e.combo]),
    [
      ['jab', 1],
      ['cross', 2],
      ['high', 3],
    ],
  )
  assert.equal(t.b.reaction, 'fall')
  const hp = t.b.hp
  t.act(23, k.jab)
  assert.equal(t.b.hp, hp)
  assert.ok(t.a.meter > 0 && t.b.meter > 0)
})
test('站立防中段，蹲防挡低扫，站防会被扫倒，翻滚有无敌期但仍会被摔', () => {
  for (const [button, defense, expected] of [
    [k.kick, k.right, 'block'],
    [k.down | k.high, k.down | k.right, 'block'],
    [k.down | k.high, k.right, 'fall'],
    [k.right | k.heavy, k.right, 'fall'],
    [k.right | k.heavy, k.left | k.roll, 'fall'],
  ]) {
    const t = play(0.64)
    t.act(14, button, defense)
    assert.equal(t.b.reaction, expected, [button, defense].join('/'))
    assert.equal(t.b.hp === 100, expected === 'block')
  }
  const close = play(0.85)
  close.act(40, k.right, k.left)
  assert.ok(Math.abs(close.a.x - close.b.x) >= 0.74)
  close.act(6, k.right | k.heavy, k.right)
  assert.equal(close.b.reaction, 'fall')
  const low = play(0.8)
  low.act(12, k.down | k.kick, k.down | k.right)
  assert.equal(low.b.reaction, 'block')
  assert.equal(low.b.crouch, true)
  const t = play(0.8)
  t.act(36, k.kick, k.roll | k.left)
  assert.equal(t.b.hp, 100)
  assert.ok(t.b.x < t.a.x && t.b.face === 1)
  const cross = play(1.18)
  cross.act(25, k.roll | k.right)
  cross.act(10, k.jab)
  assert.equal(cross.a.face, -1)
  assert.equal(cross.b.hp, 94, '翻滚换边后缓存的轻拳要打向对手')
})
test('墙边翻滚换位，两人一度重合时左右席位应保持对称', () => {
  for (const side of [1, -1]) {
    const t = play()
    const [attacker, defender] = side > 0 ? [t.a, t.b] : [t.b, t.a]
    attacker.x = side * (edge - 1.8)
    defender.x = side * (edge - 0.9)
    const toward = side > 0 ? k.right : k.left
    const act = (n, buttons) => (side > 0 ? t.act(n, buttons, toward) : t.act(n, toward, buttons))
    act(1, toward | k.roll)
    act(25, 0)
    act(10, k.jab)
    assert.equal(attacker.face, -side)
    assert.equal(defender.hp, 94)
    assert.ok((attacker.x - defender.x) * side > 0.74)
  }
})

test('对空、跳踢破蹲防、蹲下避开直拳，出拳与受击双方同帧可相杀', () => {
  const t = play(0.83)
  t.act(19, k.up, k.down | k.right)
  t.act(11, k.kick, k.down | k.right)
  assert.equal(t.b.hp, 100) // The kick is still above the crouching opponent.
  t.act(9, 0, k.down | k.right)
  assert.ok(t.b.hp < 100)
  const a = play(0.72)
  a.act(11, 0, k.up)
  a.act(9, k.down | k.heavy)
  assert.equal(a.b.reaction, 'fall')
  const c = play(0.94)
  c.act(11, k.jab, k.down)
  assert.equal(c.b.hp, 100)
  const u = play()
  u.act(6, k.jab, k.jab)
  assert.equal(u.a.hp, u.b.hp)
  assert.equal(u.a.hp, 94)
})
test('朝向改变后指令跟随，点按不丢失，满气才能打出三段绝招', () => {
  for (const side of [1, -1]) {
    const t = play(1.9)
    t.a.x *= side
    t.b.x *= side
    t.act(3, k.down)
    t.act(1, side > 0 ? k.right : k.left, 0, k.jab)
    assert.equal(t.a.move, 'rush')
    t.act(15)
    assert.ok(t.b.hp < 100)
  }
  const t = play(1.3)
  t.act(2, k.super)
  assert.equal(t.a.move, '')
  t.a.meter = 100
  t.act(69, 0, 0, k.super)
  assert.equal(t.a.meter, 0)
  assert.ok(t.b.hp < 75)
  assert.deepEqual(
    t.g.events.filter((e) => e.kind === 'hit').map((e) => e.combo),
    [1, 2, 3],
  )
  assert.equal(t.b.reaction, 'fall')
})
test('防御力耗尽会破防，防守绝招受少量伤害，投技不能空抓', () => {
  const t = play(0.75)
  t.b.guard = 8
  t.act(10, k.kick, k.right)
  assert.equal(t.b.reaction, 'break')
  const u = play(0.7)
  u.a.meter = 100
  u.act(22, k.super, k.right)
  assert.equal(u.b.hp, 98)
  const z = play(0.7)
  z.act(7, k.right | k.heavy, k.up)
  assert.equal(z.b.hp, 100)
})
test('60 秒超时按体力裁定，平局加赛，两胜终局，下一回合恢复血量', () => {
  const t = play()
  t.act(roundTicks)
  assert.equal(t.g.reason, '平局')
  assert.equal(t.g.winner, -1)
  t.act(196)
  assert.equal(t.g.round, 1)
  for (let i = 1; i <= 2; i++) {
    t.g.players[1].hp = 9
    t.g.remain = 1
    t.act(1)
    assert.equal(t.g.reason, '时间到')
    assert.equal(t.g.wins[0], i)
    if (i === 2) {
      const leaving = structuredClone(t.g)
      forfeit(leaving, 0)
      assert.deepEqual(leaving.wins, [2, 0])
      assert.equal(leaving.winner, 0)
      assert.equal(leaving.reason, '时间到')
      assert.equal(leaving.stage, 'end')
    }
    t.act(196)
    if (i === 1) assert.equal(t.g.players[1].hp, 100)
  }
  assert.equal(t.g.stage, 'end')
  const snapshot = JSON.stringify(t.g)
  forfeit(t.g, 0)
  t.act(1, k.jab)
  assert.equal(JSON.stringify(t.g), snapshot)
})
test('练习对手能原地站防、蹲防，进阶陪练会识别反复的高位直拳', () => {
  const t = play(1, true)
  t.act(36, 0, k.right)
  assert.equal(t.b.x, 0.5)
  assert.equal(t.b.blocking, true)
  t.act(1, k.jab)
  const bot = coach(true, () => 0.5)
  assert.equal(bot(t.g), k.down | k.high)
  t.act(31, 0, k.down | k.right)
  assert.equal(t.b.hp, 100)
  t.act(18, k.down | k.high, k.right)
  assert.ok(t.b.hp < 100)
})
test('陪练与玩家共用规则，序列化续算不会改变结果，边界和体力始终有效', () => {
  const c1 = coach(true),
    c2 = coach()
  let g = matchState(),
    replay = structuredClone(g)
  for (let i = 0; i < 6000; i++) {
    const inputs = [c1(g), c2(g)]
    fightStep(g, inputs)
    fightStep(replay, inputs)
    for (const p of g.players) {
      assert.ok(
        Math.abs(p.x) <= edge + 0.001 &&
          p.y >= 0 &&
          p.hp >= 0 &&
          p.hp <= 100 &&
          p.meter >= 0 &&
          p.meter <= 100,
      )
    }
    if (i % 53 === 0) replay = JSON.parse(JSON.stringify(replay))
  }
  assert.deepEqual(replay, g)
})
