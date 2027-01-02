// World coordinates, in metres. The first clue is upstairs in the tile room.
export const encounterGrace = { first: 4, repeat: 3 }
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
export const northGate = { name: '北门 · 刷卡离校', x: 0, z: -436.8, level: 0 }
const gates = [
  [northGate.name, northGate.x, northGate.z],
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

// Only the two investigation stages use longer encounters. The final chase
// shares indoor tracking but needs to recycle lost pursuers promptly.
const investigating = m => m.stage === 2 || m.stage === 3

export function encounterExpired(m, clock, distance) {
  if (m.kind === 2) return false
  if (clock - m.start >= (investigating(m) ? 36 : 26)) return true
  if (m.kind !== 3 || m.disguise != null) return false
  return clock - (m.revealed ?? m.start) >= (investigating(m) ? 12 : 8) || distance >= 15
}

export const impostorReach = 3.6
export const impostorReveal = 5
export const impostorSpawnMin = indoors => indoors ? 12 : 22
export const attackWindup = finale => finale ? 0.9 : 0.5
export function attackReach(kind, finale = false) {
  if (finale) return kind === 3 ? 3 : 3.4
  if (kind === 3) return impostorReach
  return kind === 1 || kind === 2 ? 4 : 3.4
}
export const impostorWarning = 6

// The photographer already clears their own wave. Apply the same flash to
// nearby pursuers simulated by other players, once per shutter, on their owner.
export function teammateFlash(shots, player, night, elapsed) {
  const shot = player.nightGear?.[1]
  if (!shot || player.down || player.ghost || !night.cameras?.includes(player.seat)) return false
  const at = shot - 1
  const last = shots.get(player.seat)
  if (at > elapsed + 500 || elapsed - at > 2000) return false
  if (last && at <= last.at) return false
  const cooldown = night.stage === 4 ? 32000 : 55000
  if (last?.stage === night.stage && at - last.at < cooldown - 1) return false
  shots.set(player.seat, { at, stage: night.stage })
  return true
}

export function inFlashRadius([x, z, , , , floor = 0], position) {
  return Math.abs(position.y - floor) < 2 && Math.hypot(position.x - x, position.z - z) <= 6
}

const watcherReach = 6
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

// The proximity countdown starts only after the player has had time to orient.
export function watcherAttack(m, clear, dt, graceLeft = 0) {
  if (!clear || graceLeft > 0) {
    m.windup = 0
    m.leap = 0
    return false
  }
  const step = Math.min(dt, 0.1)
  if (m.windup < watcherWarning) {
    m.windup = Math.min(watcherWarning, m.windup + step)
    m.leap = 0
    return false
  }
  m.leap += step
  return m.leap >= watcherLeap
}

// Looking stops movement, but only a safe distance counts towards dismissal.
export function watcherContact(m, looking, exposed, dt, graceLeft) {
  if (watchedAway(m, looking && !exposed, dt)) {
    m.searchOver = true
    return false
  }
  return watcherAttack(m, exposed, dt, graceLeft)
}

export function watchedAway(m, watching, dt) {
  m.gazeTime = watching ? (m.gazeTime || 0) + Math.min(dt, 0.1) : 0
  return m.gazeTime >= 8 - 1e-6
}

export const redLightSeconds = 3
export function inspectionState(m, now, violation) {
  if (now < m.start + redLightSeconds) return 'warning'
  if (violation) {
    delete m.clearSince
    return 'chase'
  }
  m.clearSince ??= now
  return now - m.clearSince >= (investigating(m) ? 7 : 5) ? 'leave' : 'wait'
}

export function violates(kind, speed, ride, lamp) {
  if (kind === 1) return !!ride || Math.abs(speed) >= 5.5
  if (kind === 2) return !!ride || !!lamp || Math.abs(speed) > 0.2
  return false
}

export function farthestCopy(me, players, x, z) {
  let copy = me, far = -1
  for (const p of players) {
    if (p.seat === me.seat || p.down || p.ghost) continue
    const d = Math.hypot(p.pose[0] - x, p.pose[1] - z)
    if (d > far) {
      far = d
      copy = p
    }
  }
  return copy
}

// This view offset also travels when the torch is off, including a glance backwards.
export function teammateWatching(m, players, seat, floor, visible) {
  return players.some(p => {
    if (p.seat === seat || p.down || p.ghost || Math.abs((p.pose[5] || 0) - floor) >= 2) return false
    const dx = m.x - p.pose[0], dz = m.z - p.pose[1]
    const d = Math.hypot(dx, dz)
    const yaw = p.pose[2] + (p.nightGear?.[3] || 0) / 100
    return d <= 42 && dx * Math.sin(yaw) + dz * Math.cos(yaw) > .7 * d && visible(p)
  })
}

// When nobody looks, the watcher seeks the nearest reachable player.
// Other mobile threats still require a rule violation.
export function nextTarget(m, players, seat, floor, eligible, currentDistance) {
  if (m.kind !== 0 && m.kind !== 1 && m.kind !== 2) return
  const self = players.find(p => p.seat === seat)
  let best, range = m.kind === 0
    ? Math.min(95, currentDistance ?? Math.hypot(self.pose[0] - m.x, self.pose[1] - m.z)) - .2
    : 20
  for (const p of players) {
    if (p.seat === seat || p.down || p.ghost || Math.abs((p.pose[5] || 0) - floor) >= 2) continue
    const d = Math.hypot(p.pose[0] - m.x, p.pose[1] - m.z)
    if (d >= range || (m.kind !== 0 && !violates(m.kind, p.pose[3], p.pose[4], p.nightGear?.[0])) || !eligible(p)) continue
    best = p
    range = d
  }
  return best
}

export function spawnClear(kind, x, z, floor, players, minimum, manualIndoor = false) {
  const radius = kind === 0 ? (manualIndoor ? watcherReach + 2 : Math.max(minimum, 13)) : minimum
  return players.every(p => p.ghost || Math.abs((p.pose[5] || 0) - floor) >= 2 ||
    Math.hypot(p.pose[0] - x, p.pose[1] - z) >= radius)
}

// Kinds follow the field guide: watcher, runner, inspector, impostor.
export function pursuitSpeed(kind, evacuating, obeying, disguised, grace = false) {
  // Revealing starts pursuit immediately. Grace still delays contact damage.
  if (kind === 3 && !evacuating) return disguised ? 5 : 5.5
  if (evacuating) return [5.6, 6.6, 5.9, 5.5][kind]
  // Even a player on stairs (2.9 m/s) can gain ground while following the rules.
  if (grace || obeying) return kind === 1 ? 2.1 : 0
  return [9.1, 12, 9.3][kind]
}

// A clear close-range warning also counts when the attacker is behind the player.
// A slow frame or returning from the background must never skip the warning.
export function attackReady(m, warned, danger, dt) {
  const step = Math.min(0.1, dt)
  if (warned) m.seen += step
  m.windup = warned && danger && m.seen >= 1.5 ? m.windup + step : 0
  return m.windup + 1e-9 >= attackWindup(false)
}

// Both local and replicated pursuers need a clear approach. The reaction
// window overlaps the wind-up, so running straight through is still risky.
export function chaseContact(track, player, body, clear, dt) {
  const range = Math.hypot(player.x - body.x, player.z - body.z)
  const exposed = range < 22 && Math.abs(player.y - body.y) < 1.25 && clear(player, body)
  const step = Math.min(dt, 0.1)
  track.exposure = exposed ? (track.exposure || 0) + step : 0
  track.windup = exposed && range < attackReach(body.kind, true) ? (track.windup || 0) + step : 0
  if (track.exposure + 1e-9 < 0.8) return false
  return track.windup + 1e-9 >= (range < 1.2 ? 0.25 : attackWindup(true))
}

export const chaseSpawnMin = indoors => indoors ? 9 : 15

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
    size: inspection || !second ? 1 : count === 3 ? 6 : 2,
    delay: count === 3 ? 3 : second ? 15 : 25,
    jitter: count === 3 ? 1 : second ? 10 : 15,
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
      const band = Math.floor(n / 12)
      const radius = kind === 0 ? [16, 15, 14, 13.1][band]
        : kind === 3 ? impostorSpawnMin(indoors) + (indoors ? [8, 5, 2, 0.1] : [10, 7, 4, 1])[band]
        : indoors ? [14, 10, 8, 6.1][band]
        : 16 + (i % 2) * 3 - band * 2
      const a = x + Math.sin(bearing) * radius,
        b = z + Math.cos(bearing) * radius
      if (sites.some((p) => Math.hypot(p.x - a, p.z - b) < 3) || blocked(a, b, kind)) continue
      sites.push({ x: a, z: b })
      break
    }
  }
  return sites
}

