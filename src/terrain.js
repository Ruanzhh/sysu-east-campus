import { outdoorGround } from './outdoorMaterials.js'
import { T, pi, tau, rnd, pick, lay, mesh, box, S, U, W, mu, mw, canvas, gl, terrace } from './engine.js'
import {
  roads,
  ponds,
  edge,
  ring,
  outline,
  south,
  paths,
  courts,
  lawnLanes,
  southBank,
} from './roads.js'
import { paintWood, paintWestTrails, westHeight, westMesh } from './westBank.js'
import { paintSports } from './sports.js'
import { livingPaving, hillMesh } from './living.js'
import { paintConstruction } from './construction.js'
import { paintGates } from './gates.js'
import { paintCrossing } from './bridge.js'
import { paintTunnel } from './tunnel.js'
import { wings, links } from './xiaoyuanPlan.js'

function trace(c, p) {
  c.beginPath()
  c.moveTo(p[0], p[1])
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1])
}
function fill(c, p, color) {
  trace(c, p)
  c.fillStyle = color
  c.fill()
}
function line(c, p, width, color) {
  trace(c, p)
  c.lineWidth = width
  c.strokeStyle = color
  c.lineJoin = c.lineCap = 'round'
  c.stroke()
}
// Work from the outside in across all connected roads. The gutter and the
// darker asphalt at the shoulder stop at junctions instead of crossing them.
// Only the two visible ground atlases call this, never the navigation bitmap.
function roadFinish(c, roads) {
  const asphalt = roads.filter(({ width }) => width >= 7)
  for (const [extra, color] of [
    [0.62, '#9e9b90'],
    [0.51, '#ccc9bf'],
    [0.12, '#737574'],
    [0.02, '#42494c'],
  ])
    for (const { p, width } of asphalt) line(c, p, width + extra, color)
  for (const { p, width } of roads) if (width < 7) line(c, p, width, '#ccc2ad')
  // Faint, broad changes in aggregate and wear. The bands fade into one
  // another at normal riding distance, including on bends and slopes.
  for (const [ratio, color] of [
    [0.96, '#5f686e'],
    [0.91, '#6b747a'],
    [0.83, '#717a80'],
    [0.74, '#747d83'],
    [0.65, '#717a80'],
    [0.48, '#6e777d'],
    [0.37, '#717a80'],
    [0.29, '#747d83'],
    [0.21, '#717a80'],
    [0.14, '#6c757b'],
  ])
    for (const { p, width } of asphalt) line(c, p, width * ratio, color)
  c.save()
  for (const { p, width } of asphalt)
    if (width >= 8) {
      c.setLineDash([2.6, 3.7])
      trace(c, p)
      c.strokeStyle = '#e4e1ce'
      c.lineCap = 'butt'
      c.lineWidth = 0.135
      c.stroke()
    }
  c.restore()
}

function crossings(c, u, w, acrossX, size) {
  c.fillStyle = '#fff6dc'
  for (let j = -3; j <= 3; j++) {
    if (acrossX) c.fillRect(u + j * 1.02 - 0.29, w - size / 2, 0.58, size)
    else c.fillRect(u - size / 2, w + j * 1.02 - 0.29, size, 0.58)
  }
}

function axisPaving(c) {
  c.fillStyle = '#d3c0a5'
  c.fillRect(714.4, 166, 31.2, 54.5)
  for (let j = 0; j < 33; j++) {
    c.fillStyle = j % 4 === 0 ? '#ad9480' : '#bca891'
    c.fillRect(714.4, 166 + j * 1.66, 31.2, j % 4 === 0 ? 0.16 : 0.055)
  }
  for (let k = -5; k <= 5; k++) c.fillRect(730 + k * 2.8, 166, 0.085, 54)
  for (let w of [185, 205]) {
    c.fillStyle = '#927462'
    c.fillRect(714.4, w, 31.2, 0.4)
    c.fillStyle = '#fae4c2'
    c.fillRect(714.4, w + 0.44, 31.2, 0.24)
  }
  for (const u of [710, 750]) {
    crossings(c, u, 217, true, 3.98)
    crossings(c, u, 309, true, 3.55)
    for (const j of [-1, 1]) {
      c.fillStyle = '#e3d2b4'
      c.fillRect(u - 0.1 + j * 3.47, 233, 0.2, 60)
    }
  }
  const west = southBank.slice(-6)
  // The pale stone finish continues west over the bend above the pond.
  line(c, west, 10.84, '#b2977e')
  line(c, west, 10.4, '#d4bea1')
  line(c, west, 7.27, '#ae9680')
  line(c, west, 7.02, '#d9c4a8')
  c.setLineDash([0.13, 2.09])
  line(c, west, 0.27, '#8e7a69')
  c.setLineDash([])
  for (const [u, w] of [
    [650, 541],
    [802, 676],
    [637, 682],
  ])
    crossings(c, u, w, false, 3.2)
  for (const [u, w] of [
    [685, 362],
    [779, 365],
    [710, 351],
    [750, 351],
  ])
    crossings(c, u, w, true, 3.25)
}

