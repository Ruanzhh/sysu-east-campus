import { strict as assert } from 'node:assert'
import test from 'node:test'
import { Box3, Texture, Scene, Raycaster, Vector3 } from 'three'
import { floorKit } from '../src/afterHours/builder.js'
import { finish } from '../src/afterHours/light.js'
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

test('闭馆后：合批保留每件家具的材质和每本书的书脊范围', () => {
  function materials(floor) {
    const ids = new Set()
    let group = 0
    floor.room.traverse((o) => {
      if (!o.isMesh) return
      const { position, aSurface, aProfile } = o.geometry.attributes
      if (o.isInstancedMesh) {
        assert.equal(aSurface.itemSize, 2)
        assert.equal(aSurface.count, o.count)
        for (let i = 0; i < o.count; i++) ids.add(aSurface.getX(i))
      } else if (aProfile) {
        assert.equal(aProfile.count, position.count)
        assert.equal(aProfile.itemSize, 3)
        for (let i = 0; i < position.count; i++) {
          const id = aProfile.getZ(i)
          ids.add(id)
          if (id === finish.spine) group = Math.max(group, aProfile.getX(i))
        }
      }
    })
    return { ids, group }
  }
  const stacks = materials(floors[3])
  assert.ok(stacks.group > 1)
  for (const id of [finish.terrazzo, finish.steel, finish.shelf, finish.cloth, finish.pages])
    assert.ok(stacks.ids.has(id))
  const seminar = materials(floors[2])
  for (const id of [finish.oak, finish.plaster, finish.board, finish.paper, finish.glass])
    assert.ok(seminar.ids.has(id))
})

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

test('闭馆后：隔墙或低头不会提前消耗人影，书库停电只出现一次并缓慢复明', () => {
  const scene = new Scene()
  const visit = presence({ floors, scene })
  const sounds = []
  const step = (p, t) => visit.tick(p, t, 0.016, { play: (name) => sounds.push(name) }).w
  const window = poseAt('317 室')
  // Inside 318, looking straight through the partition at the table.
  step({ ...window, x: 8.3, z: -21.42, yaw: -Math.PI / 2 }, 0)
  step({ ...window, x: 2.12, z: -17.6, yaw: 2.85 }, 1)
  step({ ...window, pitch: -1.05 }, 2)
  assert.deepEqual(sounds, [])
  assert.equal(step(window, 4), 0)
  assert.equal(step(window, 6.3), 1)
  const stacks = poseAt('高架书库')
  step({ ...stacks, z: -8.23, pitch: -0.92 }, 8)
  assert.deepEqual(sounds, ['knocks'])
  step(stacks, 9)
  const stride = floors[3].stride
  // Include heel strike, mid-stance and toe-off for both legs.
  let previous = 0
  for (let t = 9.38; t < 10.97; t += 1 / 30) {
    const dim = step(stacks, t)
    if (t <= 10.5) assert.equal(dim, 0)
    assert.ok(dim >= previous && dim <= 1)
    previous = dim
    assert.equal(stride.w, 1)
    const foot = new Box3().setFromObject(scene.children[0], true).min.y
    assert.ok(Math.abs(foot - levels[3]) < 0.008, '鞋底与地面高度不符 ' + foot)
  }
  assert.equal(step(stacks, 11.1), 1)
  assert.equal(stride.w, 0)
  const fading = step(stacks, 11.85)
  assert.ok(fading > 0 && fading < 1)
  assert.equal(step(stacks, 13), 0)
  assert.deepEqual(sounds, ['knocks', 'stacks'])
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
test('闭馆后：四楼缺书处能看穿两面书架，不能穿墙；顺着书走到归架车后仍可直行', () => {
  const f = floors[3],
    p = poseAt('高架书库')
  f.room.updateMatrixWorld(true)
  const meshes = []
  f.contents.traverse((o) => {
    if (o.isMesh) meshes.push(o)
  })
  const blocked = (z) => {
    const eye = new Vector3(p.x, p.y + 1.615, z)
    const ray = new Raycaster(eye, new Vector3(1, 0, 0), 0.01, 2.4)
    return ray.intersectObjects(meshes, false).length > 0
  }
  assert.equal(blocked(-7.9), false)
  assert.equal(blocked(-8.4), true)
  assert.equal(traverse(floors, p, 17.962, -7.9), false)
  walkTo(p, p.x, -8.23)
  assert.equal(nearby(f, p)?.action, 'slip')
  for (const z of [-3.2, -2.7, -2.12]) {
    walkTo(p, p.x, z)
    assert.equal(nearby(f, p)?.action, 'returns')
  }
  assert.equal(traverse(floors, p, 17.565, -1.109), false)
  walkTo(p, p.x, 10.78)
})

test('闭馆后：317 室可从导览终端走进门，分别读面试稿和预约单，再绕长桌回到走廊', () => {
  const f = floors[2],
    d = f.doors.find((d) => d.id === 317)
  const p = { x: -0.39, z: -16.56, y: levels[2], yaw: Math.PI }
  assert.equal(nearby(f, p)?.action, 'map')
  walkTo(p, d.x, -16.6)
  assert.equal(nearby(f, p)?.action, d)
  d.move(1)
  try {
    walkTo(p, d.x, -19.32)
    walkTo(p, 2.59, -20.82)
    assert.equal(nearby(f, p)?.action, 'drafts')
    walkTo(p, 3.57, -20.81)
    assert.equal(nearby(f, p)?.action, 'booking')
    walkTo(p, 0.65, -20.81)
    walkTo(p, 0.65, -24.12)
    walkTo(p, 1.54, -25.02)
    walkTo(p, 5.97, -25.02)
    walkTo(p, 5.97, -20.11)
    walkTo(p, d.x, -20.11)
    walkTo(p, d.x, -16.6)
  } finally {
    d.move(0)
  }
})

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
