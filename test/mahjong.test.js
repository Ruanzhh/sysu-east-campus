import { test } from 'node:test'
import assert from 'node:assert/strict'
import { winning, emptyTable, move, view } from '../online/mahjong.js'
import { memoryDB } from '../online/preview.js'
import { roomAPI } from '../online/room.js'
import { freshToken } from '../src/room-protocol.js'

test('川麻判胡回溯、清一色、七对、定缺、跨花色和副露', () => {
  assert.equal(winning([0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9], 2), '平胡')
  assert.equal(winning([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6], 1), '清一色 · 七对')
  assert.equal(winning([0, 0, 0, 0, 1, 1, 2, 2, 9, 9, 10, 10, 11, 11], 2), '龙七对')
  const triplets = [0, 0, 0, 1, 1, 1, 2, 2, 2, 9, 9, 9, 12, 12]
  assert.equal(winning(triplets, 2), '对对胡')
  assert.equal(winning(triplets, 1), null)
  assert.equal(winning([7, 8, 9, 1, 2, 3, 1, 2, 3, 10, 11, 12, 13, 13], 2), null)
  assert.equal(
    winning([1, 1], 2, [
      [2, 2, 2, 2],
      [3, 3, 3],
      [4, 4, 4],
      [9, 9, 9],
    ]),
    '金钩钓',
  )
})
const users = Array.from({ length: 4 }, (_, id) => ({ id, name: '好友' + id }))
function start(n) {
  const g = emptyTable()
  for (const p of users.slice(0, n)) move(g, p, { action: 'sit' })
  move(g, users[0], { action: 'start' })
  return g
}
test('2 至 4 人纯真人牌局，换牌、定缺、摸打至流局，108 张不重不漏', () => {
  for (const n of [2, 3, 4]) {
    const g = start(n)
    for (const p of users.slice(0, n)) {
      const h = g.seats[p.id].hand
      assert.throws(() => move(g, p, { action: 'exchange', tiles: [0, 1, 9] }))
      const tiles = [0, 1, 2]
        .map((k) => h.filter((t) => Math.floor(t / 9) === k))
        .find((a) => a.length >= 3)
      move(g, p, { action: 'exchange', tiles: tiles.slice(0, 3) })
    }
    for (const p of users.slice(0, n)) move(g, p, { action: 'choose', tile: 0 })
    assert.equal(g.seats[0].hand.length, 14)
    assert.throws(() => move(g, users[1], { action: 'discard', tile: g.seats[1].hand[0] }))
    while (g.phase !== 'end') {
      if (g.phase === 'react') {
        const i = g.seats.findIndex((s) => s.reply === null)
        move(g, users[i], { action: 'pass' })
      } else {
        const h = g.seats[g.turn].hand
        move(g, users[g.turn], { action: 'discard', tile: h.find((t) => t < 9) ?? h[0] })
      }
    }
    const all = g.seats.flatMap((s) => [...s.hand, ...s.river])
    assert.equal(all.length, 108)
    for (let t = 0; t < 27; t++) assert.equal(all.filter((x) => x === t).length, 4)
  }
})
test('一炮多响优先于碰，已胡者不再摸牌', () => {
  const g = start(4)
  g.phase = 'play'
  for (const s of g.seats) s.missing = 2
  g.seats[0].hand = [8, 0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13]
  g.seats[1].hand = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 8]
  g.seats[2].hand = [6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 0, 0]
  g.seats[3].hand = [8, 8, 0, 1, 2, 3, 4, 5, 14, 15, 9, 10, 11]
  move(g, users[0], { action: 'discard', tile: 8 })
  move(g, users[3], { action: 'pong' })
  for (const u of users.slice(1, 3)) move(g, u, { action: 'hu' })
  assert.ok(g.seats[1].win && g.seats[2].win)
  assert.equal(g.turn, 3)
  assert.equal(g.seats[3].groups.length, 0)
  assert.deepEqual(view(g, 1).actions, [])
})
test('联机牌桌隐藏暗牌、凭证与牌墙，拒绝旁人操作和重复提交', async (t) => {
  const db = await memoryDB()
  t.after(() => db.close())
  const seats = [freshToken(), freshToken(), freshToken()]
  let room
  async function send(i, cmd) {
    const r = await roomAPI(
      new Request('https://campus.example/api/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'mahjong', session: seats[i], room, ...cmd }),
      }),
      db,
    )
    return r.json()
  }
  room = (await send(0, { op: 'create', sequence: 1, pose: [-85.149, 892.714, 0, 0, 0, 9.45] })).room
  await send(1, { op: 'join', sequence: 1, pose: [-85.149, 892.714, 0, 0, 0, 9.45] })
  assert.equal((await send(2, {})).error, 'expired')
  await send(0, { action: 'sit', rev: 0 })
  await send(1, { action: 'sit', rev: 1 })
  assert.equal((await send(1, { action: 'start', rev: 2 })).error, 'illegal')
  const { table } = await send(0, { action: 'start', rev: 2 })
  assert.equal(table.seats[0].hand.length, 13)
  assert.equal(table.seats[1].hand, undefined)
  assert.equal(table.wall, undefined)
  assert.equal(table.seats[0].id, undefined)
  assert.equal((await send(0, { action: 'start', rev: 2 })).error, 'stale')
  assert.equal((await send(1, {})).table.seats[0].hand, undefined)
})

test('明杠、暗杠和补杠后由杠牌者补摸一张', () => {
  for (const kind of ['明杠', '暗杠', '补杠']) {
    const g = start(2)
    g.phase = 'play'
    g.wall = [15, 16]
    for (const s of g.seats) s.missing = 2
    const p = g.seats[0]
    p.hand = [0, 1, 2, 3, 4, 5, 6, 7, 9, 10]
    if (kind === '明杠') {
      g.turn = 1
      g.seats[1].hand = [8, 0, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13]
      p.hand.push(8, 8, 8)
      move(g, users[1], { action: 'discard', tile: 8 })
      move(g, users[0], { action: 'kong' })
      assert.deepEqual(g.seats[1].river, [])
    } else {
      if (kind === '补杠') p.groups.push([8, 8, 8])
      else p.hand.push(8, 8, 8)
      p.hand.push(8)
      p.drawn = 8
      assert.deepEqual(view(g, 0).quads, [8])
      move(g, users[0], { action: 'quad', tile: 8 })
    }
    assert.deepEqual(p.groups, [[8, 8, 8, 8]])
    assert.equal(g.turn, 0)
    assert.equal(p.hand.length, 11)
    assert.equal(p.drawn, 16)
    assert.deepEqual(g.wall, [15])
  }
})
