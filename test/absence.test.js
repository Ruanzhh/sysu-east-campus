import { dangerCue } from '../src/nightDanger.js'
import {
  firstInspection,
  preferUnseen,
  trackPlayer,
  indoorPace,
  corridorClear,
  onNightStairs,
  escapeBatch,
  reduceEncounter,
  watcherThreat,
  watcherAttack,
  impostorReveal,
} from '../src/nightRules.js'
import { cueAt, whisperLocation } from '../src/absence/guidance.js'
import { durations } from '../src/absence/chapters.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance } from '../online/absence.js'
import {
  clueSpots,
  nearestClue,
  lampRack,
  sidePoint,
  sites,
  step,
  setTeamTask,
  taskOptions,
  introState,
  storyRoute,
  taskProtected,
} from '../src/absence/story.js'
import { broadcast, inventory, password, switches, beatMs, lit } from '../src/absence/tasks.js'
test('红字保留建筑、楼层和房号，隐藏任务和设备名称', () => {
  assert.equal(whisperLocation('公教楼 A 栋 1F · 合上电闸'), '公教楼 A 栋 1F')
  assert.equal(whisperLocation('图书馆外 · 借书证'), '图书馆外')
  assert.equal(whisperLocation('超算中心 2F · 电箱2'), '超算中心 2F')
  assert.equal(whisperLocation('心理学系 1F · 观察点 1'), '心理学系 1F')
  for (const name of ['至善园 4 号 · 3楼 318', '公教楼 A 栋 1F · A105', '图书馆 2F · 阅览区'])
    assert.equal(whisperLocation(name), name)
})
function team(n, seed) {
  const s = introState()
  const people = Array.from({ length: n }, (_, seat) => ({
    seat,
    pose: [0, 0, 0, 0, 0],
    present: true,
    health: 100,
  }))
  s.cast = people.map(({ seat }) => ({ seat }))
  const move = (i, p) => (people[i].pose = [p.x, p.z, 0, 0, 0, p.level])
  const act = (now, i = 0, op, value, item) =>
    advance(s, seed, people, people[i], now, {
      stage: s.stage,
      taskVersion: s.taskVersion,
      op,
      value,
      item,
    })
  const watched = []
  function finish(t) {
    const memory = s.memories?.[0]
    if (memory && !watched.includes(memory.id)) {
      watched.push(memory.id)
      assert.equal(memory.end - memory.start, durations[memory.id] * 1000)
      act(++t, 0, 'skip', memory.start)
      return t
    }
    act(++t, s.reading.owner, 'read', s.readAt, s.queue[0])
    if (s.film) {
      assert.equal(s.film.start, t)
      watched.push(s.film.id)
      assert.equal(s.until - t, durations[s.film.id] * 1000)
      t = s.until
      act(t)
    } else if (s.until) {
      assert.equal(s.until, t + 1000)
      t = s.until
      act(t)
      assert.ok(!s.film)
    }
    return t
  }
  return { s, people, act, move, finish, watched }
}
test('三张车票与五篇日记及实物线索按顺序开放，独自调查、拒绝跳关、回程', () => {
  const seed = 1003
  const { s, move, act, finish, watched } = team(1, seed)
  let t = 22001
  act(t)
  act(t, 0, 'jump', 11)
  assert.equal(s.stage, 0)
  move(0, sidePoint(seed, 2))
  act(t, 0, 'side', 2)
  assert.equal(s.pages.length, 0)
  for (let n = 0; n < 6; n++) {
    move(0, sidePoint(seed, n))
    act(++t, 0, 'side', n)
    const len = s.pages.length
    act(++t, 0, 'side', n)
    assert.equal(s.pages.length, len)
    if (s.queue?.length) {
      act((t += 60000))
      assert.equal(s.side, n)
    }
    t = finish(t)
    while (s.side === n) {
      const { x, z, level } = sidePoint(seed, n)
      const { id } = nearestClue(clueSpots(s, seed), [x, z, 0, 0, 0, level])
      act(++t, 0, 'side', n, id)
      if (typeof id === 'number') assert.equal(s.memories[0].start, t)
      else assert.deepEqual(s.queue, [id])
      t = finish(t)
    }
    assert.equal(s.side, n + 1)
  }
  assert.deepEqual(
    new Set(s.pages),
    new Set(['water', 1, 'library', 2, 'card', 3, 'meal', 5, 'tile', 6]),
  )
  for (let i = 0; i < 4; i++) {
    const [p] = sites(s, seed)
    move(0, p)
    if (i) {
      act(++t, 0, 'take')
      assert.equal(s.mode, 'task')
      act(++t, 0, 'join')
      const c = s.team
      if (c.kind === 'count') act(++t, 0, 'answer', inventory(seed))
      else if (c.kind === 'radio') {
        act(++t, 0, 'start')
        t = c.start + beatMs * 5
        act(++t, 0, 'answer', broadcast(c))
      } else {
        const fixed = password(c, t)
        act(++t, 0, 'leave')
        move(0, c.destination)
        t += 92000
        act(++t, 0, 'join')
        act(++t, 0, 'answer', fixed)
      }
      assert.equal(s.mode, 'loot')
    }
    act(++t, 0, 'take')
    assert.equal(s.until, undefined)
    if (i) {
      t = finish(t)
      assert.equal(s.stage, i)
      act(++t, 0, 'take', undefined, 'rumor' + (i + 1))
    }
    t = finish(t)
    assert.equal(s.stage, i + 1)
  }
  assert.deepEqual(watched, [8, 9, 10, 11, 12, 5, 6, 7])
  assert.equal(s.mode, 'vote')
  act(t + 3600, 0, 'vote', 1)
  move(0, sites(s, seed)[0])
  act(t + 4100, 0, 'exit')
  assert.ok(!s.hidden)
  act(t + 13600, 0, 'exit')
  assert.equal(s.hidden, 1)
})
for (const n of [2, 4, 6]) {
  test(n + ' 人广播由首位参与者控制，共享五位分组与进度', () => {
    const { s, move, act } = team(n, 1003)
    const seats = Array.from({ length: n }, (_, i) => i)
    step(s, 1003, 1, seats, 100)
    setTeamTask(s, 'radio', seats, 100, 1003)
    const c = s.team
    for (const seat of seats.toReversed()) {
      move(seat, s.spots[0])
      act(200, seat, 'join')
    }
    const host = n - 1
    act(300, 0, 'start')
    assert.equal(c.start, undefined)
    act(400, host, 'start')
    const answer = broadcast(c)
    assert.equal(answer.length, n * 5)
    assert.match(answer, /^[1-5]+$/)
    const end = c.start + beatMs * answer.length
    act(end - 1, host, 'answer', answer)
    act(end, 0, 'answer', answer)
    assert.equal(s.mode, 'task')
    act(end + 1, host, 'progress', 4)
    assert.equal(c.progress, 4)
    act(end + 2, host, 'answer', answer)
    assert.equal(s.mode, 'loot')
  })
  test(n + ' 人同去 A101，按住及松开后两秒内接通电路', () => {
    const { s, move, act } = team(n, 1003)
    const seats = Array.from({ length: n }, (_, i) => i)
    step(s, 1003, 2, seats, 0)
    assert.equal(s.spots.length, 1)
    assert.equal(s.spots[0].room, 'A101')
    const c = s.team
    assert.equal(new Set(c.rooms).size, n)
    c.rooms.forEach((room, i) => {
      move(
        i,
        switches.find((p) => p.room === room),
      )
      act(100, i, 'join')
    })
    act(200, 0, 'hold')
    act(300, 0, 'release')
    assert.ok(lit(c, 'A101', 2299))
    assert.ok(!lit(c, 'A101', 2300))
    for (let i = 1; i < n; i++) act(2400 + i, i, 'hold')
    assert.equal(s.mode, 'task')
    act(2600, 0, 'hold')
    assert.equal(taskProtected(s, 12599), true)
    assert.equal(taskProtected(s, 12600), false)
    assert.equal(s.mode, 'loot')
    assert.equal(s.spots.length, n)
    act(2700, 0, 'take')
    act(2750, 1, 'take')
    assert.equal(s.pages.length, 1)
  })
}
test('密钥每30秒轮换，过期和发送端离线均不能通过', () => {
  const { s, move, act } = team(2, 1003)
  step(s, 1003, 3, [0, 1], 0)
  const c = s.team
  move(0, s.spots[0])
  act(5, 0, 'join')
  move(1, c.destination)
  act(6, 1, 'join')
  const old = password(c, 30004),
    next = password(c, 30005)
  assert.notEqual(old, next)
  act(30005, 1, 'answer', old)
  assert.equal(c.error, '密钥无效')
  act(30100, 0, 'leave')
  act(30200, 1, 'answer', next)
  assert.equal(c.error, '发送端离线')
  act(30300, 0, 'join')
  act(30400, 1, 'answer', next)
  assert.equal(s.mode, 'loot')
  assert.equal(s.spots[0].room, c.destination.room)
  assert.equal(s.protectedUntil, 40400)
  act(40399,0,'inspect')
  assert.equal(s.call,undefined)
  act(40400,1,'inspect')
  assert.equal(s.call.seat,1)
})
test('协作掉线后切回清点，未达成一致不开始追逐', () => {
  const { s, people, act, move } = team(2, 1001)
  step(s, 1001, 2, [0, 1], 1)
  people[1].eliminated = 1
  act(1000)
  assert.equal(s.team.kind, 'count')
  people[1].eliminated = 0
  people[0].nickname = 'administer'
  act(1100, 0, 'jump', 11)
  act(6000, 0, 'vote', 0)
  act(6100, 1, 'vote', 1)
  assert.equal(s.mode, 'vote')
  act(6200, 1, 'vote', 0)
  assert.equal(s.back, false)
  move(0, storyRoute(1001)[4])
  act(16199, 0, 'exit')
  assert.deepEqual(s.boarded, [])
  act(16200, 0, 'exit')
  assert.deepEqual(s.boarded, [0])
})

