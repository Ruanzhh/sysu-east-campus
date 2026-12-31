import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { drape, draft, pen } from './belongings.js'
import { finish as m, randomStream } from './light.js'
import { amber, blue, chair, ink, local, metal, pi, sides, strip } from './fittings.js'

// Project the portrait onto a closed head, from the chin to the crown.
// Relief at the sockets, nose and lips remains visible in profile.
function skull() {
  const profile = [
    [-0.036, 0.019, 0.033, 0.061],
    [-0.025, 0.042, 0.064, 0.049],
    [-0.011, 0.058, 0.084, 0.032],
    [0.006, 0.069, 0.087, 0.032],
    [0.026, 0.076, 0.095, 0.025],
    [0.055, 0.082, 0.103, 0.019],
    [0.083, 0.086, 0.106, 0.018],
    [0.102, 0.088, 0.107, 0.017],
    [0.121, 0.087, 0.107, 0.018],
    [0.154, 0.084, 0.105, 0.018],
    [0.186, 0.082, 0.094, 0.017],
    [0.216, 0.062, 0.066, 0.016],
    [0.231, 0.001, 0.001, 0.018],
  ]
  const xyz = [],
    uv = [],
    idx = [],
    n = 36
  const bump = (d, r) => Math.exp(-((d / r) ** 2))
  for (let j = 0; j <= 36; j++) {
    const at = Math.min(profile.length - 2, Math.floor(j / 3))
    const [y, w, d, o] = profile[at].map((a, k) => T.MathUtils.lerp(a, profile[at + 1][k], j / 3 - at))
    for (let k = 0; k < n; k++) {
      const a = (pi * 2 * k) / n,
        front = Math.cos(a)
      const x = w * Math.sin(a)
      const bridge =
        0.019 * bump(x, 0.012) * bump(y - 0.074, 0.045) + 0.014 * bump(x, 0.019) * bump(y - 0.053, 0.014)
      const lips = 0.004 * bump(x, 0.028) * bump(y - 0.015, 0.01)
      const orbit = -0.012 * bump(Math.abs(x) - 0.034, 0.022) * bump(y - 0.095, 0.015)
      xyz.push(
        x,
        y + 0.023 * (1 - T.MathUtils.smoothstep(y, -0.03, 0.08)) * (1 - front),
        o + d * front + (bridge + lips + orbit) * Math.max(0, front),
      )
      uv.push(0.5 + T.MathUtils.clamp(x * 4.22, -0.34, 0.34), 0.02 + (y + 0.035) / 0.243)
      if (j === 0) continue
      const p = (j - 1) * n + k,
        q = (j - 1) * n + ((k + 1) % n)
      idx.push(p, q, p + n, p + n, q, q + n)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

// The whole row is drawn in three batches. The pen and forearm pivot
// together at the elbow. Only the student on the end seat looks up.
function students(f, seats) {
  const cloth = 0xa39e91,
    pale = 0xa78169,
    pants = 0x292e31,
    hair = 0x1e1d1c
  const skin = new T.MeshPhongMaterial({ vertexColors: true, shininess: 16, specular: 0x0c0d10 })
  skin.onBeforeCompile = (shader) => {
    // The portrait occupies positive UVs. For everything else the spare
    // coordinate tells the shader which fibres to sample in object space.
    shader.uniforms.grain = f.grain
    const shared = 'varying vec4 vWeave;\n'
    shader.vertexShader =
      shared +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `
      #include <color_vertex>
      vWeave=vec4(position,uv.x);
      if(uv.x<-.5 && uv.x>-1.5){
        float dye=fract(float(gl_InstanceID)*.423);
        vColor.rgb *= dye < .2 ? vec3(.39,.493,.555) : dye>.79 ? vec3(.718,.573,.434) : vec3(1.);
      }`,
      )
    shader.fragmentShader =
      shared +
      'uniform sampler2D grain;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      if (vWeave.w < -.5) {
        bool hair = vWeave.w< -1.5;
        vec2 q = vec2(vWeave.x+.76*vWeave.z,vWeave.y-.21*vWeave.z);
        vec3 thread=texture2D(grain,q*(hair ? vec2(1.92,.17) : vec2(.71,1.53))).rgb;
        float wet = texture2D(grain,q*.12).b;
        diffuseColor.rgb*=.636+.36*thread.g+.268*wet;
        if(hair)diffuseColor.rgb*=.59+thread.b*.82;
      }`,
      )
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      float paper=.029+.064*max(.0,normal.y)+.029*max(.0,normal.z);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.88,.68)*paper+edge*vec3(.006,.009,.015);
    `,
    )
  }
  const shapes = []
  function add(g, color, face = false) {
    if (!face) {
      const tag = color === cloth ? -1 : color === hair ? -2 : 0
      const coord = new Float32Array(g.attributes.position.count * 2)
      if (tag) for (let i = 0; i < coord.length; i += 2) coord[i] = tag
      g.setAttribute('uv', new T.BufferAttribute(coord, 2))
    }
    const rgb = new T.Color(color).toArray(),
      attr = g.attributes.position
    const v = new Float32Array(attr.count * 3)
    for (let j = 0; j < attr.count; j++) {
      const height = attr.getY(j)
      const occlusion = color === cloth ? 0.52 + 0.48 * T.MathUtils.smoothstep(height, 0.63, 1.11) : 1
      for (let k = 0; k < 3; k++) v[j * 3 + k] = rgb[k] * occlusion
    }
    g.setAttribute('color', new T.BufferAttribute(v, 3))
    shapes.push(g)
  }
  function oval(color, x, y, z, w, h, d, tilt = 0, roll = 0) {
    add(
      new T.SphereGeometry(1, w < 0.017 ? 6 : 10, w < 0.017 ? 4 : 7)
        .scale(w, h, d)
        .rotateX(tilt)
        .rotateZ(roll)
        .translate(x, y, z),
      color,
    )
  }
  function limb(color, start, end, r1, r2) {
    const a = new T.Vector3(...start),
      b = new T.Vector3(...end),
      dir = b.clone().sub(a)
    const mid = a.lerp(b, 0.5)
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize())
    add(new T.CylinderGeometry(r2, r1, dir.length(), 10).applyQuaternion(q).translate(...mid), color)
  }
  const rand = randomStream(327)
  function batch(name, material = skin) {
    const part = new T.InstancedMesh(mergeGeometries(shapes), material, seats.length)
    shapes.length = 0
    part.castShadow = part.receiveShadow = true
    part.name = name
    f.attach(part)
    return part
  }
  for (const s of sides) {
    oval(pants, s * 0.097, 0.559, 0.14, 0.091, 0.079, 0.279, -0.028)
    limb(pants, [s * 0.105, 0.582, 0.369], [s * 0.113, 0.106, 0.355], 0.085, 0.06)
    oval(pants, s * 0.106, 0.546, 0.374, 0.084, 0.082, 0.09)
    oval(0x202223, s * 0.114, 0.086, 0.416, 0.066, 0.071, 0.144)
    oval(0x605d54, s * 0.114, 0.034, 0.428, 0.07, 0.026, 0.146)
    limb(pale, [s * 0.226, 0.942, 0.273], [s * 0.254, 0.862, 0.354], 0.054, 0.043)
    oval(pale, s * 0.254, 0.86, 0.358, 0.047, 0.047, 0.054)
    const sleeve = drape([
      [-0.143, 0.047, 0.049, 0.015, 0.002],
      [-0.151, 0.077, 0.083, 0.011, 0.004],
      [-0.147, 0.08, 0.086, 0.008, 0.005],
      [-0.132, 0.078, 0.085, 0.009, 0.003],
      [-0.128, 0.073, 0.078, 0.01, 0.006],
      [-0.101, 0.076, 0.079, 0.003, 0.003],
      [-0.071, 0.083, 0.088, 0.005, 0.006],
      [0, 0.086, 0.093, 0.003, 0.007],
      [0.033, 0.088, 0.094, 0, 0.004],
      [0.069, 0.071, 0.071, 0, 0.003],
      [0.087, 0.039, 0.054, 0, 0.004],
      [0.089, 0.001, 0.001, 0, 0],
    ])
    add(
      sleeve
        .rotateX(-0.686)
        .rotateZ(s * 0.316)
        .translate(s * 0.198, 1.003, 0.213),
      cloth,
    )
  }
  // Y, half width and depth, centre of each section, wrinkle amplitude.
  add(
    drape([
      [0.548, 0.147, 0.107, 0.02, 0.006],
      [0.595, 0.222, 0.158, 0.016, 0.014],
      [0.626, 0.191, 0.149, 0.023, 0.01],
      [0.662, 0.211, 0.164, 0.036, 0.014],
      [0.702, 0.182, 0.125, 0.057, 0.008],
      [0.761, 0.193, 0.143, 0.083, 0.009],
      [0.829, 0.18, 0.123, 0.112, 0.009],
      [0.923, 0.212, 0.136, 0.158, 0.007],
      [1.023, 0.227, 0.14, 0.182, 0.012],
      [1.076, 0.203, 0.127, 0.207, 0.005],
      [1.103, 0.102, 0.094, 0.218, 0.004],
      [1.088, 0.051, 0.051, 0.218, 0.002],
    ]),
    cloth,
  )
  add(
    drape([
      [1.052, 0.069, 0.067, 0.219, 0.001],
      [1.097, 0.065, 0.065, 0.236, 0.001],
      [1.132, 0.058, 0.059, 0.256, 0.001],
      [1.17, 0.056, 0.059, 0.26, 0.001],
      [1.181, 0.054, 0.05, 0.261, 0.001],
    ]),
    0x765746,
  )
  add(
    drape([
      [1.071, 0.107, 0.094, 0.218, 0.002],
      [1.098, 0.096, 0.087, 0.232, 0.003],
      [1.113, 0.083, 0.079, 0.233, 0.001],
      [1.116, 0.071, 0.067, 0.238, 0.001],
      [1.084, 0.058, 0.056, 0.243, 0.002],
    ]),
    cloth,
  )
  for (const s of sides) {
    oval(cloth, 0.059 * s, 1.059, 0.297, 0.045, 0.075, 0.017, 0.43, s * 0.482)
    limb(0x918e83, [s * 0.107, 0.855, 0.249], [s * 0.06, 1.037, 0.316], 0.004, 0.003)
  }
  limb(pale, [-0.247, 0.86, 0.365], [-0.095, 0.83, 0.584], 0.043, 0.029)
  oval(pale, -0.086, 0.826, 0.604, 0.047, 0.027, 0.066, 0, -0.1)
  for (let j = 0; j < 4; j++) oval(pale, -0.121 + j * 0.021, 0.813, 0.651, 0.011, 0.015, 0.041)
  const body = batch('自习 · 坐姿')
  limb(pale, [-0.006, -0.001, 0.007], [-0.158, -0.019, 0.185], 0.043, 0.03)
  oval(pale, -0.188, -0.021, 0.192, 0.051, 0.034, 0.049)
  for (let j = 0; j < 4; j++)
    oval(pale, -0.215 + j * 0.013, -0.025, 0.18 + j * 0.012, 0.013, 0.025, 0.03, -0.31)
  oval(pale, -0.189, -0.003, 0.163, 0.016, 0.016, 0.038, 0.232, 0.425)
  limb(0x15191b, [-0.226, -0.061, 0.185], [-0.15, 0.071, 0.173], 0.004, 0.005)
  limb(0x7f8b89, [-0.159, 0.054, 0.174], [-0.15, 0.072, 0.173], 0.006, 0.005)
  limb(0x9e9b84, [-0.226, -0.061, 0.185], [-0.21, -0.033, 0.182], 0.002, 0.006)
  const hand = batch('自习 · 书写')
  // Build the face around the base of the neck. The long fringe hides the
  // eyes until the gaze lifts. All geometry rotates with the skull.
  add(skull(), 0xd9d3c8, true)
  for (const s of sides) {
    oval(0x95684f, s * 0.089, 0.086, 0.018, 0.014, 0.032, 0.018, 0.225)
    oval(0x714433, s * 0.099, 0.09, 0.023, 0.005, 0.017, 0.01, 0.14)
    oval(hair, s * 0.078, 0.141, 0.015, 0.023, 0.071, 0.075, 0.32)
  }
  const cap = new T.SphereGeometry(1, 36, 18)
  const v = cap.attributes.position
  for (let i = 0; i < v.count; i++) {
    const a = Math.atan2(v.getX(i), v.getZ(i)),
      y = v.getY(i)
    const fringe = 0.011 * Math.sin(7 * a) + 0.007 * Math.sin(17 * a) + 0.003 * Math.cos(32 * a)
    const r = 1 + fringe * 0.59
    v.setXYZ(
      i,
      0.105 * v.getX(i) * r,
      0.149 + 0.109 * y + 0.045 * v.getZ(i) + fringe * Math.max(0.12, v.getZ(i)) * (1 - y),
      -0.008 + 0.136 * v.getZ(i) * r,
    )
  }
  cap.computeVertexNormals()
  add(cap, hair)
  oval(0x161818, 0, 0.089, -0.033, 0.093, 0.091, 0.076)
  for (let j = 0; j < 24; j++) {
    const a = (j - 11.5) * 0.084
    const h = 0.025 + 0.015 * rand() + 0.011 * Math.abs(a)
    oval(
      j % 2 ? 0x181717 : 0x1e1d1c,
      0.092 * Math.sin(a),
      0.178 + rand() * 0.011,
      0.115 * Math.cos(a),
      0.009,
      h,
      0.016,
      -0.081,
      a * 0.247 - 0.37,
    )
  }
  const scalp = skin.clone()
  if (f.student) {
    scalp.map = f.student
    scalp.onBeforeCompile = (shader) => {
      skin.onBeforeCompile(shader)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `if(vMapUv.x>.02){
          vec3 portrait=texture2D(map,vMapUv).rgb;
          float cheeks=1.-smoothstep(.22,.338,abs(vMapUv.x-.5));
          float jaw=smoothstep(.0,.154,vMapUv.y);
          float mask=cheeks*jaw*smoothstep(.018,.078,vWeave.z);
          diffuseColor.rgb *= mix(vec3(.383,.244,.168),portrait,mask)*(.676+.324*jaw);
        }`,
      )
    }
  }
  const heads = batch('自习 · 回头', scalp)
  const frame = new T.Object3D(),
    joint = new T.Object3D()
  const colour = new T.Color()
  const rows = seats.map(({ x, z, a, watch }, i) => {
    frame.position.set(x, 0, z)
    frame.rotation.y = a - (watch ? 0.113 : 0)
    frame.scale.set(0.935 + rand() * 0.132, 1, 0.972 + rand() * 0.052)
    frame.updateMatrix()
    const basis = frame.matrix.clone()
    body.setMatrixAt(i, basis)
    const brightness = watch ? 1.063 : 0.645 + 0.298 * rand()
    colour.setRGB(
      brightness,
      brightness * (0.914 + 0.13 * rand()),
      brightness * (0.821 + 0.242 * rand()),
    )
    for (const part of [body, hand, heads]) part.setColorAt(i, colour)
    return {
      basis,
      watch,
      phase: rand() * pi * 2,
      tilt: 0.89 + rand() * 0.475,
      speed: rand() * 2.45 + 6,
      shift: (rand() - 0.5) * 0.37,
    }
  })
  function write(t, turn, side = 1) {
    for (const [i, { basis, watch, phase, tilt, speed, shift }] of rows.entries()) {
      const glance = watch ? turn : 0
      const writing = Math.sin(t * speed + phase) * 0.052 + Math.sin(t * 1.27 + phase) * 0.119
      joint.position.set(0.254, 0.856, 0.358)
      joint.rotation.set(0, writing * (1 - glance), 0)
      joint.updateMatrix()
      hand.setMatrixAt(i, joint.matrix.premultiply(basis))
      joint.position.set(0, 1.125 + glance * 0.031, 0.265 - 0.007 * glance)
      joint.rotation.set(
        tilt * (1 - glance) - 0.027 * glance + 0.028 * Math.sin(t * 1.71 + phase),
        shift * (1 - glance) - (side > 0 ? 1.514 : -1.797) * glance,
        -0.087 * (1 + glance),
        'YXZ',
      )
      joint.updateMatrix()
      heads.setMatrixAt(i, joint.matrix.premultiply(basis))
    }
    hand.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true
  }
  write(0, 0)
  const { x, z } = seats.find((s) => s.watch)
  f.events.push({ type: 'study', x, z, write })
}

