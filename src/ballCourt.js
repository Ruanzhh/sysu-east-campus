// The match courts use the same scale as the campus. Keeping the background
// in its own scene lets the broadcast camera see over the entire playing area.
import { T, group, box, rod, mesh, orb, ball, cube, combine, paintedTexture, sign } from './engine.js'
import { grounds } from './ballGame.js'
const { PI, cos, sin, abs, atan2, max, min } = Math
const turn = 2 * PI
const cream = 0xfff6dc,
  iron = 0x24434a,
  orange = 0xf95a27

function badge(c, r) {
  c.save()
  c.scale(r, r)
  c.fillStyle = '#123e46'
  c.beginPath()
  c.arc(0, 0, 0.94, 0, turn)
  c.fill()
  c.strokeStyle = '#ffe2a4'
  c.lineWidth = 0.032
  c.stroke()
  for (let i = 0; i < 5; i++) {
    c.rotate(turn / 5)
    c.fillStyle = '#ff7240'
    c.beginPath()
    c.moveTo(0, -0.12)
    c.bezierCurveTo(-0.56, -0.67, -0.05, -0.95, 0.14, -0.73)
    c.quadraticCurveTo(0.31, -0.5, 0, -0.12)
    c.fill()
  }
  c.fillStyle = '#ffc359'
  c.beginPath()
  c.arc(0, 0, 0.195, 0, turn)
  c.fill()
  c.restore()
}