test('开场跳过需每位在场玩家同意，重复点击不能代替队友', () => {
  const { s, act } = team(2, 1003)
  act(500, 0, 'skip')
  act(600, 0, 'skip')
  assert.equal(s.mode, 'intro')
  act(900, 1, 'skip')
  assert.equal(s.mode, 'task')
  assert.equal(s.stage, 0)
})

test('热水卡靠近花瓶即可拾取，无需对准朝向', () => {
  const { s, people, act } = team(1, 1003)
  const { x, z, level } = sidePoint(1003, 0)
  act(23000)
  people[0].pose = [x, z - 1.6, 0, 0, 0, level]
  act(23100, 0, 'side', 0)
  people[0].pose = [x, z - 1, Math.PI, 0, 0, level]
  assert.deepEqual(s.pages, [])
  act(23200, 0, 'side', 0)
  assert.deepEqual(s.pages, ['water'])
})

test('日记覆盖同楼不同层，远处队友可独立补看一次，校园卡不重播', () => {
  const seed = 1003
  const { s, act, move } = team(4, seed)
  act(22001)
  s.side = 2
  const point = sidePoint(seed, 2)
  move(0, point)
  move(1, { ...point, x: point.x + 3 })
  move(2, { ...point, level: point.level - 4 })
  move(3, lampRack)
  act(23000, 0, 'side', 2, 2)
  assert.ok(!s.queue?.length && !s.film)
  assert.deepEqual(Object.keys(s.memories), ['0', '1', '2'])
  assert.deepEqual(s.memories[0], { id: 9, start: 23000, end: 48000 })
  act(23100, 0, 'skip', 23000)
  assert.ok(s.memories[1])
  act(23200, 0, 'remember', 2)
  assert.ok(!s.memories[0])
  act(23300, 2, 'remember', 3)
  assert.equal(s.memories[2].start, 23000)
  act(23400, 3, 'remember', 2)
  assert.equal(s.memories[3].start, 23400)
  act(50000, 3, 'remember', 2)
  assert.equal(s.memories[3].start, 23400)
  act(51000, 0, 'side', 2, 2)
  assert.deepEqual(s.pages, [2])
  move(
    1,
    clueSpots(s, seed).find((p) => p.id === 'card'),
  )
  act(52000, 1, 'side', 2, 'card')
  assert.deepEqual(s.queue, ['card'])
  for (let i = 0; i < 4; i++) act(53000, i, 'read', s.readAt, 'card')
  act(54000)
  assert.equal(s.film, undefined)
  assert.equal(s.side, 3)
})

