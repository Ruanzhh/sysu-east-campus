import { proximity } from '../src/shift/radio.js'
import { gameApp } from '../online/app.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  landing,
  reflection,
  nextFloor,
  itinerary,
  layout,
  spawn,
  visible,
  route,
  point,
  at,
  space,
  move,
  flood,
  tile,
  heading,
} from '../src/shift/layout.js'
import {
  newShift,
  advance,
  interactable,
  checked,
  person,
  pump,
  unlocked,
  voltage,
  margin,
  walkingSpeed,
} from '../src/shift/rules.js'

function solve(round, n) {
  let path = ''
  for (let i = 0; i < 3; i++) while (pump(round, n.index, path)[i]) path += i
  return path
}
const pose = (map, i = map.start) => [...Object.values(point(map, i)), 0, 0, 0, map.level + 1]
test('错层 · 250 个种子四层连通，出生点与机关可达，泵房有就近避险点，暗门确实缩短路程', () => {
  for (let round = 22000; round < 22250; round++) {
    for (let level = 0; level < 4; level++) {
      const m = layout(round, level),
        d = flood(m, m.start)
      assert.ok(m.cells.every((i) => d[i] >= 0))
      for (let k = 0; k < 6; k++) {
        const p = spawn(m, k)
        assert.ok(space(m, p.x, p.z))
      }
      for (const n of m.nodes)
        assert.equal(interactable(newShift(round, level), m, { taken: 0 }, point(m, n.i)), n)
      if (level === 3) {
        assert.equal(m.path[0], m.start)
        assert.equal(m.path.at(-1), m.gate)
        assert.ok(((m.path.length - 1) * tile) / 6.6 < 55)
        continue
      }
      const seam = m.nodes.find((n) => n.type === 'seam')
      assert.ok(route(m, seam.i, seam.other).length > 3)
      assert.ok(!visible(m, point(m, seam.i), point(m, seam.other)))
      if (level === 0) assert.equal(m.tasks.filter((n) => n.minute === 17).length, 2)
      if (level === 1) {
        const pads = [...m.dry].map((i) => flood(m, i))
        assert.ok(m.cells.every((i) => pads.some((d) => d[i] <= 2)))
        for (const n of m.tasks) assert.deepEqual(pump(round, n.index, solve(round, n)), [0, 0, 0])
      }
      if (level === 2) assert.equal(m.code, m.order.map((i) => m.tasks[i].digit).join(''))
    }
  }
  assert.notDeepEqual(layout(1, 0).open, layout(2, 0).open)
})
test('错层 · 冲刺不能穿过隔墙，隐藏通路由交互触发，错误层号无效', () => {
  const m = layout(5500, 0),
    n = m.nodes.find((n) => n.type === 'seam'),
    to = point(m, n.other)
  const a = person(0, pose(m, n.i), m),
    s = newShift(5500)
  const p = { ...a }
  move(m, p, to.x - p.x, to.z - p.z)
  assert.equal(at(m, p), n.i)
  const cmd = { seat: 0, type: 'use', arg: { id: n.id }, id: 1, level: 1 }
  advance(s, 5500, [a], 1, cmd)
  assert.equal(s.archive, 0)
  advance(s, 5500, [a], 2, { ...cmd, level: 0 })
  assert.equal(s.archive, 1)
  assert.equal(s.people[0].warp.i, n.other)
})
test('错层 · 机关状态可重演，不能从锁门、错误时间或伪造输入跳关，每人单独乘车', () => {
  for (let round = 6666; round < 6690; round++) {
    let s = newShift(round),
      time = 0
    for (const level of itinerary) {
      assert.equal(s.level, level)
      const m = layout(round, level)
      function use(n, answer) {
        const a = person(0, pose(m, n.i), m)
        s = advance(s, round, [a], (time += 0.15), {
          level,
          seat: 0,
          id: 1 + (s.people[0]?.ack || 0),
          type: 'use',
          arg: { id: n.id, answer, lap: s.lap },
        })
        return a
      }
      if (level === landing) {
        use(m.nodes[1 - reflection(round, s.lap).right])
        assert.equal(s.done, 0)
        assert.ok(s.mistake)
        for (let j = 0; j < 2; j++) use(m.nodes[reflection(round, s.lap).right])
        assert.equal(s.level, nextFloor(landing))
        continue
      }
      if (level === 3) {
        assert.ok(use(m.exit).escaped)
        assert.equal(s.escaped, 1)
        break
      }
      use(m.exit, m.code)
      assert.equal(s.level, level)
      for (const n of m.tasks) {
        if (n.type === 'valve') {
          for (const text of [null, '__', '3', '012'.repeat(14)]) {
            use(n, text)
            assert.ok(!checked(s, n))
          }
        }
        use(n, n.type === 'valve' ? solve(round, n) : undefined)
        assert.ok(checked(s, n))
        if (n.type === 'clock') assert.equal(s.noise.error, n.minute !== 17)
      }
      if (level === 2) {
        use(m.exit, '111')
        assert.ok(s.noise.error)
        assert.equal(s.level, level)
        assert.ok(!unlocked(s, m))
      }
      use(m.exit, m.code)
      assert.equal(s.level, nextFloor(level))
    }
  }
})
test('错层 · 脚步和手电分别引起追击，第三层可由旁人注视制止攻击，转身后有前摇', () => {
  for (const level of [0, 1, 2]) {
    const m = layout(82, level),
      s = newShift(82, level),
      a = person(0, pose(m), m)
    const h = s.hunter
    Object.assign(h, { x: a.x, z: a.z - 6.5 })
    a.speed = 1
    advance(s, 82, [a], 10)
    s.at = 12
    if (level === 0) a.speed = 6
    if (level === 1) s.people[0].lamp = true
    a.yaw = Math.PI
    advance(s, 82, [a], 12.1)
    assert.equal(h.mode, 'hunt')
    h.z = a.z - 1
    if (level === 2) {
      const b = person(1, pose(m), m)
      b.yaw = heading(b, h)
      advance(s, 82, [a, b], 12.95)
      advance(s, 82, [a, b], 13.8)
      assert.equal(h.mode, 'still')
      assert.equal(a.hp, 100)
    }
    advance(s, 82, [a], s.at + 0.8)
    assert.equal(a.hp, 100)
    advance(s, 82, [a], s.at + 0.4)
    assert.equal(a.hp, 62)
    advance(s, 82, [a], s.at + 1)
    assert.equal(a.hp, 62)
  }
})
test('错层 · 柜子单人占用，柜内避险，铃铛可以引开追踪，急救不能跨墙', () => {
  const m = layout(231, 0),
    s = newShift(231),
    n = m.nodes.find((n) => n.type === 'locker')
  const a = person(0, pose(m, n.i), m),
    b = person(1, pose(m, n.i), m)
  const act = (seat, id, type = 'use') =>
    advance(s, 231, [a, b], s.at + 0.3, { seat, id, level: 0, type, arg: { id: n.id } })
  act(0, 1)
  act(1, 1)
  assert.ok(s.people[0].hidden)
  assert.ok(!s.people[1].hidden)
  s.at = 14
  Object.assign(s.hunter, point(m, n.i))
  b.hp = 0
  advance(s, 231, [a, b], 14.8)
  assert.notEqual(s.hunter.mode, 'hunt')
  act(0, 2)
  const seam = m.nodes.find((q) => q.type === 'seam')
  Object.assign(a, point(m, seam.i))
  Object.assign(b, point(m, seam.other))
  act(0, 3, 'rescue')
  assert.equal(b.hp, 0)
  Object.assign(b, point(m, seam.i))
  act(0, 4, 'rescue')
  assert.equal(b.hp, 50)
  assert.equal(a.kits, 0)
  Object.assign(b, spawn(m, 1))
  Object.assign(s.hunter, spawn(m, 1))
  act(1, 2, 'ring')
  advance(s, 231, [a, b], s.at + 0.3)
  assert.equal(s.hunter.mode, 'lure')
  assert.equal(s.people[1].bells, 0)
})
test('错层 · 电击按预警生效且黄台绝缘，末班接驳限时且冲刺不限耐力', () => {
  const m = layout(73, 1),
    s = newShift(73, 1),
    a = person(
      0,
      pose(
        m,
        m.cells.find((i) => !m.dry.has(i)),
      ),
      m,
    )
  const b = person(1, pose(m), m)
  advance(s, 73, [a, b], 16.8)
  assert.ok(voltage(s) < 1)
  advance(s, 73, [a, b], 17.1)
  assert.equal(a.hp, 78)
  assert.equal(b.hp, 100)
  const tunnel = layout(73, 3),
    t = newShift(73, 3),
    runner = person(0, pose(tunnel), tunnel)
  advance(t, 73, [runner], 12.2)
  assert.ok(margin(t, tunnel, runner) < 0)
  assert.equal(runner.hp, 45)
  assert.ok(walkingSpeed({ air: 0 }, true, false, 3) > 6)
})

