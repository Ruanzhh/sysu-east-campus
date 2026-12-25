// World coordinates, in metres. The first clue is upstairs in the tile room.
export const encounterGrace = { first: 4, repeat: 1.5 }
export const deadline = 20 * 60 * 1000
const start = { name: '麻将桌 · 拿手电和纸条', x: -85.3, z: 891, level: 9.45 }
export const clues = [
  ['图书馆外 · 借书证', 0, -22.6, 0, 'card', '还书箱吐出了五张卡，借阅人都是你。'],
  [
    '图书馆 1F · 借书证',
    -16.9,
    37.5,
    4.2,
    'card',
    '闭馆后还有人在借书。把借书证按编号排好，查出最后一位读者。',
  ],
  ['图书馆 2F · 借书证', -16.9, 37.5, 10.16, 'card', '阅览室里空着五把椅子，座位上各留了一张借书证。'],
  ['公教楼外 · 合上电闸', 70.3, -177.8, 0, 'panel', '整栋楼只剩一间教室亮着灯，配电箱里传来敲门声。'],
  [
    '公教楼 A 栋 1F · 合上电闸',
    99.17,
    -242.88,
    5.36,
    'panel',
    '停电后点名还在继续。接通备用电源，看看讲台上是谁。',
  ],
  [
    '超算中心 2F · 恢复供电',
    248.29,
    -411.9,
    9.3,
    'panel',
    '值班记录停在凌晨两点。恢复供电，找回被删掉的那一分钟。',
  ],
  [
    '传设学院 1F · 切断广播',
    -327.39,
    173.51,
    0.14,
    'echo',
    '广播室反复播放你的名字。照原样回放四声提示音，打断循环。',
  ],
  [
    '心理学系 2F · 切断广播',
    -250.64,
    127.64,
    4.32,
    'echo',
    '听觉实验早已结束，耳机里还在点名。记住那四次闪光。',
  ],
  ['隧道 · 遗失的钥匙', -375.176, 590.317, 0, 'key', '末班车司机最后在这里出现。地上只剩一截断钥匙。'],
  [
    '门诊部 1F · 打开药柜',
    -223.42,
    560.36,
    0.14,
    'key',
    '药柜里有人轻声报出你的学号。按锁上的齿纹复原钥匙。',
  ],
  ['体育馆外 · 修复电台', 3.6, 160.4, 0, 'radio', '散场后，巡夜人的电台还在呼叫末班车。'],
  ['北门外 · 修复电台', 0, -436.8, 0, 'radio', '门卫室无人应答，只有对讲机里传来末班车的报站声。'],
].map(([name, x, z, level, game, story]) => ({ name, x, z, level, game, story }))
const gates = [
  ['北门 · 刷卡离校', 0, -436.8],
  ['格致园 · 接驳车', -306, 738.7],
  ['真草体育场 · 救援点', 150.4, 143.8],
].map(([name, x, z]) => ({ name, x, z, level: 0 }))

// Precompute legal combinations once. All clients and the room draw from the same list.
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) >= 180
const routes = []
for (const gate of gates) {
  function collect(path, from) {
    if (path.length === 4) {
      const inside = path.slice(1).filter((p) => p.level).length
      if (inside === 1 || inside === 2) routes.push([...path, gate])
      return
    }
    for (let i = from; i < clues.length; i++) {
      const p = clues[i]
      if (apart(p, gate) && path.every((q) => q.game !== p.game && apart(p, q)))
        collect([...path, p], i + 1)
    }
  }
  if (apart(start, gate)) collect([start], 0)
}
export function routeFor(round) {
  const index = ((Math.imul(round, 1664525) + 1013904223) >>> 0) % routes.length
  return routes[index].map((point, i) => ({ ...point, i }))
}
export function objectives(route, done) {
  return route.filter((p) =>
    !done ? p.i === 0 : done === 15 ? p.i === 4 : p.i > 0 && p.i < 4 && !(done & (1 << p.i)),
  )
}
export function inReach(p, [x, z, , , ride, h = 0]) {
  return (
    !ride &&
    (!p.game || !!p.level === !!h) &&
    Math.abs(p.level - h) < 1 &&
    Math.hypot(x - p.x, z - p.z) < (p.i ? 6 : 3.5)
  )
}

export const impostorReveal = 3.5
const watcherReach = 10
export const watcherWarning = 3
export const watcherLeap = 0.24

