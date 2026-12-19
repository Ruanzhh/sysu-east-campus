import { T } from './engine.js'
import { course, deck, localMetres, offset, clamp, mix } from './skyTrack.js'
import {
  items,
  supplies,
  opening,
  pulseTime,
  pulseRange,
  spinTime,
  launchTime,
  peelRadius,
} from './skyItems.js'

// The same six badges go on the grid, the action buttons and the pause card.
const colors = {
  peel: '#ffcf24',
  shield: '#58caff',
  missile: '#ff5745',
  magnet: '#ff509d',
  turbo: '#2aefbc',
  pulse: '#b490ff',
  box: '#6bfff1',
}
export function drawIcon(canvas, kind) {
  const g = canvas.getContext('2d')
  g.clearRect(0, 0, canvas.width, canvas.height)
  if (!kind) return
  g.save()
  g.scale(canvas.width / 100, canvas.height / 100)
  g.lineJoin = g.lineCap = 'round'
  const ink = '#111d39',
    light = '#fffcee',
    red = colors[kind]
  const path = (d, fill, width = 4, stroke = ink) => {
    const p = new Path2D(d)
    if (fill) {
      g.fillStyle = fill
      g.fill(p)
    }
    if (width) {
      g.strokeStyle = stroke
      g.lineWidth = width
      g.stroke(p)
    }
  }
  if (kind === 'peel') {
    path(
      'M58 12 L72 18 Q54 47 90 67 Q80 77 61 63 Q61 81 36 91 L29 82 Q49 73 44 52 Q30 70 9 67 L7 58 Q44 58 58 12 Z',
      red,
    )
    path('M58 12 L72 18 L67 27 L54 23Z', '#81512a')
    path('M42 56 Q55 48 58 30 M56 54 Q54 72 39 81', null, 5, light)
    path('M66 47 Q72 60 83 66 Q73 66 65 58Z', '#f6991f', 0)
  } else if (kind === 'missile') {
    path('M38 51 L9 52 L22 37 L49 31 M51 62 L48 92 L66 75 L69 53', red)
    path('M28 60 Q54 11 90 10 Q91 49 42 73Z', light)
    path('M64 17 Q78 10 90 10 Q91 26 83 38Z', red)
    path('M39 57 L59 37 L63 41 L43 61Z', '#8fcef2', 0)
    path('M25 62 L38 75 L11 89 Z', '#ff9e26', 3)
    path('M25 69 L31 75 L18 81Z', '#fff494', 0)
    path('M20 51 L48 79', null, 5)
  } else if (kind === 'shield') {
    path('M50 6 Q64 16 88 20 Q86 76 50 94 Q14 76 12 20 Q36 16 50 6Z', red)
    path('M50 18 Q63 25 77 28 Q75 66 50 81 Q25 66 23 28 Q37 25 50 18Z', '#1275df', 3, light)
    path('M50 21 L50 77 Q29 63 26 30 Z', '#32b6ff', 0)
    path('M33 47 L46 60 L68 35', null, 9, light)
  } else if (kind === 'magnet') {
    g.translate(50, 50)
    g.rotate(Math.PI / 5)
    g.translate(-50, -50)
    path('M14 17 H39 V57 C39 72 61 72 61 57 V17 H86 V55 C86 103 14 103 14 55Z', red)
    path('M14 17 H39 V35 H14Z M61 17 H86 V35 H61Z', light)
    path('M22 44 V54 Q22 73 39 79', null, 4, '#ffbbeb')
  } else if (kind === 'turbo') {
    path('M45 6 H83 L56 40 H84 L26 94 L40 55 H12Z', red)
    path('M49 13 H69 L30 47Z', light, 0)
    path('M62 16 L35 46 H61 L39 67 L46 50 H29Z', light, 0)
  } else if (kind === 'pulse') {
    path('M50 15 L60 37 L84 26 L66 49 L84 72 L60 62 L50 85 L40 62 L16 72 L34 49 L16 26 L40 37 Z', red)
    path('M50 38 L58 50 L50 62 L42 50Z', light, 0)
    path('M19 13 Q-7 50 19 87 M81 13 Q107 50 81 87', null, 8)
    path('M19 13 Q-7 50 19 87 M81 13 Q107 50 81 87', null, 4, red)
  } else {
    path(
      'M22 34 C22 1 81 0 81 32 C81 52 59 50 58 65 H39 C36 46 59 45 59 33 C59 24 44 24 43 35Z M39 73 H58 V91 H39Z',
      light,
      3,
      '#1068af',
    )
  }
  g.restore()
}