test('手电按席位单独领取，远处、重复操作和阶段切换不能代领', () => {
  const { s, act, move } = team(2, 1003)
  act(22001)
  move(0, lampRack)
  act(22500, 1, 'lamp')
  assert.equal(s.lamps, undefined)
  act(23000, 0, 'lamp')
  act(23500, 0, 'lamp')
  assert.deepEqual(s.lamps, [0])
  step(s, 1003, 1, [0, 1], 24000)
  assert.deepEqual(s.lamps, [0])
  move(1, lampRack)
  act(25000, 1, 'lamp')
  assert.deepEqual(s.lamps, [0, 1])
})

test('靠近桌上的任一张日记或校园卡即可先拿它，服务端拒绝误拿邻近物品', () => {
  for (const n of [1, 2, 3, 4, 5]) {
    const seed = 1003
    const items = clueSpots({ side: n, stage: 1, mode: 'task' }, seed)
    for (const item of items) {
      const { s, move, act } = team(1, seed)
      step(s, seed, 1, [0], 1)
      s.side = n
      move(0, item)
      act(100, 0, 'side', n, items.find((p) => p !== item)?.id ?? 'card')
      assert.deepEqual(s.pages, [])
      act(200, 0, 'side', n, item.id)
      if (typeof item.id === 'number') {
        assert.ok(!s.queue?.length)
        assert.equal(s.memories[0].id, 7 + n)
      } else assert.deepEqual(s.queue, [item.id])
      assert.deepEqual(
        clueSpots(s, seed).filter((p) => p.side),
        items.filter((p) => p !== item),
      )
    }
  }
})

