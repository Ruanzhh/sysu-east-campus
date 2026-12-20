import { $ } from './engine.js'
import { stationModel } from './airModels.js'
import { atStation, captureMs, stationRadius, reconTarget } from './battleRules.js'

const info = {
  recon: { name: '侦察站', glyph: '侦', color: '#69f2da', reward: '多看一圈 · 烟雾弹 +1' },
  aid: { name: '补给站', glyph: '补', color: '#ffc16b', reward: '满甲 · 医疗包 +1 · 手雷 +1' },
}
const seconds = (ms) => Math.max(0, Math.ceil(ms / 1000)) + ' 秒'
const done = (site, m) => m.elapsed >= site.end || m.stations[site.key]?.won
const alarm = (s) => s?.contested || (s?.since != null && !s.mine)
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)
const red = '#ff7969'
const intel = '#db9cff'

function status(site, ms, s) {
  if (s?.won) return s.mine ? '已占领' : '已被夺取'
  if (ms >= site.end) return '已关闭'
  if (ms < site.start) return seconds(site.start - ms) + '后开放'
  if (s?.contested) return '争夺中'
  if (s?.since != null)
    return (s.mine ? '占领中' : '敌方占领中') + ' ' + seconds(captureMs - ms + s.since)
  if (ms + captureMs >= site.end) return '即将关闭'
  return '剩 ' + seconds(site.end - ms)
}

