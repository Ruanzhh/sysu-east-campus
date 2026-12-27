import { writeDiary } from '../diary/ink.js'
import { foley } from './foley.js'
import { draw as intro, frameClock, shadowArm } from '../opening/intro.js'
import { lookFor } from '../../src/looks.js'
import { decorate } from '../../src/accessories.js'
const live = window.screening
import { chairs } from '../opening/room.js'
import { table, deal, releases } from './tiles.js'
import { stroll, lanterns } from './walk.js'
import { styleCast } from './cast.js'
import { round, plays } from './round.js'
import * as T from 'three'
import { makePerson, makeNPC, makeX } from '../../src/people.js'
import { scene as room, cam, r, put, box, paint, light, rigs, hands, last } from '../opening/room.js'
const pi = Math.PI,
  sin = Math.sin,
  clamp = (x) => Math.max(0, Math.min(1, x)),
  ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
import { forum, chatLines } from '../opening/forum.js'
import { durations as lengths, replaySeconds, forumSeconds, chapterCards, cardSeconds } from '../../src/absence/chapters.js'
const durations = live?.replay ? [replaySeconds, ...lengths.slice(1)] : lengths
import { interlude } from './interludes.js'
let short, shortId
const lines = [
  [],
  [
    [2.85, 5.9, '刚才发生的事，他们好像已经不记得了。'],
    [6.1, 7.9, '一、二……人数没错。'],
    [8, 10.5, '可我为什么还想再数一遍？'],
    [11, 14, '总觉得，我们把谁落在学校里了。'],
    [17, 20.5, '如果再来一次，一切会有改变吗？'],
  ],
  [
    [2.85, 5.25, '车已经开出来了，大家却都不说话。'],
    [5.35, 7.45, '我刚才好像还在等谁上车。'],
    [7.55, 9.65, '可现在想想，出发时就是这些人吗？'],
    [9.75, 11.9, '……我怎么连这个都记不清了。'],
    [12.8, 15, '车是不是已经走了？'],
    [15.3, 18.2, '我原本想和谁一起回去来着……'],
    [18.6, 20, '算了。'],
    [20.5, 23.5, '至少，这里有人陪我打牌。'],
  ],
  [
    [3, 4.6, '没赶上末班车。'],
    [5, 7.5, '我们现在该去哪儿？'],
    [11.6, 14.7, '为什么我会在这里？'],
    [15, 16.6, '算了。'],
    [17, 21.2, '至少，这里有人陪我打牌。'],
  ],
  [
    [15.4, 18.7, '差点把你忘了。', 1],
    [35, 38.8, '该走了，要错过末班车了。', 1],
    [69, 73.4, '这次，谁也没落下。'],
  ],
]
const flat = (color) => new T.MeshBasicMaterial({ color })
function stage() {
  const p = new T.Scene()
  p.background = new T.Color(0x122442)
  p.add(new T.HemisphereLight(0xc0dbff, 0x626178, 1.13))
  return p
}
const bus = stage(),
  street = stage()
function seated(p, i, x, z, angle = 0) {
  const a =
    i === 4 && p === room
      ? makeX()
      : i === 4 && live?.id !== 1
        ? makeX('reveal')
        : live
          ? makePerson(i)
          : makeNPC(i)
  put(p, a.p, x, 0, z)
  a.p.rotation.y = angle
  a.hips.position.y = 0.53
  for (const s of a.sides) {
    s.arm.rotation.set(0, 0, 0)
    s.fore.rotation.set(0, 0, 0)
    s.shoe.rotation.x = 0
    s.leg.rotation.x = -1.55
    s.knee.rotation.x = 1.55
    s.arm.rotation.x = -0.45
    s.fore.rotation.x = -1.14
  }
  return a
}
const people = [...rigs, seated(room, 0, 0, 0.84, pi), seated(room, 4, 0.91, 0, -pi / 2)]
const stranger = people[3]
const doorway = put(room, new T.Group(), 0, 0, 2.81)
box(doorway, flat(0xffdb99), 0, 1.13, 0, 1.82, 2.26, 0.032)
for (const s of [-1, 1]) {
  box(doorway, 0x502f21, s * 0.948, 1.14, 0, 0.09, 2.28, 0.1)
  box(doorway, 0x713e2c, s * 1.41, 1.13, 0, 0.84, 2.26, 0.07)
  box(doorway, 0xe3ab6c, s * 1.14, 1, -0.07, 0.035, 0.24, 0.06)
}
box(doorway, 0x502f21, 0, 2.28, 0, 3.7, 0.098, 0.1)
put(doorway, new T.PointLight(0xffb360, 3.7, 3), 0, 1.79, -0.28)
const honey = put(room, new T.PointLight(0xffac55, 0, 4), 1.1, 1.62, 1.18)
const dawn = put(bus, new T.PointLight(0xffb56a, 0, 4), 1.25, 1.64, 0.55)
const doors = [-1, 1].map((s) => box(room, 0x49332a, s * 0.8, 1, 1.86, 1.6, 2.5, 0.06))
const overhead = put(bus, new T.PointLight(0xffddaf, 5, 6), 0, 2.05, 1.15)
box(bus, 0x313945, 0, -0.05, 0, 2.7, 0.1, 7)
box(bus, 0xa8b3ba, 0, 2.18, 0, 2.7, 0.12, 7)
box(bus, 0x576370, 0, 1, -3.34, 2.7, 2, 0.12)
box(bus, 0x0f2132, 0, 1.27, -3.24, 2.29, 0.91, 0.07)
const passing = []
for (const s of [-1, 1]) {
  box(bus, 0x50647a, 1.35 * s, 0.41, 0, 0.12, 0.82, 7)
  box(bus, 0x8f98a1, 1.35 * s, 1.98, 0, 0.12, 0.36, 7)
  box(bus, flat(0xffe3bf), 0.72 * s, 2.1, 0, 0.12, 0.025, 6)
  box(bus, 0xffb944, 0.71 * s, 1.89, 0, 0.026, 0.026, 6)
  for (let i = -3; i <= 3; i++) {
    box(bus, 0x344152, 1.33 * s, 1.3, i * 1.38, 0.12, 1.2, 0.096)
    box(bus, 0x212a35, 1.26 * s, 0.83, i, 0.12, 0.052, 1)
  }
  for (let j = 0; j < 5; j++)
    for (let i = 0; i < 2; i++) {
      const x = s * (0.495 + i * 0.521),
        z = -j * 0.91
      box(bus, 0x18425c, x, 0.416, z, 0.506, 0.114, 0.52, 0.05)
      box(bus, 0x205371, x, 0.852, z - 0.225, 0.511, 1.026, 0.156, 0.07)
      box(bus, 0xbacdcc, x, 1.24, z - 0.21, 0.48, 0.226, 0.162, 0.045)
      box(bus, 0xd3ad59, x, 1.121, z - 0.14, 0.44, 0.019, 0.014)
    }
  for (let i = 0; i < 14; i++) {
    const group = put(bus, new T.Group(), s * 4, 0, 0)
    passing.push(group)
    box(group, 0x21324a, 0, 1, 0, 0.2, 5, 1.8)
    for (let j = 0; j < 3; j++)
      box(
        group,
        flat([0xfad397, 0x668497, 0x2c435b][(i + j) % 3]),
        -s * 0.13,
        1.25,
        j * 0.51 - 0.5,
        0.06,
        0.48,
        0.32,
      )
  }
}
const riders = [1, 2, 0, 4].map((id, i) => seated(bus, id, [-1.015, -0.495, 0.495, 1.015][i], 0))
const glow = put(bus, new T.PointLight(0xffb35b, 2, 4), -1, 1.5, 0)
const sign = (text, bg = '#173743', fg = '#f9d494') =>
  paint((g) => {
    g.fillStyle = bg
    g.fillRect(0, 0, 512, 512)
    g.fillStyle = fg
    g.textAlign = 'center'
    g.font = 'bold 92px serif'
    g.scale(1, 3.5)
    g.fillText(text, 256, 105, 454)
  })