test('错层 · 近讲在无阻隔通道衰减，穿墙后八米截断，说话会暴露静止玩家', () => {
  const open = new Uint8Array(100).fill(1),
    hall = { open, w: 10, h: 10 }
  const a = point(hall, 11),
    b = point(hall, 13)
  assert.equal(proximity(hall, a, a), 1)
  assert.ok(Math.abs(proximity(hall, a, b) - 0.6) < 1e-6)
  assert.equal(proximity(hall, a, point(hall, 17)), 0)
  open[12] = 0
  assert.ok(proximity(hall, a, b) > 0 && proximity(hall, a, b) < 0.05)
  assert.equal(proximity(hall, a, point(hall, 14)), 0)
  for (const level of [0, 1]) {
    const m = layout(82, level),
      s = newShift(82, level),
      actor = person(0, pose(m), m)
    Object.assign(s.hunter, { x: actor.x, z: actor.z - 6.5 })
    advance(s, 82, [actor], 10)
    s.at = 12
    advance(s, 82, [actor], 12.05)
    assert.notEqual(s.hunter.mode, 'hunt')
    s.people[0].speech = s.at + 0.4
    advance(s, 82, [actor], 12.1)
    assert.equal(s.hunter.mode, 'hunt')
    advance(s, 82, [actor], 12.6)
    assert.notEqual(s.hunter.mode, 'hunt')
  }
})