// Match ground joints to the same turns used by the navigation graph.
function academicPaving(c) {
  for (const u of lawnLanes.slice(1, 3)) {
    for (const [v, h] of [
      [364, 54],
      [426, 107],
    ]) {
      c.fillStyle = '#ba8664'
      for (let j of [-1, 1]) c.fillRect(u + j * 2.43 - 0.22, v, 0.44, h)
      c.fillStyle = '#a28770'
      for (let i = v; i < v + h; i += 1.8) c.fillRect(u - 2.2, i, 4.4, 0.05)
      c.fillRect(u - 0.027, v, 0.054, h)
    }
  }
  c.fillStyle = '#90bd53'
  c.fillRect(711.68, 426, 37.65, 107)
  for (let k = 0; k < 13; k++) {
    c.fillStyle = k % 2 ? '#91bf56' : '#95c058'
    c.fillRect(711.68, 426 + k * 8.22, 37.65, 8.22)
  }
  for (const u of lawnLanes) {
    crossings(c, u, 415, true, 3.5)
    crossings(c, u, 429, true, 3.5)
    if (u === 685 || u === 779) crossings(c, u, 526, true, 3.5)
  }
  for (const [west, inner, east, roadU, last] of courts) {
    const pts = [784, west, 816, west, 820, inner, east, inner, roadU - 5, inner, roadU, last]
    line(c, pts, 4.56, '#ad7056')
    line(c, pts, 3.39, '#dfc7a4')
    c.fillStyle = '#af8d71'
    for (let u = 786; u < roadU - 6; u += 1.4) {
      if (u >= 816 && u < 820) continue
      const v = u < 816 ? west : inner
      c.fillRect(u, v - 1.68, 0.058, 3.36)
    }
    for (const [u, v] of [
      [800, west],
      [east, inner],
    ]) {
      c.fillStyle = '#bf906e'
      for (const i of [-1, 1]) c.fillRect(u - 9, v + i * 4.82, 18, 0.32)
    }
    crossings(c, 779, west, false, 4)
  }
  for (const w of [545, 559]) {
    c.fillStyle = '#c0b8a2'
    c.fillRect(809, w - 3.2, 52, 6.4)
    c.fillStyle = '#f6eacd'
    for (let i = 0; i < 52; i++) c.fillRect(809 + i, w - 3.2, 0.083, 6.4)
  }
  crossings(c, 685, 422, false, 3.7)
  // Small inlays below the statue, flagpole terrace and western portico.
  for (const [u, w, d] of [
    [730, 375, 5],
    [730, 413, 4.9],
  ]) {
    c.beginPath()
    c.arc(u, w, d, 0, tau)
    c.lineWidth = 0.39
    c.strokeStyle = '#b68168'
    c.stroke()
  }
}
function land(c, mask = false, mini = false) {
  c.fillStyle = mask ? '#000' : mini ? '#53795f' : '#8bb265'
  c.fillRect(-500, -500, 2400, 2550)
  for (let shape of [outline, south]) fill(c, shape, mask ? '#555' : mini ? '#9ac98a' : '#9ac667')
  if (!mask) paintWood(c, mini)
  // Use the same river colours on the static ground and the moving
  // high-resolution patch. Blend back to blue upstream of the bend.
  const river = c.createRadialGradient(348, 949, 5, 347, 949, 132)
  river.addColorStop(0, '#607d5b')
  river.addColorStop(0.55, '#699679')
  river.addColorStop(1, '#6aaea9')
  for (let p of ponds) {
    fill(c, p, mask ? '#000' : mini ? '#65becd' : p === ponds[1] ? river : '#6aaea9')
    if (!mask && !mini) {
      line(c, p, 0.9, '#a4b682')
      line(c, p, 0.22, '#cad68e')
    }
  }
  if (mini) {
    c.fillStyle = '#91bb6a'
    c.beginPath()
    c.arc(620, 486.5, 7.9, 0, tau)
    c.fill()
  }
  if (!mask && !mini && c === tc)
    for (let p of ponds) {
      c.save()
      trace(c, p)
      c.clip()
      for (let j = 0; j < 13000; j++) {
        c.fillStyle = pick(['#86d6d3', '#9ed8d6', '#57b1c7'])
        c.fillRect(rnd(211, 1050), rnd(220, 1100), rnd(0.6, 4), 0.23)
      }
      c.restore()
    }
  if (!mask && !mini && c !== tc) {
    // Deterministic highlights on the close-up water, independent of the tree RNG.
    const bounds = c.getTransform()
    for (const points of ponds) {
      c.save()
      trace(c, points)
      c.clip()
      for (let i = 0; i < 12000; i++) {
        const u = i < 10200 ? 230 + ((i * 451.4312) % 798) : 301 + ((i * 13.271) % 78),
          w = i < 10200 ? 225 + ((i * 277.1937) % 520) : 830 + ((i * 17.2843) % 227)
        if (
          bounds.a * u + bounds.e < -7 ||
          bounds.a * u + bounds.e > c.canvas.width ||
          bounds.d * w + bounds.f < 0 ||
          bounds.d * w + bounds.f > c.canvas.height
        )
          continue
        c.fillStyle = i % 6 === 0 ? '#a5d5c7' : i % 3 === 0 ? '#82beb4' : '#62a59e'
        c.fillRect(u, w, 0.53 + (i % 17) * 0.09, 0.095 + (i % 4) * 0.027)
      }
      c.restore()
    }
  }
  // Planted median between the two branches of 逸仙道.
  c.fillStyle = mask ? '#555' : '#8aba61'
  c.fillRect(714.2, 229, 31.6, 68)
  for (let { p, width } of edge) {
    line(c, p, width + 1.5, mask ? '#000' : '#676f77')
    if (!mask && !mini && p === ring) {
      // Stroke the pairs of markings concentrically so they follow every bend.
      c.save()
      line(c, ring, 30.78, '#f8f2da')
      line(c, ring, 30.4, '#676f77')
      for (const d of [21.22, 12.13]) {
        c.setLineDash([3.5, 4.25])
        line(c, ring, d + 0.34, '#f9f4dc')
        c.setLineDash([])
        line(c, ring, d, '#676f77')
      }
      line(c, ring, 3.12, '#d1c5ab')
      c.restore()
    }
    if (!mask) line(c, p, 2.5, '#93b96f')
  }
  for (let p of paths) fill(c, p, mask ? '#ddd' : '#e1c5a0')
  for (const l of links) if (l.paving) fill(c, l.paving, mask ? '#ddd' : mini ? '#ffebcd' : '#dec9ab')
  for (const w of wings)
    for (const { path, halfWidth } of w.doors) {
      const width = (2 * halfWidth) / S
      line(c, path, width, mask ? '#ddd' : mini ? '#ffebcd' : '#ad9074')
      if (mask || mini) continue
      line(c, path, width - 0.52, '#dec9ab')
      // The light joints follow the grade all the way to each bottom step.
      c.setLineDash([0.065, 1.32])
      c.lineCap = 'butt'
      c.lineWidth = width - 0.7
      c.strokeStyle = '#c0a88b'
      c.stroke()
      c.setLineDash([])
      c.lineCap = 'round'
    }
  // Leave the two lanes of the ring road intact underneath the elevated footbridge.
  // Residential streets have their own continuous pavement and junctions.
  const visibleRoads = roads.filter(({ name, walk }) => !walk && (mask || mini || name !== '跨路天桥'))
  for (let { p, width } of visibleRoads)
    line(c, p, width + 1.6, mask ? '#ccc' : mini ? '#eef2d7' : '#dfd1b5')
  if (mask || mini) for (let { p, width } of visibleRoads) line(c, p, width, mask ? '#fff' : '#fff8de')
  if (!mask && !mini) {
    roadFinish(c, visibleRoads)
    for (let [u, w] of [
      [717, 541],
      [389, 632],
      [434, 689],
      [946, 344],
      [710, 301],
      [750, 301],
    ]) {
      c.fillStyle = '#fff5d9'
      for (let i = -3; i <= 3; i++) c.fillRect(u + i * 1.04, w - 1.6, 0.55, 3.2)
    }
    academicPaving(c)
    axisPaving(c)
  }
  if (!mask) {
    // North plaza continuous sandstone paving and dark granite inlay
    c.save()
    c.fillStyle = mini ? '#e9d5ae' : '#d6b698'
    c.fillRect(673, 533, 114, 37)
    if (!mini) {
      c.beginPath()
      c.rect(673, 533, 114, 37)
      c.clip()
      for (let i = 673; i < 789; i += 0.74) {
        c.fillStyle = '#987966'
        c.fillRect(i, 533, 0.023, 37)
      }
      for (let i = 533; i < 571; i += 0.74) c.fillRect(673, i, 114, 0.023)
      for (let j of [-1, 1])
        for (let d of [13, 24, 36, 48]) {
          c.fillStyle = '#866d62'
          c.fillRect(730 + j * d, 533, 0.18, 37)
          c.fillStyle = '#efe0bf'
          c.fillRect(730 + j * d + 0.18, 533, 0.24, 37)
        }
      for (let i of [535, 545, 555, 565]) {
        c.fillStyle = '#82665a'
        c.fillRect(673, i, 114, 0.16)
        c.fillStyle = '#f3d5b0'
        c.fillRect(673, i + 0.16, 114, 0.14)
      }
    }
    c.restore()
    for (let j of [-1, 1]) {
      const a = 730 + j * 56
      const p = [a, 545, a, 648, a - j * 1.8, 653, a - j * 6, 655, 730, 655]
      line(c, p, 10.35, mini ? '#f1e8d3' : '#c6c2ad')
      line(c, p, 7.5, mini ? '#fffbe7' : '#d9bd98')
      if (!mini) {
        // Tiled flanks with paired stone inlays, drainage grates and short joints.
        c.fillStyle = '#b69675'
        for (let i = 554; i < 648; i += 0.75) c.fillRect(a - 3.7, i, 7.4, 0.023)
        for (let i = -4; i <= 4; i++) c.fillRect(a + i * 0.75, 554, 0.024, 94)
        for (let side of [-1, 1]) {
          const x = a + side * 3.7
          c.fillStyle = '#656465'
          c.fillRect(x - 0.12, 554, 0.24, 94)
          c.fillStyle = '#f2e2c5'
          c.fillRect(x - side * 0.42 - 0.15, 554, 0.3, 94)
          c.fillStyle = '#8b7561'
          c.fillRect(x - side * 0.69 - 0.05, 554, 0.1, 94)
        }
        c.fillStyle = '#f7eace'
        for (let i = 555; i < 647; i += 9) c.fillRect(a - 3.3, i, 6.6, 0.23)
      }
    }
  }
  // South plaza. Keep the east–west walking line separate from the road along
  // the gym. Two north–south paths go around the central planted island.
  c.fillStyle = mask ? '#ddd' : mini ? '#fff6e6' : '#dfc7a5'
  c.fillRect(674, 650.8, 112, 11)
  for (const u of [696, 757]) c.fillRect(u - 3.5, 645, 7, 31.5)
  c.fillRect(722, 645, 16, 9)
  if (!mask && !mini) {
    c.fillStyle = '#bca384'
    for (let u = 674; u < 786; u += 0.75) c.fillRect(u, 651, 0.024, 10.6)
    for (let w = 651; w < 661.7; w += 0.75) c.fillRect(674, w, 112, 0.024)
    c.strokeStyle = '#977e68'
    c.lineWidth = 0.22
    c.strokeRect(723, 652.7, 14, 7)
    c.strokeStyle = '#f7e5c4'
    c.lineWidth = 0.6
    c.strokeRect(722.56, 652.26, 14.88, 7.88)
    for (const u of [696, 757]) {
      c.fillStyle = '#fff6d8'
      for (let i = -4; i <= 4; i++) c.fillRect(u - 1.72, 682 + i * 1.11 - 0.29, 3.44, 0.58)
    }
  }
  c.fillStyle = mask ? '#000' : mini ? '#85b464' : '#8fb55b'
  c.beginPath()
  c.roundRect(700.5, 662.5, 52, 11.6, 1.8)
  c.fill()
  paintSports(c, mask, mini)
  livingPaving(c, mask, mini)
  paintWestTrails(c, mask, mini)
  paintCrossing(c, mask, mini)
  if (!mini) paintGates(c, mask, mini)
  paintTunnel(c, mask, mini)
  if (mini) paintGates(c, mask, mini)
  paintConstruction(c, mask, mini)
  c.beginPath()
  c.arc(234, 850, 8, 0, tau)
  c.fillStyle = mask ? '#000' : '#478259'
  c.fill()
}
const mwid = 1220,
  mhei = 1550,
  maskCan = canvas(mwid, mhei),
  maskctx = maskCan.getContext('2d', { willReadFrequently: true })