function crateMap(kind) {
  const art = document.createElement('canvas')
  art.width = art.height = 256
  drawIcon(art, kind)
  const g = art.getContext('2d')
  g.globalCompositeOperation = 'destination-over'
  const color = colors[kind]
  const grad = g.createLinearGradient(0, 0, 160, 240)
  grad.addColorStop(0, color)
  grad.addColorStop(0.45, kind === 'box' ? '#1982df' : '#243d67')
  grad.addColorStop(1, '#112045')
  g.fillStyle = grad
  g.fillRect(0, 0, 256, 256)
  g.globalCompositeOperation = 'source-over'
  g.strokeStyle = color
  g.lineWidth = 24
  g.strokeRect(0, 0, 256, 256)
  g.strokeStyle = '#fff'
  g.lineWidth = 5
  g.strokeRect(9, 9, 238, 238)
  g.fillStyle = '#fff'
  for (let i = 0; i < 4; i++) {
    g.fill(new Path2D('M11 11 H52 L11 52Z'))
    g.translate(256, 0)
    g.rotate(Math.PI / 2)
  }
  const map = new T.CanvasTexture(art)
  map.colorSpace = T.SRGBColorSpace
  return map
}

function add(parent, geometry, material, y = 0) {
  const mesh = new T.Mesh(geometry, material)
  parent.add(mesh)
  mesh.position.y = y
  return mesh
}
const paint = (color, opacity = 1) =>
  new T.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
  })
function ring(parent, r, rim, color, y = 0.08, opacity = 0.9) {
  const mesh = add(parent, new T.RingGeometry(r - rim, r, 40), paint(color, opacity), y)
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

function crate(group, kind) {
  ring(group, 1.85, 0.2, colors[kind])
  ring(group, 1.65, 1.65, colors[kind], 0.06, 0.18)
  add(group, new T.BoxGeometry(2.32, 2.32, 2.32), new T.MeshBasicMaterial({ map: crateMap(kind) }))
}
function banana(group) {
  const yellow = paint(0xffd521)
  ring(group, peelRadius, 0.22, 0xff9824)
  ring(group, peelRadius - 0.2, peelRadius - 0.2, 0xff841e, 0.06, 0.18)
  for (let i = 0; i < 4; i++) {
    const petal = new T.Group()
    group.add(petal)
    petal.rotation.y = (i * Math.PI) / 2
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(0, 0.94, 0),
      new T.Vector3(0, 0.31, 0.6),
      new T.Vector3(0, 0.21, 1.18),
      new T.Vector3(0, 0.49, 1.58),
    ])
    add(petal, new T.TubeGeometry(curve, 10, 0.22, 6, false), yellow)
  }
  add(group, new T.CylinderGeometry(0.17, 0.42, 1.02, 8), paint(0xffef71), 1.13).rotation.z = -0.18
  add(group, new T.CylinderGeometry(0.17, 0.19, 0.18, 8), paint(0x743c12), 1.66).position.x = 0.1
}
function rocket(group) {
  const red = paint(0xff3735)
  add(group, new T.CylinderGeometry(0.34, 0.34, 1.66, 10), paint(0xfff3dc))
  add(group, new T.ConeGeometry(0.37, 0.86, 10), red, 1.22)
  add(group, new T.CylinderGeometry(0.39, 0.39, 0.24, 10), paint(0x132452), -0.81)
  for (let i = 0; i < 2; i++)
    add(group, new T.BoxGeometry(1.25, 0.5, 0.12), red, -0.58).rotation.y = (i * Math.PI) / 2
  add(group, new T.ConeGeometry(0.3, 1.9, 8), paint(0xff8114), -1.83).rotation.x = Math.PI
  add(group, new T.ConeGeometry(0.19, 3.6, 8), paint(0xffef86, 0.8), -2.52).rotation.x = Math.PI
}

