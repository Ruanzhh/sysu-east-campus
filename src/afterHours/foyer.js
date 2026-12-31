import * as T from 'three'
import { local, amber, metal, oak, ink, pi, sides } from './fittings.js'
import { finish as m } from './light.js'

// Linear beam through the projection booth, or evening light through the south
// transom. Fade the edges in view space so the cones cannot read as solids.
export function shaft(parent, start, end, r1, r2, opacity) {
  const axis = new T.Vector3().fromArray(end).sub(new T.Vector3().fromArray(start))
  const geo = new T.CylinderGeometry(r2, r1, axis.length(), 36, 1, true)
  const mat = new T.MeshBasicMaterial({
    color: 0xc7e9ff,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
  })
  mat.onBeforeCompile = (s) => {
    s.uniforms.along = { value: axis.clone().normalize() }
    s.vertexShader =
      'uniform vec3 along; varying vec2 vBeam;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
    #include <project_vertex>
    vec3 view=normalize(mvPosition.xyz);
    float grazing=abs(dot(view,mat3(viewMatrix)*along));
    vBeam=vec2(abs(dot(normalize(normalMatrix*normal),view)) / max(.275,sqrt(max(0.,1.-grazing*grazing))),uv.y);
    `,
      )
    s.fragmentShader =
      'varying vec2 vBeam;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
    diffuseColor.a*=smoothstep(.03,.96,vBeam.x)*(1.-smoothstep(.47,1.,vBeam.y))*(.155+.845*pow(1.-vBeam.y,1.42));
    `,
      )
  }
  const o = new T.Mesh(geo, mat)
  o.position.fromArray(start).addScaledVector(axis, 0.5)
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize())
  parent.add(o)
  return o
}

export function vestibule(f) {
  for (const [a, b] of [
    [-7.47, -1.29],
    [2.42, 5.73],
  ]) {
    const x = (a + b) / 2,
      w = b - a,
      z = -12.23
    f.hit(x, z, w, 0.28, 0, true)
    f.box(0x302e2c, x, 1.31, z, w, 2.62, 0.236, 0, m.cloth)
    for (const s of sides) {
      f.box(ink, x + s * (w * 0.5 - 0.034), 1.31, z, 0.068, 2.62, 0.28, 0, m.steel)
      f.box(0x644936, x, 0.091, z + s * 0.126, w, 0.18, 0.032, 0, m.oak)
      f.box(metal, x, 2.564, z + s * 0.124, w, 0.082, 0.031, 0, m.steel)
      for (let u = a + 0.23; u < b - 0.12; u += 0.264)
        f.box(0x574436, u, 1.35, z + s * 0.127, 0.041, 2.29, 0.024, 0, m.oak)
    }
    f.panel(x, 1.653, z + 0.146, 1.51, 0.283, 0, 'brass|学 术 报 告 厅')
    f.light(x, z + 0.28, 2.24, amber, 0.26)
  }
  for (const s of sides) {
    for (let j = 0; j < 5; j++) {
      const z = -16.7 - j * 1.205
      for (const x of [3.656, 5.23]) {
        f.light(s * x, z, 0.98, 0xffba7d, 0.7, 0.91)
        f.halo(s * x, 0.169, z, 0.47, amber, 0.17)
      }
      for (let k = 0; k < 5; k++) {
        if (s === -1 && j === 0 && k === 4) continue
        const x = s * (0.764 + k * 0.612)
        f.panel(
          x,
          1.143,
          z + 0.294,
          0.116,
          0.049,
          0,
          'seat|' + String.fromCharCode(65 + j) + String(1 + (s < 0 ? 4 - k : k + 5)).padStart(2, '0'),
          -0.12,
        )
      }
    }
    f.box(0x373a39, s * 4.95, 2.41, -15.02, 2.18, 0.09, 0.04, 0, m.steel)
    for (let j = 0; j < 9; j++)
      f.box(metal, s * 4.95, 2.615 + j * 0.049, -14.963, 1.65, 0.023, 0.043, 0, m.steel, 0.4)
  }
  // Recessed acoustic panels, cable ducts, ventilation and the lens on
  // the projector. The grilles stay well above the walkable seating.
  for (let i = -6; i <= 6; i++) {
    for (let j = 0; j < 7; j++) {
      const x = i * 1.67,
        z = -15.977 - j * 1.555
      f.box((j + i) % 3 === 0 ? 0x43474a : 0x545a5a, x, 4.867, z, 1.646, 0.033, 1.534, 0, m.ceiling)
      if (i % 4 === 0 && j % 3 === 1) {
        f.box(ink, x, 4.821, z, 0.791, 0.068, 0.649, 0, m.steel)
        for (let k = -5; k <= 5; k++) f.box(metal, x, 4.782, z + k * 0.054, 0.75, 0.014, 0.019)
      }
    }
  }
  for (const s of sides) {
    for (const y of [4.565, 4.674]) f.rod(metal, [s * 1.676, y, -15.04], [s * 1.676, y, -25.927], 0.043)
    f.rod(metal, [s * 0.246, 3.642, -19.412], [s * 0.246, 4.823, -19.412], 0.018)
    for (let j = -4; j <= 4; j++) f.box(metal, s * 0.447, 3.511, -19.32 + j * 0.066, 0.014, 0.144, 0.022)
  }
  f.rod(ink, [0, 3.51, -19.739], [0, 3.51, -19.863], 0.121)
  f.light(-3.25, -16.6, 2.57, 0xa4bac6, 0.76)
  f.light(0.2, -18.37, 5.2, 0x9dc4de, 0.449)
}

