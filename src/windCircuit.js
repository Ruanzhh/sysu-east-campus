// 风起谷河. The same 1080 × 714 north-up drawing drives the landscape, radar,
// and both sides of the 60 Hz simulation. Keep the remixed cliffs and harbour
// outside the extent of the free-roam terrain so switching back never edits it.
export const windUnit = 0.765
export const windX = (u) => 3200 + (u - 540) * windUnit
export const windZ = (v) => (v - 357) * windUnit
export const windU = (x) => (x - 3200) / windUnit + 540
export const windV = (z) => z / windUnit + 357

// Plan intersections and fillet radii. Two quarter arcs with a short tangent
// count as a single drift. The final western switchback tightens from 24 to 18 m.
const plan = [
  [758, 268],
  [401, 268, 28],
  [478, 154, 25],
  [305, 167, 31],
  [305, 61, 39],
  [59, 61, 53],
  [59, 197, 45],
  [197, 149, 31],
  [218, 209, 31],
  [78, 258, 29],
  [98, 316, 27],
  [256, 261, 32],
  [276, 318, 24],
  [89, 384, 36],
  [89, 438, 27],
  [399, 438, 45],
  [399, 516, 32],
  [260, 555, 33],
  [279, 623, 34],
  [579, 623, 54],
  [579, 536, 34],
  [669, 484, 41],
  [650, 376, 34],
  [568, 362, 30],
  [568, 127, 50],
  [723, 64, 40],
  [770, 155, 32],
  [861, 155, 32],
  [947, 67, 45],
  [1014, 134, 44],
  [1014, 358, 48],
  [918, 421, 30],
  [918, 495, 29],
  [1008, 495, 34],
  [1008, 620, 54],
  [823, 662, 43],
  [749, 584, 42],
  [851, 478, 34],
  [744, 403, 29],
  [785, 346, 28],
  [910, 346, 37],
  [910, 268, 37],
  [758, 268],
]
const { sin, cos, tan, atan2, hypot, abs, PI } = Math
const ease = (t) => t * t * (3 - 2 * t)
const heading = (a, b) => atan2(b[0] - a[0], b[1] - a[1])
const wrap = (a) => atan2(sin(a), cos(a))

// Monotone Hermite grades keep the ridge, bridge and pools level at a crest,
// with continuous slopes between them. Heights exclude the curved jump lips.
function profile(points) {
  const slopes = points.slice(1).map(([d, y], i) => (y - points[i][1]) / (d - points[i][0]))
  const tangent = points.map((_, i) => {
    const a = slopes[i - 1],
      b = slopes[i]
    return a * b > 0 ? (2 * a * b) / (a + b) : 0
  })
  return (s) => {
    const i = points.findIndex((p) => p[0] > s) - 1
    if (i < 0) return points.at(-1)[1]
    const [start, low] = points[i],
      [end, high] = points[i + 1],
      span = end - start,
      t = (s - start) / span
    return (
      low + (high - low) * ease(t) + span * t * (t - 1) * ((t - 1) * tangent[i] + t * tangent[i + 1])
    )
  }
}

