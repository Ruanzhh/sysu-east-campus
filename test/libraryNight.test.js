import { strict as assert } from 'node:assert'
import test from 'node:test'
import { Texture, Scene } from 'three'
import { floorKit } from '../src/afterHours/builder.js'
import { shell } from '../src/afterHours/shell.js'
import { furnish } from '../src/afterHours/rooms.js'
import { presence } from '../src/afterHours/presence.js'
import {
  levels,
  views,
  spawnAt,
  liftLanding,
  traverse,
  move,
  nearby,
  overlaps,
  support,
  wells,
  lip,
  run,
  polar,
  west,
  east,
  north,
  south,
} from '../src/afterHours/plan.js'
import { start, end, inner, outer } from '../src/libraryRotunda.js'

// Use the same furniture, sliding leaves and obstacles as the rendered scene.
// Only the canvas-dependent font and rain atlases are unnecessary in Node.
const map = new Texture()
const assets = {
  press: { region: () => ({ map, l: 0, r: 1, t: 1, b: 0 }) },
  window: { map },
  glow: map,
  maps: [],
}
const floors = levels.map((_, i) => {
  const kit = floorKit(i, assets)
  shell(kit)
  furnish(kit)
  return kit.build()
})
const doors = floors.flatMap((f) => f.doors)
const poseAt = (name) => spawnAt(views.find((v) => v[0] === name))

test('闭馆后：全部导览落点可站立，交互目标在面前', () => {
  for (const view of views) {
    const p = spawnAt(view)
    assert.ok(traverse(floors, p, p.x, p.z), view[0])
  }
  assert.equal(nearby(floors[2], poseAt('用户培训室'))?.action.id, 311)
  assert.equal(nearby(floors[4], poseAt('旧书桌'))?.action, 'calendar')
  assert.equal(nearby(floors[1], poseAt('东侧电梯'))?.action, 'eastLift')
  assert.equal(nearby(floors[1], poseAt('自助借还'))?.action, 'phone')
  assert.equal(nearby(floors[0], poseAt('圆厅展台'))?.action, 'receipt')
})

test('闭馆后：报告厅投影、317 熄灯和书架脚步分别只触发一次，离开后不会串到别层', () => {
  const scene = new Scene()
  const visit = presence({ floors, scene })
  const sounds = []
  const audio = {
    play(name) {
      sounds.push(name)
    },
  }
  const step = (name, t) => visit.tick(poseAt(name), t, 0.05, audio)
  step('报告厅', 0)
  assert.equal(visit.projection, 0)
  step('报告厅', 2)
  assert.equal(visit.projection, 1)
  step('报告厅', 5)
  assert.equal(visit.projection, 2)
  step('南门圆厅', 6)
  assert.equal(visit.projection, 0)
  assert.equal(scene.children[0].visible, false)
  step('报告厅', 12)
  assert.equal(visit.projection, 0)
  step('317 室', 14)
  assert.equal(scene.children[0].visible, true)
  assert.equal(step('317 室', 17).w, 1)
  assert.equal(scene.children[0].visible, false)
  assert.equal(step('学人文库', 19).w, 0)
  const stacks = poseAt('高架书库')
  visit.tick({ ...stacks, x: 13.85 }, 20, 0.05, audio)
  assert.ok(!sounds.includes('stacks'))
  step('高架书库', 21)
  step('高架书库', 22)
  assert.equal(scene.children[0].visible, true)
  step('高架书库', 25)
  assert.equal(scene.children[0].visible, false)
  assert.deepEqual(sounds, ['relay', 'relay', 'knocks', 'stacks'])
})

test('闭馆后：45 间预约空间及 311 培训室的门可开关，两面均能操作和通行', () => {
  assert.equal(doors.length, 46)
  assert.equal(new Set(doors.map((d) => d.id)).size, 46)
  for (const f of floors)
    for (const d of f.doors) {
      const { s, c } = d.leaf
      const signedDistance = (p) => (p.x - d.x) * s + (p.z - d.z) * c
      const p = { x: d.x + s * 1.31, z: d.z + c * 1.31, y: levels[f.i], yaw: Math.atan2(-s, -c) }
      assert.ok(traverse(floors, p, p.x, p.z), d.id + ' 门外')
      assert.ok(nearby(f, p)?.action === d, d.id + ' 门外把手')
      const q = { ...p }
      move(floors, q, -s * 2.35, -c * 2.35)
      assert.ok(signedDistance(q) > 0, d.id + ' 闭门应阻挡')
      d.move(1)
      move(floors, p, -s * 2.35, -c * 2.35)
      assert.ok(signedDistance(p) < -0.95, d.id + ' 进门')
      p.yaw += Math.PI
      assert.ok(nearby(f, p)?.action === d, d.id + ' 门内把手')
      move(floors, p, s * 2.35, c * 2.35)
      assert.ok(signedDistance(p) > 1.2, d.id + ' 出门')
      d.move(0)
    }
})

