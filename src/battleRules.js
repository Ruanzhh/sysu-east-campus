import { supplies } from './supplies.js'

// Each approach links three actual outdoor supply clusters. Indoors and
// water are excluded, including from possible last circles.
const routes = [
  [
    '北门航线',
    [6, -378, '逸仙道北段'],
    [138, -268, '公教楼东侧'],
    [8, '北门'],
    [100, '东教学区'],
    [4, '公共教学楼'],
  ],
  [
    '中轴航线',
    [40, -187, '行政会议中心'],
    [-68, -44, '湖畔步道'],
    [104, '公教北侧'],
    [44, '中央草坪'],
    [0, '图书馆'],
  ],
  [
    '西翼航线',
    [-139, -175, '谷河北路'],
    [-54, -113, '中央草坪西侧'],
    [40, '信息学院'],
    [12, '行政楼'],
    [52, '谷河西岸'],
  ],
  [
    '体育场航线',
    [102, 156, '真草体育场'],
    [64, 90, '图书馆东坡'],
    [0, '图书馆'],
    [88, '体育馆东'],
    [20, '真草体育场'],
  ],
  [
    '谷河航线',
    [-165, 142, '筱园东路'],
    [-91, 159, '篮球场'],
    [60, '筱园西侧'],
    [56, '体育馆西'],
    [92, '东校道'],
  ],
  [
    '生活区航线',
    [-201, 750, '第一食堂'],
    [-122, 662, '明德园'],
    [28, '格致园'],
    [76, '明德园南'],
    [24, '明德园'],
  ],
  [
    '南苑航线',
    [-56, 878, '三饭外侧'],
    [-211, 1015, '慎思园西侧'],
    [72, '一饭西侧'],
    [32, '慎思园'],
    [36, '至善园'],
  ],
]
export const stationRadius = 7
// Keep outdoor approaches clear even when the active match uses a different route.
export function nearStation(x, z, margin = 0) {
  const radiusSquared = (stationRadius + margin) ** 2
  const inside = ([u, w]) => (u - x) ** 2 + (w - z) ** 2 <= radiusSquared
  return routes.some(([, recon, aid]) => inside(recon) || inside(aid))
}
export const captureMs = 6000
const stationWindows = {
  recon: { start: 35000, end: 115000 },
  aid: { start: 120000, end: 225000 },
}
function station(key, [x, z, place]) {
  return { key, x, z, place, ...stationWindows[key] }
}

export function atStation(pose, site) {
  return (
    pose[4] === 0 &&
    !pose[5] &&
    pose[8] == null &&
    (pose[0] - site.x) ** 2 + (pose[1] - site.z) ** 2 <= stationRadius ** 2
  )
}

export const autoExit = 14000
export const glideMs = 6400
export const cargoTime = 57000
export const cargoFall = 12000
// Start and end in seconds, target radius in metres, fraction of centre travel.
// A 5 m/s walker can outrun even the fast side of the most off-centre ring.
const stages = [
  [90, 170, 222, 0.37],
  [210, 270, 122, 0.69],
  [300, 340, 65, 0.88],
  [365, 400, 29, 0.97],
  [420, 445, 10, 1],
  [460, 480, 0, 1],
]
export const classicStages = [
  [120, 240, 700],
  [285, 375, 400],
  [405, 465, 200],
  [495, 540, 80],
  [565, 600, 25],
  [620, 650, 0],
]

// Each pair of rings increases damage. The final rate applies only after
// closure. Both the HUD and the room charge the rate at the actual tick.
export const zonePeriod = 5000
export const zoneRates = [6, 9, 12, 15].map((damage, i) => ({
  damage,
  tactical: i ? stages[i * 2 - 1][1] * 1000 : 0,
  classic: i ? classicStages[i * 2 - 1][1] * 1000 : 0,
}))
export function zoneDamage(tactical, elapsed) {
  return zoneRates.findLast((rate) => elapsed >= (tactical ? rate.tactical : rate.classic)).damage
}
const blend = (a, b, t) => a + (b - a) * t
export function interpolate(a, b, t) {
  return { x: blend(a.x, b.x, t), z: blend(a.z, b.z, t) }
}

export function routeForBattle(round) {
  let seed = round >>> 0
  function choose(n) {
    seed = (Math.imul(seed ^ (seed >>> 16), 0x45d9f3b) + 0x6d2b79f5) >>> 0
    return (seed >>> 8) % n
  }
  const [name, recon, aid, ...route] = routes[choose(routes.length)]
  const stations = [station('recon', recon), station('aid', aid)]
  if (choose(2)) route.reverse()
  const sites = route.map(([i, name]) => ({ ...supplies[i], name }))
  const final = sites[choose(3)]
  const cargo = sites[1]
  // Use the nearby bonus point so the box never hides the initial gun.
  const box = { ...supplies[cargo.id + 3], name: cargo.name }
  const initial = { ...sites[1], radius: 400 }
  let from = initial
  const circles = stages.map(([a, b, radius, t]) => {
    const target = { ...interpolate(initial, final, t), radius }
    const step = { start: a * 1000, end: b * 1000, from, target }
    from = target
    return step
  })
  return { name, sites, box, circles, stations }
}

