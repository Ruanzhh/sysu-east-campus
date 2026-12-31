import * as T from 'three'
import { floorAt, levels, overlaps } from './plan.js'
import { reader } from './reader.js'

const smooth = (t) => t * t * (3 - 2 * t)
// Trigger only from the observation side, when the ray to the head passes
// through the glass and not the wall, side entrance or central mullion.
function throughGlass(p, { readerX, readerZ }) {
  if (p.x <= 9.37 || p.x >= 13.18 || p.z > -18.39 || p.z < -26.08 || Math.abs(p.pitch) > 0.54)
    return false
  const dx = readerX - p.x,
    dz = readerZ - p.z
  const z = p.z + dz * ((9.3 - p.x) / dx)
  return (
    z > -24.86 &&
    z < -21.93 &&
    Math.abs(z + 22.276) > 0.024 &&
    dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw) > 0.68 * Math.hypot(dx, dz)
  )
}
export function presence(library) {
  const actor = reader(library.grain)
  library.scene.add(actor.root)
  const lamp = new T.Vector4()
  const stride = library.floors[3].stride
  let callback,
    projection = 0,
    filmed = false
  const events = library.floors.flatMap((f) => f.events.map((event) => ({ ...event, i: f.i })))
  function tick(p, t, dt, sound) {
    const floor = floorAt(p.y)
    lamp.w = 0
    stride.w = 0
    projection = 0
    if (library.reflection) library.reflection.visible = false
    actor.root.visible = false
    actor.root.scale.setScalar(1.04)
    for (const d of library.floors[floor].doors) {
      if (d.t === Number(d.open)) continue
      // Reopen if somebody walks into a closing panel. The moving leaf
      // runs in front of the fixed jamb, never traps the player in the gap.
      const old = d.t
      d.t = T.MathUtils.clamp(old + dt * (d.open ? 1.72 : -1.41), 0, 1)
      d.move(smooth(d.t))
      if (overlaps(d.leaf, p.x, p.z)) {
        d.open = true
        d.move(smooth(old))
        d.t = old
      }
    }
    function dim(x, y, z, amount) {
      lamp.set(x, y, z, Math.min(1, Math.max(0, amount)))
    }
    for (const e of events) {
      if (e.i !== floor && !(floor === 1 && (e.type === 'chair' || e.type === 'fabric'))) continue
      const dist = Math.hypot(p.x - e.x, p.z - e.z)
      const look = ((e.x - p.x) * Math.sin(p.yaw) + (e.z - p.z) * Math.cos(p.yaw)) / (dist || 1)
      const trigger = (name) => {
        if (e.start == null) {
          e.start = t
          sound?.play(name, p, e.x, e.z)
        }
      }
      if (e.type === 'fabric') {
        const onStair = p.x < -9.7 && p.y > 1.62 && p.y < 4.44 && dist < 6
        if (onStair && look > 0.36 && Math.abs(p.pitch) < 0.8) e.start ??= t
        if (!onStair || look < -0.085) e.start = undefined
        e.press(e.start == null ? 0 : T.MathUtils.smoothstep(t - e.start, 0.45, 1.5))
      }
      if (e.type === 'chair') {
        const seat = library.floors[0].seat
        const seesChair = floor === 1 && p.z < -8.8 && dist < 16 && look > 0.7 && p.pitch < -0.085
        if (seesChair) e.glance ??= t
        seat.z = e.glance == null || floor !== 1 ? 0 : T.MathUtils.smoothstep(t - e.glance, 1.25, 2.65)
        // In the west flight the full swept seat disappears only once
        // the player's azimuth has crossed the near edge of the fabric.
        const angle = Math.atan2(Math.abs(p.x), p.z)
        if (p.y > 0.5 && p.y < 5.33 && Math.hypot(p.x, p.z) < 14.2 && (p.x > 0 || angle <= 1.598))
          trigger('chair')
        if (e.start != null && !e.done) {
          const s = Math.min(1, (t - e.start) * 1.27)
          e.move(smooth(s))
          e.done = s === 1
        }
      }
      if (e.type === 'projector' && Math.abs(p.x) < 10.92 && p.z < -14.93) {
        if (look > 0.58) trigger('relay')
        if (e.start == null) continue
        const elapsed = t - e.start
        projection = elapsed < 1.18 || elapsed > 9.7 ? 0 : elapsed < 4.5 ? 1 : 2
        if (projection === 2) {
          if (!e.done) {
            sound?.play('relay', p, 0, -17)
            e.done = true
          }
          actor.root.visible = true
          const seat = library.floors[0].seat
          actor.root.scale.setScalar(1)
          actor.root.position.set(seat.x, -0.382, seat.y)
          actor.root.rotation.y = Math.PI - 0.29
          actor.sit()
        }
      }
      if (e.type === 'booking') {
        if (throughGlass(p, e)) trigger('knocks')
        if (e.start == null) continue
        const elapsed = t - e.start
        const blackout =
          T.MathUtils.smoothstep(elapsed, 5.5, 5.92) * (1 - T.MathUtils.smoothstep(elapsed, 7.2, 8.56))
        if (blackout) dim(e.x, levels[2] + 2, e.z, blackout)
        if (elapsed < 5.82 && Math.hypot(e.readerX - p.x, e.readerZ - p.z) > 0.7) {
          actor.root.visible = true
          const sole = actor.stride(0)
          actor.root.position.set(e.readerX, levels[2] - sole * actor.root.scale.y, e.readerZ)
          actor.root.rotation.y = Math.PI + 0.41
          actor.head.rotation.y = -0.07 - 0.15 * T.MathUtils.smoothstep(elapsed, 2, 5)
        }
        if (library.reflection && p.x > 9.37 && p.x < 13.18 && elapsed > 1.35 && elapsed < 6.44) {
          library.reflection.visible = true
          library.reflection.material.opacity =
            0.33 *
            T.MathUtils.smoothstep(elapsed, 1.35, 2.26) *
            (1 - T.MathUtils.smoothstep(elapsed, 6.03, 6.44))
        }
      }
      if (e.type === 'stacks') {
        if (
          dist < 10.52 &&
          look > 0.82 &&
          Math.abs(p.pitch) < 0.56 &&
          p.z < -2.9 &&
          p.x > 15.47 &&
          p.x < 17.73
        )
          trigger('stacks')
        if (e.start != null) {
          const elapsed = t - e.start
          const travel = T.MathUtils.clamp((elapsed - 0.38) / 1.6, 0, 1)
          if (elapsed < 2 && dist > 1.43) {
            const angle = 0.438 * Math.sin(elapsed * 8.5)
            const sine = Math.abs(Math.sin(angle))
            const sole = actor.stride(angle, Math.cos(elapsed * 8.5))
            actor.root.visible = true
            actor.root.position.set(14.61 + 5.43 * travel, levels[3] - sole * actor.root.scale.y, -0.294)
            actor.root.rotation.y = 1.5
            actor.head.rotation.y = -0.69
            stride.set(
              actor.root.position.x + 0.05,
              actor.root.position.z,
              0.841 * sine * actor.root.scale.y,
              1,
            )
          }
          // A single breaker drop after the last step, then a slow return.
          const pulse =
            T.MathUtils.smoothstep(elapsed, 1.5, 1.79) *
            (1 - T.MathUtils.smoothstep(elapsed, 2.33, 3.69))
          if (pulse) dim(e.x, levels[3] + 2, e.z, pulse)
        }
      }
      if (e.type === 'grip') {
        // Avoid starting it from the other side or through a side bay.
        const sight =
          p.x > 16.91 && p.x < 19.01 && p.z > e.z && p.z < 7.7 && look > 0.8 && Math.abs(p.pitch) < 0.54
        if (sight) trigger('paper')
        if (e.start == null || e.done) continue
        const elapsed = t - e.start
        if (dist < 1.42 && sight) e.near ??= t
        const withdrawal = Math.min(
          e.start + 5.3,
          e.near == null ? Infinity : Math.max(e.start + 1.82, e.near + 0.44),
        )
        const pull = T.MathUtils.smoothstep(t, withdrawal, withdrawal + 0.45)
        e.reach(T.MathUtils.smoothstep(elapsed, 0.19, 1.48) * (1 - pull))
        if (pull > 0) e.slide(pull)
        if (pull === 1) e.done = true
      }
      if (e.type === 'study') {
        const aisle = p.x > 25.62 && p.x < 28.3 && p.z > 5 && p.z < 18.46 && Math.abs(p.z - e.z) > 0.42
        if (aisle && look > 0.722 && Math.abs(p.pitch) < 0.54) {
          e.side ??= p.z < e.z ? -1 : 1
          trigger('pencil')
        }
        const elapsed = e.start == null ? 0 : t - e.start
        const turn =
          T.MathUtils.smoothstep(elapsed, 1.1, 2.43) * (1 - T.MathUtils.smoothstep(elapsed, 7.32, 8.06))
        if (p.x > 10) e.write(t, turn, e.side)
      }
      if (e.type === 'paper' && dist < 4.2) trigger('paper')
    }
    if (callback != null && floor === 1) {
      const t0 = t - callback
      if (t0 > 2.3) callback = undefined
      else dim(-7.28, levels[1] + 2, -17.94, Math.min(t0 * 2.72, (2.3 - t0) * 2))
    }
    // The seated figure exists only in the auditorium's surveillance feed.
    if (filmed !== (projection === 2)) {
      filmed = projection === 2
      actor.root.traverse((part) => part.layers.set(filmed ? 1 : 0))
    }
    return lamp
  }
  return {
    tick,
    get projection() {
      return projection
    },
    phone(t) {
      callback = t
    },
  }
}
