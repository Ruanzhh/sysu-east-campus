// Called only by the offline simulation build. Trace in local coordinates,
// using the same previous-height hint as a walking player at every sample.
import { indoorLift, worldPoint } from '../src/indoorPlan.js'
import { upperFloorAllowed } from '../src/campusSites.js'

export function buildingTest({ blocks, collision, indoorHeight, floorAt, isEntry }) {
  const plans = blocks.filter((p) => p.floors),
    failures = []
  let doors = 0,
    flights = 0,
    classrooms = 0,
    links = 0,
    dorms = 0,
    bedrooms = 0,
    facilities = 0,
    collegeRooms = 0,
    guestRooms = 0
  function trace(p, route, near, end, title) {
    let previous = near || floorAt(...worldPoint(p, ...route[0]), 0)
    for (let k = 1; k < route.length; k++) {
      const [a, b] = route[k - 1],
        [A, B] = route[k]
      const n = Math.ceil(Math.hypot(A - a, B - b) / 0.136)
      for (let t = 0; t <= n; t++) {
        const [x, z] = worldPoint(p, a + ((A - a) * t) / n, b + ((B - b) * t) / n)
        const level = indoorHeight(x, z, near)
        const y = level || floorAt(x, z, 0)
        const bad = collision(x, z, 0, 0, near)
          ? '碰撞'
          : Math.abs(y - previous) > 0.24
            ? '高差'
            : level > 10 && !upperFloorAllowed(x, z, level)
              ? '联机高度'
              : ''
        if (bad) {
          failures.push([
            title,
            p.name,
            bad,
            +x.toFixed(2),
            +z.toFixed(2),
            +previous.toFixed(2),
            +y.toFixed(2),
          ])
          return
        }
        previous = y
        near = level
      }
    }
    if (Math.abs(near - end) > 0.01) failures.push([title, p.name, '终点', near, end])
  }
  function both(p, route, a, b, name) {
    trace(p, route, a, b, name)
    trace(p, route.slice().reverse(), b, a, name + '逆向')
  }
  for (const p of plans) {
    for (const s of p.stairs || []) {
      const a = s.z - s.dir * 1.4,
        b = s.z + s.dir * (s.run + 1.09)
      for (let i = s.first; i < p.levels.length; i++) {
        const x = s.x - s.half * 0.5,
          X = s.x + s.half * 0.5
        both(
          p,
          [
            [x, a],
            [x, b],
            [X, b],
            [X, a],
          ],
          p.levels[i],
          p.levels[i + 1] ?? p.h,
          i + 1 + '楼梯',
        )
        flights++
      }
    }
    for (const f of p.floors)
      for (const [door, j, name] of f.roomDoors ?? []) {
        const tier = f.tiers?.find((r) => r.name === name)
        if (tier) {
          for (const aisle of tier.aisles)
            both(
              p,
              [
                [door, 0],
                [door, 5.39],
                [aisle, 5.39],
                [aisle, 19.19],
              ],
              f.y,
              f.y + 0.72,
              name + '入口至后排',
            )
          if (tier.aisles.length === 2) {
            const [X, Z] = worldPoint(p, tier.x, 12)
            if (!collision(X, Z, 0, 0, f.y + 0.4)) failures.push([name, '中间课桌被穿过'])
          }
        }
        if (name === '602 会议室') {
          const { x } = f.zones.find((r) => r.name === name)
          both(
            p,
            [
              [door, 0],
              [door, 18.47],
              [x + 5.6, 18.47],
              [x + 5.6, 4.21],
              [door, 4.21],
            ],
            f.y,
            f.y,
            '管院会议桌环行',
          )
        }
        if (name === '106 讲学厅') {
          const hall = f.zones.find((r) => r.name === name)
          both(
            p,
            [
              [door, 0],
              [door, -16.93],
              [hall.x, -16.93],
              [hall.x, -19.1],
            ],
            f.y,
            f.y + 0.56,
            '管院讲学厅过道到舞台',
          )
          const [X, Z] = worldPoint(p, hall.x, hall.z)
          if (!collision(X, Z, 0, 0, p.levels[1])) failures.push(['讲学厅上方不能悬空行走'])
        }
        both(
          p,
          [
            [door, 0],
            [door, 3.54 * j],
          ],
          f.y,
          f.y,
          name,
        )
        collegeRooms++
      }
    if (p.arcade && p.stairs) {
      dorms++
      const [s] = p.stairs,
        exit = s.x - s.half / 2
      const link = s.x - Math.sign(s.x) * (s.half + 1.58)
      const y = p.levels[0]
      both(
        p,
        [
          [0, 3.45],
          [exit, 3.45],
        ],
        0,
        y,
        '架空层抵达楼梯',
      )
      for (const r of p.floors[0].zones.slice()) {
        if (Math.abs(r.z) < 5) continue
        const a = Math.sign(r.z) * 3.45
        both(
          p,
          [
            [0, a],
            [r.x, a],
            [r.x, r.z],
          ],
          0,
          y,
          r.name,
        )
        facilities++
      }
      for (const [u, z] of p.portals.slice(2)) {
        const dir = Math.sign(u)
        const r = p.floors[0].zones.find((r) => Math.abs(r.z) > 5 && r.z * z > 0 && r.x * u > 0)
        both(
          p,
          [
            [u + dir * 1.32, z],
            [r.x, z],
            [r.x, 3.45 * Math.sign(z)],
          ],
          0,
          0,
          '宿舍底商',
        )
        doors++
      }
      for (const side of [-1, 1]) {
        for (let z = 0; z < p.d; z += 0.25) {
          const [a, b] = worldPoint(p, 0, side * z)
          if (isEntry(a, b, 0.83) || collision(a, b, 0, 0, 0)) {
            failures.push(['骑行穿过架空层', p.name, side, z])
            break
          }
        }
      }
      for (const f of p.floors.slice(1)) {
        const yy = f.y
        const other = -Math.sign(s.x) * (p.w - 1.79)
        both(
          p,
          [
            [0, 3.45],
            [other, 3.45],
            [other, -3.45],
            [0, -3.45],
          ],
          yy,
          yy,
          '宿舍横廊',
        )
        both(
          p,
          [
            [s.x + s.half / 2, 3.45],
            [link, 3.45],
            [link, -3.45],
            [0, -3.45],
          ],
          yy,
          yy,
          '双侧回廊',
        )
        for (const r of f.zones.filter((r) => r.name === '四人间')) {
          const j = Math.sign(r.z)
          both(
            p,
            [
              [link, 3.45 * j],
              [r.x, 3.45 * j],
              [r.x, 12.41 * j],
            ],
            yy,
            yy,
            '寝室到阳台',
          )
          bedrooms++
        }
      }
    }
    if (p.lift) {
      const [a, b] = worldPoint(p, p.lift.x, p.lift.z)
      for (const y of p.levels)
        if (!indoorLift(a, b, y) || collision(a, b, 0, 0, y)) failures.push(['电梯', p.name, y])
    }
    if (p.name.startsWith('教工公寓')) {
      both(
        p,
        [
          [0, -7.09],
          [0, 7.09],
        ],
        0,
        0,
        '公寓入口',
      )
      for (const f of p.floors)
        for (const side of [-1, 1])
          for (const j of [-1, 1]) {
            const a = side * 16.1
            const mid = side * (11.375 - 0.91)
            both(
              p,
              [
                [0, -2.81],
                [mid, -2.81],
                [mid, 0],
                [a, 0],
                [a, j * 4.74],
              ],
              f.y,
              f.y,
              '公寓大厅到客厅',
            )
            if (!f.zones.some((r) => r.name === '公寓服务部' && a * r.x > 0 && j * r.z > 0))
              for (const k of [-1, 1])
                both(
                  p,
                  [
                    [a, 4.74 * j],
                    [a + 2.18 * k, 4.74 * j],
                    [a + 2.18 * k, 8.47 * j],
                  ],
                  f.y,
                  f.y,
                  '卧室入口',
                )
          }
      doors += 2
    }
    if (p.name === '格致园 3 号') {
      both(
        p,
        [
          [30.52, 0],
          [19, 0],
          [19, 15.7],
          [11.78, 15.7],
        ],
        0,
        p.levels[0],
        '圆池到楼梯',
      )
      for (const y of p.levels.slice(0, 2))
        both(
          p,
          [
            [19, 15.7],
            [19, -15.7],
          ],
          y,
          y,
          '格致园连廊',
        )
      for (const f of p.floors) {
        for (const j of [-1, 1])
          both(
            p,
            [
              [-59, 15.7 * j],
              [59, 15.7 * j],
            ],
            f.y,
            f.y,
            '格致园纵廊',
          )
        for (const r of f.zones.filter((r) => r.name === '单人房' || r.name === '双人房')) {
          const j = Math.sign(r.z)
          both(
            p,
            [
              [r.x, j * 15.7],
              [r.x, j * 25.64],
            ],
            f.y,
            f.y,
            r.name,
          )
          guestRooms++
        }
      }
      doors++
    }
    if (p.name === '明德园 6 号') {
      both(
        p,
        [
          [-46.34, 0],
          [36, 0],
        ],
        0,
        p.levels[0],
        '服务中心内廊',
      )
      for (const yy of p.levels.slice(1))
        for (const e of p.entries)
          both(
            p,
            [
              [0, 0],
              [e.x, 0],
              [e.x, -10.37],
            ],
            yy,
            yy,
            '学生活动室',
          )
      doors++
    }
    if (p.name === '东校园门诊部') {
      both(
        p,
        [
          [-18.32, 0],
          [-3.24, 0],
        ],
        0,
        0,
        '门诊穿堂',
      )
      for (const yy of p.levels) {
        both(
          p,
          [
            [-8.03, 0],
            [-8.03, 13],
            [13.59, 13],
          ],
          yy,
          yy,
          '等候区',
        )
        const aisle = yy === p.levels[0] ? -10.66 : -13
        both(
          p,
          [
            [-8.03, 0],
            [-8.03, aisle],
            [13.59, aisle],
          ],
          yy,
          yy,
          '门诊北侧',
        )
      }
      doors += 2
    }
    if (p.name === '行政会议中心 A 座') {
      const y = p.levels[2]
      both(
        p,
        [
          [0, 0],
          [0, -14],
          [-12.83, -14],
          [-12.83, -6],
          [-20.28, -6],
          [-20.28, -4.4],
        ],
        p.levels[0],
        p.levels[0],
        '内庭到楼梯',
      )
      both(
        p,
        [
          [-17.72, -4.4],
          [-12.48, -4.4],
          [-12.48, -14.6],
          [0, -14.6],
          [0, -18.92],
          [-9.73, -18.92],
          [-9.73, -24],
        ],
        y,
        y,
        'A301',
      )
    }
    if (p.name === '图书馆') {
      for (const side of [-1, 1]) {
        const path = [
          [7.85 * side, 41.45],
          [7.85 * side, 31.6],
          [9.85 * side, 22.3],
        ]
        for (let i = 0; i <= 190; i++) {
          const t = 0.75 + i * 0.008
          path.push([side * 11.9 * Math.sin(t), 11.5 + 11.9 * Math.cos(t)])
        }
        path.push([8.55 * side, 3.08], [7.7 * side, -9.42], [0, -10.5], [0, -39])
        both(p, path, 0, 0, '南北弧梯')
        doors += 2
      }
    }
    for (const f of p.floors)
      if (f.sideEntry) {
        const [j, z] = f.sideEntry
        both(
          p,
          [
            [j * (p.w + 2.2), z],
            [j * (p.w - 1.4), z],
          ],
          f.y,
          f.y,
          f.name,
        )
        classrooms++
      }
    if (p.name === '体育馆') {
      both(
        p,
        [
          [0, -48],
          [0, 42],
        ],
        0,
        0,
        '体育馆两门',
      )
      both(
        p,
        [
          [20, 0],
          [34, 0],
        ],
        p.levels[0],
        4.98,
        '东看台',
      )
      both(
        p,
        [
          [-20, 0],
          [-34, 0],
        ],
        p.levels[0],
        4.98,
        '西看台',
      )
      doors += 2
    } else if (p.name === '行政会议中心 B 座') {
      const [y, upper] = p.levels
      for (const a of [-1.89, 6.61])
        both(
          p,
          [
            [2.36, -p.d - 1.28],
            [2.36, -23.46],
            [a, -23.46],
            [a, -1.35],
          ],
          0,
          y,
          'B102',
        )
      both(
        p,
        [
          [-15.65, -p.d - 1.28],
          [-15.65, -12.97],
          [-9.72, -12.97],
          [-9.72, -2.61],
          [-9.72, 9.72],
          [-13.7, 13.7],
        ],
        0,
        0,
        '湖畔餐厅穿行',
      )
      both(
        p,
        [
          [2.36, -p.d - 1.28],
          [2.36, -24.6],
          [15.33, -24.6],
          [15.33, 1.91],
          [18.28, 1.91],
        ],
        0,
        y,
        '大厅到楼梯',
      )
      both(
        p,
        [
          [20.82, 1.91],
          [15.36, 1.91],
          [15.36, 8.18],
          [-6.59, 8.18],
          [-9.49, 9.49],
        ],
        upper,
        upper,
        '湖景餐厅',
      )
      both(
        p,
        [
          [15.36, 1.91],
          [15.36, 13.7],
          [19.46, 13.7],
          [19.46, 26.27],
        ],
        y,
        y,
        'B101',
      )
      doors += 3
    } else if (!p.gaps && p.entries.length) {
      for (const e of p.entries) {
        const route = [
          [e.x, (p.d + e.length + 0.46) * e.side],
          [e.x, 0],
        ]
        both(p, route, 0, p.levels[0], '入口')
        doors++
      }
    }
    if (p.gaps) {
      for (const e of p.entries) {
        both(
          p,
          [
            [e.x, (p.d + 4.43) * e.side],
            [e.x, 0],
          ],
          0,
          p.levels[0],
          '教学楼入口',
        )
        doors++
      }
      for (const f of p.floors)
        for (const r of f.zones.filter((z) => z.name.endsWith('教室'))) {
          const door = r.x + r.w - 1.85
          const route =
            p.name === '公教楼 A 栋'
              ? [
                  [door, p.d - 1.87],
                  [door, r.z],
                  [r.x - r.w + 1.31, r.z],
                ]
              : [
                  [r.x, p.d - 1.87],
                  [r.x, r.z - r.d + 2.21],
                ]
          both(p, route, f.y, f.y, r.name)
          classrooms++
        }
    }
    if (p.elevated && p.name.includes('–')) {
      for (const y of p.levels.slice(1)) {
        both(
          p,
          [
            [0, -p.d - 1.27],
            [0, p.d + 1.27],
          ],
          y,
          y,
          '跨栋',
        )
        links++
      }
    }
  }
  return {
    doors,
    flights,
    classrooms,
    links,
    dorms,
    bedrooms,
    facilities,
    collegeRooms,
    guestRooms,
    failures,
  }
}
