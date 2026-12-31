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
  locked,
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
  receiptPrint: map,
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

test('闭馆后：北栏注视空椅才出现影子，西梯展幡挡住视线后椅子移位，转身展布复原', () => {
  const f = floors[0],
    scene = new Scene(),
    sounds = []
  const visit = presence({ floors, scene })
  const step = (p, t) => visit.tick(p, t, 0.05, { play: (name) => sounds.push(name) })
  const fabric = f.room.getObjectByName('西弧梯 · 树影')
  const chair = f.events.find((e) => e.type === 'chair')
  const rail = poseAt('北门回廊'),
    west = poseAt('西梯展幡')
  try {
    step({ ...rail, yaw: Math.PI }, 0)
    step(rail, 3)
    assert.equal(f.seat.z, 0)
    step(rail, 6)
    assert.equal(f.seat.z, 1)
    step({ ...west, z: -2.8 }, 7)
    assert.deepEqual(sounds, [])
    assert.equal(f.seat.x, 0.18)
    step(west, 7.4)
    step(west, 9.5)
    assert.equal(fabric.morphTargetInfluences[0], 1)
    assert.ok(Math.abs(f.seat.x + 1.19) < 0.01)
    assert.equal(f.seat.y, 0.98)
    step({ ...west, yaw: -1.4 }, 10)
    assert.equal(fabric.morphTargetInfluences[0], 0)
    assert.deepEqual(sounds, ['chair'])
  } finally {
    chair.move(0)
    f.seat.z = 0
    f.events.find((e) => e.type === 'fabric').press(0)
  }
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
  const actor = scene.children[0]
  actor.traverse((part) => assert.equal(part.layers.mask, 2))
  step('南门圆厅', 6)
  actor.traverse((part) => assert.equal(part.layers.mask, 1))
  assert.equal(visit.projection, 0)
  assert.equal(scene.children[0].visible, false)
  step('报告厅', 12)
  assert.equal(visit.projection, 0)
  step('317 室', 12.2)
  assert.equal(scene.children[0].visible, false)
  step('318 回望', 12.5)
  assert.equal(scene.children[0].visible, true)
  assert.equal(step('318 回望', 18.6).w, 1)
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
  const reflection = { visible: false, material: { opacity: 0 } }
  const visit = presence({ floors, scene, reflection })
  const sounds = []
  const step = (p, t) => visit.tick(p, t, 0.016, { play: (name) => sounds.push(name) }).w
  const window = poseAt('318 回望')
  // From 317 itself, behind a solid section, facing away and looking down.
  step({ ...window, x: 10.65, z: -20.42, yaw: -1.82 }, 0)
  step({ ...window, yaw: 1.55 }, 0)
  step({ ...window, x: 8.3, z: -21.42, yaw: -Math.PI / 2 }, 0)
  step({ ...window, x: 2.12, z: -17.6, yaw: 2.85 }, 1)
  step({ ...window, pitch: -1.05 }, 2)
  assert.deepEqual(sounds, [])
  assert.equal(step(window, 4), 0)
  assert.equal(reflection.visible, false)
  assert.equal(step(window, 6.3), 0)
  assert.equal(reflection.visible, true)
  assert.ok(reflection.material.opacity > 0.25)
  step({ ...window, x: 7.1 }, 6.4)
  assert.equal(reflection.visible, false)
  assert.equal(step(window, 10.3), 1)
  assert.equal(step(window, 12.8), 0)
  assert.equal(reflection.visible, false)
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

test('闭馆后：45 间预约空间及 311 培训室有真实门洞，只有 318 的外侧需要先从里面解锁', () => {
  assert.equal(doors.length, 46)
  assert.equal(new Set(doors.map((d) => d.id)).size, 46)
  for (const f of floors)
    for (const d of f.doors) {
      const { s, c } = d.leaf
      const signedDistance = (p) => (p.x - d.x) * s + (p.z - d.z) * c
      const p = { x: d.x + s * 1.31, z: d.z + c * 1.31, y: levels[f.i], yaw: Math.atan2(-s, -c) }
      assert.ok(traverse(floors, p, p.x, p.z), d.id + ' 门外')
      assert.ok(nearby(f, p)?.action === d, d.id + ' 门外把手')
      assert.equal(locked(d, p), d.id === 318)
      const q = { ...p }
      move(floors, q, -s * 2.35, -c * 2.35)
      assert.ok(signedDistance(q) > 0, d.id + ' 闭门应阻挡')
      d.move(1)
      move(floors, p, -s * 2.35, -c * 2.35)
      assert.ok(signedDistance(p) < -0.95, d.id + ' 进门')
      p.yaw += Math.PI
      assert.ok(nearby(f, p)?.action === d, d.id + ' 门内把手')
      assert.equal(locked(d, p), false)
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
    for (const [name, i, x, z, , , landing] of views) {
      if (i !== f.i) continue
      if (landing == null) reach(x, z, name)
      else {
        // A mid-flight viewpoint cannot belong to the flat-floor flood.
        // Walk to the first tread via the floor, then follow the real arc.
        const r = Math.hypot(x, z),
          angle = Math.atan2(x, z)
        const from = (i === 0 ? start - 0.045 : end + 0.045) * Math.sign(x)
        const origin = polar(r, from)
        reach(...origin, name + ' 梯口')
        const p = { x: origin[0], z: origin[1], y: levels[i] }
        for (let k = 1; k <= 52; k++) walkTo(p, ...polar(r, from + ((angle - from) * k) / 52))
        assert.equal(p.y, landing, name)
      }
    }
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
test('闭馆后：五楼格栅有实墙和入口，阅览廊两端都能触发，只有一名读者停笔回头', () => {
  const f = floors[4],
    p = poseAt('雨窗阅览廊')
  assert.equal(traverse(floors, { ...p }, 25, -7.45), false)
  const entry = { ...p, x: 23.1, z: 6.05 }
  walkTo(entry, 26.23, 6.05)
  walkTo(entry, 26.23, 15.63)
  const desk = poseAt('计划本')
  assert.equal(nearby(f, desk)?.action, 'calendar')
  const head = f.contents.getObjectByName('自习 · 回头')
  const hand = f.contents.getObjectByName('自习 · 书写')
  // Keep this whole wing out of the lower floor's light and shadow pass.
  assert.equal(head.parent, f.detail)
  assert.equal(hand.parent, f.detail)
  assert.equal(f.detail.getObjectByName('雨窗 · 水杯')?.isMesh, true)
  assert.equal(head.count, 19)
  assert.equal(hand.count, 19)
  const changed = (part, old, min) =>
    Array.from({ length: part.count }, (_, i) => i).filter((i) =>
      part.instanceMatrix.array
        .subarray(16 * i, 16 * i + 16)
        .some((v, j) => Math.abs(old[16 * i + j] - v) > min),
    )
  for (const side of [1, -1]) {
    const sounds = []
    const visit = presence({ floors, scene: new Scene() })
    const step = (p, t) => visit.tick(p, t, 0.06, { play: (name) => sounds.push(name) })
    const aisle = side === 1 ? p : { ...p, x: 26.45, z: 6.15, yaw: 0.259 }
    step({ ...aisle, x: 23.9 }, 0)
    step({ ...aisle, yaw: aisle.yaw + Math.PI }, 0.4)
    assert.deepEqual(sounds, [])
    step(aisle, 1)
    const before = head.instanceMatrix.array.slice()
    step(aisle, 4)
    const turned = changed(head, before, 0.5)
    assert.equal(turned.length, 1)
    assert.ok(side * head.instanceMatrix.array[turned[0] * 16 + 10] > 0.8)
    const pause = hand.instanceMatrix.array.slice()
    step(aisle, 5.3)
    const writing = changed(hand, pause, 0.00001)
    assert.equal(writing.length, 18)
    assert.equal(writing.includes(turned[0]), false)
    step(aisle, 10)
    assert.equal(changed(head, before, 0.5).length, 0)
    assert.deepEqual(sounds, ['pencil'])
  }
})

test('闭馆后：四楼缺书处能看穿两面书架，横架挡住直行，左右绕路及 423、424 内门均可步行', () => {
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
  walkTo(p, p.x, 0.1)
  const straight = { ...p }
  move(floors, straight, 0, 3)
  assert.ok(straight.z < 1)
  for (const bypass of [15.11, 20.83]) {
    const q = { ...p }
    walkTo(q, bypass, q.z)
    walkTo(q, bypass, 2.84)
    walkTo(q, 17.962, 2.84)
    walkTo(q, q.x, 10.78)
  }
  const rear = { x: 32.36, z: -4.01, y: levels[3] }
  walkTo(rear, 32.36, 0.64)
  walkTo(rear, 32.36, -4.01)
  assert.equal(traverse(floors, rear, 31, -1.688), false)
})

test('闭馆后：横架只能从南面正视触发，靠近后书与手退回，背面不会再触发', () => {
  const f = floors[3],
    scene = new Scene(),
    sounds = []
  const visit = presence({ floors, scene })
  const p = poseAt('横架前')
  const step = (p, t) => visit.tick(p, t, 0.03, { play: (name) => sounds.push(name) })
  const hand = f.contents.children.find((o) => o.name === '夹层')
  assert.ok(hand)
  step({ ...p, z: -0.04, yaw: 0 }, 0)
  step({ ...p, pitch: -0.9 }, 1)
  step({ ...p, x: 20.57 }, 2)
  assert.deepEqual(sounds, [])
  step(p, 3)
  step(p, 5)
  assert.equal(hand.visible, true)
  step({ ...p, z: 2.77 }, 5.8)
  step(p, 7.1)
  step(p, 9)
  assert.equal(hand.visible, false)
  assert.equal(sounds.length, 1)
})

test('闭馆后：由导览终端进入 317，绕过百叶、翻阅两份文件、绕桌、穿过内门进入 318 后返回走廊', () => {
  const f = floors[2],
    d = f.doors.find((d) => d.id === 317),
    out = f.doors.find((d) => d.id === 318)
  const p = { x: -0.64, z: -16.56, y: levels[2], yaw: Math.PI }
  assert.equal(nearby(f, p)?.action, 'map')
  walkTo(p, p.x, -13.79)
  walkTo(p, d.x, -13.79)
  assert.equal(nearby(f, p)?.action, d)
  d.move(1)
  try {
    walkTo(p, d.x, -16.55)
    assert.equal(traverse(floors, p, p.x, -18.32), false)
    walkTo(p, 1.4, -16.55)
    walkTo(p, 1.4, -20.82)
    walkTo(p, 3.985, -20.82)
    assert.equal(nearby(f, p)?.action, 'drafts')
    walkTo(p, 4.65, -20.81)
    assert.equal(nearby(f, p)?.action, 'booking')
    walkTo(p, 1.42, -20.81)
    walkTo(p, 1.42, -25.02)
    walkTo(p, 7.61, -25.02)
    walkTo(p, 7.61, -19.97)
    const glass = poseAt('318 回望')
    walkTo(p, glass.x, p.z)
    walkTo(p, glass.x, glass.z)
    assert.equal(traverse(floors, p, 9.3, -23.2), false)
    walkTo(p, out.x, -19.56)
    p.yaw = 0
    assert.equal(nearby(f, p)?.action, out)
    assert.equal(locked(out, p), false)
    out.move(1)
    walkTo(p, out.x, -16.98)
  } finally {
    d.move(0)
    out.move(0)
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
