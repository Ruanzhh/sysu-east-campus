import { gun } from './arsenal.js'
import { T, scene, combine } from './engine.js'

const bead = new T.SphereGeometry(1, 12, 8)
const ring = new T.TorusGeometry(1, 0.038, 6, 48)
const arc = new T.TorusGeometry(1, 0.045, 6, 32, 2.45)
const shard = new T.OctahedronGeometry(1)
const amber = new T.MeshStandardMaterial({
  color: 0xffac22,
  emissive: 0xf35b04,
  emissiveIntensity: 0.65,
})
const gold = new T.MeshBasicMaterial({ color: 0xffef8c })

// A single shared mesh per item, reused for the pickup, hand and flight.
const shells = new Map()
export function throwableModel(kind) {
  if (!shells.has(kind)) {
    const smoke = kind === 'smoke'
    const paint = new T.MeshBasicMaterial({ color: smoke ? 0x74dfff : 0xff673d })
    const root = new T.Group()
    const add = (shape, mat, x, y) => {
      const piece = new T.Mesh(shape, mat)
      piece.position.set(x, y, 0)
      root.add(piece)
    }
    add(
      smoke ? new T.CylinderGeometry(0.225, 0.225, 0.62, 12) : new T.IcosahedronGeometry(0.35, 1),
      paint,
      0,
      0,
    )
    const r = smoke ? 0.24 : 0.34
    for (const h of [-0.125, 0.125]) add(new T.CylinderGeometry(r, r, 0.045, 16), gold, 0, h)
    add(new T.BoxGeometry(0.26, 0.105, 0.2), gold, 0, 0.36)
    add(new T.TorusGeometry(0.104, 0.023, 6, 12), paint, 0.16, 0.45)
    combine(root, new T.MeshLambertMaterial({ vertexColors: true }))
    shells.set(kind, root.children[0])
  }
  return shells.get(kind).clone()
}

export function equipThrowable(rig, kind) {
  if (kind && !rig[kind]) {
    const model = (rig[kind] = throwableModel(kind))
    model.scale.setScalar(0.265)
    model.position.set(0, -0.36, 0)
    rig.sides[1].fore.add(model)
  }
  if (rig.smoke) rig.smoke.visible = kind === 'smoke'
  if (rig.frag) rig.frag.visible = kind === 'frag'
}

export function equipGloves(rig, on) {
  if (!rig.gloves && on) {
    rig.gloves = rig.sides.map(({ fore }) => {
      const fist = new T.Mesh(bead, amber)
      fist.position.y = -0.295
      fist.scale.set(0.111, 0.132, 0.119)
      const cuff = new T.Mesh(ring, gold)
      cuff.rotation.x = Math.PI / 2
      cuff.position.y = 0.62
      cuff.scale.setScalar(0.91)
      fist.add(cuff)
      fore.add(fist)
      return fist
    })
  }
  for (const fist of rig.gloves || []) fist.visible = on
}

