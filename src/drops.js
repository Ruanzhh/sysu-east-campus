import { rifleModel } from './attackFx.js'
import { $, T, scene } from './engine.js'
import { capacity, supplies, kindAt, names } from './supplies.js'

const colors = { sniper: 0xff5353, glove: 0xffad34, spark: 0x9d77ff, kit: 0x33ddae, bike: 0x37caff }
function model(kind, bike) {
  const root = new T.Group()
  const paint = new T.MeshStandardMaterial({
    color: colors[kind],
    emissive: colors[kind],
    emissiveIntensity: 0.23,
  })
  const white = new T.MeshBasicMaterial({ color: 0xffffff })
  function add(geometry, material, x, y, z) {
    const m = new T.Mesh(geometry, material)
    m.position.set(x, y, z)
    root.add(m)
    return m
  }
  add(new T.TorusGeometry(0.84, 0.04, 6, 32), paint, 0, 0.08, 0).rotation.x = Math.PI / 2
  const gem = add(new T.OctahedronGeometry(0.18), paint, 0, kind === 'bike' ? 2 : 1.3, 0)
  gem.scale.y = 1.6
  if (kind === 'bike') {
    const copy = bike.clone()
    copy.visible = true
    copy.position.set(0, 0.06, 0)
    copy.rotation.set(0, 0, 0)
    root.add(copy)
  } else if (kind === 'kit') {
    add(new T.BoxGeometry(0.86, 0.62, 0.55), paint, 0, 0.42, 0)
    for (const z of [-0.28, 0.28]) {
      add(new T.BoxGeometry(0.44, 0.13, 0.03), white, 0, 0.42, z)
      add(new T.BoxGeometry(0.13, 0.44, 0.03), white, 0, 0.42, z)
    }
  } else if (kind === 'sniper') {
    const rifle = rifleModel()
    rifle.scale.setScalar(1.6)
    rifle.position.set(0, 0.68, -0.68)
    root.add(rifle)
  } else if (kind === 'spark') {
    add(new T.IcosahedronGeometry(0.33, 1), paint, 0, 0.62, 0)
    add(new T.TorusGeometry(0.51, 0.032, 6, 32), white, 0, 0.62, 0).rotation.x = 1
  } else {
    for (const x of [-0.23, 0.23]) {
      add(new T.SphereGeometry(0.23, 12, 8), paint, x, 0.6, 0).scale.y = 1.25
      add(new T.CylinderGeometry(0.17, 0.17, 0.17, 12), white, x, 0.3, 0)
      add(new T.SphereGeometry(0.12, 8, 6), paint, x, 0.5, 0.18)
    }
  }
  return root
}

export function drops({ bike, ground, sample, wake, toast }) {
  const templates = Object.fromEntries(Object.keys(colors).map((k) => [k, model(k, bike)]))
  const group = new T.Group()
  scene.add(group)
  const pickup = $('pickup'),
    heal = $('useKit')
  let items = [],
    near,
    request = {},
    state
  let nextShot = 0
  const reset = () => {
    nextShot = 0
    group.clear()
    items = []
    state = near = null
    request = {}
    $('scope').hidden = $('zoom').hidden = true
    pickup.hidden = heal.hidden = true
  }
  function take() {
    if (!near) return toast('步行靠近物资后按 R 拾取')
    request.pick = near.id
    wake()
  }
  function use() {
    if (!state?.kits) return toast('还没有医疗包')
    if (state.health >= 100) return toast('生命已满')
    request.heal = true
    wake()
  }
  pickup.onclick = take
  heal.onclick = use
  return {
    reset,
    take,
    use,
    get scooter() {
      return state?.scooter
    },

    message() {
      const msg = request
      request = {}
      return msg
    },
    update(m) {
      if (!state) {
        items = supplies.map((p) => {
          const kind = kindAt(p.id, m.round)
          const mesh = templates[kind].clone()
          mesh.position.set(p.x, ground.floorAt(p.x, p.z, 0), p.z)
          group.add(mesh)
          return { ...p, mesh, kind }
        })
      } else if (m.scooter && !state.scooter) toast('已获得小电驴 · V 换乘')
      else if (m.gear === 'hand' && state.ammo) toast('弹药耗尽，已切回徒手')
      else if (m.gear === 'sniper' && state.gear !== m.gear) toast('狙击枪 · 按住 Z 瞄准，F 开火')
      else if (m.gear !== state.gear) toast('已装备' + names[m.gear] + ' · F 使用')
      else if (m.kits > state.kits) toast('获得医疗包 · B 恢复生命')
      else if (m.kits < state.kits) toast('已使用医疗包')
      state = m
      const taken = new Set(m.taken)
      for (const p of items) p.taken = taken.has(p.id)
      heal.hidden = !m.kits
      heal.textContent = 'B 医疗包 ×' + m.kits
    },
    fire() {
      const now = performance.now()
      if (now < nextShot) return false
      nextShot = now + 1250
      return true
    },
    get gear() {
      return state?.gear
    },
    draw(now) {
      if (!state) return
      const [x, z, , , ride, level] = sample()
      near = null
      let best = 2.95
      for (const p of items) {
        const d = Math.hypot(x - p.x, z - p.z)
        p.mesh.visible = !p.taken && d < 80
        if (!p.mesh.visible) continue
        if (p.kind !== 'bike') p.mesh.rotation.y = now / 1200
        if (
          !ride &&
          !level &&
          d < best &&
          (p.kind !== state.gear || (state.ammo && state.ammo < capacity[state.gear])) &&
          !(p.kind === 'bike' && state.scooter)
        ) {
          best = d
          near = p
        }
      }
      pickup.hidden = !near
      if (near) pickup.textContent = 'R 拾取' + names[near.kind]
    },
    mark(c, s, full) {
      for (const p of items)
        if (!p.taken) {
          c.fillStyle = '#' + colors[p.kind].toString(16)
          c.beginPath()
          c.arc(p.x, p.z, (full ? 4 : 3) / s, 0, Math.PI * 2)
          c.fill()
        }
    },
  }
}
