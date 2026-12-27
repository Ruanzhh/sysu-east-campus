import { nightSigns } from '../nightSigns.js'
import { T, cam, scene, gl, sun, sky } from '../engine.js'
import { companions } from '../companions.js'
import { figure } from '../nightFigures.js'
import { animatePerson } from '../people.js'
import { mistActor } from '../nightMist.js'
import { lookFor } from '../looks.js'
import { decorate } from '../accessories.js'
import { memoryRoom } from '../absence/room.js'
import { airplane, autoExit, descent, landingPoint, routeForBattle } from '../battleRules.js'
import { chuteModel, transportModel } from '../airModels.js'
import { lastBus } from '../nightChase.js'
import { northGate } from '../nightRules.js'
import { atTime } from './archive.js'
import { replayLighting } from './lighting.js'

const mix = (a, b, f) => a + (b - a) * f
const angle = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f
function between(p, q, f) {
  if (!q || p.pose[4] !== q.pose[4] || Math.hypot(p.pose[0] - q.pose[0], p.pose[1] - q.pose[1]) > 12)
    return p
  const pose = p.pose.slice()
  for (const k of [0, 1, 2, 3]) pose[k] = (k === 2 ? angle : mix)(pose[k], q.pose[k], f)
  const entities = p.entities?.map((r) => {
    const next = q.entities?.find(
      (s) => s[0] === r[0] && s[11] === r[11] && Math.hypot(s[1] - r[1], s[3] - r[3]) < 450,
    )
    if (!next) return r
    const row = r.slice()
    for (let j = 1; j <= 3; j++) row[j] = mix(r[j], next[j], f)
    row[4] = angle(r[4] / 100, next[4] / 100, f) * 100
    for (const j of [7, 8]) if (next[j] != null && r[j] != null) row[j] = mix(r[j], next[j], f)
    return row
  })
  return { ...p, pose, entities }
}
export function world(models) {
  const { ground, placeSun, updateTiles } = models
  for (const o of [
    models.walker.p,
    models.rider.p,
    models.marker,
    models.bike,
    ...models.npcs.map((n) => n.p),
  ])
    if (o) o.visible = false
  const peers = companions(models, ground, true)
  const hemi = scene.children.find((o) => o.isHemisphereLight)
  const monsters = [[], [], [], []]
  const { body: shadow, veil } = mistActor()
  scene.add(shadow.p)
  const room = memoryRoom(ground)
  const signs = nightSigns()
  let coach, plan, plane, planId
  const canopies = new Map()
  const field = {
    remote(user) {
      const [site, exit] = user.flight
      if (!plan || field.time < exit || !plan.sites[site]) return
      const p = descent(plan, site, exit, field.time, user.seat)
      const dest = landingPoint(plan, site, user.seat)
      p.y += ground.floorAt(dest.x, dest.z, 0)
      let canopy = canopies.get(user.seat)
      if (!canopy) {
        canopy = chuteModel()
        canopies.set(user.seat, canopy)
        scene.add(canopy)
      }
      canopy.visible = p.t < 1
      canopy.position.set(p.x, p.y, p.z)
      return p
    },
  }
  const keys = new Set()
  let free = false
  addEventListener('keydown', (e) => {
    if (!e.target.closest('input,select')) keys.add(e.code)
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener('blur', () => keys.clear())
  gl.domElement.addEventListener('pointermove', (e) => {
    if (!free || !(e.buttons & 1)) return
    cam.rotation.order = 'YXZ'
    cam.rotation.y -= e.movementX * 0.004
    cam.rotation.x = Math.max(-1.55, Math.min(1.55, cam.rotation.x - e.movementY * 0.004))
  })
  function draw(tape, ms, dt, seat, mode) {
    const i = Math.max(0, atTime(tape.frames, ms))
    const [t, people, views, env, elapsed] = tape.frames[i]
    const next = tape.frames[i + 1] ?? tape.nextFrame
    const f = next && next[0] - t < 600 ? Math.max(0, (ms - t) / (next[0] - t || 1)) : 0
    const match = { ...tape.states[atTime(tape.states, ms)]?.[1], elapsed }
    const users = people.map((p) => ({
      ...between(
        p,
        next?.[1].find((q) => q.seat === p.seat && p.id === q.id),
        f,
      ),
      id: p.id || String(p.seat),
      tick: ms + 1,
    }))
    for (const canopy of canopies.values()) canopy.visible = false
    if (plane) plane.visible = false
    if (match.tactical) {
      if (planId !== match.round) {
        planId = match.round
        plan = routeForBattle(planId)
      }
      field.time = elapsed
      if (elapsed < autoExit + 1400) {
        if (!plane) {
          plane = transportModel()
          scene.add(plane)
        }
        const pos = airplane(plan, elapsed)
        plane.position.set(pos.x, pos.y, pos.z)
        plane.rotation.y = pos.yaw
        plane.visible = true
        for (const prop of plane.userData.props) prop.rotation.z = elapsed * 0.027
      }
    } else plan = null
    const focus = users.find((p) => p.seat === seat) || users[0]
    const [x, z, yaw, , , level] = focus.pose
    const y = focus.pose[12] ?? ground.floorAt(x, z, level || 0, false)
    const v = views[focus.seat]
    cam.fov = 62
    if (mode === 'free' && free) {
      const d = dt * (keys.has('ShiftLeft') ? 36 : 9)
      cam.translateX(d * (keys.has('KeyD') - keys.has('KeyA')))
      cam.translateZ(d * (keys.has('KeyS') - keys.has('KeyW')))
      cam.position.y += d * (keys.has('KeyE') - keys.has('KeyQ'))
    } else if (mode === 'above') {
      cam.position.set(x, y + 42, z + 4)
      cam.lookAt(x, y, z)
    } else if (mode !== 'follow' && v?.length >= 8) {
      cam.position.fromArray(v)
      cam.quaternion.fromArray(v, 3).normalize()
      cam.fov = Math.max(15, Math.min(105, v[7]))
      const w = next?.[2][focus.seat]
      if (w?.length >= 8 && cam.position.distanceTo(new T.Vector3().fromArray(w)) < 10) {
        cam.position.lerp(new T.Vector3().fromArray(w), f)
        cam.quaternion.slerp(new T.Quaternion().fromArray(w, 3).normalize(), f)
      }
    } else {
      cam.position.set(x - 5 * Math.sin(yaw), y + 3.5, z - 5 * Math.cos(yaw))
      cam.lookAt(x, y + 1, z)
    }
    free = mode === 'free'
    cam.aspect = innerWidth / innerHeight
    cam.updateProjectionMatrix()
    if (env) {
      scene.fog.color.setHex(env[0])
      scene.fog.density = env[1]
      if (scene.background?.isColor && env[2] != null) scene.background.setHex(env[2])
      sun.intensity = env[3]
      if (hemi) hemi.intensity = env[4]
      sky.visible = !!env[5]
    }
    const story = match.night?.story ? match.night : null
    if (story && env) {
      const [density, direct, ambient, brightness] = replayLighting(
        v,
        next?.[2][focus.seat],
        f,
        focus,
        tape.host,
        story,
        env,
      )
      scene.fog.density = density
      sun.intensity = direct
      if (hemi) hemi.intensity = ambient
      gl.domElement.style.filter = 'brightness(' + brightness.toFixed(1) + '%)'
    } else gl.domElement.style.filter = ''
    sky.position.copy(cam.position)
    placeSun(cam.position.x, cam.position.z)
    updateTiles(cam.position.x, cam.position.z, true, 230, false, cam.position.y)
    if (story) signs.begin()
    else signs.reset()
    room(match.round, story, elapsed)
    if (story?.stage === 4 && !story.back && !coach) {
      coach = lastBus().bus
      coach.position.set(northGate.x, ground.floorAt(northGate.x, northGate.z, 0), northGate.z)
      scene.add(coach)
    }
    if (coach) coach.visible = story?.stage === 4 && !story.back
    const visible = users.filter((p) => !p.driver && !p.ghost)
    peers.update(visible, ms, users, '', 0, match)
    peers.draw(ms, dt, [cam.position.x, cam.position.z, 0], null, null, field)
    const used = [0, 0, 0, 0]
    for (const pool of monsters) for (const a of pool) a.root.visible = false
    if (match.night?.story)
      for (const p of users)
        for (const r of p.entities || []) {
          const [k, a, b, c, rot, , speed, attack, morph, look, outfit] = r
          if (!Number.isInteger(k) || k < 0 || k > 3 || used[k] >= 24 || r.length < 9) continue
          const index = used[k]++
          let m = monsters[k][index]
          if (!m) {
            m = monsters[k][index] = figure(k)
            scene.add(m.root)
          }
          if (k === 3 && m.rig) {
            m.rig.setStyle(lookFor(look).style, outfit)
            decorate(m.rig, outfit)
          }
          m.root.visible = true
          m.root.position.set(a / 100, b / 100, c / 100)
          m.root.rotation.y = rot / 100
          m.pose(ms / 1000, speed, attack / 100, morph / 100)
        }
    shadow.p.visible = !!story && v?.length >= 14
    if (shadow.p.visible) {
      shadow.p.position.fromArray(v, 9)
      shadow.p.rotation.y = v[12]
      const w = next?.[2][focus.seat]
      const moving = w?.length >= 14 && Math.hypot(w[9] - v[9], w[11] - v[11]) < 3
      if (moving) shadow.p.position.lerp(new T.Vector3().fromArray(w, 9), f)
      veil.opacity = T.MathUtils.clamp(moving ? mix(v[13], w[13], f) : v[13], 0, 0.86)
      animatePerson(
        shadow,
        ms * 0.005,
        moving ? Math.min(2, Math.hypot(w[9] - v[9], w[11] - v[11]) * 10) : 0,
        null,
        ms / 1000,
      )
      shadow.head.rotation.z = 0.27
    }
    gl.render(scene, cam)
    return focus
  }
  return draw
}
