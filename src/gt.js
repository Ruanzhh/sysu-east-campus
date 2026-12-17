import { sin, cos, abs, min, max, hypot, clamp, cam } from './engine.js'
import { makeGT } from './gtModel.js'
import { gearbox, driveGT, useNitro, spray, skidDistance, hitBarrier } from './gtDrive.js'
import { tyreEffects, engineSound } from './gtEffects.js'
import { cockpit } from './gtHud.js'

export function bankAt(ground, x, z, heading) {
  const dx = cos(heading) * 0.83,
    dz = -sin(heading) * 0.83
  return clamp(Math.atan((ground(x + dx, z + dz) - ground(x - dx, z - dz)) / 1.66), -0.24, 0.24)
}
export function exhaust(effect) {
  return effect === 3 ? 1.26 : effect === 2 ? 1 : effect === 1 ? 0.63 : 0
}

export function garage({ roadHeight, pitch, collision, isEntry, toast }) {
  const hud = cockpit()
  let vehicle,
    trail,
    audio,
    parked = null,
    active = false
  let car = gearbox()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function resetDrive() {
    car = gearbox(car.charge)
    silence()
    trail?.clear()
  }
  function silence() {
    audio?.stop()
    audio = null
  }

  // Three overlapping circles along a 4.4 m chassis. Normal game steps are
  // at most 52/60 m, shorter than one tyre-to-centre clearance.
  function fits(x, z, h) {
    const dx = sin(h) * 1.27,
      dz = cos(h) * 1.27
    for (const j of [0, 1, -1]) {
      const a = x + j * dx,
        b = z + j * dz
      if (collision(a, b, 0, 0.42, 0) || isEntry(a, b, 1.01)) return false
    }
    return true
  }
  function enter(x, z, h) {
    vehicle ??= makeGT()
    trail ??= tyreEffects()
    parked = null
    active = true
    hud.show(true)
    vehicle.root.visible = true
    pose(x, z, h, 0, 0, 0)
  }
  function leave(spot = null) {
    if (!active && !parked) return
    resetDrive()
    parked = spot
    active = false
    hud.show(false)
    vehicle.root.visible = !!spot
    if (spot) pose(spot.x, spot.z, spot.h, 0, 0, 0)
    cam.fov = 65
    cam.updateProjectionMatrix()
  }
  // Check the short walk between a door and a parking spot, including
  // low fences that may fit between two otherwise unobstructed endpoints.
  function clearPath(x, z, a, b) {
    const count = Math.ceil(hypot(a - x, b - z) / 0.8)
    for (let i = 1; i < count; i++) {
      const u = x + ((a - x) * i) / count,
        w = z + ((b - z) * i) / count
      if (collision(u, w) || isEntry(u, w, 0.42)) return false
    }
    return true
  }
  function exitSpot(x, z, h) {
    const dx = sin(h),
      dz = cos(h)
    for (const [s, f] of [
      [1.84, 0],
      [-1.84, 0],
      [0, -2.95],
      [0, 2.95],
    ]) {
      const a = x + s * dz + f * dx,
        b = z - s * dx + f * dz
      if (
        !collision(a, b) &&
        !isEntry(a, b, 0.42) &&
        abs(roadHeight(a, b) - roadHeight(x, z)) < 0.56 &&
        clearPath(x, z, a, b)
      )
        return { x: a, z: b }
    }
    return null
  }
  function near(x, z) {
    return (
      parked &&
      hypot(x - parked.x, z - parked.z) < 3.4 &&
      abs(roadHeight(x, z) - roadHeight(parked.x, parked.z)) < 0.8 &&
      clearPath(x, z, parked.x, parked.z)
    )
  }
  function occupied(x, z) {
    if (!parked) return false
    const dx = x - parked.x,
      dz = z - parked.z,
      c = cos(parked.h),
      s = sin(parked.h)
    return abs(dx * c - dz * s) < 1.25 && abs(dx * s + dz * c) < 2.48
  }

  function input(k, v) {
    if (k === 'ControlLeft' || k === 'ControlRight' || k === 'KeyN') {
      if (!useNitro(car, v) && !car.nitro)
        toast(car.charge < 1 ? '漂移集满一格氮气' : '松开刹车，向前加速')
    } else if (k === 'KeyX' || k === 'KeyW' || k === 'ArrowUp') {
      if (!spray(car) && k === 'KeyX') toast('漂移出弯后点按小喷')
    }
  }
  const effect = () => (car.brake ? -1 : (car.nitro > 0 ? 2 : 0) + (car.boost > 0 ? 1 : 0))
  function pose(x, z, h, v, t, dt) {
    vehicle.pose(
      x,
      roadHeight(x, z),
      z,
      h,
      pitch(x, z, h),
      bankAt(roadHeight, x, z, h),
      v,
      car.steer,
      car.slip,
      car.brake,
      exhaust(effect()),
      t,
      dt,
    )
  }

  function move(x, z, yaw, v, dt, keys, steer, grass, t) {
    const before = car.slip
    const next = driveGT(car, dt, v, keys, steer, grass, pitch(x, z, yaw))
    let h = yaw + next.yaw
    const heading = h - car.slip
    const dx = sin(heading) * next.speed * dt,
      dz = cos(heading) * next.speed * dt
    let a = x + dx,
      b = z + dz
    const impact = !fits(a, b, h)
    if (impact) {
      // Rotate only if the bumpers still clear. Retain a tangential path
      // along walls, and never trap reverse behind a newly rotated corner.
      if (!fits(x, z, h)) h = yaw
      if (Math.abs(dx) > Math.abs(dz) && fits(a, z, h)) b = z
      else if (fits(x, b, h)) a = x
      else if (fits(a, z, h)) b = z
      else {
        a = x
        b = z
      }
      const travel = hypot(a - x, b - z)
      if (travel < abs(next.speed) * dt * 0.78) {
        next.speed = travel > 0.002 ? next.speed * 0.62 : 0
        hitBarrier(car)
      } else {
        car.slip = before
        next.speed *= Math.exp(-dt * 3)
      }
    } else skidDistance(car, hypot(dx, dz))
    pose(a, b, h, next.speed, t, dt)
    const skid = !impact && ((car.drift && abs(car.slip) > 0.12) || (car.brake && v > 12))
    trail.step(a, b, h, t, dt, skid, roadHeight)
    return { x: a, z: b, yaw: h, v: next.speed }
  }

  function draw(v, dt, r, ac) {
    if (!active) return
    hud.draw(car, v)
    vehicle.root.visible = r > 2.69
    const aim = 65 + (reduced.matches ? 0 : min(4, abs(v) * 0.126) + (car.nitro ? 7 : car.boost ? 4 : 0))
    const fov = cam.fov + (aim - cam.fov) * (1 - Math.exp(-dt * 8))
    if (abs(cam.fov - fov) > 0.001) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    if (ac) {
      audio ??= engineSound(ac)
      audio.update(abs(v), car)
    } else silence()
  }
  return {
    enter,
    leave,
    move,
    draw,
    near,
    occupied,
    exitSpot,
    fits,
    input,
    silence,
    resetDrive,
    effect,
    get active() {
      return active
    },
    get parked() {
      return parked
    },
    get drive() {
      return car
    },
    get model() {
      return vehicle
    },
  }
}