const effects = {
  ...Object.fromEntries(['box', ...opening].map((kind) => [kind, (g) => crate(g, kind)])),
  banana,
  rocket,
  guard(group) {
    const shell = add(group, new T.SphereGeometry(2.83, 24, 16), paint(0x3bcaff, 0.19), 0.7)
    shell.scale.y = 0.73
    ring(group, 2.75, 0.1, 0x74faff, 0.23)
    ring(group, 2.83, 0.055, 0xa2faff, 0.7)
  },
  collect(group) {
    for (let i = 0; i < 9; i++) {
      const h = (i * Math.PI * 2) / 9
      const gem = add(group, new T.OctahedronGeometry(0.18), paint(i % 3 ? 0x72fffa : 0xf7feff))
      gem.position.set(1.8 * sin(h), 0.4 * (i % 3), 1.8 * cos(h))
    }
  },
  wave(group) {
    ring(group, 1, 0.045, 0xf6d0ff)
    ring(group, 0.955, 0.16, 0xa46bff, 0.04, 0.55)
  },
  spark(group) {
    for (let i = 0; i < 12; i++) {
      const ray = new T.Group()
      group.add(ray)
      ray.rotation.y = (i * Math.PI) / 6
      ray.rotation.x = (i % 3) * 0.4 - 0.45
      ray.rotation.order = 'YXZ'
      add(ray, new T.BoxGeometry(0.11, 0.13, 0.93), paint(i % 2 ? 0xff8429 : 0xffef83), 0).position.z =
        1.7
    }
  },
  beam(group) {
    for (const x of [-0.33, 0.33]) {
      const beam = add(group, new T.BoxGeometry(0.11, 0.13, 1), paint(0xff6aba, 0.87))
      beam.position.set(x, 0, 0.5)
    }
  },
}
const { sin, cos, PI } = Math
const up = new T.Vector3(0, 1, 0)
const dir = new T.Vector3()

// Lifting and spin are cosmetic. The chase camera always follows the
// undisturbed road frame, including for reduced motion and spectators.
export function impactPose(c, reduced) {
  const k = c.kit
  const launched = k.impact === 'missile'
  const u = 1 - (k.stun - c.tick) / (launched ? launchTime : spinTime)
  const arc = sin(u * PI)
  return {
    rise: launched ? (reduced ? 0.45 : 2.65) * arc : 0,
    spin: reduced ? 0.25 * arc : launched ? sin(u * 2 * PI) * 0.44 : 2 * PI * u,
    pitch: launched ? -arc * (reduced ? 0.1 : 0.48) : 0,
  }
}

