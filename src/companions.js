import { T, $, cam, scene, V, pi, sin, cos, abs, min, hypot } from './engine.js'
import { colors } from './room-protocol.js'

// Peers share the local meshes. Only each scooter's paint and a small DOM
// nameplate belong to that peer, so joining and leaving do not clone textures.
function avatar({ bike, brake, rider, walker }, user) {
  const scooter = bike.clone(),
    seated = rider.p.clone(),
    walking = walker.p.clone()
  const legs = walker.legs.map((leg) => walking.children[walker.p.children.indexOf(leg)])
  const torso = walking.children[walker.p.children.indexOf(walker.body)]
  const paint = new T.MeshLambertMaterial({ color: colors[user.seat] })
  const tail = brake.clone()
  scooter.traverse((o) => {
    if (o.material === brake) o.material = tail
    else if (o.material?.color.getHex() === 0xff551e) o.material = paint
  })
  const label = document.createElement('div')
  label.className = 'nametag'
  label.style.setProperty('--player', colors[user.seat])
  label.hidden = true
  $('names').append(label)
  scene.add(scooter, seated, walking)
  const [x, z, yaw] = user.pose
  return {
    scooter,
    seated,
    walking,
    legs,
    torso,
    label,
    x,
    z,
    yaw,
    phase: 0,
    updated: 0,
    tick: -1,
    remove() {
      scene.remove(scooter, seated, walking)
      paint.dispose()
      tail.dispose()
      label.remove()
    },
  }
}

export function companions(models, { roadHeight, floorAt, pitch, wrap }) {
  const peers = new Map()
  const projected = V()
  function update(users, now) {
    for (const [id, p] of peers)
      if (!users.some((u) => u.id === id)) {
        p.remove()
        peers.delete(id)
      }
    for (const u of users) {
      let p = peers.get(u.id)
      if (p && p.user.seat !== u.seat) {
        p.remove()
        p = null
      }
      if (!p) {
        p = avatar(models, u)
        peers.set(u.id, p)
      }
      if (p.tick !== u.tick) {
        p.user = u
        p.tick = u.tick
        p.updated = now
        p.label.textContent = u.name
      }
    }
  }
  function draw(now, dt, me) {
    for (const p of peers.values()) {
      const [x, z, yaw, v, ride, level = 0] = p.user.pose
      const age = (now - p.updated) / 1000
      // Predict only a small part of the next network tick. Stop when stale
      // and snap large scene jumps instead of riding through buildings.
      const k = hypot(p.x - x, p.z - z) > 12 ? 1 : 1 - Math.exp(-dt * 13)
      const lead = min(0.2, age) * v
      p.x += (x + sin(yaw) * lead - p.x) * k
      p.z += (z + cos(yaw) * lead - p.z) * k
      p.yaw += wrap(yaw - p.yaw) * k
      const d = hypot(me[0] - p.x, me[1] - p.z)
      const visible = d > 0.72 && d < 165 && age < 24
      p.scooter.visible = p.seated.visible = visible && !!ride
      p.walking.visible = visible && !ride
      if (!visible) {
        p.label.hidden = true
        continue
      }
      const y = ride ? 0.06 + roadHeight(p.x, p.z) : floorAt(p.x, p.z, level)
      if (ride) {
        p.scooter.position.set(p.x, y, p.z)
        p.scooter.rotation.set(pitch(p.x, p.z, p.yaw), p.yaw, 0, 'YXZ')
        p.seated.position.set(p.x - 0.1 * sin(p.yaw), y, p.z - 0.1 * cos(p.yaw))
        p.seated.rotation.copy(p.scooter.rotation)
      } else {
        const speed = age > 0.65 ? 0 : v
        p.phase += speed * dt * 3
        p.walking.position.set(p.x, y, p.z)
        p.walking.rotation.y = p.yaw
        p.legs.forEach((l, i) => (l.rotation.x = sin(p.phase + i * pi) * min(abs(speed) * 0.15, 0.65)))
        p.torso.position.y = 0.84 + 0.04 * abs(sin(p.phase))
      }
      projected.set(p.x, y + (ride ? 2.42 : 2.22) + d * 0.015, p.z).project(cam)
      const on =
        d < 95 &&
        projected.z < 1 &&
        projected.z > -1 &&
        abs(projected.x) < 0.95 &&
        abs(projected.y) < 0.93
      p.label.hidden = !on
      if (on)
        p.label.style.transform =
          'translate(' +
          Math.round(((1 + projected.x) * innerWidth) / 2) +
          'px,' +
          Math.round(((1 - projected.y) * innerHeight) / 2) +
          'px) translate(-50%,-100%)'
    }
  }
  function mark(ctx, s, full, me) {
    for (const p of peers.values()) {
      const {
        pose: [x, z],
        seat,
        name,
      } = p.user
      const d = hypot(x - me[0], z - me[1])
      const k = full ? 1 : min(1, 121 / (d || 1))
      ctx.save()
      ctx.translate(me[0] + k * (x - me[0]), me[1] + k * (z - me[1]))
      ctx.scale(1 / s, 1 / s)
      ctx.beginPath()
      ctx.arc(0, 0, full ? 12 : 10, 0, 2 * pi)
      ctx.fillStyle = colors[seat]
      ctx.fill()
      ctx.strokeStyle = '#103232'
      ctx.lineWidth = 3
      ctx.stroke()
      if (full) {
        ctx.font = 'bold 24px sans-serif'
        ctx.textAlign = 'center'
        ctx.lineWidth = 7
        ctx.strokeText(name, 0, -29)
        ctx.fillText(name, 0, -29)
      }
      ctx.restore()
    }
  }
  return { update, draw, mark }
}