test('开场结束后 25 秒浮字，不依赖传闻的拾取或合上时间', () => {
  for (const skip of [false, true]) {
    const { s, act } = team(2, 1003)
    if (skip) {
      act(1000, 0, 'skip')
      act(3000, 1, 'skip')
    } else act(22200)
    const end = skip ? 3000 : 22000
    assert.equal(s.introEnd, end)
    assert.equal(cueAt(s, end + 24999), '')
    assert.equal(cueAt(s, end + 25000), 'awake')
    step(s, 1003, 1, [0, 1], end + 26500)
    assert.equal(cueAt(s, end + 27000), 'first')
    assert.equal(cueAt(s, end + 42000), '')
  }
})

test('拾取者合上传闻后进入缓冲，仍可独立领取两件装备', () => {
  const { s, act, move } = team(2, 1003)
  act(22001)
  move(0, storyRoute(1003)[0])
  act(23000, 0, 'take')
  act(24000, 0, 'read', s.readAt, 'rumor1')
  move(0, lampRack)
  act(25000, 0, 'lamp')
  act(26000, 0, 'camera')
  act(27000, 0, 'camera')
  act(28000, 1, 'camera')
  assert.deepEqual(s.cameras, [0])
  assert.deepEqual(s.lamps, [0])
  assert.deepEqual(s.queue, ['rumor1'])
  act(29000, 1, 'read', s.readAt, 'rumor1')
  act(30000)
  move(1, lampRack)
  act(31000, 1, 'camera')
  assert.deepEqual(s.cameras, [0, 1])
  assert.equal(s.stage, 1)
})

test('普通路线先显示告别和黑场，再倒数十秒，期间不能上车', () => {
  const { s, act, move } = team(1, 1003)
  step(s, 1003, 3, [0], 1000)
  Object.assign(s, { film: { id: 7, start: 2000 }, until: 42000, pendingMain: true })
  act(42000)
  move(0, storyRoute(1003)[4])
  for (const [offset, cue] of [
    [0, 'leave'],
    [2000, 'resign'],
    [3000, 'black'],
    [3500, 10],
    [8500, 5],
    [13499, 1],
  ]) {
    assert.equal(cueAt(s, 42000 + offset), cue)
    act(42000 + offset, 0, 'exit')
    assert.equal(s.escaped, 0)
  }
  act(55500, 0, 'exit')
  assert.equal(s.escaped, 1)
})