function grille(f, z0, z1) {
  const len = z1 - z0
  const b = local(f, 25, (z0 + z1) / 2, pi / 2)
  b.hit(0, 0, len, 1.223, 0, true)
  b.box(0x2c3831, 0, 0.365, 0, len, 0.73, 1.135, 0, m.stone)
  b.box(0x70563b, 0, 0.753, 0, len, 0.077, 1.221, 0, m.oak)
  b.box(0x43483e, 0, 4.117, 0, len, 0.546, 1.22, 0, m.steel)
  for (const s of sides) {
    b.box(0x212c28, 0, 0.033, s * 0.578, len, 0.066, 0.052, 0, m.steel)
    b.box(0x643f22, 0, 3.84, s * 0.46, len, 0.132, 0.231, 0, m.oak)
  }
  const n = Math.floor(len / 0.271)
  for (let j = 0; j < n; j++)
    for (const s of sides)
      b.box(
        j % 3 ? 0x966941 : 0x86603f,
        ((j + 0.5) / n - 0.5) * len,
        2.299,
        0.457 * s,
        0.079,
        3.06,
        0.19,
        -0.068,
        m.oak,
      )
}

// A single high-contrast edge catches the desk strip on each side of
// the clear tumbler. A thin meniscus breaks at the water level.
function tumbler(f, b) {
  const [x, z] = b.pos(0, 0)
  b.contact(0, 0.789, 0, 0.124, 0.124)
  b.panel(0.035, 0.792, -0.014, 0.146, 0.146, 0.22, 'ring', -pi / 2)
  const profile = [
    [0, 0],
    [0.046, 0],
    [0.052, 0.007],
    [0.051, 0.206],
    [0.049, 0.224],
    [0.041, 0.231],
    [0.041, 0.245],
  ]
  const shape = new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    32,
  )
  const glass = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.FrontSide })
  glass.onBeforeCompile = (shader) => {
    const varying = 'varying vec2 vBottle; varying float vLevel;\n'
    shader.vertexShader =
      varying +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      #include <project_vertex>
      vec3 n=normalize(normalMatrix*normal);
      vBottle=vec2(abs(n.x),abs(dot(n,normalize(-mvPosition.xyz))));
      vLevel=position.y;
    `,
      )
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      float rim=pow(clamp(1.-vBottle.y,0.,1.),2.);
      float tube=pow(vBottle.x,7.)*pow(max(0.,1.-abs(vBottle.y-.24)),8.);
      float water=1.-smoothstep(.0,.005,abs(vLevel-.14));
      float foot=1.-smoothstep(.0,.007,abs(vLevel-.016));
      diffuseColor=vec4(mix(vec3(.081,.103,.097),vec3(1.,.819,.527),.22+.66*rim+.72*tube),
        min(.92,.062+.61*rim+.71*tube+.39*water+.29*foot+.047*(1.-step(.14,vLevel))));
    `,
      )
  }
  const cup = new T.Mesh(shape, glass)
  cup.position.set(x, 0.79, z)
  cup.name = '雨窗 · 水杯'
  f.attach(cup)
  b.cyl(0xbacac1, 0, 0.93, 0, 0.05, 0.003, m.glass)
  b.cyl(0xbba97b, 0, 1.043, 0, 0.045, 0.023, m.steel)
  for (const h of [0.797, 1.022, 1.053])
    b.cyl(0xffd79b, 0, h, 0, h > 0.8 ? 0.046 : 0.051, 0.003, m.steel)
}

