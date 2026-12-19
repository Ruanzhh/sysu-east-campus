import { gun, guns, decay, addKick, battleHealth } from './arsenal.js'
import { cargoTime, routeForBattle } from './battleRules.js'
import { makeGT } from './gtModel.js'
import { rifleModel, throwableModel } from './attackFx.js'
import { $, T, scene } from './engine.js'
import { supplies, kindAt, names, capacity, dropSlots, heal as recovery } from './supplies.js'

const colors = {
  car: 0xffd240,
  ...Object.fromEntries(Object.entries(guns).map(([name, w]) => [name, w.tint])),
  glove: 0xffad34,
  spark: 0x9d77ff,
  kit: 0x33ddae,
  smoke: 0x91dcff,
  frag: 0xff7350,
  armor: 0x568fff,
  bike: 0x37caff,
}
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
  if (kind === 'car') {
    const copy = makeGT().root
    copy.visible = true
    root.add(copy)
    gem.position.y = 2.2
  } else if (kind === 'bike') {
    const copy = bike.clone()
    copy.visible = true
    copy.position.set(0, 0.06, 0)
    copy.rotation.set(0, 0, 0)
    root.add(copy)
  } else if (kind === 'armor') {
    add(new T.BoxGeometry(0.78, 0.69, 0.38), paint, 0, 0.53, 0)
    for (const x of [-0.26, 0.26]) {
      add(new T.BoxGeometry(0.19, 0.21, 0.31), paint, x, 0.94, 0)
      add(new T.BoxGeometry(0.15, 0.055, 0.4), white, x, 0.82, 0)
    }
    for (const z of [-0.2, 0.2]) {
      for (const y of [0.39, 0.51]) add(new T.BoxGeometry(0.66, 0.055, 0.04), white, 0, y, z)
    }
  } else if (kind === 'smoke' || kind === 'frag') {
    const shell = throwableModel(kind)
    shell.position.y = 0.53
    root.add(shell)
  } else if (kind === 'kit') {
    add(new T.BoxGeometry(0.86, 0.62, 0.55), paint, 0, 0.42, 0)
    for (const z of [-0.28, 0.28]) {
      add(new T.BoxGeometry(0.44, 0.13, 0.03), white, 0, 0.42, z)
      add(new T.BoxGeometry(0.13, 0.44, 0.03), white, 0, 0.42, z)
    }
  } else if (gun(kind)) {
    const rifle = rifleModel(kind)
    rifle.scale.setScalar(1.45)
    rifle.position.set(0, 0.73, (-1.45 * (rifle.userData.muzzle + rifle.userData.rear)) / 2)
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

export function drops({ bike, ground, sample, wake, toast, refreshMap }) {
  const templates = Object.fromEntries(Object.keys(colors).map((k) => [k, model(k, bike)]))
  const group = new T.Group()
  scene.add(group)
  const pickup = $('pickup'),
    heal = $('useKit')
  heal.title = '医疗包 · 恢复 ' + recovery + ' 点生命'
  let items = [],
    near,
    request = {},
    state
  let nextShot = 0,
    heat = 0,
    lastShot = 0,
    swappedUntil = 0,
    cargo
  const reload = $('reloadGun')
  const currentHeat = () =>
    gun(state?.gear) ? decay(gun(state.gear), heat, performance.now() - lastShot) : 0
  function loadMag() {
    const w = gun(state?.gear)
    if (
      !w ||
      !state?.reserve ||
      state.reload ||
      request.reload ||
      state.paused ||
      sample()[4] ||
      state.ammo >= w.mag
    )
      return false
    request.reload = true
    wake(true)
    return true
  }
  reload.onclick = loadMag
  const map = $('lootMap'),
    direction = $('lootDirection')
  let filter = '',
    safeOnly = false
  const safe = $('safeLoot')
  safe.onclick = () => {
    safeOnly = !safeOnly
    safe.setAttribute('aria-pressed', String(safeOnly))
    refreshMap()
  }
  const filters = new Map()
  function track(kind) {
    filter = kind === filter ? '' : kind
    refreshMap()
  }
  $('allLoot').onclick = () => {
    safeOnly = false
    safe.setAttribute('aria-pressed', 'false')
    track('')
  }
  for (const kind of [
    'rifle',
    'smg',
    'pump',
    'sniper',
    'dmr',
    'smoke',
    'frag',
    'armor',
    'kit',
    'spark',
    'glove',
    'bike',
    'car',
  ]) {
    const b = document.createElement('button')
    b.dataset.supply = kind
    b.style.setProperty('--dot', '#' + colors[kind].toString(16))
    b.append(names[kind], document.createElement('small'))
    b.onclick = () => track(kind)
    $('lootKinds').append(b)
    filters.set(kind, b)
  }
  const reset = () => {
    filter = ''
    safeOnly = false
    safe.setAttribute('aria-pressed', 'false')
    map.hidden = true
    nextShot = heat = lastShot = swappedUntil = 0
    cargo = null
    reload.hidden = true
    group.clear()
    items = []
    state = near = null
    request = {}
    $('battleBelt').hidden = $('reticle').hidden = $('scope').hidden = $('zoom').hidden = true
    pickup.hidden = true
  }
  function take() {
    if (!state || state.paused) return
    if (!near) return loadMag() || toast('步行靠近物资后按 R 拾取')
    request.pick = near.id
    wake()
  }
  function use() {
    if (!state?.kits) return toast('还没有医疗包')
    if (state.health >= battleHealth) return toast('生命已满')
    request.heal = true
    wake()
  }
  function select(slot) {
    if (!state || state.paused || slot === state.slot || state.spare === 'hand') return
    request.slot = slot
    wake()
  }
  const buttons = [...$('weapons').children]
  buttons.forEach((b, i) => (b.onclick = () => select(i + 1)))
  pickup.onclick = take
  heal.onclick = use
  return {
    reset,
    select,
    reload: loadMag,
    take,
    use,
    get car() {
      return state?.carFuel
    },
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
        if (m.tactical) cargo = routeForBattle(m.round).box
        for (const [k, b] of filters) b.hidden = !m.tactical && !!gun(k) && k !== 'sniper'
        items = supplies.map((p) => {
          const kind = kindAt(p.id, m.round, m.tactical)
          const mesh = templates[kind].clone()
          mesh.position.set(p.x, p.level ?? ground.floorAt(p.x, p.z, 0), p.z)
          group.add(mesh)
          return { ...p, mesh, kind }
        })
      } else if (m.carFuel && !state.carFuel) toast('获得稀有跑车 · 按 V 使用或选择载具')
      else if (m.scooter && !state.scooter) toast('已获得小电驴 · V 换乘')
      else if (m.gear === 'hand' && state.ammo) toast('弹药耗尽，已切回徒手')
      else if (gun(m.gear) && m.gear !== state.gear && matchMedia('(pointer: coarse)').matches)
        toast('已装备' + names[m.gear] + ' · ◀ ▶ 横移，滑动换肩键探身')
      else if (m.gear === 'sniper' && state.gear !== m.gear)
        toast('稀有狙击枪 · 腰射散布大，按住 Z 瞄准')
      else if (m.gear !== state.gear) toast('已装备' + names[m.gear] + ' · F 使用')
      else if (m.kits > state.kits) toast('获得医疗包 · B 恢复 ' + recovery + ' 点生命')
      else if (m.kits < state.kits) toast('已使用医疗包')
      else if (m.armor > state.armor) toast('穿上防弹衣 · 护甲 ' + m.armor)
      else if (m.smoke > state.smoke) toast('获得烟雾弹 · 3 投掷')
      else if (m.frag > state.frag) toast('获得手雷 · 4 投掷')
      if (state?.gear !== m.gear || state?.slot !== m.slot) {
        heat = 0
        if (state?.gear !== m.gear) {
          nextShot = 0
          swappedUntil = performance.now() + (m.swapDelay || 0)
        }
      }
      const w = gun(m.gear)
      const hasNext = m.nextRadius > 0
      safe.hidden = !m.tactical || !hasNext
      if (!hasNext) safeOnly = false
      $('battleBelt').hidden = false
      const guide = w
        ? [
            w.auto ? '左键连射' : '左键单发',
            '右键/Z 瞄准',
            'R 拾取',
            ...(m.tactical ? ['T 换弹'] : []),
            'A/D 横移',
            'Q/E 探身',
            'G 换肩',
            'X 锁鼠',
            'M 视野',
          ].join('\u2002')
        : 'R 拾取　 F 攻击　 C 闪避　 V 换乘　 M 地图　 按住 3 / 4 预览落点'
      if ($('gunGuide').textContent !== guide) $('gunGuide').textContent = guide
      if (w && m.tactical) {
        reload.disabled = m.paused || !!m.reload || !m.reserve || m.ammo >= w.mag
        const text = m.reload ? '换弹 ' + (Math.ceil(m.reload / 100) / 10).toFixed(1) + ' s' : '换弹'
        if (reload.textContent !== text) reload.textContent = text
        reload.style.setProperty('--loaded', m.reload ? 100 * (1 - m.reload / w.reload) + '%' : '0%')
      }
      map.hidden = false
      buttons.forEach((b, i) => {
        const active = m.slot === i + 1
        const gear = active ? m.gear : m.spare,
          ammo = active ? m.ammo : m.spareAmmo
        b.disabled = gear === 'hand'
        b.setAttribute('aria-pressed', String(active))
        const weapon = gun(gear)
        const reserve = active ? m.reserve : m.spareReserve
        const title = b.disabled && !active ? '空位' : weapon && m.tactical ? weapon.family : names[gear]
        b.title = names[gear]
        const tally = weapon && m.tactical ? ammo + ' / ' + reserve : ammo ? '×' + ammo : ''
        const content = '<kbd>' + (i + 1) + '</kbd><span>' + title + '</span><b>' + tally + '</b>'
        if (b.innerHTML !== content) b.innerHTML = content
      })
      const changed = state && state.taken.length !== m.taken.length
      state = m
      if (w && !m.ammo) loadMag()
      const bags = new Map(m.drops?.map((p) => [p.id, p]))
      items = items.filter((p) => {
        if (typeof p.id === 'number') return true
        if (bags.delete(p.id)) return true
        group.remove(p.mesh)
        return false
      })
      for (const p of bags.values()) {
        const mesh = templates[p.kind].clone()
        const angle = (dropSlots.indexOf(p.id[2]) * Math.PI * 2) / dropSlots.length
        const x = p.x + Math.sin(angle) * 0.95,
          z = p.z + Math.cos(angle) * 0.95
        mesh.position.set(x, p.level || ground.floorAt(x, z, 0), z)
        if (p.kind === 'car' || p.kind === 'bike') mesh.scale.setScalar(0.5)
        group.add(mesh)
        items.push({ ...p, x, z, mesh, origin: p })
      }
      const taken = new Set(m.taken)
      for (const p of items) p.taken = taken.has(p.id)
      if (changed) refreshMap()
      heal.disabled = !m.kits || m.health >= battleHealth
      heal.querySelector('b').textContent = '×' + m.kits
    },
    get switching() {
      return performance.now() < swappedUntil
    },
    get heat() {
      return currentHeat()
    },
    get reloadProgress() {
      return state?.reload ? 1 - state.reload / gun(state.gear).reload : 0
    },
    fire() {
      const now = performance.now(),
        w = gun(state?.gear)
      if (
        !w ||
        !state.ammo ||
        state.paused ||
        request.reload ||
        state.reload ||
        request.pick != null ||
        request.slot ||
        now < nextShot
      )
        return false
      // A small allowance for frame quantisation keeps successive shots
      // inside the server rate cap on steady connections.
      nextShot = now + w.interval + 7
      heat = addKick(w, currentHeat())
      lastShot = now
      return true
    },
    get gear() {
      return state?.gear
    },
    draw(now) {
      if (!state) return
      const [x, z, , , ride, level] = sample()
      near = null
      reload.hidden = !!ride || !state.tactical || !gun(state.gear)
      let best = 2.95
      for (const p of items) {
        const d = Math.hypot(x - p.x, z - p.z)
        p.mesh.visible = !p.taken && d < 80
        if (!p.mesh.visible) continue
        if (p.kind !== 'bike' && p.kind !== 'car') p.mesh.rotation.y = now / 1200
        if (
          !ride &&
          Math.abs((level || 0) - (p.level || 0)) < 0.5 &&
          d < best &&
          (!p.origin || Math.hypot(x - p.origin.x, z - p.origin.z) <= 3) &&
          !(p.kind === 'car' && state.carFuel) &&
          !(p.kind === 'armor' && state.armor >= (p.amount ?? capacity.armor)) &&
          !(p.kind === 'bike' && state.scooter)
        ) {
          best = d
          near = p
        }
      }
      if (
        cargo &&
        !state.cargoTaken &&
        state.elapsed >= cargoTime &&
        !ride &&
        !level &&
        Math.hypot(x - cargo.x, z - cargo.z) <= 3
      )
        near = { id: 'cargo', kind: 'cargo' }
      pickup.hidden = !near
      if (near?.kind === 'cargo') {
        pickup.textContent =
          'R 空投 · 星轨精确步枪 + 满甲 + 医疗包' +
          (state.spare !== 'hand' ? ' · 替换 ' + state.slot + ' 号位' : '')
        return
      }
      if (near)
        pickup.textContent =
          'R 拾取' +
          names[near.kind] +
          (near.kind === 'armor'
            ? ' · 护甲 ' + (near.amount ?? capacity.armor)
            : near.amount && !['car', 'bike'].includes(near.kind)
              ? ' ×' + near.amount
              : '') +
          (state.spare !== 'hand' && (['glove', 'spark'].includes(near.kind) || gun(near.kind))
            ? ' · 替换 ' + state.slot + ' 号位'
            : '')
    },
    mark(c, s, full) {
      if (!state) return
      const [x, z] = sample(),
        counts = {}
      let nearest,
        distance = Infinity
      c.save()
      for (const p of items) {
        if (p.taken || (safeOnly && Math.hypot(p.x - state.nextX, p.z - state.nextZ) > state.nextRadius))
          continue
        if (full) counts[p.kind] = (counts[p.kind] || 0) + 1
        const rare = p.kind === 'car' || p.kind === 'sniper'
        if (full && rare) {
          c.save()
          c.translate(p.x, p.z)
          c.scale(1 / s, 1 / s)
          c.beginPath()
          c.arc(0, 0, 18, 0, Math.PI * 2)
          c.fillStyle = '#10283b'
          c.fill()
          c.lineWidth = 3
          c.strokeStyle = c.fillStyle = '#' + colors[p.kind].toString(16).padStart(6, '0')
          c.stroke()
          c.textAlign = 'center'
          c.textBaseline = 'middle'
          c.font = 'bold 23px sans-serif'
          c.fillText(p.kind === 'car' ? '车' : '狙', 0, 1)
          c.restore()
        }
        if (filter && p.kind !== filter) continue
        c.fillStyle = '#' + colors[p.kind].toString(16)
        c.beginPath()
        c.arc(p.x, p.z, (filter ? 10 : full ? 4 : 3) / s, 0, Math.PI * 2)
        if (!full || !rare) c.fill()
        if (filter) {
          if (!full || !rare) {
            c.lineWidth = 3 / s
            c.strokeStyle = '#112933'
            c.stroke()
          }
          const d = Math.hypot(p.x - x, p.z - z)
          if (d < distance) {
            distance = d
            nearest = p
          }
        }
      }
      if (nearest) {
        const k = full ? 1 : Math.min(1, 178 / (s * distance))
        const tx = x + (nearest.x - x) * k,
          tz = z + (nearest.z - z) * k
        c.strokeStyle = '#16373b'
        c.lineWidth = 7 / s
        c.beginPath()
        c.moveTo(x, z)
        c.lineTo(tx, tz)
        c.stroke()
        c.strokeStyle = '#ffdd71'
        c.lineWidth = 4 / s
        c.setLineDash([9 / s, 6 / s])
        c.stroke()
        c.setLineDash([])
        c.beginPath()
        c.arc(tx, tz, 16 / s, 0, Math.PI * 2)
        c.stroke()
      }
      c.restore()
      if (!full) return
      for (const [kind, b] of filters) {
        const count = String(counts[kind] || 0)
        if (b.lastChild.textContent !== count) b.lastChild.textContent = count
        b.setAttribute('aria-pressed', String(filter === kind))
      }
      $('allLoot').disabled = !filter && !safeOnly
      let message = filter
        ? safeOnly
          ? '下一圈内没有' + names[filter]
          : names[filter] + '已被捡完'
        : '我 · 当前位置　狙 · 狙击枪　车 · 跑车。选择物资查看最近点位。'
      if (nearest) {
        const angle = Math.atan2(nearest.x - x, z - nearest.z)
        const bearing = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][
          (8 + Math.round((angle * 4) / Math.PI)) % 8
        ]
        message =
          names[filter] +
          ' · ' +
          (distance < 3 ? '附近' : bearing + ' · 直线 ' + Math.ceil(distance) + ' 米') +
          (nearest.floor ? ' · ' + nearest.floor + ' 楼' : nearest.level ? ' · 楼内' : '') +
          '。小地图黄线指向最近的物资。'
      }
      if (safeOnly) message = '仅统计下一圈 · ' + message
      if (direction.textContent !== message) direction.textContent = message
    },
  }
}
