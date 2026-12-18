// The helicopter shares the two-seat transport protocol but is not an X1 form.
// Pose slots 7..9 carry bank, rotor speed and pitch. Slot 11 is the chassis,
// 12 is the world height of the skids, and 13 locks boarding until touchdown.
export const HELI = 5
export const ceiling = 120
export const isHeli = (p) => p?.[11] === HELI
export const airborne = (p) => isHeli(p) && p[13] === 1
export const chassis = (form) => (form === HELI ? HELI : form ? 1 : 0)

// Remote pilots and passengers use the same roll, pitch and rotor interpolation.
export function readFlight(previous, p, dt) {
  if (!isHeli(p)) return null
  const f = previous || flightState(p[12])
  const k = !airborne(p) || Math.abs(f.y - p[12]) > 12 ? 1 : 1 - Math.exp(-dt * 13)
  const y = f.y
  f.air = airborne(p)
  f.y += (p[12] - y) * k
  f.climb = f.air && dt > 0 ? Math.min(13, Math.max(-11, (f.y - y) / dt)) : 0
  f.bank += (p[7] - f.bank) * k
  f.pitch += (p[9] - f.pitch) * k
  f.rpm = p[8]
  return f
}

export function flightState(y) {
  return {
    y,
    ground: y,
    air: false,
    landing: false,
    pad: true,
    climb: 0,
    turn: 0,
    pitch: 0,
    bank: 0,
    rpm: 0.36,
    warning: '',
  }
}

const { max, min, abs, sin, cos, exp } = Math
const approach = (from, to, step) => from + max(-step, min(to - from, step))

// Called in the same short substeps as ground movement. Height is absolute:
// over a valley the pilot holds altitude rather than tracing the road surface.
export function fly(f, x, z, yaw, v, dt, keys, steer, probe) {
  const up = keys.Space || keys.FlyUp
  const down = keys.KeyX
  const forward = keys.KeyW || keys.ArrowUp || keys.TouchBoost
  const reverse = keys.KeyS || keys.ArrowDown
  const boost = keys.ShiftLeft || keys.ShiftRight || keys.TouchBoost
  if (up || forward || reverse || steer) f.landing = false
  if (up && !down) f.air = true
  f.rpm = approach(f.rpm, f.air ? 1 : 0.58, dt * 1.55)
  const response = 1 - exp(-dt * 5)
  const wish =
    !f.air || f.landing || (forward && reverse) ? 0 : forward ? (boost ? 46 : 33) : reverse ? -8 : 0
  const braking = !wish || wish * v < 0
  v = approach(v, wish, (braking ? 25 : 14) * dt)
  f.turn += ((f.air ? steer * (1.52 - abs(v) * 0.016) : 0) - f.turn) * (1 - exp(-dt * 8))
  yaw += f.turn * dt
  let place = probe(x, z)
  f.warning = ''
  if (v) {
    const a = x + sin(yaw) * v * dt,
      b = z + cos(yaw) * v * dt
    const next = probe(a, b)
    if (!next || next.floor > f.y + 0.06) {
      v = 0
      f.warning = next ? '前方障碍 · 请拉高' : '校区边界 · 请转向'
    } else {
      x = a
      z = b
      place = next
    }
  }
  f.ground = place.ground
  f.pad = place.pad
  const height = max(0, f.y - f.ground)
  if (f.landing && !f.pad) {
    f.landing = false
    f.warning = '下方无法降落'
  }
  const descend = f.landing || (down && !up)
  const target = !f.air
    ? 0
    : up && !down
      ? min(13, f.rpm * 16)
      : descend
        ? -min(11, 1.6 + height * 0.78)
        : 0
  f.climb = approach(f.climb, target, dt * (target ? 18 : 36))
  const low = f.pad && abs(v) < 1.6 ? f.ground : max(place.floor, f.ground + 1.3)
  f.y += f.climb * dt
  if (!f.air) {
    f.y = f.ground
    if (forward || reverse) f.warning = '请先上升'
  } else if (f.y >= ceiling) {
    f.y = ceiling
    f.climb = min(0, f.climb)
    if (up) f.warning = '已达限高'
  } else if (f.y <= low && !(up && height < 1.3 && f.pad)) {
    f.y = low
    f.climb = max(0, f.climb)
    if (low === f.ground && !up) {
      f.air = f.landing = false
      f.turn = f.climb = v = 0
    } else if (descend) f.warning = f.pad ? '请减速降落' : '下方无法降落'
  }
  f.pitch += ((f.air ? v * 0.0048 + (wish - v) * 0.004 : 0) - f.pitch) * response
  f.bank += ((f.air ? -f.turn * (0.052 + abs(v) * 0.0085) : 0) - f.bank) * response
  return { x, z, yaw, v }
}