// Recycle the short-lived effects, including their materials, across rounds.
const pool = []
function slot() {
  const root = new T.Group()
  scene.add(root)
  function add(geometry) {
    const m = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
    )
    root.add(m)
    return m
  }
  const wave = add(ring),
    sweep = add(arc),
    core = add(bead)
  const bits = Array.from({ length: 12 }, () => add(shard))
  return { root, wave, sweep, core, bits }
}
export function attackFx([x, z, yaw], y, gear = 'hand', side = 1, move, angles) {
  let fx = pool.find((p) => !p.root.visible)
  if (!fx) {
    if (pool.length >= 16) return
    fx = slot()
    pool.push(fx)
  }
  const { root, wave, sweep, core, bits } = fx
  root.visible = true
  const spin = move === 'spin' || move === 'sweep'
  root.position.set(x, y + (move === 'sweep' ? 0.48 : move === 'kick' ? 0.98 : 1.21), z)
  if (angles && (gun(gear) || gear === 'spark')) root.rotation.set(-angles[1], angles[0], 0, 'YXZ')
  else root.rotation.set(0, yaw, 0, 'YXZ')
  const sniper = gun(gear),
    spark = sniper || gear === 'spark',
    glove = gear === 'glove'
  const color = sniper ? sniper.tint : spark ? 0xb46aff : glove ? 0xff9422 : spin ? 0xffca57 : 0xc6f6ff
  wave.material.color.setHex(color)
  sweep.material.color.setHex(glove || spin ? 0xffea6a : 0xf1fffe)
  core.material.color.setHex(0xf4d9ff)
  core.visible = spark
  sweep.visible = !spark
  wave.visible = glove || spark
  for (const [i, p] of bits.entries()) {
    p.visible = spark || glove || i < 4
    p.material.color.setHex(i % 3 ? color : 0xfffee6)
  }
  fx.start = performance.now()
  fx.duration = sniper ? 105 + sniper.reach * 0.74 : spark ? 430 : glove ? 340 : spin ? 245 : 190
  fx.spin = spin
  fx.gear = gear
  fx.side = side
}
export function drawAttacks(now) {
  for (const { root, start, duration, gear, side, spin, wave, sweep, core, bits } of pool) {
    if (!root.visible) continue
    const t = Math.max(0, (now - start) / duration)
    if (t >= 1) {
      root.visible = false
      continue
    }
    const sniper = gun(gear),
      spark = sniper || gear === 'spark',
      glove = gear === 'glove'
    const d = sniper
      ? 0.8 + (sniper.reach - 0.8) * t
      : spark
        ? 0.6 + 25.4 * t
        : glove
          ? 1.1 + 1.3 * t
          : 0.8 + 0.6 * t
    const fade = 1 - t * t
    core.position.z = d
    if (sniper) core.scale.set(0.023, 0.023, gear === 'pump' ? 0.46 : 1.3)
    else core.scale.setScalar(0.145 + 0.028 * Math.sin(20 * t))
    core.material.opacity = fade
    wave.position.z = sniper ? 0.88 : d
    wave.scale.setScalar(
      sniper ? 0.055 + 0.1 * t : spark ? 0.25 + 0.04 * Math.cos(t * 25) : 0.18 + 0.92 * t,
    )
    wave.rotation.y = spark ? t * 10 : 0
    wave.material.opacity = fade
    sweep.position.set(side * 0.15, 0, spin ? 0.24 : d * 0.66)
    sweep.scale.setScalar(spin ? 0.82 + 0.32 * t : (glove ? 0.75 : 0.4) * (0.65 + t))
    sweep.rotation.set(spin ? 1.54 : 1.13, 0, spin ? 1.34 - t * 2 : side * (t * 2 - 1) - 1.2)
    sweep.material.opacity = fade
    for (const [i, p] of bits.entries()) {
      const a = i * 2.4 + t * 2
      const r = sniper
        ? gear === 'pump'
          ? 0.043 * d
          : 0.036
        : spark
          ? 0.13
          : (glove ? 1 : 0.48) * Math.sqrt(t)
      const size = sniper ? 0.021 : spark ? 0.14 * (1 - i / 13) : glove ? 0.064 : 0.035
      p.position.set(
        Math.sin(a) * r,
        Math.cos(a) * r,
        spark ? Math.max(0.4, d - i * 0.28) : d + 0.18 * Math.cos(i),
      )
      p.scale.set(size, size, spark ? size * 3 : size * 2.6)
      p.rotation.set(spark ? 0 : a, spark ? 0 : i, t * 8)
      p.material.opacity = fade * (spark ? 1 - i / 14 : 1)
    }
  }
}

export { rifleModel, equipRifle } from './gunModel.js'

export function gunSound(ctx, kind, pan = 0, volume = 1) {
  if (!ctx || ctx.state !== 'running') return
  const t = ctx.currentTime
  const gain = ctx.createGain(),
    filter = ctx.createBiquadFilter()
  const stereo = ctx.createStereoPanner()
  stereo.pan.value = pan
  const pitch = { sniper: 82, smg: 206, pump: 69, dmr: 112, rifle: 166 }[kind] || 145
  const span = 0.056 + 12 / pitch
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(4200, t)
  filter.frequency.exponentialRampToValueAtTime(180, t + span)
  gain.gain.setValueAtTime(0.22 * volume, t)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 + span)
  filter.connect(gain).connect(stereo).connect(ctx.destination)
  const tone = ctx.createOscillator()
  tone.type = 'triangle'
  tone.frequency.setValueAtTime(pitch * 2.8, t)
  tone.frequency.exponentialRampToValueAtTime(pitch * 0.48, t + span)
  tone.connect(filter)
  tone.start(t)
  tone.stop(t + span)
  const burst = ctx.createBufferSource()
  const noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * span), ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  burst.buffer = noise
  burst.connect(filter)
  burst.start(t)
}