// The clock in the hall stays frozen. Only the bus clock advances.
const led = document.createElement('canvas')
led.width = 768
led.height = 168
const ledMap = new T.CanvasTexture(led)
ledMap.colorSpace = T.SRGBColorSpace
box(bus, 0x202428, 0, 1.92, -3.185, 1.26, .34, .1, .026)
box(bus, new T.MeshBasicMaterial({map: ledMap}), 0, 1.92, -3.13, 1.19, .26, .01)
function setBusClock(seconds) {
  const value = '02:00:' + String(seconds).padStart(2, '0')
  if (led.dataset.time === value) return
  led.dataset.time = value
  const g = led.getContext('2d')
  g.fillStyle = '#0b1113'
  g.fillRect(0, 0, led.width, led.height)
  g.font = 'bold 134px monospace'
  g.textAlign = 'center'
  g.shadowColor = '#ff6537'
  g.shadowBlur = 15
  g.fillStyle = '#ffb875'
  g.fillText(value, 384, 129)
  ledMap.needsUpdate = true
}
const hall = put(bus, new T.Group(), -2.6, 0, 0)
box(hall, 0x774f3b, 0, 1, 0, 0.15, 4, 3)
box(hall, sign('第三饭堂'), 0.1, 1.65, 0, 0.03, 0.57, 2.36).rotation.y = 0
for (let j = 0; j < 5; j++) box(hall, flat(0xffc787), 0.12, 0.9, j * 0.5 - 1, 0.04, 0.55, 0.36)
const roadLight = put(street, new T.DirectionalLight(0xffdcaf, 1.65), 4, 7, 3)
cam.far = 110
box(street, 0x262e3b, 0, -0.055, -19, 32, 0.1, 85)
for (let j = 0; j < 19; j++) {
  const z = 10 - 4 * j
  box(street, 0xd9d4b3, 0, 0.002, z, 0.08, 0.006, 1.85)
  for (const s of [-1, 1]) {
    box(street, 0x818688, s * 5, 0.08, z, 3, 0.16, 4)
    box(street, 0x252825, s * 6.2, 1.6, z, 0.29, 3.2, 0.29)
    put(
      street,
      new T.Mesh(new T.IcosahedronGeometry(2.2, 1), new T.MeshStandardMaterial({ color: 0x154235 })),
      s * 6.2,
      3.7,
      z,
    )
    if (j % 2) continue
    box(street, 0x273043, s * 3.74, 2, z, 0.09, 4, 0.09)
    box(street, flat(0xffdf9c), s * 3.74, 4, z, 0.28, 0.54, 0.28, 0.1)
    box(street, 0x424c61, s * 10, 3, z, 3, 6, 7.9)
    for (let k = 0; k < 6; k++)
      box(street, flat(k % 3 ? 0xffcf86 : 0x152135), s * 8.46, 2.8, z + k - 3, 0.1, 1, 0.55)
  }
}
box(street, 0x424447, -3.8, 1.5, 0, 0.12, 3, 0.12)
box(street, sign('校车站'), -3.8, 2.6, 0.11, 1.48, 0.55, 0.11)
const coach = put(street, new T.Group(), -1.61, 0, 0)
box(coach, 0xe3ddce, 0, 1.52, 0, 2.38, 2.57, 6.45, 0.17)
box(coach, 0x104a52, 0, 0.91, 0, 2.4, 0.42, 6.47, 0.04)
box(coach, 0x102337, 0, 1.93, 0, 2.41, 1.2, 6.47, 0.07)
box(coach, sign('末班校车', '#101b21'), 0, 2.24, 3.25, 1.26, 0.32, 0.02)
box(coach, 0xffb539, 0, 0.6, 3.24, 0.5, 0.15, 0.04)
for (const s of [-1, 1]) {
  box(coach, flat(0xff301b), s * 0.955, 0.88, 3.26, 0.24, 0.37, 0.045, 0.03)
  put(coach, new T.PointLight(0xff2200, 2, 2.4), s * 0.95, 0.5, 3.45)
  for (let j = -2; j <= 2; j++) box(coach, 0x587478, s * 1.21, 1.93, j * 1.16, 0.02, 0.86, 1.06)
  for (const z of [-2, 2])
    put(
      coach,
      new T.Mesh(
        new T.CylinderGeometry(0.427, 0.427, 0.29, 24),
        new T.MeshStandardMaterial({ color: 0x101011 }),
      ),
      s * 1.05,
      0.43,
      z,
    ).rotation.z = pi / 2
}
const walkers = [1, 2, 0, 4].map((id, i) => {
  const a = i === 3 && live?.id !== 1 ? makeX() : live ? makePerson(id) : makeNPC(id)
  put(street, a.p, (i - 1.5) * 0.74, 0, 0)
  return a
})

