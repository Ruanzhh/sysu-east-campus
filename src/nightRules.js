// World coordinates, in metres. The first clue is upstairs in the tile room.
export const deadline = 20 * 60 * 1000
const clues = [
  ['图书馆 · 借书证', 0, -22.6, 'card'],
  ['公教楼 · 合上电闸', 70.3, -177.8, 'panel'],
  ['一饭 · 切断广播', -195.4, 761.4, 'echo'],
  ['隧道 · 遗失的钥匙', -376.1, 590.7, 'key'],
  ['体育馆 · 修复电台', 3.6, 160.4, 'radio'],
]
const gates = [
  ['北门 · 刷卡离校', 0, -436.8],
  ['格致园 · 接驳车', -306, 738.7],
  ['真草体育场 · 救援点', 150.4, 143.8],
]
export function routeFor(round) {
  let seed = round >>> 0
  function pick(list) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return list.splice(Math.floor((seed / 4294967296) * list.length), 1)[0]
  }
  const pool = clues.slice()
  return [
    ['麻将桌 · 拿手电和纸条', -85.3, 891, 9.45],
    pick(pool),
    pick(pool),
    pick(pool),
    pick(gates.slice()),
  ].map(([name, x, z, extra], i) => ({
    name,
    x,
    z,
    level: i === 0 ? extra : 0,
    game: i > 0 && i < 4 ? extra : undefined,
    i,
  }))
}
export function objectives(route, done) {
  return route.filter((p) =>
    !done ? p.i === 0 : done === 15 ? p.i === 4 : p.i > 0 && p.i < 4 && !(done & (1 << p.i)),
  )
}
export function inReach(p, [x, z, , , ride, h = 0]) {
  return !ride && Math.abs(p.level - h) < 1 && Math.hypot(x - p.x, z - p.z) < (p.i ? 6 : 3.5)
}

// Kinds follow the field guide: watcher, runner, inspector, impostor.
export function pursuitSpeed(kind, evacuating, obeying, disguised, violation = 3, solo = false) {
  if (disguised) return 5
  if (evacuating) return [7.3, 8.25, 7.6, 7.9][kind]
  // Even a player on stairs (2.9 m/s) can gain ground while following the rules.
  const walk = kind === 1 || kind === 2 || (kind === 3 && solo) ? 2.1 : 0
  if (obeying) return walk
  const ramp = Math.max(0, Math.min(1, (violation - 0.8) / 1.5))
  return walk + ([9.1, 9.5, 9.3, 9.2][kind] - walk) * ramp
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
    size: inspection || !second ? 1 : count === 3 ? 5 : 3,
    delay: count === 3 ? 9 : 22,
    jitter: count === 3 ? 6 : 16,
  }
}
