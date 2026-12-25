import * as T from 'three'
import { outfitParts, tints } from './looks.js'
const V = (...p) => new T.Vector3(...p),
  g = new T.SphereGeometry(1, 16, 12),
  white = 0xfff7e8,
  black = 0x201e23,
  pink = 0xf29d99,
  ginger = 0xd87935
const templates = new Map()
function model(pet, hat = 0, tint = 0) {
  const key = [pet, hat, tint].join()
  if (templates.has(key)) return templates.get(key).clone()
  const root = new T.Group()
  let parent = root
  function part(c, x, y, z, a, b, d, r = 0, geo = g) {
    let o = new T.Mesh(geo, new T.MeshStandardMaterial({ color: c, roughness: 0.74 }))
    o.position.set(x, y, z)
    o.scale.set(a, b, d)
    o.rotation.z = r
    parent.add(o)
    return o
  }
  function line(c, r, ...pts) {
    return part(
      c,
      0,
      0,
      0,
      1,
      1,
      1,
      0,
      new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p))), 30, r, 9),
    )
  }
  const sides = [-1, 1]
  function ear(s, x, y, z, a, b, c, inside = pink) {
    part(c, s * x, y, z, a, b, 0.22, -s * 0.33, new T.ConeGeometry(1, 2, 16))
    part(
      inside,
      s * x,
      y - 0.08,
      z + 0.095,
      a * 0.63,
      b * 0.69,
      0.16,
      -s * 0.33,
      new T.ConeGeometry(1, 2, 16),
    )
  }

  if (hat) {
    for (const s of sides) {
      if (hat === 1) {
        part(white, 0.58 * s, 2, 0.04, 0.245, 0.81, 0.18, -s * 0.27)
        part(tint, 0.595 * s, 2.04, 0.135, 0.161, 0.606, 0.12, -s * 0.27)
      }
      if (hat === 2) ear(s, 0.76, 1.63, 0.05, 0.48, 0.62, black, tint)
      if (hat === 3) {
        part(tint, 0.83 * s, 1.51, 0, 0.43, 0.45, 0.24)
        part(white, 0.83 * s, 1.51, 0.14, 0.27, 0.28, 0.15)
      }
    }
    if (hat === 4) {
      for (const s of sides) {
        part(tint, s * 0.46, 1.91, 0.36, 0.54, 0.36, 0.2, s * 0.35)
        part(tint, s * 0.29, 1.59, 0.44, 0.16, 0.31, 0.1, s * 0.57)
      }
      part(white, 0, 1.8, 0.54, 0.2, 0.21, 0.17)
    } else if (hat === 5) {
      for (const s of sides) {
        line(
          tint,
          0.106,
          [s * 0.58, 1.22, 0],
          [s * 0.8, 1.91, 0],
          [s * 1.22, 2.19, 0],
          [s * 1.31, 2.6, 0],
        )
        line(tint, 0.085, [s * 0.8, 1.9, 0], [s * 0.66, 2.15, 0], [s * 0.67, 2.44, 0])
        line(tint, 0.085, [s * 1.15, 2.16, 0], [s * 1.5, 2.2, 0], [s * 1.68, 2.38, 0])
        part(white, s * 0.69, 1.62, 0.08, 0.16, 0.16, 0.16)
      }
    } else if (hat === 6) {
      part(tint, 0, 1.72, 0, 0.78, 0.3, 0.78, 0, new T.CylinderGeometry(1, 0.84, 1, 16))
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4,
          x = 0.64 * Math.sin(a),
          z = 0.64 * Math.cos(a)
        part(tint, x, 2, z, 0.32, 0.55, 0.32, 0, new T.ConeGeometry(1, 1, 6))
        part(white, x, 2.26, z, 0.09, 0.09, 0.09)
      }
      part(0xe84d6c, 0, 1.77, 0.76, 0.14, 0.18, 0.09)
    } else if (hat === 7) {
      line(0x548444, 0.072, [0, 1.36, 0], [0.11, 1.85, 0], [0, 2.17, 0])
      part(tint, 0.4, 2.33, 0, 0.52, 0.2, 0.25, 0.44)
      part(tint, -0.31, 2.29, 0, 0.39, 0.17, 0.23, -0.45)
    }
    root.scale.setScalar(0.106)
    root.position.y = 0.132
  } else if (pet === 3) {
    const coal = 0x17171e,
      biscuit = 0xc5a181,
      cream = 0xe3d5be
    part(coal, 0, -0.44, -0.54, 0.81, 0.91, 1.19)
    part(coal, 0, -0.63, -1.28, 0.75, 0.71, 0.68)
    part(coal, 0, 0.01, 0.19, 0.709, 0.77, 0.73)
    part(cream, 0, 0.13, 0.528, 0.527, 0.588, 0.449)
    for (let s of sides) {
      for (let z of [-0.716, 0.498]) {
        parent = new T.Group()
        root.add(parent)
        parent.name = s * z > 0 ? 'left' : 'right'
        if (z > 0) {
          part(coal, s * 0.443, -0.78, 0.31, 0.245, 0.575, 0.303, s * 0.082)
          part(biscuit, s * 0.461, -1.199, 0.374, 0.165, 0.311, 0.202)
        } else part(coal, s * 0.551, -0.966, -1.04, 0.317, 0.486, 0.514)
        part(biscuit, s * 0.48, -1.443, z, 0.184, 0.115, 0.309)
        for (let j = -1; j < 2; j++)
          part(
            0x242125,
            s * 0.48 + 0.096 * j,
            -1.478,
            z + 0.255 - Math.abs(j) * 0.043,
            0.041,
            0.042,
            0.09,
          )
      }
    }
    for (const leg of root.children.filter((c) => c.name)) {
      leg.position.set(0, -0.72, leg.children[0].position.z)
      for (const m of leg.children) m.position.sub(leg.position)
    }
    parent = root
    const tail = new T.CatmullRomCurve3(
      [
        [0, -0.57, -1.63],
        [0.38, -0.93, -2.1],
        [1.01, -1.09, -2.03],
        [1.343, -0.819, -2.05],
        [1.53, -0.45, -2.12],
      ].map((a) => V(...a)),
    )
    const tube = new T.TubeGeometry(tail, 32, 0.14, 10)
    const points = tube.attributes.position
    for (let j = 0; j <= 32; j++) {
      const center = tail.getPointAt(j / 32)
      for (let k = 0; k <= 10; k++) {
        const i = j * 11 + k
        const v = new T.Vector3().fromBufferAttribute(points, i).lerp(center, (j / 32) ** 3)
        points.setXYZ(i, v.x, v.y, v.z)
      }
    }
    part(coal, 0, 0, 0, 1, 1, 1, 0, tube)
    parent = new T.Group()
    root.add(parent)
    parent.position.set(0, 0.637, 0.543)
    parent.rotation.set(-0.28, -0.056, -0.124)
    part(coal, 0, 0.208, 0, 0.904, 0.798, 0.775)
    part(coal, 0, -0.077, 0.097, 0.803, 0.524, 0.65)
    part(cream, 0, -0.303, 0.409, 0.596, 0.33, 0.527)
    for (let s of sides) {
      part(coal, s * 0.859, 0.388, -0.132, 0.338, 0.204, 0.213, -s * 0.48)
      part(0x82645a, s * 0.906, 0.35, -0.031, 0.219, 0.149, 0.156, -s * 0.57)
      part(coal, 0.824 * s, 0.472, -0.157, 0.34, 0.106, 0.231, -0.4 * s)
      part(biscuit, s * 0.435, 0.586, 0.554, 0.226, 0.116, 0.103, -s * 0.355)
      part(0x4b3832, s * 0.463, 0.258, 0.527, 0.294, 0.276, 0.206)
      part(0x100f16, s * 0.468, 0.27, 0.574, 0.231, 0.237, 0.201)
      part(0x242232, s * 0.468, 0.3, 0.649, 0.19, 0.166, 0.128)
      part(0x0c0a11, s * 0.465, 0.285, 0.667, 0.147, 0.145, 0.118)
      part(white, s * 0.458 - 0.053, 0.378, 0.765, 0.037, 0.04, 0.014)
      part(0x98add2, s * 0.46 + 0.038, 0.333, 0.781, 0.014, 0.014, 0.009)
      part(cream, s * 0.185, -0.108, 0.787, 0.307, 0.253, 0.344)
      line(
        0x493833,
        0.017,
        [0, -0.207, 1.085],
        [s * 0.162, -0.27, 1.069],
        [s * 0.358, -0.275, 1.015],
        [s * 0.486, -0.205, 0.849],
      )
    }
    part(0x252229, 0, 0.026, 1.108, 0.295, 0.216, 0.204)
    for (let s of sides) part(0x070709, s * 0.136, 0.04, 1.278, 0.071, 0.049, 0.036, s * 0.51)
    part(0x56525a, -0.041, 0.157, 1.258, 0.087, 0.015, 0.017)
  } else {
    const cat = pet === 1,
      cap = !cat,
      c = cap ? 0xad713e : white
    part(c, 0, -0.35, -0.34, cap ? 1.03 : 0.79, cap ? 0.88 : 1, cap ? 1.47 : 1.07)
    if (cat) {
      part(ginger, 0.1, -1.16, 1.26, 0.14, 0.14, 0.14)
      part(ginger, 0, -0.26, -0.67, 0.82, 0.99, 0.91)
      line(
        ginger,
        0.136,
        [0.22, -0.72, -1.12],
        [0.94, -1, -0.69],
        [1.06, -1.18, 0.55],
        [0.76, -1.18, 1.09],
        [0.1, -1.16, 1.26],
      )
    }
    if (!cap) part(white, 0, -0.32, 0.27, 0.56, 0.83, 0.48)
    for (let s of sides) {
      for (let z of [-0.97, 0.45]) {
        const leg = new T.Group()
        root.add(leg)
        leg.name = s * z > 0 ? 'left' : 'right'
        leg.position.set(s * 0.46, -0.6, z)
        part(c, s * 0.46, -0.87, z, 0.26, 0.48, 0.28)
        leg.attach(root.children.at(-1))
        part(cap ? 0x68432b : white, s * 0.46, -1.2, z + 0.1, 0.255, 0.18, 0.33)
        leg.attach(root.children.at(-1))
      }
    }
    part(c, 0, 0.54, 0.51, cap ? 0.76 : 0.96, cap ? 0.85 : 0.88, 0.82)
    if (cat)
      for (let s of sides) {
        ear(s, 0.643, 1.28, 0.43, 0.356, 0.58, ginger)
        part(ginger, 0.46 * s, 1.06, 0.62, 0.46, 0.36, 0.564, s * -0.33)
      }
    for (let s of sides) {
      if (cap) {
        part(0x583521, s * 0.56, 1.21, 0.27, 0.155, 0.215, 0.113, -s * 0.5)
        part(0x895631, s * 0.56, 1.2, 0.34, 0.1, 0.15, 0.08)
      }
      let x = cap ? 0.555 : 0.427,
        y = cap ? 0.86 : 0.627,
        z = cap ? 0.987 : 1.216
      if (cat) part(s === 1 ? 0x4895be : 0x93ae61, s * x, y, z, 0.191, 0.194, 0.093)
      part(
        0x171319,
        s * x,
        y,
        z + (cat ? 0.06 : 0),
        cat ? 0.066 : cap ? 0.087 : 0.195,
        cat ? 0.15 : cap ? 0.085 : 0.195,
        cat ? 0.047 : 0.111,
      )
      part(white, s * x - 0.035, y + 0.051, z + 0.103, 0.032, 0.032, 0.021)
    }
    if (cap) {
      part(0x8d5835, 0, 0.436, 1.241, 0.64, 0.57, 0.564)
      for (let s of sides) part(0x41261e, s * 0.19, 0.611, 1.77, 0.078, 0.048, 0.045, s * 0.29)
      line(0x472a1d, 0.018, [-0.42, 0.216, 1.605], [0, 0.19, 1.75], [0.42, 0.216, 1.605])
      part(0xf68b0d, 0, 1.563, 0.51, 0.292, 0.26, 0.287)
      part(0x649331, 0.134, 1.84, 0.52, 0.169, 0.048, 0.105, 0.4)
    } else {
      for (let s of sides) {
        part(white, s * 0.2, 0.245, 1.263, 0.32, 0.267, 0.235)
        line(
          0x422e27,
          0.017,
          [0, 0.277, 1.494],
          [s * 0.157, 0.156, 1.49],
          [s * 0.298, 0.173, 1.483],
          [s * 0.396, 0.215, 1.45],
        )
        if (cat)
          for (let j = -1; j <= 1; j++)
            line(
              0xbeb4a2,
              0.008,
              [s * 0.285, 0.29 + j * 0.054, 1.467],
              [s * 0.656, 0.288 + j * 0.102, 1.407],
              [s * 1.047, 0.246 + j * 0.189, 1.28],
            )
      }
      part(pink, 0, 0.394, 1.472, 0.129, 0.088, 0.079)
    }
  }
  templates.set(key, root)
  return root.clone()
}
export function decorate(rig, code) {
  const { hat, color } = outfitParts(code)
  if (rig.headwear === hat * 10 + color) return
  rig.headwear = hat * 10 + color
  rig.accessory?.removeFromParent()
  rig.accessory = hat ? model(0, hat, tints[color]) : null
  if (rig.accessory) rig.head.add(rig.accessory)
}
export function petModel(id) {
  return model(id)
}
export function follower(scene) {
  let pet = 0,
    body,
    phase = 0
  function remove() {
    body?.removeFromParent()
    body = null
    pet = 0
  }
  function step(id, x, z, yaw, floor, dt) {
    if (id !== pet) {
      remove()
      if (!id) return
      pet = id
      body = model(id)
      body.scale.setScalar(id === 2 ? 0.22 : 0.17)
      scene.add(body)
      body.visible = false
    }
    if (!body) return
    const a = x - 0.87 * Math.sin(yaw) + 0.55 * Math.cos(yaw),
      b = z - 0.87 * Math.cos(yaw) - 0.55 * Math.sin(yaw)
    const pos = body.position,
      d = Math.hypot(a - pos.x, b - pos.z)
    const snap = !body.visible || d > 6
    const k = snap ? 1 : 1 - Math.exp(-dt * 6)
    pos.x += (a - pos.x) * k
    pos.z += (b - pos.z) * k
    const y = floor(pos.x, pos.z)
    body.visible = Math.abs(y - floor(x, z)) < 0.65
    phase += snap ? 0 : d * k * 7
    const stride = Math.min(1, d * 3) * Math.sin(phase)
    body.rotation.y = d > 0.22 && !snap ? Math.atan2(a - pos.x, b - pos.z) : yaw
    pos.y = y + (id === 3 ? 1.56 : 1.38) * body.scale.x + 0.025 * Math.abs(stride)
    for (const leg of body.children)
      if (leg.name) leg.rotation.x = (leg.name === 'left' ? 1 : -1) * stride * 0.52
  }
  return { remove, step }
}
