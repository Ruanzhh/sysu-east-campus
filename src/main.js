import { markNight } from './nightMarkers.js'
import { walkSlide, clearReach } from './walkClearance.js'
import { visitSearch } from './visitSearch.js'
import { buildingLabels } from './buildingLabels.js'
import { setupIntro } from './intro/index.js'
import { afterHours } from './afterHours/index.js'
import { illuminate, lightFloor } from './roomLight.js'
import { daylightPass } from './daylight.js'
import { walkLook } from './walkLook.js'
import { setupControls } from './controlSettings.js'
import { shiftGame } from './shift/index.js'
import { rooftop } from './rooftops.js'
import { setupFeedback } from './feedback.js'
import { setupBulletin } from './bulletin.js'
import { follower } from './accessories.js'
import { armory } from './armory.js'
import { gun, aimedFov } from './arsenal.js'
import {
  battleFootwork,
  lateral,
  peekSide,
  turnRate,
  touchShoulder,
  viewSettings,
} from './battleControls.js'
import { speedLimit } from './supplies.js'
import { isRanged, shotAngles, scopeAngles } from './rangedAim.js'
import { maxShotAge } from './shotHistory.js'
import { clubTable } from './clubTable.js'
import { estateTable } from './estateTable.js'
import { clubs } from './clubRules.js'
import { poker } from './poker.js'
import { poolSpot, tableAt } from './venues.js'
import { buildPoolCourt } from './poolCourt.js'
import { poolTable } from './poolTable.js'
import { sideView } from './sideView.js'
import { mahjong } from './mahjong.js'
import { attackFx, drawAttacks, equipGloves, equipRifle, equipThrowable } from './attackFx.js'
import {
  T,
  $,
  pi,
  tau,
  sin,
  cos,
  abs,
  min,
  max,
  hypot,
  atan2,
  clamp,
  lerp,
  V,
  random,
  updateTiles,
  setGraphics,
  scene,
  cam,
  gl,
  placeSun,
  sky,
  group,
  rise,
  placement,
  grade,
  mesh,
  bake,
  white,
  S,
  U,
  W,
  mu,
  mw,
  trees,
  blocks,
  headroom,
  roofs,
} from './engine.js'
import { roads } from './roads.js'
import { terrain, miniCan, sharpen, mwid, mhei } from './terrain.js'
import { buildLibrary, isEntry as libraryEntry, floorAt as libraryFloor, foot } from './library.js'
import { atLockers, southPitch, southCeiling, southRear, southWall } from './southEntrance.js'
import { standHeight, nearCourt } from './sports.js'
import { westHeight } from './westBank.js'
import { hillHeight, livingPlace } from './living.js'
import { bridgePoint, bridgeHeight, onBridge } from './bridge.js'
import {
  tunnelPoint,
  tunnelWorld,
  tunnelStep,
  tunnelStairs,
  tunnelHeight,
  tunnelCeiling,
  tunnelLocation,
} from './tunnel.js'
import { upperLane, upperHeight, upperBlocked } from './gates.js'
import { buildCampus, gymHeight } from './buildings.js'
import {
  spatialIndex,
  interiorAt,
  interiorBlocked,
  interiorViews,
  indoorLabel,
  indoorLift,
  entrancesMap,
  interiorMap,
} from './indoorPlan.js'
import { dining } from './dining.js'
import { buildXiaoyuan } from './xiaoyuan.js'
import { createSuperfish } from './superfish.js'
import {
  d504Landing,
  locateSchool,
  crossingHeight,
  lift,
  atLift,
  storeys as liftFloors,
  schoolHeight,
  schoolName,
  schoolMap,
  schoolViews,
  nearXiaoyuan,
  pitchY,
} from './xiaoyuanPlan.js'
import {
  diningHeight,
  diningPoint,
  thirdPoint,
  thirdStairView,
  diningRegion,
  inDiningRoom,
  diningMap,
  fromEast,
  storey,
  levelHeight,
  doorCoords,
} from './diningPlan.js'
import { plantCampus, streetLamps } from './landscape.js'
import { corridorClear } from './nightRules.js'
import { campusDecay } from './nightDecay.js'
import { createActors, seatRider, meetups } from './actors.js'
import { wardrobe } from './wardrobe.js'
import { animatePerson, equipArmor, gaitRate } from './people.js'
import { createEncounters } from './encounters.js'
import { lifeViews, outdoorLife } from './campusLife.js'
import { showInteraction } from './interactionHud.js'
import { createTheatre } from './seventh.js'
import { multiplayer } from './multiplayer.js'
import { poi, route } from './destinations.js'
import { createNavigator } from './navigation.js'
import { garage, bankAt } from './gt.js'
import { createSkyRace } from './skyRace.js'
import { passengerView } from './gtModel.js'
import { createHangar, shiftSound } from './hangar.js'
import { forms, isForm } from './egret.js'
import { HELI, airborne, chassis } from './flight.js'
import { chaseHelicopter, inHelicopter } from './heliView.js'
import { boardingSpeed, jumpHeight, jumpGravity as gravity, jumpSpeed } from './room-protocol.js'
import { createArena } from './arena.js'

// The navigation grid must see every collider before the first frame.
placement.onGround = true
const updateSouthDoors = buildLibrary()
buildCampus()
const updateDiningDoors = dining()
buildXiaoyuan()
buildPoolCourt()
const lawnBlades = plantCampus()
const nearbyBlocks = spatialIndex(blocks),
  nearbyRoofs = spatialIndex(roofs),
  nearbyTrees = spatialIndex(trees)
const roomLight = new T.PointLight(0xfff6e6, 0, 17, 1.7)
// Keep the light field on the building's level when climbing auditorium
// seating, jumping, or transitioning between the floor and a lift landing.
function occupiedFloor(inside, x, level, z) {
  if (inside) return inside.outside ? null : inside.f
  if (!level) return null
  if (nearXiaoyuan(x, z)) {
    const school = locateSchool(x, z, level)
    if (!school || school.door || school.link || school.floor >= liftFloors) return null
    return {
      y: school.w.base + school.floor * pitchY,
      height: (school.doubleHeight ? 2 : 1) * pitchY,
    }
  }
  if (z <= W(840) || !inDiningRoom(x, z)) return null
  const floor = Math.round((level - storey(0)) / levelHeight)
  return { y: storey(floor), height: levelHeight }
}
scene.add(roomLight)
placement.onGround = false
bake()
// Everything built before the actors belongs to the shared campus. The
// night shift brings its own crew, sky and lamps, never another campus.
const shiftScenery = new Set(scene.children.filter((o) => o !== sky && !o.isLight))

// Preserve the original walkers' starting phases and speeds independently of
// scenery generation (the old cloud builder consumed part of the same stream).
random.seed = 205036305
const { bike, brake, rider, walker, npcs } = createActors()
const closet = wardrobe(walker, rider)
const petFollower = follower(scene)
const gt = garage({
  roadHeight,
  pitch,
  collision,
  isEntry,
  toast,
  transform: (form) => shiftSound(state.sound ? ac : null, form),
  tap: press,
  traffic: () => team?.car.traffic,
})
const findPath = createNavigator()
let onDeck = false
// A height hint distinguishes stacked floors and stairs at the same XZ.
// Zero means outdoors, where the grade may itself be above sea level.
let indoorY = 0
let jump = null
let landedAt = -1
const feetY = () => jump?.y ?? floorAt(x, z)
const flightHere = () => gt.flight || team?.car.flight
const pathToGoal = () => (flightHere() && aim ? [aim] : findPath(x, z, aim, riding, onDeck))
function indoorHeight(x, z, near, margin = 0) {
  const roof = rooftop(x, z, near)
  if (roof) return roof
  const inside = interiorAt(x, z, near, margin)
  if (inside) return inside.y
  return z > W(840) ? diningHeight(x, z, margin, near) : schoolHeight(x, z, near, margin)
}
// Stair voids are open for movement and spawning but shaded like the adjacent floor.
function inRoom(x, z, hint, shadeStairs = false) {
  const inside = interiorAt(x, z, hint)
  if (inside) return !inside.outside && (shadeStairs || !inside.stairs)
  if (z > W(840)) return inDiningRoom(x, z, shadeStairs)
  const place = locateSchool(x, z, hint)
  return !!place && !place.door && (shadeStairs || !place.well)
}
// Stable across clients. Use the actual room floor, including stepped lecture halls.
function nightZone(x, z, hint) {
  const inside = interiorAt(x, z, hint)
  if (inside) return inside.outside ? 0 : 10000 + 100 * inside.p.planId + inside.f.i
  if (z > W(840)) {
    if (!inDiningRoom(x, z, true)) return 0
    return (z > W(1243) ? 100 : 200) + Math.round((hint - storey(0)) / levelHeight)
  }
  const school = locateSchool(x, z, hint)
  if (!school || school.door) return 0
  return 300 + 100 * school.w.id.charCodeAt(0) + school.floor
}
function isEntry(x, z, margin = 0) {
  return (
    onBridge(x, z, margin) ||
    tunnelStep(x, z, margin) ||
    indoorHeight(x, z, 0, margin) > 0 ||
    libraryEntry(x, z, margin) ||
    gymHeight(x, z, margin) > 0 ||
    standHeight(x, z, margin) > 0
  )
}
function roadHeight(x, z, upper = onDeck) {
  if (upper && upperBlocked(x, z, 0) !== undefined) return upperHeight(x, z)
  if (x < U(352) && z > W(875) && z < W(1041)) return westHeight(x, z)
  if (z > W(899) && x < U(510)) return tunnelHeight(x, z) || hillHeight(x, z)
  if (z > W(995)) return hillHeight(x, z)
  if (z > W(840) && z < W(950)) return bridgeHeight(x, z)
  return max(grade(z, x), crossingHeight(x, z))
}
function floorAt(x, z, near = indoorY, upper = onDeck) {
  const roof = rooftop(x, z, near)
  if (roof) return roof
  const inside = interiorAt(x, z, near)
  if (inside) return inside.y
  if (z > W(840)) return diningHeight(x, z, 0, near) || roadHeight(x, z, upper)
  return (
    schoolHeight(x, z, near) ||
    standHeight(x, z) ||
    gymHeight(x, z) ||
    max(libraryFloor(x, z), crossingHeight(x, z))
  )
}
function region() {
  if (rooftop(x, z, indoorY)) return '天台'
  if (onDeck) return '隧道顶横路'
  if (onBridge(x, z)) return '跨路天桥'
  if (indoorY) {
    const inside = interiorAt(x, z, indoorY)
    if (inside) return indoorLabel(inside)
    const room = locateSchool(x, z, indoorY)
    if (room) return schoolName(room, x, z)
    if (z > W(840)) return diningRegion(x, z, indoorY)
  }
  if (standHeight(x, z)) return '体育场 · 看台'
  if (gymHeight(x, z)) return '体育馆 · 台阶'
  if (libraryEntry(x, z)) {
    if (z < 4) return '图书馆北门 · 台阶'
    return z < southWall
      ? '一楼 · 预约书柜'
      : southPitch(x, z) > 0
        ? '图书馆南门 · 台阶'
        : '图书馆南门 · 门廊'
  }
  if (abs(x) < 29 && z <= -45 && z > -250) return '中央草坪'
  if (abs(x) < 63 && z < 0 && z > -45) return '图书馆北广场'
  if (abs(x) < 59 && z > 90 && z < 110) return '图书馆南门'
  if (abs(abs(x) - 68) < 8 && z >= 0 && z <= 92)
    return (
      (x > 0 ? '东侧' : '西侧') + '坡道 ' + (Math.abs(grade(z + 1) - grade(z - 1)) * 50).toFixed(1) + '%'
    )
  let u = mu(x),
    w = mw(z),
    best = 17,
    n = ''
  if (w >= 676 && w < 701 && u >= 495 && u < 575) return '筱园 2 号 · 心理学系楼前'
  if (w >= 645 && w < 667 && u >= 507 && u < 610)
    return u < 536 ? '筱园 2 号 · B/C 座内院' : '筱园 2 号 · B 座楼前'
  if (w >= 614 && w < 627 && u >= 548 && u < 640)
    return u < 576 ? '筱园 2 号 · A/B 座内院' : '筱园 2 号 · 法学院楼前'
  if (hypot(u - 242, w - 967) < 5.4) return '谷河西岸 · 圆台'
  if (u < 355 && u > 327 && w > 998 && w < 1025 && abs(u - w + 671) < 10.9) return '谷河西岸 · 小桥'
  if (hypot(u - 348, w - 897) < 6.1) return '谷河西岸 · 水边'
  if (w > 899 && w < 1178) {
    const name = tunnelLocation(x, z)
    if (name) return name
  }
  const living = w > 937 && livingPlace(u, w)
  if (living) return living
  if (w > 163 && w < 225 && abs(x) < 22) return '北门牌坊'
  if (u > 781 && u < 900 && w > 359 && w < 531) return u < 811 ? '公教楼 · 连廊' : '公教楼 · 内院'
  if (u > 803 && u < 863 && w > 538 && w < 567) return '公教楼 · 车棚'
  if (u > 622 && u < 681 && w > 477 && w < 541) return '湖畔步道'
  if (u >= 823 && u < 852 && w > 677 && w < 779) return '体育场 · 看台'
  if (u > 853 && u < 946 && w > 648 && w < 810) return '真草体育场'
  if (u > 414 && u < 504 && w > 804 && w < 966) return '西运动场'
  if (u > 772 && ((u < 818 && w > 741 && w < 783) || (u < 848 && w > 786 && w < 818))) return '网球场'
  if (u >= 700 && u <= 762 && w >= 787 && w < 820) return '体育馆南侧'
  if ((u > 611 && u < 689 && w > 695 && w < 776) || (u > 594 && u < 673 && w > 784 && w < 838))
    return '篮球场'
  if (u > 534 && u < 609 && w > 708 && w < 776) return '游泳池'
  for (const { name, p } of roads)
    for (let i = 2; i < p.length; i += 2) {
      let a = p[i - 2],
        b = p[i - 1],
        du = p[i] - a,
        dw = p[i + 1] - b,
        k = clamp(((u - a) * du + (w - b) * dw) / (du * du + dw * dw || 1), 0, 1),
        d = hypot(u - a - du * k, w - b - dw * k)
      if (d < best) {
        best = d
        n = name
      }
    }
  if (n) return n
  return poi.reduce((a, b) => (dist(a) < dist(b) ? a : b)).name
}

const state = { found: [], best: 0, carBest: 0, sound: true }
let storage = true
try {
  // Keep discoveries and preferences from older saves. Only v3 scooter
  // times used the current course. Retired story progress is never loaded.
  const current = localStorage.getItem('east_routes_v3')
  const prior = JSON.parse(
    current || localStorage.getItem('east_routes_v2') || localStorage.getItem('east_v1') || '{}',
  )
  if (Array.isArray(prior?.found))
    state.found = [...new Set(prior.found.filter((id) => Number.isInteger(id) && poi[id]))]
  if (typeof prior?.sound === 'boolean') state.sound = prior.sound
  if (current && prior?.battleView) state.battleView = prior.battleView
  if (current && Number.isFinite(prior?.best) && prior.best > 0) state.best = prior.best
  if (Number.isFinite(prior?.carBest) && prior.carBest > 0) state.carBest = prior.carBest
} catch {
  storage = false
}
function save() {
  try {
    localStorage.setItem('east_routes_v3', JSON.stringify(state))
  } catch {
    storage = false
  }
}
let x = 0,
  z = -55,
  yaw = 0,
  view = 0,
  lookOffset = 0,
  v = 0,
  fuel = 1,
  riding = true,
  keys = {},
  pause = false,
  map = false,
  t = 0,
  toastTime = 0,
  nav = -1,
  race = -1,
  elapsed = 0,
  aim,
  orbit = 0,
  hold = 0,
  drag = null,
  ac,
  walkPhase = 0
const wrap = (a) => atan2(sin(a), cos(a)),
  dist = (o) => hypot(o.x - x, o.z - z),
  pad = (v) => String(v).padStart(2, '0')
function sound() {
  if (state.sound) return openAudio()
}
// Unlock the audio context inside a user gesture, before the server starts the film.
for (const id of ['joinNight', 'startNight']) $(id)?.addEventListener('click', sound)
function openAudio() {
  if (!window.AudioContext) return
  ac ??= new AudioContext()
  if (ac.state === 'suspended') ac.resume()
  return ac
}
function ping(win = false) {
  if (!ac || !state.sound) return
  ;(win ? [523, 659, 784, 1047] : [659, 880]).forEach((f, i) => {
    let o = ac.createOscillator(),
      g = ac.createGain(),
      start = ac.currentTime + 0.09 * i
    o.frequency.value = f
    o.connect(g)
    g.connect(ac.destination)
    g.gain.setValueAtTime(0.085, start)
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.41)
    o.start(start)
    o.stop(start + 0.42)
  })
}
function actionSound(kind) {
  if (!ac || !state.sound) return
  if (kind === 'hi') return ping()
  const block = kind === 'block'
  const hit = kind === 'hit'
  const o = ac.createOscillator(),
    g = ac.createGain(),
    start = ac.currentTime
  o.type = hit || block ? 'triangle' : 'sine'
  o.frequency.setValueAtTime(block ? 830 : hit ? 189 : 510, start)
  o.frequency.exponentialRampToValueAtTime(block ? 420 : hit ? 49 : 132, start + 0.105)
  o.connect(g)
  g.connect(ac.destination)
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(hit ? 0.23 : 0.034, start + 0.016)
  g.gain.exponentialRampToValueAtTime(0.0001, start + 0.148)
  o.start(start)
  o.stop(start + 0.16)
}
outdoorLife(roads, collision, roadHeight)
const street = createEncounters(npcs, {
  floorAt,
  roadHeight,
  collision,
  sound: actionSound,
  opponents: () => team?.opponents(),
  bodies: () => team?.bodies(),
  traffic: () => team?.car.traffic,
  ranged: () => isRanged(team?.match.loot.gear),
  punch: (target) => {
    const gear = team?.match.loot.gear
    const click =
      clickAim && clickAim.gear === gear && performance.now() - clickAim.time < maxShotAge
        ? clickAim
        : null
    clickAim = null
    if (gun(gear)) return
    const angles = isRanged(gear)
      ? click
        ? click.angles
        : shotAngles(cam, cursor, playerHere(), team.targets(), gear, !!keys.KeyZ)
      : undefined
    attackFx(
      [x, z, yaw],
      floorAt(x, z),
      team?.match.loot.gear,
      street.hero.hand,
      street.hero.action.move,
      angles,
    )
    team?.punch(target, angles, click)
  },
})
let centeredAim = false,
  shootingPointer,
  scopePointer
const mouseLook = () => centeredAim
const footwork = battleFootwork()
const battleView = viewSettings(state, save)
let shoulderSide = -1,
  cameraSide = -1,
  cameraReach,
  gunCamera = false
function swapShoulder() {
  shoulderSide *= -1
  toast(shoulderSide > 0 ? '左肩视角' : '右肩视角')
}
const armedFoot = () =>
  !!gun(team?.match.loot.gear) && !riding && !team.match.ghost && !team.match.throws.aiming
