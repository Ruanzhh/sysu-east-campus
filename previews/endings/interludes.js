import { decayTexture } from '../../src/decayTexture.js'
import { stroll, retreatDistance, escapeDistance, runPhase } from './walk.js'
import * as T from 'three'
import {
  box,
  put,
  scene as room,
  entranceWall,
  light,
  tileFaces,
  last,
  chairs,
  r,
  paint,
} from '../opening/room.js'
import { table } from './tiles.js'
import { figure } from '../../src/nightFigures.js'
import { makeNPC, makePerson, animatePerson } from '../../src/people.js'
import { artifact } from '../../src/absence/evidence.js'
import { storyRoute } from '../../src/absence/story.js'
import { sceneSeconds as durations, reunionWindows } from '../../src/absence/chapters.js'
import { memory } from './memory.js'

const { sin, cos, PI } = Math
const smooth = (t, a, b) => T.MathUtils.smoothstep(t, a, b)
const dark = new T.MeshBasicMaterial({ color: 0x05050b })
const matte = (color) => new T.MeshBasicMaterial({ color })
// Retain the articulated outline only. No complexion, eyes or lantern beam.
function silhouette(kind) {
  const actor = figure(kind)
  actor.root.traverse((o) => {
    if (o.isLight || o === actor.lamp?.beam) o.visible = false
    if (o.isMesh && o.visible) o.material = dark
  })
  return actor
}
const still = (a, t) => {
  a.hips.position.y = 0.86 + 0.006 * sin(t * 2)
  a.body.rotation.set(0.02, 0, 0)
  a.sides.forEach(({ arm, fore, leg, knee, shoe }, i) => {
    arm.rotation.set(0.03, 0, i ? 0.09 : -0.09)
    fore.rotation.set(-0.18, 0, 0)
    leg.rotation.x = i ? 0.1 : -0.1
    knee.rotation.x = shoe.rotation.x = 0
  })
}
function lightPool(scene, x, y, z, color, power) {
  return put(scene, new T.PointLight(color, power, 9), x, y, z)
}
function mistMap() {
  return paint((g) => {
    const fog = g.createRadialGradient(256, 256, 0, 256, 256, 256)
    fog.addColorStop(0, 'white')
    fog.addColorStop(1, 'transparent')
    g.fillStyle = fog
    g.fillRect(0, 0, 512, 512)
  }).map
}
function exterior(id, live, dress, coach, view, street) {
  const seed = live?.seed ?? 1003
  const stop = storyRoute(seed)[4]
  const stage = new T.Scene()
  stage.background = new T.Color(0x142135)
  const hemi = new T.HemisphereLight(0xafceec, 0x675342, 1.2)
  stage.add(hemi)
  const rim = lightPool(stage, -1, 2, -1, 0xb3d9fb, 5)
  const fogMap = mistMap()
  const fog = Array.from({ length: 16 }, (_, i) => {
    const puff = put(
      stage,
      new T.Sprite(
        new T.SpriteMaterial({ map: fogMap, color: 0x648fa0, transparent: true, depthWrite: false }),
      ),
      0,
      (i % 5) * 0.58,
      -1 - (i % 4),
    )
    puff.scale.set(10, 2.5, 1)
    return puff
  })
  // Backlight the mist instead of resolving the figure's outline.
  const haze = new T.Sprite(
    new T.SpriteMaterial({ map: fogMap, color: 0x8aa6b8, transparent: true, depthWrite: false }),
  )
  haze.scale.set(9, 6, 1)
  haze.position.set(1, 1, -8)
  haze.visible = id === 5
  stage.add(haze)
  // A campus avenue for standalone previews and the distant crowd shot.
  const avenue = new T.Group()
  for (const item of street.children) {
    if (item === coach) break
    if (!item.isMesh) continue
    const copy = item.clone()
    if (copy.material.isMeshBasicMaterial) copy.material = matte(item.material.map ? 0x132832 : 0xffc37f)
    const { x, y, z } = copy.position
    // Leave the camera side of the track open; keep the gate plaza clear.
    if ((id === 6 && x < 0) || (id === 7 && Math.abs(x) < 7 && x !== 0 && z > -16)) continue
    if (Math.abs(x) === 6.2) {
      if (id === 5 && (x > 0 || z % 12 !== 2)) continue
      if (id === 6) continue
    }
    if (id === 5 && x === 3.74) continue
    if (Math.abs(x) === 10 && id !== 7) {
      copy.scale.y = 1.8
      copy.position.y = 5.4
      for (let floor = 1; floor <= 3; floor++) {
        box(avenue, 0x82786d, Math.sign(x) * 8.42, 3 * floor + 0.64, z, 0.35, 0.15, 7.98)
        for (let k = -3; k <= 3; k++)
          box(
            avenue,
            matte((floor + k) % 3 ? 0xf7c790 : 0x354055),
            Math.sign(x) * 8.44,
            3 * floor - 1,
            z + k,
            0.16,
            1.46,
            0.69,
          )
      }
    }
    if (id !== 7 && Math.abs(x) === 8.46) continue
    avenue.add(copy)
  }
  stage.add(avenue)
  // The last rush starts beyond the brick campus entrance.
  {
    const gate = new T.Group()
    stage.add(gate)
    gate.name = 'mistGate'
    gate.visible = id === 7
    gate.position.z = id === 5 ? 12 : -14
    if (id === 5) gate.rotation.y = PI
    const plaque = paint((g) => {
      g.fillStyle = '#272025'
      g.fillRect(0, 0, 512, 512)
      g.scale(1, 4)
      g.font = 'bold 72px serif'
      g.fillStyle = '#f3c28d'
      g.textAlign = 'center'
      g.fillText('中 山 大 学', 256, 90, 460)
    })
    for (const side of [-1, 1]) {
      box(gate, 0x863b31, side * 4.6, 2.56, 0, 1.08, 5.1, 1.02)
      box(gate, 0xc5ab8d, side * 4.6, 5.12, 0, 1.38, 0.22, 1.32)
      box(gate, 0x9c4b38, side * 7.5, 1, 0, 5, 2, 0.72)
      box(gate, 0xc9a98a, side * 7.5, 2, 0, 5, 0.12, 0.82)
    }
    box(gate, 0x813b32, 0, 4.38, 0, 9, 0.99, 0.78)
    box(gate, plaque, 0, 4.38, 0.41, 4.05, 0.94, 0.06)
    box(gate, 0x392930, 0, 4.98, 0, 10, 0.21, 1.12)
  }
  if (id !== 7) {
    const walk = id === 5
    const cast = walk ? (live?.cast?.length ? live.cast : [null, null, null]) : [live?.cast?.[0]]
    const party = cast.map((p, i) => {
      const a = p ? makePerson(i % 4) : makeNPC(i)
      dress(a, p)
      stage.add(a.p)
      return a
    })
    const shadows = (walk ? [0] : [0, 1, 2, 0]).map((kind) => {
      const a = silhouette(kind),
        ink = dark.clone()
      ink.transparent = true
      a.root.traverse((o) => {
        if (o.material === dark) o.material = ink
      })
      stage.add(a.root)
      return { a, ink }
    })
    const bulbs = avenue.children
      .filter((m) => m.material.isMeshBasicMaterial)
      .map((m) => ({ m, base: m.material.color.clone() }))
    const stain = new T.MeshBasicMaterial({
      map: decayTexture(false),
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    })
    for (let z = -36; z < 18; z += 6) {
      put(stage, new T.Mesh(new T.PlaneGeometry(7, 6), stain), 0, 0.012, z).rotation.x = -PI / 2
      for (const side of [-1, 1])
        put(stage, new T.Mesh(new T.PlaneGeometry(6, 6), stain), side * 8.29, 3, z).rotation.y =
          (-side * PI) / 2
    }
    if (!walk) {
      // Covered academic walkway with a continuous roof and repeating arches.
      box(stage, 0x544439, 5.7, 4.5, -5, 5.4, 0.35, 40)
      for (let z = -22; z < 14; z += 4) {
        box(stage, 0xb59078, 3.35, 2.2, z, 0.48, 4.4, 0.48)
        box(stage, 0xd4aa85, 3.35, 4.04, z, 0.76, 0.6, 0.76)
        box(stage, 0x854136, 3.35, 0.55, z, 0.7, 1.1, 0.7)
      }
    }
    stage.fog = new T.FogExp2(0x27364a, 0.04)
    const cold = new T.Color(0x301624)
    return (t) => {
      const decay = walk ? smooth(t, 9, 16) : 1
      const d = t - 8,
        freeze = smooth(t, 26.7, 27.6),
        recoil = smooth(t, 28.5, 29.25),
        retreat = smooth(t, 30.1, 33.8),
        z = walk ? d - 12 : Math.min(t - 29, -1.7) + 0.34 * recoil + retreatDistance(t)
      stage.background.setHex(0x223857).lerp(cold, decay)
      stage.fog.color.copy(stage.background)
      stage.fog.density = 0.015 + 0.026 * decay
      hemi.intensity = 1.42 - 0.86 * decay
      rim.position.z = z - 1
      rim.intensity = 4 - 2.5 * decay
      bulbs.forEach(({ m, base }) => {
        const u = t - 9.2 - (10 - m.position.z) * 0.24
        m.material.color
          .copy(base)
          .multiplyScalar(!walk || u > 0.65 ? 0.028 : u > 0 && sin(28 * u) < 0 ? 0.1 : 1)
      })
      stain.opacity = 0.53 * decay
      hemi.color.setHex(0xafceec).lerp(new T.Color(0xda7c82), decay)
      rim.color.setHex(0xb3d9fb).lerp(new T.Color(0xff4235), decay)
      fog.forEach((p, i) => {
        p.position.x = sin(i * 32 + t * 0.28) * 4
        p.position.z = z - (walk ? 7 : 3) - (i % 5)
        p.material.opacity = decay * (0.17 + 0.065 * sin(i + t))
      })
      haze.visible = true
      haze.position.set(walk ? -0.55 : 0, 1, z - (walk ? 7 : 9))
      haze.material.opacity = 0.58 * decay
      shadows.forEach(({ a, ink }, i) => {
        const start = walk ? 14.7 : 26 + i * 1.39
        const k = smooth(t, start, start + (walk ? 6.3 : 2.5))
        ink.opacity = k
        a.root.visible = k > 0
        a.root.position.set(
          walk ? -0.65 : [1.14, -2.85, -1.49, 3.15][i],
          -0.14,
          z - (walk ? 10.4 - 2.65 * k : 9 - 3 * k + (i % 2) * 2.5),
        )
        a.root.rotation.z = 0.08 * k
        a.pose(t + i, 0, 0)
        ink.color.copy(stage.fog.color).lerp(dark.color, Math.sqrt(k))
      })
      if (walk) {
        party.forEach((a, i) => {
          const row = Math.floor(i / 3)
          a.p.position.set(
            ((i % 3) - (Math.min(3, party.length - row * 3) - 1) / 2) * 0.91,
            0,
            z - row * 1.28 + 0.26 * sin(i * 2),
          )
          stroll(a, d, i)
        })
        view(stage, 5.6, 4.25, z - 17, 0, 1.88, z - 2, 44)
      } else {
        const hero = party[0],
          pan = smooth(t, 24, 34)
        const flinch = smooth(t, 28.3, 28.68) - smooth(t, 28.68, 29.7)
        const turn = smooth(t, 26.65, 27.75) - smooth(t, 32.2, 33.8)
        if (t < 27.3) stroll(hero, t - 24, 0)
        else if (t < 30.1) still(hero, t)
        else stroll(hero, retreatDistance(t), 0)
        hero.p.position.z = z
        hero.p.rotation.y = -2.24 * turn
        hero.p.position.x = -0.57 * recoil + 0.42 * retreat
        hero.head.rotation.y = -0.86 * turn + 0.77 * sin((t - 27) * 3.65) * freeze
        hero.head.rotation.x = -0.23 * flinch + 0.06 * sin(10 * t) * freeze
        hero.body.rotation.y = hero.head.rotation.y * 0.32
        hero.body.rotation.x -= 0.22 * turn + 0.22 * flinch
        hero.hips.position.y -= 0.11 * flinch
        hero.sides.forEach((side, i) => {
          side.arm.rotation.z = (i ? 1 : -1) * (0.1 + 0.33 * turn + 0.3 * flinch)
          side.arm.rotation.x -= turn * (i ? 0.66 : 0.38)
          side.fore.rotation.x -= turn * (i ? 1.22 : 0.85) + 0.28 * flinch
          if (t >= 27.3 && t < 30.1) side.leg.rotation.x += (i ? -0.52 : 0.34) * sin(PI * recoil)
        })
        view(stage, -7.9 + 0.5 * pan, 1.36 + 0.5 * pan, z + 3 + 5 * pan, 0, 1.5, z - 3, 45)
      }
    }
  }
  let captured = false,
    hasCampus = false
  let skyline
  const dusk = new T.Color(0x152030)
  const red = new T.Color(0x9c3236)
  const bus = coach.clone()
  const lights = []
  const runners = (live?.cast?.length ? live.cast : [null, null, null]).map((p, i) => {
    const a = p ? makePerson(i % 4) : makeNPC(i)
    dress(a, p)
    stage.add(a.p)
    return a
  })
  const crowd = []
  if (id === 7) {
    stage.add(bus)
    for (const o of bus.children) {
      if (o.isPointLight || (o.isMesh && o.material.color.getHex() === 0xff301b)) o.visible = false
    }
    box(bus, 0x121e2d, 0, 1.79, 3.26, 2.22, 1.02, 0.04)
    box(bus, 0x142330, 0, 0.41, 3.26, 2.35, 0.14, 0.08)
    for (const s of [-1, 1]) {
      box(bus, 0x22252a, s * 1.31, 1.79, 3.1, 0.17, 0.36, 0.15, 0.05)
      box(bus, 0x22252a, s * 1.21, 1.93, 3.1, 0.26, 0.04, 0.045)
      box(bus, 0x132233, s * 0.85, 1.03, 3.28, 0.48, 0.25, 0.035)
    }
    bus.position.set(0, 0, -3.2)
    for (const side of [-1, 1]) {
      const lamp = box(bus, matte(0xffffdd), side * 0.85, 1.03, 3.3, 0.45, 0.23, 0.06)
      const bloom = put(
        lamp,
        new T.Sprite(
          new T.SpriteMaterial({
            map: fogMap,
            transparent: true,
            color: 0xffd488,
            blending: T.AdditiveBlending,
            depthWrite: false,
          }),
        ),
        0,
        0,
        0.09,
      )
      bloom.scale.setScalar(4)
      lightPool(lamp, 0, 0, 0.42, 0xffd975, 13)
      lights.push(lamp)
    }
    box(
      bus,
      paint((g) => {
        g.scale(1, 2.25)
        g.fillStyle = '#133638'
        g.fillRect(0, 0, 512, 512)
        g.fillStyle = '#ffda95'
        g.textAlign = 'center'
        g.font = 'bold 105px serif'
        g.fillText(stop.name.split(' · ')[0], 256, 151, 478)
      }),
      0,
      2.36,
      3.32,
      1.74,
      0.53,
      0.04,
    )
    for (let i = 0; i < 15; i++) {
      const a = silhouette([1, 0, 2, 1, 0][i % 5])
      stage.add(a.root)
      crowd.push(a)
    }
  }
  return (t) => {
    const wave = t >= 16
    const drift = wave ? t - 16 : 0
    if (id === 7) stage.getObjectByName('mistGate').visible = wave
    haze.material.opacity = 0.46 * smooth(t, 10.7, 13.5)
    if (!captured) {
      const image = window.frameElement?.capture?.(stop)
      if (image) {
        const texture = new T.CanvasTexture(image)
        texture.colorSpace = T.SRGBColorSpace
        skyline = texture
        hasCampus = true
      }
      captured = true
    }
    const night = smooth(t, 8.5, 12)
    avenue.visible = wave || !hasCampus

    avenue.traverse((o) => {
      if (o.isMesh && o.material.isMeshBasicMaterial) o.material.color.setHex(0xdba573)
    })
    stage.background = wave ? red : skyline || dusk
    stage.fog = new T.FogExp2(
      wave ? 0x992831 : 0x162239,
      wave ? 0.059 - 0.039 * smooth(drift, 0.4, 4) : 0.04 + 0.06 * night,
    )
    if (id === 7) stage.backgroundIntensity = wave ? 0.27 : 0.74
    fog.forEach((p, i) => {
      p.position.x = sin(i * 32 + t * 0.22) * 4
      p.material.opacity = wave ? 0.13 : 0.06
      p.material.color.set(wave ? 0xd54438 : 0x7593a1)
    })
    bus.visible = id === 7 && !wave
    lights.forEach((o) => (o.visible = t > 5.15))
    const escape = Math.max(0, drift - 3.2)
    const travel = escapeDistance(escape)
    runners.forEach((a, i) => {
      a.p.visible = wave
      const delay = i * 0.075
      a.p.position.set(
        ((i % 3) - (Math.min(3, runners.length - 3 * Math.floor(i / 3)) - 1) / 2) * 1.16,
        0,
        -3 + Math.floor(i / 3) * 1.2 + travel + 0.28 * sin(i),
      )
      a.p.rotation.y = PI * (1 - smooth(drift, 2.3 + delay, 3.36 + delay))
      if (escape > 0) animatePerson(a, runPhase(travel, i), 5)
      else {
        still(a, t)
        a.head.rotation.y = 0.85 * sin(drift * 4 + i)
        a.body.rotation.x = -0.21 * smooth(drift, 1, 2)
        a.sides.forEach((s) => (s.fore.rotation.x = -0.3 - 1.1 * smooth(drift, 1, 2)))
      }
    })
    rim.position.z = wave ? travel - 2 : -1
    rim.intensity = wave ? 12 : 5
    crowd.forEach((a, i) => {
      const distance = Math.max(0, drift - (i % 4) * 0.28)
      a.root.visible = wave && distance > 0
      if (!a.root.visible) return
      const lane = (((i * 7) % 15) - 7) * 0.74
      a.root.position.set(
        lane * (1.2 - 0.065 * distance),
        0,
        -18 - (i % 3) * 2.1 + distance * (2.24 + 0.08 * (i % 3)),
      )
      a.root.rotation.y = -lane * 0.044
      a.pose(distance + i * 0.67, 2, 0)
    })
    {
      hemi.intensity = wave ? 0.42 : 0.84
      if (wave) view(stage, 6.7, 7.3 - 0.35 * drift, 8 + travel * 0.89, 0, 1, -8 + travel * 0.82, 46)
      else view(stage, 2.4 - 0.42 * (t - 4), 1.08, 6.3 - (t - 4) * 0.48, 0, 1.52, 0, 34)
    }
  }
}

