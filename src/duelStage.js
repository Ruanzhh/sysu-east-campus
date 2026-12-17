// The arena has its own lights and camera, but uses the campus renderer and rigs.
import {
  T,
  gl,
  group,
  mesh,
  box,
  rod,
  combine,
  orb,
  ball,
  canvas,
  lerp,
  pi,
  sin,
  cos,
} from './engine.js'
import { lookFor } from './looks.js'
import { makePerson } from './people.js'
import { poseDuel } from './duelPose.js'

const { max, abs } = Math
function texture(w, h, paint) {
  const c = canvas(w, h)
  paint(c.getContext('2d'), w, h)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function sky(c, w, h) {
  const tint = c.createLinearGradient(0, 0, 0, h)
  for (const [stop, color] of [
    [0, '#283664'],
    [0.32, '#676093'],
    [0.56, '#f29385'],
    [0.73, '#ffbf82'],
    [1, '#8d576d'],
  ])
    tint.addColorStop(stop, color)
  c.fillStyle = tint
  c.fillRect(0, 0, w, h)
  const x = w * 0.305,
    y = h * 0.48
  const corona = c.createRadialGradient(x, y, 40, x, y, 320)
  corona.addColorStop(0, '#ffcf81ef')
  corona.addColorStop(1, '#ff9f6000')
  c.fillStyle = corona
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#fff1bd'
  c.beginPath()
  c.arc(x, y, 80, 0, 2 * pi)
  c.fill()
  for (let i = 0; i < 41; i++) {
    const a = w * ((i * 0.619) % 1),
      b = h * (0.23 + 0.41 * ((i * 0.7127) % 1))
    c.fillStyle = i % 2 ? '#ffebbc45' : '#ffac9066'
    c.beginPath()
    c.ellipse(a, b, 32 + (i % 8) * 17, 1 + (i % 4) * 1.4, -0.025, 0, pi * 2)
    c.fill()
  }
  for (let j = 0; j < 4; j++) {
    c.beginPath()
    c.moveTo(0, h)
    for (let i = 0; i <= w; i += 22)
      c.lineTo(
        i,
        h * (0.641 + 0.044 * j) + sin(0.021 * i + j) * 14 + cos(0.061 * i) * 8 + sin(0.008 * i - j) * 39,
      )
    c.lineTo(w, h)
    c.fillStyle = ['#be7481', '#995975', '#674966', '#413854'][j]
    c.fill()
  }
}
function matArt(c, w, h) {
  const m = c.createLinearGradient(0, 0, 0, h)
  m.addColorStop(0, '#425275')
  m.addColorStop(0.46, '#456381')
  m.addColorStop(0.75, '#354d68')
  m.addColorStop(1, '#242a4b')
  c.fillStyle = m
  c.fillRect(0, 0, w, h)
  c.translate(w / 2, h / 2)
  for (const dir of [-1, 1]) {
    c.save()
    c.scale(dir, 1)
    c.fillStyle = dir === -1 ? '#139ea672' : '#f965486a'
    c.fillRect(486, -300, 490, 600)
    c.fillStyle = dir === -1 ? '#55e6cf' : '#ff9069'
    c.fillRect(501, -268, 8, 536)
    for (let i = 0; i < 14; i++) c.fillRect(517, -265 + i * 39, 12, 18)
    c.restore()
  }
  c.strokeStyle = '#f3deacba'
  c.lineWidth = 4
  c.strokeRect(-477, -272, 954, 544)
  for (let i = -16; i < 16; i++)
    for (let j = -9; j < 10; j++) {
      c.strokeStyle = '#08192d3a'
      c.lineWidth = 1
      c.strokeRect(i * 64, j * 64, 64, 64)
      c.fillStyle = '#e1f6dd2f'
      c.fillRect(i * 64, j * 64, 16, 2)
    }
  for (const [radius, color, width] of [
    [239, '#ffe2af', 5],
    [224, '#f1d9ab66', 2],
    [220, '#f1d9ab66', 1],
    [131, '#c7ced564', 3],
  ]) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.arc(0, 0, radius, 0, pi * 2)
    c.stroke()
  }
  for (let i = 0; i < 120; i++) {
    c.save()
    c.rotate((i * 2 * pi) / 120)
    c.fillStyle = '#ffe4b6b8'
    c.fillRect(245, 0, i % 5 === 0 ? 14 : 5, 2)
    c.restore()
  }
  c.fillStyle = '#ffefc290'
  c.textAlign = 'center'
  c.font = 'italic 900 72px sans-serif'
  c.fillText('东 校', 0, 15)
  c.font = 'bold 20px sans-serif'
  c.fillText('E A S T    C A M P U S', 0, 57)
  for (let i = 0; i < 16; i++) {
    c.fillStyle = '#fcecd070'
    c.fillRect(290 + (i % 8) * 21 * 1, i < 8 ? -5 : 4, 10, 2)
    c.fillRect(-300 - (i % 8) * 21, i < 8 ? -5 : 4, 10, 2)
  }
}
function scenery(scene) {
  const solid = group(scene),
    lit = group(scene)
  const building = group(scene),
    windows = group(scene)
  let campus = true
  const brick = 0x734657,
    frame = 0x997078,
    slate = 0x302e4b
  const block = (x, y, z, w, h, d, color, glow = false) =>
    box(color, x, y, z, w, h, d, 0, campus ? (glow ? windows : building) : glow ? lit : solid)
  const panel = (map, x, y, z, w, h) => {
    const item = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
    scene.add(item)
    item.position.set(x, y, z)
    return item
  }
  const view = panel(texture(2048, 768, sky), 0, 7.6, -55, 84, 31.5)
  view.material.fog = false
  const floor = panel(texture(2048, 1024, matArt), 0, 0, 0, 20, 10)
  floor.rotation.x = -pi / 2
  floor.material = new T.MeshLambertMaterial({ map: floor.material.map })
  floor.receiveShadow = true
  // Recessed glazed centre, red-brick wings, horizontal blades and two flights of steps.
  for (let j = 0; j < 8; j++) block(0, -0.6 + 0.176 * j, -12.4 - j * 0.41, 11, 0.18, 1.15, 0xc08372)
  block(0, 2.9, -17.3, 8.1, 5.4, 2.1, slate)
  for (let i = -7; i <= 7; i++) {
    block(i * 0.49, 2.97, -16.17, 0.064, 5.35, 0.12, 0xbd7e70)
    for (let j = 0; j < 6; j++)
      block(
        i * 0.49 + 0.23,
        1.06 + j * 0.795,
        -16.22,
        0.39,
        0.69,
        0.12,
        (i * 10 + j * 7) % 11 === 0
          ? 0xffc779
          : [0x403d61, 0x664963, 0x394660, 0x4f475e][(i + j + 11) % 4],
        true,
      )
  }
  for (const d of [-1, 1]) {
    block(9.3 * d, 2.1, -18, 10.9, 6.2, 5.5, brick)
    for (let j = 0; j < 5; j++) {
      const y = 0.71 + j * 1.01
      block(9.4 * d, y, -15.14, 10.4, 0.72, 0.28, slate)
      for (let i = 0; i < 19; i++) {
        block(
          (4.63 + i * 0.524) * d,
          y,
          -14.976,
          0.439,
          0.573,
          0.06,
          (i * 7 + j * 3) % 11 < 3 ? 0xffbc71 : 0x39385a,
          true,
        )
      }
      block(9.5 * d, y - 0.39, -14.82, 10.95, 0.144, 0.61, frame)
    }
    for (let i = 0; i <= 6; i++) block((4.15 + i * 1.756) * d, 2.83, -14.66, 0.245, 5.77, 0.56, frame)
    block(3.95 * d, 3.34, -15, 0.57, 6.37, 1.47, brick)
    for (let i = 0; i < 8; i++) block((4.7 + 0.79 * i) * d, 5.97, -15.54, 0.17, 0.47, 1.3, slate)
    block(9.4 * d, 5.42, -15.23, 11.58, 0.24, 1.24, 0xbe7e6d)
    campus = false
    for (let j = 0; j < 7; j++) {
      const x = d * (5.6 + j * 1.17),
        z = -8.3 - (j % 3) * 1.54
      block(x, 1.25, z, 0.215, 3.3, 0.22, 0x32273c)
      for (let k = 0; k < 5; k++)
        mesh(
          k % 2 === 0 ? orb : ball,
          [0x302a46, 0x253b50, 0x503750, 0x24434d, 0x6f3f54][k],
          x + sin(k * 3.7) * 0.81,
          2.25 + 0.72 * cos(k * 2 + j) + (j % 3) * 0.25,
          z + cos(k * 6),
          1.15,
          0.96,
          1,
          0.32 * k,
          0,
          0.15,
          solid,
        )
    }
    campus = true
  }
  block(0, 5.9, -16.5, 9.3, 0.21, 3, 0xc18373)
  block(0, 2.33, -15.77, 7.9, 0.18, 2.4, slate)
  block(0, 2.23, -14.61, 7.82, 0.044, 0.08, 0xffdc94, true)
  const words = texture(1024, 120, (c, w, h) => {
    c.fillStyle = '#393149'
    c.fillRect(0, 0, w, h)
    c.textAlign = 'center'
    c.font = '800 76px sans-serif'
    c.fillStyle = '#ffe0a7'
    c.fillText('中 山 大 学  ·  图 书 馆', w / 2, h * 0.74)
  })
  panel(words, 0, 2.56, -26.86, 5.95, 0.75)
  campus = false
  for (const part of [building, windows]) {
    part.scale.set(0.87, 0.836, 1)
    part.position.z = -11
  }
  combine(building, new T.MeshLambertMaterial({ vertexColors: true }))
  combine(windows, new T.MeshBasicMaterial({ vertexColors: true }))

  block(0, -0.14, 5, 85, 0.18, 60, 0x273453)
  // Low crowd barrier and lit handrails.
  block(0, 0.29, -2.98, 22, 0.58, 0.18, 0x17233b)
  for (const d of [-1, 1]) {
    const tint = d === -1 ? 0x3ff6d0 : 0xff755c
    block(5.25 * d, 0.525, -2.862, 10.43, 0.032, 0.024, tint, true)
    block(5.25 * d, 0.061, -2.862, 10.43, 0.044, 0.024, tint, true)
    for (let i = 0; i < 50; i++) {
      const a = 0.12 + 0.218 * i
      rod(
        i % 8 < 3 ? tint : 0x454260,
        [a * d, 0.15, -2.868],
        [(a + 0.134) * d, 0.421, -2.868],
        0.016,
        lit,
      )
    }
    for (let j = 0; j < 3; j++) {
      const x = d * (3.96 + 4.6 * j)
      block(x, 1.66, -5.26, 0.056, 3.72, 0.068, slate)
      block(x, 3.5, -5.26, 0.354, 0.112, 0.25, slate)
      block(x, 3.43, -5.26, 0.26, 0.148, 0.24, 0xffdd9b, true)
      block(x, 3.33, -5.26, 0.32, 0.046, 0.25, slate)
      const flag = texture(160, 640, (c, w, h) => {
        c.fillStyle = d < 0 ? '#13525b' : '#92373c'
        c.fillRect(0, 0, w, h)
        c.fillStyle = d < 0 ? '#62f9cb' : '#ffb385'
        c.fillRect(12, 13, w - 24, 9)
        c.fillRect(12, h - 22, w - 24, 9)
        c.font = '900 101px sans-serif'
        c.textAlign = 'center'
        for (const [i, q] of [...'东校擂台'].entries()) c.fillText(q, w / 2, i * 131 + 146)
      })
      panel(flag, x + 0.25 * d, 2.18, -5.22, 0.48, 1.92)
    }
  }
  for (let j = -25; j < 25; j++) {
    const a = j * 0.46,
      y = 3.21 + 0.025 * a * a
    rod(0x302c40, [a, y, -9], [a + 0.46, 3.21 + 0.025 * (a + 0.46) ** 2, -9], 0.013, solid)
    rod(slate, [a, y, -9], [a, y - 0.12, -9], 0.014, solid)
    mesh(orb, j % 4 === 0 ? 0xffad7e : 0xffecaf, a, y - 0.14, -9, 0.057, 0.074, 0.057, 0, 0, 0, lit)
  }
  for (let i = 0; i < 30; i++) {
    const x = i % 2 === 0 ? -1 : 1,
      k = Math.floor(i / 2)
    const px = x * (1.45 + k * 0.58),
      py = -0.139 + 0.099 * sin(i * 1.57),
      pz = -4.22 - (i % 3) * 0.49
    const cloth = [0x5a3e5c, 0x514660, 0x265064, 0x383757, 0x965956, 0x365769][i % 6],
      skin = 0x916372
    block(px, py + 0.81, pz, 0.26, 0.99, 0.25, cloth)
    mesh(orb, cloth, px, py + 1.12, pz, 0.231, 0.185, 0.169, 0, 0, 0, solid)
    mesh(orb, skin, px, py + 1.405, pz, 0.139, 0.148, 0.139, 0, 0, 0, solid)
    mesh(orb, slate, px, py + 1.48, pz - 0.027, 0.154, 0.141, 0.141, 0, 0, 0, solid)
    for (const d of [-1, 1]) {
      const high = i % 5 === 2 || i % 9 === 3
      block(px + d * 0.05, py + 1.408, pz + 0.133, 0.022, 0.032, 0.014, slate)
      const q = [
        px + (0.27 + 0.093 * sin(i)) * d,
        py + (high ? 1.52 + 0.2 * sin(i + d) : 1.016 + 0.19 * sin(i * d * 1.8)),
        pz + 0.154,
      ]
      rod(cloth, [px + 0.146 * d, py + 1.14, pz], q, 0.055, solid)
      mesh(ball, skin, ...q, 0.067, 0.076, 0.069, 0, 0, 0, solid)
      if (high) rod(x < 0 ? 0x6bffeb : 0xff9d69, q, [q[0] + 0.08 * d, q[1] + 0.26, q[2]], 0.023, lit)
    }
  }
  combine(solid, new T.MeshLambertMaterial({ vertexColors: true }))
  combine(lit, new T.MeshBasicMaterial({ vertexColors: true }))
}
const accent = [0x43ffe4, 0xff835c]
export function stage() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, 1, 0.05, 100)
  scene.background = new T.Color(0xfcbe95)
  scene.fog = new T.FogExp2(0xc17e86, 0.021)
  const fill = new T.HemisphereLight(0xfff3ec, 0xc5afff, 1.64)
  const sun = new T.DirectionalLight(0xffd6b0, 2.04)
  sun.position.set(-3.8, 7, 4)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 5, bottom: -5, near: 0.4, far: 19 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00036
  sun.shadow.normalBias = 0.012
  const rim = new T.DirectionalLight(0xffb18a, 2.4)
  rim.position.set(2, 3, -5)
  scene.add(fill, sun, sun.target, rim)
  scenery(scene)
  const rigs = [makePerson(0, false, 0), makePerson(0, false, 1)]
  scene.add(...rigs.map((r) => r.p))
  const shadow = texture(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, '#080e23aa')
    grad.addColorStop(1, '#080e2300')
    c.fillStyle = grad
    c.fillRect(0, 0, 128, 128)
  })
  const shadows = rigs.map(() => {
    const s = new T.Mesh(
      new T.PlaneGeometry(1.6, 0.88),
      new T.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false }),
    )
    s.rotation.x = -pi / 2
    scene.add(s)
    return s
  })
  const lamps = accent.map((color) => new T.PointLight(color, 0, 3))
  scene.add(...lamps)
  const pos = new T.Vector3()
  function spot(x, y, z = 0) {
    pos.set(x, y, z).project(camera)
    return [((pos.x + 1) * innerWidth) / 2, ((1 - pos.y) * innerHeight) / 2]
  }
  let aim = 0,
    distance = 6.6,
    at = 1
  function draw(g, dt, shake, menu = false) {
    const [a, b] = g.players
    const peak = max(a.y, b.y)
    const ratio = innerWidth / innerHeight,
      narrow = ratio < 1
    const target = (a.x + b.x) * 0.5
    const base = menu ? 4.35 : 3.3 + 0.46 * peak
    const wide = abs(a.x - b.x) + (narrow ? 1.76 : menu ? 2.28 : 2.2)
    const height = max(base, wide / ratio)
    const progress = dt === 0 ? 1 : 1 - Math.exp(-dt * 9)
    distance = lerp(distance, height / (2 * Math.tan((31 * pi) / 360)), progress)
    aim = lerp(aim, target, progress)
    const offset = menu ? (narrow ? -0.097 : -0.124) : narrow ? -0.023 : 0.011
    at = lerp(at, 0.907 + peak * 0.37 + offset * height, progress)
    camera.aspect = ratio
    camera.updateProjectionMatrix()
    camera.position.set(
      aim * 0.9 + shake * cos(g.tick * 5),
      at + (narrow ? distance * 0.142 : 0.7),
      distance,
    )
    camera.lookAt(aim + shake * sin(g.tick * 4.37), at + shake * cos(g.tick * 7.3), 0)
    for (let i = 0; i < 2; i++) {
      const p = g.players[i]
      poseDuel(rigs[i], p, g, i)
      shadows[i].position.set(p.x, 0.005, 0)
      shadows[i].material.opacity = 1 - p.y * 0.37
      lamps[i].position.set(p.x + p.face * 0.42, 1.17 + p.y, 0.5)
      lamps[i].intensity = p.move === 'super' ? 4.7 : p.reaction === 'block' ? 1.4 : 0
    }
    gl.render(scene, camera)
  }
  function tip(i, leg, front) {
    const p = rigs[i],
      side = p.sides[p.p.rotation.y > 0 === front ? 0 : 1]
    const v = leg
      ? side.shoe.localToWorld(pos.set(0, -0.04, 0.12))
      : side.fore.localToWorld(pos.set(0, -0.35, 0))
    return spot(v.x, v.y, v.z)
  }
  function dress(looks) {
    rigs.forEach((r, i) => r.setStyle(lookFor(looks[i]).style))
  }
  return { draw, spot, tip, dress }
}
