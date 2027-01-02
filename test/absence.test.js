import { dangerCue } from '../src/nightDanger.js'
import {
  encounterExpired, inspectionState, watchedAway, teammateWatching, violates, nextTarget, farthestCopy, spawnClear, encounterSites,
  preferUnseen, skipLatecomer,
  trackPlayer,
  indoorPace,
  corridorClear,
  chaseContact,
  summonSite, monsterSight, attackReady, attackReach,
  onNightStairs,
  escapeBatch,
  outOfPursuit,
  reduceEncounter,
  watcherThreat,
  watcherAttack,
  watcherContact,
  impostorReveal,
  teammateFlash,
  inFlashRadius,
} from '../src/nightRules.js'
import { cueAt, whisperLocation } from '../src/absence/guidance.js'
import { createVoice, replies, pools, farewell } from '../src/absence/voices.js'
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
import { taskPoint, createTask, taskAnswer, broadcast, broadcastDuration, inventory, password, switches, beatMs, lit } from '../src/absence/tasks.js'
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
test('四张车票与四篇日记及实物线索按顺序开放，独自调查、拒绝跳关、回程', () => {
  const seed = 1003
  const { s, move, act, finish, watched } = team(1, seed)
  let t = s.until + 1
  act(t)
  act(t, 0, 'jump', 11)
  assert.equal(s.stage, 0)
  move(0, sidePoint(seed, 2))
  act(t, 0, 'side', 2)
  assert.equal(s.pages.length, 0)
  function collectGroup(n) {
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
  for (let n = 0; n < 4; n++) collectGroup(n)
  assert.deepEqual(new Set(s.pages), new Set(['water', 1, 'library', 2, 'card', 3, 'meal']))
  assert.ok(!clueSpots(s, seed).some(p => p.side))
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
    assert.equal(s.queue[0], 'ticket' + (i + 1))
    t = finish(t)
    assert.equal(s.stage, i + 1)
  }
  assert.deepEqual(watched, [8, 9, 10, 5, 6, 7])
  assert.equal(s.mode, 'vote')
  act(t + 3600, 0, 'vote', 1)
  move(0, sites(s, seed)[0])
  act(t + 4100, 0, 'exit')
  assert.ok(!s.hidden)
  t += 13600
  act(t, 0, 'exit')
  assert.ok(!s.hidden)
  assert.match(sites(s, seed)[0].name, /三饭二楼/)
  collectGroup(4)
  assert.equal(sites(s, seed)[0].level, 9.45)
  move(0, sites(s, seed)[0])
  t += 5500
  assert.deepEqual(watched, [8, 9, 10, 5, 6, 7, 11])
  act(++t, 0, 'exit')
  assert.equal(s.hidden, 1)
})
test('多人首个任务只抽取广播或清点', () => {
  for (let n = 2; n <= 6; n++) {
    const seats = Array.from({ length: n }, (_, i) => i)
    const choices = new Set()
    for (let seed = 1; seed <= 100; seed++) {
      const s = introState()
      step(s, seed, 1, seats, 100)
      choices.add(s.team.kind)
    }
    assert.deepEqual(choices, new Set(['radio', 'count']))
  }
})