// Test spawns prefer the front of the player, then try shorter clear paths.
export function summonSite(x, z, yaw, blocked, kind, indoors = false) {
  const radii = kind === 0 ? [14, 13.1, 16] : [9, 8, 7, 6.1]
  if (indoors) radii.push(...(kind === 0 ? [11, 9, 8] : [5.5, 4.8]))
  for (const radius of radii) {
    for (let i = 0; i < 24; i++) {
      const angle = yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 12
      const a = x + Math.sin(angle) * radius
      const b = z + Math.cos(angle) * radius
      if (!blocked(a, b)) return { x: a, z: b }
    }
  }
}

export const escapeRadius = 40
export const indoorLimit = 2

export function outOfPursuit(m, x, z, yaw) {
  const dx = m.x - x, dz = m.z - z
  const distance = Math.hypot(dx, dz)
  if (distance <= 22) return false
  if (distance > escapeRadius) return true
  // Front and rear each span 90 degrees around the player's heading.
  const forward = dx * Math.sin(yaw) + dz * Math.cos(yaw)
  if (forward <= -distance * Math.SQRT1_2) return true
  return forward < distance * Math.SQRT1_2 && distance > 30
}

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
  m.waitUntil ??= now + (investigating(m) ? 4 : 1.5)
  if (now >= m.waitUntil) m.searchOver = true
  return null
}

