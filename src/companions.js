import { holdGear, inspectionGlow, aimTorch } from './nightGear.js'
import { decorate, follower } from './accessories.js'
import { snapshotLag } from './roomTiming.js'
import { motionTrack } from './motionTrack.js'
import { gun } from './arsenal.js'
import { sideSpeed } from './battleControls.js'
import { equipGloves, equipRifle } from './attackFx.js'
import { T, $, cam, scene, V, pi, abs, min, hypot } from './engine.js'
import { lookFor, outfitParts } from './looks.js'
import { colors, jumpHeight } from './room-protocol.js'
import { seatRider } from './actors.js'
import { makePerson, animatePerson, equipArmor, gaitRate } from './people.js'
import { vehicleFor } from './egretModel.js'
import { isHeli, readFlight } from './flight.js'
import { streetStrike } from './streetMoves.js'
import { bankAt, exhaust } from './gt.js'

// Peers share geometry and textures. Each has its own skeletons, scooter
// paint and nameplate, released when that player leaves the room.
function avatar({ bike, brake }, user) {
  const scooter = bike.clone(),
    rideRig = makePerson(0, true),
    walkRig = makePerson(),
    seated = rideRig.p,
    walking = walkRig.p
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
  scene.add(scooter)
  const [x, z, yaw] = user.pose
  return {
    pet: follower(scene),
    scooter,
    seated,
    walking,
    rideRig,
    walkRig,
    label,
    x,
    z,
    yaw,
    phase: 0,
    updated: 0,
    track: motionTrack(),
    tick: -1,
    remove() {
      if (this.torch) scene.remove(this.torch, this.torch.target)
      scene.remove(scooter, seated, walking)
      this.pet.remove()
      this.gt?.remove()
      rideRig.skeleton.dispose()
      walkRig.skeleton.dispose()
      paint.dispose()
      tail.dispose()
      label.remove()
    },
  }
}

