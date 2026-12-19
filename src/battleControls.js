// Player-local X points to the left when looking along +Z. Report forward
// speed in pose[3] as before: a sidestep must not predict a forward lunge.
const axis = (a, b) => Number(!!a) - Number(!!b)
export const lateral = (keys) => axis(keys.KeyA, keys.KeyD)
export const peekSide = (keys) => axis(keys.KeyQ, keys.KeyE)
const approach = (from, to, limit) => from + Math.max(-limit, Math.min(limit, to - from))

// All motion, including returning from cover, is a requested velocity. The
// campus collision and stair solver still decides where each footstep ends.
export function battleFootwork() {
  let anchor,
    side = 0
  function reset() {
    anchor = null
    side = 0
  }

  function advance(keys, x, z, yaw, v, fuel, careful, dt) {
    const forward = axis(keys.KeyW || keys.ArrowUp || keys.TouchBoost, keys.KeyS || keys.ArrowDown)
    const across = lateral(keys)
    const peek = peekSide(keys)
    const aiming = !!keys.KeyZ
    // Any manual movement takes ownership of the current position. A turn
    // during a peek must not pull the return step around the new heading.
    if (forward || across || keys.Space || keys.KeyC || careful) anchor = null
    else if (peek && !anchor) anchor = { x, z, yaw, returning: 0 }
    if (anchor) {
      const dx = anchor.x + Math.cos(anchor.yaw) * peek * 0.84 - x
      const dz = anchor.z - Math.sin(anchor.yaw) * peek * 0.84 - z
      const distance = Math.hypot(dx, dz)
      anchor.returning = peek ? 0 : anchor.returning + dt
      // Stop trying if the route back became blocked by another player.
      if (distance > 1.8 || (!peek && (distance < 0.001 || anchor.returning > 0.48))) {
        reset()
        return { v: 0, fuel }
      }
      const scale = distance && dt ? Math.min(1 / dt, (aiming ? 2.65 : 3.8) / distance) : 0
      side = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) * scale
      return { v: (dx * Math.sin(yaw) + dz * Math.cos(yaw)) * scale, fuel }
    }

    const boost =
      !aiming &&
      !careful &&
      forward >= 0 &&
      (forward || across) &&
      (keys.ShiftLeft || keys.ShiftRight || keys.TouchBoost)
    const fast = boost && fuel > 0.01
    fuel = Math.min(1, Math.max(0, fuel + dt * (fast ? -0.15 : boost ? 0 : 0.19)))
    const pace = careful ? 2.9 : aiming ? 3.1 : fast ? 8.5 : 5
    const sidePace = careful ? 2.4 : aiming ? 2.65 : fast ? 6.4 : 4.65
    const reverse = careful ? 2.1 : aiming ? 2.45 : 3.95
    const diagonal = forward && across ? Math.SQRT1_2 : 1
    v = approach(v, forward * (forward < 0 ? reverse : pace) * diagonal, (forward ? 38 : 58) * dt)
    side = approach(side, across * sidePace * diagonal, (across ? 56 : 68) * dt)
    const cap = Math.max(1, Math.hypot(v, side) / pace)
    side /= cap
    return { v: v / cap, fuel }
  }
  return {
    advance,
    reset,
    get side() {
      return side
    },
  }
}

// Project a measured displacement onto the player's left axis. The server
// pose still carries forward speed, so strafing never adds forward prediction.
export function sideSpeed(dx, dz, yaw, seconds) {
  const velocity = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / seconds
  return Math.abs(velocity) <= 8.5 ? velocity : 0
}

// The same angular response is used for drag, touch and relative mouse
// input. The optic's focal length reduces angular motion when scoped.
export function turnRate(zoom, sensitivity, touch = false) {
  return ((touch ? 0.0054 : 0.0031) * sensitivity) / (100 * zoom)
}

// One thumb can hold a peek while the other aims or fires. A swipe never
// also changes the preferred shoulder, even if the finger slides back.
export function touchShoulder(button, getKeys, swap) {
  let gesture
  button.onpointerdown = (e) => {
    if (gesture || e.button !== 0) return
    e.preventDefault()
    button.setPointerCapture(e.pointerId)
    gesture = { id: e.pointerId, x: e.clientX, keys: getKeys() }
  }
  button.onpointermove = (e) => {
    if (gesture?.id !== e.pointerId || gesture.keys !== getKeys()) return
    const dx = e.clientX - gesture.x
    if (Math.abs(dx) < 15) return
    const key = dx < 0 ? 'KeyQ' : 'KeyE'
    if (gesture.key === key) return
    if (gesture.key) gesture.keys[gesture.key] = false
    gesture.key = key
    gesture.keys[key] = true
    button.textContent = dx < 0 ? '左探' : '右探'
  }
  button.onpointerup =
    button.onpointercancel =
    button.onlostpointercapture =
      (e) => {
        if (gesture?.id !== e.pointerId) return
        if (gesture.key) gesture.keys[gesture.key] = false
        else if (e.type === 'pointerup' && gesture.keys === getKeys() && !button.hidden) swap()
        gesture = null
        button.textContent = '换肩'
      }
  button.onclick = (e) => {
    if (e.detail === 0) swap()
  }
}

// Read values through the range inputs to clamp old or edited preferences.
export function viewSettings(state, save) {
  const values = state.battleView ?? {}
  const panel = document.getElementById('battleView')
  const inputs = [...panel.querySelectorAll('input')]
  const fov = document.getElementById('fightFov')
  const settings = {}
  // Keep existing roam-only saves unchanged until the first adjustment.
  if (state.battleView) state.battleView = settings
  function persist() {
    state.battleView = settings
    save()
  }
  function read(input) {
    const value = (settings[input.id] = input.valueAsNumber)
    input.nextElementSibling.textContent = value + (input === fov ? '°' : '%')
    if (input === fov) document.getElementById('viewSummary').textContent = value + '°'
  }
  for (const input of inputs) {
    if (Number.isFinite(values[input.id])) input.value = values[input.id]
    read(input)
    input.oninput = () => read(input)
    input.onchange = persist
  }
  document.getElementById('viewReset').onclick = () => {
    for (const input of inputs) {
      input.value = input.defaultValue
      read(input)
    }
    persist()
  }
  return {
    settings,
    wheel(direction) {
      fov.value = fov.valueAsNumber + direction * 2
      read(fov)
      persist()
      return fov.value
    },
  }
}