test('回头客在十米内立即警告，三秒后扑击，退开或遮挡重新计时', () => {
  const m = { windup: 0 }
  assert.equal(watcherThreat(0, 10), true)
  assert.equal(watcherThreat(0, 10.01), false)
  assert.equal(watcherThreat(3, 2), false)
  assert.ok(impostorReveal > 2.8 && impostorReveal < 6)
  watcherAttack(m, true, 5)
  assert.equal(m.windup, 0.1)
  watcherAttack(m, watcherThreat(0, 11), 0.1)
  assert.equal(m.windup, 0)
  for (let i = 0; i < 30; i++) assert.equal(watcherAttack(m, true, 0.1), false)
  assert.equal(m.windup, 3)
  assert.equal(m.leap, 0)
  watcherAttack(m, true, 0.1)
  assert.ok(m.leap > 0)
  watcherAttack(m, false, 0.1)
  assert.equal(m.windup, 0)
  assert.equal(m.leap, 0)
  for (let i = 0; i < 40; i++) assert.equal(watcherAttack(m, true, 0.1, 4 - i * 0.1), false)
  assert.equal(watcherAttack(m, true, 0.1), false)
  assert.equal(watcherAttack(m, true, 0.1), false)
  assert.equal(watcherAttack(m, true, 0.04), true)
})

test('同层任务点附近按波减少刷怪，覆盖玩家、怪物落点与支线', () => {
  const p = { x: 0, z: 0, level: 4 }
  const skip = (points, extra, x, h, roll) =>
    reduceEncounter(points, extra, x, 0, h, [{ x: x + 16, z: 0 }], () => roll)
  assert.equal(skip([p], null, 14, 4, 0.64), true)
  assert.equal(skip([p], null, -20, 4, 0.64), true)
  assert.equal(skip([], p, 0, 4, 0.64), true)
  assert.equal(skip([p], p, 0, 4, 0.65), false)
  assert.equal(skip([p], null, 0, 0, 0), false)
  assert.equal(skip([p], null, 16, 4, 0), false)
})

test('先读传闻时拾取者合上即播放，之后仍需拾取车票且不重播', () => {
  const seed = 1003
  const { s, move, act, finish, watched } = team(2, seed)
  step(s, seed, 1, [0, 1], 100)
  s.mode = 'loot'
  move(
    0,
    clueSpots(s, seed).find((p) => p.id === 'rumor2'),
  )
  act(200, 0, 'take', undefined, 'rumor2')
  act(300, 1, 'read', s.readAt, 'rumor2')
  assert.ok(!s.film)
  act(500, 0, 'read', s.readAt, 'rumor2')
  assert.deepEqual(s.film, { id: 5, start: 500 })
  const end = s.until
  act(end)
  assert.equal(s.stage, 1)
  move(
    0,
    clueSpots(s, seed).find((p) => p.id === 'ticket1'),
  )
  act(end + 1, 0, 'take', undefined, 'ticket1')
  finish(end + 2)
  assert.deepEqual(watched, [])
  assert.equal(s.stage, 2)
})

test('室内普通波次减半，叠加任务点保护，追逐补位每批一只', () => {
  const count = (points, indoors) =>
    Array.from({ length: 1000 }, (_, i) =>
      reduceEncounter(points, null, 0, 0, 4, [], () => (i + 0.5) / 1000, indoors),
    ).filter(Boolean).length
  assert.equal(count([], true), 500)
  assert.equal(count([{ x: 0, z: 0, level: 4 }], true), 825)
  assert.equal(count([], false), 0)
  const room = (x, z, h, includeStairs) => x === 1 || (x === 2 && includeStairs)
  assert.equal(onNightStairs(room, 1, 0, 4), false)
  assert.equal(onNightStairs(room, 2, 0, 4), true)
  assert.equal(onNightStairs(room, 3, 0, 4), false)
  const batch = escapeBatch(
    [],
    0,
    0,
    0,
    () => 0.5,
    () => false,
    0,
    true,
  )
  assert.equal(batch.length, 1)
})

test('室内上限、后方刷新比例、减速和楼梯限速', () => {
  assert.equal(indoorPace(6, false), 4.5)
  assert.equal(indoorPace(6, true), 1.6)
  assert.equal(indoorPace(0, true), 0)
  let behind = 0
  for (let i = 0; i < 100; i++) {
    let n = 0
    const [p] = escapeBatch(
      [],
      0,
      0,
      1,
      () => (++n === 2 ? (i + 0.5) / 100 : 0.5),
      () => false,
      0,
      true,
    )
    if (p.z < 0) behind++
  }
  assert.equal(behind, 80)
  const pair = [
    { x: 0, z: 10 },
    { x: 0, z: -10 },
  ]
  assert.deepEqual(
    escapeBatch(pair, 0, 0, 1, Math.random, () => false, 0, true),
    [],
  )
})