// A building's outer collision box encloses its walkable rooms.
export function monsterSight(ground, blocks, indoors, h, a, b) {
  return indoors ? corridorClear(ground, a, b, h) : clearLine(a, b, blocks)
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

export function skipLatecomer(stage, speed) {
  return (stage === 2 || stage === 3) && violates(1, speed, false)
}

// Preserve the usual location/phase preference when it already picks a new kind.
export function preferUnseen(preferred, spawned, random, skipRunner = false) {
  const eligible = skipRunner ? [0, 2, 3] : [0, 1, 2, 3]
  const unseen = eligible.filter(kind => !spawned.has(kind))
  const pool = unseen.length ? unseen : eligible
  return pool.includes(preferred) ? preferred : pool[Math.floor(random() * pool.length)]
}

export function escapeBatch(active, x, z, last, random, blocked, yaw = 0, indoors = false, spawned = new Set(), vacancies = 6) {
  const missing = Math.min(vacancies, indoors ? Math.min(1, indoorLimit - active.length) : pursuit(15).size - active.length)
  if (missing <= 0) return []
  const nearby = active.slice()
  const angles = active.map((m) => Math.atan2(m.x - x, m.z - z))
  const start = (last + 1 + Math.floor(random() * 3)) % 4
  // Stable partition keeps the original rotation once all four have appeared.
  const order = [0, 1, 2, 3].map(i => (start + i) % 4)
  order.sort((a, b) => Number(spawned.has(a)) - Number(spawned.has(b)))
  // Bias some waves toward the player’s heading, including single replacements.
  const rotation = indoors ? indoorBearing(yaw, random) : yaw + (random() - 0.5) * Math.PI * (random() < 0.42 ? 1 : 2)
  const batch = []
  // Alternate sides from the center, leaving a wide escape route opposite.
  const sectors = [0.5, -0.5, 1.5, -1.5, 2.5, -2.5]
  for (let i = 0; i < 48 && batch.length < missing; i++) {
    const offset = i < sectors.length ? (sectors[i] * Math.PI) / 4 : i * 2.399963
    const angle = indoors
      ? rotation + (i ? i * 2.399963 : 0)
      : rotation + offset + (random() - 0.5) * 0.22
    if (indoors && Math.cos(angle - yaw) * Math.cos(rotation - yaw) < 0) continue
    let kind = order[batch.length % order.length]
    // Narrow corridors may have no safe watcher site. Other kinds can still fill the gap.
    if (kind === 0 && indoors && i >= 16) kind = 1
    const minimum = Math.max(kind === 0 ? 13.1 : 0, chaseSpawnMin(indoors))
    const radius = indoors && i >= 16 ? minimum + random() * 3 : Math.max(minimum, 12) + random() * (indoors ? 7 : 5)
    const a = x + Math.sin(angle) * radius,
      b = z + Math.cos(angle) * radius
    if (nearby.some((m) => Math.hypot(m.x - a, m.z - b) < 3)) continue
    const bearing = Math.atan2(a - x, b - z)
    if (escapeGap([...angles, bearing]) < Math.PI / 2 || blocked(a, b, kind)) continue
    const entry = { kind, x: a, z: b }
    nearby.push(entry)
    angles.push(bearing)
    batch.push(entry)
  }
  return batch
}