// A quick click during the previous item's follow-through must not be lost.
// Remember just one edge, scoped to this weapon and the original aim ray.
let trigger
function fireGun(clicked = false) {
  const now = performance.now()
  const gear = team?.match.loot.gear
  if (trigger && (trigger.gear !== gear || now >= trigger.until)) trigger = null
  if (
    !gun(gear) ||
    jump ||
    riding ||
    map ||
    pause ||
    team.showing ||
    team.match.paused ||
    team.match.ghost ||
    team.match.throws.aiming ||
    team.match.throws.action() ||
    street.hero.hp <= 0
  ) {
    trigger = null
    return
  }
  if (!clicked && !trigger && !(keys.KeyF && gun(gear).auto)) return
  const winding = street.hero.action?.kind === 'punch'
  if (street.locked && !winding) {
    trigger = null
    return
  }
  if (!team.readyToFire || winding || team.match.loot.switching) {
    if (clicked) {
      const limit = winding ? 520 : team.match.loot.switching ? 390 : 150
      trigger = {
        gear,
        time: now,
        until: now + limit,
        pose: [x, z, wrap(yaw), v, 0, indoorY],
        angles: shotAngles(
          cam,
          cursor,
          playerHere(),
          team.targets(),
          gear,
          !!keys.KeyZ,
          team.match.loot.heat,
        ),
      }
    }
    return
  }
  const click = trigger
  trigger = null
  const heat = team.match.loot.heat
  if (!team.match.loot.fire()) return
  const shooter = playerHere()
  const angles =
    click?.angles ?? shotAngles(cam, cursor, shooter, team.targets(), gear, !!keys.KeyZ, heat)
  const pose = click?.pose ?? [x, z, wrap(yaw), v, 0, indoorY]
  team.punch(undefined, angles, { time: click?.time ?? now, pose })
  attackFx(pose, feetY(), gear, 1, undefined, angles)
  team.match.field.gunshot(gear)
}
function playerHere() {
  return {
    x,
    z,
    y: flightHere()?.y ?? feetY(),
    jumping: !!jump,
    yaw,
    riding,
    level: indoorY,
    speed: footwork.side ? hypot(v, footwork.side) : v,
    car: !flightHere()?.air && (gt.active || !!team?.car.driver),
    slip: flightHere() ? 0 : (team?.car.driver?.pose[7] ?? gt.drive.slip),
  }
}
function toast(s) {
  $('toast').textContent = s
  $('toast').style.opacity = 1
  toastTime = t + 2.8
}
const marker = group(),
  gold = new T.MeshBasicMaterial({ color: 0xffb617 }),
  lite = new T.MeshBasicMaterial({ color: 0xfff3b5 })
for (let i = 0; i < 2; i++)
  mesh(
    new T.RingGeometry(3.2 + i * 0.36, 3.45 + i * 0.36, 72),
    i ? lite : gold,
    0,
    0.095,
    0,
    1,
    1,
    1,
    0,
    -pi / 2,
    0,
    marker,
  )
mesh(
  new T.CylinderGeometry(3.72, 3.72, 0.65, 64, 1, true),
  new T.MeshBasicMaterial({
    color: 0xffd344,
    transparent: true,
    opacity: 0.21,
    side: T.DoubleSide,
    depthWrite: false,
  }),
  0,
  0.39,
  0,
  1,
  1,
  1,
  0,
  0,
  0,
  marker,
)
const jewel = mesh(new T.OctahedronGeometry(1), gold, 0, 2.6, 0, 0.72, 1, 0.72, 0, 0, 0, marker)
mesh(new T.RingGeometry(0.8, 0.93, 32), lite, 0, 2.6, 0, 1, 1, 1, 0, 0, 0, jewel)
function updateRoute() {
  aim = race >= 0 ? route[race] : poi[nav]
  marker.visible = !!aim
  $('mission').hidden = $('tag').hidden = !aim
  $('count').textContent = state.found.length + ' / ' + poi.length
  if (!aim) return

  marker.position.set(aim.x, roadHeight(aim.x, aim.z), aim.z)
  if (race >= 0) {
    $('chapter').textContent =
      (gt.active ? '跑车计时赛　' : '环校计时赛　') + race + ' / ' + (route.length - 1)
    $('target').textContent = race === 0 ? '驶入光圈发车' : '下一个检查点'
    $('detail').textContent = '准备出发'
  } else {
    $('chapter').textContent = '地标导航'
    $('target').textContent = aim.name
    $('detail').textContent = '可在地图中取消导航'
  }
}
function check() {
  if (race >= 0) {
    if (race > 0) $('detail').textContent = elapsed.toFixed(2) + ' 秒　·　依次通过光圈'
    if (dist(aim) > 5) return
    race++
    ping(race === route.length)
    if (race === route.length) {
      const category = gt.active ? 'carBest' : 'best'
      const best = !state[category] || elapsed < state[category]
      if (best) {
        state[category] = elapsed
        save()
      }
      toast((best ? '个人新纪录　' : '完赛　') + elapsed.toFixed(2) + ' 秒')
      race = -1
    } else if (race === 1) toast('出发！')
    updateRoute()
    return
  }
  for (const o of poi) {
    if (dist(o) >= 4 && !(o === poi[0] && atLockers(x, z))) continue
    const discovered = !state.found.includes(o.id)
    const arrived = o.id === nav
    if (!discovered && !arrived) continue
    if (discovered) {
      state.found.push(o.id)
      save()
    }
    if (arrived) nav = -1
    const complete = discovered && state.found.length === poi.length
    ping(complete)
    toast(
      complete
        ? '全部 ' + poi.length + ' 个地标已打卡！'
        : (discovered ? '打卡成功 · ' : '抵达 · ') + o.name,
    )
    updateRoute()
  }
}
function collision(a, b, camH = 0, extra = 0, foot = indoorY, airY, upper = onDeck) {
  if (upper) {
    const wall = upperBlocked(a, b, extra)
    if (wall !== undefined) return wall
  }
  // Several balconies project over unwalkable strips at the edge of a road.
  // The ground mask still applies on the street and at closed worksites.
  if (
    !camH &&
    terrain(mu(a), mw(b)) < 46 &&
    !(foot && interiorAt(a, b, foot)?.f.i > 0) &&
    !(airY != null && airY > roadHeight(a, b) + 0.6)
  )
    return true
  const feet = airY ?? foot
  for (const o of nearbyBlocks(a, b)) {
    const rise = o.slope ? ((a - o.x) * o.c - (b - o.z) * o.s) * o.slope : 0
    const top = o.h + rise,
      base = o.base + rise
    if (
      camH
        ? top > camH && base < camH
        : base < feet + (airY == null ? 1.72 : 1.45) && (!o.h || top > feet + 0.04)
    ) {
      let dx = a - o.x,
        dz = b - o.z
      const X = dx * o.c - dz * o.s,
        Z = dx * o.s + dz * o.c,
        pad = 0.53 + extra
      if (
        abs(X) < o.w + pad &&
        abs(Z) < o.d + pad &&
        (!o.floors || interiorBlocked(o, X, Z, foot, camH, pad, airY))
      )
        return true
    }
  }
  if (!camH && !(airY != null && airY > roadHeight(a, b) + 5))
    for (const o of nearbyTrees(a, b))
      if ((o.x - a) ** 2 + (o.z - b) ** 2 < (0.8 + extra) ** 2) return true
  return false
}
// A camera probe can look across a railing to a different level. Exclude
// those samples from the longitudinal grade used by the rider and the lens.
function slopeBetween(a, b, dx, dz, upper) {
  const rise = roadHeight(a + dx, b + dz, upper) - roadHeight(a - dx, b - dz, upper)
  const run = 2 * hypot(dx, dz)
  return abs(rise) > run * 0.45 ? 0 : rise / run
}
function pitch(a, b, h, upper) {
  return -Math.atan(slopeBetween(a, b, 0.67 * sin(h), 0.67 * cos(h), upper))
}
let leaveBike = true
function mount(on, keepPeople = false, parked = null, showBike = true, boardingHeli = false) {
  if (on && rooftop(x, z, indoorY) && !boardingHeli) return toast('天台仅可登机')
  if (on && !rooftop(x, z, indoorY) && (interiorAt(x, z, indoorY, 1.01) || isEntry(x, z, 1.01))) {
    toast(
      interiorAt(x, z, indoorY, 1.01)
        ? '走到楼外再骑车'
        : schoolHeight(x, z, indoorY, 1.01)
          ? '走出筱园再骑车'
          : diningHeight(x, z, 1.01)
            ? '走出食堂再骑车'
            : '走下台阶再骑车',
    )
    return
  }
  jump = null
  landedAt = -1
  gt.leave(parked)
  leaveBike = showBike
  if (!on) {
    const side = collision(x + cos(yaw) * 1.38, z - sin(yaw) * 1.38) ? -1 : 1
    bike.position.set(
      x + side * cos(yaw) * 1.38,
      0.06 + roadHeight(x + side * cos(yaw) * 1.38, z - side * sin(yaw) * 1.38),
      z - side * sin(yaw) * 1.38,
    )
    bike.rotation.set(pitch(x, z, yaw), yaw, 0, 'YXZ')
    v = 0
  }
  riding = on
  if (street.hero.survival) {
    street.release()
    street.hero.action = null
    street.hero.dx = street.hero.dz = 0
  } else street.reset(keepPeople)
  keys.KeyF = false
  document.body.classList.toggle('walking', !on)
  rider.p.visible = on
  walker.p.visible = !on
  $('switch').textContent = on ? '下车' : '换乘'
  $('mode').textContent = on ? '小电驴' : '步行'
}
function vehicleSpot(form) {
  const roof = rooftop(x, z, indoorY)
  const spot = gt.near(x, z, indoorY) && (!roof || gt.parked?.y) ? gt.parked : { x, z, h: yaw }
  if (form !== HELI) return spot
  if (!roof && (indoorY || onDeck)) return
  return gt.sky.parking(spot, roof)
}
function vehicleError(form, spot) {
  if (gt.flight?.air) return '请先将直升机降落'
  if (team?.car.guest && chassis(form) !== chassis(gt.form)) return '请先让副驾下来再换乘'
  if (form === HELI) {
    if (spot) return
    return rooftop(x, z, indoorY)
      ? '本层附近没有安全停机位 · 请走到天台开阔处'
      : '附近没有安全停机位 · 请到室外开阔处'
  }
  if (indoorY || !gt.fits(spot.x, spot.z, spot.h)) return '车位不足 · 请到室外开阔路面召唤'
}
function summonGT(battle = false, form = 0, deploy = false) {
  if (team?.car.busy) return toast('请先从副驾下车')
  if (!battle && !team?.match.unrestricted && (race >= 0 || team?.match.active || team?.match.signed))
    return toast('比赛结束或取消报名后可以换车')
  if (street.hero.action?.kind === 'down') return
  if (gt.flight?.air) return toast('请先将直升机降落')
  if (gt.active && chassis(form) === chassis(gt.form)) {
    if (deploy) return gt.changeForm(form, v)
    if (gt.flight && team?.car.guest) return toast('请先让副驾下机')
    v = 0
    mount(true, true)
    tilt = 0.115
    toast('已换回小电驴')
    return
  }
  const spot = vehicleSpot(form)
  const reason = vehicleError(form, spot)
  if (reason) return toast(reason)
  x = spot.x
  z = spot.z
  lookOffset = 0
  yaw = view = spot.h
  v = orbit = hold = 0
  tilt = 0.012
  mount(true, true, null, true, form === HELI)
  indoorY = 0
  gt.enter(x, z, yaw, form, spot.y)
  rider.p.visible = bike.visible = false
  keys.ShiftLeft = keys.ShiftRight = false
  if (form === HELI) {
    keys = {}
    toast(
      matchMedia('(pointer: coarse)').matches
        ? '云雀 H2 · 按住上升起飞'
        : '云雀 H2 · 空格上升 · X 下降 · 松手悬停',
    )
    return
  }
  if (form) return toast('白鹭 X1 · ' + forms[form].title + '　1–4 变形 · V 下车')
  toast(battle ? '木棉 GT · 限速 18 m/s · V 下车' : '木棉 GT　·　转向时按住漂移，出弯小喷')
}
function bailOut(a, b, h, y) {
  x = a
  z = b
  view = yaw = h
  tilt = 0.115
  indoorY = orbit = lookOffset = 0
  onDeck = false
  keys = {}
  mount(false, true, null, false)
  bike.visible = false
  // Keep a clear fallback below the aircraft for drops over trees or water.
  let safe
  for (let r = 0; r <= 180 && !safe; r += 1.5) {
    for (let i = 0; i < 24; i++) {
      const angle = (i * pi) / 12
      const u = a + r * cos(angle),
        w = b + r * sin(angle)
      const level = rooftop(u, w)
      const floor = level || floorAt(u, w, 0)
      if (floor <= y + 0.02 && !collision(u, w, 0, 0, level)) {
        safe = { x: u, z: w, y: floor, level }
        break
      }
      if (!r) break
    }
  }
  if (!safe) return home()
  jump = { y, vy: 0, start: t, safe, drop: true }
  toast('已跳机 · 方向键控制落点')
}
$('flightStatus').onclick = () => {
  if (gt.flight?.air) press('KeyL')
}
function parkGT() {
  if (race >= 0) return toast('按 M 退出计时赛后可下车')
  const heli = gt.flight
  if (heli?.air) {
    if (!heli.pad) return toast('下方无法降落 · 请飞往开阔天台或草坪')
    keys = {}
    heli.landing = !heli.landing
    return toast(heli.landing ? '自动降落 · 再按一次取消' : '已取消自动降落')
  }
  const spot = gt.exitSpot(x, z, yaw)
  if (!spot) return toast('车门被挡住了 · 请移到开阔处')
  const parked = { x, z, h: yaw, y: spot.y }
  indoorY = spot.y || 0
  x = spot.x
  z = spot.z
  tilt = 0.115
  mount(false, true, parked)
  bike.visible = false
  toast(
    heli
      ? '已停放云雀 H2 · 按 V 选择直升机重新登机'
      : gt.form
        ? '已停放白鹭 X1 · 按 V 选择机甲重新登舱'
        : '已停车 · 按 V 选择跑车重新上车',
  )
}
let team, tableGame, flight
function nearTiles() {
  if (!map && !pause && !jump && !riding && !team?.match.active && !theatre.active && race < 0)
    return tableAt(samplePlayer())
}
const localTable = (kind) => kind === 'pool' || kind === 'estate'
function playTiles() {
  const kind = nearTiles()
  if (!kind || team?.car.busy) return
  if (team?.match.signed) return toast('请先取消比赛报名')
  if (!localTable(kind) && !team) return toast('好友牌桌请使用联机版')
  if (!localTable(kind) && !team.connected) return team.open()
  tableGame.open()
}
$('mjDoor').onclick = playTiles
const liftPanel = $('liftPanel')
function nearLift() {
  return (
    !map &&
    !pause &&
    !jump &&
    !riding &&
    !team?.match.active &&
    race < 0 &&
    (atLift(x, z, indoorY) || indoorLift(x, z, indoorY))
  )
}
function openLift() {
  if (!nearLift()) return
  keys = {}
  v = 0
  street.release()
  $('liftFloors').replaceChildren()
  const p = indoorLift(x, z, indoorY)
  const name = p?.name ?? '筱园 B 座'
  $('liftTitle').textContent = name + ' · 请选择楼层'
  liftPanel.setAttribute('aria-label', name + '电梯')
  for (let i = 0; i < (p?.levels.length ?? liftFloors); i++) {
    const button = document.createElement('button')
    const height = p?.levels[i] ?? lift.base + i * pitchY
    button.textContent = i + 1 + 'F'
    button.disabled = abs(indoorY - height) < 0.1
    button.onclick = () => {
      liftPanel.close()
      if (!nearLift() || indoorLift(x, z, indoorY) !== p) return
      indoorY = height
      stairCamera = null
      team?.syncPosition()
      toast('已到达' + name + ' · ' + (i + 1) + ' 楼')
    }
    $('liftFloors').append(button)
  }
  liftPanel.showModal()
}
$('liftCall').onclick = openLift
function sendToD504() {
  mount(false, true, null, false)
  x = d504Landing.x
  z = d504Landing.z
  indoorY = d504Landing.y
  yaw = view = d504Landing.a
  tilt = 0.12
  onDeck = false
  drag = mouseTap = stairCamera = null
  keys = {}
  lookOffset = orbit = hold = v = 0
  nav = -1
  updateRoute()
  team?.syncPosition()
  toast('被 superfish 的镭射眼击中！已传送至筱园 B 座 · D504')
}
const superfish = createSuperfish({ collision, isEntry, roadHeight, toast, teleport: sendToD504 })
function superfishAllowed() {
  return (
    !jump &&
    !indoorY &&
    !onDeck &&
    race < 0 &&
    !flightHere() &&
    !team?.car.busy &&
    !team?.car.guest &&
    !team?.match.active &&
    !team?.match.signed &&
    !team?.showing &&
    !theatre.active &&
    !isEntry(x, z)
  )
}
function home() {
  onDeck = false
  indoorY = 0
  x = 0
  z = -90
  lookOffset = 0
  yaw = view = 0
  tilt = 0.115
  angleIndex = 1
  hold = v = orbit = 0
  fuel = 1
  mount(true)
  gt.drive.charge = 1
  nav = race = -1
  updateRoute()
}
let tilt = 0,
  dragY = 0,
  stairHint = 0,
  turnTime = 0
