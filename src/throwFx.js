import { T, cam, scene } from './engine.js'
import { throwableModel } from './attackFx.js'
import {
  arcPoint,
  blastLife,
  blastRadius,
  cloudSize,
  duration,
  flight,
  fuse,
  smokeRadius,
} from './ordnance.js'

// Soft, uneven edges without external textures. A single instanced draw is
// enough for all the billows in a cloud, even at touch-device resolutions.
function vaporMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(64, 64, 6, 64, 64, 64)
  gradient.addColorStop(0, '#ffffffff')
  gradient.addColorStop(0.48, '#ffffffeb')
  gradient.addColorStop(0.78, '#ffffff5c')
  gradient.addColorStop(1, '#ffffff00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  const pixels = ctx.getImageData(0, 0, 128, 128)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const x = (i / 4) % 128,
      y = Math.floor(i / 512)
    const wave =
      Math.sin(x * 0.26 + y * 0.12) +
      Math.cos(y * 0.33 - x * 0.14) +
      Math.sin(y * 0.6 + Math.cos(x * 0.5))
    pixels.data[i + 3] *= 0.9 + wave * 0.042
  }
  ctx.putImageData(pixels, 0, 0)
  return new T.CanvasTexture(canvas)
}
function sound(ac, smoke, d) {
  if (!ac || ac.state !== 'running' || d > 56) return
  const now = ac.currentTime,
    length = smoke ? 1.25 : 0.66
  const count = Math.ceil(ac.sampleRate * length)
  const buffer = ac.createBuffer(1, count, ac.sampleRate)
  const data = buffer.getChannelData(0)
  let low = 0
  for (let i = 0; i < count; i++) {
    const t = i / ac.sampleRate
    const noise = Math.random() * 2 - 1
    low = low * 0.91 + noise * 0.09
    data[i] = smoke
      ? (noise - low) * 0.07 * Math.sin((Math.PI * t) / length)
      : (low * 1.8 +
          0.42 * Math.sin(2 * Math.PI * (83 - 62 * t) * t) +
          noise * 0.28 * Math.exp(-t * 80)) *
        Math.exp(-t * 7)
  }
  const channel = ac.createGain()
  channel.gain.value = 0.52 / (1 + d * 0.125)
  channel.connect(ac.destination)
  const source = ac.createBufferSource()
  source.buffer = buffer
  source.connect(channel)
  source.start()
}