test('电报按准备顺序交接主控，不必等所有人加入', () => {
  const { s, move, act } = team(4, 1003)
  step(s, 1003, 1, [0, 1, 2, 3], 100)
  setTeamTask(s, 'radio', [0, 1, 2, 3], 100, 1003)
  for (const seat of [1, 3, 3, 0]) {
    move(seat, s.spots[0])
    act(200, seat, 'join')
  }
  assert.deepEqual(s.team.order, [1, 3, 0])
  act(300, 1, 'leave')
  assert.equal(s.team.host, 3)
  act(400, 3, 'start')
  assert.equal(s.team.start, 1900)
  assert.equal(broadcast(s.team).length, 20)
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
    const end = c.start + broadcastDuration(c)
    assert.equal(end, c.start + beatMs * answer.length + 1200 * (n - 1))
    act(end - 1, host, 'answer', answer)
    act(end, 0, 'answer', answer)
    assert.equal(s.mode, 'task')
    act(end + 1, host, 'progress', 4)
    assert.equal(c.progress, 4)
    act(end + 2, host, 'answer', answer)
    assert.equal(s.mode, 'loot')
  })
  test(n + ' 人同去公教楼集合教室，按住及松开后两秒内接通电路', () => {
    const { s, move, act } = team(n, 1003)
    const seats = Array.from({ length: n }, (_, i) => i)
    step(s, 1003, 2, seats, 0)
    assert.equal(s.spots.length, 1)
    const start = s.spots[0].room
    assert.equal(start, s.team.rooms[0])
    assert.equal(start, 'A101')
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
    assert.ok(lit(c, start, 2299))
    assert.ok(!lit(c, start, 2300))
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
  assert.equal(taskProtected(s, 40399), true)
  assert.equal(taskProtected(s, 40400), false)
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
  act(1000, 0, 'skip')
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
  s.cast.forEach((p) => act(1000, p.seat, 'skip'))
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
  s.cast.forEach((p) => act(1000, p.seat, 'skip'))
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
  for (const n of [1, 2, 3, 4]) {
    const seed = 1003
    const back = n >= 4
    const stage = back ? 4 : 1
    const items = clueSpots({ side: n, stage, back, mode: 'task' }, seed)
    assert.ok(items.length)
    for (const item of items) {
      const { s, move, act } = team(1, seed)
      step(s, seed, stage, [0], -20000)
      s.back = back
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

test('开场结束后 25 秒浮字，不依赖车票的拾取或合上时间', () => {
  for (const skip of [false, true]) {
    const { s, act } = team(2, 1003)
    if (skip) {
      act(1000, 0, 'skip')
      act(3000, 1, 'skip')
    } else act(s.until + 200)
    const end = skip ? 3000 : durations[0] * 1000
    assert.equal(s.introEnd, end)
    assert.equal(cueAt(s, end + 24999), '')
    assert.equal(cueAt(s, end + 25000), 'awake')
    step(s, 1003, 1, [0, 1], end + 26500)
    assert.equal(cueAt(s, end + 27000), 'first')
    assert.equal(cueAt(s, end + 42000), '')
  }
})

test('拾取者合上车票后进入缓冲，仍可独立领取两件装备', () => {
  const { s, act, move } = team(2, 1003)
  s.cast.forEach((p) => act(1000, p.seat, 'skip'))
  move(0, storyRoute(1003)[0])
  act(23000, 0, 'take')
  act(24000, 0, 'read', s.readAt, 'ticket1')
  move(0, lampRack)
  act(25000, 0, 'lamp')
  act(26000, 0, 'camera')
  act(27000, 0, 'camera')
  act(28000, 1, 'camera')
  assert.deepEqual(s.cameras, [0])
  assert.deepEqual(s.lamps, [0])
  assert.deepEqual(s.queue, ['ticket1'])
  act(29000, 1, 'read', s.readAt, 'ticket1')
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

test('回头客在六米内立即警告，三秒后扑击，退开或遮挡重新计时', () => {
  const m = { windup: 0 }
  assert.equal(watcherThreat(0, 6), true)
  assert.equal(watcherThreat(0, 6.01), false)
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
  assert.equal(m.windup, 0)
  for (let i = 0; i < 30; i++) assert.equal(watcherAttack(m, true, 0.1), false)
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

test('任务仅掉落一片车票，拾取者合上即播放，放完自动推进', () => {
  const seed = 1003
  const { s, move, act, finish, watched } = team(2, seed)
  step(s, seed, 1, [0, 1], 100)
  s.mode = 'loot'
  move(
    0,
    clueSpots(s, seed).find((p) => p.id === 'ticket2'),
  )
  act(200, 0, 'take', undefined, 'ticket2')
  act(300, 1, 'read', s.readAt, 'ticket2')
  assert.ok(!s.film)
  act(500, 0, 'read', s.readAt, 'ticket2')
  assert.deepEqual(s.film, { id: 5, start: 500 })
  const end = s.until
  act(end)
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

test('第二、三阶段奔跑时排除晚归者，停跑后保留未遇见优先级', () => {
  const seen = new Set([0, 2, 3])
  for (const stage of [2, 3]) {
    assert.equal(skipLatecomer(stage, 5), false)
    assert.equal(skipLatecomer(stage, 5.5), true)
    const running = skipLatecomer(stage, 8.5)
    for (const r of [0, 0.5, 0.99]) {
      for (const prior of [new Set(), seen, new Set([0, 1, 2, 3])])
        assert.notEqual(preferUnseen(1, prior, () => r, running), 1)
    }
    assert.equal(preferUnseen(1, new Set([0, 2]), () => 0, running), 3)
    assert.equal(preferUnseen(0, seen, () => 0, skipLatecomer(stage, 0)), 1)
  }
  assert.equal(skipLatecomer(4, 8.5), false)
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
  assert.ok(s.pages.includes('ticket4'))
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

test('队友未合上车票不阻塞拾取者，过场同步收起所有人的文本', () => {
  const seed = 1003
  const { s, move, act } = team(3, seed)
  step(s, seed, 1, [0, 1, 2], 100)
  s.mode = 'loot'
  s.spots = [{ ...sidePoint(seed, 2), i: 1 }]
  const tickets = clueSpots(s, seed).filter((item) => !item.side)
  assert.deepEqual(tickets.map(item => item.id), ['ticket2'])
  const [ticket] = tickets
  move(0, { ...ticket, x: -53, level: 4.2 })
  move(1, ticket)
  move(2, lampRack)
  act(200, 1, 'take', undefined, 'ticket2')
  assert.deepEqual(s.reading, { owner: 1, audience: [0, 1], id: 'ticket2' })
  act(300, 1, 'read', 200, 'ticket2')
  assert.equal(s.reading, undefined)
  assert.deepEqual(s.film, { id: 5, start: 300 })
  act(s.until)
  assert.equal(s.stage, 2)
})

test('拾取者掉线或倒地后，其他队友不必代为确认', () => {
  for (const lost of [{ present: false }, { health: 0 }]) {
    const { s, people, move, act } = team(2, 1003)
    s.cast.forEach((p) => act(1000, p.seat, 'skip'))
    move(0, storyRoute(1003)[0])
    act(23000, 0, 'take')
    Object.assign(people[0], lost)
    act(24000, 1)
    act(25000, 1)
    assert.equal(s.stage, 1)
    assert.ok(!s.reading)
  }
})

test('查寝人每次锁定预警三秒，守规即停，连续五秒无人违规离开', () => {
  const m = { start: 1 }
  assert.equal(inspectionState(m, 3.99, true), 'warning')
  assert.equal(inspectionState(m, 4, true), 'chase')
  assert.equal(inspectionState(m, 5, false), 'wait')
  assert.equal(inspectionState(m, 9, true), 'chase')
  assert.equal(inspectionState(m, 10, false), 'wait')
  assert.equal(inspectionState(m, 14.9, false), 'wait')
  assert.equal(inspectionState(m, 15, false), 'leave')
  assert.equal(violates(2, 0, 0, true), true)
  assert.equal(violates(2, 0, 0, false), false)
  assert.equal(violates(1, 5, 0, true), false)
})

test('回头客需连续注视八秒，伪人优先复制最远的存活队友且不换目标', () => {
  const m = { x: 0, z: 0 }
  for(let i=0;i<70;i++) assert.ok(!watchedAway(m, true, 0.1))
  assert.ok(!watchedAway(m, false, 0.1))
  for(let i=0;i<79;i++) assert.ok(!watchedAway(m, true, 0.1))
  assert.ok(watchedAway(m, true, 0.1))
  const ps = [0, 14, 4, 22].map((x,seat)=>({seat,pose:[x,0,0,8,0]}))
  ps[3].down = true
  assert.equal(farthestCopy(ps[0],ps,0,0),ps[1])
  for(const kind of [0,3]) assert.equal(nextTarget({...m,kind},ps,0,0,()=>true),undefined)
  assert.equal(nextTarget({...m,kind:1},ps,0,0,()=>true),ps[2])
  ps[2].pose[5] = 4
  assert.equal(nextTarget({...m,kind:2},ps,0,0,()=>true),ps[1])
})

test('普通、管理员和最终追逐均为回头客留下近身范围外的缓冲，刷新避开同层队友', () => {
  const ps = [{pose:[0,0,0,0,0]}, {pose:[14,0,0,0,0]}]
  const blocked = (x,z,k) => !spawnClear(k,x,z,0,ps,6)
  assert.ok(blocked(14,0,1))
  assert.ok(blocked(5,0,0))
  assert.ok(!blocked(7,0,1))
  assert.ok(!blocked(14,14,0))
  const site = summonSite(0,0,0,(x,z)=>blocked(x,z,0),0)
  assert.ok(Math.hypot(site.x,site.z)>=13)
  for (const indoors of [true,false]) {
    const wave = encounterSites(0,0,0,0,3,indoors,blocked)
    assert.ok(wave.length)
    for (const m of wave) assert.ok(!blocked(m.x,m.z,0))
    for (const m of escapeBatch([],0,0,1,()=>0.5,blocked,0,indoors))
      assert.ok(!blocked(m.x,m.z,m.kind))
  }
})

test('管理刷怪优先前方，受阻时换方向或缩短距离，无空地时放弃', () => {
  assert.deepEqual(summonSite(2, 4, 0, () => false), { x: 2, z: 13 })
  const site = summonSite(0, 0, 0, (x, z) => z >= 0 || Math.hypot(x, z) > 6.2)
  assert.ok(site.z < 0 && Math.abs(Math.hypot(site.x, site.z) - 6.1) < 0.01)
  assert.equal(summonSite(0, 0, 0, () => true), undefined)
})

test('队友相机同层六米全向驱散，重复快照和过期闪光不再生效', () => {
  const shots = new Map()
  const player = { seat: 1, nightGear: [0, 60001], pose: [10, 20, 0, 0, 0, 4] }
  const night = { stage: 2, cameras: [] }
  assert.equal(teammateFlash(shots, player, night, 60200), false)
  night.cameras.push(1)
  assert.equal(teammateFlash(shots, player, night, 60200), true)
  assert.equal(teammateFlash(shots, player, night, 60300), false)
  for (const [x, z] of [[10, 14], [10, 26], [4, 20], [16, 20]])
    assert.ok(inFlashRadius(player.pose, { x, y: 4, z }))
  assert.ok(!inFlashRadius(player.pose, { x: 10, y: 4, z: 26.1 }))
  assert.ok(!inFlashRadius(player.pose, { x: 10, y: 8, z: 20 }))
  player.nightGear[1] = 61001
  assert.equal(teammateFlash(shots, player, night, 61100), false)
  player.nightGear[1] = 115001
  assert.equal(teammateFlash(shots, player, night, 118000), false)
  night.stage = 4
  player.nightGear[1] = 120001
  assert.equal(teammateFlash(shots, player, night, 120100), true)
})

test('模仿者在伪装期间提前触发方向红边，先预警再现形', () => {
  const cue = z => dangerCue({ x: 0, z, kind: 3, disguise: 0 }, 0, 0, { x: 0, z: -1 }, false)
  assert.equal(impostorReveal, 5)
  assert.equal(cue(6.1), undefined)
  assert.equal(cue(6).front, -1)
  assert.ok(cue(6).intensity > 0.5)
  assert.ok(cue(4).intensity > cue(6).intensity)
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
  assert.ok(cue({ x: 22, alerting: true }).intensity >= 0.4)
  assert.equal(cue({ x: 22, alerting: true, disguise: 1 }), undefined)
  assert.equal(dangerCue({ ...m, x: 22, alerting: true }, 0, 0, front, true), undefined)
  assert.ok(cue({ x: -15 }).intensity < cue().intensity)
  assert.ok(cue({ violating: true }).intensity > cue().intensity)
  assert.ok(cue({ windup: 1 }).intensity > cue().intensity)
  assert.ok(cue({ kind: 2, violating: true }).intensity > cue({ kind: 2 }).intensity)
})

import {
  chasePool,
  chaseTarget,
  canReceive,
  reserveEncounter,
  regions,
  regionLimit,
  personalLimit,
} from '../src/absence/chasePool.js'

test('最终追逐在四十米内共享，离队后归还追兵，失效快照不再占位', () => {
  const players = Array.from({ length: 6 }, (_, seat) => ({ seat, pose: [seat, 0] }))
  for (let n = 1; n <= 6; n++) {
    const party = players.slice(0, n)
    const owners = chasePool(party)
    assert.equal(Object.keys(owners).length, Math.min(12, 6 * n))
    assert.deepEqual(chasePool(party.reverse()), owners)
  }
  const transfers = { 0: { target: 1, at: 0 } }
  assert.equal(chasePool(players, transfers, 100)[0], 1)
  assert.equal(chasePool(players, transfers, 3000)[0], 0)
  players[1].pose[0] = 100
  const split = chasePool(players, transfers, 200)
  assert.equal(split[0], 0)
  assert.equal(Object.values(split).filter((id) => id === 1).length, 6)
  assert.equal(Object.keys(chasePool(players.slice(1), transfers, 300)).length, 18)
})

test('最终追逐仅在同层可达且连续一秒近至少三米时换人', () => {
  const m = { x: 0, z: 0 }
  const p = { seat: 1, pose: [5, 0] }
  const check = (t, d = 8, clear = true) => chaseTarget(m, [p], 0, 0, d, t, () => clear)
  assert.equal(check(0), undefined)
  assert.equal(check(0.9), undefined)
  assert.equal(check(1, 7.9), undefined)
  assert.equal(check(2), undefined)
  assert.equal(check(3, 8, false), undefined)
  assert.equal(check(4), undefined)
  assert.equal(check(5), 1)
  p.pose[5] = 4
  assert.equal(check(6), undefined)
})

test('区域名额按阶段分配，六人分散可有三十六只，不受全队上限限制', () => {
  for (let n = 1; n <= 6; n++) {
    const stages = [1, 2, 3, 4]
    assert.deepEqual(
      stages.map((i) => personalLimit(i, false)),
      [0, 1, 2, 6],
    )
    assert.deepEqual(
      stages.map((i) => personalLimit(i, true)),
      [0, 1, 1, 2],
    )
    assert.deepEqual(
      stages.map((i) => regionLimit(i, true, n)),
      [0, Math.ceil(n / 2), n, 2 * n],
    )
    assert.deepEqual(
      stages.map((i) => regionLimit(i, false, n)),
      [0, n, 2 * n, Math.min(6 * n, 12)],
    )
  }
  const runners = Array.from({ length: 6 }, (_, seat) => ({ seat, pose: [seat * 41, 0] }))
  const count = (ps) => Object.keys(chasePool(ps, {}, 0)).length
  assert.equal(count(runners), 36)
  assert.equal(chasePool(runners, {}, 0)[35], 5)
  const four = runners.slice(0, 4)
  four[0].pose[0] = 1
  four[3].pose[0] = 122
  assert.deepEqual(
    regions(four).map((g) => g.length),
    [2, 2],
  )
  assert.equal(count(four), 24)
  four[2].pose[0] = 81
  four[3].pose[0] = 121
  assert.equal(count(four), 12)
  for (const p of four.slice(0, 3)) p.nightGear = [0, 0, 101]
  assert.equal(count(four), 12)
  assert.deepEqual(
    regions(four).map((g) => g.length),
    [3, 1],
  )
  four[3].nightGear = [0, 0, 102]
  assert.equal(count(four), 8)
})

test('附近共享冷却、同楼层限额与转移类型独立校验', () => {
  const ps = [0, 1, 2, 3].map((seat) => ({ seat, pose: [seat, 0], nightGear: [0, 0, 101] }))
  const s = { stage: 2 }
  const grant = (seat, now, count = 1) =>
    reserveEncounter(s, ps, ps[seat], { seq: now, value: { kind: 0, count } }, now)
  grant(0, 100)
  ps[0].entities = [[0]]
  grant(1, 4099)
  assert.equal(s.encounters[1], undefined)
  grant(1, 4100)
  ps[1].entities = [[0]]
  grant(2, 8200)
  assert.equal(s.encounters[2], undefined)
  ps[2].nightGear[2] = 102
  grant(2, 8201)
  assert.equal(s.encounters[2].at, 8201)
  s.stage = 3
  for (const p of ps) p.nightGear = undefined
  grant(3, 10700, 2)
  assert.equal(s.encounters[3], undefined)
  grant(3, 10701, 2)
  assert.equal(s.encounters[3].count, 2)
  assert.equal(canReceive(s, ps, ps[0], ps[3], 1, 10800), false)
  ps[3].entities = [[1]]
  assert.equal(canReceive(s, ps, ps[0], ps[3], 2, 14000), false)
  assert.equal(canReceive(s, ps, ps[0], ps[3], 1, 14000), true)
  ps[3].nightGear = [0, 0, 101]
  assert.equal(canReceive(s, ps, ps[0], ps[3], 1, 14000), false)
})

test('回三饭只保护已经进门的玩家，其他人仍被追逐', () => {
  const players = [0, 100, 101, 102, 200].map((zone, seat) => ({
    seat, pose: [0, 0], nightGear: [0, 0, zone],
  }))
  assert.deepEqual(new Set(Object.values(chasePool(players, {}, 0, true))), new Set([0, 4]))
  assert.equal(new Set(Object.values(chasePool(players, {}, 0, false))).size, 5)
})

test('小炒窗口的回忆结束后全队收到邀请，门口直接进入隐藏结局', () => {
  const { s, move, act } = team(2, 1003)
  step(s, 1003, 4, [0, 1], 0)
  s.back = true
  s.side = 4
  s.pages.push('tile')
  for (const seat of [0, 1]) move(seat, sidePoint(1003, 4))
  act(10000, 0, 'side', 4, 5)
  assert.equal(s.side, 5)
  assert.deepEqual(clueSpots(s,1003), [])
  move(0, sites(s,1003)[0])
  act(10001, 0, 'skip', 10000)
  act(10002, 0, 'exit')
  assert.ok(!s.hidden)
  assert.equal(cueAt(s,10002), '')
  assert.equal(cueAt(s,34000), 'invite')
  act(10003, 1, 'skip', 10000)
  assert.equal(cueAt(s,10004), 'invite')
  act(10004, 0, 'exit')
  assert.ok(!s.hidden)
  act(15503, 0, 'exit')
  assert.equal(s.hidden, 1)
})

test('主线转向西侧，调查筱园 2 号实验室后再看密钥，车票固定指向北门', () => {
  for (const n of [1, 2, 4]) {
    for (let seed = 1; seed <= 100; seed++) {
      const { s, act, move, finish } = team(n, seed)
      const seats = s.cast.map(p => p.seat)
      const path = []
      for (let i = 1; i <= 3; i++) {
        step(s, seed, i, seats, i)
        path.push(s.spots[0])
      }
      const lab = sidePoint(seed, 3)
      assert.ok(path[0].z > path[1].z && path[1].x > lab.x)
      assert.ok(path[2].x < lab.x && s.team.destination.x < lab.x)
      assert.deepEqual(path, storyRoute(seed, n).slice(1, 4))
      assert.match(storyRoute(seed, n)[4].name, /^北门/)
      s.side = 3
      let t = 20
      for (const item of clueSpots(s, seed)) {
        move(0, item)
        act(++t, 0, 'side', 3, item.id)
        t = finish(t)
      }
      assert.equal(s.side, 4)
      assert.equal(s.team.kind, 'code')
      assert.equal(s.mode, 'task')
      assert.deepEqual(clueSpots(s, seed), [])
    }
  }
})

test('无人应答只在高层刷新，第二阶段留在公教楼', () => {
  const sites = new Set()
  for (let seed = 1; seed <= 256; seed++) {
    const s = introState()
    step(s, seed, 1, [0, 1], 0)
    if (s.team.kind === 'radio') sites.add(s.spots[0].name)
  }
  assert.deepEqual(sites, new Set(['格致园 3 号 5F', '格致园 3 号 6F', '格致园 3 号 7F', '东校园门诊部 3F']))
  assert.equal(taskPoint('radio', 1, 2).name, '公教楼 E 栋 5F')
})

test('灯火相连固定 A101，二至五楼各分一间后才重复楼层', () => {
  for (let seed = 1; seed <= 128; seed++) {
    for (let n = 2; n <= 6; n++) {
      const s = introState()
      step(s, seed, 2, Array.from({ length: n }, (_, i) => i), 0)
      const rooms = s.team.rooms
      assert.equal(s.spots[0].room, 'A101')
      assert.equal(rooms[0], 'A101')
      assert.equal(new Set(rooms).size, n)
      const levels = rooms.map(room => switches.find(p => p.room === room).level)
      assert.ok(!levels.slice(1).includes(levels[0]))
      assert.equal(new Set(levels.slice(0, 5)).size, Math.min(n, 5))
    }
  }
})

test('隔楼密语两组楼各有两个方向、八种楼层搭配且至少一端在楼上', () => {
  const layouts = new Set()
  for (let seed = 1; seed <= 256; seed++) {
    const s = introState()
    step(s, seed, 3, [0, 1], 0)
    const [a, b] = [s.spots[0].name, s.team.destination.name]
    const buildings = [a, b].map(name => name.replace(/ [123]F$/, '')).sort()
    assert.deepEqual(buildings, a.startsWith('筱')
      ? ['筱园 4 号东楼', '筱园 4 号西楼']
      : ['樱园 2 号', '樱园 3 号北楼'])
    assert.ok(!a.endsWith("1F") || !b.endsWith("1F"))
    layouts.add(a + b)
  }
  assert.equal(layouts.size, 32)
})

test('日常红字按章节轮换，轮内不重复，跨轮不连读同一句', () => {
  for (const stage of [1, 2, 3]) {
    const voice = createVoice(() => 0)
    const gap = [0, 22000, 18000, 14000][stage]
    const count = pools[stage].length + Number(stage === 1)
    voice.tick(stage, 0, true)
    voice.tick(stage, 8000, false)
    const lines = []
    for (let i = 0; i < count * 2; i++) {
      const t = 18000 + i * gap
      assert.equal(voice.tick(stage, t - 1, false), undefined)
      lines.push(voice.tick(stage, t, false))
    }
    assert.ok(lines.every(Boolean))
    assert.deepEqual(new Set(lines.slice(0, count)), new Set(lines.slice(count)))
    assert.equal(new Set(lines).size, count)
    assert.notEqual(lines[count - 1], lines[count])
  }
  const v = createVoice(() => 0.9999)
  v.tick(1, 0, false, 4)
  assert.equal(v.tick(1, 15000, false, 4), '你们是什么时候认识的')
  for (let i = 1; i < 6; i++) v.tick(1, 15000 + i * 32000, false, 4)
  assert.notEqual(v.tick(1, 207000, false, 4), pools[1][0])
})

test('阅读冻结闲话，回忆优先，怪物台词在安全后出现且不参与循环', () => {
  const v = createVoice(() => 0)
  v.tick(2, 0, false)
  v.tick(2, 9000, true)
  assert.equal(v.tick(2, 30000, false), undefined)
  assert.equal(v.tick(2, 32999, false), undefined)
  assert.equal(v.tick(2, 33000, false), pools[2][0])
  v.event('alone', 40000)
  v.event('memory1', 40000, 'memory', 4000)
  assert.equal(v.tick(2, 43999, false), undefined)
  assert.equal(v.tick(2, 44000, false), replies.memory1)
  v.threat(1, 51000, [2])
  v.threat(null, 52000, [2])
  assert.equal(v.tick(2, 54999, false), undefined)
  assert.equal(v.tick(2, 55000, false), replies.gone1)
  v.threat(1, 65000, [2])
  v.threat(null, 66000, [2])
  assert.equal(v.tick(2, 69000, false), undefined)
})

test('暗影随行先说完新解锁的台词，再进入下一轮', () => {
  const v = createVoice(() => 0)
  v.tick(2, 0, false)
  for (let i = 0; i < 4; i++) v.tick(2, 10000 + 18000 * i, false)
  v.threat(1, 65000, [])
  const lines = Array.from({length: 4}, (_, i) => v.tick(2, 82000 + 18000 * i, false))
  assert.equal(new Set(lines).size, 4)
  assert.ok(lines.every(line => line && !pools[2].includes(line)))
})

test('倒计时后才开始追逐独白，折返与北门各播一遍，事件不插话', () => {
  for (const back of [false, true]) {
    const v = createVoice(() => 0)
    v.tick(4, 0, true)
    v.observe(10000, [], [], back)
    const lines = []
    let earliest = 18000
    for (let t = 10000; t <= 120000; t += 100) {
      v.event('hurt', t)
      const line = v.tick(4, t, false)
      if (!line) continue
      assert.ok(t >= earliest)
      earliest = t + v.duration + 5000
      lines.push(line)
    }
    assert.deepEqual(lines, [back ? replies.back : pools[4][0], ...farewell])
  }
})

test('最终追逐 · 擦身不受伤，同一追兵连续近身才攻击，隔墙或离开重置', () => {
  const actor = {}
  const tick = (x, y = 0, clear = true, dt = 0.1) =>
    chaseContact(actor, { x, y, z: 0 }, { x: 0, y: 0, z: 0 }, () => clear, dt)
  for (const x of [-4, -1.2, 0, 1.2, 4]) assert.equal(tick(x), false)
  assert.equal(tick(0, 0, true, 10), false)
  for (const reset of [() => tick(0, 3), () => tick(4), () => tick(0, 0, false)]) {
    for (let i = 0; i < 7; i++) assert.equal(tick(2), false)
    assert.equal(reset(), false)
    assert.equal(actor.windup, 0)
  }
  for (let i = 0; i < 8; i++) assert.equal(tick(2.8), false)
  assert.equal(tick(2.8), true)
})

test('管理员答案跟随电报重试、清点顺序、联动房间和首次开机后的密钥轮换', () => {
  const task = kind => createTask(kind, [0, 1], 21, 0)
  const radio = task('radio')
  for (radio.attempt of [0, 1]) {
    const digits = broadcast(radio)
    assert.equal(taskAnswer(radio, 0), digits.slice(0, 5) + ' · ' + digits.slice(5))
  }
  const [books, tables, pots] = inventory(21)
  assert.equal(taskAnswer(task('count'), 0), `书架 ${books} · 长桌 ${tables} · 盆栽 ${pots}`)
  const circuit = task('circuit')
  assert.equal(taskAnswer(circuit, 0), '同时按住 ' + circuit.rooms.join('、'))
  const code = task('code')
  assert.ok(taskAnswer(code, 65000).startsWith(password(code, 0)))
  code.at = 65000
  code.revealed = true
  for (const t of [94999, 95000]) assert.ok(taskAnswer(code, t).startsWith(password(code, t)))
  assert.match(taskAnswer(code, 95000), /30 秒后更新/)
  code.seats.pop()
  assert.ok(taskAnswer(code, 95000).startsWith(password(code, code.at) + ' · 固定'))
})

test('室内攻击按走廊和内墙判定，管理员可在窄楼层安全刷怪', () => {
  const blocks = [{ x: 0, z: 0, base: 0, h: 12, w: 17, d: 19, c: 1, s: 0 }]
  const eye = { x: 0, y: 5.54, z: 0 }, chest = { ...eye, x: 2.8 }
  const ground = { collision: () => false }
  const sight = indoors => monsterSight(ground, blocks, indoors, 4.14, eye, chest)
  assert.equal(sight(false), false)
  assert.equal(sight(true), true)
  const m = { seen: 0, windup: 0 }
  for (let i = 0; i < 30; i++) attackReady(m, true, sight(true), .1)
  assert.ok(m.windup >= 1.2)
  ground.collision = (x, z, y, pad, floor) => floor === 4.14 && x >= 1 && x <= 1.5
  assert.equal(sight(true), false)
  assert.equal(attackReady(m, true, sight(true), .1), false)
  for (const kind of [0, 1, 2, 3]) {
    const max = kind === 0 ? 9 : 5
    const site = summonSite(0, 0, 0, (x,z) => Math.hypot(x,z) > max, kind, true)
    assert.ok(site)
    assert.equal(spawnClear(kind,site.x,site.z,4.14,[{pose:[0,0,0,0,0,4.14]}],4.7,true), true)
    assert.equal(spawnClear(kind,site.x,site.z,4.14,[{pose:[site.x,site.z,0,0,0,4.14]}],4.7,true), false)
  }
})

test('普通阶段前摇半秒，最终追逐缩短范围并近身前摇为 0.9 秒', () => {
  for (const [kind, normal, reach] of [[1, 4, 3.4], [2, 4, 3.4], [3, 3.6, 3]]) {
    assert.equal(attackReach(kind), normal)
    assert.equal(attackReach(kind, true), reach)
    for (const finale of [false, true]) {
      const m = { seen: 1.5, windup: 0 }
      const frames = finale ? 54 : 30
      for (let i = 1; i <= frames; i++)
        assert.equal(finale
          ? chaseContact(m, {x:2,y:0,z:0}, {kind,x:0,y:0,z:0}, () => true, 1/60)
          : attackReady(m, true, true, 1/60), i === frames)
    }
    const track = {}
    const tick = x => chaseContact(track, { x, y: 0, z: 0 }, { kind, x: 0, y: 0, z: 0 }, () => true, .1)
    for (let i = 0; i < 15; i++) assert.equal(tick(reach + .01), false)
    for (let i = 0; i < 8; i++) assert.equal(tick(reach - .01), false)
    assert.equal(tick(reach - .01), true)
  }
})

test('回头客允许同层接力注视，视线受阻或无人注视时锁定最近的可达玩家', () => {
  const m = { kind: 0, x: 0, z: 0 }
  const players = [18, 9, 6].map((z,seat) => ({seat, pose: [0, z, 0, 0, 0]}))
  const seen = (visible = () => true) => teammateWatching(m, players, 0, 0, visible)
  const closest = (eligible = () => true) => nextTarget(m, players, 0, 0, eligible)
  assert.equal(seen(), false)
  assert.equal(closest(), players[2])
  assert.equal(closest(p=>p.seat!==2), players[1])
  players[1].nightGear = [0,0,0,314]
  assert.equal(seen(() => false), false)
  players[1].pose[5] = 4
  assert.equal(seen(), false)
  players[1].pose[5] = 0
  for(let i=0;i<40;i++) assert.equal(watchedAway(m,seen(),.1), false)
  players[1].down = true
  assert.equal(seen(), false)
  players[2].pose[2] = Math.PI
  for(let i=0;i<39;i++) assert.equal(watchedAway(m,seen(),.1), false)
  assert.equal(watchedAway(m,seen(),.1), true)
  players[2].ghost = true
  assert.equal(seen(), false)
  assert.equal(closest(), undefined)
})

test('回头客被自己或队友盯住时，近身仍会蓄力，退远后才能重新注视驱散', () => {
  const m = { kind: 0, windup: 0, gazeTime: 7.9 }
  for (let i = 0; i < 30; i++) {
    assert.equal(watcherContact(m, true, true, .1, 0), false)
    assert.equal(m.gazeTime, 0)
    assert.ok(!m.searchOver)
  }
  assert.equal(m.windup, 3)
  assert.equal(watcherContact(m, true, true, .1, 0), false)
  assert.equal(watcherContact(m, false, true, .1, 0), false)
  assert.equal(watcherContact(m, true, true, .04, 0), true)
  for (let i = 0; i < 80; i++) assert.equal(watcherContact(m, true, false, .1, 0), false)
  assert.equal(m.windup, 0)
  assert.equal(m.searchOver, true)
})

test('最终追逐按朝向回收，后方22米、两侧30米、前方40米内保留', () => {
  for (const yaw of [0, Math.PI / 2, -1.3]) {
    for (const [angle, limit] of [[Math.PI, 22], [-Math.PI / 2, 30], [Math.PI / 2, 30], [0, 40]]) {
      const outside = d => outOfPursuit({
        x: 7 + d * Math.sin(yaw + angle), z: 9 + d * Math.cos(yaw + angle),
      }, 7, 9, yaw)
      assert.equal(outside(limit - 0.01), false)
      assert.equal(outside(limit + 0.01), true)
    }
  }
})

test('自然刷新的伪人给同层玩家留出接近距离，狭窄场地不贴脸补位', () => {
  for (const [indoors, preferred, minimum] of [[true, 20, 12], [false, 32, 22]]) {
    const find = blocked => encounterSites(0, 0, 0, 3, 1, indoors, blocked)
    assert.equal(find(() => false)[0].z, preferred)
    assert.deepEqual(find((x,z) => Math.hypot(x,z) >= minimum), [])
    const players = [{pose:[0,0,0,0,0,4]}, {pose:[0,preferred,0,0,0,4]}]
    const [site] = find((x,z,k) => !spawnClear(k,x,z,4,players,minimum))
    for (const {pose} of players)
      assert.ok(Math.hypot(site.x-pose[0],site.z-pose[1]) >= minimum)
  }
})

test('只有第二、三阶段延长怪物停留，追逐阶段仍按原时间结束室内搜索', () => {
  for (const stage of [1, 2, 3, 4]) {
    const extended = stage === 2 || stage === 3
    const lifetime = extended ? 36 : 26
    for (const kind of [0, 1, 3]) {
      const m = { kind, stage, start: 0, disguise: 1 }
      assert.equal(encounterExpired(m, lifetime - 0.01, 10), false)
      assert.equal(encounterExpired(m, lifetime, 10), true)
    }
    const mimic = { kind: 3, stage, start: 0, revealed: 4 }
    assert.equal(encounterExpired(mimic, 5, 15), true)
    assert.equal(encounterExpired(mimic, 12, 10), !extended)
    assert.equal(encounterExpired(mimic, 16, 10), true)
    const inspector = { kind: 2, stage, start: 0 }
    assert.equal(inspectionState(inspector, 3, false), 'wait')
    assert.equal(inspectionState(inspector, 8, false), extended ? 'wait' : 'leave')
    assert.equal(inspectionState(inspector, 10, false), 'leave')
    const m = { stage, x: 0, z: 0 }
    trackPlayer(m, 2, 4, 0, false)
    trackPlayer(m, 2, 4, 1.5, false)
    assert.equal(!!m.searchOver, !extended)
    trackPlayer(m, 2, 4, 4, false)
    assert.ok(m.searchOver)
  }
})

test('最终追逐 · 迎面硬穿会中招，侧绕、刚出拐角和贴脸刷新留有反应时间', () => {
  for (const fps of [30, 60, 120]) {
    const rush = (start, offset) => {
      const track = {}
      for (let i = 0; i <= (start + 4) * fps / 12; i++) {
        const player = { x: start - 12 * i / fps, y: 0, z: offset }
        if (chaseContact(track, player, {kind:3,x:0,y:0,z:0}, () => true, 1/fps)) return true
      }
      return false
    }
    assert.equal(rush(15, 0), true)
    assert.equal(rush(15, 1.5), false)
    assert.equal(rush(3, 0), false)
  }
  for (const indoor of [true,false]) {
    const batch = escapeBatch([],0,0,1,()=>0,()=>false,0,indoor)
    assert.ok(batch.length)
    for (const m of batch) assert.ok(Math.hypot(m.x,m.z) >= (indoor ? 9 : 15) - 1e-9)
  }
})