const cruise = 17
function steering() {
  if (armedFoot() || walking.enabled()) return Number(!!keys.ArrowLeft) - Number(!!keys.ArrowRight)
  return Number(!!(keys.KeyA || keys.ArrowLeft)) - Number(!!(keys.KeyD || keys.ArrowRight))
}
// The floor hint is a route through stacked stairs and slabs. It must never
// follow the parabola, even when a jump rises above the next floor's midpoint.
function jumpCeiling(a, b, level) {
  if (rooftop(a, b, level)) return Infinity
  const inside = level && interiorAt(a, b, level)
  if (inside && !inside.outside && !inside.stairs) {
    const { f, x, z } = inside
    let cap = f.y + f.height - 0.16
    for (const beam of f.lintels ?? [])
      if (abs(x - beam.x) < beam.w + 0.53 && abs(z - beam.z) < beam.d + 0.53)
        cap = min(cap, f.y + beam.clearance - 0.1)
    return cap
  }
  if (level) return Infinity
  // headroom() eases the camera down several metres before an arcade.
  // Only its physical footprint can obstruct a jump from below.
  let cap = onDeck ? Infinity : tunnelCeiling(a, b)
  const y = feetY()
  for (const r of nearbyRoofs(a, b)) {
    if (r.y < y || r.y >= cap) continue
    const dx = a - r.x,
      dz = b - r.z
    if (abs(dx * r.c - dz * r.s) <= r.w && abs(dx * r.s + dz * r.c) <= r.d) cap = r.y
  }
  return cap
}
function takeOff() {
  if (
    jump ||
    riding ||
    street.locked ||
    keys.KeyF ||
    keys.KeyX ||
    street.hero.hp <= 0 ||
    team?.match.ghost ||
    team?.match.night ||
    team?.match.throws.aiming ||
    team?.match.throws.action()
  )
    return
  const y = floorAt(x, z)
  const room = jumpCeiling(x, z, indoorY) - y - 1.45
  if (room < 0.12) return
  jump = {
    y,
    vy: min(jumpSpeed, Math.sqrt(2 * gravity * room)),
    start: t,
    safe: { x, z, y, level: indoorY },
  }
}
function moveJump(dt, dx, dz, me) {
  const prev = jump.y
  jump.y += (jump.vy - (gravity * dt) / 2) * dt
  jump.vy -= gravity * dt
  if (jump.y > prev) {
    const cap = jumpCeiling(x, z, indoorY) - 1.45
    if (jump.y > cap) {
      jump.y = max(prev, cap)
      jump.vy = 0
    }
  }
  const high = max(prev, jump.y)
  // A lower neighbouring roof can intercept a fall. Never select an upper
  // slab just because the actor happens to be inside its XZ footprint.
  function surface(a, b) {
    const roof = rooftop(a, b)
    const level = roof && roof <= high + 0.02 ? roof : indoorHeight(a, b, indoorY)
    return { level, y: level || floorAt(a, b, 0) }
  }
  function move(a, b) {
    const { level, y } = surface(a, b)
    const feet = max(y, jump.y)
    if (
      (team?.match.night && team.match.horror.blockedExit(x, z, a, b, indoorY)) ||
      y > high + 0.04 ||
      feet + 1.45 > jumpCeiling(a, b, level) + 0.01 ||
      collision(a, b, 0, 0, level, feet) ||
      street.blocked(me, a, b) ||
      (!level && feet < y + 1.7 && (gt.occupied(a, b) || team?.car.blocked(x, z, a, b)))
    )
      return
    x = a
    z = b
    indoorY = level
  }
  if (dx) move(x + dx, z)
  if (dz) move(x, z + dz)
  const floor = surface(x, z)
  indoorY = floor.level
  // A short jump may end over a narrow rail, tree or other non-walkable
  // edge. Keep the most recent clear foothold, never a point inside it.
  if (
    !collision(x, z) &&
    (indoorY || !(gt.occupied(x, z) || team?.car.blocked(jump.safe.x, jump.safe.z, x, z)))
  )
    jump.safe = { x, z, y: floor.y, level: indoorY }
  // If a shoulder is still over the lip, land as the feet cross that lip.
  // Waiting for street level here would snap the actor back up a whole tower.
  if (jump.vy <= 0 && jump.y <= jump.safe.y) {
    ;({ x, z, level: indoorY } = jump.safe)
    jump = null
    landedAt = t
  }
}
function carefulWalking() {
  return (
    !riding &&
    isEntry(x, z) &&
    !(onBridge(x, z) && bridgeHeight(x, z) > 5.07) &&
    !(indoorY && inRoom(x, z, indoorY))
  )
}
// Keep the orbit independent of the direction of travel. Q/E is a temporary
// glance, so looking back while running must not reverse the controls.
function freeWalk() {
  return walking.enabled() && !riding && !gt.active && !team?.car.busy && !armedFoot()
}
function drive(dt) {
  const unlimited = team?.match.night && team.match.horror.evacuating
  const drain = team?.match.night && team.match.horror.exploring && !riding && !inRoom(x, z, indoorY, true)
    ? 0.045 : 0.15
  if (unlimited) fuel = 1
  // A touch boost button includes forward motion, so the other thumb
  // can steer. Keyboard Shift remains a modifier for W or Up.
  const along = keys.KeyW || keys.ArrowUp || keys.TouchBoost
  const back = keys.KeyS || keys.ArrowDown
  const steer = steering()
  const free = freeWalk()
  const across = free ? lateral(keys) : 0
  const axis = Number(!!along) - Number(!!back)
  const forward = free ? !!(axis || across) : along
  const reverse = !free && back
  const braking = keys.Space || (!free && along && back)
  if (free) {
    view = wrap(view - lookOffset + steer * 3.65 * controls.walk * dt) + lookOffset
    if (forward) yaw = wrap(view - lookOffset + atan2(across, axis))
  }
  if (jump) {
    // A rail cancels walking speed. Give either order of W + X a brief
    // launch window, then preserve momentum with limited steering.
    const boost = forward && fuel > 0.01 && (keys.ShiftLeft || keys.ShiftRight || keys.TouchBoost)
    const target = braking ? 0 : forward ? (boost ? 8.5 : 5) : reverse ? -3.3 : 0
    if (boost && !unlimited) fuel = max(0, fuel - drain * dt)
    const accel = (target ? 10 : 1.6) * dt
    if (target && t - jump.start < 0.12) v = target
    else v += clamp(target - v, -accel, accel)
    if (!free) yaw += steer * 1.95 * dt * (armedFoot() ? 1 : controls.walk)
    return steer
  }
  const careful = carefulWalking()
  const escapingStairs = unlimited && careful && inRoom(x, z, indoorY, true)
  const stairLimit = escapingStairs ? (keys.ShiftLeft || keys.ShiftRight || keys.TouchBoost ? 4.8 : 3.6) : 2.9
  if (armedFoot()) {
    ;({ v, fuel } = footwork.advance(keys, x, z, yaw, v, fuel, careful, dt))
    const zoom = keys.KeyZ ? gun(team.match.loot.gear).zoom : 1
    yaw += steer * dt * (keys.KeyZ ? 1.56 / zoom : 3.65)
    return steer
  }
  const wantsBoost =
    forward && !braking && !careful && (keys.ShiftLeft || keys.ShiftRight || keys.TouchBoost)
  const boost = wantsBoost && fuel > 0.01
  if (!unlimited) fuel = clamp(fuel + dt * (boost ? -drain : wantsBoost ? 0 : 0.19), 0, 1)
  let goal = 0
  if (!braking && forward) {
    if (!riding) goal = careful ? stairLimit : boost ? 8.5 : 5
    else {
      const incline = pitch(x, z, yaw)
      const grass = terrain(mu(x), mw(z)) < 152
      const top = grass ? (boost ? 14 : 9.5) : boost ? 24 : cruise
      goal = max(3, top + incline * 41)
      if (westHeight(x, z) > 0.02) {
        const trail = boost ? 11.5 : 8.5
        goal = clamp(trail + incline * 17, 4.5, trail + 1)
      }
    }
  } else if (!braking && reverse) goal = riding ? -5.8 : careful ? -2.1 : -3.3

  // A short steering tap is a lane correction. For a sustained turn,
  // shed some speed and tighten the turning radius without a sudden snap.
  turnTime = riding && steer && goal > 0 && v > 1 ? turnTime + dt : 0
  if (turnTime > 0.13)
    goal = min(goal, lerp(goal, boost ? 17 : 12.5, clamp((turnTime - 0.13) / 0.24, 0, 1)))
  if (riding) brake.color.setHex(braking || reverse ? 0xffed66 : 0xff3832)
  const stop = braking || v * goal < 0
  let rate = boost ? 24 : 19
  if (!riding) rate = stop ? 42 : 32
  else if (stop) rate = 55
  else if (goal === 0) rate = 16
  else if (abs(goal) < abs(v)) rate = 23
  v += clamp(goal - v, -rate * dt, rate * dt)
  if (riding && team?.match.active && !team.match.unrestricted) v = min(v, speedLimit.bike)
  if (careful) v = clamp(v, -2.1, stairLimit)
  const turnRate = riding ? lerp(2.66, 1.61, clamp(abs(v) / 24, 0, 1)) : 3.65
  if (!free) yaw += steer * turnRate * dt * (riding ? controls.bike : controls.walk)
  return steer
}
function followHeading(heading, dt) {
  const base = view - lookOffset
  lookOffset =
    !riding && gun(team?.match.loot.gear) ? 0 : sideView(keys, lookOffset, dt * controls.glance)
  const target = freeWalk() && !team?.match.ghost ? base : heading + (lookOffset ? 0 : orbit)
  view = base + wrap(target - base) * (1 - Math.exp(-9 * dt)) + lookOffset
}
function simulate(dt) {
  onDeck = upperLane(x, z, onDeck)
  t += dt
  if (team?.match.field.airborne) return
  if (team?.match.ghost) {
    const target = team.match.watching
    if (target) {
      const [a, b, h, , , level = 0] = target.pose
      indoorY = level
      x = a - sin(h) * 1.6
      z = b - cos(h) * 1.6
      yaw = h
      followHeading(h, dt)
      v = 0
      walker.p.position.set(
        x,
        (jumpHeight(target.pose) ?? floorAt(a, b, level)) + 0.6 + sin(t * 3) * 0.1,
        z,
      )
      walker.p.rotation.y = h
    }
    return
  }
  if (race > 0) elapsed += dt
  if (t > toastTime) $('toast').style.opacity = 0
  const driver = team?.car.driver
  const weapon = gun(team?.match.loot.gear)
  const firing = keys.KeyF && !weapon
  if (trigger || (keys.KeyF && weapon?.auto)) fireGun()
  const blocking = !jump && !riding && !team?.match.active && keys.KeyX
  const locked =
    (team?.match.night && street.hero.hp <= 0) || (!riding && (street.locked || firing || blocking))
  if (locked || (team?.car.busy && !driver)) v = 0
  if (locked || !armedFoot() || jump || team?.car.busy) footwork.reset()
  const steer = locked || gt.active || team?.car.busy ? 0 : drive(dt)
  const me = playerHere()
  const evade = armedFoot() ? lateral(keys) || peekSide(keys) : 0
  const hero = street.step(dt, me, firing, evade || steering(), blocking)
  yaw = me.yaw
  const strafe = footwork.side
  const dx = (sin(yaw) * v + cos(yaw) * strafe) * dt + hero.dx,
    dz = (cos(yaw) * v - sin(yaw) * strafe) * dt + hero.dz
  const prevX = x,
    prevZ = z
  function pass(a, b) {
    if (
      (team?.match.night && team.match.horror.blockedExit(x, z, a, b, indoorY)) ||
      (!riding &&
        (street.blocked(me, a, b) ||
          (!indoorY && (gt.occupied(a, b) || team?.car.blocked(x, z, a, b))))) ||
      collision(a, b)
    )
      return false
    if (riding && isEntry(a, b, 0.83)) {
      if (t > stairHint) {
        const entrance = interiorAt(a, b, 0, 0.83)
        toast(
          entrance
            ? entrance.p.name + ' · 按 V 下车步行'
            : (onBridge(a, b, 0.83)
                ? '天桥'
                : tunnelStep(a, b, 0.83)
                  ? '隧道'
                  : schoolHeight(a, b, 0, 0.83)
                    ? '筱园'
                    : diningHeight(a, b, 0.83)
                      ? b > W(1243)
                        ? '三饭'
                        : '一饭'
                      : standHeight(a, b, 0.83)
                        ? '看台'
                        : gymHeight(a, b, 0.83)
                          ? '体育馆'
                          : b > 4
                            ? '南门'
                            : '北门') + '台阶 · 按 V 下车步行',
        )
        stairHint = t + 4
      }
      return false
    }
    const nextHeight = indoorHeight(a, b, indoorY)
    if (
      (nextHeight || indoorY) &&
      abs((nextHeight || floorAt(a, b, 0)) - (indoorY || floorAt(x, z, 0))) > 0.24
    )
      return false
    indoorY = nextHeight
    return true
  }
  if (driver) {
    ;({ x, z, yaw, v } = team.car.follow(x, z, yaw, dt))
  } else if (gt.active) {
    const rough = terrain(mu(x), mw(z)) < 152 || westHeight(x, z) > 0.02
    ;({ x, z, yaw, v } = gt.move(
      x,
      z,
      yaw,
      v,
      dt,
      keys,
      steering(),
      rough,
      t,
      team?.match.active && !team.match.unrestricted ? speedLimit.car : Infinity,
    ))
  } else if (jump) {
    moveJump(dt, dx, dz, me)
  } else if (!riding && (dx || dz)) {
    ;[x, z] = walkSlide(x, z, dx, dz, pass, nearbyBlocks)
  } else {
    if (pass(x + dx, z)) x += dx
    if (pass(x, z + dz)) z += dz
  }
  onDeck = !flightHere() && upperLane(x, z, onDeck || !!driver?.pose[10])
  if (!jump && !driver && dt > 1e-8 && abs(v) > 1 && hypot(x - prevX, z - prevZ) < abs(v) * dt * 0.22)
    v *= 0.42
  if (!jump && !flightHere()?.air) {
    updateSouthDoors(x, z, dt)
    updateDiningDoors(x, z, dt, indoorY)
  }
  const stepSpeed = strafe && dt ? hypot(x - prevX, z - prevZ) / dt : v
  walkPhase += gaitRate(stepSpeed) * dt
  walker.p.position.set(x, feetY(), z)
  // This soft contact shadow belongs to the slab, not to the moving boots.
  const clearance = jump ? max(0, jump.y - floorAt(x, z)) : 0
  walker.shadow.position.y = 0.066 - clearance
  walker.shadow.material.opacity = max(0, 1 - clearance * 0.24)
  walker.shadow.visible = walker.shadow.material.opacity > 0
  // Move immediately for responsive dodging, but let the rig finish the turn.
  const turn = wrap(yaw - walker.p.rotation.y)
  walker.p.rotation.y = freeWalk() && !locked
    ? yaw - turn * Math.exp(-18 * dt)
    : yaw
  if (gt.active && !gt.flight) street.runOver(me, { x, z, y: roadHeight(x, z), yaw })
  me.x = x
  me.z = z
  me.y = flightHere()?.y ?? walker.p.position.y
  me.level = indoorY
  street.resolve(dt, me, drag === null && t >= hold && Math.abs(orbit) < 0.12)
  if (!riding)
    animatePerson(
      walker,
      walkPhase,
      stepSpeed,
      hero.action || team?.match.throws.action(),
      t,
      hero.ready,
      jump?.vy,
      t - landedAt,
      strafe,
    )
  if (riding && !gt.active && !driver) {
    bike.position.set(x, 0.06 + roadHeight(x, z), z)
    bike.rotation.set(
      pitch(x, z, yaw),
      yaw,
      lerp(bike.rotation.z, -steer * v * 0.016, 1 - Math.exp(-7 * dt)),
      'YXZ',
    )
    seatRider(bike, rider.p)
  }
  if (drag === null && hold < t) orbit *= Math.exp(-5 * dt)
  followHeading(yaw - (flightHere() ? 0 : gt.active ? gt.drive.slip : (driver?.pose[7] ?? 0)) * 0.78, dt)
  if (!jump && !team?.match.active && !team?.car.busy && !gt.flight?.air) check()
}
let stairCamera
let throwView = 0
let fallView = 0
let jumpView = 0
// Don't fill the WebGL queue with stale camera frames on a slow GPU.
// A blocked renderer can otherwise starve the driver's room heartbeats.
// Keep simulation, input and the HUD running while the last frame finishes.
const renderDaylight = daylightPass(gl)
let rideFrame
gl.domElement.addEventListener('webglcontextlost', () => {
  rideFrame = null
})
function drawCampus(ride, now) {
  const ctx = gl.getContext()
  if (rideFrame) {
    if (ride && ctx.clientWaitSync(rideFrame, 0, 0) === ctx.TIMEOUT_EXPIRED) return
    ctx.deleteSync(rideFrame)
    rideFrame = null
  }
  controls.rendered(now)
  if (controls.graphics.shading && controls.daylight && sky.visible && !team?.match.active) renderDaylight(scene, cam)
  else gl.render(scene, cam)
  team?.match.roomRendered()
  if (ride) rideFrame = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0)
}
function draw(now = performance.now(), dt = 1 / 60) {
  const close = street.hero.close
  const throwing = team?.match.throws.aiming
  throwView = lerp(throwView, throwing ? 1 : 0, 1 - Math.exp(-10 * dt))
  const inCar = gt.active || !!team?.car.driver
  const flight = flightHere()
  const liftY = gt.active ? gt.lift : team?.car.driver?.pose[11] ? team.car.cabin?.lift || 0 : 0
  const weapon = gun(team?.match.loot.gear)
  const armed = armedFoot()
  if (
    (mouseLook() || shootingPointer != null || scopePointer != null) &&
    (!armed || team.match.paused || team.showing || map || pause)
  )
    unlockAim()
  const shouldered = armed && !jump
  // Ease across the back rather than moving the reticle on a shoulder swap.
  cameraSide = shouldered
    ? lerp(cameraSide, peekSide(keys) || shoulderSide, 1 - Math.exp(-19 * dt))
    : shoulderSide
  const offset = shouldered ? cameraSide * (cam.aspect < 0.85 ? 0.19 : 0.31) : 0
  const shoulder = view + 1.06 * close - 0.25 * throwView
  const dx = sin(shoulder),
    dz = cos(shoulder),
    mobile = cam.aspect < 0.85,
    follow = inCar
      ? 6.52 + 1.12 * liftY + (mobile ? (innerWidth <= 370 ? 2.8 : 2.2) : 0) + abs(v) * 0.025
      : (riding ? 5.8 : shouldered ? 3.1 : 4.65) +
        (mobile ? (shouldered ? 1.02 : 1.9) : 0) +
        abs(v) * 0.068 -
        close * (mobile ? 2.87 : 1.65)
  const standY = standHeight(x, z)
  const entry = isEntry(x, z)
  let groundY = standY
    ? (standHeight(x - 0.13, z) + 2 * standY + standHeight(x + 0.13, z)) / 4
    : entry
      ? (floorAt(x, z - 0.14) + 2 * floorAt(x, z) + floorAt(x, z + 0.14)) / 4
      : floorAt(x, z)
  let slope = indoorY
    ? clamp(
        (floorAt(x + dx * 0.66, z + dz * 0.66) - floorAt(x - dx * 0.66, z - dz * 0.66)) * 0.49,
        -0.31,
        0.31,
      )
    : slopeBetween(x, z, dx * 3, dz * 3)
  // Smooth the eye, not the collision body. Adjacent stair flights can share
  // a plan coordinate but have different heights at the turn.
  if (jump) {
    groundY = jump.y
    slope = 0
  }
  const stairs = !jump && !riding && (indoorY || standY || entry)
  if (
    !stairs ||
    !stairCamera ||
    hypot(x - stairCamera.x, z - stairCamera.z) > 2 ||
    abs(stairCamera.y - groundY) > 1.2
  ) {
    stairCamera = stairs ? { x, z, y: groundY, slope, r: follow } : null
  }
  if (stairCamera) {
    const prev = stairCamera
    prev.x = x
    prev.z = z
    groundY = prev.y = lerp(prev.y, indoorY || groundY, 1 - Math.exp(-12 * dt))
    slope = prev.slope = lerp(prev.slope, slope, 1 - Math.exp(-6 * dt))
  }
  const climbing =
    standY && standY < 4.59
      ? max(-dx, 0) * 0.27
      : entry && !indoorY && z < 4
        ? max(dz, 0) * 0.21
        : max(-dz, 0) * southPitch(x, z)
  const fall = jump ? clamp((-jump.vy - 6) * 0.034, 0, 0.54) : 0
  fallView = lerp(fallView, fall, 1 - Math.exp(-10 * dt))
  jumpView = lerp(jumpView, jump ? 1 : 0, 1 - Math.exp(-12 * dt))
  const angle = clamp(0.18 - tilt - slope - (jump ? 0 : climbing) + fallView, -0.86, 0.86)
  const lensY = groundY + (inCar ? 1.18 + 1.05 * liftY : 1.59)
  // Trace the actual view slope. A fixed upward ray lets the following camera
  // fall behind the construction fence when the player looks up at a facade.
  const lift = 0.14 + Math.tan(angle)
  const atSchool = !rooftop(x, z, indoorY) && nearXiaoyuan(x, z)
  const inside = !rooftop(x, z, indoorY) && indoorY && interiorAt(x, z, indoorY)
  const eyeBase = jump || atSchool || inside || libraryEntry(x, z) ? groundY : standY + indoorY
  // Sweep the offset shoulder ray too, so the camera retracts against the
  // same wall as the crosshair instead of seeing through a corner.
  const eyeX = dx - dz * offset,
    eyeZ = dz + dx * offset
  let r = follow
  const walking = !riding && !flight && !inCar
  // A lens needs near-plane clearance, not the half-metre radius of a rider.
  const lensPad = clamp(cam.near * Math.hypot(1, cam.aspect) + 0.035, 0.14, 0.26) - 0.53
  for (let i = walking ? 0.18 : 0.5; !flight && i <= follow; i += walking ? 0.18 : 0.25) {
    const height = walking
      ? max(0.54, lensY + i * min(0.36, lift))
      : max(0.54, 1.48 + eyeBase + i * min(0.36, lift))
    const bx = x - eyeX * i,
      bz = z - eyeZ * i
    const floor = indoorHeight(bx, bz, indoorY)
    if (
      collision(bx, bz, height, walking ? lensPad : 0) ||
      (floor &&
        (height < floor + 0.29 ||
          (inside
            ? height > floor + inside.f.height - 0.4
            : atSchool
              ? height > floor + pitchY - 0.44
              : height > floor + 3.94 && (inDiningRoom(bx, bz) || abs(floor - indoorY) < 2))))
    ) {
      r = walking ? max(0, i - 0.19) : i - 0.35
      break
    }
  }
  // Retract immediately at walls but ease back out when a railing clears.
  if (stairCamera) r = stairCamera.r = min(r, lerp(stairCamera.r, r, 1 - Math.exp(-5 * dt)))
  if (shouldered || walking) {
    // Obstruction retracts immediately, but clearing a corner should not
    // pop the camera back out in one frame.
    if (cameraReach != null) r = min(r, lerp(cameraReach, r, 1 - Math.exp(-13 * dt)))
    cameraReach = r
  } else cameraReach = undefined
  let bx = x - eyeX * r,
    bz = z - eyeZ * r
  const behindY = lensY + r * lift
  // A sloping bridge can bring the trailing camera into a hanging sign.
  // Measure the clearance at the lens, not under the player's feet. Keep
  // stair flights free to pitch up and down inside their open slab voids.
  const rear = atSchool && locateSchool(bx, bz, indoorY)
  const ceiling = rooftop(x, z, indoorY)
    ? Infinity
    : min(
        inside && inside.f.eyeLimit ? inside.f.eyeLimit(inside.x, inside.z) : Infinity,
        libraryEntry(x, z) && z > 4 ? southCeiling : Infinity,
        rear && !rear.well && !rear.lecture && !jump ? rear.y + 2.13 : Infinity,
        inside
          ? min(indoorY, groundY) + inside.f.height - 0.46
          : indoorY
            ? min(indoorY, groundY) + (atSchool ? pitchY - 0.51 : 3.67)
            : Infinity,
        jump || (inside && (inside.f.i > 0 || inside.stairs))
          ? Infinity
          : min(headroom(bx, bz), headroom(x, z)),
        onDeck ? Infinity : tunnelCeiling(bx, bz),
        onDeck ? Infinity : tunnelCeiling(x, z),
      )
  const floorEye = floorAt(bx, bz) + 0.66
  const desired = max(behindY, floorEye)
  let eyeY = min(
    ceiling,
    stairCamera
      ? max(floorEye, lerp(stairCamera.eye ?? desired, desired, 1 - Math.exp(-15 * dt)))
      : desired,
  )
  if (stairCamera) stairCamera.eye = eyeY
  if (walking) {
    // Follow the actual view segment. In a tight landing, look down over
    // the shoulders instead of switching the avatar off.
    const pivot = min(ceiling, lensY)
    if (!shouldered) eyeY = min(ceiling, max(eyeY, pivot + 0.61 * clamp((2.2 - r) / 1.65, 0, 1)))
    const safe = clearReach(r, pivot, eyeY, (d, y) => collision(x - eyeX * d, z - eyeZ * d, y, lensPad))
    if (safe < r) {
      eyeY = lerp(pivot, eyeY, safe / r)
      r = cameraReach = safe
      bx = x - eyeX * r
      bz = z - eyeZ * r
    }
  }
  const tight = walking && !shouldered ? clamp((2.45 - r) / 1.55, 0, 1) : 0
  walker.p.visible = !riding && (r > 0.38 || eyeY > groundY + 1.98)
  rider.p.visible = riding && !inCar && r > 2.45
  bike.visible = !gt.parked && (riding ? rider.p.visible : leaveBike)
  if (gt.parked) gt.model.root.visible = true
  if (gt.active) gt.model.crew(gt.flight?.inside ? null : closet.id, team?.car.guest?.pose[6])
  gt.draw(
    v,
    dt,
    r,
    state.sound && document.hasFocus() && !team?.showing && !theatre.active ? ac : null,
    team?.car.driver?.pose,
    t,
    team?.car.flight,
    yaw,
  )
  cam.position.set(bx, eyeY, bz)
  const nearTarget = 0.59 * close
  const ahead = 4 * (1 - close) * (1 - tight * 0.91)
  // Leave room for the rear bumper and both exhausts above the touch controls.
  const battle = team?.match.active && !team.match.night && !team.match.ghost
  const chaseDrop = inCar
    ? (r + ahead) * (mobile ? (innerHeight < 660 ? 0.175 : 0.115) : 0.085)
    : r > 2.08
      ? (r + ahead) * max(battle ? (mobile ? 0.105 : 0.085) : 0, jumpView * clamp(0.66 / r, 0.12, 0.23))
      : 0
  cam.lookAt(
    x + sin(shoulder + 0.36 * throwView) * ahead + sin(yaw) * nearTarget,
    lerp(
      lerp(lensY + 0.14 * r - 4 * Math.tan(angle), groundY + 1.06, close) - chaseDrop,
      groundY + 1.19,
      tight,
    ),
    z + cos(shoulder + 0.36 * throwView) * ahead + cos(yaw) * nearTarget,
  )
  if (shouldered) cam.lookAt(x + dx * 16, groundY + 1.5 + 16 * Math.tan(tilt - 0.115), z + dz * 16)
  if (flight) chaseHelicopter(flight, x, z, view, tilt, mobile, gt.sky, dt)
  else if (team?.car.inside) {
    const glance = lookOffset ? lookOffset * 0.55 : orbit
    passengerView(
      cam,
      x,
      roadHeight(x, z),
      z,
      yaw,
      pitch(x, z, yaw),
      bankAt(roadHeight, x, z, yaw),
      glance,
      tilt,
    )
  }
  const scoped = armed && keys.KeyZ
  if (scoped) {
    walker.p.visible = false
    cam.position.set(x, groundY + 1.5, z)
    cam.lookAt(x + sin(yaw), groundY + 1.5 + Math.tan(tilt - 0.115), z + cos(yaw))
  }
  if (armed || gunCamera) {
    const base = battleView.settings.fightFov
    const target = armed ? (scoped ? aimedFov(weapon, base) : base) : 65
    const fov =
      armed && abs(target - cam.fov) > 0.04 ? lerp(cam.fov, target, 1 - Math.exp(-29 * dt)) : target
    if (fov !== cam.fov) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    gunCamera = !!armed
  }
  const aiming =
    !throwing &&
    isRanged(team?.match.loot.gear) &&
    !map &&
    !pause &&
    !team.match.paused &&
    !team.showing &&
    !team.match.ghost &&
    !riding
  $('reticle').hidden = !aiming
  $('reticle').classList.toggle('hipfire', !!aiming && !scoped && team.match.loot.gear === 'sniper')
  const scope = $('scope')
  scope.hidden = !scoped || !aiming
  const optic = scoped ? (weapon.zoom >= 2 ? 'tube' : weapon.pellets ? 'ring' : 'reflex') : ''
  if (scope.dataset.optic !== optic || (scoped && scope.dataset.zoom !== weapon.zoom + '×')) {
    scope.dataset.optic = optic
    scope.dataset.zoom = scoped ? weapon.zoom + '×' : ''
    $('reticle').dataset.optic = optic
  }
  const swapping = $('shoulderSwap')
  if (swapping.hidden === !!armed) {
    swapping.hidden = !armed
    for (const [key, dir] of [
      ['KeyA', '左'],
      ['KeyD', '右'],
    ]) {
      document
        .querySelector('#mobile [data-key="' + key + '"]')
        .setAttribute('aria-label', armed ? '向' + dir + '横移' : '向' + dir + '转')
    }
  }
  $('zoom').hidden = !armed
  const heat = weapon ? team.match.loot.heat : 0
  $('reticle').style.scale = heat > 0.04 ? String(1 + heat * 0.19) : ''
  sky.position.copy(cam.position)
  placeSun(x, z)
  illuminate(roomLight, occupiedFloor(inside, x, indoorY, z), x, groundY, z, team?.match.night)
  jewel.position.y = 2.48 + 0.25 * sin(t * 3)
  jewel.rotation.y = t * 1.9
  cam.updateMatrixWorld()
  const interaction = street.draw(playerHere())
  showInteraction(interaction)
  if (team?.match.ghost) $('vitals').hidden = true
  sharpen(x, z)
  updateTiles(
    x,
    z,
    flight?.air && flight.y - flight.ground > 42,
    flight?.air ? 190 + min(135, (flight.y - flight.ground) * 2.5) : team?.match.active ? 190 : controls.graphics.range,
  )
  equipGloves(walker, team?.match.loot.gear === 'glove' && !throwing)
  equipThrowable(walker, throwing)
  const protectedPlayer = battle && street.hero.armor > 0
  equipArmor(walker, protectedPlayer && !riding)
  equipArmor(rider, protectedPlayer && riding)
  equipRifle(
    walker,
    !throwing && team?.match.loot.gear,
    heat,
    weapon ? team.match.loot.reloadProgress : 0,
  )
  petFollower.step(!riding && !team?.match.active ? closet.pet : 0, x, z, yaw, floorAt, dt)
  team?.draw(now, dt)
  // Read the actual moving cabin after the remote pose has been interpolated.
  // Both passengers and the driver sit in the same physical shoulder assembly.
  if (flight && (flight.inside || team?.car.inside)) {
    const model = gt.flight ? gt.model : team.car.cabin
    if (model?.form === HELI)
      inHelicopter(model, !!gt.flight, lookOffset ? lookOffset * 0.55 : orbit, tilt, flight, v)
    sky.position.copy(cam.position)
  } else if (team?.car.inside && team.car.driver?.pose[11] && team.car.cabin?.form) {
    const body = team.car.cabin.body
    body.updateWorldMatrix(true, false)
    passengerView(cam, 0, 0, 0, 0, 0, 0, lookOffset ? lookOffset * 0.55 : orbit, tilt)
    cam.applyMatrix4(body.matrixWorld)
    cam.updateMatrixWorld()
  }
  drawAttacks(now)
  if (team?.match.active) {
    marker.visible = false
    if (
      riding &&
      !team.match.ghost &&
      !team.match.night &&
      !(gt.active ? team.match.loot.car : team.match.loot.scooter)
    ) {
      mount(false, true, null, false)
      tilt = 0.115
      toast('油量耗尽 · 已下车')
    }
    if (team.match.night) team.match.horror.frame(dt)
    if (
      gt.active ||
      (!team.match.unrestricted && (team.match.night || !team.match.loot.scooter)) ||
      team.match.ghost
    )
      bike.visible = false
  }
  const airborne = team?.match.field.airborne
  if (team?.match.active && !team.match.night) team.match.field.draw(now, walker, view, dt)
  const density = scene.fog?.density
  if (airborne) {
    marker.visible = bike.visible = false
    sky.position.copy(cam.position)
    updateTiles(cam.position.x, cam.position.z, true, 340)
    if (density) scene.fog.density = 0.0029
  }
  if (flight?.air && density)
    scene.fog.density = density * clamp(1 - (flight.y - flight.ground) * 0.006, 0.6, 1)
  drawCampus(inCar && team?.connected, now)
  if ((airborne || flight?.air) && density) scene.fog.density = density
  // The library's south lobby is a second check-in for the same landmark.
  const nearSouth = !flight && aim === poi[0] && abs(x) < 11 && z >= southRear && z < 110
  const underRoof =
    indoorY > 0 && (interiorAt(x, z, indoorY) || nearXiaoyuan(x, z) || inDiningRoom(x, z))
  const sideWindow = team?.car.inside && abs(lookOffset || orbit) > 0.72
  $('tag').hidden =
    team?.match.active ||
    !aim ||
    nearSouth ||
    underRoof ||
    !!interaction.target ||
    close > 0.1 ||
    sideWindow
  if (!team?.match.active && aim && race < 0)
    $('detail').textContent = flight
      ? '直线航向 · 着陆后打卡'
      : nearSouth
        ? '南门一楼预约书柜也可打卡'
        : '可在地图中取消导航'
  if (!team?.match.active && aim && !nearSouth && !underRoof) {
    const path = pathToGoal()
    let prev = { x, z },
      total = 0
    for (let p of path) {
      total += hypot(p.x - prev.x, p.z - prev.z)
      prev = p
    }
    let turn = path.find((p) => dist(p) > 10) || aim
    let s = V(turn.x, roadHeight(turn.x, turn.z) + 4.25, turn.z).project(cam),
      a = wrap(atan2(turn.x - x, turn.z - z) - view)
    let hit = abs(a) < pi / 2 && s.x >= -0.8 && s.x <= 0.8 && s.z < 1
    const compact = inCar && mobile
    const margin = compact ? 21 : hit ? 18 : 12
    const limit = compact ? max(25, (184 / innerHeight) * 100) : 25
    $('tag').style.left =
      (hit ? clamp(50 + s.x * 50, margin, 100 - margin) : a > 0 ? margin : 100 - margin) + '%'
    $('tag').style.top = (hit ? clamp(50 - s.y * 50, limit, 67) : 49) + '%'
    $('arrow').style.transform = 'rotate(' + -a + 'rad)'
    $('dist').textContent = (turn === aim ? aim.name : '沿路') + ' ' + Math.round(total) + ' m'
  }
  const minutes = team?.match.night
    ? team.match.horror.minutes
    : (16 * 60 + 30 + Math.floor(t / 12)) % 1440
  $('time').textContent = pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
  $('speed').textContent = pad(Math.round(abs(v) * 3.6))
  $('fuel').style.width = 100 * fuel + '%'
  const table = nearTiles()
  const ticket = atTicket() && !team?.match.active && !team?.match.signed && race < 0
  $('nightTicket').hidden = !ticket || map || pause || theatre.active
  const liftHere = nearLift()
  $('liftCall').hidden = !liftHere || liftPanel.open
  if (!team?.match.active) {
    const action = ticket ? '报名' : table === 'pool' ? '桌球' : table === 'estate' ? '大富翁' : liftHere ? '乘梯' : '招呼'
    if ($('eLabel').textContent !== action) {
      $('eLabel').textContent = document.querySelector('[data-key="KeyR"]').textContent = action
    }
  }
  $('mjDoor').hidden = !table || (!team && !localTable(table))
  $('mjDoor').classList.toggle('pool-door', table === 'pool')
  if (table)
    $('mjDoor').textContent =
      table === 'pool'
        ? '⑧　R · 打桌球'
        : clubs[table]
          ? 'R · ' + clubs[table]
          : table === 'poker'
            ? '星河牌室 · R 德州扑克'
            : '竹影牌室 · R 打川麻'
  $('place').textContent =
    table === 'pool'
      ? '筱园桌球 · B、C 座庭院'
      : table
        ? '三饭三楼活动中心 · ' + (clubs[table] ?? (table === 'poker' ? '德州扑克室' : '麻将房'))
        : region()
  chart(false)
}
function chart(full) {
  const a = team?.match.field.focus
  renderChart(full, a?.x ?? x, a?.z ?? z, a?.yaw ?? view, a?.yaw ?? yaw, !!a)
}
function campusChart(c, full, x, z, schoolDetail, detail) {
  c.drawImage(miniCan, U(0), W(0), mwid * S, mhei * S)
  // Overhead galleries should connect the wings visually without closing the
  // lanes underneath on either the map or the navigation grid.
  c.fillStyle = full ? '#ac71558f' : '#3159566b'
  for (const r of roofs) {
    c.save()
    c.translate(r.x, r.z)
    c.rotate(-r.a)
    c.fillRect(-r.w, -r.d, 2 * r.w, 2 * r.d)
    c.restore()
  }
  c.fillStyle = full ? '#efbe67' : '#315956'
  diningMap(c)
  for (let o of blocks)
    if (o.h - o.base >= 7 && (!o.overhead || schoolDetail?.floor)) {
      c.save()
      c.translate(o.x, o.z)
      c.rotate(-o.a)
      c.fillStyle = full ? (mw(o.z) > 930 ? '#efbe67' : '#c27557') : '#315956'
      if (o.outline) {
        c.beginPath()
        o.outline(c)
        c.fill()
      } else c.fillRect(-o.w, -o.d, o.w * 2, o.d * 2)
      c.restore()
    }
  if (full || (x < U(785) && x > U(350) && z > W(448) && z < W(818))) schoolMap(c, schoolDetail, full)
  if (detail) interiorMap(c, detail)
}
// Store the exact displayed transform so a tap also works while the zone moves.
let chartFrame
const labelBuildings=buildingLabels($('chart'),blocks)
function renderChart(full, x, z, view, yaw, airborne, replay) {
  const height = replay ? replay.level : indoorY
  const el = replay?.canvas ?? (full ? $('chart') : $('mini'))
  const detail = !full && height > 0 && interiorAt(x, z, height)
  const schoolDetail = !detail && !full && height > 0 && locateSchool(x, z, height)
  if (!full) {
    // Narrow screens have no place label under the mini-map.
    const button = $('mapBtn')
    if (detail) {
      const title = indoorLabel(detail, true)
      if (button.dataset.floor !== title) button.dataset.floor = title
    } else if (schoolDetail) {
      const { w, floor, well, link } = schoolDetail
      const wing = link ? w.id + '–' + link.to.id : w.id + ' 座'
      const level = wing + ' · ' + (floor + 1) + (well ? '–' + (floor + 2) : '') + 'F'
      if (button.dataset.floor !== level) button.dataset.floor = level
    } else if (button.hasAttribute('data-floor')) {
      button.removeAttribute('data-floor')
    }
  }
  if (full) {
    if (!replay) { el.width = el.clientWidth * 2; el.height = el.clientHeight * 2 }
    chartFrame = team?.match.field.frame({ x, z }) || {
      x: U(610),
      z: W(775),
      width: mwid * S,
      height: mhei * S,
    }
  }
  const w = el.width,
    h = el.height,
    s = full
      ? min(w / chartFrame.width, h / chartFrame.height)
      : airborne
        ? 0.61
        : detail
          ? 5.7
          : schoolDetail
            ? 3.36
            : 1.44,
    c = el.getContext('2d')
  c.save()
  c.fillStyle = '#53795f'
  c.fillRect(0, 0, w, h)
  c.translate(w / 2, h / 2)
  c.scale(s, s)
  if (!full) c.rotate(view + pi)
  c.translate(full ? -chartFrame.x : -x, full ? -chartFrame.z : -z)
  campusChart(c, full, x, z, schoolDetail, detail)
  if (!detail && !full && !schoolDetail) entrancesMap(c, x, z)
  if (flightHere()) gt.sky.markPads(c)
  function dot(X, Z, r, color) {
    c.beginPath()
    c.arc(X, Z, r / s, 0, tau)
    c.fillStyle = color
    c.fill()
    c.strokeStyle = '#143a36'
    c.lineWidth = 2.8 / s
    c.stroke()
  }
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (aim && !team?.match.active && !schoolDetail && !detail) {
    c.beginPath()
    c.moveTo(x, z)
    for (let p of pathToGoal()) c.lineTo(p.x, p.z)
    c.strokeStyle = '#7c5014'
    c.lineWidth = 8 / s
    c.lineCap = 'round'
    c.stroke()
    c.strokeStyle = '#ffda37'
    c.lineWidth = 5 / s
    c.stroke()
  }
  const nightMap = !!replay || !!team?.match.night
  const reserved=[]
  if (full && !nightMap) {
    c.font = 'bold ' + 20 / s + 'px sans-serif'
    for (let [name, u, v, a] of [
      ['大学城中环东路', 470, 1015, -0.64],
      ['谷河', 377, 692, -0.67],
      ['西岸圆台', 242, 966, -0.3],
      ['筱园西路', 527, 731, -0.38],
      ['筱园 2 号', poolSpot.u, poolSpot.w - 34 / (s * S), 0],
      ['筱园东路', 908, 488, -1.23],
      ['中环路隧道', 441, 1117, 0.8],
      ['天桥', 664, 893, 0],
      ['中二横路', 679, 1220, -0.3],
      ['施工绕行', 533, 1311, -0.608],
    ]) {
      c.save()
      reserved.push({x:U(u)*s,z:W(v)*s,w:name.length*11,h:14+Math.abs(Math.sin(a))*name.length*10})
      c.translate(U(u), W(v))
      c.rotate(a)
      c.fillStyle = '#fff8da'
      c.lineWidth = 5 / s
      c.strokeStyle = '#34574e'
      c.strokeText(name, 0, 0)
      c.fillText(name, 0, 0)
      c.restore()
    }
  }
  for (let p of poi)
    if (!nightMap && (full || p !== aim)) {
      dot(
        p.x,
        p.z,
        full ? 10 : 6,
        p === aim ? '#ffd951' : state.found.includes(p.id) ? '#1bbc96' : '#fffdf0',
      )
      if (full) {
        let dx = [0, 65, -60, 0, -53, 0, 69, 66, -65, -56, 18, -25][p.id],
          dy = [30, -8, 29, -28, 28, 30, 33, 0, 10, 24, 30, -24][p.id]
        c.save()
        reserved.push({x:p.x*s+dx,z:p.z*s+dy,w:p.name.length*13,h:18},{x:p.x*s,z:p.z*s,w:12,h:12})
        c.translate(p.x + dx / s, p.z + dy / s)
        c.font = 'bold ' + min(43, 25 / s) + 'px sans-serif'
        c.strokeStyle = '#fff5df'
        c.lineWidth = 7 / s
        c.lineJoin = 'round'
        c.strokeText(p.name, 0, 0)
        c.fillStyle = '#0c372f'
        c.fillText(p.name, 0, 0)
        c.restore()
      }
    }
  if (full) {
    if (nightMap) {
      reserved.push({ x: x * s, z: z * s, w: 18, h: 18 })
      for (const p of replay?.targets ?? team.match.horror.storyTargets) {
        reserved.push(
          { x: p.x * s, z: p.z * s, w: 14, h: 14 },
          { x: p.x * s, z: p.z * s - 30, w: 6 + p.name.length * 12, h: 17 },
        )
      }
    }
    labelBuildings(c, chartFrame, s, reserved, nightMap)
  }
  if (aim && !team?.match.active && !schoolDetail && !detail) {
    let k = full ? 1 : min(1, 124 / max(0.01, dist(aim)))
    dot(x + (aim.x - x) * k, z + (aim.z - z) * k, 12, '#ffc529')
  }
  if (replay) {
    for (const p of replay.players) if(p.seat!==replay.id&&!p.ghost)
      dot(p.pose[0],p.pose[1],full?10:7,'#68ecce')
    markNight(c,s,full,replay.targets,x,z)
  } else team?.mark(c, s, full)
  if (team?.match.active && !team.match.night) {
    c.save()
    c.translate(x, z)
    c.scale(1 / s, 1 / s)
    c.beginPath()
    c.arc(0, 0, full ? 29 : 26, 0, tau)
    c.fillStyle = '#072738ce'
    c.fill()
    c.strokeStyle = '#6effeb'
    c.lineWidth = 4
    c.stroke()
    if (full) {
      c.font = 'bold 26px sans-serif'
      c.textAlign = 'center'
      c.lineWidth = 7
      c.strokeStyle = '#072738'
      c.strokeText('我', 0, -46)
      c.fillStyle = 'white'
      c.fillText('我', 0, -46)
    }
    c.restore()
  }
  c.translate(x, z)
  c.rotate(-yaw)
  c.scale(2.4 / s, 2.4 / s)
  c.beginPath()
  c.moveTo(0, 9)
  c.lineTo(-6, -6)
  c.lineTo(0, -4)
  c.lineTo(6, -6)
  c.closePath()
  c.fillStyle = '#f54e2c'
  c.lineWidth = 1.7
  c.strokeStyle = 'white'
  c.stroke()
  c.fill()
  c.restore()
  if (!full) {
    const a = view + pi
    c.fillStyle = '#0c302e'
    c.beginPath()
    let A = 210 + sin(a) * 182,
      B = 210 + cos(a) * -182
    c.arc(A, B, 23, 0, tau)
    c.fill()
    c.fillStyle = 'white'
    c.textAlign = 'center'
    c.font = 'bold 29px Arial'
    c.fillText('N', A, B + 10)
  } else {
    c.fillStyle = '#fffced'
    c.font = 'bold 26px sans-serif'
    c.fillText('↑ 北', 23, 45)
    const metres = [200, 100, 50, 20, 10].find((n) => n * s <= w * 0.28) ?? 10
    c.fillRect(24, h - 24, metres * s, 4)
    c.font = '20px Arial'
    c.fillText(metres + ' m', 24, h - 35)
  }
}

