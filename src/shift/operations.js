import {
  at,
  tile,
  distance,
  point,
  visible,
  reach,
  hub,
  lab,
  dorm,
  stacks,
  gym,
  canal,
  district,
} from './layout.js'
import { stationOpen, whistle, arrived, ringOrder, laneAt, signCode } from './wings.js'

export const goods = ['bottles', 'cells', 'bells']
export const names = ['凉茶', '电池', '铃铛']
export const scanning = (s, p) => p?.scan > s.at
export const covered = (map, a) =>
  (map.shelter && [...map.shelter].some((i) => distance(a, point(map, i)) < 2.8)) ||
  map.nodes.some((n) => ['beacon', 'bus'].includes(n.type) && distance(a, n) < 3.3)
export const underwater = (map, a) => map.flooded?.has(at(map, a)) || false
export const exitDoor = (m, p) => m.nodes[p.board] ?? m.exit
export const picked = (s) => Object.values(s.people).find((p) => p.waiting)?.board
export const aimed = (map, s, a) => {
  if (s.level === hub)
    return map.nodes[picked(s)] ?? map.tasks.find((n) => n.to === (s.pass ? 3 : s.stamps ? 2 : 1))
  if (s.level === lab)
    return s.done ? map.exit : map.tasks[s.split ? (s.east & (1 << a.seat) ? 1 : 0) : +!!s.link]
  if (s.level === stacks)
    return map.tasks.find((n) => laneAt(map, s, n.index) !== map.through[n.index]) ?? map.exit
  if (s.level === gym) return map.tasks[map.rhythm[s.done]] ?? map.exit
}
export function offered(s, map, a) {
  if (!s.drops?.length) return
  const nearby = s.drops.filter((d) => distance(a, d) < reach && visible(map, d, a))
  return nearby.find((d) => s.people[a.seat]?.[goods[d.index]] < 4) ?? nearby[0]
}
export function equipment(s, map, p, a, type, arg) {
  if (type === 'scan') {
    if (p.scan > s.at) return ''
    if (p.power < 8 && s.level !== hub) return '电量不足'
    if (s.level !== hub) p.power -= 8
    p.scan = s.at + 6
    return ''
  }
  if (type === 'drop') {
    if (!Number.isInteger(arg) || !goods[arg] || !p[goods[arg]]) return '没有可放下的物资'
    if ((s.drops?.length || 0) >= 12) return '地上物资太多'
    const q = point(map, at(map, a))
    const pile = (s.drops ??= []).filter((d) => distance(d, q) < 1.33)
    const slot = [0, -1, 1].find((i) => !pile.some((d) => Math.abs(d.x - q.x - i * 0.57) < 0.2))
    if (slot === undefined) return '换个位置'
    p[goods[arg]]--
    s.drops.push({
      id: -1 - s.rev,
      type: 'drop',
      index: arg,
      owner: a.seat,
      x: q.x + slot * 0.57,
      z: q.z,
    })
    return ''
  }
  if (type === 'take') {
    const d = offered(s, map, a)
    if (!d || arg !== d.id) return '物资已取走'
    const key = goods[d.index]
    if (p[key] >= 4) return '已装满'
    p[key]++
    s.drops.splice(s.drops.indexOf(d), 1)
    return names[d.index] + ' ＋1'
  }
}

