// Lightweight jointed figures. Each outfit is baked once. One skinned mesh
// per person keeps a group of pedestrians from costing a draw per limb.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { poseStreet } from './duelPose.js'
import {
  T,
  group,
  combine,
  mesh,
  box,
  cyl,
  rod,
  white,
  dark,
  cream,
  clamp,
  sin,
  cos,
  pi,
  abs,
  lerp,
} from './engine.js'

import { dyes, outfitParts, validOutfit } from './looks.js'
import { portrait } from './portraits.js'
import { campusLook, campusHead, campusClothes, flattenDetails, forgotten, xDetails } from './campusCast.js'
const kit = [
  // jacket, trim, trousers, hair, skin, bag
  [0xffb128, 0xf37a29, 0x243b54, 0x29303d, 0xffb780, 0x117b76],
  [0xd95540, 0xf39c68, 0x314863, 0x493232, 0xeaa272, 0x34414d],
  [0x398b80, 0x8bc5b1, 0x313d56, 0x242c38, 0xf4ad78, 0xbd683e],
  [0xe3b454, 0xffe4a1, 0x465472, 0x352c2c, 0xffc99e, 0x4c6b93],
  [0x5069ae, 0x90bad7, 0x233448, 0x43302b, 0xe09c69, 0x7b4536],
  [0xd7e5e4, 0x55917a, 0x374a4d, 0x293040, 0xf3b882, 0xc08246],
  [0x9a79b7, 0xd6b9c8, 0x313951, 0x532f29, 0xf8b98d, 0x304861],
  [0x12858a, 0x16424b, 0x263245, 0x15161d, 0xe5ac8b, 0x182334],
  [0x19243b, 0x101929, 0x344059, 0x191820, 0xd99a72, 0xebe7da],
  [0x1e1e25, 0x121217, 0x2c3441, 0x15161d, 0xe1a37e, 0x383842],
  [0x191a20, 0x33343a, 0x998775, 0x191920, 0xe0a17b, 0x17171a],
  [0xbab9b7, 0x969798, 0x38393f, 0x151518, 0xe7ad8b, 0x32343b],
  [0x78bcae, 0xffe4bb, 0x33435f, 0x432c32, 0xffc298, 0x98543e],
]
const mat = new T.MeshLambertMaterial({ vertexColors: true })
const bead = new T.SphereGeometry(1, 10, 7)
// A tapered two-tone surface follows the cheeks. Bake it into the same
// skinned mesh as the face so NPCs and close-up shots use the same lips.
const face = new T.SphereGeometry(1, 28, 20)
function lips(p, girl) {
  for (const side of sides) {
    const patch = new T.PlaneGeometry(1, 1, 18, 3)
    const { position, uv } = patch.attributes
    for (let i = 0; i < position.count; i++) {
      const t = 2 * uv.getX(i) - 1
      const x = t * (girl ? 0.026 : 0.028)
      const v = uv.getY(i) - (side < 0 ? 1 : 0)
      const bow = 0.004 + 0.0025 * Math.exp(-(((abs(t) - 0.32) / 0.22) ** 2))
      const y = 0.057 + 0.005 * t * t + v * (side > 0 ? bow : 0.006) * (1 - t * t)
      const z =
        0.02 + 0.13 * Math.sqrt(1 - (x / (girl ? 0.125 : 0.133)) ** 2 - ((y - 0.13) / 0.159) ** 2)
      position.setXYZ(i, x, y, z + 0.0008 + 0.001 * (1 - t * t) * (1 - abs(v)))
    }
    patch.computeVertexNormals()
    const color = side > 0 ? (girl ? 0x98434a : 0x89483b) : girl ? 0xdb7774 : 0xc6755e
    mesh(patch, color, 0, 0, 0, 1, 1, 1, 0, 0, 0, p)
  }
}
const helmet = new T.SphereGeometry(1, 16, 8, 0, 2 * pi, 0, pi / 2 + 0.079)
const taper = new T.CylinderGeometry(1, 0.85, 1, 10)
const tube = (p, c, x, y, z, w, h, d) => mesh(taper, c, x, y, z, w, h, d, 0, 0, 0, p)
const soft = (p, c, x, y, z, w, h, d) => mesh(bead, c, x, y, z, w, h, d, 0, 0, 0, p)
const cache = new Map()
const waist = 0.9,
  neck = 0.532,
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
function outfit(index, ride, rig, corner, sport, shirtStyle = 0, dye = 0, campus) {
  const fighter = corner !== undefined && !sport
  const keeper = sport === 'keeper'
  const look=campus===undefined?null:campusLook(campus)
  const [shirt, trim, trousers, hair, skin, pack] = look ? [look.shirt,look.trim,look.pants,null,look.skin,look.bag] : kit[index]
  const [cloth, edge, pants, bag] = sport
    ? fieldKits[corner + (keeper ? 2 : 0)]
    : fighter
      ? ringKits[corner]
      : [dyes[dye][1] ?? shirt, dye ? (dye === 1 ? 0x33435f : cream) : trim, trousers, pack]
  const girl = index === 12
  const custom = index >= 7 && !girl
  const parts = []
  function part(bone, paint) {
    const shape = new T.Group()
    paint(shape)
    combine(shape, mat)
    const geo = shape.children[0].geometry.applyMatrix4(bone.matrixWorld)
    const count = geo.attributes.position.count
    const joints = new Uint16Array(count * 4),
      weights = new Float32Array(count * 4)
    const joint = rig.bones.indexOf(bone)
    for (let i = 0; i < count; i++) {
      joints[i * 4] = joint
      weights[i * 4] = 1
    }
    geo.setAttribute('skinIndex', new T.BufferAttribute(joints, 4))
    geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
    parts.push(geo)
  }
  const hoodie = shirtStyle === 1 || (!shirtStyle && [0, 2, 4].includes(index))
  const short = shirtStyle === 3
  const pony = girl || index === 1 || index === 6 || (fighter && corner === 1)
  const glasses = index === 2 || index === 5
  part(rig.hips, (p) => {
    soft(p, pants, 0, 0.005, 0, 0.199, 0.119, 0.131)
  })
  part(rig.body, (p) => {
    tube(p, cloth, 0, 0.243, 0, 0.218, 0.428, 0.137)
    soft(p, cloth, 0, 0.409, 0, 0.225, 0.085, 0.14)
    tube(p, edge, 0, 0.045, 0, 0.211, 0.07, 0.149)
    cyl(skin, 0, 0.517, 0, 0.067, 0.124, p)
    if (sport) {
      cyl(edge, 0, 0.477, 0, 0.094, 0.024, p)
      box(white, -0.106, 0.38, 0.119, 0.055, 0.046, 0.018, 0, p)
      for (const s of sides) {
        rod(edge, [s * 0.15, 0.46, 0.065], [s * 0.193, 0.41, 0.04], 0.019, p)
        rod(bag, [s * 0.17, 0.078, 0], [s * 0.208, 0.419, 0], 0.02, p)
      }
      return
    }
    if (fighter) {
      // Competition jackets, no backpack. The diagonal lapels and tied
      // belt stay on the rig rather than sliding across the shirt.
      for (const s of sides) {
        rod(edge, [s * 0.13, 0.47, 0.094], [-s * 0.06, 0.22, 0.136], 0.022, p)
        rod(white, [s * 0.2, 0.44, 0], [s * 0.08, 0.47, 0.075], 0.018, p)
      }
      box(dark, 0, 0.063, 0.016, 0.4, 0.07, 0.272, 0, p)
      box(edge, 0, 0.062, 0.157, 0.095, 0.077, 0.046, 0, p)
      rod(edge, [0.013, 0.06, 0.17], [0.105, -0.105, 0.178], 0.024, p)
      rod(dark, [-0.013, 0.06, 0.172], [-0.048, -0.129, 0.174], 0.022, p)
      return
    }
    if (look) campusClothes(p,campus)
    if (shirtStyle === 2) {
      soft(p, edge, 0, 0.478, 0.014, 0.115, 0.028, 0.113)
      box(edge, 0, 0.239, 0.137, 0.018, 0.408, 0.012, 0, p)
      for (let i = 0; i < 5; i++) soft(p, dark, 0, 0.1 + 0.073 * i, 0.145, 0.009, 0.009, 0.005)
      for (const y of [0.04, 0.062]) tube(p, cloth, 0, y, 0, 0.216, 0.011, 0.152)
      box(cream, -0.104, 0.34, 0.123, 0.078, 0.084, 0.019, 0, p)
      box(cloth, -0.104, 0.34, 0.135, 0.052, 0.054, 0.009, 0, p)
      return
    }
    if (short) {
      soft(p, edge, 0, 0.473, 0.025, 0.113, 0.022, 0.112)
      for (let j = 0; j < 3; j++)
        box(edge, 0, 0.301 - 0.05 * j, 0.133, 0.23 - 0.042 * j, 0.023, 0.014, 0, p)
      return
    }
    if (custom && !shirtStyle) {
      soft(p, cloth, 0, 0.423, -0.099, 0.212, 0.099, 0.161)
      soft(p, edge, 0, 0.431, 0.094, 0.101, 0.054, 0.073)
      for (const s of sides) {
        const collar = soft(p, cloth, s * 0.085, 0.381, 0.11, 0.051, 0.135, 0.049)
        collar.rotation.z = -s * 0.51
        if (index === 7) {
          rod(bag, [s * 0.16, 0.465, 0.079], [s * 0.167, 0.123, 0.083], 0.027, p)
          rod(bag, [s * 0.16, 0.465, 0.079], [s * 0.141, 0.439, -0.162], 0.026, p)
        } else rod(edge, [s * 0.078, 0.403, 0.159], [s * 0.052, 0.215, 0.149], 0.007, p)
      }
      if (index === 7) box(bag, 0, 0.26, -0.162, 0.332, 0.341, 0.153, 0, p)
      return
    }
    if (hoodie) {
      soft(p, edge, 0, 0.456, -0.081, 0.21, 0.086, 0.142)
      soft(p, cloth, 0, 0.49, -0.091, 0.191, 0.068, 0.122)
      box(cream, 0, 0.243, 0.131, 0.014, 0.406, 0.017, 0, p)
      for (const s of sides) {
        rod(cream, [s * 0.079, 0.461, 0.093], [s * 0.055, 0.346, 0.152], 0.008, p)
        box(dark, s * 0.055, 0.336, 0.153, 0.014, 0.026, 0.01, 0, p)
      }
    } else {
      soft(p, edge, 0, 0.475, 0.026, 0.108, 0.024, 0.102)
      box(white, 0, 0.283, 0.128, 0.385, 0.075, 0.024, 0, p)
    }
    // Small enamel school badge, piping, padded straps and a zipped pocket.
    box(cream, -0.118, 0.371, 0.125, 0.063, 0.058, 0.019, 0, p)
    box(bag, -0.118, 0.374, 0.136, 0.043, 0.026, 0.009, 0, p)
    if (girl || index === 4 || index === 6) {
      rod(bag, [-0.151, 0.478, 0.084], [0.181, 0.126, 0.11], 0.028, p)
      box(bag, 0.145, 0.114, 0.112, 0.168, 0.157, 0.078, -0.31, p)
    } else if (index !== 3) {
      for (const s of sides) {
        rod(bag, [s * 0.141, 0.465, -0.174], [s * 0.149, 0.477, 0.112], 0.031, p)
        rod(bag, [s * 0.149, 0.477, 0.112], [s * 0.17, 0.144, 0.077], 0.026, p)
        box(0x2b4146, s * 0.144, 0.151, -0.169, 0.036, 0.157, 0.077, 0, p)
        box(cream, s * 0.162, 0.255, 0.109, 0.031, 0.033, 0.021, 0, p)
      }
      soft(p, bag, 0, 0.357, -0.17, 0.177, 0.119, 0.085)
      box(bag, 0, 0.239, -0.173, 0.34, 0.298, 0.169, 0, p)
      soft(p, bag, 0, 0.101, -0.169, 0.17, 0.053, 0.084)
      box(0x123f48, 0, 0.179, -0.265, 0.31, 0.149, 0.051, 0, p)
      box(0x255758, 0, 0.183, -0.292, 0.281, 0.101, 0.012, 0, p)
      box(cream, 0, 0.187, -0.301, 0.088, 0.039, 0.012, 0, p)
      box(0x183944, 0, 0.312, -0.265, 0.3, 0.017, 0.014, 0, p)
      box(0xf9c669, 0.091, 0.291, -0.28, 0.021, 0.056, 0.019, 0, p)
      if (!index) box(0xf9c669, 0, 0.377, -0.258, 0.047, 0.047, 0.014, 0, p)
    }
  })
  part(rig.head, (p) => {
    if(look) return flattenDetails(p,h=>campusHead(h,campus))
    if (custom) portrait(p, index, skin, ride)
    else {
      mesh(face, skin, 0, 0.13, 0.02, girl ? 0.125 : 0.133, 0.159, 0.13, 0, 0, 0, p)
      soft(p, skin, 0, 0.103, 0.144, 0.021, 0.019, 0.021)
      lips(p, girl)
      for (const s of sides) {
        soft(p, skin, s * 0.127, 0.115, 0.003, 0.031, 0.043, 0.034)
        soft(p, dark, s * 0.054, 0.133, 0.14, girl ? 0.014 : 0.012, 0.018, 0.012)
        if (girl) {
          soft(p, white, s * 0.054 - 0.004, 0.139, 0.151, 0.0035, 0.0035, 0.002)
          soft(p, hair, s * 0.119, 0.111, 0.064, 0.02, 0.095, 0.027).rotation.z = s * 0.06
        }
        box(hair, s * 0.055, 0.166, 0.13, 0.039, 0.009, 0.016, 0, p)
        if (glasses) {
          box(0x233440, s * 0.061, 0.136, 0.148, 0.102, 0.064, 0.019, 0, p)
          box(0x8bb5bc, s * 0.061, 0.14, 0.159, 0.078, 0.041, 0.006, 0, p)
          box(dark, s * 0.11, 0.135, 0.091, 0.012, 0.012, 0.11, 0, p)
        }
      }
      if (glasses) box(dark, 0, 0.139, 0.153, 0.05, 0.016, 0.01, 0, p)
    }
    if (ride) {
      soft(p, hair, 0, 0.124, -0.077, 0.137, 0.099, 0.073)
      mesh(helmet, cream, 0, 0.187, -0.011, 0.176, 0.199, 0.182, 0, 0, 0, p)
      mesh(helmet, edge, 0, 0.19, -0.011, 0.041, 0.203, 0.185, 0, 0, 0, p)
      soft(p, dark, 0, 0.181, 0.086, 0.178, 0.032, 0.163)
      soft(p, cream, 0, 0.2, 0.137, 0.173, 0.033, 0.145)
      for (const s of sides) {
        soft(p, cream, s * 0.133, 0.095, -0.034, 0.042, 0.078, 0.061)
        rod(dark, [s * 0.127, 0.105, 0.016], [s * 0.055, 0.007, 0.081], 0.012, p)
      }
    } else if (!custom) {
      soft(p, hair, 0, 0.191, -0.029, 0.151, 0.127, 0.138)
      soft(p, hair, 0, 0.119, -0.084, 0.131, 0.1, 0.079)
      for (const s of sides) soft(p, hair, 0.12 * s, 0.166, -0.015, 0.033, 0.074, 0.08)
      soft(p, hair, -0.045, 0.237, 0.087, 0.101, 0.056, 0.066)
      soft(p, hair, 0.063, 0.224, 0.098, 0.078, 0.054, 0.051)
      if (pony) {
        soft(p, hair, 0, 0.146, -0.182, 0.074, 0.083, 0.079)
        soft(p, edge, 0, 0.114, -0.199, 0.067, 0.041, 0.062)
        soft(p, hair, 0, 0.029, -0.201, 0.074, 0.114, 0.071)
        if (girl) {
          soft(p, hair, 0, -0.049, -0.215, 0.056, 0.095, 0.052)
          for (const s of sides)
            soft(p, edge, s * 0.054, 0.128, -0.215, 0.05, 0.035, 0.032).rotation.z = s * 0.42
        }
      } else if (index === 3 || index === 4) {
        soft(p, edge, 0, 0.258, -0.017, 0.163, 0.085, 0.153)
        soft(p, edge, 0, 0.225, 0.105, 0.15, 0.018, 0.141)
        box(white, 0, 0.281, 0.127, 0.056, 0.04, 0.011, 0, p)
      } else {
        for (let i = -1; i <= 1; i++) soft(p, hair, i * 0.076, 0.237, -0.066, 0.07, 0.066, 0.082)
      }
    }
    if (fighter && !custom) {
      tube(p, bag, 0, 0.201, 0, 0.156, 0.046, 0.156)
      soft(p, edge, 0.09, 0.197, -0.137, 0.042, 0.045, 0.04)
      for (const s of sides)
        rod(bag, [0.09, 0.197, -0.147], [0.125, 0.145 + 0.05 * s, -0.283 + s * 0.036], 0.018, p)
    }
  })
  for (const [i, s] of sides.entries()) {
    const { arm, fore, leg, knee, shoe } = rig.sides[i]
    part(arm, (p) => {
      if (sport || short) {
        const sleeve = sport === 'basketball' ? 0 : keeper ? upper : 0.165
        soft(p, sleeve ? cloth : skin, 0, 0, 0, 0.089, 0.086, 0.086)
        tube(p, skin, 0, -upper / 2, 0, 0.081, upper, 0.079)
        soft(p, keeper ? cloth : skin, 0, -upper, 0, 0.074, 0.074, 0.074)
        if (sleeve) {
          tube(p, cloth, 0, -sleeve / 2, 0, 0.097, sleeve, 0.094)
          tube(p, edge, 0, -sleeve, 0, 0.094, 0.027, 0.093)
        }
        return
      }
      const sleeveColor =
        shirtStyle === 2 ? edge : !fighter && index === 7 && !shirtStyle && !dye ? 0x283552 : cloth
      soft(p, sleeveColor, 0, 0, 0, 0.091, 0.088, 0.088)
      tube(p, sleeveColor, 0, -upper / 2, 0, 0.089, upper, 0.086)
      tube(p, edge, 0, -0.178, 0, 0.09, 0.06, 0.09)
      soft(p, sleeveColor, 0, -upper, 0, 0.076, 0.077, 0.075)
    })
    part(fore, (p) => {
      if (fighter) {
        tube(p, skin, 0, -0.091, 0, 0.076, 0.173, 0.071)
        tube(p, white, 0, -0.172, 0, 0.074, 0.082, 0.08)
        tube(p, dark, 0, -0.217, 0, 0.084, 0.061, 0.084)
        soft(p, bag, 0, -0.306, 0.006, 0.11, 0.13, 0.115)
        soft(p, cloth, -s * 0.08, -0.292, 0.073, 0.05, 0.07, 0.058)
        tube(p, edge, 0, -0.265, 0, 0.111, 0.026, 0.11)
        return
      }
      tube(
        p,
        short || (sport && !keeper) ? skin : shirtStyle === 2 ? edge : cloth,
        0,
        -0.119,
        0,
        0.075,
        0.24,
        0.076,
      )
      tube(p, short ? skin : shirtStyle === 2 ? cloth : edge, 0, -0.238, 0, 0.066, 0.058, 0.071)
      if (keeper) {
        soft(p, white, 0, -0.312, 0.012, 0.093, 0.118, 0.08)
        soft(p, edge, -s * 0.061, -0.291, 0.041, 0.046, 0.057, 0.045)
        return
      }
      soft(p, skin, 0, -lower, 0, 0.065, 0.079, 0.067)
      soft(p, skin, -s * 0.045, -0.284, 0.047, 0.032, 0.047, 0.039)
    })
    part(leg, (p) => {
      if (sport) {
        tube(p, skin, 0, -thigh / 2, 0, 0.098, thigh, 0.099)
        soft(p, skin, 0, -thigh, 0, 0.087, 0.086, 0.096)
        tube(p, pants, 0, -0.143, 0, 0.11, 0.285, 0.118)
        tube(p, bag, 0, -0.273, 0, 0.106, 0.034, 0.112)
        box(bag, s * 0.101, -0.141, 0, 0.022, 0.26, 0.047, 0, p)
        return
      }
      tube(p, pants, 0, -thigh / 2, 0, 0.105, thigh, 0.114)
      soft(p, pants, 0, -thigh, 0, 0.091, 0.085, 0.099)
      if (fighter) box(bag, s * 0.094, -0.204, 0, 0.022, 0.32, 0.047, 0, p)
      else box(pants, s * 0.082, -0.18, 0, 0.037, 0.133, 0.127, 0, p)
    })
    part(knee, (p) => {
      if (sport) {
        const sock = sport === 'basketball' ? 0.13 : 0.267
        tube(p, skin, 0, -0.176, 0, 0.085, 0.355, 0.093)
        tube(p, white, 0, -0.37 + sock / 2, 0, 0.084, sock, 0.092)
        tube(p, cloth, 0, -0.38 + sock, 0, 0.088, 0.026, 0.095)
        return
      }
      tube(p, pants, 0, -0.177, 0, 0.09, 0.357, 0.094)
      if (fighter) box(bag, s * 0.08, -0.136, 0, 0.028, 0.23, 0.047, 0, p)
      tube(p, 0x192f43, 0, -0.331, 0, 0.079, 0.053, 0.085)
      cyl(white, 0, -0.369, 0, 0.065, 0.061, p)
    })
    part(shoe, (p) => {
      soft(p, white, 0, -0.014, 0.038, 0.091, 0.066, 0.143)
      tube(p, 0xdce2d9, 0, -0.061, 0.04, 0.093, 0.049, 0.147)
      soft(p, edge, 0, -0.023, -0.079, 0.063, 0.035, 0.029)
      for (const dz of [-0.015, 0.015])
        box(edge, s * 0.084, -0.016, 0.034 + dz, 0.011, 0.029, 0.016, 0, p)
    })
  }
  return mergeGeometries(parts)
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
    const arm = joint(body, s * 0.215, 0.423, 0)
    const fore = joint(arm, 0, -upper, 0)
    const leg = joint(hips, s * (ride ? 0.181 : 0.108), 0, 0)
    const knee = joint(leg, 0, -thigh, 0)
    const shoe = joint(knee, 0, -shin, 0)
    return { arm, fore, leg, knee, shoe }
  })
  const rig = { p, body, head, hips, sides: limbs, bones }
  hips.updateMatrixWorld(true)
  const variant = (style) =>
    corner !== undefined ? (sport || 'ring') + corner + ':' + style : ride ? 'rider' + style : style
  // Only cache the original outfits globally. A custom cut belongs to its
  // wearer, so browsing all colours never retains dozens of detailed heads.
  const campus = garment?.campus
  const key = campus === undefined ? variant(index) : 'campus' + campus
  let geometry
  if (campus !== undefined) {
    const look = campusLook(campus)
    rig.campus = campus
    p.scale.x = look.width
    if (!cache.has(key)) cache.set(key, outfit(index, false, rig, undefined, undefined, look.cut, 0, campus))
    geometry = cache.get(key)
  } else if (garment) {
    geometry = outfit(index, ride, rig, corner, sport, garment.shirt, garment.dye)
  } else {
    if (!cache.has(key)) cache.set(key, outfit(index, ride, rig, corner, sport))
    geometry = cache.get(key)
  }
  const model = new T.SkinnedMesh(geometry, mat)
  let wearing = campus===undefined?index:-1,
    cut = 0,
    tint = 0
  rig.setStyle = (style, code = 0) => {
    const { shirt, dye } = outfitParts(corner === undefined && validOutfit(code) ? code : 0)
    if (wearing === style && cut === shirt && tint === dye) return
    const id = variant(style)
    let next = cache.get(id)
    if (shirt || dye || !next) {
      const neutral = makePerson(style, ride, corner, sport, shirt || dye ? { shirt, dye } : null)
      next = neutral.p.children.find((o) => o.isSkinnedMesh).geometry
      neutral.p.removeFromParent()
      neutral.skeleton.dispose()
    }
    if(wearing===-1){p.scale.x=1;rig.campus=undefined}
    if (cut || tint) model.geometry.dispose()
    model.geometry = next
    wearing = style
    cut = shirt
    tint = dye
  }
  model.add(hips)
  model.bind(new T.Skeleton(bones))
  rig.skeleton = model.skeleton
  model.castShadow = true
  // Visibility is distance-limited in the street simulation. A static
  // bounding sphere is not reliable when the character falls or lunges.
  model.frustumCulled = false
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
  return makePerson(9,false,undefined,undefined,{campus})
}
export function makeX(mode='shadow'){
  const rig=makeNPC(forgotten)
  xDetails(rig,mode)
  return rig
}
const smooth = (t) => {
  t = clamp(t, 0, 1)
  return t * t * (3 - 2 * t)
}
export const contactTime = 0.38