let mapSubject
const canTransfer = () => team?.match.unrestricted || (team?.match.directing && team.match.watching && !team.match.watching.down)
function showMap(on) {
  $('buildingHint').hidden=true
  if (on) {
    unlockAim()
    footwork.reset()
  }
  trigger = null
  if (on) team?.match.throws.cancel()
  street.release()
  if (!on && closet.open) closet.close()
  if (on) gt.silence()
  const opening = on && !map
  map = on
  if (on) $('reticle').hidden = $('scope').hidden = true
  keys = {}
  drag = null
  $('shade').hidden = !on
  if (!on) return
  mapSubject = team?.match.directing ? team.match.watching?.id : null
  const admin = canTransfer()
  const links = $('adminDestinations')
  if (links) {
    links.replaceChildren()
    links.hidden = !admin
    if (admin) links.textContent = mapSubject
      ? '转移观战对象 · ' + team.match.watching.name + '（' + (team.match.watching.seat + 1) + ' 号位）'
      : '管理模式 · 点击地图空地或选择目标转移'
    if (admin)
      for (const point of team.match.horror.destinations) {
        const button = document.createElement('button')
        button.textContent = '直达 · ' + point.name
        button.onclick = () => {
          if (!canTransfer() || team.match.paused || !map) return
          nightDestination(point)
        }
        links.append(button)
      }
  }
  exhibits.hidden = !!admin
  for (const id of ['scenery', 'visit', 'reset', 'south', 'race'])
    $(id).disabled =
      (!!team?.match.active && !(admin && id === 'scenery')) ||
      !!team?.car.busy ||
      (!!gt.flight?.air && (id !== 'reset' || !!team?.car.guest))
  resetVisitSearch()
  if (gt.flight || jump) $('race').disabled = true
  const helicopter = flightHere()
  $('flightOpen').disabled = $('dojoOpen').disabled = !!helicopter?.air
  $('shiftOpen').disabled = !!helicopter?.air || !!team?.match.active || race >= 0
  $('groundHelp').hidden = !!helicopter
  $('airHelp').hidden = !helicopter
  for (const b of document.querySelectorAll('[data-venue], #hangarOpen'))
    b.disabled =
      ((!!team?.match.active || !!team?.match.signed) && !(admin && b.dataset.venue)) ||
      !!team?.car.busy ||
      race >= 0 ||
      !!gt.flight?.air
  chart(true)
  $('list').replaceChildren()
  for (let p of poi) {
    let b = document.createElement('button'),
      done = state.found.includes(p.id)
    b.textContent = (done ? '✓ ' : '') + p.name
    b.className = (done ? 'done ' : '') + (p === aim ? 'sel' : '')
    b.onclick = () => select(p.id)
    $('list').append(b)
  }
  $('progress').textContent =
    '已打卡 ' +
    state.found.length +
    ' / ' +
    poi.length +
    (state.best ? '　·　最佳 ' + state.best.toFixed(2) + ' 秒' : '') +
    (state.carBest ? '　·　跑车最佳 ' + state.carBest.toFixed(2) + ' 秒' : '')
  $('race').textContent = gt.flight
    ? '换乘后可参加环校赛'
    : race >= 0
      ? '重新开始计时赛'
      : gt.active
        ? '跑车环校计时赛'
        : '环校计时赛'
  $('activeRoute').hidden = !aim || !!team?.match.active
  if (!$('activeRoute').hidden) {
    $('routeName').textContent = race >= 0 ? $('chapter').textContent : '前往 · ' + aim.name
    if (opening) $('aside').scrollTop = 0
  }
  $('stopRoute').textContent = race >= 0 ? '退出计时赛' : '取消导航'
  $('sound').textContent = '游戏音效　' + (state.sound ? '开' : '关')
  if (!storage) $('progress').textContent += '　本次进度无法保存'
}
function select(id) {
  if (team?.match.active) return showMap(false)
  race = -1
  nav = id
  updateRoute()
  showMap(false)
}
$('chart').onclick = (e) => {
  const el = $('chart'),
    s = min(el.clientWidth / chartFrame.width, el.clientHeight / chartFrame.height)
  let a = (e.offsetX - el.clientWidth / 2) / s + chartFrame.x,
    b = (e.offsetY - el.clientHeight / 2) / s + chartFrame.z
  if (map && team?.match.active && !team.match.night && !team.match.paused)
    return team.match.field.pin(a, b, s)
  if (canTransfer() && !team.match.paused && map) {
    const target = team.match.horror.destinations.find((p) => hypot(p.x - a, p.z - b) * s < 12)
    if (target) return nightDestination(target)
    for (let r = 0; r <= 24; r += 2) {
      for (let i = 0; i < (r ? 16 : 1); i++) {
        const tx = a + r * cos((i * pi) / 8),
          tz = b + r * sin((i * pi) / 8)
        if (tx < U(0) || tx > U(mwid) || tz < W(0) || tz > W(mhei)) continue
        if (!isEntry(tx, tz, 1) && !collision(tx, tz, 0, 0.3, 0))
          return transferTo(tx, tz, 0, yaw, 0.115)
      }
    }
    return toast('附近没有可落脚的空地，请选择道路或取景点')
  }
  const d = (o) => hypot(a - o.x, b - o.z)
  let p = [...poi].sort((u, v) => d(u) - d(v))[0]
  if (d(p) * s < 33) select(p.id)
}
$('race').onclick = () => {
  if (gt.flight) return toast('请换乘地面座驾再参赛')
  if (team?.match.signed) return toast('请先取消比赛报名')
  if (isEntry(x, z, 1.01)) home()
  race = 0
  elapsed = 0
  nav = -1
  if (gt.active) {
    gt.resetDrive()
    if (gt.form) gt.changeForm(1, 0, true)
    gt.drive.charge = 1
    v = 0
  } else mount(true)
  updateRoute()
  showMap(false)
}
$('stopRoute').onclick = () => select(-1)
$('reset').onclick = () => {
  home()
  showMap(false)
}
$('sound').onclick = () => {
  state.sound = !state.sound
  save()
  sound()
  ping()
  showMap(true)
}
for (let el of ['mission', 'stats', 'mapBtn']) $(el).onclick = () => showMap(true)
$('close').onclick = () => showMap(false)
function paused(b) {
  street.release()
  if (b) gt.silence()
  pause = b
  keys = {}
  drag = null
  $('pause').hidden = !b
}
$('unpause').onclick = () => paused(false)
let angleIndex = 0
const southClose = ['南门近景', 0, 106, pi, 0.18, false]
const surroundings = [
  ['公教楼西入口', 780, 422, 90, 0.3],
  ['公教楼内院', 814, 420, 90, 0.24],
  ['公教楼林荫道', 779, 490, 171, 0.116],
  ['公教楼东侧', 911, 455, -30, 0.13],
  ['行政会议中心', 706, 422, -90, 0.25],
  ['湖畔餐厅', 632, 538, 158, 0.19],
  ['谷河桥头', 616, 546, -52, 0.16],
  ['体育馆南侧', 722, 818, 166, 0.306],
  ['篮球场', 687, 710, -65, 0.17],
  ['游泳池', 598, 714, -30, 0.055],
  ['网球场', 805, 749, 0, 0.143],
  ['体育场入口', 794, 728, 90, 0.21],
  ['真草体育场', 880, 739, -109, 0.224],
  ['看台前排', 845, 708, 65, -0.038],
  ['逸仙道', 710, 289, 180, 0.116],
  ['湖边弯道', 771, 299, 72, 0.095],
  ['北门牌坊', 730, 214, 180, 0.244],
  ['校外看牌坊', 730, 177, 0, 0.235],
  ['教学区隧道口', ...tunnelPoint(-50, -3.05), 26.5, 0.17],
  ['隧道内', ...tunnelPoint(-12, -3.05), 45, 0.16],
  ['生活区引坡', ...tunnelPoint(54, -3.05), 27.5, 0.115],
  ['骑回教学区', ...tunnelPoint(72, 3.05), 209, 0.17],
  ['生活区岔口', 518, 1196, 66, 0.206],
  ['谷风路看一饭', 543, 1209, 86, 0.185],
  ['一饭门前', ...diningPoint(0, -15.3), 43, 0.256],
  ['一饭后巷', 563, 1194, 132, 0.145],
  ['一饭里面', ...diningPoint(11.36, 21.7), -137, 0.153],
  ['格致园南侧围挡', 526, 1201, -90, 0.19],
  ['明德园', 635, 1158, 177, 0.198],
  ['明德园 6 号', 468, 1063, 81, 0.178],
  ['门诊部', 529, 1027, 91, 0.23],
  ['格致园 3 号', 476, 1182, -47, 0.25],
  ['中二横路', 645, 1230, -150, 0.26],
  ['三饭北门路口', 687, 1218, -35, 0.173],
  ['三饭和四饭', ...thirdPoint(83.45, 35.48), 133.14, 0.313],
  ['生活区环岛', 728, 1362.5, -117, 0.191],
  ['环岛内步道', 697.4, 1371, -152, 0.142],
  ['至善园棕榈道', 718, 1362.7, 93, 0.157],
  ['至善园 6 号楼下', 742.85, 1355.2, 8, 0.108],
  ['至善园', 766, 1298, 176, 0.208],
  ['慎思园', 621, 1421, -147, 0.221],
  ['三饭西侧绕行', 587, 1253, 42, 0.16],
  ['林间步道', 543, 1133, -151, 0.173],
  ['天桥教学区入口', ...bridgePoint(0, 33.3), -67.38, 0.058],
  ['天桥上看明德园', ...bridgePoint(21), 22.62, 0.104],
  ['贝岗村大街西段', 595, 1245, -52, 0.163],
  ['至善园 10 号改造', 769, 1416, -43, 0.218],
  ['西运动场下坡', ...tunnelPoint(-158, -3), 0, 0.16],
  ['河畔地面路', 379.7, 943, 0, 0.181],
  ['生活区分流岛', ...tunnelPoint(194, -0.04), 224.5, 0.31],
  ...tunnelStairs.map(({ name, base, dir }) => [
    name,
    ...tunnelPoint(base + dir * 2.4, -11.03),
    dir === 1 ? 2 : 207.2,
    0.11,
  ]),
  ['天桥过街线', ...bridgePoint(24.5, -11), 24.9, 0.235],
  ['明德园侧下桥', ...bridgePoint(65 * S, -23.8), -67.38, 0.095],
  ['教学区门岗', 366, 1030, 45, 0.105],
  ['生活区门岗', 429.5, 1112.7, 214, 0.163],
  ['出坡右转掉头', ...tunnelPoint(159, -3), 34, 0.095],
  ['隧道顶横路', ...tunnelPoint(30, -16), 135, 0.12],
  ['西岸小桥', 351, 1022, -135, 0.141],
  ['西岸南坡', 241.5, 1006.8, -132, 0.195],
  ['西岸圆台', 238, 964, 68, 0.25],
  ['西岸山脊', 310, 938.4, 129, 0.127],
  ['谷河西岸水边', 343.8, 898.2, 101, 0.195],
  ['环岛进山', 234, 874, 5, 0.16],
  ['一饭外梯', ...diningPoint(-17.54, -2.11), 43, 0.239],
  ['一饭二楼', ...diningPoint(7.19, 26.4), -164, 0.178, 2],
  ['三楼五饭', ...diningPoint(20.69, 21.41), -141, 0.163, 3],
  ['五饭灯墙', ...diningPoint(...fromEast(40.18, -9)), 94.5, 0.183, 3],
  ['一饭弧形厅', ...diningPoint(41.6, 34.5), 23.75, 0.197, 2],
  ['一饭临街外梯', ...diningPoint(-17.54, 36.86), -137, 0.253],
  ['中二横路看一饭', 629, 1233, -163, 0.365],
  ['一饭路口', ...diningPoint(-18, -16.8), 76, 0.31],
  ['三饭东门', ...thirdPoint(56, -11.4), -85.35, 0.298],
  ['三饭主厅', ...thirdPoint(21.01, 20.7), -4, 0.21],
  ['三饭东侧楼梯', ...thirdStairView(0)],
  ['二楼四饭', ...thirdPoint(33.63, 21.34), -57, 0.154, 2],
  ['德州扑克室', ...thirdPoint(75.5, 19.55), -85.35, 0.1, 3],
  ['校园大富翁', ...thirdPoint(63.39, 9), 94.65, 0.14, 3],
  ['星湖议会', ...thirdPoint(74.21, 9), 94.65, 0.14, 3],
  ['三楼礼堂', ...thirdPoint(29.25, 24.14), -85.35, 0.1, 3],
  ['麻将房', ...thirdPoint(67.5, 19.96), -85.35, -0.055, 3],
  ['三楼活动中心', ...thirdPoint(42, 17.6), -85.35, 0.19, 3],
  ['三饭弧形厅', ...thirdPoint(93.6, 7.81), 4.65, 0.183],
  ['三饭西侧楼梯', ...thirdStairView(1)],
  ['中二横路看三饭', ...thirdPoint(-13.3, 31.62), 23, 0.328],
  ['环岛看三饭', ...thirdPoint(119, 12), -168, 0.371],
  ['三饭东廊', ...thirdPoint(66.7, 0.03), -17, 0.26],
  ['三饭打饭窗口', ...thirdPoint(55.9, 27.58), -144, 0.191],
  ['三饭北侧楼梯', ...thirdStairView(2)],
]
const visits = [
  ['图书馆北门正面', 0, -90, 0, 0.115, true],
  ['图书馆北门台阶', -7.34, -21, 0, 0.26, false],
  ['台阶上看草坪', 7.4, -2.7, pi, -0.04, false],
  ['东侧下坡', 67.87, -8, 0, 0, true],
  ['南门全景', 0, 140, pi, 0.35, true],
  ['西侧上坡', -67.87, 98, pi, 0.04, true],
  southClose,
  ...surroundings.map(([name, u, w, yaw, tilt, floor = 1]) => [
    name,
    U(u),
    W(w),
    (yaw * pi) / 180,
    tilt,
    !standHeight(U(u), W(w)) &&
      !diningHeight(U(u), W(w)) &&
      !tunnelStep(U(u), W(w)) &&
      !onBridge(U(u), W(w)),
    floor,
  ]),
  ...schoolViews.map(([name, u, w, yaw, tilt, floor]) => [
    name,
    U(u),
    W(w),
    (yaw * pi) / 180,
    tilt,
    false,
    floor,
  ]),
  ['筱园桌球', U(poolSpot.u - 1.3), W(poolSpot.w - 2.1), 0.28, -0.26, false],
  ...interiorViews,
  ...meetups,
  ...lifeViews,
]
function nightLanding(point) {
  const { x, z, level, approach } = point
  if (!approach) return { x, z, heading: yaw }
  const { dx, dz } = approach
  for (const distance of [1.25, 1.1, 1.4, 1.55]) {
    for (const offset of [0, 0.25, -0.25, 0.5, -0.5]) {
      if (hypot(distance, offset) >= (approach.radius ?? Infinity)) continue
      const a = x + dx * distance - dz * offset
      const b = z + dz * distance + dx * offset
      if (abs(floorAt(a, b, level) - level) > 0.1 || collision(a, b, 0, 0.05, level, undefined, false)) continue
      return { x: a, z: b, heading: atan2(x - a, z - b) }
    }
  }
}
function nightDestination(point) {
  const landing = nightLanding(point)
  if (!landing) return toast('线索旁没有安全落脚点')
  transferTo(landing.x, landing.z, point.level, landing.heading, 0.115)
}
function transferTo(a, b, level, h, angle) {
  if (team?.match.directing) {
    if (!mapSubject || !map || mapSubject !== team.match.watching?.id) return toast('观战对象已变化，请重新打开地图')
    team.match.moveWatched(mapSubject,[a,b,level,Math.atan2(sin(h),cos(h)),angle])
    showMap(false)
  } else if (team?.match.unrestricted) nightTeleport(a,b,level,h,angle)
}
function nightTeleport(a, b, level, h, angle, retry = false) {
  mount(false, true, null, false)
  x = a
  z = b
  indoorY = level
  onDeck = upperLane(x, z)
  yaw = view = h
  tilt = angle
  lookOffset = orbit = v = 0
  keys = {}
  showMap(false)
  team.syncPosition()
  if (!retry) toast('管理模式 · 已转移')
}
function visit() {
  if (canTransfer()) {
    if (team.match.paused) return
    const [, a, b, h, angle, , floor = 1, height] = visits[angleIndex]
    const school = locateSchool(a, b)
    const level =
      interiorAt(a, b, height)?.y ??
      (school ? school.y + (floor - 1) * pitchY : diningHeight(a, b, 0, storey(floor - 1)))
    return transferTo(a, b, level || 0, h, angle)
  }
  if (gt.flight?.air || team?.match.active || team?.car.busy) return
  if (race >= 0) {
    toast('结束计时赛后可切换取景点')
    showMap(false)
    return
  }
  if (!riding) {
    x = 0
    z = -90
    mount(true)
  }
  const [n, A, B, h, Tilt, on, floor = 1, height] = visits[angleIndex]
  angleIndex = (angleIndex + 1) % visits.length
  x = A
  z = B
  onDeck = upperLane(x, z)
  const school = locateSchool(x, z)
  const inside = interiorAt(x, z, height)
  indoorY = inside
    ? inside.y
    : school
      ? school.y + (floor - 1) * pitchY
      : diningHeight(x, z, 0, storey(floor - 1))
  lookOffset = 0
  yaw = view = h
  tilt = Tilt
  orbit = v = 0
  keys = {}
  mount(on)
  const meeting = meetups.some(([label]) => label === n)
  if (!on) {
    if (meeting) {
      const bx = x + Math.cos(h) * 3.45,
        bz = z - Math.sin(h) * 3.45
      bike.position.set(bx, roadHeight(bx, bz) + 0.06, bz)
      hold = 0
      street.invite(playerHere())
    } else if (onBridge(x, z)) {
      const [u, w] = bridgePoint(3.1, 35.6)
      bike.position.set(U(u), 0.06, W(w))
    } else if (tunnelStep(x, z)) {
      const { base, dir } = tunnelStairs.find((p) => p.name === n)
      const [X, Z] = tunnelWorld(base - dir * 2.1, -6.99)
      bike.position.set(X, roadHeight(X, Z) + 0.06, Z)
    } else if (nearXiaoyuan(x, z)) {
      bike.position.set(U(541), 0.06, W(688))
    } else if (diningHeight(x, z)) {
      const [u, w] = z > W(1243) ? thirdPoint(50, -5.22) : diningPoint(-6, -6.7)
      bike.position.set(U(u), 0.06, W(w))
    } else if (standHeight(x, z)) bike.position.set(U(853), 0.06, W(700))
    else if (z > 80) bike.position.set(-11, 0.06, 98.9)
    else bike.position.set(-13, rise + 0.06, -20)
    bike.rotation.set(0, pi / 2, 0)
  }
  showMap(false)
  if (meeting) $('toast').style.opacity = 0
  else toast(n)
}
$('visit').onclick = visit
function southVisit() {
  if (race < 0) angleIndex = visits.indexOf(southClose)
  visit()
}
$('south').onclick = southVisit
const scenery = $('scenery')
// Keep the next-view button cycling in the same order while grouping the direct jumps on mobile.
const districts = {
  图书馆北门正面: '图书馆',
  公教楼西入口: '教学区',
  体育馆南侧: '运动区',
  逸仙道: '北门',
  教学区隧道口: '中环路隧道',
  生活区岔口: '生活区',
  天桥教学区入口: '跨路天桥',
  贝岗村大街西段: '施工绕行',
  西运动场下坡: '隧道两侧',
  天桥过街线: '天桥两侧',
  教学区门岗: '中环路门岗',
  西岸小桥: '谷河西岸',
  一饭外梯: '一饭三层',
  三饭东门: '三饭和四饭',
  筱园: '筱园 2 号 · 南学院楼',
  [interiorViews[0]?.[0]]: '楼内漫游',
  草坪互动: '人物互动',
  [lifeViews[0]?.[0]]: '校园日常',
}
let options
visits.forEach(([name], i) => {
  if (districts[name]) {
    options = document.createElement('optgroup')
    options.label = districts[name]
    if (name === interiorViews[0]?.[0]) scenery.insertBefore(options, scenery.querySelector('optgroup'))
    else if (name === lifeViews[0]?.[0]) scenery.querySelector('optgroup').after(options)
    else scenery.append(options)
  }
  options.append(new Option(name, String(i)))
})
const exhibits = document.createElement('optgroup')
exhibits.label = '推理夜展'
exhibits.append(new Option('图书馆 · 闭馆后', 'afterHours'))
exhibits.append(new Option('黄屋奇案 · 第二声', 'yellow'))
scenery.append(exhibits)
const resetVisitSearch = visitSearch(scenery)
scenery.onchange = () => {
  if (scenery.value === 'afterHours') {
    scenery.value = ''
    return openLibrary()
  }
  if (scenery.value === 'yellow') {
    scenery.value = ''
    if (map) showMap(false)
    return theatre.yellow.open()
  }
  if (scenery.value === '') return
  if (race < 0) angleIndex = Number(scenery.value)
  scenery.value = ''
  visit()
}
// The play runs on the same floor and shares its colliders and network poses.
// Park the ordinary ride in place so closing the ticket restores the trip.
function atTicket() {
  return !riding && !jump && theatre.atPanel(x, z, indoorY)
}
const theatre = createTheatre({
  atTicket,
  inRoom: () => !!team?.connected,
  wakeRoom: () => team?.syncPosition(),
  invite: __ROOMS__ ? () => team?.open() : null,
  canStart() {
    if (
      jump ||
      flight?.active ||
      gt.flight?.air ||
      team?.car.busy ||
      tableGame?.active ||
      closet.open ||
      team?.showing ||
      liftPanel.open
    )
      return false
    if (team?.match.active || team?.match.signed) return false
    if (race >= 0) {
      toast('计时赛结束后可看戏票')
      return false
    }
    return !pause && !map
  },
  release() {
    street.release()
    gt.silence()
    keys = {}
    drag = null
    mouseTap = null
    v = 0
  },
  blocked(a, b) {
    return collision(a, b, 0, -0.14, storey(2))
  },
  close() {
    keys = {}
    drag = null
    mouseTap = null
    marker.visible = !!aim
    simulate(0)
  },
})
const arena = createArena({
  canStart: () =>
    !jump &&
    !flight?.active &&
    !team?.car.busy &&
    !gt.flight?.air &&
    !theatre.active &&
    !tableGame?.active &&
    !closet.open &&
    race < 0 &&
    !team?.match.active &&
    !team?.match.signed,
  style: () => closet.id,
  unlock: sound,
  audio: () => (state.sound && document.hasFocus() ? ac : null),
  openFriends: (sport = '') => team?.open(sport),
  toast,
  release() {
    if (map) showMap(false)
    if (pause) paused(false)
    if ($('party').open) $('party').close()
    street.release()
    gt.silence()
    keys = {}
    drag = mouseTap = null
    lookOffset = 0
    v = 0
  },
})
const hangar = createHangar({
  sound: () => {
    sound()
    return state.sound ? ac : null
  },
  enter() {
    if (
      jump ||
      pause ||
      arena.active ||
      theatre.active ||
      tableGame?.active ||
      team?.showing ||
      closet.open ||
      liftPanel.open
    )
      return
    if (gt.flight?.air) return toast('请先将直升机降落')
    if (team?.car.busy || team?.match.active || team?.match.signed || race >= 0) {
      toast('请先结束比赛、离开副驾或取消报名')
      return
    }
    if (street.hero.action?.kind === 'down') return
    const back = map
    if (gt.active) gt.resetDrive()
    v = 0
    drag = mouseTap = null
    showMap(true)
    return { back, form: gt.active || gt.parked ? gt.form : isForm(state.egret) ? state.egret : 2 }
  },
  check(form) {
    if (team?.match.active || team?.match.signed || race >= 0 || team?.car.busy)
      return '请先结束活动或离开副驾'
    return vehicleError(form, vehicleSpot(form))
  },
  leave(back, form) {
    showMap(back)
    if (form === undefined) return
    if (isForm(form)) {
      state.egret = form
      save()
    }
    summonGT(false, form, true)
  },
})
$('hangarOpen').onclick = hangar.show
flight = createSkyRace({
  npcs,
  room: () => team,
  equipped: () => (gt.active && !gt.flight ? !!gt.form : undefined),
  allowed: () =>
    !jump &&
    !hangar.open &&
    !gt.flight?.air &&
    !arena.active &&
    !theatre.active &&
    !tableGame?.active &&
    !closet.open &&
    !team?.car.busy &&
    !team?.car.guest &&
    !team?.match.active &&
    !team?.match.signed &&
    race < 0,
  style: () => closet.id,
  unlock: sound,
  audio: () => (state.sound && document.hasFocus() ? ac : null),
  toast,
  release() {
    if (map) showMap(false)
    if (pause) paused(false)
    if ($('party').open) $('party').close()
    street.release()
    if (gt.active) gt.resetDrive()
    else gt.silence()
    keys = {}
    drag = mouseTap = null
    v = lookOffset = 0
    rider.p.visible = walker.p.visible = bike.visible = marker.visible = false
    if (gt.model) gt.model.root.visible = false
    roomLight.intensity = 0
    lightFloor(0, 0, 0, 0)
    arena.gate(false)
  },
  restore() {
    keys = {}
    drag = mouseTap = null
    marker.visible = !!aim
    if (gt.model) gt.model.root.visible = !!gt.parked || gt.active
    simulate(0)
  },
})
function goVenue(name) {
  if (canTransfer()) {
    angleIndex = visits.findIndex(([label]) => label === name)
    if (angleIndex >= 0) visit()
    return
  }
  if (
    flight.active ||
    gt.flight?.air ||
    team?.match.active ||
    team?.car.busy ||
    team?.match.signed ||
    race >= 0 ||
    tableGame?.active ||
    theatre.active
  )
    return toast('请先结束活动、离开副驾或取消报名')
  angleIndex = visits.findIndex(([label]) => label === name)
  visit()
  team?.syncPosition()
}
for (const button of document.querySelectorAll('[data-venue]'))
  button.onclick = () => goVenue(button.dataset.venue)
