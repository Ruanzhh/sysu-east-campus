import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { finish as m } from './light.js'

// The wrist starts between two real runs of journals. Viewed from the
// opposite aisle the gap opens again once the hand and book have withdrawn.
export function reachThrough(f, b, x, z) {
  const y = 1.493
  const slide = f.slide(0, -0.168, () => {
    b.box(0x27584b, -0.258, y + 0.177, 0.183, 0.087, 0.353, 0.246, 0, m.cloth)
    b.box(0xdbc997, -0.258, y + 0.354, 0.175, 0.077, 0.003, 0.222, 0, m.pages)
    b.box(0x22453b, -0.258, y + 0.176, 0.298, 0.09, 0.356, 0.024, 0, m.cloth)
    b.panel(-0.258, y + 0.176, 0.311, 0.09, 0.356, 0, 'spine|30|1')
  })
  b.light(-0.21, 0.44, 1.31, 0xa0c9ca, 0.43, 1.14)
  b.light(-2.473, 0.25, 2.81, 0xb7e5ff, 0.77, 1.74, (dx, dz) =>
    T.MathUtils.smoothstep(dz - 0.636 * dx, -0.36, 0.18),
  )
  b.light(2.62, 0.64, 1.58, 0xe7a064, 0.31)
  const group = new T.Group()
  group.name = '夹层'
  group.position.set(x - 0.119, y + 0.195, z + 0.193)
  f.attach(group)
  const skin = new T.MeshPhongMaterial({ vertexColors: true, specular: 0x211f19, shininess: 31 })
  skin.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance += diffuseColor.rgb * (.07 + .18*max(0.,normal.y + .31*normal.z));',
    )
  }
  function tint(g, colour) {
    const rgb = new T.Color(colour)
    const colors = new Float32Array(3 * g.attributes.position.count)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    return g
  }
  function oval(c, x, y, z, w, h, d) {
    return tint(new T.SphereGeometry(1, 16, 10).scale(w, h, d).translate(x, y, z), c)
  }
  function joint(shapes) {
    const mesh = new T.Mesh(mergeGeometries(shapes), skin)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  joint([
    oval(0x654737, 0.011, 0, -0.028, 0.061, 0.094, 0.116),
    oval(0x624337, 0.026, 0.005, -0.147, 0.054, 0.073, 0.137),
    oval(0x343332, 0.029, 0, -0.258, 0.063, 0.084, 0.113),
    oval(0x664c41, -0.022, -0.062, 0.021, 0.046, 0.033, 0.054),
  ])
  const fingers = []
  // Catmull-Rom paths run from knuckle to nail, with an elliptical taper
  // beyond the distal joint. Slightly different curls keep the tips apart.
  for (let i = 0; i < 4; i++) {
    const h = [0.069, 0.021, -0.022, -0.064][i]
    const length = [0.865, 1, 0.926, 0.742][i]
    const r = [0.0185, 0.0194, 0.017, 0.0143][i]
    const path = new T.CatmullRomCurve3([
      new T.Vector3(0.013, 0, -0.071),
      new T.Vector3(-0.012, 0.003, -0.01),
      new T.Vector3(-0.054, h * 0.098, 0.033),
      new T.Vector3(-0.107 * length, h * 0.34, 0.064),
      new T.Vector3(-0.135 * length, h * 0.461, 0.068),
      new T.Vector3(-0.161 * length, h * 0.631, 0.044),
    ])
    const tube = new T.TubeGeometry(path, 24, r, 12, false)
    const position = tube.attributes.position,
      delta = new T.Vector3()
    for (let j = 0; j <= 24; j++) {
      const pivot = path.getPointAt(j / 24)
      const radius = j === 24 ? 0.42 : 1.063 - (0.257 * j) / 24 + 0.104 * Math.cos(j * 0.775)
      for (let k = 0; k <= 12; k++) {
        const index = j * 13 + k
        delta.fromBufferAttribute(position, index).sub(pivot).multiplyScalar(radius).add(pivot)
        position.setXYZ(index, delta.x, delta.y, delta.z)
      }
    }
    tube.computeVertexNormals()
    const nail = oval(0xae9380, 0, 0, 0, r * 0.826, r * 0.597, 0.0036)
    nail.rotateY(-0.52).translate(-0.146 * length, h * 0.532, 0.073)
    const finger = joint([
      tint(tube, 0x947465),
      oval(0x967966, -0.157 * length, h * 0.617, 0.046, r * 0.774, r * 0.812, r * 0.811),
      nail,
    ])
    finger.position.set(0, h, 0.077)
    finger.rotation.z = [0.155, 0.03, -0.086, -0.206][i]
    fingers.push(finger)
  }
  group.rotation.z = -0.14
  group.visible = false
  function reach(t) {
    group.visible = t > 0
    if (!group.visible) return
    group.position.z = z + 0.193 - (1 - t) * 0.29
    for (let i = 0; i < 4; i++) {
      const at = T.MathUtils.smoothstep(t, 0.54 + i * 0.061, 1)
      fingers[i].rotation.y = (1 - at) * 0.835
    }
  }
  f.events.push({ type: 'grip', x: x - 0.172, z: z + 0.336, slide, reach })
}