// The console is a live connection, not a collectible. A solo player can
// latch it. With two operators the person on duty must stay near the desk.
export function powered(s, map, actors) {
  if (!s.link) return false
  if (!s.split) return true
  return actors.some(
    (b) =>
      b.seat === s.link - 1 &&
      b.hp &&
      b.present &&
      !s.people[b.seat].hidden &&
      distance(b, map.tasks[0]) < reach + 0.4,
  )
}
export function station(s, m, actors, a, p, n, arg) {
  if (n.type === 'charger') {
    p.power = 100
    return '充电完成'
  }
  if (n.type === 'station') {
    if (!stationOpen(s, n.to)) return n.to === 2 ? '缺线路章' : !s.pass ? '缺通行证' : '缺线路章'
    if (n.hidden && !(s.revealed & (1 << n.index))) {
      if (!scanning(s, p)) return 'V · 扫描'
      s.revealed = (s.revealed || 0) | (1 << n.index)
    }
    const selected = picked(s)
    if (selected !== undefined && selected !== n.id) return '队友在 ' + m.nodes[selected].name
    p.board = n.id
    p.waiting = true
    p.lamp = false
    return ''
  }
  if (n.type === 'scope') {
    if (s.done) return ''
    if (s.split && s.east & (1 << a.seat)) return '请在东台接收'
    if (!scanning(s, p) && !p.read) return 'V · 扫描'
    p.read = true
    if (s.link === a.seat + 1) {
      s.sent = s.at + 9
      return '已发送'
    }
    s.link = a.seat + 1
    return signCode(m.spectrum)
  }
  if (n.type === 'receiver') {
    if (s.done) return ''
    if (!powered(s, m, actors)) return '西台断电'
    if (s.split && !(s.east & (1 << a.seat))) return '需东台队友接收'
    if (arg.answer !== m.leads.map((i) => m.spectrum[i]).join('')) {
      p.focus = Math.max(0, p.focus - 12)
      s.sent = 0
      s.fault = s.at + 1.6
      return '相位错误'
    }
    s.done = 1
    return ''
  }
  if (n.type === 'room') {
    if (arg.lap !== s.lap || s.done >= 2) return ''
    const bad = ringOrder(m, s) !== n.index
    s.done = bad ? 0 : s.done + 1
    s.mistake = bad
    s.lap++
    if (bad) {
      p.focus = Math.max(0, p.focus - 12)
      s.hunter.next = 0
      s.noise = { ...point(m, n.i), error: true, end: s.at + 6 }
    }
    return ''
  }
  if (n.type === 'crank') {
    const b = n.index
    const open = m.barriers.find((g) => g.bank === b && !g.closed(s))
    const q = point(m, open.i)
    if (
      actors.some(
        (t) =>
          t.present && Math.abs(t.x - q.x) < tile / 2 + 0.59 && Math.abs(t.z - q.z) < tile / 2 + 0.59,
      )
    )
      return '架下有人'
    s.turns[b] = (s.turns[b] + 1) % 3
    if (laneAt(m, s, b) === m.through[b]) s.done |= 1 << b
    else s.done &= ~(1 << b)
    return ''
  }
  if (n.type === 'drum') {
    if (s.done === 3) return ''
    if (whistle(s) >= 5.8) return '红灯'
    const bad = n.index !== m.rhythm[s.done]
    s.done = bad ? 0 : s.done + 1
    if (bad) s.fault = s.at + 1.4
    s.beat = { index: n.index, at: s.at, wrong: bad }
    return ''
  }
  if (n.type === 'sluice' || n.type === 'beacon') {
    if (n.type === 'sluice' && n.index === 1 && !(s.done & 1)) return '先泄压'
    s.done |= 1 << n.index
    return ''
  }
  if (n.type === 'raft' || n.type === 'bus') {
    if (s.done !== 3) return '未就绪'
    if (n.type === 'bus' && !arrived(s)) return '等校巴停稳'
    a.escaped = true
    s.escaped++
    return ''
  }
}

export function handoff(previous, s, actors) {
  if (previous.level === 4) s.stamps |= 1
  if (previous.level === dorm) s.stamps |= 2
  if (previous.level === gym) s.stamps |= 4
  if (previous.level === 2) s.pass = true
  if (s.level === lab) {
    const order = actors.map((a) => a.seat).sort((a, b) => a - b)
    s.east = order.reduce((mask, seat, i) => (i % 2 ? mask | (1 << seat) : mask), 0)
    s.split = order.length > 1
  }
  return s
}
export function ending(s) {
  if (s.level === canal)
    return { id: 4, title: '逆流', copy: '浮艇钻出暗渠，天亮了。手里的船票还在往下滴水。' }
  if (s.level === district)
    return { id: 8, title: '下一站，校外', copy: '校巴开过北站，车里第一次有人拉开了窗。' }
  return s.archive === 7
    ? {
        id: 2,
        title: '多出的一张票',
        copy: '司机接过校卡，多撕了一张票。后排的空座上传来一声「何迟，到！」',
      }
    : { id: 1, title: '末班车', copy: '车门合上了。司机问你有没有捡到一张校卡，后视镜里还有一张空座。' }
}