// Test one roll per encounter, even when several objectives overlap.
export function reduceEncounter(points, extra, x, z, h, sites, random, indoors = false) {
  const nearby = p => p && Math.abs((p.level ?? 0) - h) < 1 &&
    (Math.hypot(p.x - x, p.z - z) <= 15 ||
      sites.some(site => Math.hypot(p.x - site.x, p.z - site.z) <= 15))
  const objective = nearby(extra) || points.some(nearby)
  const chance = (objective ? 0.35 : 1) * (indoors ? 0.5 : 1)
  return chance < 1 && random() < 1 - chance
}

export function watcherThreat(kind, distance) {
  return kind === 0 && distance <= watcherReach
}

// The warning starts immediately, overlapping spawn protection rather than extending it.
export function watcherAttack(m, clear, dt, graceLeft = 0) {
  if (!clear) {
    m.windup = 0
    m.leap = 0
    return false
  }
  const step = Math.min(dt, 0.1)
  if (m.windup < watcherWarning || graceLeft > 0) {
    m.windup = Math.min(watcherWarning, m.windup + step)
    m.leap = 0
    return false
  }
  m.leap += step
  return m.leap >= watcherLeap
}

// One check per local player per round, shared by all inspectors in a wave.
export function firstInspection(state, now, illuminated, light, moving) {
  if (!state.used && illuminated) {
    state.used = true
    state.until = now + 3
  }
  if (state.until == null) return
  if (now < state.until) return 'waiting'
  delete state.until
  return light || moving ? 'alarm' : 'pass'
}

// Kinds follow the field guide: watcher, runner, inspector, impostor.
export function pursuitSpeed(kind, evacuating, obeying, disguised, solo = false, grace = false) {
  // The runner can close in during protection, but attacks still wait for it to end.
  if (grace && !disguised && (evacuating || kind !== 1 || obeying)) return 0
  if (evacuating) return [5.6, 6.6, 5.9, 6.3][kind]
  if (disguised) return 5
  // Even a player on stairs (2.9 m/s) can gain ground while following the rules.
  const walk = kind === 1 || kind === 2 || (kind === 3 && solo) ? 2.1 : 0
  if (obeying) return walk
  return [9.1, 12, 9.3, 9.2][kind]
}

// A clear close-range warning also counts when the attacker is behind the player.
// A slow frame or returning from the background must never skip the warning.
export function attackReady(m, warned, danger, dt) {
  const step = Math.min(0.1, dt)
  if (warned) m.seen += step
  m.windup = warned && danger && m.seen >= 1.5 ? m.windup + step : 0
  return m.windup >= 1.2
}

// Clip the sight segment against the campus's rotated collision boxes.
// Sampling at fixed distances can miss a thin door or partition.
export function clearLine(a, b, blocks) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z
  for (const o of blocks) {
    if (o.h <= Math.min(a.y, b.y) || o.base >= Math.max(a.y, b.y)) continue
    const x = a.x - o.x,
      z = a.z - o.z
    if (Math.abs(x) > Math.abs(dx) + o.w + o.d || Math.abs(z) > Math.abs(dz) + o.w + o.d) continue
    let near = 0,
      far = 1
    function clip(origin, dir, min, max) {
      if (Math.abs(dir) < 1e-8) return origin >= min && origin <= max
      const u = (min - origin) / dir,
        v = (max - origin) / dir
      near = Math.max(near, Math.min(u, v))
      far = Math.min(far, Math.max(u, v))
      return near <= far
    }
    if (
      clip(x * o.c - z * o.s, dx * o.c - dz * o.s, -o.w, o.w) &&
      clip(x * o.s + z * o.c, dx * o.s + dz * o.c, -o.d, o.d) &&
      clip(a.y, dy, o.base, o.h)
    )
      return false
  }
  return true
}

// Bit zero is the opening note. The remaining bits are independent clues.
export function pursuit(done, inspection = false) {
  const count = [2, 4, 8].filter((bit) => done & bit).length
  const second = count >= 2
  return {
    second,
    size: inspection || !second ? 1 : count === 3 ? 6 : 3,
    delay: count === 3 ? 3 : 22,
    jitter: count === 3 ? 1 : 16,
  }
}

// The shaded footprint includes stairwells, while the walkable room excludes them.
export function onNightStairs(inRoom, x, z, h) {
  return inRoom(x, z, h, true) && !inRoom(x, z, h)
}

