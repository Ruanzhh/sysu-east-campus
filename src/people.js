// Lightweight jointed figures. Each outfit is baked once. One skinned mesh
// per person keeps a group of pedestrians from costing a draw per limb.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { poseStreet } from './duelPose.js'
import { T, group, combine, mesh, box, clamp, sin, cos, pi, abs, lerp, cream } from './engine.js'
import {
  loft,
  jacket,
  sleeve,
  hand,
  jeans,
  shoe as trainer,
  headgear,
  crowdHead,
  crowdBody,
  crowdHand,
  crowdLimb,
  crowdShoe,
} from './tailoring.js'
import { studentMaterial } from './interiorMaterials.js'
import { dyes, outfitParts, validOutfit } from './looks.js'
import { portrait } from './portraits.js'
import {
  cast,
  campusLook,
  campusHead,
  campusClothes,
  flattenDetails,
  forgotten,
  xDetails,
} from './campusCast.js'
const kit = [
  // jacket, trim, trousers, hair, skin, bag
  [0xcf9233, 0x9e6326, 0x344255, 0x252229, 0xe3ab86, 0x275456],
  [0xac5342, 0xc68b67, 0x394959, 0x392521, 0xe5ae8a, 0x373c45],
  [0x40766f, 0x93a699, 0x343f51, 0x212127, 0xd99e78, 0x955c39],
  [0xc0954d, 0xd3c7a7, 0x4c586a, 0x282326, 0xe8b392, 0x485c7c],
  [0x405280, 0x8096a8, 0x273b4b, 0x292327, 0xd09a76, 0x663c31],
  [0xcccfc9, 0x547775, 0x364a46, 0x262327, 0xe2ad8b, 0x9d6c42],
  [0x8b7098, 0xb59898, 0x353952, 0x3d2928, 0xe3ad87, 0x334357],
  [0x12858a, 0x16424b, 0x263245, 0x15161d, 0xe5ac8b, 0x182334],
  [0x19243b, 0x101929, 0x344059, 0x191820, 0xd99a72, 0xebe7da],
  [0x1e1e25, 0x121217, 0x2c3441, 0x15161d, 0xe1a37e, 0x383842],
  [0x191a20, 0x33343a, 0x998775, 0x191920, 0xe0a17b, 0x17171a],
  [0xbab9b7, 0x969798, 0x38393f, 0x151518, 0xe7ad8b, 0x32343b],
  [0x78bcae, 0xffe4bb, 0x33435f, 0x432c32, 0xffc298, 0x98543e],
]
const mat = studentMaterial()
const taper = new T.CylinderGeometry(1, 0.85, 1, 10)
const tube = (p, c, x, y, z, w, h, d) => mesh(taper, c, x, y, z, w, h, d, 0, 0, 0, p)
const cache = new Map()
const waist = 0.9,
  neck = 0.532,
  jacketScale = 0.555 / 0.519,
  thigh = 0.417,
  shin = 0.39,
  upper = 0.302,
  lower = 0.294
const sides = [-1, 1]

// Attach the plates to the existing spine, leaving the player's outfit intact.
// All players share geometry and material. Only visibility changes on a hit.
let vest
export function equipArmor(rig, on) {
  if (on && !rig.vest) {
    if (!vest) {
      vest = new T.Group()
      const navy = 0x1b3754,
        blue = 0x3065ac,
        stripe = 0x86e9ff
      tube(vest, navy, 0, 0.237, 0, 0.24, 0.35, 0.17)
      for (const side of sides) {
        box(blue, side * 0.141, 0.454, -0.034, 0.084, 0.125, 0.327, 0, vest)
        box(stripe, side * 0.141, 0.512, -0.034, 0.042, 0.021, 0.283, 0, vest)
      }
      for (const side of sides) {
        const back = side < 0
        box(navy, 0, 0.26, back ? -0.212 : 0.129, 0.364, 0.344, back ? 0.219 : 0.115, 0, vest)
        const z = back ? -0.32 : 0.19
        box(blue, 0, 0.26, z, 0.327, 0.297, 0.04, 0, vest)
        for (const h of [0.2, 0.265, 0.33])
          box(h === 0.33 ? stripe : navy, 0, h, z + 0.021 * side, 0.265, 0.029, 0.014, 0, vest)
      }
      combine(vest, mat)
    }
    rig.vest = vest.clone()
    rig.body.add(rig.vest)
  }
  if (rig.vest) rig.vest.visible = !!on
}