// All motion is sampled at simulation time. Torso rotation carries the
// backpack, head and both shoulders. A falling actor keeps its foot anchor.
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
  hips.position.set(-side * (dodge * 0.117 + kick * 0.08), 0, strike * 0.097)
  let support = 0
  body.rotation.set(
    0.152 * move +
      0.2 * tuck +
      0.34 * brace +
      0.129 * run +
      0.226 * strike -
      0.53 * kick -
      0.319 * hurt -
      1.376 * down +
      0.211 * dodge +
      0.057 * guard,
    -0.113 * roll + bodyTurn,
    -0.075 * sidestep +
      0.043 * roll +
      0.051 * wave +
      side * (0.287 * dodge + 0.103 * hurt) +
      0.102 * down,
    'XYZ',
  )
  body.position.y = 0.004 * sin(time * 2.7) * (1 - move)
  head.rotation.set(
    -0.114 * move - 0.123 * run + 0.197 * down - 0.15 * hurt + 0.082 * wave * sin(t * pi * 4),
    -0.63 * bodyTurn + 0.061 * roll,
    side * 0.13 * hurt - 0.064 * wave,
  )
  for (const [i, { arm, fore, leg, knee, shoe }] of rig.sides.entries()) {
    const s = sides[i]
    const swingLeg = roll * s
    const kneeLift = stride * Math.max(0, -s * cos(phase)) ** 2
    const bend =
      0.09 * stride +
      kneeLift * (0.74 + 0.59 * run) +
      guard * (0.42 - 0.12 * s) +
      0.54 * warn +
      1.19 * dodge +
      0.77 * hurt
    let hip = lerp(step * swingLeg * (1 - abs(sidestep)) - 0.5 * bend + 0.234 * guard * s, -1.49, down)
    const spread =
      s * (0.033 + 0.126 * guard + 0.147 * down + 0.141 * dodge + 0.16 * abs(sidestep)) +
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
    leg.rotation.set(hip, 0, spread, 'XYZ')
    knee.rotation.x = kneeAngle
    // Cancel hip and knee rotation on a planted sole. Use the lower ankle
    // as the support point, even during crouches and the recovery motion.
    shoe.quaternion.copy(leg.quaternion).multiply(knee.quaternion).invert()
    shoe.rotateX(0.29 * kneeLift - 1.49 * down - (s === side ? 0.88 * kick : 0))
    const reach =
      cos(hip) * cos(spread) * (thigh + shin * cos(kneeAngle)) - shin * sin(hip) * sin(kneeAngle)
    support = Math.max(support, reach)
    let x = -swingLeg * (0.45 + 0.39 * run) + 0.075 * move + 0.042 * s * sin(time * 2.35) * (1 - move),
      z = s * 0.13,
      elbow = -0.173 - move * (0.358 + 0.524 * run)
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
    0.066 * run * abs(roll) ** 3 +
    0.018 * down +
    0.032 * sin(pi * down)
}
