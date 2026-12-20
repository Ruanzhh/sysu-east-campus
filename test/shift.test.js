import { shortRoute, orderedClocks } from './shiftRoute.js'
import { campusPoint, localPoint } from '../src/shift/sites.js'
import { validPose } from '../src/room-motion.js'
import { ending } from '../src/shift/operations.js'
import { proximity } from '../src/shift/radio.js'
import { gameApp } from '../online/app.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  landing,
  reflection,
  nextFloor,
  hub,
  floorHint,
  itinerary,
  lab,
  dorm,
  stacks,
  gym,
  canal,
  district,
  field,
  mirrorSteps,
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
  campusPose,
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
const pose = (map, i = map.start) => campusPose(map, point(map, i))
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
      if (level === 0) assert.equal(new Set(orderedClocks(m)).size, 2)
      if (level === 1) {
        // The former two 3.6 m tiles gave a maximum 7.2 m run to safety.
        const dry = new Set(m.dry)
        for (let step = 1; step * tile <= 7.2; step++)
          for (const i of [...dry]) for (const j of m.links[i]) dry.add(j)
        assert.ok(m.cells.every((i) => dry.has(i)))
        for (const n of m.tasks) assert.deepEqual(pump(round, n.index, solve(round, n)), [0, 0, 0])
      }
      if (level === 2) assert.equal(m.code, m.order.map((i) => m.tasks[i].digit).join(''))
    }
  }
  assert.deepEqual(layout(1, 0).open, layout(2, 0).open)
  assert.notDeepEqual(
    layout(1, 0).tasks.map((n) => n.minute),
    layout(2, 0).tasks.map((n) => n.minute),
  )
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
test('错层 · 十二个房间同步位置时互相隔离，兼容原先的五个楼层号', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(floorHint), [1, 2, 3, 4, 5])
  assert.equal(new Set(itinerary.map(floorHint)).size, 12)
  for (const level of itinerary) {
    const m = layout(7113, level)
    const packet = pose(m)
    for (const from of itinerary) {
      packet[5] = floorHint(from)
      assert.ok(packet[5] > 0 && packet[5] <= 10)
      assert.equal(person(0, packet, m).present, from === level)
    }
    packet[5] = 0
    assert.equal(person(0, packet, m).present, false)
  }
})
test('错层 · 机关状态可重演，不能从锁门、错误时间或伪造输入跳关，每人单独乘车', () => {
  for (let round = 6666; round < 6690; round++) {
    let s = newShift(round),
      time = 0
    for (const [step, level] of shortRoute.entries()) {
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
      if (level === hub) {
        const n = m.tasks.find((t) => t.to === shortRoute[step + 1])
        if (!s.pass) {
          use(m.tasks.find((t) => t.to === 3))
          assert.equal(s.level, hub)
        }
        use(n)
        assert.equal(s.level, n.to)
        continue
      }
      if (level === landing) {
        use(m.nodes[1 - reflection(round, s.done).right])
        assert.equal(s.done, 0)
        assert.ok(s.mistake)
        for (let j = 0; j < mirrorSteps; j++) use(m.nodes[reflection(round, s.done).right])
        assert.equal(s.level, nextFloor(landing))
        continue
      }
      if (level === 3) {
        assert.ok(use(m.exit).escaped)
        assert.equal(s.escaped, 1)
        assert.equal(ending(s).id, 1)
        break
      }
      use(m.exit, m.code)
      assert.equal(s.level, level)
      if (!level) {
        const [a, b] = orderedClocks(m)
        use(a)
        assert.ok(checked(s, a))
        use(m.tasks.find((n) => n !== a && n !== b))
        assert.equal(s.done, 0)
        assert.ok(s.noise.error)
      }
      for (const n of level === 0 ? orderedClocks(m) : m.tasks) {
        if (n.type === 'valve') {
          for (const text of [null, '__', '3', '012'.repeat(14)]) {
            use(n, text)
            assert.ok(!checked(s, n))
          }
        }
        use(n, n.type === 'valve' ? solve(round, n) : undefined)
        assert.ok(checked(s, n))
        if (n.type === 'clock') assert.equal(s.noise.error, false)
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
  const open = new Uint8Array(720).fill(1),
    hall = { open, w: 30, h: 24 }
  const a = point(hall, 31),
    b = { x: a.x + 7.2, z: a.z }
  assert.equal(proximity(hall, a, a), 1)
  assert.ok(Math.abs(proximity(hall, a, b) - 0.6) < 1e-6)
  assert.equal(proximity(hall, a, { x: a.x + 18, z: a.z }), 0)
  open[33] = 0
  assert.ok(proximity(hall, a, b) > 0 && proximity(hall, a, b) < 0.05)
  assert.equal(proximity(hall, a, { x: a.x + 8, z: a.z }), 0)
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

test('错层 · 一万组连廊都要求两种动作，同一扇门连选也走不通', () => {
  const variety = new Set()
  for (let round = 1; round <= 10000; round++) {
    const path = Array.from({ length: mirrorSteps }, (_, i) => {
      const cue = reflection(round, i)
      assert.equal(cue.right, Number(cue.wall !== cue.water))
      return cue.right
    })
    variety.add(path.join(''))
    assert.equal(new Set(path).size, 2)
  }
  assert.equal(variety.size, 6)
  const r = 91,
    m = layout(r, landing),
    a = person(0, pose(m), m)
  let s = newShift(r, landing)
  for (const [id, step] of [0, 1, 2].entries()) {
    const door = m.nodes[reflection(r, step).right ^ (step === 2 ? 1 : 0)]
    Object.assign(a, point(m, door.i))
    s = advance(s, r, [a], s.at + 0.15, {
      seat: 0,
      type: 'use',
      level: landing,
      id: id + 1,
      arg: { id: door.id, lap: s.lap },
    })
  }
  assert.equal(s.done, 0)
  assert.equal(s.level, landing)
  assert.ok(s.mistake)
  const n = m.nodes[reflection(r, 0).right]
  Object.assign(a, point(m, n.i))
  advance(s, r, [a], s.at + 0.1, {
    seat: 0,
    type: 'use',
    level: landing,
    id: 4,
    arg: { id: n.id, lap: 0 },
  })
  assert.equal(s.done, 0)
  assert.equal(s.lap, 3)
})

test('错层 · 100 组新区域的机关均可达，活动墙、人体和视线使用同一张图', () => {
  for (let r = 0; r < 100; r++)
    for (const l of [hub, lab, dorm, stacks, gym, canal, district]) {
      const m = layout(r, l),
        s = newShift(r, l)
      const d = flood(m, m.start)
      for (const n of m.nodes) {
        if (n.local) {
          assert.equal(l, hub)
          assert.ok(space(m, n.x, n.z))
          assert.equal(at(m, point(m, n.i)), n.i)
          assert.equal(m.tasks[n.index].to, n.to)
        } else {
          assert.ok(d[n.i] >= 0)
          assert.equal(m.open[n.i + m.delta[n.face]], 0, n.type + ' 后方不可穿过')
        }
        assert.equal(interactable(s, m, {}, point(m, n.i)), n)
      }
      for (let k = 0; k < 6; k++) {
        const start = spawn(m, k, { east: 42 })
        assert.ok(space(m, start.x, start.z))
        if (l === lab) assert.equal(at(m, start), k % 2 ? m.east : m.start)
      }
      if (l === lab) {
        assert.deepEqual([...m.leads].sort(), [0, 1, 2])
        assert.notDeepEqual(m.leads, [0, 1, 2])
        assert.equal(new Set(m.spectrum).size, 3)
      }
      if (!m.barriers) continue
      s.split = l === lab
      const wall = field(m, s)
      for (const b of m.barriers) {
        const { x, z } = point(m, b.i),
          horizontal = l === lab
        const p = { x: x - (horizontal ? tile : 0), z: z - (horizontal ? 0 : tile) }
        const q = { x: x + (horizontal ? tile : 0), z: z + (horizontal ? 0 : tile) }
        assert.equal(space(wall, x, z), !b.closed(s))
        assert.equal(visible(wall, p, q), !b.closed(s))
        move(wall, p, q.x - p.x, q.z - p.z)
        assert.equal(at(wall, p) === at(wall, q), !b.closed(s))
      }
      assert.ok(flood(wall, m.start)[m.gate] < 0)
      const opened = field(wall, {
        ...s,
        done: 3,
        turns: m.through?.map((k, i) => (k + 3 - m.lanes[i]) % 3),
      })
      assert.ok(flood(opened, m.start)[m.gate] > 0)
      assert.equal(field(opened, s), wall)
      assert.ok(flood(wall, m.start)[m.gate] < 0)
    }
})

function encounter(level, count = 1, round = 630) {
  const map = layout(round, level),
    s = newShift(round, level)
  const party = Array.from({ length: count }, (_, i) => person(i, pose(map), map))
  const tick = (dt = 0.1, cmd) => advance(s, round, party, s.at + dt, cmd)
  tick()
  const act = (seat, type, arg) => tick(0.04, { seat, level, type, arg, id: s.people[seat].ack + 1 })
  const use = (seat, n, answer) => {
    Object.assign(
      party.find((a) => a.seat === seat),
      point(map, n.i),
    )
    return act(seat, 'use', { id: n.id, answer, lap: s.lap })
  }
  return { map, s, party, tick, act, use }
}

test('错层 · 公教楼两人前后进梯共享点名条，换层后清除候梯状态', () => {
  for (const first of [0, 1]) {
    const { s, map, use, tick } = encounter(0, 2)
    const [a, b] = orderedClocks(map)
    use(first, a)
    use(first, map.exit)
    assert.match(s.people[first].note, new RegExp(b.minute + ' 分点名条'))
    assert.equal(s.people[first].waiting, false)
    use(1 - first, b)
    use(first, map.exit)
    tick(2)
    assert.ok(s.people[first].waiting && unlocked(s, map))
    const next = use(1 - first, map.exit)
    assert.equal(next.level, hub)
    assert.ok(Object.values(next.people).every((p) => !p.waiting))
  }
})

test('错层 · 有人候梯后转动书架不能让电梯断电', () => {
  const { s, map, use } = encounter(stacks, 2)
  s.done = 3
  use(0, map.exit)
  assert.ok(s.people[0].waiting)
  use(1, map.tasks[0])
  assert.deepEqual(s.turns, [0, 0])
  assert.equal(use(1, map.exit).level, gym)
})

test('错层 · 装备交接按数量扣减，无法穿墙、超载、重复领取或挤在同一落点', () => {
  const { map, s, party, act } = encounter(0, 2)
  const n = map.nodes.find((n) => n.type === 'seam')
  Object.assign(party[0], point(map, n.i))
  Object.assign(party[1], point(map, n.other))
  const a = s.people[0],
    b = s.people[1]
  act(0, 'drop', 1)
  const first = s.drops[0].id
  assert.equal(a.cells, 0)
  act(1, 'take', first)
  assert.equal(b.cells, 1)
  Object.assign(party[1], point(map, n.i))
  b.cells = 4
  act(1, 'take', first)
  assert.equal(s.drops.length, 1)
  b.cells = 1
  act(0, 'drop', 0)
  act(1, 'take', first)
  act(1, 'take', first)
  assert.equal(b.cells, 2)
  act(0, 'drop', 2)
  assert.equal(new Set(s.drops.map((d) => d.x)).size, 2)
  b.bottles = 4
  act(1, 'take', s.drops[1].id)
  assert.equal(b.bells, 2)
  assert.equal(s.drops.length, 1)
  act(1, 'scan')
  assert.equal(b.power, 92)
  act(1, 'scan')
  assert.equal(b.power, 92)
  b.power = 0
  b.scan = 0
  act(1, 'scan')
  assert.equal(b.scan, 0)
})

test('错层 · 换乘锁定同一站，掉线释放占用，通行证和扫描仪各有作用', () => {
  const { s, map, party, act, use, tick } = encounter(hub, 2)
  const [rain, light, , archive, , boat, city] = map.tasks
  use(0, archive)
  assert.equal(s.people[0].waiting, false)
  s.stamps = 3
  use(0, boat)
  assert.equal(s.people[0].waiting, false)
  s.pass = true
  use(0, boat)
  assert.equal(s.people[0].waiting, false)
  act(0, 'scan')
  assert.equal(s.people[0].power, 100)
  use(0, city)
  assert.equal(s.people[0].waiting, false)
  use(0, boat)
  assert.equal(s.people[0].board, boat.id)
  use(1, rain)
  assert.equal(s.people[1].waiting, false)
  party.shift()
  tick()
  assert.equal(s.people[0].waiting, false)
  const q = use(1, light)
  assert.equal(q.level, lab)
  assert.equal(q.split, false)
})

test('错层 · 分光实验室须同时在岗，离开台前断电，另一侧失去行动能力后可自救', () => {
  const { s, map, party, tick, use, act } = encounter(lab, 2)
  const [scope, receiver] = map.tasks
  const answer = map.leads.map((i) => map.spectrum[i]).join('')
  s.split = true
  s.east = 2
  use(0, scope)
  assert.ok(!s.link)
  act(0, 'scan')
  use(0, scope)
  assert.equal(s.link, 1)
  use(0, scope)
  assert.ok(s.sent > s.at)
  Object.assign(party[0], point(map, map.start))
  use(1, receiver, answer)
  assert.equal(s.done, 0)
  assert.ok(!s.link && !s.sent)
  use(0, scope)
  use(1, receiver, map.spectrum.join(''))
  assert.equal(s.done, 0)
  assert.ok(s.people[1].focus < 100)
  party[0].hp = 0
  tick()
  assert.equal(s.split, false)
  assert.ok(flood(field(map, s), map.start)[map.east] > 0)
  act(1, 'scan')
  // The first interaction at the downed operator is a rescue.
  use(1, scope)
  assert.equal(party[0].hp, 50)
  use(1, scope)
  use(1, receiver, answer)
  assert.equal(s.done, 1)
})

test('错层 · 移架有人时不会关门，打通两列后再移动会重新锁门', () => {
  const { s, map, party, use } = encounter(stacks, 2)
  const [first, second] = map.tasks
  const gate = map.barriers.find((g) => !g.closed(s))
  Object.assign(party[1], point(map, gate.i))
  use(0, first)
  assert.deepEqual(s.turns, [0, 0])
  assert.match(s.people[0].note, /有人/)
  Object.assign(party[1], point(map, map.start))
  for (const n of [first, second]) for (let i = 0; i < 2 && !checked(s, n); i++) use(0, n)
  assert.ok(unlocked(s, map))
  use(0, second)
  assert.ok(!unlocked(s, map))
})

test('错层 · 同一衣柜反复躲藏会被搜查，先敲门预警再破门', () => {
  const { map, s, use, tick, party } = encounter(0)
  const n = map.nodes.find((n) => n.type === 'locker')
  use(0, n)
  assert.equal(s.hunter.inspect, undefined)
  use(0, n)
  use(0, n)
  assert.ok(s.hunter.inspect)
  Object.assign(s.hunter, point(map, n.i))
  tick(13)
  assert.equal(s.hunter.mode, 'knock')
  assert.ok(s.people[0].knock > s.at)
  for (let i = 0; i < 6; i++) tick(0.5)
  assert.equal(s.people[0].hidden, 0)
  assert.equal(party[0].hp, 82)
})

test('错层 · 替床人先以同伴步速尾随，靠近后才追击，灯照到才会退', () => {
  const { s, map, party, act, tick } = encounter(dorm)
  const a = party[0],
    h = s.hunter
  Object.assign(h, { x: a.x, z: a.z - 9 })
  a.yaw = Math.PI
  tick(13)
  assert.equal(h.mode, 'shadow')
  tick(0.84)
  assert.equal(h.mode, 'hunt')
  act(0, 'lamp')
  tick()
  assert.notEqual(h.mode, 'still')
  a.yaw = 0
  tick()
  assert.equal(h.mode, 'still')
  assert.ok(space(map, h.x, h.z))
})
test('错层 · 错寝选错会从头判断，手电驱退替床人，红灯时持续亮灯会被发现', () => {
  const { map, s, tick, party, use, act } = encounter(dorm)
  const a = party[0],
    h = s.hunter
  use(0, map.tasks[map.rooms[0]])
  use(0, map.tasks[map.rooms[0]])
  assert.equal(s.done, 0)
  assert.ok(s.mistake)
  Object.assign(a, point(map, map.start))
  Object.assign(h, { x: a.x, z: a.z - 2 })
  a.yaw = 0
  tick(14.1)
  act(0, 'lamp')
  const before = h.z
  tick(0.32)
  assert.equal(h.mode, 'still')
  assert.ok(h.z < before)
  tick(10.5)
  tick(0.7)
  assert.ok(!s.people[0].lamp)
  assert.ok(a.hp < 100)
})

test('错层 · 体育馆红灯停步安全，抢跑受伤，红灯不能敲钟', () => {
  const { map, s, tick, party, use } = encounter(gym)
  const a = party[0],
    n = map.tasks[map.rhythm[0]]
  tick(15.1)
  assert.equal(a.hp, 100)
  use(0, n)
  assert.equal(s.done, 0)
  a.speed = 3
  tick(0.2)
  assert.ok(a.hp < 100)
  a.speed = 0
  tick(2.9)
  use(0, n)
  assert.equal(s.done, 1)
  use(0, n)
  assert.equal(s.done, 0)
  assert.equal(s.beat.wrong, true)
})
test('错层 · 泄压要按顺序，入水消耗氧气，上岸恢复。北站车未停稳时不能上车', () => {
  const q = encounter(canal),
    [first, second] = q.map.tasks
  q.use(0, second)
  assert.equal(q.s.done, 0)
  q.use(0, first)
  Object.assign(q.party[0], point(q.map, [...q.map.flooded][0]))
  q.s.people[0].power = 1
  q.act(0, 'lamp')
  assert.equal(q.s.people[0].lamp, true)
  for (let i = 0; i < 14; i++) q.tick(0.84)
  assert.equal(q.s.people[0].air, 0)
  assert.equal(q.s.people[0].power, 0)
  assert.equal(q.s.people[0].lamp, false)
  assert.ok(q.party[0].hp < 100)
  q.use(0, second)
  q.tick(1)
  assert.ok(q.s.people[0].air > 0)
  assert.ok(q.use(0, q.map.exit).escaped)
  const { map, s, tick, use } = encounter(district)
  for (const n of map.tasks) use(0, n)
  use(0, map.exit)
  assert.equal(s.escaped, 0)
  tick(14)
  use(0, map.exit)
  assert.equal(s.escaped, 1)
})

test('错层 · 每段出生点都落在东校实景，局部坐标往返无缩放，步行站点与直达站点保持独立', () => {
  const anchors = [
    [56, -179],
    [-114, -38],
    [-235, 144],
    [-407, 542],
    [118, -106],
    [0, -68],
    [114, -152],
    [-28, 819],
    [0, 37],
    [1, 247],
    [-141, -48],
    [0, -389],
  ]
  for (const [l, [x, z]] of anchors.entries()) {
    const m = layout(404, l),
      u = point(m, m.start),
      site = m.site,
      v = campusPoint(site, u.x, u.z)
    assert.ok(Math.hypot(x - v.x, z - v.z) < 2, site.name + JSON.stringify(v))
    for (const n of m.nodes) {
      const packet = campusPose(m, n)
      assert.ok(validPose(packet))
      const p = campusPoint(site, n.x, n.z),
        q = localPoint(site, p.x, p.z)
      assert.ok(Math.hypot(n.x - q.x, n.z - q.z) < 1e-8)
      assert.ok(Math.abs(Math.hypot(p.x - v.x, p.z - v.z) - Math.hypot(n.x - u.x, n.z - u.z)) < 1e-8)
    }
  }
  const { map, s, use } = encounter(hub, 2)
  const local = map.nodes.find((n) => n.local && n.to === 1)
  use(0, local)
  assert.equal(s.people[0].board, local.id)
  use(1, map.tasks[0])
  assert.equal(s.people[1].waiting, false)
  use(1, local)
  assert.equal(s.people[1].board, local.id)
})

test('错层 · 零点站向南走进生活区，联机坐标、朝向和地面标记保持一致', () => {
  const m = layout(404, hub)
  for (const [x, z] of [
    [0, -68],
    [-407, 542],
    [-28, 819],
    [-115, 1035],
    [-124, 1121],
  ]) {
    const p = localPoint(m.site, x, z)
    const i = at(m, p),
      mark = point(m, i)
    assert.ok(Math.hypot(p.x - mark.x, p.z - mark.z) < 0.01)
    const packet = campusPose(m, { ...p, yaw: 2.41, speed: 3 })
    assert.ok(Math.hypot(packet[0] - x, packet[1] - z) < 0.001)
    assert.ok(validPose(packet))
    const peer = person(2, packet, m)
    assert.ok(peer.present)
    assert.ok(Math.hypot(peer.x - p.x, peer.z - p.z) < 0.001)
    assert.ok(Math.abs(peer.yaw - 2.41) < 0.001)
  }
})
