// Locations are registered while the actual rooms, seats and service windows
// are built. Store only local jobs and world anchors, never a mesh per chair.
import { placement, transform, sin, cos, pi, abs, hypot, U, W, S, min } from './engine.js'
import { spatialIndex } from './indoorPlan.js'

const roles = {
  desk: [
    '馆员',
    '还书放这边就好，别把书签落下啦。',
    '从北门进来就是二楼，楼下是中庭。',
    '找书先看书脊下方的号码。',
  ],
  shelf: ['理书员', '这一排刚理过，先看左边的架标。', '翻过的书放我这里吧，我来上架。'],
  read: ['阅览', '嘘，靠窗还有个空位。', '这本我刚好看完，你要接着看吗？', '先记下页码，我去接杯水。'],
  search: ['查资料', '我在找那篇论文的原文。', '这组关键词搜到的全是同一个作者。'],
  teach: [
    '授课教师',
    '后排看得清投影吗？',
    '先自己想一分钟，再和同桌讨论。',
    '下课来讲台，我再画一遍。',
  ],
  listen: ['听讲座', '前排还有位置，坐中间能看清屏幕。', '讲完还有提问环节。'],
  note: ['听课', '这页讲得好快，我刚记到一半。', '老师说一会儿要分组讨论。', '这里没人坐，进来吧。'],
  discuss: ['小组讨论', '就剩最后一张图没改了。', '我来计时，你试着讲一遍？'],
  lab: ['实验课助教', '先把原始读数写在记录本上。', '看这两条曲线，差别从哪儿开始？'],
  record: ['实验课', '我报数，你帮我对一下表格。', '再量一遍，看看偏差有多大。'],
  pc: ['上机课', '终于跑通了！刚才少打了一个括号。', '等我把这张图导出来。'],
  line: ['等餐', '我前面还有两份，快到我了。', '你先找座位吧，我来端。'],
  tray: ['取餐', '借过一下，当心热汤！', '帮我叫一下靠窗那桌的同学。'],
  eat: ['用餐', '这里还有空位，坐吧。', '刚打的菜还有点烫。', '一会儿去操场走两圈？'],
  hall: ['食堂值班', '用完餐记得把盘子送到回收处。', '别着急，小心脚下有水。'],
  roommate: [
    '舍友',
    '等我交完这份作业，一起去三饭？',
    '今晚我用台灯，你困了就先睡。',
    '耳机借你，记得放回桌上。',
  ],
  laundry: ['收衣服', '刚把阳台的衣服收回来。', '你那件外套也干了，给你放椅子上了。'],
  duty: ['宿舍值班', '楼梯口留条路，车往里面停。', '出门别忘了带校园卡。'],
  walk: ['赶课', '糟糕，下一节在公教楼另一头。', '下课了，顺路去一饭吗？'],
  talk: ['课间', '社团招新，你想报哪个？', '我们在等队友，一起去打球。', '听见铃声再走可就迟了。'],
  run: ['跑步', '还差半圈，陪我跑一段？', '刚跑过来，前面拐弯有车。'],
  ball: ['球友', '正好缺一个人，去篮球场吗？', '从地图选篮球场就能直接过去。'],
  phone: ['等人', '我在给室友发定位。', '他说他到了，结果走到了另一个门。'],
}
const seated = new Set(['read', 'search', 'note', 'listen', 'pc', 'discuss', 'eat', 'roommate'])
const students = [
  ['子晴', '阿敏', '晓彤', '一苇', '小棠', '淇淇', '小满', '小渔'],
  ['小骏', '嘉豪', '宇航', '阿诚', '小梁', '景行', '阿南', '许诺'],
]
const labStudents = [13, 18, 19, 20, 21]
const classmates = [0, 1, 2, 3, 4, 5, 6, 7, 14, 15, 16, 17]
const teachers = ['陈', '刘', '李', '魏', '杨', '许', '赵', '林', '梁', '邓', '吴', '黄']
export const places = []
export const lifeViews = []