// Prefer the usual bearing, then search other directions and shorter indoor corridors.
export function encounterSites(x, z, angle, kind, size, indoors, blocked) {
  const sites = []
  if (indoors) size = Math.min(size, 1)
  for (let i = 0; i < size; i++) {
    const aim = angle + (i - (size - 1) / 2) * 0.48
    for (let n = 0; n < 48; n++) {
      const bearing = aim + n * 2.399963
      const radius = indoors
        ? [14, 10, 7, 5.5][Math.floor(n / 12)]
        : (kind === 3 ? 23 : 16) + (i % 2) * 3 - Math.floor(n / 12) * 2
      const a = x + Math.sin(bearing) * radius,
        b = z + Math.cos(bearing) * radius
      if (sites.some((p) => Math.hypot(p.x - a, p.z - b) < 3) || blocked(a, b)) continue
      sites.push({ x: a, z: b })
      break
    }
  }
  return sites
}

export const escapeRadius = 40
export const indoorLimit = 2

export function indoorPace(speed, stairs) {
  return stairs ? Math.min(1.6, speed * 0.75) : speed * 0.75
}

// Do not follow the player's current coordinates through an opaque partition.
export function trackPlayer(m, x, z, now, visible) {
  if (visible) {
    m.lastSeen = { x, z }
    m.waitUntil = null
    return m.lastSeen
  }
  const goal = m.lastSeen
  if (goal && Math.hypot(goal.x - m.x, goal.z - m.z) > 0.2) return goal
  m.waitUntil ??= now + 1.5
  if (now >= m.waitUntil) m.searchOver = true
  return null
}

// Probe the current floor's actual walls, including partitions inside a building block.
export function corridorClear(ground, a, b, h) {
  const dx = b.x - a.x, dz = b.z - a.z
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.3)
  for (let i = 1; i < steps; i++) {
    const t = i / steps
    if (ground.collision(a.x + dx * t, a.z + dz * t, a.y + (b.y - a.y) * t, -0.37, h))
      return false
  }
  return true
}

export function indoorBearing(yaw, random) {
  return yaw + (random() < 0.8 ? Math.PI : 0) + (random() - 0.5) * Math.PI * 0.8
}

// Preserve a gap between bearings, but never reserve a fixed compass direction.
export function escapeGap(angles) {
  if (!angles.length) return 2 * Math.PI
  const sorted = [...angles].sort((a, b) => a - b)
  let gap = sorted[0] + 2 * Math.PI - sorted.at(-1)
  for (let i = 1; i < sorted.length; i++) gap = Math.max(gap, sorted[i] - sorted[i - 1])
  return gap
}

// Preserve the usual location/phase preference when it already picks a new kind.
export function preferUnseen(preferred, spawned, random) {
  if (!spawned.has(preferred) || spawned.size === 4) return preferred
  const unseen = [0, 1, 2, 3].filter(kind => !spawned.has(kind))
  return unseen[Math.floor(random() * unseen.length)]
}

export function escapeBatch(active, x, z, last, random, blocked, yaw = 0, indoors = false, spawned = new Set()) {
  const missing = indoors ? Math.min(1, indoorLimit - active.length) : pursuit(15).size - active.length
  if (missing <= 0) return []
  const nearby = active.slice()
  const angles = active.map((m) => Math.atan2(m.x - x, m.z - z))
  const start = (last + 1 + Math.floor(random() * 3)) % 4
  // Stable partition keeps the original rotation once all four have appeared.
  const order = [0, 1, 2, 3].map(i => (start + i) % 4)
  order.sort((a, b) => Number(spawned.has(a)) - Number(spawned.has(b)))
  // Bias some waves toward the player’s heading, including single replacements.
  const rotation = indoors ? indoorBearing(yaw, random) : yaw + (random() - 0.5) * Math.PI * (random() < 0.3 ? 1 : 2)
  const batch = []
  // Alternate sides from the center, leaving a wide escape route opposite.
  const sectors = [0.5, -0.5, 1.5, -1.5, 2.5, -2.5]
  for (let i = 0; i < 48 && batch.length < missing; i++) {
    const offset = i < sectors.length ? (sectors[i] * Math.PI) / 4 : i * 2.399963
    const angle = indoors
      ? rotation + (i ? i * 2.399963 : 0)
      : rotation + offset + (random() - 0.5) * 0.22
    if (indoors && Math.cos(angle - yaw) * Math.cos(rotation - yaw) < 0) continue
    const radius = indoors && i >= 16 ? 6 + random() * 6 : 12 + random() * 8
    const a = x + Math.sin(angle) * radius,
      b = z + Math.cos(angle) * radius
    if (nearby.some((m) => Math.hypot(m.x - a, m.z - b) < 3)) continue
    const bearing = Math.atan2(a - x, b - z)
    if (escapeGap([...angles, bearing]) < Math.PI / 2 || blocked(a, b)) continue
    const entry = { kind: order[batch.length % order.length], x: a, z: b }
    nearby.push(entry)
    angles.push(bearing)
    batch.push(entry)
  }
  return batch
}
