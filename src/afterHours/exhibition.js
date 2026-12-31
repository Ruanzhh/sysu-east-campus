import * as T from 'three'
import { polar } from './plan.js'
import { finish as m } from './light.js'
import { local, ink, metal, pi, sides, amber } from './fittings.js'

// Four folded runs, leaving the central sightline and the gaps to both
// stairs open. Coordinates belong to the same plan as the walkable floor.
const runs = [
  [
    [-6.17, -5.92],
    [-7.88, -4.47],
    [-7.37, -2.73],
    [-8.42, -1.34],
  ],
  [
    [-8.18, 0.98],
    [-7.29, 2.54],
    [-7.74, 4.11],
    [-6.09, 5.44],
  ],
  [
    [6.37, -5.78],
    [8.32, -3.63],
    [7.47, -1.43],
  ],
  [
    [8.29, 0.94],
    [7.5, 3.62],
    [6.29, 5.65],
  ],
]

function between(f, [x, z], [u, v]) {
  const a = -Math.atan2(v - z, u - x)
  return [local(f, (x + u) / 2, (z + v) / 2, a + (x > 0 ? 0 : pi)), Math.hypot(u - x, v - z)]
}

export function photoBoards(f) {
  let count = 0
  for (const points of runs)
    for (let i = 1; i < points.length; i++) {
      const [b, w] = between(f, points[i - 1], points[i])
      // The positive Z face of each panel points into the circle.
      const photo = count++ % 4
      b.hit(0, 0, w, 0.18, 0, true)
      b.box(ink, 0, 1.236, 0, w, 2.36, 0.173, 0, m.steel)
      b.box(i % 2 ? 0x4b2520 : 0x675644, 0, 1.24, 0.092, w - 0.095, 2.24, 0.024, 0, m.cloth)
      for (const s of sides) {
        b.box(metal, s * (w / 2 - 0.09), 0.055, 0, 0.082, 0.11, 0.46, 0, m.steel)
        b.box(0x40332c, s * (w / 2 - 0.029), 1.22, 0, 0.055, 2.42, 0.211, 0, m.oak)
      }
      const W = Math.min(2.23, w - 0.33)
      b.panel(0, 1.44, 0.107, W, W * 0.65, 0, 'photo|' + photo)
      b.panel(
        0,
        0.49,
        0.108,
        W,
        0.364,
        0,
        'brass|' +
          ['草坪之夏', '南楼旧影', '谷河两岸', '东校记忆'][photo] +
          '|影 像 展    /    0' +
          (photo + 1),
      )
      b.box(0x512722, 0, 1.245, -0.092, w - 0.07, 2.27, 0.017)
      const on = i === 1 || count === 6
      b.rod(ink, [0, 2.42, 0.01], [0, 2.63, 0.32], 0.022)
      b.box(ink, 0, 2.58, 0.34, 0.34, 0.071, 0.148, 0, m.steel, -0.43)
      b.box(on ? 0xffd09d : metal, 0, 2.537, 0.349, 0.276, 0.022, 0.094, 0, on ? m.lit : 0, -0.43)
      if (on) {
        b.light(0, 0.085, 1.75, 0xffc08a, 1.39)
        b.light(0, 0.92, 2.32, 0xffb773, 0.129)
        f.halo(...at(b, 0, 2.513, 0.35), 1.06, amber, 0.296)
      }
    }
}
function at(b, x, y, z) {
  const [X, Z] = b.pos(x, z)
  return [X, y, Z]
}