export function studyGallery(f) {
  for (const [from, to] of [
    [-18.1, -8.13],
    [-6.77, 4.71],
    [7.39, 16.1],
  ])
    grille(f, from, to)
  const pane = local(f, 25, -7.45, pi / 2)
  pane.hit(0, 0, 1.36, 0.15, 0, true)
  pane.box(0x39433e, 0, 0.373, 0, 1.36, 0.746, 0.146)
  pane.box(0x8fb2b2, 0, 2.224, 0, 1.36, 2.96, 0.037, 0, m.glass)
  pane.box(0x56564b, 0, 3.997, 0, 1.36, 0.636, 0.15)
  for (const x of [-0.642, 0, 0.642]) pane.box(ink, x, 2.215, 0, 0.061, 3.02, 0.115)
  const entry = local(f, 25, 6.05, pi / 2)
  entry.box(0x34403c, 0, 3.562, 0, 2.68, 1.5, 1.184, 0, m.oak)
  for (const s of sides) {
    entry.box(0x6d4f35, 1.325 * s, 1.414, 0, 0.081, 2.828, 1.183, 0, m.oak)
    entry.panel(
      0,
      3.213,
      0.598 * s,
      2.361,
      0.486,
      s > 0 ? 0 : pi,
      'jade|专 藏 阅 览 区|SPECIAL COLLECTIONS',
    )
  }
  entry.light(0, 0, 2.826, blue, 0.33)
  f.panel(26.87, 1.64, -26.787, 0.75, 0.316, 0, 'exit|安全出口', 0, true)
  f.halo(26.87, 1.64, -26.678, 2.104, 0x39ff8a, 0.216)
  f.light(26.87, -26.5, 3.2, 0x4ae497, 0.224)
  const seats = []
  function sitter(x, z, a = 0, watch = false) {
    const b = local(f, x, z, a)
    seats.push({ x, z, a, watch })
    chair(f, x, z, a, 0x304c42, true)
    draft(b, 0, 0.789, 0.556, pi + 0.082, 'notebook')
    b.contact(0, 0.797, 0.454, 0.517, 0.23)
    if (watch) b.hit(0, 0, 0.55, 0.583)
  }
  for (let j = 0; j < 7; j++) {
    const z = -14.41 + j * 4.559,
      hero = j === 6
    const x = 29.397,
      b = local(f, x, z)
    strip(f, 29.568, z, 3.26, amber, 0)
    b.hit(0, 0, 4.1, 2.43)
    f.shade(x, z, 3.902, 0.991, 0, 0.91)
    b.box(0x87613c, 0, 0.749, 0, 4.1, 0.078, 1.33, 0, m.oak)
    b.box(0x4b3927, 0, 0.687, 0, 4.07, 0.071, 1.305, 0, m.oak)
    for (const s of sides) {
      for (const v of sides) b.box(ink, s * 1.925, 0.344, v * 0.51, 0.066, 0.692, 0.069, 0, m.steel)
      if (hero || j < 2) b.box(metal, s * 1.768, 1.073, 0, 0.039, 0.558, 0.052, 0, m.steel)
    }
    for (let k = -1; k <= 1; k++) {
      const u = x + k * 1.368
      if (hero) chair(f, u, z - 0.972, 0, 0x334537)
      else sitter(u, z - 0.941)
      if (j < 5 || hero) chair(f, u, z + 0.971, pi, 0x32483a)
    }
    if (j === 5) sitter(x - 2.349, z, pi / 2, true)
    const on = hero || j % 2 === 0
    if (hero || j < 2) b.box(0x293e34, 0, 1.321, 0, 3.78, 0.083, 0.171, 0, m.steel)
    if (hero || j < 2)
      b.box(on ? 0xffdda7 : 0x837f73, 0, 1.273, 0, 3.624, 0.016, 0.109, 0, on ? m.lit : 0)
    b.light(0, 0.13, 2.878, 0xffc985, hero ? 0.542 : on ? 0.28 : 0.157, 0.54)
    if (hero) {
      b.contact(-0.529, 0.789, 0.336, 0.435, 0.286)
      b.box(0x4e291d, -0.529, 0.791, 0.334, 0.452, 0.006, 0.29, 0, m.cloth)
      for (const s of sides) {
        b.box(0xbead8c, -0.529 + s * 0.106, 0.805, 0.334, 0.212, 0.022, 0.273, 0, m.pages)
        b.panel(-0.529 + s * 0.106, 0.818, 0.334, 0.212, 0.271, 0, s < 0 ? 'page|0' : 'page|1', -pi / 2)
      }
      pen(b, -0.437, 0.79, 0.584, -1.384, 0x262522)
      tumbler(f, b.at(-0.095, 0.292))
      b.light(-0.631, 0.23, 1.387, 0xffcb85, 0.99, 0.675)
      f.halo(x - 0.61, 1.231, z, 0.62, 0xf9cb77, 0.13)
    }
    if (j < 5) {
      strip(f, 16.613, z, 3.343, amber, j === 1 ? 0.34 : 0.044)
    }
  }
  f.light(24.67, 11.45, 3.365, 0x9dccdc, 0.42, 1.204)
  f.light(26.47, 14.36, 2.76, 0xffc588, 0.275, 1.37)
  f.mark(28.96, 5.24, '雨窗阅览廊')
  f.light(26.792, 8.432, 1.586, 0xb2d4e1, 0.242)
  students(f, seats)
}
