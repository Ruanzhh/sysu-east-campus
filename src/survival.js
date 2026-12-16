import { drops } from './drops.js'
import { names, zonePeriod, zoneDamage } from './supplies.js'
import { $, T, scene } from './engine.js'

export function survival({
  bike,
  ground,
  hero,
  sample,
  spectral,
  enter,
  leave,
  enabled,
  enable,
  wake,
  toast,
  canEnter,
}) {
  const loot = drops({ bike, ground, sample, wake, toast })
  const join = $('joinMatch'),
    start = $('startMatch'),
    info = $('matchInfo'),
    hud = $('matchHud')
  const panel = $('roomPause'),
    control = $('pauseMatch'),
    resume = $('resumeMatch')
  let host = false,
    paused = false,
    command
  function togglePause() {
    if (!host) return toast('比赛由房主暂停')
    command = !paused
    wake()
  }
  control.onclick = resume.onclick = togglePause
  let signed = false,
    request = false,
    round = 0,
    out = false,
    ghost = false,
    declined = false,
    watch = 0,
    alive = [],
    nextRadius = 0,
    radius = 0
  const wall = new T.Mesh(
    new T.CylinderGeometry(1, 1, 45, 128, 1, true),
    new T.MeshBasicMaterial({
      color: 0x49e5ed,
      transparent: true,
      opacity: 0.26,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  wall.position.set(0, 14, -90)
  wall.visible = false
  scene.add(wall)
  join.onclick = () => {
    if (round) {
      out = true
      wake()
      return
    }
    if (!signed && !canEnter()) return toast('请先结束计时赛或剧场')
    signed = !signed
    if (signed) enable()
    join.textContent = signed ? '取消报名' : '报名大逃杀'
    wake()
  }
  start.onclick = () => {
    request = true
    start.disabled = true
    wake()
  }
  hud.onclick = () => {
    if (ghost) watch++
  }
  function reset() {
    const was = round
    round = watch = 0
    signed = request = out = ghost = declined = wall.visible = false
    command = undefined
    host = paused = false
    panel.hidden = control.hidden = true
    loot.reset()
    hud.hidden = true
    join.textContent = '报名大逃杀'
    if (was) {
      spectral(false)
      leave()
    }
  }
  return {
    loot,
    togglePause,
    get paused() {
      return paused
    },
    get active() {
      return !!round && !declined
    },
    get ghost() {
      return ghost
    },
    get signed() {
      return signed
    },
    get watching() {
      return ghost && alive[watch % alive.length]
    },
    reset,
    withdraw() {
      signed = false
      if (round) out = true
      else join.textContent = '报名大逃杀'
    },
    message() {
      const pause = command
      command = undefined
      const start = request
      request = false
      if (round && (!enabled() || hero.hp <= 0)) out = true
      return {
        round,
        pause,
        ...(round && !ghost ? { ...loot.message(), wounds: hero.wounds } : {}),
        ready: signed && enabled() && canEnter(),
        start,
        out,
      }
    },
    update({ players, self, match: m }) {
      const me = players.find((p) => p.id === self)
      const n = players.filter((p) => p.ready).length
      const winnerName = players.find((p) => p.id === m.winner)?.name
      if (round && round !== m.round) {
        reset()
        toast(winnerName ? '本局胜者 · ' + winnerName : '本局结束')
      }
      if (me.playing && !round) {
        round = m.round
        declined = out = !signed || !enabled() || !canEnter()
        signed = false
        if (!out) enter(m.spawn)
        else {
          wake()
          return
        }
        wake()
      }
      alive = players.filter((p) => p.playing && !p.ghost)
      start.hidden = !me.host || !!m.round
      start.disabled = !me.ready || n < 2
      join.hidden = !!m.round && (!round || me.ghost)
      join.textContent = round ? '退出本局并观战' : signed ? '取消报名' : '报名大逃杀'
      info.textContent = m.round
        ? '大逃杀进行中 · 存活 ' + alive.length
        : (winnerName ? '上局胜者 · ' + winnerName + '　' : '') +
          '已报名 ' +
          n +
          ' / 6 · 至少两人，含房主。报名将开启对战。'
      host = me.host
      control.hidden = !round || !host || declined
      paused = !!(round && !declined && m.paused)
      panel.hidden = !paused
      resume.hidden = !host
      control.textContent = paused ? '继续比赛' : '暂停比赛'
      if (!round || declined || (out && !me.ghost)) return
      if (me.ghost && !ghost) {
        loot.reset()
        ghost = true
        spectral(true)
        toast('已淘汰 · 幽灵观战')
      }
      if (!ghost) {
        hero.hp = Math.max(0, m.health - Math.max(0, hero.wounds - m.wounds))
        loot.update(m)
      }
      nextRadius = m.nextRadius
      radius = m.radius
      wall.visible = radius > 0
      wall.scale.set(radius, 1, radius)
      const [x, z] = sample(),
        d = Math.hypot(x, z + 90)
      const closed = m.phase === 'closed'
      const danger = closed || d > radius
      hud.hidden = false
      hud.disabled = !ghost
      hud.style.background = danger && !ghost ? '#912e35ed' : '#073e43ed'
      const timer = closed
        ? '决赛圈已关闭'
        : '第' +
          m.stage +
          '圈 · ' +
          Math.ceil(m.remaining / 1000) +
          (m.phase === 'wait' ? '秒后缩圈' : '秒后缩至') +
          (m.phase === 'shrink' ? nextRadius + 'm' : '')
      hud.textContent = ghost
        ? '幽灵观战 · ' + (alive[watch % alive.length]?.name || '') + ' · 点击切换'
        : '存活 ' +
          alive.length +
          ' · ' +
          timer +
          ' · ' +
          (closed
            ? '全图扣血'
            : danger
              ? '距安全区 ' + Math.ceil(d - radius) + 'm'
              : nextRadius > 0 && d > nextRadius
                ? '需转移'
                : '安全') +
          (danger ? ' · ' + Math.ceil((zonePeriod - m.exposure) / 1000) + 's 后扣 ' + zoneDamage : '') +
          ' · ' +
          hero.hp +
          '/100 · ' +
          names[m.gear]
    },
    mark(c, s, full) {
      if (!round || declined) return
      const [x, z] = sample(),
        d = Math.hypot(x, z + 90)
      c.save()
      loot.mark(c, s, full)
      c.strokeStyle = '#33ffff'
      c.lineWidth = 4 / s
      c.beginPath()
      c.arc(0, -90, radius, 0, Math.PI * 2)
      c.stroke()
      if (nextRadius > 0) {
        c.save()
        c.strokeStyle = '#fff'
        c.lineWidth = 3 / s
        c.setLineDash([10 / s, 6 / s])
        c.beginPath()
        c.arc(0, -90, nextRadius, 0, Math.PI * 2)
        c.stroke()
        c.restore()
      }
      if (!full && d > 10 && radius > 0) {
        const k = Math.min(1, 108 / d)
        c.beginPath()
        c.moveTo(x, z)
        c.lineTo(x * (1 - k), z - (z + 90) * k)
        c.stroke()
      }
      c.restore()
    },
  }
}
