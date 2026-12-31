import { makeLibrary } from './world.js'
import { libraryHud } from './hud.js'
import { librarySound } from './sound.js'
import { presence } from './presence.js'
import { floorAt, liftLanding, locked, move, nearby, spawnAt, views } from './plan.js'

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const shortcuts = {
  KeyM: 'map',
  KeyE: 'use',
  KeyR: 'use',
  KeyF: 'torch',
  KeyH: 'hide',
  KeyX: 'capture',
  Escape: 'back',
}

// A local first-person set, using the existing canvas, quality preferences
// and audio context. The campus pose, mission furniture and save stay intact.
export function afterHours({ gl, controls, sound, soundEnabled }) {
  let ui, world, visit, player, audio, listeners, voice, side, head
  let clock, walk, distance, running, torch, dim, keyboard, steer, drag, hidden, button
  function releaseMouse() {
    if (document.pointerLockElement === ui.look) document.exitPointerLock()
  }
  function clearKeys() {
    keyboard = new Set()
    steer = { x: 0, y: 0 }
    drag = null
    running = false
    button = null
    ui.stick.firstElementChild.style.transform = ''
  }
  function clearAudio() {
    audio?.dispose()
    audio = null
  }
  function unlock() {
    if (voice && !audio) audio = librarySound(sound())
  }
  function close() {
    if (!world) return
    releaseMouse()
    listeners.abort()
    clearKeys()
    clearAudio()
    world.dispose()
    world = visit = null
    ui.close()
  }
  function arrive(next) {
    player = next
    clearKeys()
    head = undefined
    distance = walk = 0
    ui.resume()
    refresh()
  }
  function refresh() {
    const near = nearby(world.floors[floorAt(player.y)], player)
    ui.update(player, near)
    ui.help.hidden = !!near || clock > 9
  }
  function interact() {
    const item = nearby(world.floors[floorAt(player.y)], player)
    if (!item) return
    const { action: a, x, z } = item
    if (typeof a === 'object') {
      if (locked(a, player)) {
        audio?.play('switch', player, x, z)
        return
      }
      if (a.insideOnly) a.insideOnly = false
      a.open = !a.open
      audio?.play('door', player, x, z)
      return
    }
    if (a === 'map') return action('map')
    if (a === 'westLift' || a === 'eastLift') {
      clearKeys()
      releaseMouse()
      side = a === 'westLift' ? -1 : 1
      audio?.play('switch', player)
      return ui.lift(floorAt(player.y))
    }
    if (a === 'phone') {
      visit.phone(clock)
      audio?.play('phone', player, x, z)
      return
    }
    clearKeys()
    releaseMouse()
    audio?.play('paper', player, x, z)
    ui.message(a)
  }
  function action(id) {
    if (!world) return
    if (id === 'exit' || (id === 'back' && !ui.modal)) return close()
    if (id === 'resume' || id === 'back' || (ui.modal && id === 'map')) {
      clearKeys()
      return ui.resume()
    }
    if (id === 'audio') {
      voice = !voice
      if (!voice) clearAudio()
      else unlock()
    }
    if (id === 'torch') {
      torch = !torch
      audio?.play('switch', player)
    }
    if (id === 'hide') ui.root.classList.toggle('ahClear')
    if (id === 'use' && !ui.modal) return interact()
    if (id === 'capture') {
      if (document.pointerLockElement) releaseMouse()
      else
        try {
          ui.look.requestPointerLock?.()?.catch(() => {})
        } catch {}
    }
    const [kind, arg] = id.split('-')
    if (kind === 'map' || kind === 'level') {
      clearKeys()
      releaseMouse()
      ui.root.classList.remove('ahClear')
      return ui.map(world.floors, player, kind === 'map' ? floorAt(player.y) : +arg, dim)
    }
    if (kind === 'view') arrive(spawnAt(views[+arg]))
    if (kind === 'light') dim = Number(arg)
    if (kind === 'floor') {
      audio?.play('lift', player)
      arrive(liftLanding(+arg, side))
    }
    ui.controls(torch, voice)
  }
  function rotate(dx, dy, rate) {
    player.yaw -= dx * rate
    player.pitch = clamp(player.pitch - dy * rate * controls.vertical, -1.39, 1.39)
  }
  function bind() {
    listeners = new AbortController()
    const on = (target, type, fn, capture = false) =>
      target.addEventListener(type, fn, { signal: listeners.signal, capture })
    on(
      window,
      'keydown',
      (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return
        e.stopImmediatePropagation()
        if (
          e.code === 'Tab' ||
          e.code === 'Enter' ||
          (e.target.matches?.('input') && e.code.startsWith('Arrow'))
        )
          return
        e.preventDefault()
        if (e.repeat) return
        unlock()
        if (ui.modal && !['Escape', 'KeyM', 'KeyE', 'KeyR'].includes(e.code)) return
        if (ui.modal && (e.code === 'KeyE' || e.code === 'KeyR')) return action('resume')
        if (shortcuts[e.code]) action(shortcuts[e.code])
        else keyboard.add(e.code)
      },
      true,
    )
    on(
      window,
      'keyup',
      (e) => {
        e.stopImmediatePropagation()
        keyboard.delete(e.code)
      },
      true,
    )
    on(window, 'blur', clearKeys)
    on(document, 'visibilitychange', () => {
      hidden = document.hidden
      if (hidden) {
        clearKeys()
        clearAudio()
      } else unlock()
    })
    on(ui.root, 'pointerdown', unlock, true)
    on(ui.look, 'pointerdown', (e) => {
      if (drag || document.pointerLockElement) return
      ui.look.setPointerCapture(e.pointerId)
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
    })
    on(ui.look, 'pointermove', (e) => {
      if (e.pointerId !== drag?.id || ui.modal) return
      rotate(
        e.clientX - drag.x,
        e.clientY - drag.y,
        (e.pointerType === 'touch' ? 0.0053 : 0.0048) * controls.drag,
      )
      drag.x = e.clientX
      drag.y = e.clientY
    })
    on(ui.look, 'lostpointercapture', () => {
      drag = null
    })
    on(ui.look, 'dblclick', () => action('capture'))
    on(document, 'mousemove', (e) => {
      if (document.pointerLockElement === ui.look && !ui.modal)
        rotate(e.movementX, e.movementY, 0.00235 * controls.mouse)
    })
    on(ui.run, 'pointerdown', (e) => {
      ui.run.setPointerCapture(e.pointerId)
      running = true
    })
    on(ui.run, 'lostpointercapture', () => {
      running = false
    })
    function thumb(e) {
      if (button !== e.pointerId) return
      const r = ui.stick.getBoundingClientRect()
      const dx = e.clientX - r.left - r.width * 0.5,
        dz = e.clientY - r.top - r.height * 0.5
      const ratio = Math.max(Math.hypot(dx, dz), 34)
      steer = { x: dx / ratio, y: -dz / ratio }
      ui.stick.firstElementChild.style.transform =
        'translate(' + steer.x * 32 + 'px,' + -steer.y * 32 + 'px)'
    }
    on(ui.stick, 'pointerdown', (e) => {
      button = e.pointerId
      ui.stick.setPointerCapture(e.pointerId)
      thumb(e)
    })
    on(ui.stick, 'pointermove', thumb)
    on(ui.stick, 'lostpointercapture', () => {
      button = null
      steer = { x: 0, y: 0 }
      ui.stick.firstElementChild.style.transform = ''
    })
  }
  function start(spot) {
    if (world) return
    ui ??= libraryHud(action)
    const compact = controls.graphics.scale < 0.8 || matchMedia('(pointer:coarse)').matches
    world = makeLibrary(gl, compact)
    visit = presence(world)
    torch = true
    voice = soundEnabled()
    dim = 100
    clock = 0
    hidden = document.hidden
    ui.open()
    ui.controls(torch, voice)
    arrive(spawnAt(views.find((v) => v[0] === spot) ?? views[0]))
    bind()
    if (navigator.userActivation?.isActive) unlock()
  }
  function frame(seconds) {
    if (hidden) return
    const dt = ui.modal ? 0 : Math.min(0.125, seconds)
    const p = player
    const key = (k) => Number(keyboard.has(k))
    audio?.listen(p, ui.modal)
    if (dt) {
      clock += dt
      p.yaw += (key('ArrowLeft') - key('ArrowRight')) * 1.889 * dt
      p.pitch = clamp(p.pitch + (key('ArrowUp') - key('ArrowDown')) * 1.42 * dt, -1.39, 1.39)
      const run = running || key('ShiftLeft') || key('ShiftRight')
      const forward = key('KeyW') - key('KeyS') + steer.y,
        right = key('KeyD') - key('KeyA') + steer.x
      const d = (dt * (run ? 5.34 : 3.016)) / Math.max(1, Math.hypot(forward, right))
      const s = Math.sin(p.yaw),
        c = Math.cos(p.yaw)
      const x = p.x,
        z = p.z
      move(world.floors, p, (forward * s - right * c) * d, (forward * c + right * s) * d)
      const delta = Math.hypot(p.x - x, p.z - z)
      if (delta > 0.001) {
        distance += delta
        walk += delta * (run ? 3.55 : 4.142)
        if (distance > (run ? 0.973 : 0.761)) {
          const soft =
            (floorAt(p.y) >= 2 && (p.z < -18.31 || Math.abs(p.x) > 25.72)) || (p.y < 0.35 && p.z < -15)
          audio?.play(soft ? 'carpet' : 'step', p)
          distance = 0
        }
      }
      const bob = delta > 0.001 ? 0.026 * Math.sin(walk * 2) : 0
      head = head == null ? 0 : head + (bob - head) * Math.min(1, dt * 18)
      refresh()
    }
    const outage = visit.tick(p, clock, dt, audio)
    world.draw(
      p,
      {
        torch,
        time: clock,
        sway: head,
        exposure: dim / 100,
        projection: visit.projection,
        shadows: controls.graphics?.scale > 0.71 && torch,
        outage,
      },
      dt,
    )
  }
  return {
    get active() {
      return !!world
    },
    start,
    frame,
    close,
  }
}