export function companions(models, ground, playback = false) {
  const {roadHeight, floorAt, pitch} = ground
  const peers = new Map()
  const projected = V()
  function swing(id, seq, form) {
    const p = peers.get(id)
    const now = performance.now()
    if (!p || seq <= (p.preview ?? 0) || now - p.punched < 150) return false
    p.preview = seq
    p.punched = now
    p.strike = streetStrike(form)
    return true
  }
  function previewed(u, hit = u.strike) {
    return hit?.seq != null && hit.seq <= peers.get(u.id)?.preview
  }
  function update(users, now, roster = users, self, oneWay = 0, match) {
    const tick = roster.find((u) => u.id === self)?.tick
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
      if (p.user?.round !== u.round) p.shot = p.shutterAt = undefined
      const shot = u.nightGear?.[1]
      if (shot && p.shot !== shot) {
        p.shot = shot
        p.shutterAt = now
      }
      if (!shot) p.shot = undefined
      p.lampOn = !!match?.night && !u.ghost && !u.down && !!u.nightGear?.[0]
      if (p.lampOn && !p.torch) {
        p.torch = new T.SpotLight(0xffedc3, 0)
        p.torch.name = 'teammateTorch'
      }
      if (!p.lampOn && p.torch?.parent) scene.remove(p.torch, p.torch.target)
      p.lampTurn = (u.nightGear?.[3] ?? 0) / 100
      // Attach to the interpolated avatar so the marker doesn't trail behind the feet.
      const night = match?.night
      const sent = night?.handoffs?.[u.seat]
      const marked = night && night.done !== 15 && !u.down && u.entities?.some(([kind,x,,z]) =>
        kind === 2 && !(sent?.kind === 2 && match.elapsed - sent.at < 2000 &&
          Math.hypot(sent.x - x/100, sent.z - z/100) < 0.1))
      if (marked && !p.footLight) {
        p.footLight = inspectionGlow()
        p.walking.add(p.footLight)
      }
      if (p.footLight) p.footLight.visible = !!marked
      if (!u.playing || u.down) p.shutterAt = undefined
      const guest = u.passenger && roster.find((g) => g.id === u.passenger)
      // Boarding and leaving may arrive between two driver heartbeats.
      if (
        p.tick !== u.tick ||
        p.guest?.id !== guest?.id ||
        p.guest?.name !== guest?.name ||
        p.guest?.pose[6] !== guest?.pose[6]
      ) {
        p.guest = guest
        p.carryingMe = !!guest && guest.id === self
        if (u.strike && u.strike.at !== p.user?.strike?.at && !previewed(u)) {
          p.punched = now
          p.strike = streetStrike(u.strike.form ?? u.fight?.form)
        }
        if (u.fight?.action !== p.user?.fight?.action) p.actionStart = now
        if (!u.fight) p.punched = undefined
        equipGloves(p.walkRig, u.fight?.gear === 'glove')
        equipArmor(p.walkRig, u.fight?.armored && !u.pose[4])
        equipArmor(p.rideRig, u.fight?.armored && u.pose[4] === 1)
        equipRifle(p.walkRig, u.fight?.gear)
        const style = lookFor(u.pose[6]).style
        const clothing = u.pose[4] <= 1 ? u.pose[7] : 0
        p.walkRig.setStyle(style, clothing)
        p.rideRig.setStyle(style, clothing)
        decorate(p.walkRig, u.pose[4] ? 0 : (u.pose[7] ?? 0))
        p.user = u
        p.tick = u.tick
        // A delayed room reply carrying the same direct pose must not replace
        // its measured peer latency with a server round trip.
        if (!p.updated || (u.motionSeq == null && !u.motionAt)) {
          p.updated = now
          p.track.push(u.pose, now, snapshotLag(tick, u.motionAt ?? u.tick, oneWay))
        }
        const action = u.fight?.action
        const state = action === 'block' ? '格挡' : action === 'down' ? '倒地' : '体力'
        p.label.textContent =
          u.name +
          (guest
            ? ' · 副驾 ' + guest.name
            : u.fight
              ? ' · ' + state + ' ' + u.fight.hp + '/' + (u.fight.maxHp ?? 3)
              : '')
      }
    }
  }
  function motion(user, oneWay, stamp) {
    const p = peers.get(user.id)
    if (!p) return
    p.user = user
    p.updated = performance.now()
    p.track.push(user.pose, p.updated, oneWay, stamp, true)
  }
  function draw(now, dt, me, car, throws, field) {
    if (car) car.cabin = null
    for (const p of peers.values()) {
      const [, , , , ride, level = 0, , extra = 0, effect = 0, steer = 0] = p.user.pose
      const heli = isHeli(p.user.pose)
      const slip = ride === 2 && !heli ? extra : 0
      const age = (now - p.updated) / 1000
      const pose = p.user.pose
      const frame = playback
        ? { x: pose[0], z: pose[1], yaw: pose[2], v: pose[3], y: jumpHeight(pose), vy: pose[9] }
        : p.track.sample(now, dt, p.x, p.z, p.yaw)
      // Smooth the gait across irregular network frames, without modifying
      // the displayed position or the original server pose.
      const lateral =
        !ride && gun(p.user.fight?.gear) && !p.user.flight
          ? sideSpeed(frame.x - p.x, frame.z - p.z, frame.yaw, dt)
          : 0
      p.side = lateral + ((p.side ?? 0) - lateral) * Math.exp(-20 * dt)
      p.x = frame.x
      p.z = frame.z
      p.yaw = frame.yaw
      // Use the exact same interpolated transform as the passenger camera.
      if (p.carryingMe && car?.driver) [p.x, p.z, p.yaw] = me
      const d = hypot(me[0] - p.x, me[1] - p.z)
      p.walkRig.setDistance(d)
      p.rideRig.setDistance(d)
      const upper = ride === 2 ? !!p.user.pose[10] : undefined
      p.flight = p.carryingMe && car?.flight ? car.flight : readFlight(p.flight, p.user.pose, dt)
      const floor = ride ? 0.06 + roadHeight(p.x, p.z, upper) : floorAt(p.x, p.z, level)
      const y = p.flight?.y ?? Math.max(floor, frame.y ?? floor)
      if (p.jumpY != null && frame.y == null) p.landedAt = now
      p.jumpY = frame.y != null ? y : undefined
      const visible =
        (playback || p.carryingMe || (heli && p.flight.air) || d > (p.user.fight && !ride ? 0.28 : 0.72)) &&
        !p.user.flight &&
        d < 165 &&
        age < 24 &&
        !throws?.obscured({ x: p.x, y, z: p.z })
      // Use the same wrist socket and beam as the local player. Do not change
      // the observer's battery, fog distance or compliance with inspection.
      const beam = p.lampOn && !ride && !p.user.flight && d < 55 && age < 3 && p.torch
      if (beam && !beam.parent) scene.add(beam, beam.target)
      if (!beam && p.torch?.parent) scene.remove(p.torch, p.torch.target)
      if (beam) beam.position.set(p.x, y + 1.65, p.z)
      const photoAge = (now - (p.shutterAt ?? -Infinity)) / 1000
      const illuminate = () => {
        if (!beam) return
        aimTorch(beam, ground, p.x, p.z, level, p.yaw + p.lampTurn,
          Number(!!p.user.nightGear[2]), photoAge >= .93, false, false)
      }
      p.scooter.visible = p.seated.visible = visible && ride === 1
      if (visible && ride === 2) p.gt = vehicleFor(p.gt, p.user.pose[11] ?? 0)
      if (p.gt) p.gt.root.visible = visible && ride === 2
      p.walking.visible = visible && !ride
      p.pet.step(
        p.walking.visible && !p.user.playing ? outfitParts(extra).pet : 0,
        p.x,
        p.z,
        p.yaw,
        (a, b) => floorAt(a, b, level),
        dt,
      )
      if (p.user.flight) {
        const drop = field.remote(p.user, now)
        p.label.hidden = true
        p.walking.visible = !!drop
        if (drop) {
          p.walking.position.set(drop.x, drop.y, drop.z)
          p.walking.rotation.y = drop.yaw
          animatePerson(p.walkRig, 0, 0, null, now / 1000, 0, -5)
        }
        continue
      }
      if (!visible) {
        illuminate()
        p.label.hidden = true
        continue
      }
      if (ride === 2) {
        if (p.carryingMe && car) car.cabin = p.gt
        const omitSeat = p.carryingMe && (!car?.driver || car.inside)
        p.gt.crew(p.user.pose[6], omitSeat ? null : p.guest?.pose[6])
        p.gt.pose(
          p.x,
          heli ? y : y - 0.06,
          p.z,
          p.yaw,
          heli ? p.flight.pitch : pitch(p.x, p.z, p.yaw, upper),
          heli ? p.flight.bank : bankAt(roadHeight, p.x, p.z, p.yaw, upper),
          frame.v,
          steer,
          slip,
          effect < 0,
          heli ? p.flight.rpm : age > 0.65 ? 0 : exhaust(effect),
          now / 1000,
          dt,
        )
      } else if (ride) {
        p.scooter.position.set(p.x, y, p.z)
        p.scooter.rotation.set(pitch(p.x, p.z, p.yaw), p.yaw, 0, 'YXZ')
        seatRider(p.scooter, p.seated)
      } else {
        const speed = abs(p.side) > 0.2 ? hypot(frame.v, p.side) : frame.v
        p.phase += gaitRate(speed) * dt
        p.walking.position.set(p.x, y, p.z)
        p.walking.rotation.y = p.yaw
        const progress = (now - p.punched) / (1000 * (p.strike?.seconds || 0.435))
        const kind = p.user.fight?.action
        const action =
          kind === 'roll'
            ? { kind: 'dodge', move: 'roll', progress: min(1, (now - p.actionStart) / 480) }
            : kind
              ? { kind, side: 1, progress: 0.5 }
              : p.user.fight && progress < 1
                ? { kind: 'punch', side: 1, ...p.strike, progress }
                : null
        const toss = throws?.action(p.user.seat)
        if (p.walkRig.rifle) {
          const gear = !toss && p.user.fight?.gear
          const load = p.user.fight?.reload
          equipRifle(
            p.walkRig,
            gear,
            Math.max(0, 1 - (now - (p.punched ?? 0)) / 170),
            load && gun(gear) ? 1 - load / gun(gear).reload : 0,
          )
        }
        animatePerson(
          p.walkRig,
          p.phase,
          speed,
          (action?.kind === 'punch' && gun(p.user.fight?.gear) ? null : action) || toss,
          now / 1000,
          0,
          frame.vy,
          (now - (p.landedAt ?? -1000)) / 1000,
          p.side,
        )
        holdGear(p.walkRig, p.lampOn, photoAge, beam?.position, p.lampTurn)
        illuminate()
      }
      const labelY = heli ? 3.4 : p.user.fight?.action === 'down' ? 0.98 : 1.98
      projected
        .set(p.x, y + labelY + (ride === 2 ? (p.gt.lift || 0) * 1.24 : 0) + d * 0.015, p.z)
        .project(cam)
      const on =
        !(p.user.playing && field?.tactical) &&
        !p.carryingMe &&
        p.user.id !== car?.target &&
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
      if (p.user.playing || p.carryingMe) continue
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
        const title = p.guest ? name + ' · ' + p.guest.name : name
        ctx.strokeText(title, 0, -29)
        ctx.fillText(title, 0, -29)
      }
      ctx.restore()
    }
  }
  function bodies() {
    const people = []
    const now = performance.now()
    for (const p of peers.values()) {
      const u = p.user
      if (
        !u ||
        u.ghost ||
        u.flight ||
        u.down ||
        u.fight?.action === 'down' ||
        u.fight?.hp === 0 ||
        now - p.updated > 2000
      )
        continue
      const [, , , , ride, level = 0] = u.pose
      if (ride >= 2) continue
      people.push({
        x: p.x,
        z: p.z,
        y: ride ? roadHeight(p.x, p.z) : (p.jumpY ?? jumpHeight(u.pose) ?? floorAt(p.x, p.z, level)),
        riding: !!ride,
      })
    }
    return people
  }
  return { update, motion, swing, previewed, draw, mark, bodies }
}