const picker = $('vehiclePicker')
function chooseVehicle(battle = false) {
  if (street.hero.action?.kind === 'down') return
  const roof = rooftop(x, z, indoorY)
  if (roof && battle) return toast('请到地面使用载具')
  if (!roof && (indoorY || isEntry(x, z, 1.01))) return toast('请先走到室外开阔处')
  keys = {}
  street.release()
  v = 0
  drag = mouseTap = null
  const parked = gt.near(x, z, indoorY)
  const egret = parked && isForm(gt.form) ? gt.form : isForm(state.egret) ? state.egret : 2
  $('vehicleHint').textContent = roof
    ? '天台仅限直升机 · 自动寻找附近空位'
    : battle
      ? '选择已拾取的载具'
      : '选择座驾 · Esc 取消'
  for (const b of picker.querySelectorAll('[data-ride]')) {
    const form = Number(b.dataset.ride)
    b.hidden = roof ? form !== HELI : battle && form > 0
    b.onclick = () => {
      picker.close()
      if (
        riding ||
        jump ||
        map ||
        pause ||
        team?.car.busy ||
        (!!team?.match.active && !team.match.unrestricted) !== battle ||
        team?.match.paused ||
        street.hero.action?.kind === 'down'
      )
        return
      if (
        battle &&
        (team.match.night ||
          team.match.ghost ||
          team.match.paused ||
          !(form === 0 ? team.match.loot.car : team.match.loot.scooter))
      )
        return
      if (form < 0) mount(true, true)
      else summonGT(battle, form === 2 ? egret : form)
    }
  }
  picker.showModal()
  const first = roof ? HELI : parked && !battle ? (isForm(gt.form) ? 2 : gt.form) : battle ? 0 : -1
  picker.querySelector('[data-ride="' + first + '"]').focus()
}
$('vehicleCancel').onclick = () => picker.close()
function press(k) {
  if (arena.active || shift.active) return
  if (k === 'Escape' && walking.enabled()) return walking.suspend('manual')
  if (k === 'Escape' && mouseLook()) return unlockAim()
  if (k === 'KeyN' && !gt.active && !team?.match.active) return openShift()
  if (team?.match.active) {
    if (k === 'Escape' || k === 'KeyV') team.match.throws.cancel()
    if (k === 'KeyP') return team.match.togglePause()
    if (team.match.paused || (k === 'Escape' && !map)) return
  }
  sound()
  if (pause) {
    paused(false)
    return
  }
  if (jump && !/^(Key[WASDQEMP]|Arrow(Up|Down|Left|Right)|Shift(Left|Right)|TouchBoost|Escape)$/.test(k))
    return
  if (k === 'KeyU' && !team?.match.active) return hangar.show()
  if (k === 'KeyM' || (map && k === 'Escape')) {
    showMap(!map)
    return
  }
  if (team?.match.field.airborne) return team.match.field.key(k)
  if (k === 'KeyT' && !team?.match.active) {
    const kind = !map && !gt.active && !indoorY && nearCourt(mu(x), mw(z))
    return kind ? arena.courts(kind) : toast('按 M 打开地图，先前往足球场或篮球场')
  }
  if (map) return
  if (team?.match.night && !team.match.unrestricted && (k === 'KeyV' || k === 'SummonGT'))
    return toast('恐怖逃亡仅限步行')
  if (k === 'KeyV' && team?.car.press()) return
  if (team?.car.busy) {
    if (k === 'KeyC') team.car.camera()
    if (k === 'Escape' || k === 'KeyP') paused(true)
    if (k === 'KeyQ' || k === 'KeyE') keys[k] = true
    return
  }
  if (!riding && (k === 'Space' || k === 'Jump')) return takeOff()
  if (k === 'KeyO' && !team?.match.active)
    return gt.flight?.air ? toast('请先将直升机降落') : flight.open()
  if (k === 'KeyB' && !team?.match.active) return arena.home()
  if (k === 'SummonHeli') return summonGT(false, HELI)
  if (k === 'SummonX1') return summonGT(false, 2)
  if (k === 'SummonGT') return summonGT()
  if (gt.active) {
    if (team?.match.active && !team.match.unrestricted && k === 'KeyV') {
      mount(false, true, null, false)
      tilt = 0.115
      return
    }
    if (gt.flight?.air && k === 'KeyV') return bailOut(x, z, yaw, gt.flight.y)
    if (k === 'KeyV' || (k === 'KeyL' && gt.flight?.air)) return parkGT()
    if (gt.flight) {
      if (k === 'KeyC' || k === 'FlyView') {
        gt.flight.inside = !gt.flight.inside
        orbit = lookOffset = 0
        tilt = 0.012
        return
      }
      if (k === 'Escape' || k === 'KeyP') return paused(true)
      keys[k] = true
      return
    }
    if (k === 'TouchBoost') k = 'TouchDrift'
    if ((!team?.match.active || team.match.unrestricted) && gt.form && /^(Digit|Numpad)[1-4]$/.test(k)) {
      if (race >= 0) return toast('环校计时赛锁定竞速形态')
      gt.changeForm(Number(k.at(-1)), v)
      return
    }
    if (!team?.match.active || team.match.unrestricted) gt.input(k, v)
  } else if (
    k === 'KeyV' &&
    !riding &&
    race < 0 &&
    (team?.match.unrestricted || (!team?.match.active && !team?.match.signed))
  )
    return chooseVehicle()
  if (k === 'Escape' || k === 'KeyP') paused(true)
  if (k === 'KeyQ' || k === 'KeyE') {
    keys[k] = true
    return
  }
  if (team?.match.active) {
    if (team.match.ghost || street.hero.hp <= 0) return
    if (team.match.night) {
      if (['KeyR', 'KeyF', 'KeyC', 'KeyB'].includes(k)) return team.match.horror.key(k)
    } else if (k === 'Digit3' || k === 'Digit4') return team.match.throws.begin(k)
    else if (
      team.match.throws.aiming &&
      ['KeyF', 'KeyZ', 'KeyB', 'KeyR', 'Digit1', 'Digit2'].includes(k)
    )
      return
    else if (k === 'Digit1' || k === 'Digit2') return team.match.loot.select(Number(k.at(-1)))
    else if (k === 'KeyR') return team.match.loot.take()
    else if (k === 'KeyT') return team.match.loot.reload()
    else if (k === 'KeyG' && armedFoot()) return swapShoulder()
    else if (k === 'KeyX' && armedFoot()) return toggleAim()
    else if (k === 'KeyF' && gun(team.match.loot.gear)) {
      keys.KeyF = true
      fireGun(true)
      return
    }
    if (k === 'KeyB') return team.match.loot.use()
    if (k === 'KeyV' && !riding && !team.match.night) {
      if (team.match.loot.car && team.match.loot.scooter) return chooseVehicle(true)
      if (team.match.loot.car) return summonGT(true)
      if (!team.match.loot.scooter) return toast('先拾取金色跑车或蓝色小电驴')
    }
  }
  if (k === 'KeyR' && nearLift()) return openLift()
  if (k === 'KeyR' && nearTiles()) return playTiles()
  if (k === 'KeyY') return theatre.yellow.open()
  if (k === 'KeyR' && atTicket()) return theatre.open()
  if (k === 'KeyF' || k === 'KeyC' || k === 'KeyR' || (k === 'KeyK' && !team?.match.active)) {
    if (riding) {
      toast(k === 'KeyR' ? '按 V 下车后可以和路人互动' : '按 V 下车后攻击')
      return
    }
    $('toast').style.opacity = 0
    street.input(k, keys)
  }
  if (k === 'KeyV') {
    const wasRiding = riding
    if (street.hero.action?.kind === 'down') return
    mount(!riding, true)
    if (riding !== wasRiding)
      toast(
        riding
          ? '骑上小电驴'
          : team?.match.active
            ? '步行中 · 空格跳跃 · R 拾取物资'
            : team?.connected
              ? '靠近好友即可交手 · 出拳 / 踢腿 / 格挡'
              : '步行中 · 空格跳跃 · 靠近路人互动',
      )
  }
  keys[k] = true
}
addEventListener('keydown', (e) => {
  if (bench.showing || $('gameIntro')?.open) return
  if (map && e.target.closest?.('#battleView') && (e.code.startsWith('Arrow') || e.code === 'Space'))
    return
  if (shift.active) return
  if (picker.open) {
    if (e.code === 'KeyV' && !e.repeat) picker.close()
    if (e.code === 'Space') e.preventDefault()
    return
  }
  if (hangar.open) return hangar.key(e)
  if (flight.active) return flight.key(e, true)
  if (liftPanel.open) return
  if (closet.open || tableGame?.active || e.metaKey || e.altKey || team?.showing) return
  if (
    e.ctrlKey &&
    !(
      gt.active &&
      !theatre.active &&
      !pause &&
      !map &&
      /^(ControlLeft|ControlRight|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|ShiftLeft|ShiftRight|Key[WASDX]|Space)$/.test(
        e.code,
      )
    )
  )
    return
  if (team?.match.night) {
    if (team.match.ending || team.match.horror.desk.active || team.match.horror.story.busy) return
    const guide = team.match.horror.guide
    if (e.code === 'KeyB' && !$('bagOpen').hidden && !map && !guide.open && !team.match.paused) {
      e.preventDefault()
      if (!e.repeat) team.match.horror.story.toggleBag()
      return
    }
    if (e.code === 'Tab' && !map && !team.match.paused) {
      e.preventDefault()
      if (!e.repeat) guide.toggle()
      return
    }
    if (guide.open) return
  }
  if (theatre.active) return theatre.key(e)
  if (e.code === 'KeyH' && e.shiftKey && !pause && !map && !arena.active) {
    e.preventDefault()
    if (!e.repeat) press('SummonHeli')
    return
  }
  if (e.code === 'KeyU' && e.shiftKey && !pause && !map && !arena.active) {
    e.preventDefault()
    if (!e.repeat) press('SummonX1')
    return
  }
  if (e.code === 'KeyG' && e.shiftKey && !pause && !map && !armedFoot()) {
    e.preventDefault()
    if (!e.repeat) press('SummonGT')
    return
  }
  if (e.code === 'KeyJ' && !e.repeat && team) {
    unlockAim()
    team.open()
    return
  }
  if (e.ctrlKey || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
  if (!e.repeat) press(e.code)
})
addEventListener('keyup', (e) => {
  if (flight.active) return flight.key(e, false)
  if (e.code === 'Digit3' || e.code === 'Digit4') team?.match.throws.release(e.code)
  keys[e.code] = false
  theatre.up(e.code)
})
function releaseForDialog() {
  street.release()
  keys = {}
  drag = mouseTap = null
}
const controls = setupControls(releaseForDialog, setGraphics)
function canWalkLook() {
  if (!controls.mouseWalk || riding || gt.active || team?.car.busy || map || pause ||
      bench.showing || hangar.open || picker.open || liftPanel.open || closet.open ||
      flight.active || arena.active || theatre.active || shift.active || tableGame?.active ||
      team?.showing || document.hidden || !document.hasFocus() || document.querySelector('dialog[open]')) return false
  const match = team?.match
  if (match?.active && (match.ending || match.paused || match.ghost || match.field.airborne ||
      match.throws.aiming || isRanged(match.loot.gear))) return false
  if (match?.night && (match.horror.guide.open || match.horror.desk.active || match.horror.story.busy))
    return false
  return !armedFoot() && !mouseLook()
}
const walking = walkLook(gl.domElement, canWalkLook, (dx, dy) => {
  const rate = 0.0025 * controls.mouse
  view = wrap(view - lookOffset - dx * rate) + lookOffset
  orbit = 0
  tilt = clamp(tilt - dy * rate * controls.vertical, -0.46, 1.02)
}, toast)
$('controlPanel').addEventListener('close', () => {
  if (!controls.mouseWalk) walking.reset()
})
setupBulletin(releaseForDialog)
if (__ROOMS__) setupFeedback(releaseForDialog)
addEventListener('blur', () => {
  walking.suspend('idle')
  unlockAim()
  footwork.reset()
  trigger = null
  if (flight.active) return flight.blur()
  team?.match.throws.cancel()
  gt.silence()
  if (theatre.active) return theatre.blur()
  street.release()
  keys = {}
  drag = mouseTap = null
})
touchShoulder(
  $('shoulderSwap'),
  () => keys,
  () => press('KeyG'),
)
for (let b of document.querySelectorAll('[data-key]')) {
  b.onpointerdown = (e) => {
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    press(b.dataset.key)
  }
  b.onlostpointercapture =
    b.onpointerup =
    b.onpointercancel =
      (e) => {
        keys[b.dataset.key] = false
        if (b.dataset.key === 'TouchBoost') keys.TouchDrift = false
      }
}
let mouseTap = null,
  clickAim = null
const cursor = new T.Vector2()
function centerSight() {
  cursor.set(0, 0)
  $('reticle').style.left = $('reticle').style.top = '50%'
  $('scope').style.setProperty('--x', '50%')
  $('scope').style.setProperty('--y', '50%')
}
function setMouseLook(active) {
  if (active === centeredAim && shootingPointer == null && scopePointer == null) return
  centeredAim = active
  document.body.classList.toggle('centerAim', active)
  if (active) {
    centerSight()
    toast('鼠标转向 · A / D 横移 · X 或 Esc 释放')
  }
  trigger = drag = mouseTap = null
  keys.KeyF = keys.KeyZ = false
  shootingPointer = scopePointer = null
}
function unlockAim() {
  walking.suspend()
  setMouseLook(false)
  if (document.pointerLockElement === gl.domElement) document.exitPointerLock()
}
function toggleAim() {
  if (mouseLook()) return unlockAim()
  setMouseLook(true)
  // Relative motion inside the viewport still works on browsers without
  // capture. Keep the mode local to this document and release it on blur.
  const limited = () => {
    if (mouseLook()) toast('窗口内转向 · 边缘可用方向键 · X 退出')
  }
  try {
    gl.domElement.requestPointerLock()?.catch(limited)
  } catch {
    limited()
  }
}
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement === gl.domElement) {
    if (!mouseLook() && !walking.locked()) document.exitPointerLock()
  } else setMouseLook(false)
})
function turnGun(dx, dy, touch = false) {
  if (map || pause || !armedFoot() || team.showing || team.match.paused) return
  const { lookGain, aimGain } = battleView.settings
  const rate = keys.KeyZ
    ? turnRate(gun(team.match.loot.gear).zoom, aimGain, touch)
    : turnRate(1, lookGain, touch)
  yaw = wrap(yaw - dx * rate)
  view = yaw
  orbit = 0
  tilt = clamp(tilt - dy * rate, -0.78, 1.1)
}
document.addEventListener('mousemove', (e) => {
  if (mouseLook() || scopePointer != null) turnGun(e.movementX, e.movementY)
})
function startScope(pointer) {
  // Translate a free pointer into a view direction before zooming. The
  // crosshair then stays centred while the right button is held.
  const [h, p] = scopeAngles(cam, cursor, playerHere(), team.targets(), view, tilt - 0.115)
  yaw = view = wrap(h)
  tilt = clamp(p + 0.115, -0.78, 1.1)
  orbit = 0
  centerSight()
  scopePointer = pointer
  keys.KeyZ = true
}
let wheelTime = -Infinity
gl.domElement.addEventListener(
  'wheel',
  (e) => {
    if (!armedFoot() || !e.deltaY || e.ctrlKey || map || pause || team.showing || team.match.paused)
      return
    e.preventDefault()
    if (e.timeStamp - wheelTime < 65) return
    wheelTime = e.timeStamp
    toast('视野 ' + battleView.wheel(Math.sign(e.deltaY)) + '° · M 调灵敏度')
  },
  { passive: false },
)
function moveCursor(e) {
  if (mouseLook() || scopePointer != null) return
  if (
    e.pointerType !== 'mouse' ||
    !isRanged(team?.match.loot.gear) ||
    map ||
    pause ||
    team.showing ||
    team.match.paused
  )
    return
  cursor.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
  const x = e.clientX + 'px',
    y = e.clientY + 'px'
  $('reticle').style.left = x
  $('reticle').style.top = y
  $('scope').style.setProperty('--x', x)
  $('scope').style.setProperty('--y', y)
}
window.addEventListener('pointermove', moveCursor)

