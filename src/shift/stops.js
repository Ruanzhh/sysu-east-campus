import { sites, localPoint, campusPoint } from './sites.js'
import { footprints } from './footprints.js'
import { hub, lab, dorm, stacks, gym, canal, district, routes, laneAt } from './wings.js'

// The same survey is used by the offline game, peers and room referee.
// Fixed parts of campus do not move when a new round shuffles the clues.
const floors = sites.map(({ w, h }, level) => {
  const open = new Uint8Array(w * h)
  let j = 0
  footprints[level].split('.').forEach((run, n) => {
    const end = j + parseInt(run, 36)
    if (n % 2) open.fill(1, j, end)
    j = end
  })
  return open
})

export function stopPlan(level, rand, directions) {
  const site = sites[level],
    { w, h, start } = site
  const at = (x, z) => z * w + x
  const open = floors[level].slice()
  const map = {
    site,
    w,
    h,
    level,
    start,
    open,
    delta: [-w, 1, w, -1],
    nodes: [],
    tasks: [],
    dry: new Set([start]),
    fittings: [],
  }
  const die = (n) => Math.floor(rand() * n)
  function mix(list) {
    for (let j = list.length - 1; j > 0; j--) {
      const k = die(j + 1)
      ;[list[k], list[j]] = [list[j], list[k]]
    }
    return list
  }
  const trio = () => mix([0, 1, 2])
  const limit = (left, top, right, bottom) => {
    map.bounds = { left, top, right, bottom }
    for (let z = 0; z < h; z++)
      for (let x = 0; x < w; x++) if (x < left || x > right || z < top || z > bottom) open[at(x, z)] = 0
  }
  if (level !== hub) limit(1, 1, w - 2, h - 2)
  // Each device has an approach cell. Its backing occupies the next metre,
  // or mounts on an existing wall. Never put the operator inside the model.
  function place(type, x, z, face = 0, extra = {}) {
    const i = at(x, z),
      [dx, dz] = directions[face],
      back = i + map.delta[face]
    const post = !!open[back]
    open[back] = 0
    const node = {
      id: map.nodes.length,
      type,
      i,
      face,
      post,
      x: x + dx * (post ? 0.28 : 0.05),
      z: z + dz * (post ? 0.28 : 0.05),
      ...extra,
    }
    map.nodes.push(node)
    map.dry.add(i)
    return node
  }
  const task = (type, x, z, face, extra) =>
    map.tasks.push(place(type, x, z, face, { index: map.tasks.length, ...extra }))
  const gate = (x, z, face) => (map.exit = place('gate', x, z, face))
  const cache = (x, z, f) => place('supply', x, z, f)
  const hide = (x, z, f) => place('locker', x, z, f)
  function seams(x, z, f, x2, z2, g) {
    place('seam', x, z, f, { other: at(x2, z2) })
    place('seam', x2, z2, g, { other: at(x, z) })
  }
  const wall = (x, z, closed, bank = 0) => (map.barriers ??= []).push({ i: at(x, z), closed, bank })
  function rack(x, z, kind) {
    open[at(x, z)] = 0
    map.fittings.push({ x, z, kind })
  }
  if (level === 0) {
    limit(4, 3, 66, 80)
    const clocks = mix([17, 22, 12, 27])
    map.bells = [17, clocks.find((n) => n !== 17)]
    map.times = map.bells.map((n) => '02:' + n).join(' → ')
    gate(35, 6, 0)
    ;[
      [11, 35, 2],
      [15, 8, 1],
      [59, 36, 2],
      [62, 13, 1],
    ].forEach(([x, z, f], i) => task('clock', x, z, f, { minute: clocks[i] }))
    seams(16, 16, 1, 18, 16, 3)
    cache(35, 73, 3)
    cache(8, 23, 3)
    cache(48, 22, 3)
    cache(29, 35, 3)
    cache(61, 6, 0)
    hide(14, 39, 2)
    hide(60, 40, 2)
    hide(19, 26, 3)
    hide(49, 16, 1)
    hide(25, 50, 3)
    map.hunter = at(36, 22)
  } else if (level === 1) {
    limit(1, 4, 19, 69)
    gate(8, 6, 0)
    task('valve', 15, 47, 1)
    task('valve', 5, 21, 3)
    cache(8, 64, 3)
    cache(7, 37, 3)
    cache(13, 16, 1)
    hide(5, 54, 3)
    hide(14, 28, 1)
    hide(4, 9, 3)
    // Walk around the temporary pump manifold, or scan its access panels.
    for (let x = 8; x <= 14; x++) rack(x, 33, 'pump')
    seams(11, 34, 0, 11, 32, 2)
    map.hunter = at(10, 12)
  } else if (level === 2) {
    limit(8, 13, 71, 43)
    const digits = mix([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    map.order = trio()
    map.code = map.order.map((i) => digits[i]).join('')
    gate(41, 14, 0)
    ;[
      [16, 18, 0],
      [28, 15, 1],
      [57, 15, 0],
    ].forEach(([x, z, f], i) => task('file', x, z, f, { digit: digits[i] }))
    seams(20, 22, 0, 20, 20, 2)
    cache(41, 39, 3)
    cache(35, 23, 2)
    cache(62, 23, 2)
    hide(11, 23, 0)
    hide(30, 22, 0)
    hide(52, 22, 0)
    hide(66, 30, 1)
    map.hunter = at(55, 23)
  } else if (level === 3) {
    limit(1, 18, 43, 156)
    gate(26, 27, 0)
  } else if (level === 4) {
    limit(4, 6, 9, 56)
    map.exit = place('choice', 8, 9, 0, { index: 0 })
    place('choice', 8, 53, 2, { index: 1 })
  } else if (level === hub) {
    const stops = [
      [35, 30, 0],
      [45, 29, 0],
      [55, 30, 0],
      [58, 37, 1],
      [50, 42, 2],
      [32, 37, 3],
      [35, 42, 2],
    ]
    stops.forEach(([x, z, face], i) => task('station', x, z, face, routes[i]))
    place('charger', 55, 42, 2)
    map.exit = map.tasks[0]
    // A matching sign at the destination also accepts boarding. A party still
    // needs to gather at a single sign, even when both signs serve one stop.
    for (const n of map.tasks) {
      const here = sites[n.to]
      const entrance =
        { [lab]: { x: 105, z: -178 }, [stacks]: { x: -7, z: -6 }, [canal]: { x: -128, z: -35 } }[n.to] ??
        campusPoint(here, here.start % here.w, Math.floor(here.start / here.w))
      const q = localPoint(site, entrance.x, entrance.z)
      map.nodes.push({
        ...n,
        x: Math.round(q.x),
        z: Math.round(q.z),
        id: map.nodes.length,
        local: true,
        post: true,
        face: n.to === 2 ? 2 : 0,
      })
    }
  } else if (level === lab) {
    limit(4, 3, 44, 14)
    map.east = at(37, 13)
    map.spectrum = mix([0, 1, 2, 3]).slice(0, 3)
    map.leads = trio()
    if (map.leads.every((n, i) => n === i)) map.leads.push(map.leads.shift())
    task('scope', 9, 5, 0)
    task('receiver', 37, 5, 0)
    place('charger', 5, 13, 3)
    place('charger', 42, 13, 1)
    gate(32, 13, 2)
    for (const z of [12, 14]) rack(23, z, 'screen')
    wall(23, 13, (s) => s.split && !s.done)
  } else if (level === dorm) {
    limit(1, 7, 27, 70)
    map.rooms = trio().slice(0, 2)
    map.socks = trio()
    for (const z of [55, 42, 30]) task('room', 17, z, 1)
    hide(11, 65, 3)
    cache(11, 21, 3)
    gate(11, 12, 1)
    map.hunter = at(10, 20)
  } else if (level === stacks) {
    limit(25, 7, 59, 44)
    map.lanes = [die(3), die(3)]
    map.through = map.lanes.map((q) => (q + 1 + die(2)) % 3)
    // Two banks span the central reading aisle between the existing tables.
    for (let j = 0; j < 2; j++) {
      const z = 31 - j * 12
      for (let x = 25; x <= 59; x++) {
        if (x < 37 || x > 47) {
          if (open[at(x, z)]) rack(x, z, 'books')
          continue
        }
        const k = [38, 42, 46].indexOf(x)
        for (let t = 0; t <= 4; t++) {
          if (k < 0 || (t === 4 && k !== map.through[j])) rack(x, z - t, 'books')
        }
        if (k >= 0) wall(x, z, (s) => laneAt(map, s, j) !== k, j)
      }
    }
    task('crank', 37, 34, 3)
    task('crank', 47, 23, 1)
    cache(32, 24, 3)
    gate(42, 9, 0)
  } else if (level === gym) {
    limit(3, 8, 49, 68)
    map.rhythm = trio()
    map.hunter = at(26, 13)
    task('drum', 6, 40, 3)
    task('drum', 26, 11, 0)
    task('drum', 46, 40, 1)
    cache(45, 61, 1)
    gate(10, 63, 2)
  } else if (level === canal) {
    // The dry pontoons and both new inspection tubes float on the real river.
    open.fill(0)
    map.flooded = new Set()
    const pier = (x0, z0, x1, z1) => {
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) open[at(x, z)] = 1
    }
    pier(10, 64, 25, 70)
    pier(10, 37, 30, 42)
    pier(17, 15, 30, 19)
    map.tubes = [
      [12, 43, 63],
      [28, 20, 36],
    ]
    for (const [j, [x, a, b]] of map.tubes.entries()) {
      for (let z = a; z <= b; z++) {
        open[at(x, z)] = 1
        map.flooded.add(at(x, z))
      }
      wall(x, b - 1, (s) => !(s.done & (1 << j)), j)
    }
    task('sluice', 11, 66, 3)
    task('sluice', 29, 39, 1)
    map.exit = place('raft', 19, 16, 0)
  } else if (level === district) {
    limit(9, 6, 79, 65)
    map.shelter = new Set()
    for (const x of [19, 44, 69])
      for (const z of [18, 40, 57]) {
        if (open[at(x, z)] && !(x === 44 && z === 57)) map.shelter.add(at(x, z))
      }
    map.shelter.add(at(44, 60))
    map.hunter = at(70, 12)
    task('beacon', 14, 32, 3)
    task('beacon', 74, 32, 1)
    map.exit = place('bus', 44, 11, 0)
  }
  map.gate = map.exit.i
  return map
}
