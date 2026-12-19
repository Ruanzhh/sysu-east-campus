import test from 'node:test'
import assert from 'node:assert/strict'
import {
  asset,
  board,
  cards,
  deck,
  basicRent,
  rent,
  rentParts,
  current,
  value,
  rank,
  buildCost,
  owned,
} from '../src/catalog.js'
import { fresh, Game, offer, options, resumable, passStart, bail } from '../src/engine.js'
import { decide } from '../src/opponent.js'

const fixture = (count = 3) => {
  const s = fresh({ count, days: 30, seed: 123456 })
  s.tiles.forEach((t) => (t.god = null))
  s.order = s.players.map((a) => a.id)
  const [p, q, r] = s.players,
    events = []
  const g = new Game(s, (e) => events.push(e))
  const own = (i, owner = 1, level = 1) => Object.assign(s.tiles[i], { owner, level })
  const act = (type, fields = {}) => g.run({ type, ...fields })
  const card = (key, target = null) => {
    if (!p.hand.includes(key)) p.hand.push(key)
    act('card', { key, target })
  }
  const take = (id = 0) => {
    s.cursor = id
    s.phase = 'roll'
    s.prompt = null
    s.used = null
  }
  return { s, p, q, r, g, own, act, card, take, events }
}
test('开局席位、身份、初始手牌及序列化', () => {
  assert.equal(board.length, 40)
  assert.equal(deck.length, 17)
  for (let k = 0; k < 200; k++) {
    const s = fresh({ count: 2 + (k % 7), avatar: k % 8, days: k % 2 ? 12 : 30, seed: k })
    assert(resumable(s))
    assert(resumable(JSON.parse(JSON.stringify(s))))
    assert.equal(new Set(s.players.map((a) => a.face)).size, s.players.length)
    assert.equal(s.players[0].face, k % 8)
    for (const a of s.players) {
      assert.equal(a.hand.length, 3)
      assert.ok(a.hand.every((k) => !['pick', 'rocket', 'cone'].includes(k)))
      assert.equal(a.cash, 4200)
    }
  }
  assert.throws(() => fresh({ avatar: '2' }))
  assert.throws(() => fresh({ count: 9 }))
})
test('连锁只统计同组同主，费用守恒，价格不改变基础估值', () => {
  const { g, s, p, q, own, card, take } = fixture()
  for (const n of [25, 26, 27]) own(n)
  assert.deepEqual(
    [25, 26, 27].map((i) => basicRent(s, i)),
    [80, 100, 120]
  )
  assert.deepEqual(rentParts(s, 26), [
    [26, 100],
    [25, 40],
    [27, 60],
  ])
  assert.equal(rent(s, 26), 200)
  const before = asset(s, q),
    group = board[26].group
  card('up', group)
  assert.equal(rent(s, 26), 300)
  assert.equal(buildCost(s, 26), 360)
  assert.equal(asset(s, q), before)
  take()
  p.hand = ['up', 'down']
  assert(!options(s, 'up').includes(group))
  card('down', group)
  assert.equal(rent(s, 26), 200)
  take()
  own(25, 2)
  assert.equal(rent(s, 26), 160)
  own(27, 2)
  assert.equal(rent(s, 26), 100)
  own(25)
  own(27)
  p.pos = 22
  card('pick', 4)
  assert.equal(p.pos, 26)
  assert.equal(p.cash, 4000)
  assert.equal(q.cash, 4400)
  assert.equal(p.stats.paid, q.stats.rent)
  assert.equal(p.stats.paid, 200)
  const line = s.log.find((l) => l.bill)
  assert.equal(line.other, q.id)
  assert.equal(line.bill, '格致园 100 ＋ 明德园 半租 40 ＋ 第三食堂 半租 60')
})
test('价格效果只保留三天，可反向抵消。喜神赠层、投资和租金预览一致', () => {
  const { g, s, p, act, card, take } = fixture()
  card('down', 0)
  p.pos = 1
  p.god = 1
  p.grace = 3
  g.land(false)
  assert.equal(s.phase, 'buy')
  const bid = offer(s, p, 2)
  assert.equal(bid.level, 3)
  assert.equal(bid.cost, 448)
  act('buy', { n: 2 })
  assert.equal(p.cash, 4200 - 448)
  assert.equal(value(s, 1), 1232)
  assert.equal(s.tiles[1].level, 3)
  assert.equal(rent(s, 1), 448)
  while (s.day < 3) g.finish()
  assert.equal(rent(s, 1), 448)
  while (s.day < 4) g.finish()
  assert.equal(rent(s, 1), 896)
  take()
  g.land(false)
  assert.equal(offer(s, p, 2), null)
  act('buy', { n: 1 })
  assert.equal(s.tiles[1].level, 4)
  take()
  g.land(false)
  assert.notEqual(s.phase, 'buy')
})
test('海岛的持有数量独立计费，不加楼', () => {
  const { s, own, p, g, act, take } = fixture()
  own(8)
  assert.equal(rent(s, 8), 160)
  own(19)
  assert.equal(rent(s, 8), 360)
  own(35)
  assert.equal(rent(s, 35), 720)
  own(8, 0)
  p.pos = 8
  g.land(false)
  assert.equal(s.phase, 'roll')
  assert.equal(offer(s, p, 2), null)
  take()
  own(8, -1, 0)
  g.land(false)
  assert.throws(() => act('buy', { n: 2 }))
  act('buy', { n: 1 })
  assert.equal(s.tiles[8].owner, 0)
})
test('道具店出发，路障改写落点，清障可到银行，手牌每回合限一次', () => {
  const { g, s, own, p, card, take, act } = fixture()
  p.hand = ['cone', 'bot']
  p.pos = 22
  own(25)
  own(26)
  own(27)
  card('cone', 26)
  assert.throws(() => act('card', { key: 'bot' }))
  g.roll(1, 6)
  assert.equal(p.pos, 26)
  assert.equal(p.cash, 4000)
  assert.equal(s.tiles[26].trap, null)
  take()
  p.pos = 22
  s.tiles[26].trap = 'cone'
  s.tiles[30].god = 4
  s.tiles[31].god = 3
  card('bot')
  assert.equal(s.tiles[26].trap, null)
  assert.equal(s.tiles[30].god, null)
  assert.equal(s.tiles[31].god, 3)
  g.roll(1, 6)
  assert.equal(p.pos, 28)
  assert.equal(p.cash, 4600)
})
test('北门经过与停留奖励，反向走路，飞行落点不结算沿途', () => {
  const { g, s, p, card, take, act } = fixture()
  p.pos = 38
  card('pick', 2)
  assert.equal(p.cash, 4200 + 2 * passStart)
  assert.equal(p.stats.laps, 1)
  take()
  p.pos = 1
  card('back', 0)
  g.roll(1, 2)
  assert.equal(p.pos, 39)
  assert.equal(p.cash, 4200 + 3 * passStart)
  assert.equal(s.phase, 'market')
  act('pass')
  take()
  p.pos = 30
  g.land(false)
  assert.throws(() => act('fly', { n: 30 }))
  s.tiles[31].trap = 'mine'
  act('fly', { n: 1 })
  assert.equal(p.pos, 1)
  assert.equal(s.phase, 'buy')
  assert.equal(p.stats.laps, 2)
  assert.equal(s.tiles[31].trap, 'mine')
  assert.equal(p.cash, 4200 + 3 * passStart)
})
test('保护星最后一步可以免租、免炸、免入监，走到第 25 步恢复普通结算', () => {
  const { s, p, card, g, take, own } = fixture()
  card('star')
  assert.equal(p.star, 24)
  own(1, 1, 4)
  s.tiles[1].trap = 'mine'
  p.star = 1
  g.roll(1, 1)
  assert.equal(p.pos, 1)
  assert.equal(p.star, 0)
  assert.equal(p.cash, 4200)
  assert.equal(p.rest, 0)
  take()
  p.pos = 0
  g.roll(1, 1)
  assert.equal(p.cash, 4200 - rent(s, 1))
  take()
  p.pos = 9
  p.star = 1
  g.roll(1, 1)
  assert.equal(p.jail, 0)
  take()
  p.pos = 9
  g.roll(1, 1)
  assert.equal(p.jail, 2)
})
test('松发地雷送到最近岛屿，并确实停留两次行动', () => {
  const { g, s, p, card, events } = fixture()
  p.pos = 15
  card('mine', 17)
  g.roll(1, 6)
  assert.equal(p.pos, 19)
  assert.equal(p.rest, 2)
  for (let i = 0; i < 10 && current(s) !== p; i++) g.finish()
  assert.equal(s.day, 4)
  assert.equal(p.rest, 0)
  assert.equal(events.filter((e) => e.type === 'skip').length, 2)
})
test('C4 拾取格不减计时，碰到他人传递，累计再走 20 步才引爆', () => {
  const { s, p, q, g, card, events } = fixture()
  p.pos = 21
  q.pos = 23
  card('c4', 22)
  g.roll(1, 3)
  assert.equal(q.bomb, 19)
  assert.equal(p.bomb, 0)
  assert.equal(current(s), q)
  p.pos = 12
  s.players[2].pos = 11
  for (let i = 1; i <= 18; i++) {
    q.pos = (q.pos + 1) % 40
    g.enter(false, false, true)
  }
  assert.equal(q.bomb, 1)
  assert.equal(q.rest, 0)
  q.pos = 2
  g.enter(true, false, true)
  assert.equal(q.rest, 2)
  assert.equal(q.bomb, 0)
  assert.equal(q.pos, 8)
  assert.equal(events.filter((e) => e.type === 'blast').length, 1)
})
test('飞驰、慢行和冰冻按行动生效', () => {
  const { s, g, p, q, card, act, take, events } = fixture()
  card('car')
  assert.equal(events.find((e) => e.type === 'dice').dice.length, 3)
  take()
  p.pos = 0
  card('slow', 0)
  for (let day = 0; day < 3; day++) {
    if (day) take()
    p.hand = ['car', 'pick']
    assert.deepEqual(options(s, 'car'), [])
    assert.deepEqual(options(s, 'pick'), [])
    act('roll', { n: 2 })
    assert.equal(p.pos, day + 1)
    if (s.phase === 'buy') act('pass')
  }
  assert.equal(p.slow, 0)
  take()
  card('ice', 1)
  assert.equal(q.ice, 1)
  g.finish()
  assert.equal(current(s).id, 2)
  assert.equal(q.ice, 0)
})
test('破坏、火箭弹、神仙光顾处理所有权、楼层上限与同格多人', () => {
  const { s, p, q, r, own, card, take } = fixture()
  own(2, 1, 3)
  own(11, 0, 2)
  card('break')
  assert.equal(s.tiles[2].level, 0)
  assert.equal(s.tiles[2].owner, -1)
  take()
  p.pos = 10
  own(12, 2, 4)
  own(13, 1)
  card('rise')
  assert.deepEqual(
    s.tiles.slice(11, 14).map((t) => t.level),
    [3, 4, 2]
  )
  q.pos = r.pos = 13
  r.star = 2
  take()
  card('rocket', 13)
  assert.equal(s.tiles[13].level, 1)
  assert.equal(q.rest, 1)
  assert.equal(q.pos, 8)
  assert.equal(r.rest, 0)
  assert.equal(r.pos, 13)
})
test('神偷尊重手牌上限，溢出补给折现，送神能解瘟鬼', () => {
  const { s, g, p, q, take, card } = fixture()
  p.hand = ['steal', 'car', 'cone', 'bot', 'ice', 'pick']
  q.hand = ['mine', 'slow']
  card('steal', 1)
  assert.equal(p.hand.length, 6)
  assert.equal(q.hand.length, 1)
  g.draw(p, 1)
  assert.equal(p.hand.length, 6)
  assert.equal(p.cash, 4300)
  g.attach(p, 4, false)
  assert.equal(p.hand.length, 5)
  assert.equal(p.god, 4)
  take()
  p.pos = 11
  assert.equal(offer(s, p), null)
  card('free', 0)
  assert.equal(p.god, null)
  assert(offer(s, p).ok)
})
test('八位神仙逐项检查，附身魔王再次遇到魔王时同一栋楼只扣一层', () => {
  for (let god = 0; god < 8; god++) {
    const { s, p, g, own, take } = fixture()
    own(1, 1, 2)
    s.tiles[1].god = god
    if (god === 6) {
      p.god = 6
      p.grace = 2
    }
    g.roll(1, 1)
    if (god === 0) assert.equal(p.cash, 5088)
    if (god === 1) assert.equal(p.hand.length, 4)
    if (god === 2) assert.equal(s.tiles[1].owner, 0)
    if (god === 3) assert.equal(s.tiles[1].level, 3)
    if (god === 4) assert.equal(p.hand.length, 2)
    // 图书馆从北门倒数到风铃岛只要 6 步，正向到木棉岛需要 7 步。
    if (god === 5) {
      assert.equal(p.pos, 35)
      assert.equal(p.rest, 1)
      assert.equal(p.god, null)
    }
    if (god === 6) assert.equal(s.tiles[1].level, 1)
    if (god === 7) {
      take()
      p.pos = 4
      g.land(false)
      assert.equal(p.hand.length, 5)
    }
  }
})
test('入狱后保释、掷出同点和等待期满均可恢复行动', () => {
  const { g, s, p, act, take } = fixture()
  const jail = () => {
    take()
    p.pos = 10
    p.jail = 2
    s.phase = 'jail'
  }
  jail()
  act('bail')
  assert.equal(p.cash, 4200 - bail)
  assert.equal(p.jail, 0)
  jail()
  s.rng = 1
  act('pair')
  assert.equal(p.jail, 0)
  assert.equal(current(s), p)
  jail()
  for (let k = 2; k > 0; k--) {
    s.rng = 123456
    act('pair')
    assert.equal(p.jail, k - 1)
    for (let i = 0; i < 4 && current(s) !== p; i++) g.finish()
  }
  assert.equal(s.phase, 'roll')
})
test('交易所买卖、彩票去重、平分与滚存', () => {
  const { s, g, p, q, take, act } = fixture()
  p.pos = 39
  g.land(false)
  act('market', { target: 2, n: 2 })
  assert.equal(p.shares[2], 2)
  assert.equal(asset(s, p), 4200)
  take()
  s.market[2] = 260
  g.land(false)
  assert.throws(() => act('market', { target: 2, n: -3 }))
  act('market', { target: 2, n: -2 })
  assert.equal(p.cash, 4280)
  assert.equal(p.shares[2], 0)
  take()
  p.pos = 18
  g.land(false)
  assert.throws(() => act('lotto', { numbers: [1, 1] }))
  act('lotto', { numbers: [1] })
  q.pos = 18
  g.land(false)
  act('lotto', { numbers: [1] })
  assert.equal(s.pot, 1388 + 176)
  s.rng = 1
  g.drawLotto()
  assert.equal(s.lastDraw.num, 1)
  assert.equal(p.stats.won, 782)
  assert.equal(q.stats.won, 782)
  assert.equal(s.tickets.length, 0)
  g.drawLotto()
  assert.equal(s.pot, 1588)
})
test('商店、测验、占卜和小游戏从待选阶段恢复', () => {
  const { s, p, g, take, act } = fixture()
  p.pos = 22
  g.land(false)
  const first = s.prompt[0]
  act('shop', { key: first })
  assert.equal(p.cash, 4200 - cards[first].price)
  for (const [i, phase, n] of [
    [14, 'quiz', 1],
    [34, 'oracle', -1],
    [20, 'arcade', 12],
    [30, 'fly', 28],
    [18, 'lotto', 0],
    [39, 'market', 0],
  ]) {
    take()
    p.pos = i
    g.land(false)
    assert.equal(s.phase, phase)
    const copy = JSON.parse(JSON.stringify(s))
    assert(resumable(copy))
    const cmd = n ? { type: phase, n } : { type: 'pass' }
    new Game(copy).run(cmd)
    g.run(cmd)
    assert.deepEqual(copy, s)
  }
})
test('破产不产生负款，释放所有地产，只剩一人提前结束，同分者并列', () => {
  const { s, p, q, g, own, take } = fixture()
  p.cash = 27
  own(1, 1, 4)
  own(19, 0)
  own(25, 0)
  g.roll(1, 1)
  assert.equal(p.cash, 0)
  assert.equal(q.cash, 4227)
  assert.equal(p.out, true)
  assert.deepEqual(owned(s, 0), [])
  assert.equal(rank(s).at(-1), p)
  assert.match(s.log.find((l) => l.bill).bill, /余额不足/)
  take(1)
  q.cash = 30
  own(2, 2)
  q.pos = 1
  g.roll(1, 1)
  assert.equal(s.phase, 'end')
  assert.deepEqual(s.champions, [2])
  assert.deepEqual(
    rank(s).map((a) => a.id),
    [2, 1, 0]
  )
  assert(!resumable(s))
  const t = fixture(2)
  t.g.end()
  assert.deepEqual(t.s.champions, [0, 1])
})
test('损坏的存档和错误动作不能进入新回合', () => {
  const { s, g } = fixture()
  assert.ok(resumable(s))
  for (const change of [
    (x) => x.order.fill(0),
    (x) => (x.players[0].pos = 40),
    (x) => (x.tiles[0].owner = 9),
    (x) => (x.players[1].hand = ['bad']),
    (x) => (x.phase = 'old'),
    (x) => (x.log = [{}]),
    (x) => (x.rng = 0),
    (x) => (x.players[0].stats.cards = 'hello'),
  ]) {
    const t = structuredClone(s)
    change(t)
    assert(!resumable(t))
  }
  for (const invalid of [null, [], {}, undefined, 2, false]) assert(!resumable(invalid))
  const old = structuredClone(s)
  for (const act of [
    { type: 'roll', n: 3 },
    { type: 'fly', n: -1 },
    { type: 'buy', n: 99 },
    { type: 'card', key: 'missing' },
  ])
    assert.throws(() => g.run(act))
  assert.deepEqual(s, old)
})
test('相同随机种子、不同播放方式和重复读档都得到完全相同的完整对局', () => {
  const a = fresh({ count: 8, seed: 567890, level: 2 })
  let b = structuredClone(a),
    steps = 0
  while (a.phase !== 'end') {
    assert(++steps < 1500)
    assert(resumable(b))
    const x = decide(a),
      y = decide(b)
    assert.deepEqual(x, y)
    new Game(a).run(x)
    new Game(b, () => {}).run(y)
    b = JSON.parse(JSON.stringify(b))
  }
  assert.deepEqual(a, b)
})
