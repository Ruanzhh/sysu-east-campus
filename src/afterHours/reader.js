import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Bake all the rigid details on each joint into a single mesh.
export function reader(grain) {
  const root = new T.Group()
  const material = new T.MeshPhongMaterial({
    vertexColors: true,
    specular: 0x161915,
    shininess: 14,
  })
  // Most of the reader stands outside the torch. Keep a little cool light
  // on the folds, without raising the black level of the hair and trousers.
  material.onBeforeCompile = (shader) => {
    shader.uniforms.fibres = { value: grain }
    shader.vertexShader =
      'varying vec2 vFabric;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvFabric=vec2(position.x+.61*position.z,position.y);',
      )
    shader.fragmentShader =
      'varying vec2 vFabric; uniform sampler2D fibres;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      vec3 wool=texture2D(fibres,vFabric*vec2(.53,1.56)).rgb;
      float damp=texture2D(fibres,vFabric*.047).r;
      diffuseColor.rgb*=.6+wool.r*.33+damp*.36;`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `float rim = pow(1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
            totalEmissiveRadiance+=diffuseColor.rgb*vec3(.084,.117,.137)+vec3(.023,.034,.037)*rim;`,
        )
  }
  const cloth = 0x9ea99e,
    seam = 0x37413e,
    dark = 0x1b1c20,
    pale = 0xb4aea0
  const chunks = []
  function add(g, color, x = 0, y = 0, z = 0, tilt = 0, roll = 0) {
    const rgb = new T.Color(color),
      tint = new T.Color()
    const count = g.attributes.position.count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const v = g.attributes.position.getY(i)
      const wet = color === cloth && v > 0.65 ? T.MathUtils.smoothstep(v, 0.81, 0.94) : 1
      tint
        .copy(rgb)
        .multiplyScalar(0.36 + 0.64 * wet)
        .toArray(colors, i * 3)
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.deleteAttribute('uv')
    chunks.push(g.rotateX(tilt).rotateZ(roll).translate(x, y, z))
  }
  function joint(x = 0, y = 0, z = 0) {
    const part = new T.Mesh(mergeGeometries(chunks), material)
    chunks.length = 0
    part.position.set(x, y, z)
    part.castShadow = true
    part.receiveShadow = true
    root.add(part)
    return part
  }
  const oval = (color, x, y, z, w, h, d, tilt = 0, roll = 0) =>
    add(new T.SphereGeometry(1, 16, 12).scale(w, h, d), color, x, y, z, tilt, roll)
  const box = (color, x, y, z, w, h, d, roll = 0) =>
    add(new T.BoxGeometry(w, h, d), color, x, y, z, 0, roll)
  // Horizontal sections: height, half width, half depth, forward offset.
  // Shorter sections break up the fabric at the elbow, waist and collar.
  function folds(color, rows, hair = false) {
    const n = hair ? 88 : 32
    const g = new T.LatheGeometry(
      rows.map(([y, r]) => new T.Vector2(r, y)),
      n,
    )
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const angle = (Math.floor(i / rows.length) * Math.PI * 2) / n
      const [y, w, d, z] = rows[i % rows.length]
      const ridge = Math.sin(angle * (hair ? 29 : 9) + y * 7)
      const ripple = Math.sin(angle * (hair ? 37 : 14) - y * 4)
      const r = 1 + 0.047 * ridge + 0.028 * ripple
      const loose = hair ? Math.max(0, 1 - y / 0.19) : 0
      const fall = loose * (0.071 + 0.044 * ridge + 0.037 * ripple + 0.06 * Math.abs(Math.sin(angle)))
      p.setXYZ(
        i,
        w * r * Math.sin(angle),
        y - fall + (hair ? 0 : 0.006 * ripple),
        z + d * r * Math.cos(angle) + 0.39 * fall,
      )
    }
    g.computeVertexNormals()
    add(g, color)
  }
  folds(cloth, [
    [0.81, 0.202, 0.139, -0.029],
    [0.835, 0.206, 0.142, -0.029],
    [0.91, 0.196, 0.137, -0.021],
    [1.06, 0.158, 0.117, 0.001],
    [1.082, 0.172, 0.122, 0.003],
    [1.108, 0.162, 0.112, 0.008],
    [1.238, 0.175, 0.123, 0.036],
    [1.357, 0.197, 0.129, 0.045],
    [1.398, 0.216, 0.121, 0.047],
    [1.443, 0.184, 0.11, 0.052],
    [1.488, 0.084, 0.079, 0.067],
  ])
  oval(seam, 0, 1.467, 0.072, 0.127, 0.059, 0.108, 0.23)
  oval(pale, 0, 1.488, 0.087, 0.062, 0.081, 0.069, 0.28)
  for (const s of [-1, 1]) {
    box(seam, 0.046 * s, 1.298, 0.186, 0.013, 0.309, 0.009, -s * 0.304)
    box(0x57605b, 0.117 * s, 1.024, 0.107, 0.091, 0.012, 0.009, 0.296 * s)
  }
  box(dark, 0, 1.135, 0.19, 0.023, 0.031, 0.011)
  box(0xc2bca6, 0, 1.077, 0.19, 0.077, 0.112, 0.01, -0.06)
  box(seam, 0, 1.093, 0.197, 0.037, 0.046, 0.005, -0.06)
  box(0x435757, -0.003, 1.04, 0.197, 0.072, 0.012, 0.005, -0.06)
  const torso = joint()
  // Hair follows gravity past the jaw, even with the head tipped forward.
  oval(pale, 0, 0.12, 0.042, 0.099, 0.134, 0.109)
  folds(
    dark,
    [
      [0.019, 0.129, 0.161, 0.06],
      [0.115, 0.127, 0.15, 0.036],
      [0.198, 0.12, 0.14, 0.015],
      [0.26, 0.103, 0.12, 0.009],
      [0.302, 0.063, 0.069, 0],
      [0.318, 0, 0, 0],
    ],
    true,
  )
  const head = joint(0, 1.465, 0.093)
  head.rotation.set(0.456, 0, -0.093, 'YXZ')
  const legs = []
  for (const s of [-1, 1]) {
    folds(cloth, [
      [-0.67, 0.049, 0.05, 0.047],
      [-0.61, 0.052, 0.052, 0.041],
      [-0.599, 0.066, 0.063, 0.04],
      [-0.518, 0.063, 0.061, 0.028],
      [-0.364, 0.06, 0.061, -0.015],
      [-0.317, 0.073, 0.074, -0.026],
      [-0.29, 0.061, 0.065, -0.029],
      [-0.215, 0.079, 0.078, -0.018],
      [-0.067, 0.082, 0.097, 0.002],
      [0.015, 0.063, 0.081, 0.004],
      [0.052, 0.025, 0.052, 0],
      [0.059, 0, 0, 0],
    ])
    oval(seam, 0, -0.67, 0.047, 0.05, 0.014, 0.05)
    oval(pale, 0, -0.718, 0.061, 0.028, 0.07, 0.04)
    for (let j = 0; j < 4; j++)
      oval(
        pale,
        -0.008 * s,
        -0.79 + 0.008 * Math.abs(j - 1),
        0.032 + j * 0.018,
        0.011,
        0.058,
        0.009,
        -0.073,
        -s * 0.155,
      )
    oval(pale, -0.017 * s, -0.734, 0.098, 0.013, 0.039, 0.012, -0.3, -s * 0.33)
    const arm = joint(s * 0.188, 1.383, 0.043)
    arm.rotation.z = s * 0.087
    folds(dark, [
      [-0.445, 0.076, 0.077, 0.009],
      [-0.389, 0.076, 0.088, 0.018],
      [-0.336, 0.069, 0.076, 0.012],
      [-0.106, 0.09, 0.094, 0],
      [0.02, 0.087, 0.098, 0],
    ])
    const hip = joint(s * 0.096, 0.897, 0)
    folds(dark, [
      [-0.398, 0.071, 0.079, 0],
      [-0.367, 0.08, 0.083, 0],
      [-0.285, 0.068, 0.073, -0.004],
      [-0.111, 0.072, 0.079, 0],
      [-0.025, 0.076, 0.075, 0.01],
      [0.036, 0.062, 0.069, 0.009],
    ])
    const knee = joint(0, -0.418, 0)
    hip.add(knee)
    oval(dark, 0, 0, 0.05, 0.081, 0.059, 0.157)
    const ankle = joint(0, -0.423, 0)
    knee.add(ankle)
    legs.push({ hip, knee, ankle, arm, s })
  }
  // Bend just the returning knee. The shoe pitches independently, so
  // ground height follows the heel or toe instead of the ankle pivot.
  function stride(angle, phase = 0) {
    torso.rotation.x = 0
    torso.position.set(0, 0, 0)
    head.position.set(0, 1.465, 0.093)
    head.rotation.x = 0.456
    head.rotation.z = -0.093
    for (const { s, arm, hip } of legs) {
      arm.rotation.z = s * 0.087
      arm.position.z = 0.043
      hip.rotation.y = 0
    }
    let floor = Infinity
    for (const { hip, knee, ankle, arm, s } of legs) {
      const swing = -s * angle
      const lift = Math.max(0, s * phase)
      const bend = 0.92 * lift * lift
      const thigh = swing - 0.5 * bend,
        shin = thigh + bend
      const shoe = 0.64 * swing + 0.291 * lift
      hip.rotation.x = thigh
      knee.rotation.x = bend
      ankle.rotation.x = shoe - shin
      arm.rotation.x = -0.46 * swing - 0.046 + s * 0.03
      const y = 0.897 - 0.418 * Math.cos(thigh) - 0.423 * Math.cos(shin)
      floor = Math.min(
        floor,
        y - 0.05 * Math.sin(shoe) - Math.hypot(0.059 * Math.cos(shoe), 0.157 * Math.sin(shoe)),
      )
    }
    return floor
  }
  root.visible = false
  root.scale.setScalar(1.12)
  function sit() {
    // Hip on the red seat, thigh parallel to it, shin vertical. Both
    // shoes stay on the floor instead of intersecting the back rest.
    for (const { hip, knee, ankle, arm, s } of legs) {
      hip.rotation.order = 'YXZ'
      hip.rotation.y = s * 0.164
      hip.rotation.x = -1.49
      knee.rotation.x = 1.49
      ankle.rotation.x = 0
      arm.position.z = 0.175
      arm.rotation.x = -0.46
      arm.rotation.z = -s * 0.226
    }
    torso.rotation.x = 0.241
    torso.position.set(0, 0.025, -0.211)
    head.position.set(0, 1.424, 0.237)
    head.rotation.set(1.06, -0.118, -0.106, 'YXZ')
  }
  return { root, head, stride, sit }
}