test('闭馆后：推拉门正在关闭时，站在门洞中不会被夹住', () => {
  const visit = presence({ floors, scene: new Scene() })
  const f = floors[2],
    d = f.doors.find((d) => d.id === 311)
  d.t = 1
  d.move(1)
  const p = { x: d.x, z: d.z, y: levels[2], yaw: 0 }
  for (let k = 0; k < 18; k++) {
    visit.tick(p, k / 10, 0.1)
    assert.ok(!overlaps(d.leaf, p.x, p.z))
  }
  assert.equal(d.t, 1)
  d.move(0)
  d.t = 0
  d.open = false
})

// A quarter-metre flood from the east lift, without teleportation. A stair
// occupies only the landing on its own level, so flights are checked separately.
function reachableCells(f) {
  const nx = 4 * (east - west),
    nz = 4 * (south - north)
  const y = levels[f.i],
    home = liftLanding(f.i, 1)
  const seen = new Uint8Array(nx * nz)
  const queue = [Math.round((home.x - west) * 4) + nx * Math.round((home.z - north) * 4)]
  const cells = []
  for (let k = 0; k < queue.length; k++) {
    const n = queue[k]
    if (seen[n]) continue
    seen[n] = 1
    const x = (n % nx) * 0.25 + west,
      z = Math.floor(n / nx) * 0.25 + north
    if (support(x, z, y) !== y || f.walls.some((w) => overlaps(w, x, z))) continue
    cells.push({ x, z })
    for (const nd of [n - 1, n + 1, n + nx, n - nx]) if (!seen[nd]) queue.push(nd)
  }
  return cells
}
test('闭馆后：从每层电梯可步行前往所有房间、导览点、楼梯口和可调查物品', () => {
  for (const f of floors) {
    for (const d of f.doors) d.move(1)
    const cells = reachableCells(f)
    function reach(x, z, label) {
      assert.ok(
        cells.some((q) => (x - q.x) ** 2 + (z - q.z) ** 2 < 0.24 ** 2),
        f.i + 1 + 'F ' + label,
      )
    }
    for (const d of f.doors) reach(d.x - d.leaf.s * 1.25, d.z - d.leaf.c * 1.25, d.id)
    for (const [name, i, x, z] of views) if (i === f.i) reach(x, z, name)
    for (const side of [-1, 1]) {
      const h = liftLanding(f.i, side)
      reach(h.x, h.z, '电梯')
    }
    for (const x of wells) for (const s of [-1, 1]) reach(x + s * 1.2, lip - 0.66, '楼梯')
    for (const item of f.items)
      if (typeof item.action === 'string') {
        const canUse = cells.some((p) => {
          const dx = item.x - p.x,
            dz = item.z - p.z
          return (
            dx * dx + dz * dz < item.reach ** 2 &&
            nearby(f, { ...p, y: levels[f.i], yaw: Math.atan2(dx, dz) }) === item
          )
        })
        assert.ok(canUse, f.i + 1 + 'F ' + item.label)
      }
    for (const d of f.doors) d.move(0)
  }
})

function walkTo(p, x, z) {
  move(floors, p, x - p.x, z - p.z)
  assert.ok(Math.hypot(p.x - x, p.z - z) < 0.13, '卡在 ' + JSON.stringify(p))
}
test('闭馆后：两端折返梯和两侧弧梯均可双向步行，中庭不能踏空', () => {
  for (let i = 0; i < levels.length - 1; i++)
    for (const x of wells)
      for (const s of [-1, 1]) {
        const p = { x: x + 1.15 * s, z: lip - 0.76, y: levels[i + (s > 0 ? 1 : 0)] }
        walkTo(p, p.x, lip + run + 1.16)
        walkTo(p, x - 1.15 * s, lip + run + 1.16)
        walkTo(p, p.x, lip - 0.76)
        assert.equal(p.y, levels[i + (s > 0 ? 0 : 1)])
      }
  for (const s of [-1, 1])
    for (const forward of [true, false]) {
      let p
      for (let k = 0; k <= 96; k++) {
        const t = start - 0.1 + ((forward ? k : 96 - k) / 96) * (end - start + 0.2)
        const [x, z] = polar((inner + outer) / 2, t * s)
        if (!p) p = { x, z, y: levels[forward ? 0 : 1] }
        walkTo(p, x, z)
      }
      assert.equal(p.y, levels[forward ? 1 : 0])
    }
  for (const y of levels.slice(1)) assert.equal(support(0, 0, y), undefined)
})
