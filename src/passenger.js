import { leadDistance, snapshotLag } from './roomTiming.js'
import { $ } from './engine.js'
import { isHeli, airborne, readFlight } from './flight.js'
import { boardingRadius, rideTimeout } from './room-protocol.js'

// One local player can drive, request the seat, or follow a confirmed driver.
// Never create another GT on a passenger's machine. The driver's normal room
// model supplies the car, both occupants and the wheel / exhaust animation.
export function passengerSeat(
  { gt, allowed, enter, exit, wrap, roadHeight, deck, sound },
  sample,
  wake,
  toast,
) {
  const prompt = $('boardCar')
  const swap = document.querySelector('#mobile [data-key="KeyV"]')
  const seat = $('gtSeat')
  let cars = [],
    traffic = [],
    requested,
    target,
    driver,
    flight,
    guest,
    inside = false,
    updated = 0,
    driverAt = 0,
    driverLag = 0,
    lastSafe,
    requestTime = 0
  function message() {
    if (requested) return { ride: requested, deck: deck() }
    if (gt.active && allowed()) return { trip: gt.trip }
  }
  function nearby() {
    if (!cars.length || gt.active || !allowed() || performance.now() - updated > rideTimeout) return
    const [x, z] = sample()
    let best,
      closest = boardingRadius
    for (const u of cars) {
      const distance = Math.hypot(x - u.pose[0], z - u.pose[1])
      if (distance <= closest && deck() === !!u.pose[10] && gt.canBoard(x, z, u.pose)) {
        closest = distance
        best = u
      }
    }
    return best
  }
  function updateHud() {
    const other = driver || guest
    const text = other
      ? (driver ? (isHeli(driver.pose) ? '机长 · ' : '司机 · ') : '副驾 · ') + other.name
      : ''
    if (text !== seat.textContent) seat.textContent = text
    seat.hidden = !other
    document.body.classList.toggle('passenger', !!driver)
    const heli = isHeli(driver?.pose)
    const label = driver ? (heli ? (airborne(driver.pose) ? '飞行中' : '下机') : '下车') : '换乘'
    if (driver) {
      const action = $('rideAction')
      if (action.textContent !== label) action.textContent = label
      const view = heli ? (inside ? '机外视角' : '座舱视角') : inside ? '车外视角' : '车内视角'
      if ($('rideView').textContent !== view) $('rideView').textContent = view
    }
    if (!gt.flight && swap.textContent !== label) swap.textContent = label
    const mode = heli ? '云雀 · 副驾' : '副驾驶'
    if (driver && $('mode').textContent !== mode) $('mode').textContent = mode
  }
  function leave(reason) {
    const seated = driver
    driver = requested = null
    flight = null
    inside = false
    $('rideView').textContent = '车内视角'
    if (seated) exit(lastSafe, seated.pose[2])
    updateHud()
    if (reason) toast(reason)
  }
  function press() {
    if (requested) {
      if (airborne(driver?.pose)) {
        toast('飞行中 · 请等待机长降落')
        return true
      }
      leave(driver ? (isHeli(driver.pose) ? '已从副驾下机' : '已从副驾下车') : '已取消上车')
    } else {
      const car = nearby()
      if (!car) return false
      const [x, z] = sample()
      lastSafe = { x, z, deck: deck() }
      requested = car.trip
      requestTime = performance.now()
    }
    wake()
    return true
  }
  prompt.onclick = () => {
    sound()
    press()
  }
  $('rideLeave').onclick = () => press()
  function camera() {
    if (!driver) return
    inside = !inside
    updateHud()
  }
  $('rideCamera').onclick = camera
  function locateCars(players, self) {
    cars = players.filter((p) => p !== self && p.trip && !p.passenger)
    traffic = players
      .filter((p) => p !== self && p.trip && !p.playing && !airborne(p.pose))
      .map((p) => {
        const [x, z, yaw, speed, , , , slip] = p.pose
        return {
          x,
          z,
          yaw,
          h: yaw,
          speed,
          slip,
          car: true,
          heli: isHeli(p.pose),
          y: roadHeight(x, z, !!p.pose[10]),
        }
      })
  }
  function motion(players, self, car, oneWay) {
    locateCars(players, self)
    if (driver?.id !== car.id || driver.trip !== car.trip) return
    driver = car
    driverAt = performance.now()
    driverLag = oneWay
  }
  function sync(players, self, sent, oneWay) {
    updated = performance.now()
    locateCars(players, self)
    const rider = gt.active ? players.find((p) => p.id === self.passenger) : null
    if (guest?.id !== rider?.id) {
      if (rider) toast(rider.name + ' 坐上了副驾')
      else if (gt.active) toast(guest.name + ' 已下车')
    }
    guest = rider
    // A previous heartbeat can finish just after V was pressed.
    if (requested && sent === requested) {
      const car = players.find((p) => p.id === self.driver && p.trip === requested)
      if (!car) {
        const full = players.some((p) => p.trip === requested && p.passenger)
        return leave(
          driver
            ? isHeli(driver.pose)
              ? '飞行结束 · 已回到安全位置'
              : '行程结束 · 已在路旁下车'
            : full
              ? '副驾已有人'
              : '请靠近停稳的座驾',
        )
      }
      const [x, z, h] = car.pose
      const upper = !!car.pose[10]
      const spot =
        !airborne(car.pose) &&
        deck() === upper &&
        gt.exitSpot(x, z, h, true, isHeli(car.pose) ? car.pose[12] : 0)
      if (spot) lastSafe = { ...spot, deck: upper }
      if (!driver) {
        enter(x, z, h)
        toast('已坐上 ' + car.name + ' 的副驾')
      }
      // Polls can return the same driver snapshot more than once. Do not
      // rewind our motion prediction until that driver actually moves on.
      if (
        !driver ||
        (car.motionSeq == null && (driver.motionAt ?? driver.tick) !== (car.motionAt ?? car.tick))
      ) {
        driverAt = updated
        driverLag = snapshotLag(self.tick, car.motionAt ?? car.tick, oneWay)
      }
      prompt.hidden = true
      driver = car
      if (!flight && isHeli(car.pose)) flight = readFlight(null, car.pose, 0)
    }
    updateHud()
  }
  function reset() {
    cars = []
    traffic = []
    target = null
    guest = null
    leave(driver ? '同行结束 · 已安全下车' : '')
    prompt.hidden = true
  }
  function step(now) {
    if (requested && now - (driver ? updated : requestTime) > rideTimeout)
      leave('车辆连接超时 · 已取消搭乘')
    const car = !requested && nearby()
    target = car?.id
    const hidden = !!driver || (!car && !requested)
    if (prompt.hidden !== hidden) prompt.hidden = hidden
    if (!prompt.hidden) {
      const text = requested
        ? '正在就座 · 取消'
        : (isHeli(car.pose) ? '登机 · ' : '坐副驾 · ') + car.name
      if ($('boardName').textContent !== text) $('boardName').textContent = text
    }
  }
  function follow(x, z, yaw, dt) {
    const [a, b, h, v] = driver.pose
    flight = readFlight(flight, driver.pose, dt)
    if (flight) {
      const spot = gt.sky.probe(a, b)
      flight.ground = spot?.ground ?? roadHeight(a, b, true)
      flight.pad = !!spot?.pad
    }
    const slip = flight ? 0 : driver.pose[7]
    const age = Math.max(0, (performance.now() - driverAt) / 1000)
    const lead = leadDistance(v, age, driverLag)
    const k = Math.hypot(x - a, z - b) > 12 ? 1 : 1 - Math.exp(-13 * dt)
    return {
      x: x + (a + Math.sin(h - slip) * lead - x) * k,
      z: z + (b + Math.cos(h - slip) * lead - z) * k,
      yaw: yaw + wrap(h - yaw) * k,
      v: age > 0.65 ? 0 : v,
    }
  }
  return {
    get flight() {
      return flight
    },
    message,
    press,
    camera,
    get inside() {
      return inside
    },
    sync,
    motion,
    reset,
    step,
    follow,
    get traffic() {
      return traffic
    },
    blocked(x, z, a, b) {
      // A parked body stops walkers, but never traps somebody already inside.
      return traffic.some(
        (c) =>
          Math.abs(c.speed) < 0.3 &&
          gt.occupied(a, b, c) &&
          !gt.occupied(x, z, c) &&
          Math.abs(c.y - roadHeight(a, b)) < 0.56,
      )
    },
    get busy() {
      return !!requested
    },
    get driver() {
      return driver
    },
    get guest() {
      return guest
    },
    get target() {
      return target
    },
  }
}
