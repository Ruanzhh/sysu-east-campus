import { T, cube, paintedTexture, sign } from './engine.js'

const { sin, cos, floor } = Math
export function windKit(root, random) {
  const solid = new T.MeshLambertMaterial()
  const glass = new T.MeshPhongMaterial({ specular: 0xb7eaff, shininess: 42, emissive: 0x052535 })
  const stoneMap = paintedTexture(512, 512, (ctx) => {
    ctx.fillStyle = '#d1c7b6'
    ctx.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 16; y++)
      for (let x = -1; x < 8; x++) {
        const xx = x * 64 + (y % 2) * 32
        const grey = 210 + random() * 44
        ctx.fillStyle = 'rgb(' + grey + ',' + grey + ',' + grey + ')'
        ctx.fillRect(xx, y * 32, 62, 30)
        ctx.fillStyle = '#ffffff66'
        ctx.fillRect(xx, y * 32, 62, 1.5)
        ctx.fillStyle = '#5235200e'
        for (let i = 0; i < 75; i++) ctx.fillRect(xx + random() * 64, y * 32 + random() * 32, 2, 1.1)
      }
  })
  stoneMap.wrapS = stoneMap.wrapT = T.RepeatWrapping
  const brick = new T.MeshLambertMaterial({ map: stoneMap })
  // Give masonry a constant brick size independent of the instance scale.
  brick.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `
   #include <uv_vertex>
   vec3 block=(instanceMatrix*vec4(position,1.)).xyz;
   vec3 n=abs(normalize(mat3(instanceMatrix)*normal));
   vMapUv=vec2(n.x>n.z?block.z:block.x,block.y)/4.8;`,
    )
  }
  const cylinder = new T.CylinderGeometry(1, 1, 1, 16)
  const rock = new T.DodecahedronGeometry(1)
  const bulb = new T.IcosahedronGeometry(1, 1)
  const tile = 144,
    batches = new Map(),
    groups = []
  const obj = new T.Object3D(),
    up = new T.Vector3(0, 1, 0),
    v = new T.Vector3()
  let base = new T.Matrix4()
  function place(x, y, z, yaw, build) {
    const old = base
    base = new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z).premultiply(old)
    build()
    base = old
  }
  function batch(g, m, color, range) {
    obj.updateMatrix()
    const mat = obj.matrix.clone().premultiply(base)
    const e = mat.elements
    const key = [g.id, m.id, floor(e[12] / tile), floor(e[14] / tile), range].join(':')
    if (!batches.has(key)) batches.set(key, { g, m, range, data: [] })
    batches.get(key).data.push([mat, color])
  }
  function part(g, x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0, m = solid, range = 530) {
    obj.position.set(x, y, z)
    obj.rotation.set(rx, ry, rz, 'YXZ')
    obj.scale.set(w, h, d)
    batch(g, m, color, range)
  }
  function box(x, y, z, w, h, d, color, ry = 0, rx = 0, rz = 0, m = solid, range) {
    part(cube, x, y, z, w, h, d, color, ry, rx, rz, m, range)
  }
  function drum(x, y, z, r, h, color, ry = 0, rx = 0, rz = 0, m = solid) {
    part(cylinder, x, y, z, r, h, r, color, ry, rx, rz, m)
  }
  function beam(a, b, w, color, round = false) {
    obj.position.set(...a)
    v.set(...b).sub(obj.position)
    obj.position.addScaledVector(v, 0.5)
    obj.scale.set(w, v.length() + 0.035, w)
    obj.quaternion.setFromUnitVectors(up, v.normalize())
    batch(round ? cylinder : cube, solid, color, 530)
  }
  function label(value, x, y, z, w, h, yaw, bg, fg) {
    v.set(x, y, z).applyMatrix4(base)
    const e = base.elements
    sign(value, v.x, v.y, v.z, w, h, yaw + Math.atan2(e[8], e[10]), bg, fg, root)
  }
  function finish() {
    for (const { g, m, range, data } of batches.values()) {
      const unit = new T.InstancedMesh(g, m, data.length)
      const color = new T.Color()
      for (let i = 0; i < data.length; i++) {
        unit.setMatrixAt(i, data[i][0])
        unit.setColorAt(i, color.setHex(data[i][1]))
      }
      unit.castShadow = range < 800
      unit.receiveShadow = true
      unit.computeBoundingSphere()
      groups.push([unit, (unit.boundingSphere.radius + range) ** 2])
      root.add(unit)
    }
    batches.clear()
  }
  function cull(x, z) {
    for (const [unit, d] of groups) {
      const p = unit.boundingSphere.center
      unit.visible = (x - p.x) ** 2 + (z - p.z) ** 2 < d
    }
  }
  return {
    part,
    box,
    beam,
    drum,
    place,
    label,
    solid,
    brick,
    glass,
    rock,
    bulb,
    root,
    random,
    finish,
    cull,
  }
}

// The arch is open all the way through. Each voussoir and spandrel is
// geometry so it casts a different shadow as the camera passes underneath.
export function archway(kit, width, spring, rise, depth, colour, trim) {
  const { box, brick } = kit
  const r = width / 2,
    cap = spring + rise + 1.05
  const count = width > 12 ? 26 : 16
  for (const k of [-1, 1]) {
    box(k * (r + 0.59), cap * 0.5 - 0.43, 0, 1.22, cap + 0.86, depth, colour, 0, 0, 0, brick)
    box(k * (r + 0.57), spring, 0, 1.54, 0.36, depth + 0.26, trim)
    box(k * (r + 0.57), 0.38, 0, 1.53, 0.85, depth + 0.26, trim)
  }
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI,
      b = ((i + 1) / count) * Math.PI
    const x = r * cos(a),
      u = r * cos(b),
      y = spring + rise * sin(a),
      v = spring + rise * sin(b)
    const bottom = Math.max(y, v) - 0.06,
      h = cap - bottom
    box((x + u) / 2, cap - h / 2, 0, x - u + 0.025, h, depth, colour, 0, 0, 0, brick)
    const tilt = Math.atan2(y - v, x - u)
    box(
      (x + u) / 2,
      (y + v) * 0.5,
      0,
      Math.hypot(x - u, y - v) + 0.18,
      width < 10 ? 0.43 : 1.03,
      depth + 0.32,
      width < 10 ? trim : colour,
      0,
      0,
      tilt,
    )
  }
  box(0, cap - 0.04, 0, width + 2.84, 0.43, depth + 0.54, trim)
  box(0, cap - 0.58, 0, 1.05, 1.63, depth + 0.46, trim)
}
