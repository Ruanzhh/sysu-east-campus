import {cue as events,emit} from './replay/cues.js'
import { attackWindup, impostorWarning, watcherWarning } from './nightRules.js'

const unit = (x) => Math.max(0, Math.min(1, x))

// Camera space matters when the player looks back with Q/E.
export function dangerCue(m, x, z, forward, finale) {
  if (!m || m.searchOver) return
  const dx = m.x - x,
    dz = m.z - z
  const distance = Math.hypot(dx, dz)
  const disguised = m.disguise != null
  const alerting = !finale && !disguised && m.alerting
  if (distance >= (alerting ? 30 : 20) || (disguised && (m.kind !== 3 || distance > impostorWarning))) return
  const scale = Math.max(0.001, distance * Math.hypot(forward.x, forward.z))
  const side = (dz * forward.x - dx * forward.z) / scale
  const front = (dx * forward.x + dz * forward.z) / scale
  const near = unit((20 - distance) / 16)
  const strike = unit((m.windup || 0) / (!finale && m.kind === 0 ? watcherWarning : attackWindup(finale)))
  const intensity = Math.max(alerting ? 0.42 : 0, unit(near * (m.violating ? 0.98 : 0.68) + strike * 0.6))
  return { side, front, intensity, strike }
}

export function nightDanger(game, sound) {
  const layer = document.createElement('div')
  layer.className = 'nightDanger'
  layer.setAttribute('aria-hidden', 'true')
  const edges = ['left', 'right', 'top', 'bottom', 'all', 'lamp'].map((name) => {
    const el = document.createElement('i')
    el.className = name
    layer.append(el)
    return el
  })
  game.append(layer)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let phase = 0,
    striking = false,
    jolt
  const values = edges.map(() => 0)
  function clear() {
    if (layer.hidden && !jolt && !phase) return
    layer.hidden = true
    phase = 0
    striking = false
    jolt?.cancel()
    jolt = null
    values.fill(0)
  }
  layer.hidden = true
  function frame(dt, m, x, z, forward, finale, checking) {
    const cue = dangerCue(m, x, z, forward, finale)
    if (!cue && !checking && layer.hidden) return
    const { side = 0, front = 0, intensity = 0, strike = 0 } = cue || {}
    const urgent = Math.max(intensity, strike)
    phase += Math.min(0.1, dt) * (0.72 + urgent * 0.98)
    if (phase >= 1) {
      phase %= 1
      if (finale && urgent > 0.23) sound.heartbeat(0.14 + 0.48 * urgent)
    }
    const beat = reduced.matches ? 0.9 : 0.85 + 0.15 * Math.cos(phase * 2 * Math.PI)
    const strength = intensity * beat
    layer.classList.toggle('urgent', !!(strike || m.violating))
    // Keep the centre clear. During mass pursuit only the overall risk is shown.
    const weights = finale ? [0, 0, 0, 0] : [-side, side, front, -front]
    const targets = weights.map((w) => Math.max(0, w) * strength)
    targets.push(strength * (finale ? 1 : 0.35 + strike * 0.45), checking ? 0.85 : 0)
    const ease = 1 - Math.exp(-dt * 10)
    let visible = false
    edges.forEach((el, i) => {
      values[i] += (targets[i] - values[i]) * ease
      if (values[i] > 0.008) visible = true
      el.style.opacity = values[i].toFixed(3)
    })
    layer.hidden = !visible
    if (strike > 0.68 && !striking && !reduced.matches && !finale) {
      emit(events.jolt)
      jolt?.cancel()
      jolt = game
        .querySelector('canvas')
        ?.animate(
          [
            { transform: 'scale(1.01)' },
            { transform: 'scale(1.01) translate(-2px,1px)' },
            { transform: 'scale(1.01) translate(2px,-1px)' },
            { transform: 'none' },
          ],
          { duration: 180, easing: 'ease-out' },
        )
    }
    striking = strike > 0.68
    return finale ? 0 : side
  }
  return { frame, clear }
}