test('转角追到最后所见位置，重新见面恢复追踪，躲过搜寻则脱身', () => {
  const m = { x: 0, z: 0 }
  const wall = { collision: (x, z) => z > 1 && Math.abs(x - 2) < 0.2 }
  assert.equal(corridorClear(wall, { x: 0, z: 0, y: 1 }, { x: 4, z: 4, y: 1 }, 0), false)
  trackPlayer(m, 0, 4, 0, true)
  assert.deepEqual(trackPlayer(m, 4, 4, 1, false), { x: 0, z: 4 })
  m.z = 4
  assert.equal(trackPlayer(m, 4, 4, 2, false), null)
  assert.deepEqual(trackPlayer(m, 0, 5, 3, true), { x: 0, z: 5 })
  m.z = 5
  trackPlayer(m, 4, 4, 4, false)
  trackPlayer(m, 4, 4, 5.4, false)
  assert.ok(!m.searchOver)
  trackPlayer(m, 4, 4, 5.5, false)
  assert.ok(m.searchOver)
})

test('每位玩家独立优先遇见尚未刷过的种类，四种齐全后恢复偏好', () => {
  const a = new Set(),
    b = new Set([1, 2, 3])
  const random = () => 0.5
  for (let i = 0; i < 4; i++) {
    const kind = preferUnseen(0, a, random)
    assert.equal(a.has(kind), false)
    a.add(kind)
  }
  assert.equal(preferUnseen(2, a, random), 2)
  assert.equal(preferUnseen(2, b, random), 0)
  a.clear()
  assert.equal(preferUnseen(1, a, random), 1)
})

test('追逐补位先出该玩家缺少的种类，选点失败不消耗首次刷新', () => {
  const seen = new Set([0, 2])
  const spawn = (blocked, indoors) => escapeBatch([], 0, 0, 3, () => 0.1, blocked, 0, indoors, seen)
  assert.deepEqual(
    spawn(() => true, false),
    [],
  )
  const batch = spawn(() => false, false)
  assert.deepEqual(
    batch.slice(0, 2).map((m) => m.kind),
    [1, 3],
  )
  assert.equal(new Set(batch.map((m) => m.kind)).size, 4)
  assert.deepEqual([...seen], [0, 2])
  seen.add(1)
  assert.deepEqual(
    spawn(() => false, true).map((m) => m.kind),
    [3],
  )
})

test('管理员换任务保留支线，旧输入失效，新地点能完成解谜并拾取', () => {
  const { s, people, move, act } = team(1, 17)
  people[0].nickname = 'administer'
  act(100, 0, 'jump', 5)
  const pages = [...s.pages]
  assert.equal(taskOptions(s).length, 3)
  act(200, 0, 'changeTask', 'circuit')
  assert.equal(s.team.kind, 'code')
  act(210, 0, 'changeTask', 'count')
  assert.equal(s.stage, 3)
  assert.equal(s.side, 1)
  assert.deepEqual(s.pages, pages)
  const [p] = sites(s, 17)
  assert.equal(p.name, '图书馆 4F')
  move(0, p)
  advance(s, 17, people, people[0], 300, { stage: 3, op: 'join' })
  assert.equal(s.team.ready[0], undefined)
  const send = (op, value) =>
    advance(s, 17, people, people[0], 400, { stage: 3, taskVersion: 1, op, value })
  send('join')
  send('answer', [0, 0, 0])
  assert.equal(s.mode, 'task')
  send('answer', inventory(17))
  assert.equal(s.mode, 'loot')
  act(500, 0, 'take')
  assert.ok(s.pages.includes('ticket3'))
})
test('只有管理员能切换四种任务，单人路线三关无重复', () => {
  const { s, people, act } = team(2, 17)
  people[1].nickname = 'administer'
  act(100, 1, 'jump', 2)
  assert.equal(taskOptions(s).length, 4)
  act(110, 0, 'changeTask', 'radio')
  assert.equal(s.team.kind, 'circuit')
  act(120, 1, 'changeTask', 'radio')
  assert.equal(s.team.kind, 'radio')
  for (let seed = 1; seed <= 100; seed++) {
    const kinds = [1, 2, 3].map((i) => {
      step(s, seed, i, [0], 0)
      return s.team.kind
    })
    assert.deepEqual(kinds.sort(), ['code', 'count', 'radio'])
    assert.ok(inventory(seed).every((x) => x >= 1 && x <= 10))
  }
})

