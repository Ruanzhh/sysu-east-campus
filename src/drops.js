import { $, T, scene } from './engine.js'
import { supplies, kindAt, names } from './supplies.js'

const colors = { glove: 0xffad34, spark: 0x9d77ff, kit: 0x33ddae, bike: 0x37caff }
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
  const orb = new T.Mesh(new T.SphereGeometry(0.19, 12, 8), new T.MeshBasicMaterial({ color: 0xbd90ff }))
  scene.add(orb)
  orb.visible = false
  let ray
  const reset = () => {
    group.clear()
    items = []
    state = near = ray = null
    request = {}
    pickup.hidden = heal.hidden = true
    orb.visible = false
  }
  function take() {
    if (!near) return toast('步行靠近物资后按 E 拾取')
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
      } else if (m.scooter && !state.scooter) toast('已获得小电驴 · F 换乘')
      else if (m.gear !== state.gear) toast('已装备' + names[m.gear] + ' · K 使用')
      else if (m.kits > state.kits) toast('获得医疗包 · B 恢复生命')
      else if (m.kits < state.kits) toast('已使用医疗包')
      state = m
      const taken = new Set(m.taken)
      for (const p of items) p.taken = taken.has(p.id)
      heal.hidden = !m.kits
      heal.textContent = 'B 医疗包 ×' + m.kits
    },
    spark([x, z, yaw]) {
      if (state) ray = { x, z, yaw, start: performance.now() }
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
          p.kind !== state.gear &&
          !(p.kind === 'bike' && state.scooter)
        ) {
          best = d
          near = p
        }
      }
      pickup.hidden = !near
      if (near) pickup.textContent = 'E 拾取' + names[near.kind]
      if (ray) {
        const d = (now - ray.start) * 0.065
        orb.visible = d < 26
        orb.position.set(
          ray.x + Math.sin(ray.yaw) * d,
          ground.floorAt(ray.x, ray.z, 0) + 1.2,
          ray.z + Math.cos(ray.yaw) * d,
        )
        if (!orb.visible) ray = null
      }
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