export function throwEffects(audio, ground) {
  const pool = [],
    active = new Map()
  const sphere = new T.IcosahedronGeometry(1, 1)
  const ring = new T.RingGeometry(0.978, 1, 72)
  const square = new T.PlaneGeometry()
  const shard = new T.OctahedronGeometry()
  const temp = new T.Object3D()
  let vapor
  const material = (color, opacity = 1) =>
    new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide })
  function add(root, geom, mat, count) {
    const mesh = count
      ? new T.InstancedMesh(geom, mat, count)
      : new T.Mesh(geom === ring ? geom.clone() : geom, mat)
    if (count) mesh.frustumCulled = false
    if (geom === ring) mesh.rotation.x = -Math.PI / 2
    root.add(mesh)
    return mesh
  }
  const aim = new T.Group()
  aim.visible = false
  scene.add(aim)
  const dots = add(aim, sphere, material(0xffffff), 32)
  const target = add(aim, ring, material(0xffffff, 0.96))
  const center = add(aim, sphere, material(0xffffff))
  center.scale.set(0.33, 0.055, 0.33)
  function fitRing(mesh, e, radius) {
    const prev = mesh.userData.path
    if (prev && prev.x === e.x && prev.z === e.z && prev.y === e.y && prev.kind === e.kind) return
    mesh.userData.path = e
    const p = mesh.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const height = ground.floorAt(e.x + p.getX(i) * radius, e.z - p.getY(i) * radius, e.level)
      const dy = height - e.y
      p.setZ(i, Math.abs(dy) > 2.4 ? 0 : dy / radius)
    }
    p.needsUpdate = true
    mesh.geometry.computeBoundingSphere()
  }
  function preview(e) {
    aim.visible = !!e
    if (!e) return
    const frag = e.kind === 'frag',
      color = frag ? 0xff592b : 0x68f2ff
    target.material.color.setHex(color)
    center.material.color.setHex(color)
    target.scale.setScalar(frag ? blastRadius : smokeRadius)
    fitRing(target, e, target.scale.x)
    target.position.set(e.x, e.y + 0.09, e.z)
    center.position.set(e.x, e.y + 0.1, e.z)
    dots.count = Math.max(5, Math.ceil(e.distance * 1.25))
    for (let i = 0; i < dots.count; i++) {
      const at = arcPoint(e, (i + 1) / dots.count)
      temp.position.copy(at)
      temp.rotation.set(0, 0, 0)
      temp.scale.setScalar(0.058 + (0.034 * i) / dots.count)
      temp.updateMatrix()
      dots.setMatrixAt(i, temp.matrix)
      dots.setColorAt(i, new T.Color(i % 3 ? color : 0xffffff))
    }
    dots.instanceMatrix.needsUpdate = dots.instanceColor.needsUpdate = true
  }
  function slot() {
    const root = new T.Group()
    scene.add(root)
    const ball = add(root, sphere, material(0xffffff, 0.35))
    const smoke = throwableModel('smoke'),
      frag = throwableModel('frag')
    smoke.scale.setScalar(2.25)
    frag.scale.setScalar(2.25)
    ball.add(smoke, frag)
    const edge = add(root, ring, material(0xff5227))
    const light = add(root, sphere, material(0xffb95e))
    const sparks = add(root, shard, material(0xffe5af), 26)
    const mist = add(
      root,
      square,
      new T.MeshBasicMaterial({
        map: (vapor ??= vaporMap()),
        transparent: true,
        depthWrite: false,
        side: T.FrontSide,
      }),
      26,
    )
    for (let i = 0; i < mist.count; i++) {
      const f = i % 4
      mist.setColorAt(i, new T.Color([0x8da4af, 0xadc0c9, 0xc2d3d8, 0xdbe6eb][f]))
      sparks.setColorAt(i, new T.Color([0xff5a1b, 0xffb735, 0xffeb85, 0xfff7d7][f]))
    }
    return { root, ball, edge, light, sparks, mist, smoke, frag }
  }
  function drawSmoke(mist, ms, size) {
    mist.material.opacity = 0.88 * Math.min(1, size * 1.9)
    for (let i = 0; i < mist.count; i++) {
      const angle = i * 2.4 + ms * 0.00019
      const radius = Math.sqrt(i / mist.count) * smokeRadius * 0.72
      const width = 5.6 + Math.sin(i + 0.0016 * ms) * 1.15
      const y = 0.84 + (i % 4) * 0.45 + Math.sin(angle + ms * 0.001) * 0.36
      temp.position.set(Math.sin(angle) * radius, y, Math.cos(angle) * radius).multiplyScalar(size)
      temp.quaternion.copy(cam.quaternion)
      temp.scale.set(width, width * 0.78, 1).multiplyScalar(size)
      temp.updateMatrix()
      mist.setMatrixAt(i, temp.matrix)
    }
    mist.instanceMatrix.needsUpdate = true
  }
  function drawBurst(fx, t) {
    const { edge, light, sparks } = fx
    edge.scale.setScalar(blastRadius * Math.min(1, t * 3 + 0.16))
    edge.material.opacity = (1 - t) ** 2
    light.position.set(0, 0.78, 0)
    light.scale.setScalar(0.6 + 2.6 * Math.sqrt(t))
    light.material.opacity = (1 - t) ** 4
    sparks.material.opacity = 1 - t * t
    for (let i = 0; i < sparks.count; i++) {
      const angle = 2.4 * i,
        r = Math.sqrt(t) * (0.24 + (i % 8) * 0.085) * blastRadius
      temp.position.set(Math.sin(angle) * r, 0.3 + (2 + (i % 5)) * t - 5 * t * t, Math.cos(angle) * r)
      temp.rotation.set(t * 4 + i, angle, 0.6)
      temp.scale.set(0.052, 0.29 * (1 - t) + 0.1, 0.045)
      temp.updateMatrix()
      sparks.setMatrixAt(i, temp.matrix)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
  function recycle(id, fx) {
    active.delete(id)
    fx.root.visible = false
    pool.push(fx)
  }
  return {
    preview,
    reset() {
      aim.visible = false
      for (const [id, fx] of active) recycle(id, fx)
    },
    draw(events, ms, eye) {
      for (const [id, fx] of active) if (!events.some((e) => e.id === id)) recycle(id, fx)
      for (const e of events) {
        const age = ms - e.at,
          d = Math.hypot(e.x - eye.x, e.z - eye.z)
        let fx = active.get(e.id)
        if (d > 115 || age < 0 || age >= duration(e)) {
          if (fx) fx.root.visible = false
          continue
        }
        if (!fx) {
          fx = pool.pop() || slot()
          fx.sounded = false
          active.set(e.id, fx)
        }
        const { root, ball, edge, light, sparks, mist } = fx
        root.visible = true
        root.position.set(e.x, e.y, e.z)
        const smoke = e.kind === 'smoke',
          t = Math.min(1, age / flight(e))
        const burst = age - (smoke ? flight(e) : fuse)
        ball.visible = burst < 0
        edge.visible = !smoke
        mist.visible = smoke && burst >= 0
        light.visible = sparks.visible = !smoke && burst >= 0
        if (!smoke) {
          fitRing(edge, e, blastRadius)
          edge.position.set(0, 0.095, 0)
          edge.scale.setScalar(blastRadius)
          edge.material.opacity = 0.57 + Math.sin(age * 0.025) * 0.32
        }
        if (burst < 0) {
          fx.smoke.visible = smoke
          fx.frag.visible = !smoke
          const p = arcPoint(e, t)
          ball.position.set(p.x - e.x, p.y - e.y, p.z - e.z)
          ball.material.color.setHex(smoke ? 0x71e1ff : age % 240 < 140 ? 0xff451e : 0xffde65)
          ball.scale.setScalar(t < 1 ? 0.155 : 0.19)
          ball.rotation.set(t * 8, 0, t * 5)
        } else {
          if (!fx.sounded && burst < 550) sound(audio(), smoke, d)
          fx.sounded = true
          if (smoke) drawSmoke(mist, burst, cloudSize(e, ms))
          else drawBurst(fx, burst / blastLife)
        }
      }
    },
  }
}