function world(x, z) {
  return placement.tr ? transform(x, z) : [x, z]
}
export function lifeView(name, x, z, yaw, floor = 1, tilt = 0.1) {
  lifeViews.push([
    name,
    ...world(x, z),
    yaw + (placement.tr?.a || 0),
    tilt,
    false,
    floor,
    placement.level ?? 0,
  ])
}
// Rooms register seats in rows. Prefer looks and names not already in the
// same group. In a full room, repeat the one furthest away from this chair.
function choose(list, start, key, nearby) {
  let best,
    distance = -1
  for (let i = 0; i < list.length; i++) {
    const value = list[(start + i) % list.length]
    let nearest = Infinity
    for (const { s, d } of nearby) if (s[key] === value) nearest = min(nearest, d)
    if (nearest === Infinity) return value
    if (nearest > distance) {
      distance = nearest
      best = value
    }
  }
  return best
}
export function resident(job, x, z, yaw, options = {}) {
  const [a, b] = world(x, z)
  const angle = yaw + (placement.tr?.a || 0)
  const level = placement.level ?? 0
  // Adjacent chairs share an axis. Mix the other coordinate before selecting clothes.
  const column = Math.round(a * 83) * 137 + Math.round(level * 991)
  const seed = Math.floor(abs(sin(column + b * 79)) * 2147483647)
  const teacher = job === 'teach'
  const staff = job === 'duty' || job === 'hall'
  const nearby = []
  for (let i = places.length - 1; i >= 0 && i >= places.length - 24; i--) {
    const s = places[i]
    if (s.level !== level) continue
    const d = (a - s.x) ** 2 + (b - s.z) ** 2
    if (d < (job === 'record' ? 100 : 25)) nearby.push({ s, d })
  }
  const look =
    options.look ??
    (teacher
      ? 8 + (seed % 2)
      : job === 'lab'
        ? 12
        : staff
          ? 10 + (seed % 2)
          : choose(job === 'record' ? labStudents : classmates, seed, 'look', nearby))
  const name =
    options.name ??
    (teacher || job === 'lab'
      ? teachers[(seed >> 3) % teachers.length] + '老师'
      : staff
        ? teachers[(seed >> 3) % teachers.length] + (look === 10 ? '阿姨' : '师傅')
        : choose(students[look % 2], seed >> 5, 'name', nearby))
  const walk = options.walk || 0
  const dx = sin(angle) * walk,
    dz = cos(angle) * walk
  places.push({
    job,
    role: roles[job][0],
    seat: seated.has(job),
    look,
    name,
    level,
    seed,
    x: a + dx / 2,
    z: b + dz / 2,
    a: [a, b, dx, dz],
    angle,
    walk,
    speed: walk ? (options.speed ?? 1.08 + (seed % 37) / 100) : 0,
    phase: options.phase ?? (seed % 239) / 239,
    desk: options.desk,
    reach: options.reach,
    cushion: options.cushion || 0,
    lines: options.lines,
    reply: 0,
  })
}
export function replyTo(spot) {
  const lines = spot.lines ?? roles[spot.job].slice(1)
  return lines[spot.reply++ % lines.length]
}

// Short exchanges play between actual people in the same room. They never
// take control of the player or override an explicit greeting.
const exchanges = {
  desk: [
    'phone',
    4.9,
    '有同学预约了这本书。',
    '那我今天就还，麻烦老师了。',
    '等一下，你的书签！',
    '差点忘了，谢谢老师。',
  ],
  teach: [
    'note',
    8,
    '这一步，谁来讲讲？',
    '老师，我想试试。',
    '后排能看到吗？',
    '老师，能再放大一点吗？',
  ],
  lab: [
    'record',
    4.6,
    '你那一组，第二次读数是多少？',
    '稍等，我看下记录本。',
    '刚才那组数据，记下来了吗？',
    '记好了，等下发到小组群里。',
  ],
  line: [
    'line',
    1.8,
    '你要不要也来一份？',
    '好，我先去找座位。',
    '还有几个人到我们？',
    '快了，先把校园卡找出来。',
  ],
  eat: [
    'eat',
    2.4,
    '你下午那节课在哪？',
    '公教楼，吃完得赶紧走了。',
    '还去操场吗？',
    '等我吃完这两口。',
  ],
  roommate: [
    'roommate',
    3.6,
    '我去拿快递，帮你带吗？',
    '好啊，取件码发你了！',
    '晚上去图书馆吗？',
    '去！帮我占个靠窗的座。',
  ],
  talk: ['ball', 2.2, '场地约到了吗？', '约到了，刚好还差一个。', '球带了吗？', '在这呢，去篮球场吧！'],
  discuss: [
    'discuss',
    2.9,
    '开头谁来讲？',
    '我来，你负责翻页。',
    '先别关电脑。',
    '知道啦，我再存个备份。',
  ],
  read: ['read', 2.8, '小声点，有人在复习。', '嗯，我们出去说。', '你有多的笔吗？', '给，记得还我。'],
}