gl.domElement.oncontextmenu = (e) => {
  if (gun(team?.match.loot.gear) || canWalkLook()) e.preventDefault()
}
gl.domElement.onpointerdown = (e) => {
  if (team?.match.paused) return
  if (theatre.active) return theatre.pointer(e)
  if (e.pointerType === 'mouse' && e.button === 2 && canWalkLook()) return walking.toggle()
  if (walking.enabled()) {
    if (e.button === 0 && !jump && canWalkLook()) {
      press('KeyF')
      keys.KeyF = false
    }
    return
  }
  if (e.button === 1 && armedFoot()) {
    e.preventDefault()
    return swapShoulder()
  }
  if (armedFoot() && e.pointerType !== 'mouse') centerSight()
  if (e.pointerType === 'mouse' && armedFoot() && !jump && [0, 2].includes(e.button)) {
    moveCursor(e)
    if (document.pointerLockElement !== gl.domElement) gl.domElement.setPointerCapture(e.pointerId)
    if (e.button === 2) {
      startScope(e.pointerId)
    } else {
      shootingPointer = e.pointerId
      press('KeyF')
    }
    return
  }
  mouseTap =
    e.pointerType === 'mouse' && e.button === 0 && !riding
      ? { x: e.clientX, y: e.clientY, id: e.pointerId }
      : null
  drag = e.clientX
  dragY = e.clientY
  gl.domElement.setPointerCapture(e.pointerId)
}
gl.domElement.onpointermove = (e) => {
  if (team?.match.paused) return
  if (theatre.active) return theatre.pointer(e)
  if (drag !== null) {
    if (armedFoot()) {
      turnGun(e.clientX - drag, e.clientY - dragY, true)
      drag = e.clientX
      dragY = e.clientY
      return
    }
    if (mouseTap && hypot(e.clientX - mouseTap.x, e.clientY - mouseTap.y) < 5) return
    mouseTap = null
    const dx = (e.clientX - drag) * 0.009 * controls.drag
    orbit = team?.car.inside || gt.flight?.inside ? clamp(orbit - dx, -1.48, 1.77) : wrap(orbit + dx)
    tilt = clamp(tilt + (e.clientY - dragY) * 0.004 * controls.drag * controls.vertical, -0.46, 1.02)
    dragY = e.clientY
    drag = e.clientX
    hold = t + controls.delay
  }
}
function releaseTrigger(e) {
  if (e.pointerId === shootingPointer && !(e.buttons & 1)) {
    shootingPointer = null
    keys.KeyF = false
  }
  if (e.pointerId === scopePointer && !(e.buttons & 2)) {
    scopePointer = null
    keys.KeyZ = false
  }
}
// A second mouse button emits mousedown/up but no second pointerdown.
gl.domElement.addEventListener('mousedown', (e) => {
  if (!gun(team?.match.loot.gear) || riding || jump || team.match.paused) return
  if (e.button === 0 && shootingPointer == null && scopePointer != null) {
    shootingPointer = scopePointer
    press('KeyF')
  }
  if (e.button === 2 && scopePointer == null && shootingPointer != null) {
    startScope(shootingPointer)
  }
})
gl.domElement.addEventListener('mouseup', (e) => {
  if (e.button === 0 && shootingPointer != null) {
    keys.KeyF = false
    shootingPointer = null
  }
  if (e.button === 2 && scopePointer != null) {
    keys.KeyZ = false
    scopePointer = null
  }
})
gl.domElement.addEventListener('pointermove', releaseTrigger)
gl.domElement.onpointerup = (e) => {
  releaseTrigger(e)
  if (team?.match.paused) return
  if (theatre.active) return theatre.pointer(e)
  if (
    mouseTap?.id === e.pointerId &&
    drag !== null &&
    !map &&
    !pause &&
    !team?.showing &&
    !riding &&
    !jump
  ) {
    if (isRanged(team?.match.loot.gear)) {
      moveCursor(e)
      clickAim = {
        gear: team.match.loot.gear,
        time: performance.now(),
        pose: [x, z, wrap(yaw), 0, 0, indoorY],
        angles: shotAngles(cam, cursor, playerHere(), team.targets(), team.match.loot.gear, !!keys.KeyZ),
      }
    }
    press('KeyF')
    keys.KeyF = false
  }
}
gl.domElement.onlostpointercapture = (e) => {
  releaseTrigger({ pointerId: e.pointerId, buttons: 0 })
  drag = null
  mouseTap = null
}
addEventListener('resize', () => {
  if (map) chart(true)
})
const bench = armory(sound)
const closedLibrary = afterHours({ gl, controls, sound: openAudio, soundEnabled: () => state.sound })
function openLibrary(spot) {
  if (closedLibrary.active) return
  if (team?.connected || team?.showing) return toast('闭馆后为单人场景，请先离开同游房间')
  if (team?.match.active || team?.match.signed || race >= 0 || flight.active || arena.active ||
      gt.active || gt.flight?.air || jump || theatre.active || shift.active || tableGame?.active ||
      closet.open || hangar.open || bench.showing || document.querySelector('dialog[open]'))
    return toast('请先结束当前活动或关闭面板')
  if (map) showMap(false)
  if (pause) paused(false)
  unlockAim()
  releaseTable()
  gt.silence()
  closedLibrary.start(spot)
}
home()
// A name is stable when collaborators add or reorder camera positions.
function linkedView() {
  const link = new URLSearchParams(location.hash.slice(1))
  const label = link.get('view')
  if (closedLibrary.active) closedLibrary.close()
  if (label === '闭馆后' || label === '图书馆闭馆后')
    return queueMicrotask(() => openLibrary(link.get('spot')))
  if (arena.active || flight.active || hangar.open) return
  if (label === '直升机') return hangar.show(HELI)
  if (label === '机甲' || label === '车库') return hangar.show()
  if (label === '道具战' || (label === '飞车' && link.get('mode') === 'items'))
    return flight.open(false, link.get('track') || undefined, true)
  if (label === '武器库' || label === '试射') {
    if (!team?.match.active) bench.open(label === '试射')
    return
  }
  if (label === '飞车') return flight.open(false, link.get('track') || undefined)
  if (label === '东校街道赛') return flight.open(false, 'campus')
  if (label === '谷河回旋') return flight.open(false, 'river')
  if (label === '风起谷河') return flight.open(false, 'wind')
  if (label === '云上东环') return flight.open(false, 'sky')
  if (label === '擂台') return arena.home()
  if (label === '桌球' || label === '筱园桌球') return goVenue('筱园桌球')
  if (label === '篮球' || label === '足球') return goVenue(label === '篮球' ? '篮球场' : '真草体育场')
  if (label === '第七排') return goVenue('三楼礼堂')
  if (label === '黄屋' || label === '黄屋奇案') return theatre.yellow.open()
  if (tableGame?.active || theatre.active) return
  const i = visits.findIndex(([name]) => name === label)
  if (i < 0 || race >= 0) return
  angleIndex = i
  visit()
}
addEventListener('hashchange', linkedView)
linkedView()
// Find a clear spot a few metres ahead and to the side of the other
// player. Honor the local collision mesh and never interrupt a timed run.
function meet(friend, roster, manual = false) {
  if (
    gt.flight?.air ||
    arena.active ||
    flight.active ||
    race >= 0 ||
    theatre.active ||
    team?.match.active ||
    team?.car.busy ||
    friend.playing
  )
    return false
  if (friend.driver) friend = roster.find((u) => u.id === friend.driver) ?? friend
  if (airborne(friend.pose) || jumpHeight(friend.pose) != null) return false
  if (theatre.nearFriend(friend.pose)) {
    // Don't copy a friend's pose behind a closed panel into street mode.
    angleIndex = visits.findIndex(([name]) => name === '三楼活动中心')
    if (angleIndex >= 0) visit()
    return true
  }
  const [a, b, h, , bikeMode, level = 0] = friend.pose
  const beforeDeck = onDeck
  if (bikeMode === 2) onDeck = !!friend.pose[10]
  // A deliberate on-foot rendezvous puts the visitor facing the friend.
  // Joining a link still leaves room to look around before coming closer.
  const faceFriend = manual && !bikeMode
  const byDoor = !!friend.trip && !friend.passenger && abs(friend.pose[3]) <= boardingSpeed
  const distances = byDoor
    ? [2.15, 2.75, 3.6, 5.5]
    : faceFriend
      ? [1.78, 2.2, 3.6, 5.5]
      : [3.6, 2.2, 5.5, 1.55]
  const offsets = byDoor ? [-pi / 2, pi / 2, -1.15, 1.15] : [0.6, -0.6, 1.5, -1.5, 0, 2.4, -2.4, pi]
  // Someone looking across a narrow aisle can have a clear path along it
  // even when every heading relative to their gaze points into furniture.
  const inside = !bikeMode && level && interiorAt(a, b, level)
  if (inside) {
    const axis = inside.p.a - h
    offsets.push(axis, axis + pi, axis + pi / 2, axis - pi / 2)
  }
  for (const distance of distances) {
    for (const offset of offsets) {
      const X = a + distance * sin(h + offset)
      const Z = b + distance * cos(h + offset)
      if (X < U(0) || X > U(mwid) || Z < W(0) || Z > W(mhei)) continue
      if (inside && !inside.outside && interiorAt(X, Z, level)?.f !== inside.f) continue
      if (collision(X, Z, 0, 0.2, level) || (bikeMode && isEntry(X, Z, 1.02))) continue
      if (abs(floorAt(X, Z, level) - floorAt(a, b, level)) > 1.25) continue
      if (roster.some(({ pose }) => hypot(pose[0] - X, pose[1] - Z) < 1.55)) continue
      let clear = true
      for (let t = 0.2; t < 1; t += 0.2) {
        if (collision(lerp(a, X, t), lerp(b, Z, t), 0, 0, level)) clear = false
      }
      if (!clear) continue
      x = X
      z = Z
      indoorY = indoorHeight(x, z, level)
      lookOffset = 0
      yaw = view = faceFriend || byDoor ? wrap(h + offset + pi) : h
      orbit = v = 0
      tilt = 0.12
      keys = {}
      mount(!!bikeMode && !byDoor, false, null, !byDoor)
      showMap(false)
      paused(false)
      return true
    }
  }
  onDeck = beforeDeck
  return false
}
function samplePlayer() {
  if (shift.online) return shift.pose()
  if (theatre.playing) return theatre.pose()
  const round = (n) => Math.round(n * 1000) / 1000
  const pose = [
    round(x),
    round(z),
    round(wrap(yaw)),
    pause || map || team?.car.driver ? 0 : round(v),
    gt.active ? 2 : riding && !team?.car.driver ? 1 : 0,
  ]
  if (gt.flight) {
    const f = gt.flight
    pose.push(
      0,
      closet.id,
      round(f.bank),
      round(f.rpm),
      round(f.pitch),
      0,
      HELI,
      round(f.y),
      Number(f.air),
    )
  } else if (gt.active) {
    pose.push(0, closet.id, round(gt.drive.slip), pause || map ? 0 : gt.effect(), round(gt.drive.steer))
    // The surface crossing and the tunnel can share exactly the same X/Z.
    if (gt.form) pose.push(Number(!!onDeck), gt.form)
    else if (onDeck) pose.push(1)
  }
  if (jump) {
    pose.push(round(indoorY), closet.id, closet.outfit, round(jump.y), round(jump.vy))
    if (jump.drop) pose.push(0)
  } else if (indoorY && !riding) pose.push(round(indoorY))
  return pose
}
function releaseTable() {
  street.release()
  keys = {}
  drag = mouseTap = null
  v = 0
}
function openShift() {
  if (
    jump ||
    race >= 0 ||
    gt.flight?.air ||
    arena.active ||
    flight.active ||
    theatre.active ||
    team?.match.active ||
    team?.car.busy ||
    tableGame?.active ||
    closet.open ||
    hangar.open ||
    team?.showing ||
    shift.active
  )
    return toast('请先结束当前活动')
  if (map) showMap(false)
  if (pause) paused(false)
  if (team?.connected) {
    team.open()
    $('roomMode').value = 'shift'
    $('roomMode').onchange()
    return
  }
  shift.start()
}
$('shiftOpen').onclick = openShift
const shiftCampus = {
  scene,
  lawnBlades,
  scenery: shiftScenery,
  streetLamps,
  decay: campusDecay(0.53),
  overview: { x: U(mwid / 2), z: W(mhei / 2), span: Math.max(mwid, mhei) * S },
  findPath,
  drawMap(c, full, { x, z }, hint) {
    const detail = !full && hint && interiorAt(x, z, hint)
    const school = !full && !detail && locateSchool(x, z, hint)
    campusChart(c, full, x, z, school, detail)
  },
  ground: (a, b, hint) => floorAt(a, b, hint, false),
  grass: (a, b) => terrain(mu(a), mw(b)) < 152 && !inRoom(a, b, 0),
  clear: (a, b, hint) => !collision(a, b, 0, -0.215, indoorHeight(a, b, hint) || 0, undefined, false),
  refresh(a, b, y, dt) {
    updateSouthDoors(a, b, dt)
    updateDiningDoors(a, b, dt, y)
    sharpen(a, b)
    updateTiles(a, b, false, 190, false, y)
  },
}
const shift = shiftGame({
  campus: shiftCampus,
  unlock: sound,
  openAudio,
  audio: () => (state.sound ? ac : null),
  release() {
    gt.silence()
    releaseTable()
    arena.gate(false)
  },
  team: () => team,
})
const tables = {
  pool: poolTable(() => team, releaseTable, sound),
  estate: estateTable(() => team, releaseTable),
}
tableGame = {
  get active() {
    return Object.values(tables).some((t) => t.active)
  },
  open() {
    tables[nearTiles()]?.open()
  },
  close() {
    for (const t of Object.values(tables)) if (t.active) t.close()
  },
}
if (__ROOMS__) {
  let saved
  const ghostMat = new T.MeshBasicMaterial({
    color: 0x88faff,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  })
  const parts = []
  walker.p.traverse((o) => {
    if (o.isMesh) parts.push([o, o.material])
  })
  tables.mahjong = mahjong(() => team, releaseTable)
  tables.poker = poker(() => team, releaseTable)
  tables.council = clubTable('council', () => team, releaseTable)
  team = multiplayer({
    flight,
    transport: {
      bailOut,
      gt,
      roadHeight,
      deck: () => onDeck,
      sound,
      allowed: () =>
        !flight.active &&
        !jump &&
        !indoorY &&
        race < 0 &&
        !arena.active &&
        !theatre.active &&
        !tableGame.active &&
        !team?.match.active &&
        !team?.match.signed &&
        (gt.active || (!map && !pause && !street.locked)),
      enter(a, b, h) {
        x = a
        z = b
        yaw = view = h
        indoorY = lookOffset = orbit = v = hold = 0
        tilt = 0.115
        keys = {}
        drag = mouseTap = null
        mount(true, true)
      },
      exit(spot, h) {
        gt.silence()
        x = spot.x
        z = spot.z
        onDeck = upperLane(x, z, spot.deck)
        yaw = view = h
        indoorY = spot.y || 0
        lookOffset = orbit = v = hold = 0
        keys = {}
        drag = mouseTap = null
        mount(false, true, null, false)
        if (map) showMap(true)
      },
    },
    duels: arena.link,
    canEnter: () =>
      !jump &&
      !flight.active &&
      !gt.flight &&
      !team?.car.busy &&
      !arena.active &&
      !tableGame.active &&
      !theatre.active &&
      race < 0,
    nightScene: {
      walker,
      cameraYaw: () => freeWalk() ? view : yaw + lookOffset,
      // Render just the scenery once. Never move the player or reuse the gameplay camera.
      capture(stop) {
        const eye = new T.PerspectiveCamera(51, 2.1, .08, 210)
        const a = stop?.x ?? x, b = stop?.z ?? z
        const level = stop ? floorAt(a, b, 0) : walker.p.position.y
        const angle = stop ? (b < 0 ? 0 : Math.PI) : yaw
        eye.position.set(a, level + 1.55, b)
        eye.lookAt(a - Math.sin(angle) * 8, level + 1.22, b - Math.cos(angle) * 8)
        const hidden = scene.children.filter(o => o.visible && !o.isLight && !shiftScenery.has(o))
        const out = document.createElement('canvas')
        out.width = 1260
        out.height = 600
        const g = out.getContext('2d')
        const image = gl.domElement
        try {
          for (const o of hidden) o.visible = false
          gl.render(scene, eye)
          const w = Math.min(image.width, image.height * 2.1)
          g.filter = team?.match.night ? 'brightness(1.65) saturate(.62)' : 'brightness(.36) saturate(.38)'
          g.drawImage(image, (image.width-w)/2, (image.height-w/2.1)/2, w, w/2.1, 0, 0, 1260, 600)
        } finally {
          for (const o of hidden) o.visible = true
        }
        return out
      },
      reunion(seat) {
        if(riding)mount(false,true,null,false)
        const offset=seat%2?-(seat+1)/2:seat/2
        const [u,w]=thirdPoint(67.5+offset*.86,19.96)
        x=U(u)
        z=W(w)
        indoorY=storey(2)
        onDeck=false
        yaw=view=(-85.35*pi)/180
        tilt=-.055
      },
      inRoom,
      nightZone,
      shift,
      carefulWalking,
      superfish,
      restartAt(point, seat) {
        jump = null
        if (!point) return this.reunion(seat)
        // Choose separate walkable positions around the device, facing it.
        const { x: a, z: b, level } = point
        const zone = nightZone(a, b, level)
        const floor = floorAt(a, b, level, false)
        const eye = { x: a, z: b, y: floor + 1.4 }
        const used = []
        for (let i = 0; i < 48; i++) {
          const angle = i * pi / 8, r = [1.65, 2.25, 1.1][Math.floor(i / 16)]
          const u = a + r * sin(angle), v = b + r * cos(angle)
          if (nightZone(u, v, level) !== zone || collision(u, v, 0, .05, level, undefined, false) ||
              abs(floorAt(u, v, level, false) - floor) > .1 ||
              !corridorClear({ collision }, eye, { x: u, z: v, y: eye.y }, level) ||
              used.some(p => hypot(p.x - u, p.z - v) < 1.12)) continue
          if (used.length === seat) return nightTeleport(u, v, level, atan2(a-u, b-v), .115, true)
          used.push({ x: u, z: v })
        }
        nightTeleport(a, b, level, yaw, .115, true)
      },
      transfer(a,b,level,h,angle) {
        jump = null
        nightTeleport(a,b,level,h,angle)
        toast('管理员已将你转移到新位置')
      },
      releaseVehicle() {
        if (gt.flight?.air || jump?.drop) nightTeleport(0, -90, 0, 0, 0.115)
        else if (riding) mount(false, true, null, false)
        if (picker.open) picker.close()
        if (map) showMap(false)
      },
      closeOverlays() {
        if (map) showMap(false)
        $('party').close()
      },
      release() {
        street.release()
        keys = {}
        v = 0
        drag = mouseTap = null
      },
      npcs,
      blocks,
      playing: () => !map && !document.hidden && !team.showing,
      audio: () => (state.sound ? ac : null),
    },
    enter(slot, night, seat = 0, air = false) {
      if (bench.showing) bench.close()
      clickAim = null
      centerSight()
      cameraSide = shoulderSide = -1
      cameraReach = undefined
      footwork.reset()
      saved = { x, z, yaw, riding, indoorY, onDeck, tilt, fuel, driving: gt.active, form: gt.form }
      $('mission').hidden = false
      document.body.classList.add('inMatch')
      document.body.classList.toggle('inBattle', !night)
      document.body.classList.toggle('nightWalk', night)
      $('party').close()
      paused(false)
      showMap(false)
      ;({ x, z } = poi[air ? 0 : slot])
      onDeck = false
      indoorY = orbit = v = 0
      lookOffset = 0
      yaw = view = atan2(-x, -90 - z)
      tilt = 0.115
      fuel = 1
      mount(false)
      street.setSurvival(true, night)
      if (night) {
        const offset = seat % 2 ? -(seat + 1) / 2 : seat / 2
        const [u, w] = thirdPoint(67.5 + offset * 0.86, 19.96)
        x = U(u)
        z = W(w)
        indoorY = storey(2)
        yaw = view = (-85.35 * pi) / 180
        $('eLabel').textContent = document.querySelector('[data-key="KeyR"]').textContent = '调查'
        $('attackLabel').textContent = document.querySelector('[data-key="KeyF"]').textContent = '手电'
        $('dodgeLabel').textContent = $('dodge').textContent = '拍照'
        return
      }
      $('eLabel').textContent = document.querySelector('[data-key="KeyR"]').textContent = '拾取'
      $('attackLabel').textContent = document.querySelector('[data-key="KeyF"]').textContent = '攻击'
      $('chapter').textContent = '校园大逃杀'
      $('target').textContent = '前往中央草坪'
      $('detail').textContent = 'R 拾取 · B 治疗 · V 换乘 · F 攻击'
      if (!air) toast('大逃杀开始 · 向中央草坪移动')
    },
    land(p) {
      if (map) showMap(false)
      x = p.x
      z = p.z
      yaw = view = p.yaw
      v = orbit = lookOffset = indoorY = 0
      keys = {}
      onDeck = false
      walker.p.visible = true
      walker.p.position.set(x, floorAt(x, z, 0), z)
      walker.p.rotation.y = yaw
    },
    spectral(on) {
      for (const [part, mat] of parts) part.material = on ? ghostMat : mat
      walker.shadow.visible = !on
      if (on) {
        jump = null
        if (riding) mount(false)
        street.reset()
        keys = {}
        v = 0
        $('target').textContent = '幽灵观战'
        $('detail').textContent = '点击观战栏切换幸存者'
      }
    },
    leave() {
      if (!saved) return
      footwork.reset()
      document.body.classList.remove('inMatch', 'nightWalk', 'inBattle')
      $('dodgeLabel').textContent = $('dodge').textContent = '闪避'
      street.setSurvival(false)
      $('eLabel').textContent = document.querySelector('[data-key="KeyR"]').textContent = '招呼'
      $('attackLabel').textContent = document.querySelector('[data-key="KeyF"]').textContent = '出拳'
      ;({ x, z, yaw, indoorY, onDeck, tilt, fuel } = saved)
      lookOffset = 0
      view = yaw
      v = orbit = 0
      keys = {}
      mount(saved.riding)
      if (saved.driving) gt.enter(x, z, yaw, saved.form)
      saved = null
      updateRoute()
      if (map) showMap(true)
    },
    models: { bike, brake },
    ground: { roadHeight, floorAt, pitch, collision },
    sample: () => {
      const pose = samplePlayer()
      if (jump) return pose
      if (pose[4] <= 1 && closet.outfit) return [...pose.slice(0, 5), pose[5] ?? 0, closet.id, closet.outfit]
      return closet.id && pose[4] !== 2 ? [...pose.slice(0, 5), pose[5] ?? 0, closet.id] : pose
    },
    hero: street.hero,
    canFight: () =>
      !flight.active &&
      !arena.active &&
      !tableGame.active &&
      (!riding || team?.match.active) &&
      !theatre.active &&
      race < 0 &&
      (team?.match.active || (!pause && !map && !document.hidden)),
    current: playerHere,
    receive: (pose, gear, form, angles, past) =>
      street.receive(playerHere(), pose, gear, form, angles, past),
    confirmed: (id, result) => street.confirmed(playerHere(), id, result),
    theatre,
    arrive: meet,
    toast,
    release() {
      unlockAim()
      footwork.reset()
      trigger = null
      street.release()
      gt.silence()
      keys = {}
      drag = null
      v = 0
    },
    refreshMap() {
      if (map) chart(true)
    },
  })
}
simulate(0)

