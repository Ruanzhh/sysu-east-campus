import { rooftop } from './rooftops.js'
import { sin, cos, abs, min, max, hypot, clamp, cam } from './engine.js'
import { vehicleFor } from './egretModel.js'
import { HELI, airborne, flightState, fly } from './flight.js'
import { airspace } from './airspace.js'
import { downwash, rotorSound } from './heliView.js'
import { dancing, isForm, forms } from './egret.js'
import { gearbox, driveGT, useNitro, spray, skidDistance, hitBarrier } from './gtDrive.js'
import { tyreEffects, engineSound } from './gtEffects.js'
import { cockpit } from './gtHud.js'
import { freshToken, boardingRadius, boardingSpeed } from './room-protocol.js'

export function bankAt(ground, x, z, heading, upper) {
  const dx = cos(heading) * 0.83,
    dz = -sin(heading) * 0.83
  return clamp(
    Math.atan((ground(x + dx, z + dz, upper) - ground(x - dx, z - dz, upper)) / 1.66),
    -0.24,
    0.24,
  )
}
export function exhaust(effect) {
  return effect === 3 ? 1.26 : effect === 2 ? 1 : effect === 1 ? 0.63 : 0
}

export function garage({ roadHeight, pitch, collision, isEntry, toast, transform, tap, traffic }) {
  const hud = cockpit(tap)
  const sky = airspace(roadHeight, isEntry, collision, traffic)
  let flight, wash
  let vehicle,
    trail,
    audio,
    trip,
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
  function enter(x, z, h, form = 0, height) {
    vehicle = vehicleFor(vehicle, form, true)
    if (form === HELI) {
      flight = flightState(height ?? roadHeight(x, z, true))
      wash ??= downwash()
    } else if (form) transform(form)
    trip = freshToken().slice(0, 16)
    if (!flight) trail ??= tyreEffects()
    parked = null
    active = true
    hud.show(true, form)
    vehicle.root.visible = true
    pose(x, z, h, 0, 0, 0)
  }
  function leave(spot = null) {
    if (!active && !parked) return
    resetDrive()
    parked = spot
    active = false
    trip = undefined
    vehicle.crew(null)
    hud.show(false)
    vehicle.root.visible = !!spot
    if (spot) pose(spot.x, spot.z, spot.h, 0, 0, 0)
    flight = null
    if (wash) wash.visible = false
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
  function exitSpot(x, z, h, passenger = false, height = flight?.y) {
    const dx = sin(h),
      dz = cos(h)
    // If one door faces a wall, try a bumper or a staggered position
    // before putting both players at the same open door.
    const side = passenger ? -1.84 : 1.84
    const end = passenger ? -2.95 : 2.95
    for (const [s, f] of [
      [side, 0],
      [0, end],
      [0, -end],
      [-side, -1.1],
      [-side, 1.1],
      [-side, 0],
    ]) {
      const a = x + s * dz + f * dx,
        b = z - s * dx + f * dz
      if (height && rooftop(x, z, height)) {
        if (rooftop(a, b, height, 0.2)) return { x: a, z: b, y: height }
        continue
      }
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
  function canBoard(x, z, pose) {
    const [a, b, , speed, vehicle] = pose
    return (
      vehicle === 2 &&
      !airborne(pose) &&
      abs(speed) <= boardingSpeed &&
      hypot(a - x, b - z) <= boardingRadius &&
      abs(roadHeight(a, b, !!pose[10]) - roadHeight(x, z)) < 0.56 &&
      clearPath(x, z, a, b)
    )
  }
  function near(x, z, level = 0) {
    if (parked?.y) return Math.abs(level - parked.y) < 0.1 && hypot(x - parked.x, z - parked.z) < 3.4
    return (
      parked &&
      hypot(x - parked.x, z - parked.z) < 3.4 &&
      abs(roadHeight(x, z) - roadHeight(parked.x, parked.z)) < 0.8 &&
      clearPath(x, z, parked.x, parked.z)
    )
  }
  function occupied(x, z, spot = parked) {
    if (!spot) return false
    const dx = x - spot.x,
      dz = z - spot.z,
      c = cos(spot.h),
      s = sin(spot.h)
    return abs(dx * c - dz * s) < 1.25 && abs(dx * s + dz * c) < 2.48
  }

  function changeForm(n, v, quiet = false) {
    if (!active || !isForm(vehicle.form) || !isForm(n) || vehicle.form === n) return
    if (n === 4 && (Math.abs(v) >= 0.15 || car.gas || car.nitro || car.boost))
      return toast('停稳后再按 4 进入律动')
    vehicle.form = n
    hud.show(true, n)
    if (!quiet) {
      transform(n)
      toast('白鹭 X1 · ' + forms[n].title)
    }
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
    if (vehicle.form === HELI) {
      vehicle.pose(
        x,
        flight?.y ?? parked?.y ?? roadHeight(x, z, true),
        z,
        h,
        flight?.pitch || 0,
        flight?.bank || 0,
        v,
        0,
        0,
        false,
        active && flight ? flight.rpm : 0,
        t,
        dt,
      )
      return
    }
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

  function move(x, z, yaw, v, dt, keys, steer, grass, t, limit = Infinity) {
    if (flight) {
      const wasFlying = flight.air
      const next = fly(flight, x, z, yaw, v, dt, keys, steer, sky.approach)
      if (wasFlying && !flight.air) toast('已着陆 · 可下机')
      pose(next.x, next.z, next.yaw, next.v, t, dt)
      return next
    }
    const before = car.slip
    if (vehicle.form === 4 && !dancing(4, v, steer, keys, car)) changeForm(2, v, true)
    const next = driveGT(car, dt, v, keys, steer, grass, pitch(x, z, yaw), vehicle.form)
    next.speed = min(limit, next.speed)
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
    const skid =
      !impact && vehicle.form !== 3 && ((car.drift && abs(car.slip) > 0.12) || (car.brake && v > 12))
    trail.step(a, b, h, t, dt, skid, roadHeight)
    return { x: a, z: b, yaw: h, v: next.speed }
  }

  function draw(v, dt, r, ac, driver, t, passengerFlight, heading) {
    const f = flight || passengerFlight
    if (wash) wash.visible = false
    if (f) {
      if (flight) {
        vehicle.root.visible = true
        wash.update(vehicle.root.position, f, t)
      }
      if (ac) {
        audio ??= rotorSound(ac)
        audio.update(f.rpm, v, f.climb)
      } else silence()
      hud.flight(f, v, !!flight, heading)
      return
    }
    hud.clearFlight()
    if (parked && vehicle.form) pose(parked.x, parked.z, parked.h, 0, t, dt)
    if (!active && !driver) return silence()
    if (ac) {
      audio ??= engineSound(ac)
      // The passenger hears the shared engine without gaining a gearbox.
      const effect = driver && abs(v) > 0.2 ? driver[8] : 0
      audio.update(
        abs(v),
        driver
          ? {
              gas: abs(v) > 0.2 && effect >= 0,
              drift: abs(v) > 6 && abs(driver[7]) > 0.12,
              nitro: effect > 1,
              boost: effect === 1,
            }
          : car,
      )
    } else silence()
    if (!active) return
    hud.draw(car, v)
    vehicle.root.visible = r > 2.69
    const aim = 65 + (reduced.matches ? 0 : min(4, abs(v) * 0.126) + (car.nitro ? 7 : car.boost ? 4 : 0))
    const fov = cam.fov + (aim - cam.fov) * (1 - Math.exp(-dt * 8))
    if (abs(cam.fov - fov) > 0.001) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
  }
  return {
    sky,
    get flight() {
      return flight
    },
    enter,
    leave,
    move,
    draw,
    near,
    canBoard,
    occupied,
    exitSpot,
    fits,
    input,
    silence,
    resetDrive,
    effect,
    changeForm,
    get form() {
      return vehicle?.form || 0
    },
    get lift() {
      return active ? vehicle?.lift || 0 : 0
    },
    get trip() {
      return trip
    },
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