export function conversation() {
  let pair,
    next = 3.6,
    round = 0
  function reset() {
    pair = null
    next = 3.6
  }
  function hear(clock, people, inSight, clear) {
    if (!pair && clock < next) return
    if (!pair) {
      next = clock + 1.3
      let best = Infinity
      for (const first of people) {
        const script = exchanges[first.spot?.job]
        if (!script) continue
        const near = inSight(first)
        if (near >= best) continue
        for (const second of people) {
          if (second === first || second.spot?.job !== script[0] || second.level !== first.level)
            continue
          const d = hypot(first.x - second.x, first.z - second.z)
          if (
            d > script[1] ||
            near + d >= best ||
            !Number.isFinite(inSight(second)) ||
            !clear(first, second)
          )
            continue
          best = near + d
          pair = { actors: [first, second], spots: [first.spot, second.spot], script, start: clock }
        }
      }
      if (!pair) return
      next = clock + 26
      pair.line = 2 + (round++ % 2) * 2
    }
    const dt = clock - pair.start,
      index = dt < 2.72 ? 0 : 1
    if (dt > 5.55 || pair.actors.some((n, i) => n.spot !== pair.spots[i] || n.action)) {
      pair = null
      return
    }
    const speaker = pair.actors[index]
    if (!Number.isFinite(inSight(speaker))) return
    return { speaker, line: pair.script[pair.line + index] }
  }
  return {
    hear,
    reset,
    interrupt(clock) {
      pair = null
      next = clock + 6
    },
  }
}