function puzzle(seed, view) {
  const stage = new T.Scene()
  stage.background = new T.Color(0x10171a)
  const strips = [1, 2, 3, 4].map((i) => {
    const canvas = artifact('ticket' + i, seed)
    const texture = new T.CanvasTexture(canvas)
    texture.colorSpace = T.SRGBColorSpace
    const plane = new T.Mesh(
      new T.PlaneGeometry(2, canvas.height / 432),
      new T.MeshBasicMaterial({ map: texture, transparent: true, side: T.DoubleSide }),
    )
    stage.add(plane)
    return { plane, center: 1 - (+canvas.dataset.top + canvas.height / 2) / 432 }
  })
  return (t) => {
    strips.forEach(({ plane, center }, i) => {
      const k = 1 - smooth(t, 0.1 + i * 0.48, 1.7 + i * 0.48)
      plane.position.set(k * [-1.6, -0.6, 0.8, 2][i], center + k * [0.4, 0.1, -0.1, -0.3][i], 0)
      plane.rotation.set(0, k * (i === 3 ? 1.48 : 0), k * [0.28, -0.24, 0.18, -0.5][i])
    })
    view(stage, 0, 0, 4.4 - 0.7 * smooth(t, 0, 4), 0, 0, 0, 33)
  }
}

export function interlude(id, ctx) {
  const { people, extras, desk, view, live, costume, doors, doorway, honey, coach, dress, street } = ctx
  const X = people[3]
  const outdoors = id <= 7 ? exterior(id, live, dress, coach, view, street) : null
  const ticket = id === 7 ? puzzle(live?.seed ?? 1003, view) : null
  const past = id >= 8 && id <= 11 ? memory(id, view) : null
  const rows = tileFaces.slice(0, 72).map(({ front }) => front.parent)
  // Preserve the original table when seeking in either direction.
  if (id === 12) {
    // A fixed jamb and a half-open door. Only the observer moves.
    entranceWall.forEach((part) => (part.visible = false))
    const frame = ctx.jamb = put(room, new T.Group(), 0, 0, 2.9)
    for (const side of [-1, 1]) {
      box(frame, 0x34231e, side * 1.46, 1.3, 0, 2, 2.6, 0.13)
      box(frame, 0x714734, side * 0.466, 1.3, 0.055, 0.092, 2.6, 0.13, 0.01)
      box(frame, 0x241916, side * 0.54, 1.3, 0.08, 0.025, 2.6, 0.036)
      box(frame, 0x563b2d, side * 0.98, 1.52, 0.066, 0.68, 0.88, 0.025, 0.01)
    }
    box(frame, 0x503425, 0, 2.31, 0, 1.14, 0.13, 0.2)
    box(frame, 0x99754d, 0.56, 1.19, 0.12, 0.09, 0.26, 0.046, 0.01)
    box(frame, 0xd7ad74, 0.56, 1.24, 0.17, 0.046, 0.046, 0.1, 0.01)
    box(frame, 0xc99c60, 0.66, 1.24, 0.22, 0.23, 0.04, 0.045, 0.015)
    put(frame, new T.PointLight(0x96acda, 0.9, 2), -0.22, 1.67, 0.92)
  }
  return (t) => {
    const end = durations[id]
    let fade = Math.min(smooth(t, 0, 0.6), 1 - smooth(t, end - 0.55, end))
    const cut = (at, d = 0.48) => {
      fade *= smooth(Math.abs(t - at), 0, d)
    }
    if (past) {
      // Stretch only the last camera move after the timed gestures and foley.
      // Keep the original framing at the end, especially near the dorm wall.
      const [start, last] = [
        [14, 19],
        [12, 20],
        [14.6, 19],
        [20.8, 24],
      ][id - 8]
      fade *= past(t < start ? t : start + ((t - start) * (last - start)) / (end - start))
    } else if (id === 7 && t < 4) {
      cut(4)
      ticket(t)
    } else if ((id === 5 && t >= 8) || (id === 6 && t >= 24) || (id === 7 && (t < 7 || t >= 16))) {
      cut(id === 5 ? 8 : id === 6 ? 24 : 16)
      if (id === 7) {
        cut(4)
        cut(7, 0.2)
      }
      outdoors(t)
    } else {
      const solo = id === 6 || id === 12
      const at = solo
        ? Math.min(12.98, id === 6 ? t * 0.55 : Math.min(t, 13.55) * 0.8 + Math.max(0, t - 19.25) * 0.8)
        : 0
      costume(true, 0, true)
      table(solo ? 4 : 0, at)
      desk(at, 4, true)
      chairs.forEach((c) => (c.visible = true))
      extras.forEach((a) => (a.p.visible = false))
      doors.forEach((d) => (d.visible = false))
      doorway.visible = false
      last.visible = false

      people.slice(0, 3).forEach((a) => (a.p.visible = false))
      light.intensity = id === 6 ? 2.2 : 3.6
      honey.intensity = 0
      if (id === 5 || id === 7) {
        const u = id === 5 ? t : t - 7
        const reach = id === 5 ? 0 : smooth(u, 5.65, 6.5) - smooth(u, 7, 8.6)
        X.p.position.set(0.91, 0, 0)
        X.p.rotation.y = -PI / 2
        X.hips.position.y = 0.53
        X.head.rotation.set(
          0.45 - 0.43 * smooth(u, 1.1, 2.1) + 0.46 * smooth(u, 3.3, 4.7),
          -0.91 * sin(PI * smooth(u, 1.2, 4.6)),
          0,
        )
        X.sides[0].arm.rotation.x = -0.87 - 0.58 * reach
        X.sides[0].fore.rotation.x = -0.84 + 0.58 * reach
        X.body.rotation.x = 0.19 * reach
        rows.forEach((o, j) => {
          const k = j % 18
          o.visible = k < 13
          o.position.set((k - 6) * 0.044, 0.786, 0.47)
          o.rotation.x = 0
        })
        if (id === 5) {
          cut(8, 1)
          if (t > 6) light.intensity = sin(t * 23) > 0.15 ? 3 : 0.28
          if (t < 3.95) view(room, 0, 2.94, 1.26, 0, 0.73, 0, 36)
          else view(room, -1.44, 1.37, 1.36, 0.77, 1.19, 0, 34 - 2 * (t - 4))
        } else {
          cut(7, 0.2)
          cut(16)
          // Same chair and continuous body motion across both versions of the room.
          const together = reunionWindows.some(([start, end]) => t >= start && t < end)
          if (together) {
            light.intensity = 10
            honey.intensity = 5
            people.slice(0, 3).forEach((a, i) => {
              a.p.visible = true
              a.head.rotation.set(0.15 + 0.09 * sin(u * 4 + i), 0.38 * sin(u * 2 + i), 0.04)
              a.sides[0].fore.rotation.x = -0.95 + 0.32 * sin(u * 3 + i)
            })
          }
          const pull = smooth(u, 0, 9)
          view(room, -1.7 - 0.29 * pull, 2.22 + 0.47 * pull, 1.85 + 0.29 * pull, 0.05, 1, 0, 46)
        }
      } else if (id === 6) {
        cut(24)
        view(room, 1.52, 2.61 - 0.35 * smooth(t, 0, 24), 2.16, 0, 1, 0, 48)
      } else {
        const listen = smooth(t, 16.3, 19.4)
        X.head.rotation.x = 0.53 - 0.47 * listen
        X.sides[0].arm.rotation.x -= 0.32 * listen
        X.sides[0].fore.rotation.x += 0.18 * listen
        X.head.rotation.y = 1.12 * smooth(t, 21.55, end - 1.6)
        X.p.rotation.y += 0.55 * smooth(t, 21.55, end - 1.6)
        const lean = smooth(t, 0, 4) - smooth(t, 22, 26.7)
        const follow = smooth(t, 11.6, 16.2)
        view(
          room,
          0.045 - 0.25 * follow + 0.018 * sin(1.4 * t),
          1.49 + 0.17 * lean,
          4.26 - 0.36 * lean,
          0.07 + 0.74 * follow,
          1.06,
          0,
          34,
        )
      }
    }
    r.domElement.style.opacity = fade
  }
}