function launchGame(id) {
  switch (id) {
    case 'night':
    case 'battle':
      team.open()
      $('roomMode').value = id
      return $('roomMode').onchange()
    case 'afterHours': return openLibrary()
    case 'shift': return openShift()
    case 'race': return flight.open(false, 'river', false)
    case 'items': return flight.open(false, undefined, true)
    case 'ring': return arena.home()
    case 'car': return hangar.show()
    case 'heli': return hangar.show(HELI)
    case 'practice': return bench.open(true)
    case 'seventh': return goVenue('三楼礼堂')
    case 'yellow': return theatre.yellow.open()
    case 'library': return goVenue('图书馆北门正面')
    default: return goVenue(id)
  }
}
const showIntro = setupIntro(launchGame)
$('introBtn').onclick = () => {
  if (team?.match.active || team?.match.signed || team?.car.busy || race >= 0 || gt.active ||
      gt.flight?.air || jump || arena.active || flight.active || theatre.active || shift.active || tableGame?.active)
    return toast('请先结束活动或离开载具')
  v = 0
  releaseForDialog()
  showIntro()
}

import { replayPlayer } from './replay/player.js'
if (typeof __REPLAY__ !== 'undefined' && __REPLAY__) {
  replayPlayer({renderChart,bike,brake,rider,walker,npcs,marker,updateTiles,placeSun,ground:{floorAt,roadHeight,pitch,collision}})
} else if (__SIMULATION_TEST__) {
  runScenarios()
} else {
  start()
}
// Keep 60 Hz collision steps even on a slow display. Cap a long
// interruption so resuming a suspended tab cannot launch the rider.
function advanceFrame(seconds) {
  for (let left = seconds; left > 1e-8; ) {
    const dt = min(left, 1 / 60)
    simulate(dt)
    left -= dt
  }
}
function start() {
  let last = performance.now()
  function frame(now) {
    const frameTime = clamp((now - last) / 1000, 0, 0.25)
    last = now
    team?.step(now)
    walking.sync()
    if (closedLibrary.active) {
      if (!gl.getContext().isContextLost()) {
        closedLibrary.frame(frameTime)
        controls.rendered(now)
      }
      requestAnimationFrame(frame)
      return
    }
    if (shift.active) {
      if (!gl.getContext().isContextLost()) shift.frame(frameTime)
      requestAnimationFrame(frame)
      return
    }
    if (hangar.open) {
      if (!gl.getContext().isContextLost()) hangar.draw(now, frameTime)
      requestAnimationFrame(frame)
      return
    }
    if (flight.active) {
      flight.frame(now, frameTime)
      requestAnimationFrame(frame)
      return
    }
    if (arena.active) {
      if (!gl.getContext().isContextLost()) arena.draw(now, frameTime)
      requestAnimationFrame(frame)
      return
    }
    arena.gate(
      !map &&
        !pause &&
        !jump &&
        !indoorY &&
        !gt.active &&
        !team?.car.busy &&
        !team?.showing &&
        !theatre.active &&
        !tableGame?.active &&
        race < 0 &&
        !team?.match.active &&
        !team?.match.signed
        ? nearCourt(mu(x), mw(z))
        : undefined,
    )
    if (team?.match.ending) {
      requestAnimationFrame(frame)
      return
    }
    if (map && team?.match.night && !team.match.paused) team.match.horror.frame(frameTime)
    if (tableGame?.active) {
      if (!team?.connected && !Object.values(tables).some((t) => t.active && t.online === false))
        tableGame.close()
      else if (tables.pool.active) tables.pool.frame(now)
      requestAnimationFrame(frame)
      return
    }
    if (
      !bench.showing &&
      !map &&
      !pause &&
      !liftPanel.open &&
      !team?.match.paused &&
      !gl.getContext().isContextLost()
    ) {
      if (theatre.active && !theatre.needsFrame(now)) {
        requestAnimationFrame(frame)
        return
      }
      if (theatre.yellow.active) {
        theatre.yellow.frame(frameTime)
      } else if (theatre.playing) {
        theatre.frame(frameTime)
        if (gt.model) gt.model.root.visible = false
        rider.p.visible = walker.p.visible = bike.visible = marker.visible = false
        sky.position.copy(cam.position)
        updateTiles(cam.position.x, cam.position.z)
        team?.draw(now, frameTime)
        gl.render(scene, cam)
      } else {
        superfish.step(frameTime, superfishAllowed(), x, z, yaw, team?.fishOwner)
        if (!theatre.active) advanceFrame(frameTime)
        draw(now, frameTime)
      }
    }
    requestAnimationFrame(frame)
  }
  frame(last)
}