land(maskctx, true)
const pixels = maskctx.getImageData(0, 0, mwid, mhei).data
function terrain(u, w) {
  return u < 0 || w < 0 || u >= 1219 || w >= 1549
    ? 0
    : pixels[(Math.floor(w) * mwid + Math.floor(u)) * 4]
}
const texCan = canvas(3072, 3904),
  tc = texCan.getContext('2d', { willReadFrequently: true })
tc.scale(3072 / mwid, 3904 / mhei)
land(tc)
const groundTex = new T.CanvasTexture(texCan)
groundTex.colorSpace = T.SRGBColorSpace
groundTex.anisotropy = 8
// Only split the main terrain where the terrace changes the cross-slope.
const columns = [0, ...terrace, mwid]
const ground = new T.PlaneGeometry(mwid * S, mhei * S, columns.length - 1, 1250)
for (let i = 0; i < ground.attributes.position.count; i++) {
  const u = columns[i % columns.length]
  ground.attributes.position.setX(i, (u - mwid / 2) * S)
  ground.attributes.uv.setX(i, u / mwid)
}
mesh(
  lay(ground, W(mhei / 2), U(mwid / 2)),
  outdoorGround({ map: groundTex, alphaTest: 0.45 }),
  U(mwid / 2),
  0,
  W(mhei / 2),
  1,
  1,
  1,
  0,
  -pi / 2,
)
hillMesh(groundTex, mwid, mhei)
westMesh(groundTex, mwid, mhei)
box(0x8bb265, 0, -6, 0, 4200, 1, 4300)
const detailCanvas = canvas(2048, 2048),
  dc = detailCanvas.getContext('2d', { willReadFrequently: true })