test('错层 · 只有本站能申请麦克风，音频模块不为其他路径或脚本放宽策略', async () => {
  const app = gameApp('<main></main>')
  const request = (path, method = 'GET') =>
    app.fetch(new Request('https://campus.example' + path, { method }), {})
  const main = await request('/')
  const policy = main.headers.get('Permissions-Policy')
  assert.match(policy, /microphone=\(self\)/)
  assert.match(policy, /camera=\(\)/)
  const csp = main.headers
    .get('Content-Security-Policy')
    .split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith('script-src'))
  assert.equal(csp, "script-src 'unsafe-inline' https://campus.example/shift-input.js")
  const script = await request('/shift-input.js')
  assert.match(script.headers.get('Content-Type'), /javascript/)
  assert.equal(script.headers.get('Cross-Origin-Resource-Policy'), 'same-origin')
  assert.match(await script.text(), /registerProcessor\('shift-input'/)
  assert.equal((await request('/shift-input.js', 'POST')).status, 404)
  assert.equal((await request('/src/shift/radio.js')).status, 404)
})

test('错层 · 难度改变清醒消耗、受击和追赶速度，不改变机关答案', () => {
  const m = layout(918, 0),
    entries = [0, 1, 2].map((difficulty) => {
      const s = newShift(918, 0, 0, null, difficulty),
        a = person(0, pose(m), m)
      advance(s, 918, [a], 4)
      const focus = s.people[0].focus
      s.at = 30
      Object.assign(s.hunter, { x: a.x, z: a.z - 5 })
      a.speed = 6
      advance(s, 918, [a], 30.2)
      const z = s.hunter.z
      advance(s, 918, [a], 31.05)
      advance(s, 918, [a], 31.6)
      return { hp: a.hp, z, focus }
    })
  for (let i = 1; i <= 2; i++) {
    assert.ok(entries[i].z > entries[i - 1].z)
    assert.ok(entries[i].focus < entries[i - 1].focus)
    assert.ok(entries[i].hp < entries[i - 1].hp)
  }
  assert.equal(newShift(918, 0, 0, null, 99).difficulty, 1)
})