// Waist-high solid plinths support translucent glazing. Keep the three gaps
// in the periodical room free, including the route back to the west stair.
function partition(f, x, z, w, a) {
  const b = local(f, x, z, a),
    height = f.h - 0.22
  b.hit(0, 0, w, 0.2, 0, true)
  b.box(0x38504c, 0, 0.42, 0, w, 0.84, 0.178, 0, m.plaster)
  b.box(0x414e49, 0, (height + 2.78) / 2, 0, w, height - 2.78, 0.178, 0, m.plaster)
  b.box(0x9fb9b8, 0, 1.79, 0, w, 1.94, 0.039, 0, m.glass)
  for (const y of [0.08, 0.85, 1.32, 2.79]) b.box(ink, 0, y, 0, w, 0.059, 0.203, 0, m.steel)
  // Ceramic frit on the glazing, clear at head height.
  for (const y of [1.19, 1.24, 2.49, 2.53, 2.57, 2.61]) b.box(0xb6c4bc, 0, y, 0, w, 0.019, 0.042)
  const n = Math.ceil(w / 1.41)
  for (let k = 0; k <= n; k++) b.box(ink, w * (k / n - 0.5), 1.81, 0, 0.059, 1.95, 0.143, 0, m.steel)
}

export function journalRoom(f) {
  const across = (a, b, z) => f.wall((a + b) * 0.5, z, b - a, 0.2, 0x64706a)
  const along = (x, a, b) => f.wall(x, (a + b) * 0.5, 0.2, b - a, 0x637571)
  across(-33.3, -25.18, -17.82)
  partition(f, -19.735, -17.82, 6.23, 0)
  along(-16.52, -17.92, -12.54)
  partition(f, -16.52, -8.215, 3.79, pi / 2)
  along(-16.52, -6.32, -4.62)
  partition(f, -16.52, -0.28, 8.68, pi / 2)
  partition(f, -29.42, 4.16, 7.76, 0)
  across(-22.56, -16.42, 4.16)
  across(6.81, 13.53, 20.03)
  along(13.53, 16.83, 20.03)
  partition(f, 6.81, 18.88, 2.3, pi / 2)
  for (const [x, z, w, a] of [
    [-24.015, -17.82, 2.33, 0],
    [-16.52, -11.325, 2.43, pi / 2],
    [-24.05, 4.16, 2.98, 0],
  ]) {
    const b = local(f, x, z, a)
    b.box(0x495652, 0, 3.475, 0, w, 1.73, 0.18, 0, m.plaster)
    for (const s of sides) b.box(ink, s * (w * 0.5 - 0.026), 1.31, 0, 0.052, 2.62, 0.221, 0, m.steel)
    b.box(metal, 0, 2.605, 0, w, 0.053, 0.194, 0, m.steel)
    b.box(metal, 0, 0.018, 0, w, 0.024, 0.1, 0, m.steel)
    for (const s of sides)
      b.panel(0, 2.947, s * 0.102, 1.82, 0.38, s > 0 ? 0 : pi, 'jade|报 刊 阅 览 室')
    b.light(0, 0, 2.34, 0x82b9c8, 0.24)
  }
  for (const s of sides) {
    const b = local(f, s * 2.935, -17.41)
    b.hit(0, 0, 2.72, 0.39)
    b.box(0x304340, 0, 0.572, 0, 2.72, 1.14, 0.39, 0, m.steel)
    b.box(oak, 0, 1.147, 0, 2.75, 0.034, 0.411, 0, m.oak)
    for (const j of sides)
      b.panel(
        0,
        0.733,
        j * 0.201,
        2.41,
        0.362,
        j > 0 ? 0 : pi,
        s < 0 ? 'jade|← 还书    /    报刊阅览' : 'jade|专藏阅览    /    电梯 →',
      )
  }
}