const group = live?.cast || []
if (live?.id === 1) {
  lines[1][1][2] = Array.from('一二三四五六').slice(0, group.length).join('、') + '……人数没错。'
}
const left = live?.id === 2 ? group.filter((p) => !live.boarded.includes(p.seat)) : group
const aboard = live?.id === 2 ? group.filter((p) => live.boarded.includes(p.seat)) : group
function dress(a, p) {
  if (!p) return
  a.setStyle(lookFor(p.look).style, p.outfit)
  decorate(a, p.outfit)
  a.custom = !!p.look
}
const roomOrder = live?.id === 2 ? [1, 0, 2] : [2, 0, 1]
const rideOrder = live?.id === 1 ? [2, 1, 0, 3] : [2, 0, 1]
const extras = []
if (live) {
  left.forEach((p, i) => {
    if (i < 3) return dress(people[roomOrder[i]], p)
    const a = makePerson(0)
    put(room, a.p, (i - 3) * 0.64 - 0.96, 0, -1.54)
    if (live.id === 0) {
      const chair = chairs[0].clone()
      chair.position.copy(a.p.position)
      room.add(chair)
      a.hips.position.y = 0.53
      for (const side of a.sides) {
        side.leg.rotation.x = -pi / 2
        side.knee.rotation.x = pi / 2
      }
    }
    extras.push(a)
    dress(a, p)
  })
  aboard.forEach((p, i) => {
    const slot = rideOrder[i] ?? riders.length
    if (slot >= 4) {
      riders.push(seated(bus, 0, [-1, -0.48, 0.48, 1][(slot - 4) % 4], -1.08))
      const a = makePerson(0)
      put(street, a.p, (slot - 5.5) * 0.61, 0, 0)
      walkers.push(a)
    }
    dress(riders[slot], p)
    dress(walkers[slot], p)
  })
}
const witness = makeX()
put(street,witness.p,-3.26,0,-1.4)
witness.p.visible = false
const shadeWitness = styleCast([], [witness])
shadeWitness(true,0,true)
const lighting = lanterns(street, walkers)
const costume = styleCast(
  [...people.slice(0, 3), ...walkers.slice(0, 3), ...riders, ...extras, ...walkers.slice(4)],
  [stranger, walkers[3], riders[3]],
)
function view(p, x, y, z, X, Y, Z, f) {
  cam.near = 0.01
  cam.position.set(x, y, z)
  cam.lookAt(X, Y, Z)
  cam.fov = f
  cam.updateProjectionMatrix()
  r.render(p, cam)
}
function outside(t, warm, walk = false) {
  street.fog = warm ? null : new T.FogExp2(0x14233b, 0.048)
  street.background.set(warm ? 0x172343 : 0x14233b)
  roadLight.intensity = warm ? 0.72 : 0.38
  coach.position.z = -4 - t * 5.6
  coach.visible = !walk
  walkers.forEach((a, i) => {
    a.p.visible = walk && (!live || i === 3 || !!aboard[i >= 4 ? i - 1 : rideOrder.indexOf(i)])
    if (walk) {
      const d = t * 1.01 + (i === 3 ? 0.91 * ease(t / 8) : 0)
      stroll(a, d, i)
      a.p.position.z = -12 + d - (i >= 4 ? 1.1 : 0) + (i === 3 ? -0.92 : 0.22 * sin(i * 5))
      a.head.rotation.y =
        i === 3 ? -0.41 * ease(t / 8) : i === 2 ? 0.44 * ease(t / 7) : 0.14 * sin(t + i)
    }
  })
  lighting(warm, walk)
  if (walk) {
    const z = t * 1.01 - 12
    if (t < 6) view(street, -2.26 + 1.6 * ease(t / 6), 1.35, z - 4.35, 0, 1.22, z, 48)
    else view(street, 3.07 - 2.56 * ease((t - 6) / 8), 1.16, z + 4.2, 0.49, 1.16, z, 40)
    return
  }
  view(street, -3.04, 1.54 + t * 0.21, 4, -2.3, 1.58, -4 - 3 * t, 45 - t * 1.8)
}
function ride(t, hidden, partial, elapsed) {
  setBusClock(Math.floor(elapsed + .25))
  dawn.intensity = hidden ? 1.85 : 0
  bus.background.set(hidden ? 0xffd29e : 0x122442)
  overhead.color.set(partial ? 0x98bded : 0xffe4b5)
  passing.forEach((o, i) => (o.position.z = (((i % 14) * 2 + 28 - ((t * 5) % 28)) % 28) - 14))
  glow.position.z = 3 - ((t * 3) % 7)
  hall.visible = partial
  hall.position.z = 1 - t * 1.55
  riders.forEach((a, i) => {
    a.p.visible = live
      ? (i === 3 && hidden) || !!aboard[i >= 4 ? i - (hidden || partial ? 1 : 0) : rideOrder.indexOf(i)]
      : (i !== 3 || hidden) && (!partial || i !== 1)
    a.head.rotation.y = partial ? -0.76 : (i % 2 ? -0.4 : 0.4) + 0.13 * sin(t * 2 + i)
    a.head.rotation.x = partial ? 0.24 : 0.084 * sin(t * 4 + i)
    a.body.rotation.z = 0.024 * sin(t * 2 + i)
    a.sides[0].fore.rotation.x =
      -1.14 -
      (partial
        ? i === 2
          ? 0.74 * ease(t - 5) - 0.28 * ease(t - 7)
          : 0
        : 0.55 * Math.max(0, sin(3 * t + i)))
  })
  if (hidden) {
    const lean = ease((t - 5) / 2)
    riders[2].sides[0].fore.rotation.x = -1.1
    riders[3].sides[0].fore.rotation.x = -1.1
    riders[3].body.rotation.z = 0.13 * lean
    riders[3].head.rotation.y = -0.62 * lean
    riders[2].head.rotation.y = 0.62 * lean
    riders[3].head.rotation.x = 0.21 * (1 - lean) + 0.09 * sin(t * 3) * lean
  }
  if (elapsed < 2.8) {
    view(bus, .14 - .09 * ease(elapsed / 2.8), 1.76, -1.87, 0, 1.92, -3.13, 36)
    return
  }
  const u = ease((t - 2) / 6.4),
    back = hidden ? 0 : ease((t - 14) / 2)
  const x = -0.8 + 1.81 * u - 1.15 * back
  if (live && aboard.length === 1 && !hidden) {
    view(bus, 0.12 + 0.5 * u, 1.27, 1.58, 0.49, 1.1, 0, 39)
    return
  }
  if (live && aboard.length > 3 && t < 4) {
    view(bus, 0, 1.85, 2.3, 0, 1, -0.35, 44)
    return
  }
  if (partial) {
    const k = ease((t - 1) / 7)
    view(bus, -0.41 + 1.22 * k, 1.3, 1.23, -1.34 + 1.87 * k, 1.22 - 0.28 * k, 0, 43)
    return
  }
  view(
    bus,
    x * 0.84,
    1.28 + 0.012 * sin(t * 4),
    1.68 - 0.55 * u + 0.96 * back,
    x,
    1.08,
    0,
    43 - 10 * u + 12 * back,
  )
}
// Friends approach from the doorway. The closest waits for X to look up.
const paths = [
  [
    [-0.52, 2.15],
    [-1.53, 1.31],
    [-1.53, -1.12],
    [-0.54, -0.96],
    [0, -0.91],
  ],
  [
    [-0.12, 2.51],
    [-0.89, 1.47],
    [-0.95, 0.6],
    [-0.92, 0],
  ],
  [
    [0.52, 2.13],
    [0.6, 1.48],
    [0.51, 0.92],
    [0, 0.91],
  ],
].map((points) => new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z))))
const seats = [0, pi / 2, pi]
function approach(a, i, t) {
  const path = paths[i],
    start = [13.1, 14.4, 17.5][i],
    end = [19.95, 20.8, 19.45][i]
  const progress = clamp((t - start) / (end - start))
  const dir = path.getTangentAt(progress)
  const face = i === 2 ? 2.94 : Math.atan2(dir.x, dir.z)
  const sit = ease((t - end) / 1.85)
  a.p.position.copy(path.getPointAt(progress))
  a.p.position.lerp(new T.Vector3(i === 1 ? -0.84 : 0, 0, i === 0 ? -0.84 : i === 2 ? 0.84 : 0), sit)
  a.p.rotation.y =
    seats[i] +
    Math.atan2(sin(face - seats[i]), Math.cos(face - seats[i])) * (1 - ease((progress - 0.79) / 0.21))
  const chair = chairs[i]
  chair.position.z = -0.84 - 0.26 * (ease((t - end + 1.5) / 0.9) - sit)
  if (t < end) {
    stroll(a, progress * path.getLength(), i)
    a.head.rotation.x = 0.13
    a.head.rotation.y = i === 2 ? 0.06 : 0
    if (i === 2) {
      const greet = ease((t - 14) / 1.1) - ease((t - 16.3) / 1.1)
      a.sides[0].arm.rotation.z = -1.32 * greet
      a.sides[0].fore.rotation.z = -(1.36 + 0.32 * sin(t * 6)) * greet
    }
  } else {
    a.head.rotation.y = (i === 0 ? 0.65 : i === 2 ? -0.65 : 0) * (1 - ease((t - 22) / 2))
    a.head.rotation.x = 0.13 + 0.21 * ease((t - 22) / 2)
  }
}
function desk(t, id, poseOnly = false) {
  const hidden = id === 4,
    alone = hidden && t < 13
  doors.forEach((d, i) => {
    d.visible = hidden && t < 3
    d.position.x = (i ? 1 : -1) * (0.84 + ease(t / 2.3))
  })
  light.intensity = hidden ? 3.3 + 4.7 * ease((t - 12) / 8) : 3.9

  const turn = hidden
    ? releases.slice(0, -1).reduce((total, at) => total + ease((t - at - 0.62) / 1.62), 0)
    : 3
  const stride = Math.abs(sin(turn * pi))
  const angle = ((turn - 2) * pi) / 2
  stranger.p.position.set(
    (0.91 + 0.36 * stride) * sin(angle),
    0,
    -(0.84 + 0.36 * stride) * Math.cos(angle),
  )
  stranger.p.rotation.y = -angle
  people.forEach((a, i) => {
    a.p.visible =
      i === 3 || (!alone && (live ? !!left[roomOrder.indexOf(i)] : hidden || id !== 2 || i === 1))
    a.body.rotation.set(0, 0, 0)
    if (i < 3) {
      a.p.rotation.y = seats[i]
      a.p.position.set(i === 1 ? -0.84 : 0, 0, i === 0 ? -0.84 : i === 2 ? 0.84 : 0)
      chairs[i].position.z = -0.84
    }
    const stand = hidden
      ? i === 3
        ? stride
        : poseOnly
          ? 0
          : 1 - ease((t - [19.95, 20.8, 19.45][i]) / 1.85) + ease((t - 44) / 2.4)
      : 0
    a.hips.position.y = 0.53 + 0.39 * stand
    a.head.rotation.x = 0.36 - 0.32 * (hidden ? ease((t - 7) / 1.4) : 0) + 0.045 * sin(t * 2 + i)
    if (hidden) {
      a.head.rotation.x =
        i === 3
          ? 0.57 - 0.43 * ease((t - 16) / 3) + 0.21 * ease((t - 44) / 2) - 0.25 * ease((t - 50) / 3)
          : 0.28
      a.head.rotation.y = i === 3 ? -0.48 * ease((t - 15) / 4) + 0.36 * ease((t - 50) / 3) : 0
      a.hips.position.y += i === 3 ? 0.047 * ease((t - 53) / 2) : 0
    } else a.head.rotation.y = 0
    const reach = hidden
      ? i === 3
        ? Math.max(...releases.map((at) => ease((t - at + 0.74) / 0.66) - ease((t - at) / 0.63)))
        : 0
      : 0
    for (const [j, s] of a.sides.entries()) {
      s.arm.rotation.set(0, 0, 0)
      s.fore.rotation.set(0, 0, 0)
      s.shoe.rotation.x = 0
      s.leg.rotation.x = -1.55 * (1 - stand)
      s.knee.rotation.x = 1.55 * (1 - stand)
      s.arm.rotation.x = (-0.86 - (j === 0 ? 0.48 * reach : 0)) * (1 - stand)
      s.fore.rotation.x = -0.78 * (1 - stand)
    }
    if (!poseOnly && hidden && i < 3 && t < 25) approach(a, i, t)
    if (hidden && i === 3) {
      a.body.rotation.x = 0.17 * reach
      a.sides[0].fore.rotation.x += 0.58 * reach
      if (stride > 0.001) {
        const sway = stride
        a.sides.forEach((s, j) => {
          s.leg.rotation.x += 0.32 * sway * sin(turn * 6 * pi + j * pi)
          s.knee.rotation.x += 0.24 * sway
        })
      }
    }
  })
  extras.forEach((a) => (a.p.visible = !hidden || t >= 21))
  if (poseOnly) return
  last.position.y = 0.77
  if ((id === 2 && t >= 9.2) || (id === 3 && t >= 8)) {
    const u = ease((t - (id === 2 ? 9.2 : 8)) / 5)
    view(room, -1.74 + u * 0.38, 1.77, 1.93, 0.22, 1.06, 0, 46 - 4 * u)
    return
  }
  if ((id === 2 && t < 2.9) || (id === 3 && t < 3.1)) {
    frameClock(t - (id === 2 ? .2 : .55))
    cam.updateProjectionMatrix()
    r.render(room, cam)
    return
  }
  if (id === 2) {
    const k = ease(t / 5)
    view(room, 0.88 - 0.59 * k, 1.41 + 0.3 * k, 1.03, -0.74, 0.99 - 0.24 * k, 0, 38 - 9 * k)
  } else if (id === 3) view(room, 0.03, 1.32, 0.59, 0, 0.78, 0.1, 43 - 2 * (t - 3))
  else if (t < 13) {
    const u = ease(t / 3.2)
    const pan = ease(turn / 3)
    view(
      room,
      0.02 + 1.17 * u - 0.32 * pan,
      1.51 + 1.31 * u - 0.8 * pan,
      2.65 - 1.32 * u + 0.4 * pan,
      0.38 * pan,
      0.92,
      0.18 - 0.16 * pan,
      50 - 8 * pan,
    )
  } else if (t < 18.65) {
    const u = ease((t - 13) / 5.65)
    view(room, 1.48 - 0.25 * u, 1.54, -0.84, 0.21, 1.34, 1.21, 48 - 7 * u)
  } else if (t < 25) {
    const u = ease((t - 18.65) / 6.35)
    view(room, 1.86 - 0.22 * u, 1.88 + 0.2 * u, 1.86 - 0.16 * u, 0, 1.05, 0, 50 - 7 * u)
  } else {
    const u = ease((t - 44) / 11)
    view(room, 0.16 + 0.08 * u, 1.51 - 0.27 * u, 0.58 - 0.23 * u, 0.92, 1.16, 0, 42 - 4 * u)
  }
}
const caption = document.querySelector('aside'),
  menu = document.querySelector('main'),
  bar = document.querySelector('footer')