// A ring corner selects the team colours independently of the player's portrait.
const ringKits = [
  [0x0a9395, 0x68fff1, 0x203052, 0x13baca],
  [0xdf392e, 0xffcd78, 0xe5ded3, 0xff5c34],
]
const fieldKits = [
  [0x2061d8, 0xbdecff, 0x113c50, 0x25c5ac],
  [0xd52b40, 0xffdd87, 0xffeede, 0xc83225],
  [0xffbf25, 0x203942, 0x224b57, 0x127b70],
  [0x845bcc, 0xf8c7ff, 0x412c5c, 0xf48058],
]
function outfit(index, ride, rig, corner, sport, far = false, shirtStyle = 0, dye = 0, campus) {
  const fighter = corner !== undefined && !sport
  const keeper = sport === 'keeper'
  const styling = campus === undefined ? null : campusLook(campus)
  const modelIndex = index === 12 ? 1 : index
  const [shirt, trim, trousers, hair, skin, pack] = styling
    ? [styling.shirt, styling.trim, styling.pants, cast[campus]?.[1], styling.skin, styling.bag]
    : kit[index]
  const [cloth, edge, pants, bag] = sport
    ? fieldKits[corner + (keeper ? 2 : 0)]
    : fighter
      ? ringKits[corner]
      : [
          dye ? (dyes[dye][1] ?? shirt) : shirt,
          dye ? (dye === 1 ? 0x33435f : cream) : trim,
          trousers,
          pack,
        ]
  const look = {
    index: far && styling ? campus : modelIndex,
    ride,
    fighter,
    sport,
    keeper,
    cloth,
    edge,
    pants,
    bag,
    hair,
    skin,
    shirtStyle: styling ? styling.cut : shirtStyle,
    dye,
  }
  const parts = []
  let eyeLine
  // Keep indexed geometry and baked vertex occlusion. One skin and one draw
  // per outfit, including accessories sewn into it. Bend only across a seam.
  function part(bone, paint, child, span) {
    const shape = new T.Group()
    paint(shape)
    const joint = rig.bones.indexOf(bone),
      next = child ? rig.bones.indexOf(child) : 0
    for (const m of shape.children) {
      m.updateMatrix()
      const geo = m.geometry.clone().applyMatrix4(m.matrix)
      const { position, color } = geo.attributes,
        count = position.count
      const joints = new Uint16Array(count * 4),
        weights = new Float32Array(count * 4)
      const rgb = new Float32Array(count * 3)
      const { r, g, b } = m.material.color
      const bind = m.userData.eye == null ? joint : rig.bones.indexOf(rig.lids[m.userData.eye])
      for (let i = 0; i < count; i++) {
        const bend = child ? smooth((child.position.y - position.getY(i)) / span + 0.5) : 0
        joints[i * 4] = bind
        joints[i * 4 + 1] = next
        weights[i * 4] = 1 - bend
        weights[i * 4 + 1] = bend
        // A loose hem follows the advancing thigh. Keep the fabric attached
        // below the zipper even on long strides.
        if (bone === rig.body && !ride && position.getY(i) < 0.076) {
          const x = position.getX(i),
            y = position.getY(i)
          const mix = 0.84 * smooth((0.076 - y) / 0.127)
          const right = smooth((x + 0.065) / 0.13)
          joints[i * 4 + 1] = rig.bones.indexOf(rig.sides[0].leg)
          joints[i * 4 + 2] = rig.bones.indexOf(rig.sides[1].leg)
          weights[i * 4] = 1 - mix
          weights[i * 4 + 1] = mix * (1 - right)
          weights[i * 4 + 2] = mix * right
        }
        rgb[i * 3] = r * (color ? color.getX(i) : 1)
        rgb[i * 3 + 1] = g * (color ? color.getY(i) : 1)
        rgb[i * 3 + 2] = b * (color ? color.getZ(i) : 1)
      }
      // A single byte selects skin, brows or the density of a hair lock.
      const fibre = m.userData.fibre ?? (m.material.color.getHex() === skin ? 1 : 0)
      geo.setAttribute('fibre', new T.BufferAttribute(new Uint8Array(count).fill(fibre), 1))
      geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
      geo.setAttribute('skinIndex', new T.BufferAttribute(joints, 4))
      geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
      parts.push(geo.applyMatrix4(bone.matrixWorld))
    }
  }
  part(rig.hips, (p) =>
    loft(
      p,
      pants,
      [
        [-0.088, 0.128, 0.071, -0.004, 0, 0.6],
        [-0.056, 0.181, 0.105, -0.007],
        [-0.01, 0.19, 0.115, -0.007],
        [0.042, 0.166, 0.105, 0, 0, 0.55],
      ],
      18,
      0.85,
    ),
  )
  if (far) {
    part(rig.body, (p) => crowdBody(p, look))
    part(rig.head, (p) => {
      crowdHead(p, look)
      if (styling)
        for (const m of p.children) {
          m.position.x *= 1.52
          m.scale.x *= 1.52
          m.scale.z *= 1.18
        }
    })
    for (const { arm, fore, leg, knee, shoe } of rig.sides) {
      part(arm, (p) => crowdLimb(p, cloth), fore, 0.15)
      part(fore, (p) => crowdHand(p, skin))
      part(leg, (p) => crowdLimb(p, pants, true), knee, 0.17)
      part(shoe, (p) => crowdShoe(p))
    }
    return mergeGeometries(parts)
  }
  part(rig.body, (p) => {
    jacket(p, look)
    if (styling) campusClothes(p, campus)
    // Lift the collar and shoulders independently of the head, keeping foot and seat contacts.
    for (const piece of p.children) {
      piece.position.y *= jacketScale
      piece.scale.y *= jacketScale
    }
  })
  part(rig.head, (p) => {
    if (styling) return flattenDetails(p, (h) => campusHead(h, campus))
    eyeLine = portrait(p, look.index, skin, ride, look)
    headgear(p, look)
  })
  for (const [i, s] of sides.entries()) {
    const { arm, fore, leg, knee, shoe } = rig.sides[i]
    part(arm, (p) => sleeve(p, look, s), fore, 0.15)
    part(fore, (p) => hand(p, look, s))
    part(leg, (p) => jeans(p, look, s), knee, 0.17)
    part(shoe, (p) => trainer(p, look, s))
  }
  const geo = mergeGeometries(parts)
  geo.userData.eyeLine = eyeLine
  return geo
}