// A continuous strip, including the curl at the printer and loose folds on
// the floor. The whole path is below ankle height after the initial drop.
export function paperTrail(f) {
  const path = new T.CatmullRomCurve3(
    [
      [-6.74, 0.82, -19.112],
      [-6.74, 0.809, -18.99],
      [-6.745, 0.49, -18.914],
      [-6.75, 0.105, -18.854],
      [-6.745, 0.035, -18.737],
      [-6.71, 0.035, -18.594],
      [-6.8, 0.046, -17.61],
      [-7.13, 0.032, -16.73],
      [-8.45, 0.035, -15.81],
      [-8.88, 0.058, -14.48],
      [-8.58, 0.043, -13.87],
      [-9.21, 0.035, -12.33],
      [-9.04, 0.037, -10.74],
      [-9.6, 0.029, -9.37],
      [-10.18, 0.05, -8.19],
      [-10.37, 0.06, -8.39],
    ].map((v) => new T.Vector3(...v)),
  )
  const n = 160,
    g = new T.PlaneGeometry(1, 1, 1, n)
  const p = g.attributes.position
  for (let j = 0; j <= n; j++) {
    const mid = path.getPoint(j / n),
      tangent = path.getTangent(j / n)
    const dx = tangent.z,
      dz = -tangent.x,
      scale = 0.067 / Math.max(0.02, Math.hypot(dx, dz))
    for (let k = 0; k < 2; k++) {
      const s = k === 0 ? 1 : -1
      p.setXYZ(
        2 * j + k,
        mid.x + s * scale * dx,
        Math.max(0.018, mid.y + 0.012 * Math.sin(j * 0.52 + s * 0.47)),
        mid.z + s * scale * dz,
      )
    }
  }
  g.computeVertexNormals()
  const map = f.receiptPrint
  const paper = new T.Mesh(
    g,
    new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x7a8b88, side: T.DoubleSide }),
  )
  paper.receiveShadow = true
  paper.name = '未撕断的小票'
  f.attach(paper)
  f.item(-8.94, -13.4, '翻看拖在地上的小票', 'receipt', 1.68)
  f.events.push({ type: 'paper', x: -6.74, z: -19.02 })
}

export function receiptPrint() {
  // A single thermal receipt repeats along the continuous strip.
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 432
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#dbd6bb'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = '#543e34'
  ctx.textAlign = 'center'
  ctx.font = 'bold 17px monospace'
  ctx.fillText('自助借书', 64, 39)
  ctx.font = '14px monospace'
  for (const [j, line] of ['东校园图书馆', '22:07:16', '20•• 0931', '5F   专藏', '01 / 01'].entries())
    ctx.fillText(line, 64, 83 + 39 * j)
  for (let k = 0; k < 32; k++) ctx.fillRect(12 + k * 3.14, 298, 1 + Math.sin(k * 43.1) * 0.873, 52)
  ctx.fillRect(8, 54, 112, 2)
  ctx.fillRect(8, 277, 112, 2)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.wrapT = T.RepeatWrapping
  map.repeat.y = 24
  map.anisotropy = 4
  return map
}