const films = new Map()
let solo = group.length === 1
let phone, luggage, messages
// Render the same outfits as the table scene, once per phone, without a
// second WebGL context. Store small portraits for replay and timeline seeks.
function openingPhone() {
  const cast = group.length ? group : [{ look: 0, name: '我' }]
  if (!live && !solo) cast.push({ look: 2, name: '小林' })
  messages = chatLines(cast, live?.seed ?? Math.floor(Math.random() * 4294967296))
  const studio = new T.Scene()
  const lens = new T.OrthographicCamera(-.36, .36, .36, -.36, .01, 6)
  lens.position.set(0, 1.46, 2)
  const key = new T.DirectionalLight(0xffefdc, 2)
  key.position.set(-2, 3, 4)
  const rig = makePerson()
  studio.add(rig.p, key, new T.HemisphereLight(0xfffaff, 0xd1bcad, 1.6))
  const image = document.createElement('canvas')
  image.width = image.height = 96
  const viewport = r.getViewport(new T.Vector4())
  r.setViewport(0, 0, 96, 96)
  try {
    return forum(messages, (player, index) => {
      dress(rig, player)
      studio.background = new T.Color([0xa3ccc5, 0xf1cd9b, 0xadc6ea, 0xd5c2db, 0xc2d9a2, 0xeab2a9][index])
      r.render(studio, lens)
      image.getContext('2d').drawImage(r.domElement, 0, r.domElement.height - 96, 96, 96, 0, 0, 96, 96)
      return image.toDataURL()
    })
  } finally {
    r.setViewport(viewport)
  }
}
function prologue(t) {
  phone ??= openingPhone()
  phone(t)
  caption.textContent = ''
  const lift = ease((t-1.7)/1.3)
  r.domElement.style.opacity = Math.min(1,t/.75) * (1-ease((t-43.4)/1))
  r.domElement.style.filter = 'blur('+lift*5+'px) saturate(1.15)'
  if (t >= 44.4) return
  const sceneTime = t
  if (!luggage) {
    luggage = new T.Group()
    street.add(luggage)
    box(luggage,0xba6548,0,.33,0,.38,.55,.26,.04)
    for (const x of [-.12,.12]) {
      box(luggage,0x394155,x,.77,0,.024,.4,.025)
      box(luggage,0x202029,x,.05,0,.06,.1,.09)
    }
    box(luggage,0x282735,0,.97,0,.29,.035,.04)
  }
  const dusk = ease((t-5)/21)
  luggage.visible = true
  coach.visible = false
  street.fog ??= new T.FogExp2(0xf4bc95,.047)
  street.fog.color.set(0xf4bc95).lerp(new T.Color(0x544969),dusk)
  street.background.set(0xffd4a5).lerp(new T.Color(0x534765),dusk)
  roadLight.intensity = 2.4 - dusk*1.8
  walkers.forEach((a,i)=>{
    a.p.visible = i<3
    if (i>=3) return
    const d = sceneTime * (1.03+.08*i)
    stroll(a,d,i)
    a.p.position.set(i===0 ? -1.14 : 1+i*.73,0,-7+d-i*2)
    if (!i) {
      luggage.position.set(-1.55,0,a.p.position.z-.3)
      a.sides[0].arm.rotation.x = .34
      a.sides[0].arm.rotation.z = -.32
    }
  })
  view(street,-3.1+Math.min(sceneTime,4)*.18,1.47,-.45,0,1.38,-9,41)
}
// Keep the chapter on the same clock as the preceding shot, including on seek.
const card = document.createElement('div')
card.id = 'chapterCard'
card.style.cssText = 'position:fixed;inset:0;z-index:50;pointer-events:none;display:none;place-content:center;text-align:center;background:#040609;color:#e8dfcd;font-family:"Songti SC","SimSun",serif'
card.innerHTML = '<small style="font:clamp(13px,2.2vmin,24px) system-ui;color:#a28b74;letter-spacing:.4em"></small><div style="font-size:clamp(32px,8vmin,92px);letter-spacing:.32em;text-indent:.32em;margin:.3em 0 .5em"></div>'
document.body.append(card)
// The doorway take replaces the first 13 seconds of solo play.
const reunionDelay = durations[12] - 13
let doorwayTake, doorwayContext
function draw(id, t) {
  const clock = t
  if (id === 4) {
    if (t < durations[12]) {
      if (!doorwayTake) {
        doorwayContext = { people, extras, desk, view, live, costume, doors, doorway, honey, coach, dress, street }
        doorwayTake = interlude(12, doorwayContext)
      }
      doorwayContext.jamb.visible = true
      caption.textContent = ''
      shadowArm.visible = false
      r.domElement.style.filter = 'none'
      writeDiary(12, t)
      round(0, t, false)
      doorwayTake(t)
      bar.style.transform = 'scaleX(' + t / durations[id] + ')'
      return
    }
    if (doorwayContext) doorwayContext.jamb.visible = false
    t -= reunionDelay
  }
  const copy = chapterCards[id]
  const elapsed = t - durations[id] + cardSeconds
  if (copy && elapsed >= 0) {
    card.style.display = 'grid'
    copy.forEach((line, index) => {
      const el = card.children[index]
      if (el.textContent !== line) el.textContent = line
      el.style.opacity = ease((elapsed - index * .26) / .64) * (1 - ease((elapsed - 3.24) / .76))
    })
    return
  }
  card.style.display = 'none'
  witness.p.visible = id === 1 && t >= 18
  if (!id && t < forumSeconds) return prologue(t)
  if (phone) {
    phone(null)
    if (luggage) luggage.visible = false
    r.domElement.style.filter = 'none'
  }
  if (!id) t -= forumSeconds
  writeDiary(id, t)
  const end = durations[id]
  if (id >= 5) {
    if (shortId !== id) {
      shortId = id
      if (!films.has(id))
        films.set(
          id,
          interlude(id, {
            people,
            extras,
            desk,
            view,
            live,
            costume,
            doors,
            doorway,
            honey,
            coach,
            dress,
            street,
          }),
        )
      short = films.get(id)
    }
    shadowArm.visible = false
    round(0, t, false)
    short(t)
    bar.style.transform = 'scaleX(' + t / end + ')'
    return
  }
  doorway.visible = id === 4
  if (id === 0) {
    doors.forEach((d) => (d.visible = false))
    people.forEach((a, i) => (a.p.visible = i < 2 && (live ? !!group[i + 1] : !solo && i === 0)))
    chairs.forEach((a, i) => (a.visible = i >= 2 || !!group[i + 1] || i === 0))
    costume(false, 0, true)
    table(0, t)
    round(0, t, false)
    intro(t, solo)
    return
  }
  hands[0].rotation.z = hands[2].rotation.z = 0
  hands[1].rotation.z = -pi / 3
  chairs.forEach((a) => (a.visible = true))
  shadowArm.visible = false
  last.visible = true
  last.position.set(0.04, 0.77, 0.06)
  last.rotation.set(-Math.PI / 2, 0, 0, 'XYZ')
  costume(id !== 1, ease((t - 66.1) / 3.5), id === 2 || id === 3)
  table(id, t)
  const close =
    (id === 2 && t >= 16.6 && t < 21.2) ||
    (id === 3 && t >= 11.1 && t < 16) ||
    (id === 4 && t >= 25 && t < 33)
  round(id, t, close)
  honey.intensity = id === 4 ? 2.15 * ease((t - 12) / 8) : 0
  light.color.set(id === 4 ? 0xffcf92 : 0xffdeb1)
  r.domElement.style.filter =
    id === 4 ? 'sepia(' + 0.17 * ease((t - 10) / 10) + ') saturate(1.16)' : 'none'
  let opacity = Math.min(1, t / 0.55, (end - t) / 0.8)
  if (close) {
    ;[...people, ...extras].forEach((a) => (a.p.visible = false))
    doors.forEach((d) => (d.visible = false))
    chairs.forEach((chair, i) => (chair.position.z = i === 3 ? -1.04 : -0.84))
    light.intensity = id === 4 ? 8 : 5.2
    if (id === 2) {
      const u = ease((t - 16.6) / 4.6)
      view(room, -0.43 + 0.12 * u, 1.68, 0.29, -0.28, 0.76, 0.025, 40 + 6 * u)
    } else if (id === 3) {
      const u = ease((t - 11.1) / 4.9)
      view(room, 0.07 * u, 2.05 - 0.13 * u, 0.14 + 0.52 * u, 0.09 * u, 0.76, 0.18 * u, 36 - 6 * u)
    } else view(room, 0, 2.35, 0.055, 0, 0.75, 0, 26 - 2 * ease((t - 25) / 8))
  }
  if (id === 1) t < 18 ? ride(t, false, false, t) : outside(t - 18, false)
  if (id === 2) {
    opacity = Math.min(opacity, Math.abs(t - 12) * 2)
    if (!close) t < 12 ? ride(t, false, true, t) : desk(t - 12, id)
  }
  if (id === 3) {
    opacity = Math.min(opacity, Math.max(7.6 - t, t - 8.4) * 1.7)
    if (!close) t < 8 ? outside(t, false) : desk(t - 8, id)
  }
  if (id === 4) {
    opacity = Math.min(opacity, Math.abs(t - 45) * 0.86, Math.abs(t - 59) * 1.1, (78 - t) / 2)
    if (!close) {
      if (t < 25) desk(t, id)
      else if (t < 45) desk(t + 11, id)
      else if (t < 59) outside(t - 45, true, true)
      else if (t < 73) ride((t - 59) * 0.84, true, false, t - 59)
      else outside((t - 73) * 0.72, true)
    }
  }
  if (id === 4) opacity = Math.min(opacity, (t - 13) / .55)
  const cue = lines[id].find(([a, b]) => a <= t && t < b)
  caption.textContent = cue?.[3] ? '“' + cue[2] + '”' : cue?.[2] || ''
  caption.style.color = cue?.[3] ? 'white' : '#c1f6cf'
  r.domElement.style.opacity = clamp(opacity)

  bar.style.transform = 'scaleX(' + clock / end + ')'
}
function soundtrack(id, offset) {
  const ctx = new AudioContext()
  function tone(t, f, d, g, type = 'sine') {
    if (id === 4) {
      if (t < 13) return
      t += reunionDelay
    }
    if (!id) t += forumSeconds
    if (t < offset) return
    const start = ctx.currentTime + t - offset,
      o = ctx.createOscillator(),
      a = ctx.createGain()
    o.type = type
    o.frequency.value = f
    o.connect(a).connect(ctx.destination)
    a.gain.setValueAtTime(0.00001, start)
    a.gain.linearRampToValueAtTime(g, start + Math.min(0.06, d * 0.08))
    a.gain.exponentialRampToValueAtTime(0.00001, start + d)
    o.start(start)
    o.stop(start + d)
  }
  const clack = (t) => {
    tone(t, 818, 0.093, 0.084, 'triangle')
    tone(t + 0.008, 386, 0.124, 0.129)
    tone(t + 0.045, 1345, 0.07, 0.031)
  }
  if (!id) {
    for (const [at,hz] of [[0,330],[2,392],[4,494],[6,440],[9,330],[12,294],[15,247]]) {
      tone(at-forumSeconds,hz,3,.024)
      tone(at-forumSeconds,hz/2,4,.029)
    }
    for (const [i, {at}] of (messages ?? []).entries()) {
      tone(at - forumSeconds, i ? 784 : 430, .12, .032)
      tone(at + .07 - forumSeconds, i ? 659 : 640, .17, .025)
    }
    for (let j=0;j<16;j++) clack(-.95+j*.052)
  }
  for (let i = 0; i < (durations[id] - (id ? 0 : forumSeconds) - (chapterCards[id] ? cardSeconds : 0)); i++) {
    const engine = id === 1 || (id === 2 && i < 12) || (id === 3 && i < 7) || (id === 4 && i >= 59)
    if (!id && i >= 13 && i < 17) continue
    tone(i, engine ? 51 : 73, 2.4, id === 4 ? 0.014 : 0.055)
    tone(i + 0.5, engine ? 52 : 74, 2.4, id === 4 ? 0.012 : 0.038)
    if (id === 4 && i >= 45 && i < 59)
      for (let j = 0; j < 4; j++) tone(i + j * 0.25, 107 + j * 7, 0.18, 0.08, 'triangle')
  }
  if (id === 0) {
    for (let j = 0; j < 42; j++) tone(0.045 * j, 570 + ((j * 179) % 490), 0.068, 0.043, 'triangle')
    clack(1.96)
    for (let second = 11; second <= 15; second++) {
      tone(second, 1550, .026, .08)
      tone(second + .014, 870, .037, .055)
    }
  }
  if (id === 3)
    for (let i = 0; i < 38; i++) tone(8 + i * 0.046, 435 + ((i * 291) % 652), 0.08, 0.047, 'triangle')
  for (const [, at] of plays[id] || []) clack(at + 0.68)
  if (id === 1) clack(20.52)
  if (id === 4) {
    if (offset < durations[12]) foley(12, offset, ctx)

    for (const at of [18.2, 18.75, 19.6]) {
      tone(at, 118, 0.43, 0.034, 'triangle')
      tone(at + 0.1, 147, 0.34, 0.024, 'triangle')
    }
    for (const pitch of [349, 440]) tone(33.7, pitch, 1.35, 0.036, 'triangle')
  }
  if (id !== 0) return ctx
  const melody = [293, 220, 277, 196, 185, 220, 147]
  melody.forEach((f, i) => {
    let t = 0.4 + i * 2.16
    if (t < 13) {
      tone(t, f, 3, 0.049)
      tone(t, f / 2, 4, 0.052)
      tone(t + 0.03, f * 2, 1.6, 0.01)
    }
  })
  return ctx
}
// Use the same clock as the effects, including pauses and mid-shot starts.
async function playScore(ctx, id, offset) {
  const track = document.getElementById('score-' + id)
  if (!track) return
  try {
    const bytes = track.dataset.src
      ? await fetch(track.dataset.src).then((r) => {
          if (!r.ok) throw Error(r.status)
          return r.arrayBuffer()
        })
      : Uint8Array.from(atob(track.textContent), (c) => c.charCodeAt(0)).buffer
    const buffer = await ctx.decodeAudioData(bytes)
    if (ctx !== audio || ctx.state === 'closed') return
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const fade = ctx.createGain()
    source.connect(fade).connect(ctx.destination)
    const now = ctx.currentTime
    const elapsed = live ? position : offset + now
    const delay = id === 4 ? Math.max(0, durations[12] - elapsed) : 0
    const seek = id === 4 ? elapsed + delay - reunionDelay : elapsed
    if (seek >= buffer.duration) return
    fade.gain.setValueAtTime(0, now)
    fade.gain.linearRampToValueAtTime(0.79, now + 0.05)
    source.start(now + delay, seek)
  } catch (error) {
    if (ctx === audio) console.warn('剧情配乐加载失败', error)
  }
}
let audio,
  film = 0,
  position = 0,
  paused = false,
  frame