// A displacement field in metres, not a decal. The fabric and its normals
// deform together; walking round the back reveals the hollow impression.
function pressure(u, v) {
  let relief = 0
  if (Math.abs(u + 0.1) < 0.48 && Math.abs(v - 0.31) < 0.68) {
    const x = (u + 0.1 + 0.115 * (v - 0.31)) * 0.86,
      y = (v - 0.31) * 0.87
    function bulge(a, b, w, h) {
      return Math.exp(-(((x - a) / w) ** 2 + ((y - b) / h) ** 2))
    }
    relief =
      0.195 * bulge(0, 0, 0.218, 0.304) +
      0.036 * bulge(0, 0.144, 0.19, 0.14) +
      0.063 * bulge(0, -0.015, 0.039, 0.096) +
      0.059 * bulge(0, -0.079, 0.048, 0.035) +
      0.033 * bulge(0, -0.142, 0.079, 0.018) +
      0.036 * bulge(0, -0.173, 0.067, 0.023) +
      0.052 * bulge(0, -0.244, 0.097, 0.052) -
      0.029 * bulge(0, -0.156, 0.056, 0.011)
    for (const s of sides) {
      relief +=
        0.039 * bulge(s * 0.087, 0.078, 0.091, 0.035) -
        0.066 * bulge(s * 0.088, 0.036, 0.068, 0.036) +
        0.044 * bulge(s * 0.138, -0.053, 0.071, 0.077) -
        0.018 * bulge(s * 0.031, -0.094, 0.013, 0.012)
    }
  }
  const x = u - 0.623,
    y = v - 0.717
  if (Math.abs(x) < 0.42 && Math.abs(y) < 0.49) {
    relief += 0.142 * Math.exp(-((x / 0.126) ** 2 + (y / 0.142) ** 2))
    for (const [ex, ey] of [
      [-0.23, 0.087],
      [-0.111, 0.297],
      [0.006, 0.358],
      [0.107, 0.32],
      [0.193, 0.248],
    ]) {
      const ax = ex * 0.41,
        ay = ey * 0.32,
        dx = ex - ax,
        dy = ey - ay
      const t = T.MathUtils.clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
      relief += 0.076 * Math.exp(-(((x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2) / 0.00114))
    }
  }
  return relief
}
function hangingPrint(f, b, u, width, left) {
  const geom = new T.PlaneGeometry(width, 3.08, left ? 129 : 25, left ? 170 : 26)
  const p = geom.attributes.position,
    target = p.clone()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i)
    const t = 1 - (y / 1.54) ** 2
    const z =
      t *
      (0.027 * Math.sin(10 * x + 0.94 * y) +
        0.018 * Math.sin(19 * x - 1.5 * y) +
        0.048 * Math.cos(5 * x + 1.2 * y))
    p.setZ(i, z)
    target.setZ(i, z + (left ? pressure(x, y) : 0))
  }
  if (left) {
    geom.setAttribute('position', target)
    geom.computeVertexNormals()
    geom.morphAttributes.normal = [geom.attributes.normal.clone()]
    geom.morphAttributes.position = [target]
    geom.setAttribute('position', p)
  }
  geom.computeVertexNormals()
  const cloth = new T.MeshLambertMaterial({ map: f.exhibit ?? null, side: T.DoubleSide })
  cloth.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      #ifdef USE_MAP
      vec2 page=vMapUv;
      vec2 q=(page-vec2(0.,.314))/vec2(1.,.5);
      vec3 ink=texture2D(map,vec2(${left ? '.008' : '.508'},.508)+.484*clamp(q,0.,1.)).rgb;
      vec3 base=${left ? 'vec3(.72,.568,.397)' : 'vec3(.274,.065,.065)'};
      if(q.y>0.&&q.y<1.)base=ink*.82+.073;
      float thread=sin(page.x*903.)*sin(page.y*1620.);
      float relief=1.-smoothstep(.06,.216,length((page-vec2(.459,.607))*vec2(1.12,1.61)));
      base=mix(base,vec3(.67,.522,.395),relief*.76);
      vec2 texel=floor(page*vec2(869.,1280.));
      float fibre=fract(52.982*fract(dot(texel,vec2(.0671,.005836))));
      float hem=1.-smoothstep(.009,.039,min(min(page.x,1.-page.x),min(page.y,1.-page.y)));
      base*=(.819+.094*thread+fibre*.243)*(1.-.35*hem);
      if(page.x<.009||page.x>.991||page.y<.012||page.y>.988)base*=.44;
      diffuseColor.rgb*=base;
      #endif
    `,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      float side=.054+.48*max(0.,dot(n,normalize(vec3(-.30,.93,-.87))));
      outgoingLight=outgoingLight*.44+diffuseColor.rgb*vec3(1.,.89,.76)*side;
      #include <opaque_fragment>
    `,
      )
  }
  cloth.customProgramCacheKey = () => (left ? 'banner-tree' : 'banner-hall')
  const obj = new T.Mesh(geom, cloth)
  obj.name = left ? '西弧梯 · 树影' : '西弧梯 · 2006'
  obj.position.fromArray(at(b, u, 3.78, 0))
  obj.rotation.y = -1.365
  obj.castShadow = true
  obj.receiveShadow = true
  f.attach(obj)
  for (const y of [2.24, 5.32]) b.rod(metal, [u - width * 0.5, y, 0], [u + width * 0.5, y, 0], 0.026)
  for (const s of sides) {
    b.rod(ink, [u + s * 0.893, 5.32, 0], [u + s * 0.893, 10.32, 0], 0.009)
    b.box(metal, u + s * 0.893, 5.27, 0.014, 0.036, 0.122, 0.052, 0, m.steel)
  }
  if (left)
    f.events.push({
      type: 'fabric',
      x: obj.position.x,
      z: obj.position.z,
      press: (t) => (obj.morphTargetInfluences[0] = t),
    })
  else b.panel(u, 5.006, 0.084, 0.66, 0.182, 0, 'brass|2 0 0 6')
}

export function banners(f) {
  const [b, w] = between(f, polar(8.75, -1.62), polar(8.75, -1.11))
  // between() faces inward; the prints face the stair instead.
  const stair = b.at(0, 0, pi)
  for (const s of sides) hangingPrint(f, stair, s * w * 0.25, w * 0.5 + 0.004, s < 0)
  stair.light(0, 0, 3.2, 0xcda279, 0.17)
}
