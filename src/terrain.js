import { T, pi, tau, rnd, pick, round, lay, mesh, box, dark, S, U, W, mu, mw, canvas } from './engine.js'
import { roads, ponds, edge, outline, south, paths } from './roads.js'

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
function land(c, mask = false, mini = false) {
  c.fillStyle = mask ? '#000' : mini ? '#53795f' : '#8bb265'
  c.fillRect(-500, -500, 2400, 2550)
  for (let shape of [outline, south]) fill(c, shape, mask ? '#555' : mini ? '#9ac98a' : '#9ac667')
  for (let p of ponds) fill(c, p, mask ? '#000' : '#65becd')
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
  for (let { p, width } of edge) {
    line(c, p, width + 1.5, mask ? '#000' : '#676f77')
    if (!mask) line(c, p, 2.5, '#93b96f')
  }
  for (let p of paths) fill(c, p, mask ? '#ddd' : '#e1c5a0')
  for (let { p, width } of roads) line(c, p, width + 1.6, mask ? '#ccc' : mini ? '#eef2d7' : '#dfd1b5')
  for (let { p, width } of roads)
    line(c, p, width, mask ? '#fff' : mini ? '#fff8de' : width >= 7 ? '#707b82' : '#d2c4a9')
  if (!mask && !mini) {
    for (let { p, width } of roads)
      if (width >= 8) {
        c.setLineDash([2.6, 3.7])
        line(c, p, 0.15, '#fff5cd')
        c.setLineDash([])
      }
    for (let [u, w] of [
      [717, 541],
      [389, 632],
      [434, 689],
      [946, 344],
      [710, 301],
      [750, 301],
      [350, 1026],
    ]) {
      c.fillStyle = '#fff5d9'
      for (let i = -3; i <= 3; i++) c.fillRect(u + i * 1.04, w - 1.6, 0.55, 3.2)
    }
    for (let u of [705, 754]) {
      c.fillStyle = '#c58b67'
      for (let j of [-1, 1]) c.fillRect(u + j * 2.43 - 0.22, 364, 0.44, 166)
      for (let i = 365; i < 532; i += 2) c.fillRect(u - 2.2, i, 4.4, 0.055)
    }
  }
  if (!mask) {
    if (!mini) {
      c.fillStyle = '#90bd53'
      c.fillRect(708.5, 426, 42, 107)
      for (let k = 0; k < 13; k++) {
        c.fillStyle = k % 2 ? '#91bf56' : '#95c058'
        c.fillRect(708.5, 426 + k * 8.22, 42, 8.22)
      }
    }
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
  for (let [u, w] of [
    [452, 885],
    [901, 728],
  ]) {
    if (!mask) {
      for (let [r, color] of [
        [0, '#cb7553'],
        [9, '#f0d69f'],
      ]) {
        c.fillStyle = color
        c.beginPath()
        c.roundRect(u - 42 + r, w - 74 + r, 84 - r * 2, 148 - r * 2, 41 - r)
        c.fill()
      }
      c.fillStyle = '#66a855'
      c.fillRect(u - 28, w - 50, 56, 100)
      c.lineWidth = 0.55
      c.strokeStyle = '#f9efcc'
      c.strokeRect(u - 27, w - 49, 54, 98)
      c.strokeRect(u - 27, w, 54, 49)
      c.beginPath()
      c.arc(u, w, 9, 0, tau)
      c.stroke()
      for (let j of [-1, 1]) c.strokeRect(u - 15, w + 49 * j, 30, -12 * j)
    }
  }
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 5; j++) {
      let u = 522 + j * 33,
        w = 785 + i * 30
      if (!mask) {
        c.fillStyle = j < 2 ? '#359575' : '#cb8559'
        c.fillRect(u, w, 30, 27)
        c.strokeStyle = '#f4e2bd'
        c.lineWidth = 0.5
        c.strokeRect(u + 1, w + 1, 28, 25)
        c.strokeRect(u + 1, w + 1, 14, 25)
      }
    }
  for (let [u, w, r] of [
    [234, 850, 8],
    [690, 1374, 16],
  ]) {
    c.beginPath()
    c.arc(u, w, r, 0, tau)
    c.fillStyle = mask ? '#000' : '#478259'
    c.fill()
  }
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
  tc = texCan.getContext('2d')
tc.scale(3072 / mwid, 3904 / mhei)
land(tc)
const groundTex = new T.CanvasTexture(texCan)
groundTex.colorSpace = T.SRGBColorSpace
groundTex.anisotropy = 8
mesh(
  lay(new T.PlaneGeometry(mwid * S, mhei * S, 1, 1250), W(mhei / 2)),
  new T.MeshLambertMaterial({ map: groundTex }),
  U(mwid / 2),
  0,
  W(mhei / 2),
  1,
  1,
  1,
  0,
  -pi / 2,
)
box(0x8bb265, 0, -0.6, 0, 4200, 1, 4300)
const detailCanvas = canvas(2048, 2048),
  dc = detailCanvas.getContext('2d')
const nearTex = new T.CanvasTexture(detailCanvas)
nearTex.colorSpace = T.SRGBColorSpace
nearTex.anisotropy = 8
const streetPatch = mesh(
  new T.PlaneGeometry(160 * S, 160 * S, 1, 160),
  new T.MeshLambertMaterial({
    map: nearTex,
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
  lay(streetPatch.geometry, W(b))
  streetPatch.position.set(U(a), 0.015, W(b))
  nearTex.needsUpdate = true
}
const miniCan = canvas(2440, 3100),
  mc = miniCan.getContext('2d')
mc.scale(2, 2)
land(mc, false, true)

export { mwid, mhei, terrain, sharpen, miniCan }