export function stationView(group, ground, select) {
  const panel = $('stationPanel'),
    list = $('stationList'),
    legend = $('intelKey')
  const models = {}
  let plan,
    match,
    buttons = [],
    notice,
    alertAt
  function reset() {
    for (const model of Object.values(models)) model.visible = false
    panel.hidden = legend.hidden = true
    plan = match = notice = null
    alertAt = -Infinity
  }
  function setup(route) {
    plan = route
    list.replaceChildren()
    buttons = plan.stations.map((site) => {
      const { key, place } = site
      const { glyph, color, name, reward } = info[key]
      if (!models[key]) {
        const model = stationModel(key === 'recon', stationRadius, color, glyph)
        group.add(model)
        models[key] = model
      }
      const model = models[key]
      model.position.set(site.x, ground.floorAt(site.x, site.z, 0), site.z)
      model.visible = false
      const button = document.createElement('button')
      button.dataset.station = key
      button.style.setProperty('--site', color)
      button.innerHTML =
        '<b>' +
        glyph +
        '</b><strong>' +
        name +
        ' · ' +
        place +
        '</strong><span></span><small>' +
        reward +
        '</small>'
      button.onclick = () => select({ ...site, name })
      list.append(button)
      return button
    })
    $('stationTip').textContent =
      '徒步独占 ' + captureMs / 1000 + ' 秒，站点全图亮起。离圈、起跳或敌人进圈会重置进度。'
  }
  function update(route, m, airborne, ghost, guide) {
    if (!m.stations || ghost) {
      if (plan) reset()
      return
    }
    if (plan !== route) setup(route)
    const last = match
    match = m
    const forecast = reconTarget(plan, m)
    legend.hidden = !forecast
    if (forecast && (m.stage !== last?.stage || !last?.stations.recon?.won))
      legend.textContent = '侦察情报 · 紫色点线为第 ' + (m.stage + 1) + ' 圈'
    panel.hidden = plan.stations.every((site) => done(site, m))
    for (const [i, site] of plan.stations.entries()) {
      const key = site.key,
        s = m.stations[key],
        b = buttons[i],
        old = last?.stations[key]
      const closed = done(site, m)
      b.disabled = !!(airborne || closed || m.paused)
      b.setAttribute('aria-pressed', guide?.key === key)
      b.dataset.state = closed ? 'done' : alarm(s) ? 'alarm' : m.elapsed >= site.start ? 'open' : 'wait'
      const time = b.querySelector('span')
      const text = status(site, m.elapsed, s)
      if (time.textContent !== text) time.textContent = text
      if (!last || airborne || m.paused) continue
      const { name, color, reward } = info[key]
      if (notice?.alarm === key && !alarm(s)) notice = null
      if (s?.won && !old?.won)
        notice = {
          text: s.mine ? name + ' · ' + reward : name + '已被夺取',
          color,
          until: m.elapsed + 4200,
        }
      else if (alarm(s) && !alarm(old) && m.elapsed - alertAt > 5000) {
        alertAt = m.elapsed
        notice = {
          alarm: key,
          text: site.place + ' · ' + name + (s.contested ? '争夺中' : '有人占领'),
          color: red,
          until: m.elapsed + 3300,
        }
      } else if (!closed && m.elapsed >= site.start && last.elapsed < site.start)
        notice = { text: name + '开放 · ' + site.place + '　查看地图', color, until: m.elapsed + 3800 }
    }
  }
  function guideChanged(guide) {
    for (const button of buttons)
      button.setAttribute('aria-pressed', guide?.key === button.dataset.station)
  }
  function nearest(p, range) {
    if (!plan) return
    let found
    for (const site of plan.stations) {
      const d = distance(p, site)
      if (!done(site, match) && d < range) {
        found = site
        range = d
      }
    }
    if (found) return { ...found, name: info[found.key].name }
  }
  function draw(ms, pose, airborne) {
    if (!plan) return
    let signal = notice?.until > ms ? notice : null
    for (const site of plan.stations) {
      const { key } = site,
        s = match.stations[key],
        model = models[key]
      const d = Math.hypot(site.x - pose[0], site.z - pose[1])
      model.visible = !done(site, match) && (airborne || d < 230)
      if (!model.visible) continue
      model.userData.animate(ms, d, ms >= site.start, s?.since != null || s?.contested, alarm(s))
      if (airborne || d > stationRadius + 4 || pose[5]) continue
      const { name, color } = info[key]
      if (ms < site.start) signal = { text: name + ' · ' + seconds(site.start - ms) + '后开放', color }
      else if (ms >= site.end) continue
      else if (pose[4]) signal = { text: name + ' · 下车后可占领', color }
      else if (!atStation(pose, site)) signal = { text: name + ' · 进入光圈并留在地面', color }
      else if (s?.contested) signal = { text: name + ' · 有敌人在圈内，进度已重置', color: red }
      else if (s?.mine) {
        const left = Math.max(0, s.since + captureMs - ms)
        signal = {
          text: name + ' · 占领中 ' + (left / 1000).toFixed(1) + ' 秒 · 全图可见',
          color,
          progress: 1 - left / captureMs,
        }
      } else if (ms + captureMs >= site.end) signal = { text: name + ' · 即将关闭', color }
      else signal = { text: name + ' · 留在圈内 ' + captureMs / 1000 + ' 秒', color }
    }
    return signal
  }
  function mark(c, s, full, here, guide) {
    if (!plan) return
    const ring = reconTarget(plan, match)
    if (ring) {
      c.save()
      c.beginPath()
      c.arc(ring.x, ring.z, ring.radius, 0, 2 * Math.PI)
      c.setLineDash([5 / s, 8 / s])
      c.lineCap = 'round'
      c.lineWidth = 8 / s
      c.strokeStyle = '#371444b5'
      c.stroke()
      c.lineWidth = 4 / s
      c.strokeStyle = intel
      c.stroke()
      c.restore()
    }
    for (const site of plan.stations) {
      if (done(site, match)) continue
      const { key } = site,
        st = match.stations[key]
      const { color, glyph } = info[key]
      const busy = st?.since != null || st?.contested
      const tracked = guide?.key === key
      const d = distance(site, here) * s
      if (!full && d > 165 && !busy && !tracked) continue
      const f = full ? 1 : Math.min(1, 150 / Math.max(1, d))
      c.save()
      // The local player is painted last. Keep the alarm visible around
      // their arrow when it would otherwise cover the station completely.
      if (busy && d < 36) {
        c.beginPath()
        c.arc(here.x, here.z, (full ? 39 : 34) / s, 0, Math.PI * 2)
        c.strokeStyle = alarm(st) ? red : color
        c.lineWidth = 7 / s
        c.stroke()
        c.restore()
        continue
      }
      c.translate(here.x + (site.x - here.x) * f, here.z + (site.z - here.z) * f)
      const mat = c.getTransform()
      c.rotate(-Math.atan2(mat.b, mat.a))
      c.scale(1 / s, 1 / s)
      const r = full ? 20 : 16
      if (busy || tracked) {
        c.beginPath()
        c.arc(0, 0, r + 9, 0, Math.PI * 2)
        c.lineWidth = tracked ? 4 : 6
        c.strokeStyle = alarm(st) ? red : tracked ? '#ffe171' : color
        c.stroke()
      }
      c.rotate(Math.PI / 4)
      c.beginPath()
      c.roundRect(-0.86 * r, -0.86 * r, 1.72 * r, 1.72 * r, 4)
      c.fillStyle = alarm(st) ? red : match.elapsed < site.start ? '#193443' : color
      c.fill()
      c.strokeStyle = match.elapsed < site.start ? color : '#0c2733'
      c.lineWidth = 3
      c.stroke()
      c.rotate(-Math.PI / 4)
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillStyle = match.elapsed < site.start ? color : '#0c2733'
      c.font = 'bold ' + Math.round(r * 1.2) + 'px sans-serif'
      c.fillText(glyph, 0, 1)
      c.restore()
    }
  }
  reset()
  return { update, reset, draw, mark, nearest, guideChanged }
}