function surface(sport) {
  const { x: w, z: h, rim, three } = grounds[sport],
    hoop = !!rim
  const sx = w + 3,
    sz = h + 2.8
  const tex = paintedTexture(2048, 1280, (c) => {
    c.translate(1024, 640)
    c.scale(1024 / sx, 640 / sz)
    c.fillStyle = hoop ? '#23485a' : '#40895e'
    c.fillRect(-sx, -sz, sx * 2, sz * 2)
    if (hoop) {
      c.fillStyle = '#e19861'
      c.fillRect(-w, -h, 2 * w, 2 * h)
      for (let i = 0; i < 62; i++) {
        c.fillStyle = i % 3 === 2 ? '#fff7d814' : '#9a4d1112'
        c.fillRect(-w, -h + i * 0.244, 2 * w, 0.235)
      }
    } else {
      for (let i = 0; i < 12; i++) {
        c.fillStyle = i % 2 ? '#50a565' : '#58b169'
        c.fillRect(-w + (i * w) / 6, -h, w / 6 + 0.01, 2 * h)
      }
    }
    // Fine grain is seeded so the surface never flickers between frames.
    let seed = 1924
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 45000; i++) {
      c.fillStyle = i % 2 ? '#fff7d912' : '#092b3315'
      c.fillRect(
        (2 * random() - 1) * sx,
        (2 * random() - 1) * sz,
        hoop ? 0.066 : 0.024,
        hoop ? 0.019 : 0.039,
      )
    }
    c.strokeStyle = '#fffae8'
    c.lineWidth = hoop ? 0.069 : 0.085
    function line(x, z, u, v) {
      c.beginPath()
      c.moveTo(x, z)
      c.lineTo(u, v)
      c.stroke()
    }
    function arc(x, z, r, a = 0, b = turn) {
      c.beginPath()
      c.arc(x, z, r, a, b)
      c.stroke()
    }
    line(0, -h, 0, h)
    arc(0, 0, hoop ? 1.8 : 3.12)
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      if (hoop) {
        const stop = rim - Math.sqrt(three ** 2 - 6.6 ** 2)
        const a = atan2(6.6, rim - stop)
        c.fillStyle = '#da764d'
        c.beginPath()
        c.moveTo(w, 6.6)
        c.arc(rim, 0, three, PI - a, PI + a)
        c.lineTo(w, -6.6)
        c.fill()
        c.stroke()
        c.fillStyle = '#17666c'
        c.fillRect(w - 5.8, -2.45, 5.8, 4.9)
        c.strokeRect(w - 5.8, -2.45, 5.8, 4.9)
        arc(w - 5.8, 0, 1.8)
        line(rim, 1.26, w - 0.92, 1.26)
        line(rim, -1.26, w - 0.92, -1.26)
        arc(rim, 0, 1.26, PI / 2, PI * 1.5)
        for (const s of [-1, 1])
          for (const d of [1.75, 2.6, 3.65, 4.68]) line(w - d, s * 2.45, w - d, s * 2.65)
        c.fillStyle = '#fff3ce'
        c.fillRect(w - 0.09, -0.85, 0.18, 1.7)
      } else {
        c.strokeRect(w - 5.4, -6.18, 5.4, 12.36)
        c.strokeRect(w - 2.14, -3.8, 2.14, 7.6)
        arc(w - 4.1, 0, 2.94, PI - 1.11, PI + 1.11)
        arc(w - 4.12, 0, 0.1)
        arc(w, -h, 0.75, PI / 2, PI)
        arc(w, h, 0.75, PI, PI * 1.5)
        c.fillStyle = '#d7df8544'
        c.fillRect(w - 2, -3, 2, 6)
      }
      c.restore()
    }
    c.strokeRect(-w, -h, w * 2, h * 2)
    c.save()
    if (!hoop) c.globalAlpha = 0.32
    badge(c, hoop ? 1.69 : 1.57)
    c.restore()
    for (const d of [-1, 1]) {
      c.save()
      c.rotate(d < 0 ? PI : 0)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = hoop ? '#b1e1d2' : '#fcf3cc'
      c.font = '900 48px Arial, sans-serif'
      c.translate(0, h + 0.98)
      c.scale(0.016, 0.016)
      c.fillText('E A S T   C A M P U S      /      ' + (hoop ? 'H O O P S' : 'F O O T B A L L'), 0, 0)
      c.restore()
    }
  })
  const ground = new T.Mesh(new T.PlaneGeometry(2 * sx, 2 * sz), new T.MeshLambertMaterial({ map: tex }))
  ground.rotation.x = -PI / 2
  ground.receiveShadow = true
  return ground
}
function threads(root, color, opacity = 0.7) {
  const points = []
  return {
    add(a, b) {
      points.push(...a, ...b)
    },
    finish() {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
      const m = new T.LineSegments(
        geo,
        new T.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
      )
      root.add(m)
      return m
    },
  }
}
function goal(root, parts, d) {
  const { x, bar: h, goal: w } = grounds.football
  const line = threads(root, 0xfffce8, 0.76)
  for (const q of [-1, 1]) {
    const z = q * w
    rod(cream, [x * d, 0, z], [x * d, h, z], 0.068, parts)
    rod(cream, [x * d, 0, z], [(x + 1.44) * d, 0.04, z], 0.047, parts)
    rod(cream, [x * d, h, z], [(x + 0.91) * d, h, z], 0.041, parts)
    rod(iron, [(x + 0.91) * d, h, z], [(x + 1.44) * d, 0.04, z], 0.044, parts)
  }
  rod(cream, [x * d, h, -w], [x * d, h, w], 0.071, parts)
  rod(cream, [(x + 1.44) * d, 0.049, -w], [(x + 1.44) * d, 0.049, w], 0.045, parts)
  // Anchor the flexing net at the actual goal plane.
  for (let i = 0; i <= 34; i++) {
    const z = w * (i / 17 - 1)
    line.add([x * d, h, z], [(x + 0.91) * d, h, z])
    line.add([(x + 0.91) * d, h, z], [(x + 1.44) * d, 0, z])
  }
  for (let j = 0; j <= 14; j++) {
    const y = (h * j) / 14,
      back = (x + 1.44 - (0.53 * j) / 14) * d
    line.add([back, y, -w], [back, y, w])
    for (const q of [-1, 1]) line.add([x * d, y, q * w], [back, y, q * w])
  }
  for (let j = 1; j <= 6; j++) {
    const u = j / 7
    line.add([(x + 0.91 * u) * d, h, -w], [(x + 0.91 * u) * d, h, w])
    for (const q of [-1, 1]) line.add([(x + 0.91 * u) * d, h, w * q], [(x + 1.44 * u) * d, 0, w * q])
  }
  return line.finish()
}
function basket(root, parts, d) {
  const { rim: x, h } = grounds.basketball
  const body = group(root, x * d, h, 0)
  box(iron, 15.3 * d, 0.34, 0, 0.91, 0.68, 1.24, 0, parts)
  box(0x126d71, 15.3 * d, 1.7, 0, 0.32, 3.4, 0.35, 0, parts)
  box(0x1b9894, 15.3 * d, 0.95, 0, 0.5, 1.88, 0.58, 0, parts)
  rod(iron, [15.3 * d, 2.3, 0], [13 * d, 3.52, 0], 0.14, parts, cube)
  box(iron, 14.04 * d, 3.47, 0, 2.49, 0.16, 0.16, 0, parts)
  const board = 12.82 * d
  const glass = new T.MeshPhongMaterial({
    color: 0xc3edf3,
    transparent: true,
    opacity: 0.39,
    depthWrite: false,
    shininess: 54,
  })
  mesh(cube, glass, board, 3.48, 0, 0.055, 1.09, 1.85, 0, 0, 0, root)
  for (const s of [-1, 1]) {
    box(cream, board, 3.48 + 0.535 * s, 0, 0.071, 0.055, 1.88, 0, parts)
    box(cream, board, 3.48, 0.915 * s, 0.071, 1.11, 0.05, 0, parts)
    box(cream, board - 0.053 * d, 3.274 + 0.21 * s, 0, 0.02, 0.045, 0.63, 0, parts)
    box(cream, board - 0.053 * d, 3.274, 0.293 * s, 0.02, 0.44, 0.042, 0, parts)
  }
  box(orange, board - 0.097 * d, h, 0, 0.21, 0.055, 0.19, 0, parts)
  const rim = new T.Mesh(
    new T.TorusGeometry(0.23, 0.021, 8, 36),
    new T.MeshLambertMaterial({ color: orange }),
  )
  rim.rotation.x = PI / 2
  body.add(rim)
  const net = threads(body, 0xffffff, 0.94)
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < 4; j++) {
      const point = (k, j) => [
        (0.224 - j * 0.017) * cos((k * turn) / 14),
        -j * 0.114,
        (0.224 - j * 0.017) * sin((k * turn) / 14),
      ]
      const a = point(i, j)
      net.add(a, point(i - 0.5, j + 1))
      net.add(a, point(i + 0.5, j + 1))
      if (j === 3) net.add(point(i, 4), point(i + 1, 4))
    }
  return net.finish()
}

