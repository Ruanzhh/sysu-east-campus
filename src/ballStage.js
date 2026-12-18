import { T, gl, paintedTexture, clamp, lerp } from './engine.js'
import { makePerson, animatePerson } from './people.js'
import { lookFor } from './looks.js'
import { grounds, aimInfo, reboundSpot } from './ballGame.js'
import { fieldScene, gameBall } from './ballCourt.js'

const { PI, sin, cos, hypot, abs, min, max, atan2, sqrt } = Math
const tau = 2 * PI
const mint = '#64ffdd',
  tangerine = '#ff815b'
const skyTeam = [0x4d9cff, 0xff4455]
const down = new T.Vector3(0, -1, 0)
const dot = new T.Vector3(),
  reach = new T.Vector3(),
  bend = new T.Vector3(),
  elbow = new T.Vector3()
// The instep meets the ball at both ends of a short parabolic arc.
const juggling = (t) => {
  const phase = (t / 0.595) % 1
  return 4 * phase * (1 - phase)
}

// Two-link IK puts the hands on the carry, gather and follow-through. Hands
// stop at full extension as the ball travels away from the player.
function hands(rig, ball, both, hand) {
  const target = rig.body.worldToLocal(dot.copy(ball))
  for (const [i, { arm, fore }] of rig.sides.entries()) {
    const s = i ? 1 : -1
    if (!both && s !== hand) continue
    reach.copy(target).sub(arm.position)
    reach.x += both ? s * 0.113 : -s * 0.012
    reach.y += both ? -0.015 : 0.125
    reach.z -= both ? 0.056 : 0
    const d = clamp(reach.length(), 0.1, 0.592)
    reach.normalize()
    bend.set(0.44 * s, -0.82, -0.81)
    bend.addScaledVector(reach, -bend.dot(reach)).normalize()
    const a = (0.302 ** 2 - 0.294 ** 2 + d * d) / (2 * d)
    elbow
      .copy(reach)
      .multiplyScalar(a)
      .addScaledVector(bend, sqrt(max(0, 0.302 ** 2 - a * a)))
    reach.multiplyScalar(d).sub(elbow).normalize()
    arm.quaternion.setFromUnitVectors(down, elbow.normalize())
    fore.quaternion.copy(arm.quaternion).invert().multiply(aimRotation.setFromUnitVectors(down, reach))
  }
}
const aimRotation = new T.Quaternion()
function shirtNumber(rig, number) {
  const map = paintedTexture(128, 128, (c) => {
    c.fillStyle = '#fff6de'
    c.font = '900 111px Arial'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(String(number), 64, 65)
  })
  const mat = new T.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.38 })
  for (const s of [-1, 1]) {
    const w = s === 1 ? 0.149 : 0.224
    const n = new T.Mesh(new T.PlaneGeometry(w, w), mat)
    n.position.set(0, 0.257, 0.136 * s)
    n.rotation.y = s < 0 ? PI : 0
    rig.body.add(n)
  }
}
function pose(rig, p, g, t, ball, lobby) {
  const has = g.ball.owner === p.id
  const h = g.hoop,
    q = p.charge
  const f = p.frames / p.total || 0
  const ease = sin(PI * f)
  const action = p.action
  const winner = g.stage === 'point' && g.scorer === p.team
  const speed = winner || lobby ? 0 : hypot(p.vx, p.vz)
  const lift = winner ? 0.2 * abs(sin(t * 9)) : 0
  const jump =
    action === 'block'
      ? 0.94 * ease
      : action === 'dunk'
        ? 1.19 * ease
        : action === 'lay'
          ? 0.59 * ease
          : action === 'shoot'
            ? 0.32 * f
            : 0
  const dive = action === 'dive' ? ease : 0
  const root = rig.p
  root.position.set(p.x, lift + jump, p.z)
  root.rotation.set(0, p.yaw, dive * p.dir * (p.team ? 1 : -1) * 1.12, 'YXZ')
  const { hips, body, head } = rig
  animatePerson(rig, p.phase, speed, null, t)
  if (dive) {
    // Roll around the pelvis, not the contact point under the boots.
    const lean = root.rotation.z
    root.position.y += 0.46 * dive
    root.position.z -= sin(lean) * sin(p.yaw) * 0.8
  }
  body.rotation.x += 0.05 + 0.09 * min(1, speed / 4)
  if (lobby && has) {
    body.rotation.x = (h ? 0.16 : 0.075) + sin(t * 1.5) * 0.023
    head.rotation.y = sin(t * 0.9) * 0.19 - 0.27
    head.rotation.x = h ? -0.096 : 0.048
  } else if (has) {
    head.rotation.x -= 0.075
    body.rotation.x += 0.08
  } else {
    const direction = atan2(ball.x - p.x, ball.z - p.z) - p.yaw
    head.rotation.y = clamp(atan2(sin(direction), cos(direction)), -0.71, 0.71) * 0.65
    head.rotation.x -= clamp((ball.y - 1.62) * 0.15, 0, 0.55)
  }
  if (action === 'cut') {
    body.rotation.z = p.dir * ease * 0.37
    hips.position.y -= 0.142 * ease
  }
  if (action === 'lost') body.rotation.x -= ease * 0.44
  if (q && h) {
    hips.position.y -= 0.126 * sin(min(1, q / 31) * PI)
    root.position.y += 0.23 * clamp((q - 19) / 15, 0, 1)
    body.rotation.x = -0.047
  }
  for (const [i, { arm, fore, leg, knee, shoe }] of rig.sides.entries()) {
    const s = i ? 1 : -1
    if (lobby) {
      // Stay light on the balls of the feet while waiting for the tip-off.
      const low = h || !has
      const kneeBend = low ? 0.29 + 0.053 * sin(t * 3.4 + p.id) : 0.095
      hips.position.y -= kneeBend * 0.047
      leg.rotation.x -= kneeBend + s * 0.11
      leg.rotation.z = s * (low ? 0.19 : 0.084)
      knee.rotation.x = kneeBend * 2
      shoe.rotation.x = -kneeBend + s * 0.11
      arm.rotation.z = s * (has ? (h ? 0.24 : 0.49) : 0.54)
      arm.rotation.x = has && !h ? 0.19 : -0.34 + 0.09 * sin(t * 2.2 + p.id + s)
      fore.rotation.x = has && !h ? -0.32 : -0.49
      if (!has) body.rotation.x += 0.083
    }
    if (winner) {
      arm.rotation.set(-2.69 + 0.16 * sin(t * 9), 0, s * 0.48)
      fore.rotation.x = -0.33
    } else if (action === 'block' || action === 'shoot' || action === 'dunk' || action === 'lay') {
      const raised = action === 'block' ? min(1, ease * 2) : min(1, f * 1.6)
      arm.rotation.x = lerp(arm.rotation.x, action === 'shoot' ? -2.56 : -2.98, raised)
      arm.rotation.z = s * (action === 'block' ? 0.35 : 0.12)
      fore.rotation.x = -0.22
      leg.rotation.x -= jump * (i === 1 ? 0.75 : 0.14)
      knee.rotation.x += jump * 0.77
    } else if (
      p.gk ||
      action === 'steal' ||
      (!has && g.offense !== p.team && hypot(ball.x - p.x, ball.z - p.z) < 2.6)
    ) {
      arm.rotation.z = s * (0.85 + 1.46 * dive)
      arm.rotation.x = action === 'steal' ? -1.47 : -0.42 - 0.76 * dive
      fore.rotation.x = -0.44
      hips.position.y -= 0.036
    } else if (h && action === 'pass') {
      arm.rotation.x = -1.6 * f
      fore.rotation.x = -0.86 * (1 - f)
    }
    if (!h) {
      const strike = action === 'kick' || action === 'pass' || action === 'tackle'
      if (i === 1 && (strike || q || (lobby && has))) {
        const move = action === 'tackle' ? ease : f
        leg.rotation.x = lobby ? -0.63 + 0.41 * juggling(t) : q ? 0.55 : -0.89 * move
        knee.rotation.x = q ? 0.83 : 0.14
        shoe.rotation.x = -0.15
        body.rotation.y += 0.23 * move
      }
      if (strike || q) arm.rotation.z = s * (0.41 + 0.48 * f)
    }
  }
  if (!winner && has && (p.gk || h)) hands(rig, ball, p.gk || q > 0, p.hand)
}
function disc(r, color, opacity) {
  const disk = new T.Mesh(
    new T.CircleGeometry(r, 24),
    new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
  )
  disk.rotation.x = -PI * 0.5
  return disk
}
function build(sport) {
  const item = fieldScene(sport)
  const { root } = item
  const hoop = sport === 'basketball'
  const actors = Array.from({ length: hoop ? 4 : 6 }, (_, i) => {
    const t = i % 2
    const rig = makePerson([0, 3, 1, 2, 4, 5][i], false, t, i >= 4 ? 'keeper' : sport)
    shirtNumber(rig, [7, 9, 11, 3, 1, 1][i])
    const shadow = disc(0.43, 0x16262b, 0.31)
    const ring = new T.Mesh(
      new T.RingGeometry(0.52, 0.6, 40),
      new T.MeshBasicMaterial({ color: skyTeam[t], side: T.DoubleSide }),
    )
    ring.rotation.x = -PI / 2
    root.add(rig.p, shadow, ring)
    return { rig, shadow, ring }
  })
  const ball = gameBall(hoop),
    shade = disc(0.208, 0x132931, 0.67)
  ball.castShadow = true
  root.add(ball, shade)
  return { ...item, actors, ball, shade }
}
export const verticalCourt = () => innerWidth / innerHeight < 0.91
function label(ctx, x, y, text, size, fill, bg) {
  ctx.save()
  ctx.font = '900 ' + size + 'px "PingFang SC",system-ui,sans-serif'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  const half = ctx.measureText(text).width / 2 + 7
  if (bg) {
    ctx.fillStyle = bg
    ctx.beginPath()
    ctx.roundRect(x - half, y - size * 0.84, half * 2, size * 1.68, 5)
    ctx.fill()
  }
  ctx.fillStyle = fill
  ctx.fillText(text, x, y + 0.3)
  ctx.restore()
}
function meter(c, g, p, pos) {
  const { ideal, width, dist, mark, three, lay } = aimInfo(g, p)
  const w = verticalCourt() ? 100 : 122
  const x = clamp(pos.x - w * 0.5, 8, innerWidth - 8 - w),
    y = max(innerWidth < 620 ? 123 : 88, pos.y - 37)
  const green = abs(p.charge - ideal) <= width
  if (g.hoop && y > 119 && !lay) {
    const position = dist > 10 ? '超远' : three ? '三分' : '两分'
    const defense = mark > 0.53 ? '强干扰' : mark < 0.33 ? '空位' : '受干扰'
    label(
      c,
      x + w / 2,
      y - 17,
      position + ' · ' + defense,
      11,
      mark > 0.53 ? '#ffb376' : 'white',
      '#0c2634e8',
    )
  }
  c.fillStyle = '#0c2634ed'
  c.beginPath()
  c.roundRect(x - 4, y - 4, w + 8, 17, 8)
  c.fill()
  c.fillStyle = '#798b91'
  c.fillRect(x, y, w, 9)
  c.fillStyle = '#ffb444'
  c.fillRect(x, y, (p.charge * w) / 62, 9)
  c.fillStyle = green ? '#58ffad' : '#2acf83'
  c.fillRect(x + ((ideal - width) * w) / 62, y - (green ? 2 : 0), (width * 2 * w) / 62, green ? 13 : 9)
  c.fillStyle = 'white'
  c.fillRect(x + (p.charge * w) / 62 - 1.5, y - 2, 3, 13)
}
export function ballStage(canvas) {
  const cam = new T.PerspectiveCamera(43, 1, 0.085, 142)
  const scenes = new Map()
  const c = canvas.getContext('2d')
  let view,
    previous,
    before = '',
    focusX = 0,
    focusZ = 0,
    distance = 0
  const history = []
  function dress(sport, looks) {
    if (!scenes.has(sport)) scenes.set(sport, build(sport))
    view = scenes.get(sport)
    for (const [i, actor] of view.actors.entries())
      actor.rig.setStyle(looks[i] === undefined ? [0, 3, 1, 2, 4, 5][i] : lookFor(looks[i]).style)
    before = ''
    history.length = 0
    previous = undefined
  }
  function project(x, y, z) {
    const p = dot.set(x, y, z).project(cam)
    return { x: (p.x + 1) * innerWidth * 0.5, y: (1 - p.y) * innerHeight * 0.5 }
  }
  function frame(g, t, dt, slot, pair, lobby, wide) {
    const vertical = verticalCourt(),
      a = innerWidth / innerHeight
    const area = grounds[g.sport],
      h = g.hoop
    const style = [g.sport, lobby, vertical, innerWidth, innerHeight].join(':')
    const snap = before !== style
    if (snap) {
      const px = min(2, devicePixelRatio)
      canvas.width = innerWidth * px
      canvas.height = innerHeight * px
      c.setTransform(px, 0, 0, px, 0, 0)
      before = style
      cam.clearViewOffset()
      cam.aspect = a
      const mx = lobby ? (vertical ? (h ? 0.084 : 0.05) : -0.137) : 0
      const my = lobby && vertical ? (h ? 0.161 : 0.194) : !lobby && vertical ? 0.085 : 0
      cam.setViewOffset(
        innerWidth,
        innerHeight,
        mx * innerWidth,
        my * innerHeight,
        innerWidth,
        innerHeight,
      )
    }
    if (lobby) {
      const p = g.players[0]
      const d = vertical ? (a < 0.58 ? (h ? 6.5 : 5.69) : 5.2) : 3.8
      const az = vertical ? (h ? 0.466 : 0.41) : h ? 0.64 : 0.46
      const height = h ? (vertical ? 0.46 : 0.82) : 1.4
      cam.position.set(p.x - d * cos(az), height + 0.074 * sin(t * 0.41), p.z + d * sin(az))
      cam.lookAt(p.x, 0.94, p.z)
      return
    }
    const b = g.ball,
      p = g.players[g.active[slot]],
      other = g.players[g.active[1 - slot]]
    let ax = pair ? (p.x + other.x) / 2 : p.x,
      az = pair ? (p.z + other.z) / 2 : p.z
    const full = wide || pair
    let tx = b.x * 0.64 + ax * 0.36,
      tz = b.z * 0.64 + az * 0.36
    const length = area.x,
      depth = area.z
    const close = h ? 16.55 : 19.85
    const fraction = full ? 0.42 : vertical ? 0.55 : 0.575
    const top = Math.sqrt(1 - fraction * fraction)
    let d = vertical
      ? max(close * 1.24, min(35, 5.1 / (a * 0.397)))
      : max(close, min(close * 1.34, 11.65 / (a * 0.397)))
    const fullD = vertical
      ? max(length * 2.65 + 5, (depth + 1.4) / (0.39 * a) + length * 0.5)
      : max(depth * 2.78 + 2, (length + 1.3) / (0.39 * a) + depth * 0.56)
    if (full) {
      tx = vertical ? -length * 0.09 : 0
      tz = vertical ? 0 : depth * 0.105
      d = fullD
    } else {
      const span = vertical ? abs(p.z - b.z) : abs(p.x - b.x)
      d = min(fullD, max(d, (span * 0.66 + 2.35) / (0.38 * a)))
      tx = clamp(tx, -length * 0.72, length * 0.72)
      tz = clamp(tz, -depth * 0.72, depth * 0.72)
      if (!vertical) tz += 0.62
      if (g.stage === 'point') {
        tx = (g.scorer === 0 ? 1 : -1) * (length - 2.1)
        tz = b.z * 0.5
        d *= 0.72
      }
    }
    const rate = snap ? 1 : 1 - Math.exp(-dt * 6.9)
    focusX = lerp(focusX, tx, rate)
    focusZ = lerp(focusZ, tz, rate)
    distance = lerp(distance, d, snap ? 1 : 1 - Math.exp(-dt * 4.1))
    cam.position.set(
      focusX - (vertical ? fraction * distance : 0),
      top * distance,
      focusZ + (vertical ? 0 : fraction * distance),
    )
    cam.lookAt(focusX, 0.46, focusZ)
  }
  function mark(g, slot, pair) {
    const { ball: b } = g
    c.clearRect(0, 0, innerWidth, innerHeight)
    if (g.stage !== 'play') {
      history.length = 0
      return
    }
    const rebound = g.hoop && reboundSpot(b)
    if (rebound) {
      const spot = project(rebound.x, 0.08, rebound.z)
      const r = 12 + sin(g.tick * 0.22) * 2
      c.beginPath()
      c.ellipse(spot.x, spot.y, r, r * 0.72, 0, 0, tau)
      c.fillStyle = '#ffdf474d'
      c.fill()
      c.lineWidth = 2
      c.strokeStyle = '#ffed7e'
      c.stroke()
    }
    if (b.owner === -1 && b.type !== 'loose') {
      const tip = project(b.x, b.y, b.z)
      history.unshift(tip)
      history.length = min(history.length, 7)
      c.lineCap = 'round'
      for (let i = 1; i < history.length; i++) {
        const a = history[i - 1],
          f = history[i]
        c.beginPath()
        c.strokeStyle = g.hoop ? '#ffad4b' : '#fff6ca'
        c.lineWidth = 5 - 0.6 * i
        c.globalAlpha = 0.52 - 0.066 * i
        c.moveTo(a.x, a.y)
        c.lineTo(f.x, f.y)
        c.stroke()
      }
      c.globalAlpha = 1
    } else history.length = 0
    // A receiver can be just outside the chase camera on a narrow phone.
    if (!pair && b.owner === g.active[slot] && !g.players[b.owner].charge) {
      const mate = g.players[b.owner ^ 2]
      const pos = project(mate.x, 1.3, mate.z)
      if (pos.x < 0 || pos.x > innerWidth || pos.y < 0 || pos.y > innerHeight) {
        const side = pos.x < 0 ? '←' : pos.x > innerWidth ? '→' : pos.y < 0 ? '↑' : '↓'
        label(
          c,
          clamp(pos.x, 34, innerWidth - 34),
          clamp(pos.y, 106, innerHeight * 0.69),
          side + ' 队友',
          11,
          '#0b2533',
          slot ? tangerine : mint,
        )
      }
    }
    // An aiming line shows which corner a held football shot will seek.
    for (const t of [0, 1]) {
      const p = g.players[g.active[t]]
      if (p.out) continue
      const primary = slot === t || pair,
        color = t ? tangerine : mint
      const pos = project(p.x, 2.14, p.z)
      const x = clamp(pos.x, 24, innerWidth - 24),
        y = clamp(pos.y, 62, innerHeight - 29)
      const tag = pair ? t + 1 + 'P' : primary ? '我' : g.mode === 'cpu' ? '电脑' : '对手'
      const off = x !== pos.x || y !== pos.y
      if (p.charge && !g.hoop) {
        const sign = t ? -1 : 1
        const corner = p.aim || (g.players[5 - t].z > 0 ? -1 : 1)
        const a = project(p.x, 0.12, p.z),
          end = project(sign * 17, 0.12, corner * 2.54)
        c.setLineDash([7, 6])
        c.beginPath()
        c.moveTo(a.x, a.y)
        c.lineTo(end.x, end.y)
        c.lineWidth = 2
        c.strokeStyle = '#fff4b2be'
        c.stroke()
        c.setLineDash([])
        c.beginPath()
        c.arc(end.x, end.y, 5, 0, tau)
        c.fillStyle = '#ffdd68'
        c.fill()
      }
      if (primary || off || g.mode === 'versus' || g.ball.owner === p.id)
        label(
          c,
          x,
          y - 9,
          (off ? (pos.x < x ? '‹ ' : pos.x > x ? '› ' : pos.y < y ? '↑ ' : '↓ ') : '') + tag,
          11,
          '#092932',
          color,
        )
      if (!off) {
        c.beginPath()
        c.moveTo(x - 5, y + 2)
        c.lineTo(x + 5, y + 2)
        c.lineTo(x, y + 9)
        c.fillStyle = color
        c.fill()
        if (primary && p.energy < 0.95) {
          c.fillStyle = '#092a36'
          c.fillRect(x - 14, y + 11, 28, 3)
          c.fillStyle = p.energy < 0.22 ? '#ffbb4c' : color
          c.fillRect(x - 14, y + 11, p.energy * 28, 3)
        }
      }
      if (primary && p.charge) meter(c, g, p, { x, y })
    }
    if (b.owner < 0) {
      const a = project(b.x, b.y, b.z)
      if (a.x < 8 || a.x > innerWidth - 8 || a.y < 37 || a.y > innerHeight - 8)
        label(
          c,
          clamp(a.x, 26, innerWidth - 26),
          clamp(a.y, 87, innerHeight - 30),
          '球',
          12,
          '#143137',
          '#fff3bb',
        )
    }
  }
  function draw(g, t, dt, slot, pair, lobby, wide) {
    const { root, actors, nets, ball, shade } = view
    const b = g.ball,
      h = g.hoop
    const a = g.players[0]
    if (lobby) {
      const x = grounds[g.sport].x
      Object.assign(a, { x: x - (h ? 5.9 : 7.1), z: h ? 0.69 : 1.24, yaw: h ? 0.34 : 0.69, hand: -1 })
      Object.assign(g.players[1], { x: a.x + 3.38, z: -2.55, yaw: -0.92 })
      Object.assign(g.players[2], { x: a.x + 2, z: -6.67, yaw: -0.87 })
      Object.assign(g.players[3], { x: a.x + 5.6, z: -5.26, yaw: -1.41 })
      Object.assign(
        b,
        h
          ? { x: a.x - 0.285, z: a.z + 0.424, y: 0.156 + 0.81 * abs(cos(t * 5.1)) }
          : { x: a.x + 0.508, z: a.z + 0.367, y: 0.329 + 0.434 * juggling(t) },
      )
    }
    frame(g, t, dt, slot, pair, lobby, wide)
    const size = lobby ? 0.153 : h ? 0.18 : 0.174
    ball.scale.setScalar(size)
    ball.position.set(b.x, max(size, b.y), b.z)
    if (previous) {
      ball.rotation.x += ((b.z - previous.z) / size) * 0.78
      ball.rotation.z -= ((b.x - previous.x) / size) * 0.78
    }
    previous = { x: b.x, z: b.z }
    if (lobby) ball.rotation.z += dt * (h ? 0.8 : 1.75)
    shade.position.set(b.x, 0.017, b.z)
    shade.material.opacity = 0.67 / (1 + b.y * 0.5)
    shade.scale.setScalar(0.77 + b.y * 0.18)
    for (const p of g.players) {
      const { rig, shadow, ring } = actors[p.id]
      const present = !p.out
      rig.p.visible = shadow.visible = present
      ring.visible = present && !lobby && g.active[p.team] === p.id
      if (!present) continue
      pose(rig, p, g, t, ball.position, lobby)
      shadow.position.set(p.x, 0.016, p.z)
      ring.position.set(p.x, 0.026, p.z)
      ring.scale.setScalar(b.owner === p.id ? 1.06 + 0.04 * sin(t * 8) : 0.91)
    }
    for (const [i, net] of nets.entries()) {
      const age = g.tick - (g.events.at(-1)?.t ?? 0)
      const wave = g.stage === 'point' && g.scorer === i ? sin(min(1, age / 24) * PI) : 0
      if (h) {
        net.scale.y = 1 + wave * 0.56
        net.position.z = wave * 0.047
      } else {
        net.scale.x = 1 + wave * 0.32
        net.position.x = (i ? 1 : -1) * 17 * wave * 0.32
      }
    }
    gl.render(root, cam)
    if (!lobby) mark(g, slot, pair)
  }
  return { draw, dress }
}
