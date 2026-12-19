// One balance table for the server, damage model, HUD and the inspection bench.
// Distances are game metres, time in ms. Spread and kick use degrees.
export const battleHealth = 150
// The horror scenarios and street brawls have their own health budgets.
export const roundHealth = (night) => (night ? 100 : battleHealth)
export const guns = {
  smg: {
    name: '雨燕冲锋枪',
    tag: 'SW-9',
    family: '冲锋枪',
    tint: 0x50ddd2,
    mag: 24,
    reserve: 48,
    interval: 146,
    reload: 1380,
    zoom: 1.45,
    damage: 17,
    low: 8,
    reach: 44,
    fade: 13,
    hip: 1.35,
    aim: 0.36,
    kick: 0.31,
    recovery: 245,
    auto: true,
    note: '适合巷道和楼梯，边移动边腰射。远端伤害衰减快。',
  },
  rifle: {
    name: '木棉突击步枪',
    tag: 'KM-18',
    family: '突击步枪',
    tint: 0xffba55,
    mag: 18,
    reserve: 54,
    interval: 205,
    reload: 1840,
    zoom: 1.85,
    damage: 23,
    low: 14,
    reach: 82,
    fade: 30,
    hip: 2.08,
    aim: 0.21,
    kick: 0.56,
    recovery: 365,
    auto: true,
    note: '中距离压制。短点射比持续扫射更稳，适合守路口。',
  },
  pump: {
    name: '赤沙霰弹枪',
    tag: 'CS-5',
    family: '霰弹枪',
    tint: 0xfd824d,
    mag: 5,
    reserve: 15,
    interval: 820,
    reload: 2160,
    zoom: 1.25,
    damage: 80,
    low: 12,
    reach: 21,
    fade: 5,
    hip: 0.82,
    aim: 0.45,
    kick: 1.62,
    recovery: 490,
    pellets: 8,
    note: '八枚弹丸分别判定。贴身威力大，打完一发可闪避退回掩体。',
  },
  dmr: {
    name: '星轨精确步枪',
    tag: 'XG-8',
    family: '精确步枪',
    tint: 0xef96fe,
    mag: 8,
    reserve: 24,
    interval: 485,
    reload: 2050,
    zoom: 2.35,
    damage: 41,
    low: 29,
    reach: 106,
    fade: 58,
    hip: 3.45,
    aim: 0.095,
    kick: 0.98,
    recovery: 525,
    note: '战术空投限定。中远距离快速追击，换弹前记得找掩体。',
  },
  sniper: {
    name: '狙击枪',
    tag: 'LY-5',
    family: '栓动狙击枪',
    tint: 0xff5353,
    mag: 5,
    reserve: 10,
    interval: 1250,
    reload: 2680,
    zoom: 3,
    damage: 65,
    low: 65,
    reach: 120,
    fade: 120,
    hip: 8.31,
    aim: 0,
    kick: 2.15,
    recovery: 820,
    note: '稀有长枪。开镜静止时无随机散布，腰射散布最大。',
  },
}
export const gun = (kind) => (Object.hasOwn(guns, kind) ? guns[kind] : null)
export const fieldGuns = ['smg', 'rifle', 'pump']
export const shotRange = (kind) => gun(kind)?.reach ?? 26
// Magnification is a ratio of focal lengths, not a ratio of angles.
export const aimedFov = (w, base = 65) =>
  (360 / Math.PI) * Math.atan(Math.tan((base * Math.PI) / 360) / w.zoom)

export function damageAt(kind, d) {
  const w = gun(kind)
  if (!w || d > w.reach) return 0
  const k = d <= w.fade ? 0 : (d - w.fade) / (w.reach - w.fade)
  return Math.round(w.damage + (w.low - w.damage) * k)
}

// Eight samples in a fixed cone, shared by all receivers. A grazing shot
// connects with only the pellets that intersect the silhouette.
const pellets = [
  [0, 0],
  [-0.017, 0.014],
  [0.019, -0.012],
  [0.012, 0.036],
  [-0.013, -0.038],
  [0.049, 0.009],
  [-0.045, -0.018],
  [0.037, -0.042],
]
export function impact(kind, distance, yawError, height, mark) {
  const w = gun(kind)
  const base = damageAt(kind, distance)
  if (!base || Math.abs(yawError) > 1.45 || !Number.isFinite(height)) return 0
  const miss = Math.sin(yawError) * distance
  if (w.pellets) {
    let count = 0
    for (const [dx, dy] of pellets) {
      const h = height + distance * dy
      const x = miss + dx * distance
      if (Math.abs(x) <= 0.51 && h >= -0.08 && h <= 1.94) {
        count++
        mark?.(x, h)
      }
    }
    return Math.round((base * count) / w.pellets)
  }
  if (Math.abs(yawError) > Math.atan2(0.46, distance) + 0.008 || height < -0.08 || height > 1.94)
    return 0
  mark?.(miss, height)
  const upper = kind === 'sniper' ? 1.4 : 1.55
  return Math.round(base * (height >= 1.52 ? upper : height < 0.67 ? 0.78 : 1))
}

// Stationary target at the centre of the sight. This also counts the
// pellets that miss the board, and any reload between the first and last hit.
export function hitEstimate(kind, distance, armor = 0) {
  const w = gun(kind)
  const damage = impact(kind, distance, 0, 1.21)
  if (!damage) return null
  const shots = Math.ceil((battleHealth + armor) / damage)
  if (shots > w.mag + w.reserve) return { damage, shots }
  const loads = Math.floor((shots - 1) / w.mag)
  const ms = (shots - 1) * w.interval + loads * Math.max(0, w.reload - w.interval)
  return { damage, shots, ms }
}

export function dispersion(w, ads, speed, heat) {
  const moving = Math.min(1, Math.abs(speed) / 6)
  return (ads ? w.aim : w.hip) + (w === guns.smg ? 0.42 : 0.92) * moving + heat * 0.15
}
export const addKick = (w, current) => Math.min(4.2, current + w.kick)
export function decay(w, kick, dt) {
  return kick * Math.exp(-Math.max(0, dt) / w.recovery)
}
export function spreadAngles(angles, w, ads, speed, heat, random = Math.random) {
  const a = random() * 2 * Math.PI
  const r = Math.sqrt(random()) * dispersion(w, ads, speed, heat)
  const yaw = angles[0] + (r * Math.cos(a) * Math.PI) / 180
  const pitch = angles[1] + ((heat + r * Math.sin(a)) * Math.PI) / 180
  return [Math.atan2(Math.sin(yaw), Math.cos(yaw)), Math.min(Math.PI / 2, Math.max(-Math.PI / 2, pitch))]
}