export function battleZone(plan, ms) {
  let i = 0
  for (const { start, end, from, target } of plan.circles) {
    i++
    if (ms >= end) continue
    const wait = ms < start
    const f = wait ? 0 : (ms - start) / (end - start)
    return {
      ...interpolate(from, target, f),
      nextX: target.x,
      nextZ: target.z,
      radius: blend(from.radius, target.radius, f),
      nextRadius: target.radius,
      stage: i,
      phase: wait ? 'wait' : 'shrink',
      remaining: (wait ? start : end) - ms,
    }
  }
  const final = plan.circles.at(-1).target
  return {
    ...final,
    nextX: final.x,
    nextZ: final.z,
    stage: i,
    phase: 'closed',
    remaining: 0,
    nextRadius: 0,
  }
}

// Circles are nested, so a fixed point exits at most once. Binary search
// the single moving stage, using the same inclusive boundary as the map.
export function battleArrival(plan, x, z) {
  const out = ({ x: a, z: b, radius }) => Math.hypot(x - a, z - b) > radius
  if (out(plan.circles[0].from)) return 0
  for (const { start, end, target } of plan.circles) {
    if (!out(target)) continue
    let lo = start,
      hi = end
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2)
      if (out(battleZone(plan, mid))) hi = mid
      else lo = mid
    }
    return hi
  }
  return plan.circles.at(-1).end
}

// The white ring already previews this stage's destination. A recon win
// shows one further destination, for the first two stages only.
export function reconTarget(plan, match) {
  const intel = match.stations?.recon
  if (intel?.won && intel.mine && match.stage <= 2) return plan.circles[match.stage].target
}

// World bounds of the relevant fight. Keep both the player and the white
// circle on screen. Late circles use a tighter view, with a minimum span so
// buildings, ground loot and the way out remain legible.
export function battleFrame(plan, match, player, guide) {
  const { nextX: x, nextZ: z, nextRadius: r } = match
  const points = [{ x: x - r, z: z - r }, { x: x + r, z: z + r }, player]
  if (match.stage === 1) points.push(...plan.sites)
  // Do not pan the numbered targets under a finger during the flyover.
  if (match.elapsed < autoExit) points.push(airplane(plan, 0), airplane(plan, autoExit))
  for (const site of plan.stations)
    if (match.elapsed < site.end && !match.stations?.[site.key]?.won) points.push(site)
  if (
    !match.cargoTaken &&
    match.elapsed >= cargoTime - cargoFall &&
    Math.hypot(plan.box.x - match.x, plan.box.z - match.z) <= match.radius
  )
    points.push(plan.box)
  if (guide) points.push(guide)
  const xs = points.map((p) => p.x),
    zs = points.map((p) => p.z)
  const left = Math.min(...xs),
    right = Math.max(...xs),
    top = Math.min(...zs),
    bottom = Math.max(...zs)
  return {
    x: (left + right) / 2,
    z: (top + bottom) / 2,
    width: Math.max(180, right - left + 94),
    height: Math.max(180, bottom - top + 94),
  }
}

export function airplane(plan, elapsed) {
  const [a, b, c] = plan.sites
  const t = (elapsed - autoExit / 2) / 4800
  // Round off the middle bend over 2.4 seconds instead of snapping the
  // camera when the aircraft turns over the cargo district.
  const incoming = interpolate(a, b, t + 1),
    outgoing = interpolate(b, c, t)
  const f = Math.min(1, Math.max(0, (t + 0.25) * 2))
  const start = interpolate(a, b, 0.75),
    end = interpolate(b, c, 0.25)
  const p =
    t < -0.25
      ? incoming
      : t > 0.25
        ? outgoing
        : interpolate(interpolate(start, b, f), interpolate(b, end, f), f)
  const dx = blend(b.x - a.x, c.x - b.x, f),
    dz = blend(b.z - a.z, c.z - b.z, f)
  return { ...p, yaw: Math.atan2(dx, dz), y: 107 }
}

// Six equally distant positions around the pickup keep simultaneous drops
// apart. Test these against the actual campus mesh in test/scenarios.js.
export function landingPoint(plan, site, seat) {
  const p = plan.sites[site]
  if (seat == null) return p
  const center = plan.sites[1]
  const heading = Math.atan2(center.x - p.x, center.z - p.z)
  const h = heading + (Math.PI / 3) * [3, 0, 2, 5, 4, 1][seat % 6]
  return { x: p.x + 1.04 * Math.sin(h), z: p.z + 1.04 * Math.cos(h), yaw: heading }
}

export function descent(plan, site, exit, elapsed, seat) {
  const start = airplane(plan, exit),
    end = landingPoint(plan, site, seat)
  const t = Math.max(0, Math.min(1, (elapsed - exit) / glideMs))
  const f = t * (2 - t)
  return {
    ...interpolate(start, end, f),
    yaw: Math.atan2(end.x - start.x, end.z - start.z),
    y: 107 * (1 - f * 0.72 - t * 0.28),
    t,
  }
}