export function makePerson(index = 0, ride = false, corner, sport, garment) {
  const p = group(),
    bones = []
  function joint(parent, x, y, z) {
    const bone = new T.Bone()
    bone.position.set(x, y, z)
    parent?.add(bone)
    bones.push(bone)
    return bone
  }
  const hips = joint(null, 0, waist, 0)
  const body = joint(hips, 0, 0, 0)
  const head = joint(body, 0, neck, 0)
  const limbs = sides.map((s) => {
    const arm = joint(body, s * (ride ? 0.215 : 0.197), 0.441, 0)
    const fore = joint(arm, 0, -upper, 0)
    const leg = joint(hips, s * (ride ? 0.181 : 0.099), 0, 0)
    const knee = joint(leg, 0, -thigh, 0)
    const shoe = joint(knee, 0, -shin, 0)
    return { arm, fore, leg, knee, shoe }
  })
  const lids = sides.map(() => joint(head, 0, 0, 0))
  const rig = { p, body, head, hips, sides: limbs, bones, lids }
  hips.updateMatrixWorld(true)
  const variant = (style) =>
    corner !== undefined ? (sport || 'ring') + corner + ':' + style : ride ? 'rider' + style : style
  let campus = garment?.campus
  const campusStyle = campus === undefined ? null : campusLook(campus)
  const key = campus === undefined ? variant(index) : 'campus' + campus
  if (campus !== undefined) {
    rig.campus = campus
    p.scale.x = campusStyle.width
  }
  let geometry,
    far = false,
    ownsGeometry = false
  if (campus !== undefined) {
    if (!cache.has(key))
      cache.set(key, {
        close: outfit(index, false, rig, undefined, undefined, false, campusStyle.cut, 0, campus),
        distant:
          campus === forgotten
            ? null
            : outfit(index, false, rig, undefined, undefined, true, campusStyle.cut, 0, campus),
      })
    geometry = cache.get(key)
  } else if (garment) {
    geometry = {
      close: outfit(index, ride, rig, corner, sport, false, garment.shirt ?? 0, garment.dye ?? 0),
      distant: null,
    }
    ownsGeometry = true
  } else {
    if (!cache.has(key))
      cache.set(key, {
        close: outfit(index, ride, rig, corner, sport),
        distant: corner === undefined ? outfit(index, ride, rig, corner, sport, true) : null,
      })
    geometry = cache.get(key)
  }
  let wearing = campus === undefined ? index : -1,
    cut = campus === undefined && garment ? (garment.shirt ?? 0) : 0,
    tint = campus === undefined && garment ? (garment.dye ?? 0) : 0
  const model = new T.SkinnedMesh(geometry.close, mat)
  // Animate only the eye surfaces. A tiny non-zero scale keeps normals
  // finite. The bridge, rims and brows stay on the original head joint.
  const cycle = 3.73 + ((index * 0.719) % 1.9)
  rig.blink = (time) => {
    if (far) return
    if (!geometry.close.userData.eyeLine) return
    const t = (time + 0.45 + ((index * 0.637) % 2)) % cycle
    const shut = t < 0.22 ? 0.961 * smooth(t / 0.075) * smooth((0.22 - t) / 0.117) : 0
    if (!shut && lids[0].scale.y === 1) return
    const pivots = geometry.close.userData.eyeLine
    for (let i = 0; i < 2; i++) {
      lids[i].scale.y = 1 - shut
      lids[i].position.y = shut * pivots[i]
    }
  }
  // Campus outfits are baked once against the same bind pose. A seat can
  // change occupants without making a new skeleton or reallocating buffers.
  if (campus !== undefined)
    rig.setCampus = (n) => {
      if (n === campus) return
      geometry = cache.get('campus' + n)
      campus = rig.campus = n
      p.scale.x = campusLook(n).width
      model.geometry = far ? geometry.distant : geometry.close
    }
  rig.setDistance = (metres) => {
    if (!geometry.distant) return
    const coarse = metres > (far ? 13 : 16)
    if (coarse === far) return
    far = coarse
    model.geometry = far ? geometry.distant : geometry.close
  }
  rig.setStyle = (style, code = 0) => {
    const { shirt, dye } = outfitParts(corner === undefined && validOutfit(code) ? code : 0)
    if (campus === undefined && wearing === style && cut === shirt && tint === dye) return
    const id = variant(style)
    let next
    if (shirt || dye) {
      // Bake custom outfits only in the neutral bind pose, never mid-stride.
      const neutral = makePerson(style, ride, corner, sport, { shirt, dye })
      next = { close: neutral.p.children.find((o) => o.isSkinnedMesh).geometry, distant: null }
      neutral.p.removeFromParent()
      neutral.skeleton.dispose()
    } else {
      if (!cache.has(id)) {
        const neutral = makePerson(style, ride, corner, sport)
        neutral.p.removeFromParent()
        neutral.skeleton.dispose()
      }
      next = cache.get(id)
    }
    if (campus !== undefined) {
      p.scale.x = 1
      rig.campus = undefined
      campus = undefined
    }
    if (ownsGeometry) geometry.close.dispose()
    if (far && !next.distant) far = false
    geometry = next
    ownsGeometry = !!(shirt || dye)
    wearing = style
    cut = shirt
    tint = dye
    model.geometry = far ? geometry.distant : geometry.close
  }
  model.add(hips)
  model.bind(new T.Skeleton(bones))
  rig.skeleton = model.skeleton
  model.castShadow = true
  model.receiveShadow = true
  // A generous local sphere covers the full stride, raised hands and falls.
  // Skip off-camera crowds without recomputing bounds from a skinned mesh.
  if (campus !== undefined && campus !== forgotten)
    model.boundingSphere = new T.Sphere(new T.Vector3(0, 0.85, 0), 1.8)
  else model.frustumCulled = false
  p.add(model)
  if (ride) {
    hips.position.y = 0.75
    for (const [i, { arm, fore, leg, knee, shoe }] of limbs.entries()) {
      const s = sides[i]
      arm.rotation.set(-0.645, 0, s * 0.48, 'ZXY')
      fore.rotation.set(-1.42, 0, -s * 0.028)
      leg.rotation.set(-1.28, 0, s * 0.093)
      knee.rotation.x = 1.96
      shoe.rotation.x = -0.68
    }
  }
  return rig
}
export function makeNPC(campus) {
  return makePerson(9, false, undefined, undefined, { campus })
}
export function makeX(mode = 'shadow') {
  const rig = makeNPC(forgotten)
  xDetails(rig, mode)
  return rig
}
const smooth = (t) => {
  t = clamp(t, 0, 1)
  return t * t * (3 - 2 * t)
}
export const contactTime = 0.38