// The long routes follow the same sidewalks as the original classmates.
// Keep pairs in step without consuming the scenery or race random stream.
export function outdoorLife(roads, collision, ground) {
  const { tr, level } = placement
  placement.tr = placement.level = null
  for (const side of [-1, 1]) {
    const x = side * 18
    for (let i = 0; i < 3; i++) {
      resident(i === 2 ? 'walk' : 'run', x + side * i * 1.33, -148, 0, {
        walk: 109,
        speed: i === 2 ? 1.61 : 2.95,
        phase: 0.21 + i * 0.009 + (side > 0 ? 0.48 : 0),
      })
    }
    resident('walk', 10 * side, -64, 0, { walk: 36 })
    resident('phone', 12 * side, -29, -side * 1.29)
    resident('walk', side * 67.1, -10, 0, { walk: 104 })
    resident('walk', 20 * side, 103, (-side * pi) / 2, { walk: 18 })
  }
  resident('talk', 4.7, -81.9, 0.86, {
    name: '阿澄',
    look: 0,
    lines: ['就差一个人了，来打三对三吗？', '去篮球场找我们，嘉树带球了。'],
  })
  resident('ball', 5.94, -81.23, -2.02, { name: '嘉树', look: 1 })
  resident('walk', -4.4, -70, pi, { walk: 23, phase: 0.13 })
  resident('phone', -3.63, -45, -0.2)
  resident('ball', 5.41, -48.6, 2.22)
  lifeView('草坪约球', 5.1, -84.6, 0.15)
  // Walk along road edges, keeping the centre clear. Test the whole route
  // once against trees, construction fences, buildings and grade changes.
  // Tunnels and bridges have their own paths in actors.js.
  for (const { name, p, width } of roads) {
    if (/隧道|天桥|过街线|环岛|门岗|掉头口|林间步道|西岸小桥|谷河桥/.test(name)) continue
    const track = /运动场|体育|运动区|球场|游泳|中央草坪/.test(name)
    for (let i = 2; i < p.length; i += 2) {
      const dx = p[i] - p[i - 2],
        dz = p[i + 1] - p[i - 1],
        length = hypot(dx, dz) * S
      if (length < 37) continue
      const a = Math.atan2(dx, dz)
      for (const side of [-1, 1]) {
        const offset = side * min(2.34, width * 0.32)
        const x = U(p[i - 2]) + cos(a) * offset,
          z = W(p[i - 1]) - sin(a) * offset
        const runner = track && side > 0
        // Break long roads into short walks so a visitor always sees
        // someone nearby, and an obstruction doesn't erase the whole road.
        const parts = Math.ceil(length / 85)
        for (let k = 0; k < parts; k++) {
          const start = (length * k) / parts + 2.2,
            walk = length / parts - 4.4
          const X = x + sin(a) * start,
            Z = z + cos(a) * start
          if (!safe(X, Z, a, walk)) continue
          resident(runner ? 'run' : 'walk', X, Z, a, { walk, speed: runner ? 2.82 : undefined })
        }
      }
    }
  }
  function safe(x, z, a, walk) {
    const steps = Math.ceil(walk / 0.55)
    let prev = ground(x, z, false)
    for (let i = 0; i <= steps; i++) {
      const t = (walk * i) / steps,
        X = x + sin(a) * t,
        Z = z + cos(a) * t
      const y = ground(X, Z, false)
      if (abs(y - prev) > 0.2 || collision(X, Z, 0, -0.19, 0, undefined, false)) return false
      prev = y
    }
    return true
  }
  Object.assign(placement, { tr, level })
}

// Only students near this floor need rigs. Keep occupied slots stable while
// moving and while talking, even in blocks with hundreds of identical rooms.
export function population(slots) {
  const radius = (s) => (s.level ? (s.job === 'roommate' ? 8 : 24) : 54)
  const near = spatialIndex(places, (s) => radius(s) + s.walk * 0.5)
  let x, z, floor
  const busy = new Map()
  function release(s, n) {
    n.p.visible = false
    n.spot = null
    n.action = null
    n.hp = 3
    busy.delete(s)
  }
  function clear() {
    for (const [s, n] of busy) release(s, n)
    x = undefined
  }
  function around(me, init) {
    if (x !== undefined && (x - me.x) ** 2 + (z - me.z) ** 2 < 2.25 && abs(floor - me.level) < 0.55)
      return
    x = me.x
    z = me.z
    floor = me.level
    const next = []
    for (const s of near(x, z)) {
      if (s.level && (floor ? abs(floor - s.level) > 1.28 : abs(me.y - s.level) > 2.2)) continue
      if (!s.level && floor && abs(floor) > 2.6) continue
      const [a, b, u, w] = s.a
      const t = s.walk ? Math.max(0, Math.min(1, ((x - a) * u + (z - b) * w) / (s.walk * s.walk))) : 0
      const d = (a + u * t - x) ** 2 + (b + w * t - z) ** 2
      if (d < radius(s) ** 2) next.push({ s, score: d - (busy.has(s) ? 5 : 0) })
    }
    if (next.length > slots.length) {
      next.sort((a, b) => a.score - b.score)
      next.length = slots.length
    }
    const keep = new Set(next.map((o) => o.s))
    for (const [s, n] of busy) if (!keep.has(s)) release(s, n)
    for (const s of keep) {
      if (busy.has(s)) continue
      const n = slots.find((n) => !n.spot)
      busy.set(s, n)
      n.setCampus(s.look)
      n.spot = s
      n.name = s.name
      n.level = s.level
      n.style = 1 + (s.look % 6)
      n.a = s.a
      n.yaw = s.angle
      n.v = s.speed
      n.t = s.phase * s.walk * 2
      init(n)
    }
    return [...busy.values()]
  }
  return { around, clear }
}
