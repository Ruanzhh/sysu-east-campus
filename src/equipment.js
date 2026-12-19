import { $ } from './engine.js'
import { names, capacity } from './supplies.js'
import {
  behindCover,
  blastRadius,
  cloudSize,
  fuse,
  inSmoke,
  throwCooldown,
  trajectory,
} from './ordnance.js'
import { throwEffects } from './throwFx.js'
import skin from './equipment.css' with { type: 'text' }

export function equipment({ sample, ground, wake, toast, hero, playing, audio }) {
  const sheet = document.createElement('style')
  sheet.textContent = skin
  document.head.append(sheet)
  const effects = throwEffects(audio, ground)
  const slots = {
    Digit3: { kind: 'smoke', button: $('throwSmoke') },
    Digit4: { kind: 'frag', button: $('throwFrag') },
  }
  const hint = $('throwHint'),
    warning = $('blastWarning'),
    veil = $('smokeVeil')
  const line = document.createElement('span'),
    meters = document.createElement('span')
  meters.className = 'battleMeters'
  meters.innerHTML =
    '<strong title="生命"><i></i><span></span></strong><strong title="护甲"><i style="--color:#84cfff"></i><span></span></strong><span></span>'
  function bar(i, value, cap, label) {
    const el = meters.children[i]
    if (el.dataset.value === String(value)) return
    el.dataset.value = String(value)
    el.firstElementChild.style.setProperty('--value', (100 * value) / cap + '%')
    el.lastElementChild.textContent = value + '/' + cap
    el.setAttribute('aria-label', label + ' ' + value + '/' + cap)
  }
  let state,
    ghost,
    stamp = 0,
    hold,
    pending,
    eye,
    clouds = [],
    released = -Infinity
  function clock(now = performance.now()) {
    return state.elapsed + (state.paused ? 0 : Math.max(0, now - stamp))
  }
  function cancel() {
    if (!hold) return
    hold.button.classList.remove('primed')
    hold = null
    effects.preview(null)
    hint.hidden = true
  }
  function usable() {
    return state && !ghost && !state.paused && hero.hp > 0 && playing()
  }
  function begin(key, pointerId) {
    if (!usable() || hold) return
    const { button, kind } = slots[key]
    if (sample()[4]) return toast('下车后才能投掷')
    if (!state[kind]) return toast(names[kind] + '已用完 · R 拾取补充')
    if (pending || (state.throwSeq && clock() - state.throwAt < throwCooldown))
      return toast('稍等一下再投掷')
    const now = performance.now()
    hold = { key, button, kind, since: now, pointerId }
    button.classList.add('primed')
    aim(now)
  }
  function aim(now) {
    const pose = sample()
    const power = Math.min(1, Math.max(0, (now - hold.since - 140) / 1060))
    if (hold.power === power && [0, 1, 2, 5].every((i) => hold.pose[i] === pose[i])) return power
    hold.power = power
    hold.pose = pose
    const path = trajectory(pose, hold.kind, power, ground)
    hold.button.style.setProperty('--power', Math.round(power * 100) + '%')
    effects.preview(path)
    const short = path.kind === 'frag' && path.distance <= blastRadius
    hint.hidden = false
    hint.textContent =
      names[path.kind] +
      ' · ' +
      path.distance.toFixed(1) +
      ' m · ' +
      (short ? '小心自伤 · ' : '') +
      (hold.pointerId == null ? '松开投掷 / Esc 取消' : '松开投掷 / 滑出取消')
    hint.style.color = short ? '#ffad85' : ''
    return power
  }
  function release(key, pointerId) {
    if (!hold || hold.key !== key || hold.pointerId !== pointerId) return
    const pose = sample()
    if (!usable() || pose[4]) return cancel()
    const now = performance.now()
    released = now
    pending = {
      kind: hold.kind,
      seq: state.throwSeq + 1,
      power: aim(now),
      yaw: pose[2],
      until: now + 2200,
    }
    cancel()
    wake(true)
  }
  for (const [key, { button }] of Object.entries(slots)) {
    button.onpointerdown = (e) => {
      if (e.button !== 0) return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      begin(key, e.pointerId)
    }
    button.onpointerup = (e) => {
      if (hold?.pointerId !== e.pointerId) return
      if (button.contains(document.elementFromPoint(e.clientX, e.clientY))) release(key, e.pointerId)
      else cancel()
    }
    button.onpointercancel = button.onlostpointercapture = (e) => {
      if (hold?.pointerId === e.pointerId) cancel()
    }
    button.oncontextmenu = (e) => e.preventDefault()
    button.onclick = (e) => {
      if (e.detail === 0) {
        begin(key)
        release(key)
      }
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancel()
  })
  return {
    begin,
    release,
    cancel,
    get aiming() {
      return hold?.kind
    },
    action(seat) {
      if (!state) return null
      const now = performance.now()
      if (seat === undefined && hold)
        return { kind: 'throw', progress: Math.min(0.4, (now - hold.since) / 500) }
      const event =
        seat === undefined
          ? null
          : state.throws.find((e) => e.id.startsWith('t' + seat + '_') && clock(now) - e.at < 500)
      const elapsed = seat === undefined ? now - released : event ? clock(now) - event.at : Infinity
      return elapsed < 500 ? { kind: 'throw', progress: 0.4 + (0.6 * Math.max(0, elapsed)) / 500 } : null
    },
    meters(hud, text, gear) {
      if (hud.firstChild !== line) hud.replaceChildren(line, meters)
      if (line.textContent !== text) line.textContent = text
      bar(0, hero.hp, hero.maxHp, '生命')
      bar(1, hero.armor, capacity.armor, '护甲')
      if (meters.lastChild.textContent !== gear) meters.lastChild.textContent = gear
    },
    reset() {
      cancel()
      effects.reset()
      state = pending = eye = null
      released = -Infinity
      clouds = []
      veil.hidden = warning.hidden = true
    },
    update(m, spectating, oneWay) {
      if (!spectating && state && !ghost) {
        const loss = state.health - m.health,
          shield = state.armor - m.armor
        if (shield > 0)
          toast((m.armor ? '护甲吸收 ' + shield : '护甲破碎') + (loss > 0 ? ' · 生命 −' + loss : ''))
        else if (loss > 0 && m.wounds === state.wounds && !m.exposure) toast('受伤 · 生命 −' + loss)
      }
      // Project the round clock by the bounded one-way estimate. Keep it
      // monotonic across jitter, but snap back to the host's pause instant.
      const now = performance.now()
      const last = state && !state.paused ? clock(now) : 0
      stamp = m.paused ? now : now - Math.min(180, Math.max(oneWay, last - m.elapsed))
      state = m
      ghost = spectating
      if (m.paused || ghost || sample()[4]) {
        cancel()
        pending = null
      }
      if (pending && (m.throwSeq >= pending.seq || stamp > pending.until)) pending = null
      if (ghost) return
      for (const { button, kind } of Object.values(slots)) {
        const count = '×' + m[kind]
        const b = button.querySelector('b')
        if (b.textContent !== count) b.textContent = count
        button.disabled = !m[kind] || !!sample()[4]
      }
    },
    message() {
      if (!state || ghost || state.paused) return {}
      const pose = sample()
      const cover = state.throws
        .filter((e) => e.kind === 'frag' && behindCover(e, pose, ground))
        .map((e) => e.id)
      const msg = cover.length ? { cover } : {}
      if (pending && !pose[4] && pending.until > performance.now()) {
        const { seq, kind, yaw, power } = pending
        const { distance, fromY, y } = trajectory(
          [pose[0], pose[1], yaw, 0, 0, pose[5] || 0],
          kind,
          power,
          ground,
        )
        msg.throw = { kind, seq, yaw, distance, fromY, y }
      }
      return msg
    },
    obscured(target) {
      return clouds.some(({ e, size }) => inSmoke(eye, target, e, size))
    },
    draw(now) {
      if (!state) return
      if (hold) {
        if (!usable() || sample()[4]) cancel()
        else aim(now)
      }
      const ms = clock(now)
      const pose = sample()
      const [x, z, , , ride, level = 0] = pose
      eye = { x, z, y: ride ? ground.roadHeight(x, z, !!pose[10]) : ground.floorAt(x, z, level) }
      clouds = []
      let alert = '',
        soonest = Infinity,
        haze = 0
      for (const e of state.throws) {
        const d = Math.hypot(e.x - x, e.z - z)
        const dt = e.at + fuse - ms
        if (e.kind === 'smoke') {
          const size = cloudSize(e, ms)
          if (size <= 0) continue
          clouds.push({ e, size })
          if (inSmoke(eye, eye, e, size)) haze = Math.max(haze, size)
        } else if (
          !ghost &&
          dt > 0 &&
          dt < soonest &&
          d < blastRadius + 3 &&
          Math.abs(e.y - eye.y) < 2.4
        ) {
          soonest = dt
          alert =
            '⚠ 手雷 ' +
            Math.ceil(d) +
            ' m · ' +
            (Math.ceil(dt / 100) / 10).toFixed(1) +
            ' 秒' +
            (d <= blastRadius ? (behindCover(e, pose, ground) ? ' · 已有遮挡' : ' · 快躲开') : '')
        }
      }
      effects.draw(state.throws, ms, eye)
      veil.hidden = haze === 0
      if (haze) veil.style.opacity = String(haze)
      warning.hidden = !alert
      if (alert) warning.textContent = alert
    },
  }
}