const nearTex = new T.CanvasTexture(detailCanvas)
nearTex.colorSpace = T.SRGBColorSpace
nearTex.anisotropy = 8
const flatPatch = new T.PlaneGeometry(160 * S, 160 * S, 1, 160)
const ridgePatch = new T.PlaneGeometry(160 * S, 160 * S, 160, 160)
const streetPatch = mesh(
  flatPatch,
  outdoorGround({
    map: nearTex,
    alphaTest: 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  }),
  0,
  0.012,
  0,
  1,
  1,
  1,
  0,
  -pi / 2,
)
let oldU = -100,
  oldV = -100
function sharpen(X, Z) {
  const a = Math.round(mu(X) / 64) * 64,
    b = Math.round(mw(Z) / 64) * 64
  if (a === oldU && b === oldV) return
  oldU = a
  oldV = b
  dc.setTransform(12.8, 0, 0, 12.8, 12.8 * (80 - a), 12.8 * (80 - b))
  land(dc)
  if (a < 431 && b > 795 && b < 1122) {
    streetPatch.geometry = ridgePatch
    const p = ridgePatch.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, westHeight(U(a) + p.getX(i), W(b) - p.getY(i)))
    p.needsUpdate = true
    ridgePatch.computeVertexNormals()
    ridgePatch.computeBoundingSphere()
  } else if (a + 80 > terrace[0] && a - 80 < terrace[3] && b + 80 > 590 && b - 80 < 640) {
    streetPatch.geometry = lay(ridgePatch, W(b), U(a))
  } else {
    streetPatch.geometry = flatPatch
    lay(flatPatch, W(b), U(a))
  }
  streetPatch.position.set(U(a), 0.015, W(b))
  nearTex.needsUpdate = true
}
const miniCan = canvas(2440, 3100),
  mc = miniCan.getContext('2d', { willReadFrequently: true })
function paintAtlas() {
  mc.setTransform(2, 0, 0, 2, 0, 0)
  land(mc, false, true)
}
paintAtlas()
miniCan.addEventListener('contextrestored', paintAtlas)
gl.domElement.addEventListener('webglcontextrestored', () => {
  // A GPU reset can also clear the offscreen canvases used for the map
  // and the moving texture patch, even after the 3D view has returned.
  oldU = oldV = -100
  paintAtlas()
})

export { mwid, mhei, terrain, sharpen, miniCan }
