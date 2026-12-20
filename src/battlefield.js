import { stationView } from './stations.js'
import { gunSound } from './attackFx.js'
import { T, $, scene, cam, clamp } from './engine.js'
import { gun } from './arsenal.js'
import { sideSpeed } from './battleControls.js'
import { kindAt } from './supplies.js'
import {
  autoExit,
  glideMs,
  routeForBattle,
  battleFrame,
  stationRadius,
  cargoTime,
  cargoFall,
  airplane,
  descent,
  landingPoint,
} from './battleRules.js'
import { transportModel, crateModel, chuteModel, signalSmoke, rise } from './airModels.js'

const tau = Math.PI * 2
const bearing = (x, z) => Math.atan2(x, z)
const direction = (h) => Math.round(180 - (h * 180) / Math.PI + 360) % 360
const compassNames = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)
function point(c, p, s, r, color, text) {
  c.save()
  c.translate(p.x, p.z)
  c.scale(1 / s, 1 / s)
  c.fillStyle = color
  c.strokeStyle = '#0c2733'
  c.lineWidth = 3
  c.beginPath()
  c.arc(0, 0, r, 0, tau)
  c.fill()
  c.stroke()
  if (text) {
    c.fillStyle = '#0c2733'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold ' + Math.round(1.3 * r) + 'px sans-serif'
    c.fillText(text, 0, 1)
  }
  c.restore()
}
function line(c, p, q, color, s, w = 4) {
  c.lineWidth = w / s
  c.strokeStyle = color
  c.beginPath()
  c.moveTo(p.x, p.z)
  c.lineTo(q.x, q.z)
  c.stroke()
}
const markerColor = '#ffe171'
const clockText = (n) => (Math.max(0, n) / 1000).toFixed(1) + ' s'
export function battlefield({ ground, sample, toast, wake, refreshMap, land, audio }) {
  const card = $('flightCard'),
    approach = $('approach'),
    jump = $('bail')
  const head = $('battleCompass'),
    compass = head.firstElementChild.getContext('2d')
  const note = $('battleSignal'),
    nav = $('battleBearing'),
    arc = $('damageArc')
  const group = new T.Group()
  group.visible = false
  scene.add(group)
  const focusButton = $('mapFocus')
  let focused = true
  focusButton.onclick = () => {
    focused = !focused
    focusButton.textContent = focused ? '查看全校' : '放大战区'
    refreshMap()
  }
  function track(p) {
    setGuide(guide?.key === p.key ? null : p)
  }
  const stations = stationView(group, ground, track)
  let plane, crate, parachute, plume
  const canopies = new Map()
  const spots = $('landingSites')
  const footsteps = new Map()
  let nextStep = 0
  let plan,
    state,
    me,
    stamp = 0,
    airborne = false,
    selected = 0,
    commit = false,
    guide,
    warning = 0,
    threat,
    ping,
    shot,
    seenCargo = false,
    roster = []
  const elapsed = (now = performance.now()) =>
    state.elapsed + (state.paused ? 0 : clamp(now - stamp, 0, 350))
  const waiting = () => airborne && me.flight && me.flight[1] === autoExit && state.elapsed < autoExit
  const intelButton = $('dropIntel')
  intelButton.onclick = () => $('mapBtn').click()
  function refreshLanding() {
    const choose = waiting()
    const at = me.flight?.[1] ?? autoExit
    const point = plan.sites[selected]
    for (const [i, b] of [...spots.children].entries()) {
      b.setAttribute('aria-pressed', i === selected)
      b.disabled = !choose || commit
      b.hidden = !choose && i !== selected
    }
    approach.textContent =
      plan.name +
      ' · ' +
      (choose
        ? '选择落点　' + Math.ceil((autoExit - state.elapsed) / 1000) + ' 秒后自动跳伞'
        : '正在滑翔　' + clockText(at + glideMs - state.elapsed))
    $('mapZone').textContent = choose
      ? '落点 · ' + point.name + '　' + Math.ceil((autoExit - state.elapsed) / 1000) + ' 秒后跳伞'
      : '滑翔至' + point.name
    intelButton.hidden = !state.stations
    if (state.stations) {
      const [recon, aid] = plan.stations
      intelButton.textContent =
        '落点距侦察站 ' +
        Math.round(distance(point, recon)) +
        ' m　·　补给站 ' +
        Math.round(distance(point, aid)) +
        ' m　查看战区 ›'
    }
    jump.hidden = !choose
    jump.disabled = commit
    jump.textContent = commit
      ? '正在离机…'
      : '跳伞至' + point.name + (matchMedia('(pointer:coarse)').matches ? '' : '　[空格]')
  }
  function select(i) {
    if (!waiting() || commit || state.paused) return
    selected = i
    refreshLanding()
    refreshMap()
    wake(true)
  }
  jump.onclick = () => {
    if (!waiting() || commit || state.paused) return
    commit = true
    refreshLanding()
    wake(true)
  }
  function setGuide(p) {
    guide = p
    stations.guideChanged(p)
    $('clearPin').hidden = !guide
    $('pinText').textContent = guide
      ? '已标记 · ' + guide.name + '，金色方向标指向目标。'
      : '点图标记目的地，再点取消。看地图时比赛继续。'
    refreshMap()
  }
  $('clearPin').onclick = () => setGuide(null)
  $('cargoPin').onclick = () => {
    if (plan) setGuide({ ...plan.box, name: '战术空投', cargo: true })
  }
  function setup(m) {
    if (!m.tactical) return
    plan = routeForBattle(m.round)
    if (!plane) {
      plane = transportModel()
      crate = crateModel()
      parachute = chuteModel()
      plume = signalSmoke()
      group.add(plane, crate, parachute, plume)
    }
    group.visible = true
    selected = m.spawn
    spots.replaceChildren()
    for (const [i, p] of plan.sites.entries()) {
      const b = document.createElement('button')
      const w = gun(kindAt(p.id, m.round, true))
      b.innerHTML =
        '<b>' +
        (i + 1) +
        '　' +
        p.name +
        '</b><span>' +
        w.family +
        (i === 1 ? ' · 空投区' : '') +
        '</span>'
      b.onclick = () => select(i)
      spots.append(b)
    }
  }
  function reset() {
    group.visible = false
    stations.reset()
    focusButton.hidden = true
    focusButton.textContent = '查看全校'
    focused = true
    state = plan = me = guide = threat = ping = shot = null
    roster = []
    seenCargo = commit = airborne = false
    warning = nextStep = 0
    footsteps.clear()
    document.body.classList.remove('inFlight')
    head.hidden = nav.hidden = card.hidden = note.hidden = arc.hidden = true
    $('cargoPin').hidden = $('clearPin').hidden = true
    $('pinText').textContent = '点图标记目的地，再点取消。看地图时比赛继续。'
  }
  function update(m, player, players) {
    const started = !state
    if (started) setup(m)
    const previous = airborne
    const last = state
    me = player
    roster = players
    stamp = performance.now()
    state = m
    airborne = !!(plan && me.flight && !me.ghost)
    card.hidden = !airborne
    document.body.classList.toggle('inFlight', airborne)
    if (airborne) {
      $('lootMap').hidden = false
      $('pinText').textContent = '点选编号落点，关图后按空格或点击跳伞。'
      if (!waiting()) selected = me.flight[0]
      refreshLanding()
    } else if (plan && (previous || started) && !me.ghost) {
      $('pinText').textContent = '点图标记目的地，再点取消。看地图时比赛继续。'
      land(landingPoint(plan, m.spawn, me.seat))
      toast('已抵达' + plan.sites[m.spawn].name + ' · R 拾取武器')
      wake(true)
    }
    head.hidden = airborne || me.ghost
    focusButton.hidden = !m.stations || me.ghost
    if (guide?.key && (m.stations?.[guide.key]?.won || m.elapsed >= guide.end)) setGuide(null)
    stations.update(plan, m, airborne, me.ghost, guide)
    if (m.paused) return
    if (plan && !me.ghost && !airborne) listen(stamp)
    const announced = plan && !m.cargoTaken && m.elapsed >= cargoTime - cargoFall
    $('cargoPin').hidden = !announced
    const legend =
      m.phase === 'closed'
        ? '决赛圈已关闭'
        : '第 ' +
          m.stage +
          ' 圈 · ' +
          Math.ceil(m.remaining / 1000) +
          ' 秒' +
          (m.phase === 'wait' ? '后收缩' : '后合拢') +
          '　实线为当前圈，虚线为下一圈。'
    if (!airborne && $('mapZone').textContent !== legend) $('mapZone').textContent = legend
    if (announced && !seenCargo) {
      seenCargo = true
      if (m.elapsed < cargoTime) toast('空投接近' + plan.box.name + ' · 地图查看红色标记')
    }
    if (m.cargoTaken && !last?.cargoTaken) {
      if (guide?.cargo) setGuide(null)
      toast('空投已被领取')
    }
    if (
      started ||
      m.phase !== last?.phase ||
      m.stage !== last?.stage ||
      m.cargoTaken !== last?.cargoTaken ||
      m.elapsed - lastMapTime > 450 ||
      lastMapTime > m.elapsed
    ) {
      lastMapTime = m.elapsed
      refreshMap()
    }
  }
  let lastMapTime = 0
  function airPos(user, ms) {
    if (!plan || !user.flight || user.ghost) return
    const [site, exit] = user.flight
    if (ms < exit) return
    const p = descent(plan, site, exit, ms, user.seat)
    const dest = landingPoint(plan, site, user.seat)
    p.y += ground.floorAt(dest.x, dest.z, 0)
    return p
  }
  function airScene(ms, walker, dt) {
    const air = airplane(plan, ms)
    const supply = ms >= cargoTime - cargoFall && !state.cargoTaken
    const delivery = ms >= cargoTime - cargoFall - 3100 && ms < cargoTime - cargoFall + 5500
    plane.visible = ms < autoExit + 1400 || delivery
    if (plane.visible) {
      const p = delivery
        ? {
            x: plan.box.x + (ms - cargoTime + cargoFall) * 0.046,
            z: plan.box.z,
            y: 105,
            yaw: Math.PI / 2,
          }
        : air
      plane.position.set(p.x, p.y, p.z)
      plane.rotation.y = p.yaw
      for (const prop of plane.userData.props) prop.rotation.z = ms * 0.027
    }
    crate.visible = supply
    plume.visible = supply && ms >= cargoTime
    parachute.visible = supply && !plume.visible
    if (supply) {
      const { x, z } = plan.box
      const y = ground.floorAt(x, z, 0) + Math.max(0, (cargoTime - ms) / cargoFall) * 98
      crate.position.set(x, y, z)
      parachute.position.copy(crate.position)
      plume.position.copy(crate.position)
      if (plume.visible) rise(plume, ms - cargoTime)
    }
    for (const canopy of canopies.values()) canopy.visible = false
    if (ms > autoExit + glideMs && !airborne) return
    for (const user of roster) {
      const p = airPos(user, ms)
      if (!p) continue
      if (!canopies.has(user.seat)) {
        const canopy = chuteModel()
        group.add(canopy)
        canopies.set(user.seat, canopy)
      }
      const canopy = canopies.get(user.seat)
      canopy.visible = p.t < 1
      canopy.position.set(p.x, p.y, p.z)
      canopy.rotation.set(0.09 * Math.sin(ms * 0.003), p.yaw, 0.08 * Math.sin(ms * 0.002), 'YXZ')
      canopy.scale.setScalar(clamp(0.18 + p.t * 5, 0.18, 1))
    }
    if (!airborne) return
    const falling = airPos(me, ms)
    walker.p.visible = !!falling
    const p = falling || air
    if (falling) {
      walker.p.position.set(p.x, p.y, p.z)
      walker.p.rotation.y = p.yaw
      for (const [i, s] of walker.sides.entries()) {
        s.arm.rotation.set(-2.57, 0, (i ? 1 : -1) * 0.53)
        s.fore.rotation.set(-0.62, 0, 0)
        s.leg.rotation.x = i ? -0.24 : 0.28
        s.knee.rotation.x = 0.39
      }
    }
    const d = falling ? 10 + 7 * (1 - falling.t) : cam.aspect < 0.85 ? 36 : 25
    const h = p.yaw + (falling ? 0.35 : 0.52)
    cam.position.set(p.x - Math.sin(h) * d, p.y + (falling ? 6 : 17), p.z - Math.cos(h) * d)
    cam.lookAt(p.x, p.y + (falling ? 1.25 : -5.5), p.z)
    cam.updateMatrixWorld()
  }
  // A nearby running player gives away a bearing, never a live marker.
  // Slow, deliberate movement (including aimed side steps) remains quiet.
  function listen(now) {
    if (now < nextStep) return
    const [x, z, yaw] = sample()
    let nearest
    for (const u of roster) {
      if (u.id === me.id || !u.playing || u.flight || u.ghost || !u.pose || u.age > 1500) continue
      const [px, pz, heading, forward, vehicle, level] = u.pose
      let speed = Math.abs(forward)
      if (!vehicle && gun(u.fight?.gear)) {
        const last = footsteps.get(u.id)
        const dt = last && state.elapsed - last.at
        if (!last || dt >= 160) {
          footsteps.set(u.id, { x: px, z: pz, at: state.elapsed })
          if (last && dt <= 900) {
            const across = sideSpeed(px - last.x, pz - last.z, heading, dt / 1000)
            // Small timing variations should not reveal a quiet aimed peek.
            if (Math.abs(across) > 3.3) speed = Math.hypot(speed, across)
          }
        }
      } else footsteps.delete(u.id)
      if (speed < 2.75) continue
      const d = Math.hypot(px - x, pz - z, (level || 0) - (me.pose?.[5] || 0))
      const radius = vehicle ? 50 : Math.min(20, 6 + speed * 1.35)
      const volume = 1 - d / radius
      if (volume <= 0 || volume <= (nearest?.volume ?? 0)) continue
      nearest = { volume, h: bearing(px - x, pz - z), vehicle, rate: speed }
    }
    if (!nearest) return
    const { volume, h, vehicle, rate } = nearest
    nextStep = now + (vehicle ? 450 : clamp(1900 / rate, 235, 510))
    ping = { h, until: now + 650, label: vehicle ? '车声' : '脚步' }
    const ctx = audio?.()
    if (!ctx || ctx.state !== 'running') return
    const tone = ctx.createOscillator(),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner()
    const t = ctx.currentTime,
      duration = vehicle ? 0.36 : 0.102
    pan.pan.value = Math.sin(yaw - h)
    tone.type = vehicle ? 'triangle' : 'sine'
    tone.frequency.setValueAtTime(vehicle ? 100 + rate * 2 : 166, t)
    tone.frequency.exponentialRampToValueAtTime(vehicle ? 90 + rate * 2 : 48, t + duration)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume * 0.105 + 0.008, t + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    tone.connect(gain).connect(pan).connect(ctx.destination)
    tone.start(t)
    tone.stop(t + duration)
  }
  function report(hit, hurt = false) {
    if (!state || me.ghost || airborne || !gun(hit.gear)) return
    const [x, z, yaw] = sample(),
      dx = hit.pose[0] - x,
      dz = hit.pose[1] - z
    const d = Math.hypot(dx, dz)
    const h = bearing(dx, dz)
    if (hurt) {
      warning = performance.now() + 740
      threat = h
      return
    }
    const range = hit.gear === 'smg' ? 64 : hit.gear === 'sniper' ? 170 : 106
    if (d > range) return
    gunSound(audio?.(), hit.gear, Math.sin(yaw - h), Math.max(0.12, 1 - d / range))
    shot = { h, until: performance.now() + 1050 }
  }
  function needle(c, x, y, color) {
    c.fillStyle = color
    c.beginPath()
    c.moveTo(x - 9, y)
    c.lineTo(x + 9, y)
    c.lineTo(x, y + 10)
    c.fill()
  }
  function drawCompass(x, z, h, now) {
    const c = compass
    c.clearRect(0, 0, 660, 100)
    const heading = direction(h)
    c.textAlign = 'center'
    for (let i = -80; i <= 80; i++) {
      const deg = (heading + i + 360) % 360
      if (deg % 5) continue
      const tx = 330 + i * 4
      c.fillStyle = '#ecf7f4'
      c.fillRect(tx - 1, 12, 2, deg % 15 === 0 ? 17 : 9)
      if (deg % 15 === 0 && Math.abs(i) > 11) {
        c.font = deg % 45 ? 'bold 19px sans-serif' : 'bold 24px sans-serif'
        c.fillText(deg % 45 ? String(deg) : compassNames[deg / 45], tx, 56)
      }
    }
    c.fillStyle = '#ffe191'
    c.font = 'bold 29px sans-serif'
    c.fillText(heading + '°', 330, 58)
    needle(c, 330, 1, markerColor)
    const alert = shot?.until > now ? shot : ping
    if (alert?.until > now) {
      const angle = Math.round(((direction(alert.h) - heading + 540) % 360) - 180)
      const xx = 330 + clamp(angle, -67, 67) * 4
      c.fillStyle = alert === shot ? '#ffc184' : '#b9fff5'
      c.font = 'bold 24px sans-serif'
      c.fillText((angle < -67 ? '◀ ' : '') + (alert.label || '枪声') + (angle > 67 ? ' ▶' : ''), xx, 89)
    }
    arc.hidden = warning < now
    if (!arc.hidden) arc.style.transform = 'translate(-50%,-50%) rotate(' + (h - threat) + 'rad)'
    const target = guide
    nav.hidden = !target
    if (target) {
      const heading = bearing(target.x - x, target.z - z)
      const d = Math.ceil(Math.hypot(target.x - x, target.z - z))
      nav.textContent = target.name + ' · ' + direction(heading) + '° · ' + d + ' m'
      if (target.key) nav.hidden = d <= stationRadius
      else if (d < 4 && !target.cargo) setGuide(null)
    }
  }
  function draw(now, walker, view, dt) {
    if (!state) return
    const ms = elapsed(now)
    if (plan) airScene(ms, walker, dt)
    const pose = sample()
    const station = stations.draw(ms, pose, airborne)
    if (airborne || me.ghost) {
      arc.hidden = note.hidden = nav.hidden = true
      return
    }
    const [x, z] = pose
    drawCompass(x, z, view, now)
    const d = Math.hypot(x - (state.nextX ?? 0), z - (state.nextZ ?? -90))
    const delta = Math.ceil(d - state.nextRadius)
    const warning = state.nextRadius > 0 && delta > 0
    let signal = ''
    if (plan && !state.cargoTaken && ms >= cargoTime - cargoFall) {
      const range = Math.round(Math.hypot(x - plan.box.x, z - plan.box.z))
      signal =
        (ms < cargoTime ? '空投 ' + clockText(cargoTime - ms) : '空投已落地') +
        ' · ' +
        plan.box.name +
        ' ' +
        range +
        ' m'
    }
    if (warning) signal = '前往下一圈 · ' + delta + ' m　' + Math.ceil(delta / 5) + ' 秒步程'
    if (station) signal = station.text
    note.classList.toggle('station', !!station)
    note.classList.toggle('capturing', station?.progress != null)
    if (station) note.style.setProperty('--site', station.color)
    if (station?.progress != null) note.style.setProperty('--captured', 100 * station.progress + '%')
    note.hidden = !signal
    if (signal && note.textContent !== signal) note.textContent = signal
  }
  function pin(x, z, scale = 1) {
    if (!state) return
    const p = { x, z, name: '标记点' }
    const site = stations.nearest(p, 16 / scale)
    if (waiting()) {
      let i = 0
      for (let n = 1; n < 3; n++) if (distance(p, plan.sites[n]) < distance(p, plan.sites[i])) i = n
      select(i)
    } else if (airborne) return
    else {
      const box = plan && !state.cargoTaken && state.elapsed >= cargoTime - cargoFall ? plan.box : null
      const cargo = box ? distance(p, box) : Infinity
      if (site && distance(p, site) <= cargo) track(site)
      else if (guide && distance(p, guide) * scale < 16) setGuide(null)
      else if (cargo * scale < 16) $('cargoPin').click()
      else setGuide(p)
    }
  }
  function mark(c, s, full) {
    if (!state) return
    const [x, z] = sample(),
      here = { x, z }
    const m = state
    const from = { x: m.x ?? 0, z: m.z ?? -90 },
      to = { x: m.nextX ?? 0, z: m.nextZ ?? -90 }
    c.save()
    if (full) {
      c.fillStyle = '#24376255'
      c.beginPath()
      c.rect(-3200, -3200, 6400, 6400)
      c.arc(from.x, from.z, m.radius, 0, tau)
      c.fill('evenodd')
    }
    c.strokeStyle = '#33ffff'
    c.lineWidth = 4 / s
    c.beginPath()
    c.arc(from.x, from.z, m.radius, 0, tau)
    c.stroke()
    if (m.nextRadius > 0) {
      c.strokeStyle = 'white'
      c.lineWidth = 3 / s
      c.setLineDash([11 / s, 7 / s])
      c.beginPath()
      c.arc(to.x, to.z, m.nextRadius, 0, tau)
      c.stroke()
      c.setLineDash([])
    }
    if (airborne) {
      const p = plan.sites
      c.beginPath()
      c.moveTo(p[0].x, p[0].z)
      for (let i = 1; i <= 24; i++) {
        const here = airplane(plan, autoExit / 2 - 4800 + i * 400)
        c.lineTo(here.x, here.z)
      }
      c.lineWidth = 5 / s
      c.strokeStyle = markerColor
      c.stroke()
      for (const [i, v] of p.entries())
        point(c, v, s, full ? 23 : 16, i === selected ? markerColor : '#fff', String(i + 1))
      if (!waiting() && full) point(c, plan.sites[selected], s, 23, markerColor, String(selected + 1))
    } else if (!full && m.radius > 0 && distance(here, to) > 10) {
      const k = Math.min(1, 148 / (s * distance(here, to)))
      const end = { x: x + (to.x - x) * k, z: z + (to.z - z) * k }
      line(c, here, end, '#044b56', s, 8)
      line(c, here, end, '#64fbed', s, 4)
      point(c, end, s, 8, '#64fbed')
    }
    if (plan && !m.cargoTaken && m.elapsed >= cargoTime - cargoFall)
      point(c, plan.box, s, full ? 22 : 13, '#ff8056', full ? '投' : '')
    if (guide) {
      const k = full ? 1 : Math.min(1, 161 / Math.max(0.01, s * distance(here, guide)))
      const end = { x: x + (guide.x - x) * k, z: z + (guide.z - z) * k }
      line(c, here, end, '#101f33', s, 8)
      line(c, here, end, markerColor, s, 4)
      if (!guide.key)
        point(c, end, s, full ? 17 : 12, guide.cargo ? '#ff8056' : markerColor, guide.cargo ? '投' : '◆')
    }
    stations.mark(
      c,
      s,
      full,
      airborne ? airPos(me, m.elapsed) || airplane(plan, m.elapsed) : here,
      guide,
    )
    const now = performance.now()
    const alert = shot?.until > now ? shot : ping
    if (!full && alert?.until > now) {
      // A bearing only. Never put a remote player's coordinates on the map.
      c.translate(x, z)
      c.rotate(-alert.h)
      c.strokeStyle = alert === shot ? '#fc773d' : '#faffed'
      c.lineWidth = 12 / s
      c.beginPath()
      c.arc(0, 0, 139 / s, Math.PI * 0.45, Math.PI * 0.55)
      c.stroke()
    }
    c.restore()
  }
  return {
    update,
    reset,
    draw,
    mark,
    report,
    pin,
    frame(player) {
      if (focused && plan && state?.stations && !me.ghost) return battleFrame(plan, state, player, guide)
    },
    gunshot: (kind) => gunSound(audio?.(), kind),
    get tactical() {
      return !!plan
    },
    get airborne() {
      return airborne
    },
    get focus() {
      if (airborne) {
        const t = elapsed()
        return airPos(me, t) || airplane(plan, t)
      }
    },
    remote: (p, now) => state && airPos(p, elapsed(now)),
    key(k) {
      if (k === 'Space') jump.click()
      else if (/^Digit[123]$/.test(k)) select(Number(k.at(-1)) - 1)
      else if (k === 'KeyD' || k === 'ArrowRight') select((selected + 1) % 3)
      else if (k === 'KeyA' || k === 'ArrowLeft') select((selected + 2) % 3)
    },
    message() {
      return waiting() ? { land: selected, jump: commit } : {}
    },
  }
}