function stop() {
  card.style.display = 'none'
  cancelAnimationFrame(frame)
  audio?.close()
  audio = null
  film = 0
  phone?.(null)
  if (luggage) luggage.visible = false
  r.domElement.style.filter = "none"
  writeDiary(0, 0)
  menu.hidden = !!live
  caption.textContent = ''
  bar.style.transform = 'scaleX(0)'
}
function start(id, offset = 0) {
  stop()
  film = id
  menu.hidden = true
  paused = false
  const host = live && window.frameElement
  offset = host?.roomTime?.() ?? offset
  position = offset
  draw(id, offset)
  host?.firstFrame?.()
  position = offset = host?.roomTime?.() ?? offset
  const began = performance.now()
  audio = live?.muted ? null : id >= 5 ? foley(id, offset) : soundtrack(id, offset)
  if (audio && id === 4 && offset < durations[12]) playScore(audio, 12, offset)
  if (audio && id) playScore(audio, id, offset)
  if (audio?.state === 'suspended' && !live && id >= 5) {
    const unlock = document.createElement('button')
    unlock.textContent = '点击开始有声播放'
    unlock.style.cssText = 'top:45%;left:50%;right:auto;transform:translateX(-50%)'
    const ctx = audio
    unlock.onclick = () => ctx.resume()
    ctx.onstatechange = () => {
      if (ctx.state !== 'suspended') unlock.remove()
    }
    document.body.append(unlock)
  }
  let previous = began
  function tick() {
    const now = performance.now()
    const dt = (now - previous) / 1000
    previous = now
    if (host?.roomTime) {
      const target = host.roomTime()
      if (paused !== host.roomPaused) {
        paused = host.roomPaused
        if (audio) paused ? audio.suspend() : audio.resume()
      }
      if (paused) {
        frame = requestAnimationFrame(tick)
        return
      }
      // A delayed packet should not hold the frame. Ease out small differences
      // and only seek on a substantial discontinuity (e.g. tab restoration).
      const drift = target - (position + dt)
      position =
        Math.abs(drift) > 1 ? target : position + dt + Math.max(-dt * 0.1, Math.min(dt * 0.1, drift))
    } else if (!paused) position += dt
    if (audio && !live) position = offset + audio.currentTime
    if (position >= durations[id]) {
      draw(id, durations[id])
      if (live) return window.frameElement?.finish?.()
      stop()
      return
    }
    draw(id, position)
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}
document.querySelectorAll('button').forEach(
  (b) =>
    (b.onclick = () => {
      if (b.dataset.film === '0' && solo !== b.hasAttribute('data-solo')) {
        solo = b.hasAttribute('data-solo')
        document.getElementById('treeHole')?.remove()
        phone = null
      }
      deal()
      start(+b.dataset.film)
    }),
)
window.onkeydown = (e) => {
  if (!menu.hidden) return
  if (e.code === 'Escape') stop()
  if (e.code === 'Space') {
    e.preventDefault()
    paused = !paused
    paused ? audio?.suspend() : audio?.resume()
  }
  if (e.code === 'ArrowRight' || e.code === 'ArrowLeft')
    start(
      film,
      Math.max(0, Math.min(durations[film] - 0.1, position + (e.code === 'ArrowRight' ? 3 : -3))),
    )
}
// Standalone comparison renders the same frame with and without X.
if (document.body.dataset.compare) {
  window.compareSource = r.domElement
  window.noX = () => {
    stranger.p.visible = false
    r.render(room, cam)
    stranger.p.visible = true
  }
}
window.playShort = start
window.preview = (id, t) => {
  stop()
  menu.hidden = true
  draw(id, t)
}
stop()
deal()
if (live) {
  window.onkeydown = null
  start(live.id, live.offset)
} else draw(+document.body.dataset.id || 1, 1)