// All motion is sampled at simulation time. Torso rotation carries the
// backpack, head and both shoulders. A falling actor keeps its foot anchor.
// Radians per second. Lengthen the stride instead of spinning faster at sprint speed.
export function gaitRate(speed) {
  const v = abs(speed)
  return Math.sign(speed) * Math.min(v * 2.3, 5 + v * 0.94, 12.6)
}

export function animatePerson(
  rig,
  phase,
  speed,
  action = null,
  time = 0,
  ready = 0,
  vy,
  sinceLanding = 1,
  lateralSpeed = 0,
) {
  const { hips, body, head } = rig
  rig.blink(time)
  if (action?.move || action?.kind === 'block') return poseStreet(rig, action, time, contactTime)
  // A roll or spin rotates the pelvis. Reset it and the rotation orders
  // before returning to the regular walking animation.
  hips.rotation.set(0, 0, 0, 'XYZ')
  const move = clamp(abs(speed) / 1.45, 0, 1),
    run = clamp((abs(speed) - 1.9) / 5, 0, 1)
  const kind = action?.kind,
    t = action?.progress || 0
  const wave = kind === 'wave' ? smooth(t * 6) * smooth((1 - t) * 5) : 0
  const toss = kind === 'throw' ? smooth(t / 0.35) * smooth((1 - t) / 0.33) : 0
  const release = toss ? smooth((t - 0.4) / 0.23) : 0
  const swing = kind === 'punch' || kind === 'counter'
  const strike = swing ? smooth((t - 0.095) / (contactTime - 0.095)) * smooth((0.92 - t) / 0.46) : 0
  const kick = action?.kick ? smooth(t / 0.31) * smooth((0.94 - t) / 0.38) : 0
  const load = swing ? sin(pi * clamp(t / 0.31, 0, 1)) : 0
  const hurt = kind === 'hurt' ? sin(pi * Math.sqrt(t)) : 0
  const down = kind === 'down' ? smooth(t / 0.18) * smooth((0.99 - t) / 0.34) : 0
  const dodge = kind === 'dodge' ? sin(t * pi) : 0
  const startled = kind === 'startled' ? sin(pi * t) : 0
  const warn = kind === 'warn' ? smooth(t * 3) : 0
  const guard =
    kind === 'approach' || kind === 'warn'
      ? 1
      : kind === 'counter'
        ? smooth((1 - t) * 4)
        : Math.max(ready, swing ? smooth(t * 6) * smooth((1 - t) * 4) : 0)
  const side = action?.side || 1
  const air = !action && vy != null
  const tuck = air ? smooth(1 - abs(vy) / 9) : 0
  const brace = !action && !air ? sin(pi * clamp(sinceLanding / 0.2, 0, 1)) : 0
  const stride = air ? 0 : move * (1 - down) * (1 - dodge) * (1 - strike * 0.78)
  const roll = sin(phase) * stride
  const step = 0.39 + run * 0.214
  // Keep shoulders on the sight line while the feet lead sideways.
  const sidestep = action || air ? 0 : clamp(lateralSpeed / Math.max(1, abs(speed)), -1, 1)
  const bodyTurn =
    side * (-strike * 0.89 + 0.34 * load + 0.54 * warn) -
    0.12 * guard * (1 - strike) +
    toss * (0.52 - release)
  const idle = action || air ? 0 : (1 - move) * (1 - guard)
  const settle = idle * (0.67 + 0.3 * sin(time * 0.84))
  hips.position.set(
    0.026 * settle - side * (dodge * 0.117 + kick * 0.08) - 0.017 * cos(phase) * stride,
    0,
    strike * 0.097,
  )
  let support = 0
  body.rotation.set(
    0.095 * move +
      0.2 * tuck +
      0.34 * brace +
      0.129 * run +
      0.226 * strike -
      0.53 * kick -
      0.319 * hurt -
      1.376 * down +
      0.211 * dodge +
      0.057 * guard,
    -0.113 * roll + bodyTurn + 0.059 * settle,
    -0.034 * settle -
      0.075 * sidestep +
      0.043 * roll +
      0.051 * wave +
      side * (0.287 * dodge + 0.103 * hurt) +
      0.102 * down,
    'XYZ',
  )
  body.position.y = 0.004 * sin(time * 2.7) * (1 - move)
  head.rotation.set(
    -0.072 * move - 0.123 * run + 0.197 * down - 0.15 * hurt + 0.082 * wave * sin(t * pi * 4),
    -0.63 * bodyTurn + 0.075 * roll + 0.054 * sin(time * 1.05) * idle - 0.051 * settle,
    side * 0.13 * hurt - 0.064 * wave,
  )
  if (wave && action.glance) {
    body.rotation.y += wave * action.glance * 0.46
    head.rotation.y += wave * action.glance * 0.54
  }
  for (const [i, { arm, fore, leg, knee, shoe }] of rig.sides.entries()) {
    const s = sides[i]
    const swingLeg = roll * s
    const kneeLift = stride * Math.max(0, -s * cos(phase)) ** 2
    const behind = Math.max(0, swingLeg),
      forward = Math.max(0, -swingLeg)
    const strideBend =
      (1 - abs(sidestep)) * (0.16 * behind ** 2 + run * (0.64 * behind ** 2 + 0.31 * forward ** 2))
    const bend =
      strideBend +
      0.096 * stride +
      kneeLift * (0.74 + 0.59 * run) +
      guard * (0.42 - 0.12 * s) +
      0.54 * warn +
      1.19 * dodge +
      0.77 * hurt
    let hip = lerp(step * swingLeg * (1 - abs(sidestep)) - 0.49 * bend + 0.234 * guard * s, -1.49, down)
    const spread =
      s * (0.011 + 0.126 * guard + 0.147 * down + 0.141 * dodge + 0.16 * abs(sidestep)) +
      0.26 * sidestep * swingLeg
    let kneeAngle = lerp(bend, 0.255, down)
    if (air) {
      // Lead with one knee, then open both arms to balance on the way down.
      kneeAngle = 0.48 + 0.99 * tuck + s * 0.18
      hip = -kneeAngle * 0.52 - s * (0.19 + 0.33 * tuck)
    } else if (brace) {
      kneeAngle += 0.98 * brace
      hip -= 0.49 * brace
    }
    if (kick && s === side) {
      // Chamber the knee before extending the lower leg through contact.
      hip = lerp(hip, -1.62 - 0.54 * strike, kick)
      kneeAngle = lerp(kneeAngle, 1.98 - 1.83 * strike, kick)
    }
    hip += s * 0.091 * settle
    leg.rotation.set(hip, 0, spread - 0.031 * settle, 'XYZ')
    knee.rotation.x = kneeAngle
    // Cancel hip and knee rotation on a planted sole. Use the lower ankle
    // as the support point, even during crouches and the recovery motion.
    shoe.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
    shoe.rotateY(s * 0.084 * (1 - run))
    const rollFoot =
      (1 - abs(sidestep)) *
      ((0.17 + 0.34 * run) * behind ** 2 -
        (0.089 + 0.03 * run) * forward ** 3 +
        (0.24 + 0.32 * run) * kneeLift)
    shoe.rotateX(rollFoot - 1.49 * down - (s === side ? 0.88 * kick : 0))
    const reach =
      cos(hip) * cos(spread) * (thigh + shin * cos(kneeAngle)) - shin * sin(hip) * sin(kneeAngle)
    // During toe-off the forward edge of the rubber sole is the lowest point.
    const toe = rollFoot > 0 ? 0.19 : -0.077
    const lift = toe * sin(rollFoot) + 0.086 * (cos(rollFoot) - 1)
    support = Math.max(support, reach + lift)
    let x =
        -swingLeg * (0.45 + 0.39 * run) +
        0.075 * move +
        (0.117 + 0.026 * s * sin(time * 1.92)) * (1 - move) +
        0.037 * s * settle,
      z = s * (0.087 + 0.016 * move),
      elbow = -0.155 - 0.07 * settle - move * (0.249 + 0.731 * run)
    if (air) {
      x = s * (0.67 + 0.36 * tuck) - 0.21
      z = s * (0.4 + 0.63 * smooth(-vy / 9))
      elbow = -0.63 - 0.46 * tuck
    }
    if (guard) {
      x = lerp(x, -0.331 - 0.17 * swingLeg, guard)
      elbow = lerp(elbow, -1.844, guard)
      z = lerp(z, s * 0.242, guard)
      if (kick) {
        x += kick * (s === side ? 0.76 : -0.4)
        elbow += kick * (s === side ? 1.04 : 0.36)
        z += s * kick * 0.42
      } else if (s === side) {
        x += 0.67 * (warn + load) - 1.443 * strike
        elbow += 1.78 * strike + 0.27 * load
        z += s * (0.39 * warn - 0.119 * strike)
      }
    }
    if (wave && s < 0) {
      z = lerp(z, -1.655, wave)
      x = lerp(x, -0.203, wave)
      elbow = lerp(elbow, -0.245, wave)
    }
    x += -0.67 * hurt - 0.437 * down - 0.68 * startled + 0.331 * dodge
    z += s * (0.64 * hurt + 0.48 * down + 0.47 * startled + 0.39 * dodge)
    arm.rotation.set(x, -s * 0.045 + (s === side ? 0.623 * s * strike : 0), z, 'YZX')
    fore.rotation.set(elbow - 0.24 * hurt, 0, s < 0 ? -wave * (1.196 + 0.37 * sin(t * 6 * pi)) : 0)
    if (toss) {
      // Load the right shoulder, lead with the elbow and extend into the throw.
      const right = s > 0
      arm.rotation.x = lerp(arm.rotation.x, right ? -0.16 - 1.8 * release : -1.02 + 1.42 * release, toss)
      arm.rotation.z = lerp(arm.rotation.z, right ? 1.79 - 1.54 * release : -0.42, toss)
      fore.rotation.x = lerp(fore.rotation.x, right ? -1.42 + 1.31 * release : -0.36, toss)
      fore.rotation.z = right ? 1.13 * (1 - release) * toss : 0
    } else if (rig.rifle?.visible && !down && !dodge) {
      arm.rotation.set(s > 0 ? -0.45 : -0.94, -s * 0.46, 0, 'YXZ')
      fore.rotation.set(s > 0 ? -1.78 : -1.08, 0, 0)
    }
  }
  hips.position.y =
    support +
    (waist - thigh - shin) +
    0.052 * run * abs(roll) ** 3 +
    0.018 * down +
    0.032 * sin(pi * down)
}
