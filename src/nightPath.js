import { U, W, T, scene } from './engine.js'
import { diningHeight, thirdPoint, storey, frame, stairs3, thirdFrame, porches, well, west, stair, cz } from './diningPlan.js'

import { interiorAt } from './indoorPlan.js'
import { wings, stair as schoolStair } from './xiaoyuanPlan.js'

// World-space thresholds for buildings that don't use the standard floor plans.
export const hallExits = porches.flatMap(p => p.doors.map(x => thirdFrame(frame(p.side, x, p.setback))))
const passages = [
  ...stairs3.map(s => [thirdFrame(s), well.width]),
  ...hallExits.map(p => [p, 0]),
  [frame(west, stair.right, 0, -Math.PI / 2), stair.right - stair.left],
  [frame(west, stair.right, cz, -Math.PI / 2), stair.right - stair.left],
  [frame(west, 0, 0), 0],
  ...wings.flatMap(w => [
    ...w.doors.map(d => [d.t, 0]),
    ...[w.east, w.west].map(t => [frame(t, 0, -schoolStair.half), schoolStair.half * 2]),
  ]),
].map(([p, width]) => [p, frame(p, 0, width)])

function nearOpening(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z
  const t = Math.max(0, Math.min(1, ((x-a.x)*dx + (z-a.z)*dz) / (dx*dx + dz*dz || 1)))
  return (x-a.x-t*dx)**2 + (z-a.z-t*dz)**2 <= 64
}

export function protectedPassage(x, z, h) {
  const hit = interiorAt(x, z, h)
  if (!hit) return passages.some(([a,b]) => nearOpening(x,z,a,b))
  const {p, x: u, z: v, f} = hit
  if (p.stairs?.some(s => f.i >= s.first && Math.hypot(Math.max(0, Math.abs(u-s.x)-s.half), v-s.z) <= 8))
    return true
  if (p.portals?.some(([a,b]) => Math.hypot(u-a,v-b) <= 8)) return true
  if (p.entries.some(e => Math.hypot(Math.max(0, Math.abs(u-e.x)-e.half),v-e.side*p.d) <= 8)) return true
  return p.extraLandings?.some(([a,b]) => f.i < 2 && Math.hypot(u-a,v-b) <= 8) ?? false
}

// Follow the return lane first, cross the landing, then descend the opposite lane.
export function escapePath() {
  const path = []
  function point(q, d, level, name) {
    const [u, w] = thirdPoint(q, d)
    path.push({ x: U(u), z: W(w), q, d, level, name })
  }
  point(67.5, 19.96, storey(2), '麻将房')
  point(67.5, 8.87, storey(2), '出门直走到走廊')
  point(41.54, 8.87, storey(2), '沿走廊到东侧楼梯')
  for (let f = 2; f > 0; f--) {
    const lane = (a, b, level, name) => {
      const p = frame(stairs3[0], a, b)
      point(p.x, p.z, level, name)
    }
    lane(-1.94, 4.5, storey(f), '转向下行梯段')
    lane(6.12, 4.5, storey(f - 0.5), '下楼到折返平台')
    lane(6.12, 1.5, storey(f - 0.5), '绕过中间扶手')
    lane(-1.94, 1.5, storey(f - 1), f === 2 ? '下到二楼再折返' : '下到一楼')
  }
  point(41.54, 8.87, storey(0), '进入一楼走廊')
  point(56, 8.87, storey(0), '前往三饭正门')
  point(56, -3.53, 0, '走出三饭 · 步行前往目标')
  return path
}
export function stairLights() {
  const path = escapePath()
  const lights = new T.Group()
  const shape = new T.Shape()
  shape.moveTo(0, 0.32)
  shape.lineTo(-0.31, -0.17)
  shape.lineTo(0, -0.04)
  shape.lineTo(0.31, -0.17)
  shape.closePath()
  const arrow = new T.ShapeGeometry(shape)
  const lamp = new T.MeshBasicMaterial({ color: 0x73ffbd, side: T.DoubleSide })
  const segments = path.slice(1).map((p, i) => {
    const a = path[i],
      dx = p.x - a.x,
      dz = p.z - a.z,
      dh = p.level - a.level,
      len = Math.hypot(dx, dz)
    const group = new T.Group()
    lights.add(group)
    for (let t = 0.5; t < len; t += 1.35) {
      const m = new T.Mesh(arrow, lamp)
      m.rotation.set(-Math.PI / 2, Math.atan2(-dx, -dz), 0, 'YXZ')
      const x = a.x + (dx * t) / len,
        z = a.z + (dz * t) / len
      // Use the correct flight at the shared landing. Raise the arrow just
      // above the next riser so its tail stays visible when looking down.
      const floor = diningHeight(x, z, 0, a.level + (dh * t) / len)
      m.position.set(x, floor + (dh ? 0.19 : 0.08), z)
      group.add(m)
    }
    return { a, p, dx, dz, dh, len, group }
  })
  return {
    begin() {
      scene.add(lights)
      lights.visible = false
    },
    reset() {
      scene.remove(lights)
    },
    target(x, z, h) {
      let nearest = -1,
        best = Infinity
      if (h > 0 && z > 820)
        segments.forEach(({ a, dx, dz, dh, len }, i) => {
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len ** 2))
          const dist = Math.hypot(x - a.x - dx * t, z - a.z - dz * t, 3 * (h - a.level - dh * t))
          if (dist <= best) {
            best = dist
            nearest = i
          }
        })
      lights.visible = nearest >= 0
      if (nearest < 0) return
      segments.forEach(({ group }, i) => (group.visible = i >= nearest && i <= nearest + 2))
      return segments[nearest].p
    },
  }
}