export function windCircuit({ arc, addBend, pad, splitLane, laps }) {
  function path(nodes) {
    const pieces = [],
      corners = [],
      bends = []
    let x = windX(nodes[0][0]),
      z = windZ(nodes[0][1]),
      yaw = heading(nodes[0], nodes[1]),
      length = 0
    function extend(distance, curve = 0) {
      if (distance < 1e-6) return
      const at = arc(x, z, yaw, curve)
      pieces.push({ s: length, at, curve })
      length += distance
      ;[x, z, yaw] = at(distance)
    }
    for (let i = 1; i < nodes.length; i++) {
      const [u, v, r = 0] = nodes[i],
        angle = r ? wrap(heading(nodes[i], nodes[i + 1]) - yaw) : 0
      const radius = r * windUnit
      extend(hypot(windX(u) - x, windZ(v) - z) - radius * tan(abs(angle) / 2))
      if (!r) continue
      const start = length
      extend(radius * abs(angle), Math.sign(angle) / radius)
      if (abs(angle) < 0.61) continue
      const last = corners.at(-1)
      if (last && angle * last.angle > 0 && start - last.end < 10.5) {
        last.end = length
        last.angle += angle
        last.exitRadius = radius
      } else corners.push({ start, end: length, angle, radius, exitRadius: radius })
    }
    for (const c of corners)
      addBend(
        bends,
        c.start,
        (c.start + c.end) / 2,
        c.end,
        Math.round((c.angle * 180) / PI),
        c.radius,
        c.exitRadius,
      )
    function at(d) {
      const piece = pieces.findLast((p) => p.s <= d) || pieces[0]
      return [...piece.at(d - piece.s), piece.curve]
    }
    return { at, bends, length }
  }
  const line = path(plan),
    L = line.length
  const grade = profile([
    [0, 32],
    [76, 32],
    [143, 35],
    [165, 35],
    [233, 32],
    [307, 34],
    [366, 36.5],
    [435, 42],
    [445, 43],
    [527.5, 50.9],
    [557.5, 50.9],
    [585.5, 48.5],
    [635.5, 48.5],
    [700.5, 47],
    [781.5, 48],
    [871.5, 46],
    [1009.5, 42.5],
    [1171.5, 38],
    [1336.5, 31],
    [1416.5, 31],
    [1469.5, 14],
    [1556.5, 14],
    [1643.5, 12],
    [1746.5, 7.5],
    [1857.5, 6],
    [1889.5, 3],
    [2021.5, 3],
    [2095.5, 2],
    [2251.5, 1],
    [2401.5, 1],
    [2491.5, 5],
    [2591.5, 11],
    [2721.5, 23],
    [2821.5, 27],
    [2901.5, 27],
    [2933.5, 21],
    [3078.5, 21],
    [3261.5, 19],
    [3431.5, 21],
    [3551.5, 23],
    [3671.5, 27],
    [3801.5, 32],
    [L, 32],
  ])
  const routes = []
  // The plotted centreline splits into two actual lanes. Move the cut's
  // endpoints to the gate centre and taper the offset without kinks in yaw.
  function insert(name, curve, height, entry, exit, width, side, jumps) {
    const id = routes.length,
      { bends } = curve
    let { length } = curve,
      n = Math.ceil(length),
      rows = []
    const centre = (side * (9 + splitLane)) / 2
    const start = line.at(entry),
      end = line.at(exit)
    // A and C run parallel to the main road on re-entry. Keep a whole lane
    // between their centrelines until the main verge has narrowed to the seam.
    const shift = (d, merge) => {
      if (!id) return 0
      const long = merge && id !== 2
      const hold = long ? 35 : id === 4 ? 22 : id === 1 ? 0 : 14
      const extra = long ? 3.2 : id === 4 ? 2.6 : id === 1 ? 0 : 1.1
      const span = long ? 62 : id === 4 ? 43 : 32
      if (d < hold) return centre + side * extra * ease(d / hold)
      return (centre + side * extra) * ease(Math.max(0, 1 - (d - hold) / span))
    }
    for (let i = 0; i <= n; i++) {
      const d = (length * i) / n
      const [x, z, yaw, k] = curve.at(d)
      const a = shift(d, false),
        b = shift(length - d, true)
      rows.push([
        x + a * cos(start[2]) + b * cos(end[2]),
        z - a * sin(start[2]) - b * sin(end[2]),
        height(d),
        yaw,
        k,
      ])
    }
    if (id) {
      // Measure the separated lane, not the original pencil line. Otherwise
      // a short inner arc changes the actual car speed and the flying distance.
      const distances = [0]
      for (let i = 1; i <= n; i++)
        distances.push(
          distances[i - 1] + hypot(rows[i][0] - rows[i - 1][0], rows[i][1] - rows[i - 1][1]),
        )
      const metres = (d) => {
        const f = (d * n) / length,
          i = Math.max(0, Math.min(n - 1, Math.floor(f)))
        return distances[i] + (distances[i + 1] - distances[i]) * (f - i)
      }
      for (const b of bends)
        for (const k of ['start', 'turnIn', 'apex', 'release', 'end']) b[k] = metres(b[k])
      for (const j of jumps) j[0] = metres(j[0])
      length = distances[n]
      n = Math.ceil(length)
      let k = 0
      rows = Array.from({ length: n + 1 }, (_, i) => {
        const s = (i / n) * length
        while (distances[k + 1] < s) k++
        const f = (s - distances[k]) / (distances[k + 1] - distances[k])
        return rows[k].map((x, j) => x + (rows[k + 1][j] - x) * f)
      })
      for (let i = 1; i < n; i++) rows[i][3] = heading(rows[i - 1], rows[i + 1])
      for (let i = 1; i < n; i++) rows[i][4] = (wrap(rows[i + 1][3] - rows[i - 1][3]) * n) / (2 * length)
      // Distribute the judgement slots of the bypassed turns across this cut.
      // B has two distinct drifts where the coast has a single hairpin.
      const first = line.bends.findIndex((b) => b.apex > entry)
      const count = line.bends.filter((b) => b.apex > entry && b.apex < exit).length
      bends.forEach((b, i) => {
        b.slot = first - 1 + (count * (i + 1)) / bends.length
      })
    }
    const road = {
      id,
      wind: true,
      name,
      entry,
      exit,
      length,
      n,
      rows,
      bends,
      side,
      centre,
      mouth: abs(centre) - splitLane,
      width,
      scale: length / (exit - entry),
      pads: [],
      jumps: jumps.map(([s, gap, lift, run, name]) => ({ s, gap, lift, run, name })),
    }
    routes.push(road)
    return road
  }
  const main = insert('风起谷河', line, grade, 0, L, 9, 0, [
    [557.5, 22, 3.1, 26, '风轮越脊'],
    [1416.5, 53, 4.5, 28, '断崖跨瀑'],
    [1857.5, 32, 4, 26, '跳岛过湾'],
    [2367.5, 13, 2.25, 27, '桥底掠水'],
    [2901.5, 32, 3.5, 29, '南门飞台'],
  ])
  function cut(name, entry, exit, inner, heights, width, side, jumps = []) {
    const point = (d) => {
      const [x, z] = line.at(d)
      return [windU(x), windV(z)]
    }
    const curve = path([point(entry), ...inner, point(exit)])
    const height = profile([[0, grade(entry)], ...heights, [curve.length, grade(exit)]])
    return insert(name, curve, height, entry, exit, width, side, jumps)
  }
  const b = line.bends
  cut(
    '叶影飞廊',
    b[0].start,
    b[3].start - 5,
    [
      [366, 268, 26],
      [305, 164, 106],
    ],
    [
      [44, 33],
      [100, 38.5],
      [155, 42],
      [172, 43.25],
    ],
    4.5,
    1,
    [[100, 27, 4.1, 22, '叶影飞廊']],
  )
  cut(
    '瀑后石门',
    b[10].end + 27,
    b[11].end + 29,
    [
      [315.666577, 539.38132, 23],
      [314, 623, 22],
    ],
    [],
    4.7,
    1,
  )
  cut(
    '帆影浮排',
    b[12].end + 3,
    b[16].end + 18,
    [
      [579, 547, 39],
      [568, 518, 34],
    ],
    [
      [72, 3],
      [124, 1],
    ],
    4.45,
    1,
    [[72, 48, 5.7, 28, '帆影浮排']],
  )
  cut(
    '叠泉暗廊',
    b[24].end + 7,
    b[27].end + 54,
    [
      [918, 523, 28],
      [950, 560, 26],
      [950, 633.167568, 36],
    ],
    [],
    4.65,
    -1,
  )
  main.branches = routes.slice(1)
  for (const s of [41, 528, 1381, 1833, 2310, 2869, 3915]) pad(main, s, 0, main.width)
  pad(main, 2148, 0, 4.7)
  pad(main, 3200, 0, 5.8)
  const gates = [
    [0, '图书馆'],
    [106, '朱红大桥'],
    [488, '风轮高地'],
    [807, '三连发卡'],
    [1223, '西岸岩峡'],
    [1551, '飞瀑湾'],
    [1815, '潮汐木桥'],
    [1991, '白帆码头'],
    [2324, '筱园水廊'],
    [2521, '东岭'],
    [3045, '南门叠泉'],
    [3471, '木棉道'],
  ].map(([s, name]) => ({ s, name }))
  const raft = routes[3]
  return {
    id: 'wind',
    name: main.name,
    routes,
    gates,
    lapLength: L,
    finishDistance: L * laps,
    preview: { road: raft.id, distance: raft.entry + 28 / raft.scale },
  }
}
