import * as T from 'three'

// Each cluster is a set of intersecting sprays, not a camera-facing sprite. The
// gaps in the leaves also cut the shadow. Distant trees keep the same silhouette.
function vegetation(w, h, draw) {
  let seed = 841
  const r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), r)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    shadowSide: T.DoubleSide,
    alphaTest: 0.38,
  })
  // Normals are baked for a canopy lit from above; do not invert them on the back of a spray.
  material.onBeforeCompile = (s) => {
    // Suppress the paper-thin edge of a spray at grazing angles.
    if (w === 512)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <alphatest_fragment>',
        `
      vec3 sheet=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
      float projected=abs(dot(normalize(vViewPosition),sheet));
      diffuseColor.a*=smoothstep(.06,.30,projected);
      #include <alphatest_fragment>
    `,
      )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;',
    )
  }
  return material
}

function leafCluster(ctx, r) {
  ctx.lineCap = 'round'
  const heads = []
  function branch(x, y, a, l, w, depth) {
    const x1 = x + Math.cos(a) * l,
      y1 = y + Math.sin(a) * l
    ctx.strokeStyle = '#746452'
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x1, y1)
    ctx.stroke()
    if (!depth) {
      heads.push([x1, y1, a])
      return
    }
    for (const k of [-1, 0, 1])
      branch(
        x1,
        y1,
        a + k * (0.35 + r() * 0.6) + r() * 0.34 - 0.17,
        l * (0.46 + r() * 0.33),
        w * 0.56,
        depth - 1,
      )
  }
  for (let i = 0; i < 9; i++) branch(256, 271, i * 2.4, 51 + r() * 44, 5, 3)
  // Backlit edges, darker leaf undersides and sun catching the top of each bough.
  for (const [x, y, a] of heads) {
    const value = (1.06 - y / 1100) * (0.72 + 0.4 * r())
    for (let k = 0; k < 24; k++) {
      const angle = a + (r() - 0.5) * 4.9
      const spread = Math.sqrt(r())
      const radius = (19 + r() * 27) * spread
      const px = x + Math.cos(angle) * radius,
        py = y + Math.sin(angle) * radius
      const light = Math.min(255, Math.round(258 * value * (0.66 + 0.48 * r() + 0.13 * spread)))
      ctx.fillStyle = 'rgb(' + light + ',' + light + ',' + Math.floor(light * 0.93) + ')'
      ctx.beginPath()
      ctx.ellipse(px, py, 3 + r() * 5.5, 1.6 + r() * 2.3, angle + (r() - 0.5) * 1.4, 0, 2 * Math.PI)
      ctx.fill()
    }
  }
}

function feather(ctx, r) {
  ctx.strokeStyle = '#ad9c72'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(128, 512)
  ctx.lineTo(128, 3)
  ctx.stroke()
  for (const side of [-1, 1])
    for (let i = 0; i < 85; i++) {
      const t = i / 84
      const y = 440 - 430 * t
      const x = 128 + side * (0.82 + r() * 0.18) * (30 + 95 * Math.sin((0.09 + 0.91 * t) * Math.PI))
      const tip = y - 16 - 97 * (1 - t) - 17 * r()
      ctx.fillStyle = ['#e2e2bd', '#bbccad', '#f5f1ca', '#c3c69b', '#a9bd88'][Math.floor(r() * 5)]
      ctx.beginPath()
      ctx.moveTo(128, y)
      ctx.quadraticCurveTo((128 + x) / 2, y - 20, x, tip)
      ctx.quadraticCurveTo((128 + x) / 2, y, 128, y + 7 + r() * 3)
      ctx.fill()
    }
}

export const leaves = vegetation(512, 512, leafCluster)
export const palmLeaves = vegetation(256, 512, feather)

// A shallow, curved spray keeps the side silhouette broken up from ground
// level. The normals are those of the leafy volume, not the supporting sheet.
function spray(planes, curved) {
  const positions = [],
    uv = [],
    normals = [],
    indices = []
  for (let i = 0; i < planes; i++) {
    const a = i * 2.4,
      c = Math.cos(a),
      s = Math.sin(a)
    const high = i % 3 === 2,
      slope = high ? 0.62 : 0.98,
      lean = Math.sqrt(1 - slope * slope)
    const k = positions.length / 3
    function vertex(x, y, bend) {
      const t = y * lean + 0.11 + bend
      positions.push(
        1.29 * (x * c + t * s),
        1.29 * y * slope + (high ? 0.23 : 0) + 0.25 * bend,
        1.29 * (t * c - x * s),
      )
      uv.push(0.5 + x * 0.5, 0.5 + y * 0.5)
      const n = new T.Vector3(x * c + t * s, 0.79 + y * slope * 0.68, t * c - x * s).normalize()
      normals.push(n.x, n.y, n.z)
    }
    for (const y of [-1, 1]) for (const x of [-1, 1]) vertex(x, y, 0)
    if (curved) {
      vertex(0, 0, 0.32)
      indices.push(k, k + 1, k + 4, k + 1, k + 3, k + 4, k + 3, k + 2, k + 4, k + 2, k, k + 4)
    } else indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  return geometry
}
export const crown = spray(5, true),
  farCrown = spray(3, false)

// Mottled, tapering trunks flare out near the roots. Keep sight lines and
// collision centres fixed. The pale lime wash belongs to the bark itself.
function stem(palm) {
  const g = new T.CylinderGeometry(palm ? 0.86 : 0.63, 1, 1, 9, 5, true)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i) + 0.5
    const s = h === 0 ? (palm ? 1.13 : 1.3) : 1
    p.setX(i, p.getX(i) * s + 0.52 * Math.sin(3.6 * h))
    p.setZ(i, p.getZ(i) * s + 0.36 * Math.sin(5 * h))
  }
  g.computeVertexNormals()
  return g
}
export const trunk = stem(false),
  palmStem = stem(true)

// A folded frond grows up from its trunk, then bends down under its own weight.
export const frond = new T.PlaneGeometry(1, 1, 2, 7)
const pos = frond.attributes.position
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i),
    t = pos.getY(i) + 0.5
  pos.setXYZ(i, -x, t * (0.96 - 1.18 * t) - Math.abs(x) * t * 0.35, t)
}
frond.computeVertexNormals()