export function itemView(root) {
  const layer = new T.Group()
  root.add(layer)
  // Clone only transforms for simultaneous effects. Materials, maps and
  // geometries persist across snapshots, laps and restarts.
  const pools = new Map()
  function take(type) {
    if (!pools.has(type)) {
      const model = new T.Group()
      effects[type](model)
      pools.set(type, { model, list: [], used: 0 })
    }
    const pool = pools.get(type)
    if (pool.used === pool.list.length) {
      const obj = pool.model.clone()
      layer.add(obj)
      pool.list.push(obj)
    }
    const obj = pool.list[pool.used++]
    obj.visible = true
    return obj
  }
  function onRoad(obj, p, lane) {
    obj.position.set(...offset(p, lane))
    obj.rotation.set(0, p.yaw, Math.atan(p.bank), 'YXZ')
  }
  function racer(d, q, tick, drivers) {
    const k = d.car.kit
    if (k.shield > tick) {
      const shield = take('guard')
      shield.position.set(q.x, q.y, q.z)
      shield.rotation.set(q.pitch, q.yaw, q.bank, 'YXZ')
    }
    if (k.pulse > tick) {
      const wave = take('wave')
      wave.position.set(q.x, q.y + 0.22, q.z)
      wave.rotation.set(q.pitch, q.yaw, q.bank, 'YXZ')
      wave.scale.setScalar(pulseRange * (1 - (k.pulse - tick) / pulseTime) + 0.5)
    }
    if (k.pull > tick) {
      const beam = take('beam')
      beam.position.set(q.x, q.y + 1.14, q.z)
      const other = drivers.find((r) => r.seat === k.to)?.car
      let length = 12
      beam.rotation.set(q.pitch, q.p.yaw, q.bank, 'YXZ')
      if (other && Math.abs(other.distance - d.car.distance) < 45) {
        const road = course(other.track).routes[other.road]
        const point = deck(road, localMetres(road, other.distance % course(other.track).lapLength))
        dir.set(...offset(point, other.lane, 1.14))
        beam.lookAt(dir)
        length = dir.distanceTo(beam.position)
      }
      beam.scale.set(1 + 0.2 * sin(tick * 0.24), 1, length * clamp((k.pull - tick) / 18, 0, 1))
    }
    const e = k.event
    if (e && items[e.kind] && tick - e.at < 28) {
      const u = (tick - e.at) / 28
      const gems = take('collect')
      gems.position.set(q.x, q.y + 0.3 + u * 2, q.z)
      gems.rotation.y = q.yaw + u * 1.9
      gems.scale.setScalar(1.24 * (1 - u * u))
    }
    if (e && (e.kind === 'struck' || e.kind === 'blocked') && tick - e.at < 23) {
      const spark = take('spark')
      spark.position.set(q.x, q.y + 1.1, q.z)
      spark.scale.setScalar(0.65 + 0.083 * (tick - e.at))
    }
  }
  function draw(battle, drivers, c, time) {
    for (const pool of pools.values()) {
      for (let i = 0; i < pool.used; i++) pool.list[i].visible = false
      pool.used = 0
    }
    layer.visible = !!battle
    if (!battle) return
    const { routes, lapLength } = course(c.track)
    const lap = Math.max(0, Math.floor(c.distance / lapLength))
    const rows = supplies(c.track)
    const s = c.distance - lap * lapLength
    for (const road of routes) {
      for (const row of rows[road.id]) {
        const ahead = row.s - s
        if (ahead < 0 || ahead > 185 || lap * lapLength + row.s <= c.kit?.passed) continue
        const p = deck(road, row.d)
        for (const [i, lane] of row.lanes.entries()) {
          const kind = !road.id && !lap && !row.index ? opening[i] : 'box'
          const box = take(kind)
          onRoad(box, p, lane)
          const face = box.children[2]
          face.position.y = 1.84 + sin(time * 3.3 + i) * 0.2
          face.rotation.set(0.12, sin(time * 1.9 + i) * 0.46, cos(time * 2 + i) * 0.12)
          box.scale.setScalar(clamp(ahead / 4, 0.01, 1))
        }
      }
    }
    if (battle === true) return
    for (const p of battle.peels) {
      if (Math.abs(p.at - c.distance) > 135) continue
      const road = routes[p.road]
      const trap = take('banana')
      onRoad(trap, deck(road, localMetres(road, p.at % lapLength)), p.lane)
      trap.scale.setScalar(clamp((p.end - battle.tick) / 18, 0, 1))
    }
    for (const shot of battle.shots) {
      const target = drivers.find((d) => d.seat === shot.to)?.car
      if (!target) continue
      const u = clamp((battle.tick - shot.start) / (shot.end - shot.start), 0, 1)
      const source = drivers.find((d) => d.seat === shot.owner)?.car
      // The launcher keeps moving. Follow its bumper until the projectile
      // has separated, so it never flies backwards into the chase camera.
      const from = Math.max(shot.at, source?.distance ?? 0)
      const at = mix(from + 2.65, target.distance, u)
      if (Math.abs(at - c.distance) > 160) continue
      const s = at % lapLength
      let road = routes[target.road || shot.road]
      let local = localMetres(road, s)
      if (local < 0 || local > road.length) {
        road = routes[0]
        local = s
      }
      const p = deck(road, local)
      const obj = take('rocket')
      const arc = sin(PI * u)
      const side = shot.lane > 0 || (!shot.lane && target.lane >= 0) ? -1 : 1
      const lane = mix(shot.lane + side * 1.22, target.lane, u) + side * 2.3 * arc
      obj.position.set(...offset(p, lane, 1.8 + 2.5 * arc))
      obj.scale.setScalar(0.86)
      const yaw = p.yaw + side * 0.36 * cos(PI * u)
      dir.set(sin(yaw), cos(PI * u) * 0.37, cos(yaw)).normalize()
      obj.quaternion.setFromUnitVectors(up, dir)
    }
  }
  return { draw, racer }
}