test('队友未合上车票不阻塞拾取者，下一张传闻替换旧页并同步过场', () => {
  const seed = 1003
  const { s, move, act } = team(3, seed)
  step(s, seed, 1, [0, 1, 2], 100)
  s.mode = 'loot'
  s.spots = [{ ...sidePoint(seed, 2), i: 1 }]
  const [ticket, rumor] = clueSpots(s, seed).filter((item) => !item.side)
  move(0, { ...ticket, x: -53, level: 4.2 })
  move(1, ticket)
  move(2, lampRack)
  act(200, 1, 'take', undefined, 'ticket1')
  assert.deepEqual(s.reading, { owner: 1, audience: [0, 1], id: 'ticket1' })
  act(250, 0, 'read', 200, 'ticket1')
  assert.deepEqual(s.queue, ['ticket1'])
  act(300, 1, 'read', 200, 'ticket1')
  assert.equal(s.queue.length, 0)
  assert.equal(s.reading.id, 'ticket1')
  move(1, rumor)
  act(400, 1, 'take', undefined, 'rumor2')
  assert.equal(s.reading.id, 'rumor2')
  assert.deepEqual(s.pages, ['ticket1', 'rumor2'])
  act(410, 1, 'read', 200, 'ticket1')
  assert.ok(!s.film)
  act(450, 1, 'read', 400, 'rumor2')
  assert.equal(s.reading, undefined)
  assert.deepEqual(s.film, { id: 5, start: 450 })
  act(s.until)
  assert.equal(s.stage, 2)
})

test('拾取者掉线或倒地后，其他队友不必代为确认', () => {
  for (const lost of [{ present: false }, { health: 0 }]) {
    const { s, people, move, act } = team(2, 1003)
    act(22001)
    move(0, storyRoute(1003)[0])
    act(23000, 0, 'take')
    Object.assign(people[0], lost)
    act(24000, 1)
    act(25000, 1)
    assert.equal(s.stage, 1)
    assert.ok(!s.reading)
  }
})

test('查寝人第一次照到才倒计时，同波光束不重置，按玩家独立判定', () => {
  const a = {},
    b = {}
  assert.equal(firstInspection(a, 1, false, true, true), undefined)
  assert.equal(firstInspection(a, 4, true, true, true), 'waiting')
  assert.equal(firstInspection(a, 6.99, true, true, true), 'waiting')
  assert.equal(firstInspection(b, 6, true, false, true), 'waiting')
  assert.equal(firstInspection(a, 7, false, false, false), 'pass')
  assert.equal(firstInspection(a, 10, true, true, true), undefined)
  assert.equal(firstInspection(b, 9, false, false, true), 'alarm')
  assert.equal(firstInspection(b, 11, true, false, false), undefined)
  const c = {}
  firstInspection(c, 0, true)
  assert.equal(firstInspection(c, 3, false, true, false), 'alarm')
})

test('危险暗角跟随镜头，隐藏伪人和远处怪物，扑击时增强', () => {
  const front = { x: 0, z: -1 }
  const m = { x: -6, z: 0, kind: 1, windup: 0 }
  const cue = (props = {}, view = front) => dangerCue({ ...m, ...props }, 0, 0, view, false)
  assert.equal(cue().side, -1)
  assert.equal(cue({}, { x: 0, z: 1 }).side, 1)
  assert.equal(cue({ x: 0, z: 9 }).front, -1)
  assert.equal(cue({ x: 0, z: -9 }).front, 1)
  assert.equal(cue({ disguise: 0 }), undefined)
  assert.equal(cue({ x: 20 }), undefined)
  assert.ok(cue({ x: -15 }).intensity < cue().intensity)
  assert.ok(cue({ violating: true }).intensity > cue().intensity)
  assert.ok(cue({ windup: 1 }).intensity > cue().intensity)
  assert.equal(cue({ kind: 2, exposure: 0.75 }).amber, 0.75)
  assert.equal(dangerCue({ ...m, kind: 2, exposure: 0.75 }, 0, 0, front, true).amber, 0)
})
