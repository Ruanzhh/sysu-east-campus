// Distances in metres, speeds in m/s. The body can yaw away from the
// direction of travel. Both the camera and remote prediction use that slip.
const { abs, min, max, sin, exp, sign } = Math
const approach = (value, target, step) => value + max(-step, min(step, target - value))

export const nitroTime = 2.25
export const boostTime = 0.58
export const sprayWindow = 1.15
export const doubleSpraySkid = 7.2
const minSlide = 1.45
export function gearbox(charge = 1) {
  return {
    charge,
    nitro: 0,
    boost: 0,
    window: 0,
    sprays: 0,
    queuedSpray: 0,
    drift: 0,
    locked: false,
    skid: 0,
    slip: 0,
    steer: 0,
    brake: false,
    gas: false,
  }
}

// Called only on an input edge, never as part of a held key.
export function useNitro(car, speed) {
  if (car.nitro > 0 || car.charge < 1 || speed < -0.1 || car.brake) return false
  car.charge -= 1
  car.nitro = nitroTime
  return true
}

export function spray(car) {
  // On touchscreens a release and the tap that follows can arrive before
  // the same physics step. Hold only one tap, and only after a real slide.
  if (car.drift && car.skid >= minSlide && !car.brake) {
    car.queuedSpray = 0.1
    return true
  }
  if (!car.sprays || car.window <= 0 || car.brake) return false
  car.sprays--
  car.boost += boostTime
  car.window = car.sprays ? 0.9 : 0
  return true
}

export function driveGT(car, dt, speed, keys, steer, grass, incline, form = 0) {
  const shift = keys.ShiftLeft || keys.ShiftRight || keys.TouchDrift
  const gas = keys.KeyW || keys.ArrowUp || keys.TouchDrift
  const reverse = keys.KeyS || keys.ArrowDown
  const brake = !!(keys.Space || (gas && reverse))
  car.gas = !!gas && !brake
  car.brake = brake || !!reverse
  car.nitro = car.brake ? 0 : max(0, car.nitro - dt)
  car.boost = car.brake ? 0 : max(0, car.boost - dt)
  car.window = car.brake ? 0 : max(0, car.window - dt)
  if (!car.window) car.sprays = 0

  const oldSlip = car.slip
  const counter = car.drift && steer === -car.drift
  if (!shift) car.locked = false
  if (car.drift && (!shift || counter || speed < 5 || car.brake)) {
    if (car.skid >= minSlide && !car.brake && speed >= 5) {
      car.window = sprayWindow
      car.sprays = car.skid >= doubleSpraySkid ? 2 : 1
    }
    car.drift = 0
    car.locked = !!shift
    if (car.queuedSpray && car.sprays) spray(car)
  }
  car.queuedSpray = car.drift ? max(0, car.queuedSpray - dt) : 0
  if (!car.drift && !car.locked && shift && steer && speed >= 7 && !car.brake) {
    car.drift = steer
    car.skid = car.sprays = car.window = 0
  }

  const dir = car.drift
  car.steer += (steer - car.steer) * (1 - exp(-dt * (counter ? 22 : 13)))
  if (abs(car.steer) < 0.0001) car.steer = 0
  const angle = dir * (steer ? 0.69 : 0.35) * min(1, speed / 11)
  car.slip += (angle - oldSlip) * (1 - exp(-dt * (dir ? 8.5 : counter ? 17 : 11)))
  if (abs(car.slip) < 0.001) car.slip = 0

  // Hold a line at full lock rather than spinning on the spot. Downhill
  // contributes to speed but the soft terrain and corner limits still apply.
  const boosted = car.nitro > 0 || car.boost > 0
  const extra = (car.nitro ? 15 : 0) + (car.boost ? 8 : 0)
  // A folded X1 has GT gearing. The upright gait trades outright speed
  // for a pivot at rest, while the wing skims rough ground but turns wide.
  const walk = form === 2 || form === 4
  const wing = form === 3
  const cruise = walk ? 25 : wing ? 30 : 32
  const top = min(52, (grass && !wing ? 18 + extra * 0.55 : cruise + extra) + incline * 28)
  const turn = dir ? (steer ? 1 : 0.42) : abs(car.steer)
  const cap = dir ? 18 : 21
  const target = brake
    ? 0
    : reverse
      ? -8
      : gas || boosted
        ? max(7, top - max(0, top - cap - extra * 0.55) * turn ** 2)
        : 0
  const rate =
    brake || speed * target < 0
      ? 46
      : target === 0
        ? 9
        : abs(speed) > abs(target)
          ? dir
            ? 21
            : 16
          : boosted
            ? 38
            : 17.5
  speed = approach(speed, target, dt * rate)
  const magnitude = abs(speed)
  const grip = min(magnitude / 5.8, 2.16 - min(1.18, magnitude * 0.032))
  const bend = dir ? dir * turn * min(2.52, magnitude / 6.9) : car.steer * sign(speed) * grip
  // Apply part of the change in body angle to the velocity vector on exit.
  // A countersteer straightens the car faster than just letting go of Shift.
  const yaw = bend * dt + (car.slip - oldSlip) * (dir || counter ? 1 : 0.78)
  if (walk && !dir) {
    const pivot = max(0, 1 - magnitude / 6)
    return { speed, yaw: yaw * (1 - pivot) + car.steer * dt * 2.45 * pivot }
  }
  return { speed, yaw: wing ? yaw * 0.86 : yaw }
}

// Charge for real lateral displacement only. A wall, a parked car, or a
// keyboard tap without movement cannot earn a boost.
export function skidDistance(car, distance, perTank = 9.4) {
  if (!car.drift) return
  const slip = distance * abs(sin(car.slip))
  car.skid += slip
  car.charge = min(2, car.charge + slip / perTank)
}

export function hitBarrier(car) {
  const charge = car.charge
  Object.assign(car, gearbox(charge))
  car.locked = true
}
