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
      [694, 681],
      [758, 682],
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
      line(c, p, 10.35, mini ? '#f1e8d3' : '#c4bdaf')
      line(c, p, 7.5, mini ? '#fffbe7' : '#626a73')
      if (!mini) {
        for (let k of [-1, 1]) {
          line(c, [a + k * 3.41, 553, a + k * 3.41, 647], 0.105, '#e9e2ce')
        }
        c.setLineDash([2.7, 4.3])
        line(c, [a, 554, a, 642], 0.13, '#f3e8cb')
        c.setLineDash([])
      }
    }
  }
  // The two walkways are aligned with the approaches on the gym side.
  for (const [u, width] of [
    [696, 5.5],
    [730, 11],
    [757, 5.5],
  ]) {
    c.fillStyle = mask ? '#ccc' : mini ? '#fff8de' : '#cbbaa2'
    c.fillRect(u - width / 2, 644.5, width, 6.3)
    if (!mask && !mini) {
      c.fillStyle = '#9c8978'
      for (let i = 0; i < 10; i++) c.fillRect(u - width / 2, 644.6 + i * 0.67, width, 0.036)
      for (let j of [-1, 1]) c.fillRect(u + j * (width / 2 - 0.32), 644.6, 0.095, 6.2)
    }
  }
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