// A compact stand, red track and brick teaching wings frame the pitch. All
// static opaque parts are batched. The net, floor, players and ball move alone.
function scenery(root, hoop, parts, w, h) {
  const plate = (c, x, y, z, a, b, d) => box(c, x, y, z, a, b, d, 0, parts)
  const leaf = (color, x, y, z, r) => mesh(orb, color, x, y, z, r, r * 0.86, r, 0, 0, 0, parts)
  const concrete = 0xdab58f,
    rail = 0x254659
  plate(hoop ? 0xba6052 : 0xb96243, 0, -0.115, 0, 126, 0.19, 112)
  for (let s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      if (!hoop) plate(0xf7dcc4, 0, 0.004, s * (h + 3.5 + j * 1.07), 72, 0.012, 0.048)
    }
    for (let i = -5; i <= 5; i++) {
      const x = i * 3.4
      if (abs(i) === 4) continue
      plate(rail, x, 0.39, s * (h + 2.36), 3.38, 0.78, 0.09)
      plate(i % 3 === 0 ? 0xffb448 : 0x60d8bc, x, 0.745, s * (h + 2.36), 3.35, 0.057, 0.116)
    }
    const texts = [
      '东 校 体 育',
      'EAST  /  1924',
      hoop ? '木 棉 篮 球' : '木 棉 足 球',
      'EAST  /  1924',
      '东 校 体 育',
    ]
    for (let i = -2; i <= 2; i++)
      sign(
        texts[i + 2],
        i * 5.1,
        0.38,
        s * (h + 2.304),
        4.74,
        0.6,
        s === 1 ? PI : 0,
        i === 0 ? '#bd4529' : '#12444d',
        '#ffedbb',
        root,
      )
  }
  const back = -h - (hoop ? 5.15 : 8.1)
  // A bank of seats broken by two stair aisles.
  for (let r = 0; r < 6; r++) {
    const y = 0.39 + r * 0.525,
      z = back - r * 0.82
    plate(concrete, 0, y / 2, z, w * 2 + 0.64, y, 0.87)
    plate(cream, 0, y, z + 0.37, w * 2 + 0.64, 0.08, 0.087)
    for (let n = -18; n <= 18; n++) {
      const x = n * 0.857
      if (abs(n) === 7 || abs(x) > w - 0.62) continue
      const paint = (n + r * 3) % 5 === 0 ? 0xffbd50 : r % 3 === 0 ? 0xd35738 : 0x168286
      plate(paint, x, y + 0.16, z, 0.74, 0.136, 0.48)
      plate(paint, x, y + 0.355, z - 0.236, 0.73, 0.435, 0.086)
      if ((n * 31 + r * 11) % 7 === 0 || (n + r * 4) % 9 === 0) {
        const color = [0x2c7872, 0xffb534, 0xe55f43, 0x224563, 0xffefc4][abs(n + r * 13) % 5]
        plate(color, x, y + 0.415, z + 0.06, 0.411, 0.43, 0.259)
        mesh(ball, 0xf6bd80, x, y + 0.76, z + 0.05, 0.172, 0.188, 0.165, 0, 0, 0, parts)
        mesh(ball, 0x243335, x, y + 0.85, z + 0.04, 0.203, 0.143, 0.19, 0, 0, 0, parts)
        for (const a of [-1, 1]) plate(rail, x + a * 0.12, y + 0.164, z + 0.33, 0.171, 0.38, 0.19)
      }
    }
  }
  plate(rail, 0, 3.7, back - 4.8, 2 * w + 0.6, 1.47, 0.24)
  for (const x of [-w + 0.25, -w * 0.47, w * 0.47, w - 0.25])
    plate(cream, x, 3.18, back - 4.39, 0.24, 6.36, 0.28)
  plate(0x1a6866, 0, 6.425, back - 3, w * 2 + 1, 0.19, 4.45)
  plate(0xffca62, 0, 6.374, back - 0.8, w * 2 + 1, 0.115, 0.16)
  sign('中 山 大 学     /     东 校 园', 0, 3.81, back - 4.66, 11, 0.95, 0, '#214859', '#ffe4ab', root)
  for (const x of [-w - 1, w + 1])
    for (const z of [-h - 3.4, h + 3.4]) {
      rod(0x576270, [x, 0, z], [x, 10.9, z], 0.116, parts)
      plate(rail, x, 10.42, z, 2.25, 1.19, 0.19)
      for (let m = -2; m <= 2; m++)
        for (let a = 0; a < 2; a++)
          plate(cream, x + 0.423 * m, 10.19 + 0.462 * a, z - 0.126 * Math.sign(z), 0.36, 0.386, 0.14)
    }
  // Campus trees and windows are low-poly, with small variations in crown height.
  for (let s of [-1, 1]) {
    for (let i = -4; i <= 4; i++) {
      const x = s * (w + 6.58 + sin(i * 34) * 2.47),
        z = i * 4.81
      const y = 4.32 + 0.86 * sin(i * 37 + s)
      plate(0x745342, x, y * 0.5, z, 0.35, y, 0.34)
      leaf(i % 2 ? 0x368360 : 0x6a9a50, x, y, z, 2.58)
      leaf(i % 2 ? 0x88b049 : 0x68ab52, x + 0.83, y + 0.86, z + 0.28, 1.81)
      leaf(0x337a60, i * 5.15, 4.3, s * (h + 15.27), 3.3)
    }
    for (let j = -1; j < 2; j++) {
      const x = s * (w + 18 + j * 3),
        z = j * 21.7
      plate(0xad6451, x, 5, z, 8.78, 10.7, 20)
      for (let k = 0; k < 4; k++) {
        const y = k * 2.53
        plate(0xf5dbad, x - 4.52 * s, y + 2.493, z, 0.69, 0.32, 20.32)
        for (let a = -4; a <= 4; a++)
          plate(0x456976, x - 4.41 * s, y + 1.49, z + a * 2.07, 0.17, 1.56, 1.56)
      }
      for (let i = -3; i <= 3; i++) plate(0xecd7b8, x - 4.55 * s, 5.13, z + 3.1 * i, 0.43, 10.3, 0.245)
      plate(cream, x, 10.516, z, 9.42, 0.41, 20.55)
    }
  }
  for (let a = -2; a <= 2; a++) {
    const x = a * 13.2,
      z = back - 19.3 + sin(a) * 3,
      H = 12 + cos(a * 21) * 2
    plate(0xb96b50, x, H / 2, z, 12.5, H, 9)
    for (let j = 0; j < 4; j++) plate(0x3e6268, x, H - j * 2.49 - 1.57, z + 4.59, 11.4, 1.31, 0.25)
    for (let j = -3; j <= 3; j++) plate(cream, x + 1.8 * j, H * 0.5, z + 4.78, 0.26, H, 0.39)
    plate(cream, x, H, z, 13.5, 0.41, 10)
  }
}
export function fieldScene(sport) {
  const hoop = sport === 'basketball'
  const { x, z } = grounds[sport]
  const root = new T.Scene()
  root.background = new T.Color(0x97d4f0)
  root.fog = new T.Fog(0xffedc9, 29, 84)
  root.add(new T.HemisphereLight(0xfff9ff, 0xffddbb, 1.68))
  const sun = new T.DirectionalLight(0xffe6bc, 2.08)
  sun.position.set(-16, 23, 12)
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 21, bottom: -21, near: 0.01, far: 68 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00032
  sun.shadow.normalBias = 0.022
  sun.castShadow = true
  root.add(sun)
  const parts = group(root)
  root.add(surface(sport))
  const nets = [1, -1].map((d) => (hoop ? basket : goal)(root, parts, d))
  scenery(root, hoop, parts, x, z)
  combine(parts, new T.MeshLambertMaterial({ vertexColors: true }))
  parts.children[0].receiveShadow = true
  // Keep static scenery out of the dynamic shadow pass.
  return { root, nets }
}
function leather(hoop) {
  // Pick the nearest vertices of an icosahedron in direction space. A patch
  // centred on each vertex forms a pentagon, with the triangles between them
  // truncated into hexagons. The panel pattern stays continuous at the poles.
  const vertices = []
  for (let i = 0; i < 3; i++)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const v = [0, 0.52573 * a, 0.85065 * b]
        vertices.push([v[i], v[(i + 1) % 3], v[(i + 2) % 3]])
      }
  return paintedTexture(512, 256, (c) => {
    const image = c.createImageData(512, 256)
    for (let j = 0; j < 256; j++)
      for (let i = 0; i < 512; i++) {
        const t = ((j + 0.5) * PI) / 256,
          u = ((i + 0.5) * turn) / 512
        const x = -cos(u) * sin(t),
          y = cos(t),
          z = sin(u) * sin(t)
        let base
        if (hoop) {
          const seam = min(abs(x), abs(y), abs(abs(z) - 0.62 - 0.165 * cos(2 * atan2(y, x))))
          base = seam < 0.03 ? [49, 28, 24] : seam < 0.047 ? [184, 65, 17] : [250, 105, 25]
        } else {
          let a = -2,
            b = -2,
            c = -2,
            d = -2
          for (const v of vertices) {
            const f = x * v[0] + y * v[1] + z * v[2]
            if (f > a) {
              d = c
              c = b
              b = a
              a = f
            } else if (f > b) {
              d = c
              c = b
              b = f
            } else if (f > c) {
              d = c
              c = f
            } else if (f > d) d = f
          }
          base =
            a - b > 0.219
              ? [22, 39, 52]
              : c - d < 0.033 || a - b > 0.196
                ? [115, 132, 144]
                : [255, 252, 232]
        }
        const fine = hoop ? sin(i * 1.36) * sin(j * 2.65) * 14 : 0
        const n = 4 * (i + j * 512)
        for (let k = 0; k < 3; k++) image.data[n + k] = base[k] + fine
        image.data[n + 3] = 255
      }
    c.putImageData(image, 0, 0)
  })
}
export function gameBall(hoop) {
  return new T.Mesh(
    new T.SphereGeometry(1, 32, 24),
    new T.MeshPhongMaterial({ map: leather(hoop), shininess: 9 }),
  )
}
