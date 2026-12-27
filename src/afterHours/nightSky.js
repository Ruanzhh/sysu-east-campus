import * as T from 'three'
import { randomStream } from './light.js'

// A distant view behind the glazing. Raindrops move on the pane while the
// sky, neighbouring buildings and branches stay fixed.
export function nightSky(clock) {
  const canvas = document.createElement('canvas'),
    rand = randomStream(341)
  canvas.width = 2048
  canvas.height = 640
  const c = canvas.getContext('2d')
  const gradient = c.createLinearGradient(0, 0, 0, 640)
  gradient.addColorStop(0, '#173042')
  gradient.addColorStop(0.67, '#538095')
  gradient.addColorStop(1, '#15292d')
  c.fillStyle = gradient
  c.fillRect(0, 0, 2048, 640)
  for (let x = -20; x < 2048; ) {
    const w = 110 + rand() * 200,
      h = 150 + rand() * 172
    c.fillStyle = rand() > 0.55 ? '#192a31' : '#1f343d'
    c.fillRect(x, 610 - h, w, h)
    c.fillRect(x + 10, 587 - h, 43, 39)
    for (let j = x + 12; j < x + w - 20; j += 27)
      for (let y = 619 - h; y < 590; y += 32) {
        c.fillStyle = rand() < 0.1 ? (rand() < 0.68 ? '#d2b88a' : '#90abb4') : '#101f29'
        c.fillRect(j, y, 17, 19)
        c.fillStyle = '#23323c'
        c.fillRect(j + 6, y, 2, 19)
      }
    x += w + 9 + rand() * 26
  }
  function branch(x, y, a, length, depth) {
    const u = x + length * Math.sin(a),
      v = y - length * Math.cos(a)
    c.strokeStyle = '#0a171dcc'
    c.lineWidth = depth ** 1.5
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + (u - x) * 0.6, y + (v - y) * 0.35, u, v)
    c.stroke()
    if (depth <= 2) {
      for (let i = 0; i < 80; i++) {
        c.fillStyle = rand() > 0.45 ? '#12262bb8' : '#101e24bd'
        c.beginPath()
        c.ellipse(
          u + rand() * 78 - 39,
          v + rand() * 53 - 26,
          rand() * 12,
          3 + rand() * 5,
          rand() * 3,
          0,
          Math.PI * 2,
        )
        c.fill()
      }
    }
    if (depth <= 1) return
    branch(u, v, a + rand() * 0.83, length * (0.63 + rand() * 0.27), depth - 1)
    branch(u, v, a - rand() * 0.94, length * (0.53 + rand() * 0.34), depth - 1)
  }
  for (let x = 22; x < 2048; x += 190 + rand() * 290) branch(x, 674, rand() - 0.5, 75 + rand() * 126, 6)
  for (let k = 0; k < 2100; k++) {
    c.fillStyle = '#9cbfc733'
    c.fillRect(rand() * 2048, rand() * 640, 1 + rand(), 1 + rand() * 5)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = T.RepeatWrapping
  const mat = new T.MeshBasicMaterial({ map, fog: false })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.tRain = clock
    shader.fragmentShader =
      'uniform float tRain;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
       vec2 q=vMapUv*vec2(375.,14.);
       float seed=fract(sin(floor(q.x)*99.37)*316.17);
       float beads=fract(q.y+tRain*(.5+seed*.37)+seed);
       float rain=smoothstep(.4,.49,fract(q.x))*(1.-smoothstep(.49,.57,fract(q.x)))*pow(beads,8.);
       vec3 night=texture2D(map,vMapUv+vec2(rain*.003,0.)).rgb;
       diffuseColor.rgb=night*.75+rain*vec3(.055,.081,.097);
    `,
      )
  }
  return mat
}
// Four small masks on one sheet. Contact shadows, drink rings and wheel
// marks share the same transparent batch. The glass samples the last cell.
export function contactMap() {
  const size = 256,
    rand = randomStream(3174)
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 2 * size
  const c = sheet.getContext('2d')
  const contact = c.createImageData(size, size)
  const pixels = contact.data
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = Math.max(0, Math.abs(x - 127.5) / 4 - 19)
      const v = Math.max(0, Math.abs(y - 127.5) / 4 - 19)
      const i = 4 * (y * size + x)
      pixels[i] = pixels[i + 1] = pixels[i + 2] = 255
      pixels[i + 3] = Math.round(255 * Math.exp(-(u * u + v * v) / 32))
    }
  c.putImageData(contact, 0, 0)
  c.strokeStyle = c.fillStyle = '#fff'
  c.lineCap = 'round'
  function arc(x, y, r, a, length, width, opacity) {
    c.beginPath()
    c.arc(x, y, r, a, a + length)
    c.lineWidth = width
    c.globalAlpha = opacity
    c.stroke()
  }
  // The stain dried unevenly on one side of the cup.
  for (let j = 0; j < 87; j++) {
    const a = rand() * 5.32
    arc(384, 128, 78 + rand() * 8, a, 0.04 + rand() * 0.42, 1 + rand() * 4, 0.12 + 0.29 * rand())
  }
  arc(384, 128, 80, 0.28, 4.28, 14, 0.094)
  for (let j = 0; j < 20; j++) {
    c.globalAlpha = rand() * 0.61
    c.beginPath()
    c.arc(439 + rand() * 59, 140 + rand() * 89, 1 + rand() * 4, 0, Math.PI * 2)
    c.fill()
  }
  for (let j = 0; j < 55; j++) {
    const offset = rand() * 43
    arc(
      324,
      415,
      186 + offset,
      2.72 + rand() * 0.74,
      0.031 + rand() * 0.26,
      1 + rand() * 3,
      0.06 + 0.28 * rand(),
    )
  }
  c.beginPath()
  c.rect(258, 258, 252, 252)
  c.clip()
  for (let j = 0; j < 132; j++)
    arc(
      291,
      589,
      138 + rand() * 164,
      4.52 + rand() * 0.61,
      0.08 + rand() * 0.72,
      1 + rand() * 5,
      rand() * 0.068,
    )
  for (let j = 0; j < 520; j++) {
    const x = 259 + rand() * 249
    c.globalAlpha = 0.08 + rand() * 0.31
    c.fillRect(x, 259 + Math.pow(rand(), 0.46) * 250, 0.7 + rand() * 1.1, 1 + Math.pow(rand(), 10) * 31)
  }
  return new T.CanvasTexture(sheet)
}
export function softDot() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  const halo = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [k, t] of [
    [0, 1],
    [0.12, 0.54],
    [0.36, 0.15],
    [0.75, 0.027],
    [1, 0],
  ])
    halo.addColorStop(k, 'rgba(255,255,255,' + t + ')')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
