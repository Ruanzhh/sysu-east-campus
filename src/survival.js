import { battlefield } from './battlefield.js'
import { challenge } from './shift/rules.js'
import { pursuit } from './nightRules.js'
import { celebrate } from './victory.js'
import { endingScene } from './nightEnding.js'
import { nightGame } from './night.js'
import { drops } from './drops.js'
import { equipment } from './equipment.js'
import { absorb } from './ordnance.js'
import { names } from './supplies.js'
import { zoneDamage, zonePeriod } from './battleRules.js'
import { $, T, scene } from './engine.js'

export function survival({
  openRoom,
  refreshMap,
  nightScene,
  bike,
  ground,
  hero,
  sample,
  spectral,
  enter,
  land,
  leave,
  wake,
  toast,
  canEnter,
}) {
  const horror = nightGame({
    ...nightScene,
    ground,
    sample,
    hero,
    wake,
    toast,
    invincible: () => unrestricted,
  })
  let dismissed = 0,
    watchingExit = false
  const ending = endingScene((place) => {
    if (place === 'watch') {
      watchingExit = true
    } else {
      dismissed = round
      reset()
      if (place === 'room') openRoom()
    }
    wake()
  })
  const enroll = $('joinNight'),
    launch = $('startNight')
  const admin = $('adminPanel')
  const free = $('adminFree')
  let unrestricted = false
  function setFree(on) {
    if (on === unrestricted) return
    unrestricted = on
    free.setAttribute('aria-pressed', String(on))
    free.textContent = on ? '恢复限制 · 当前无敌' : '解除限制'
    document.body.classList.toggle('nightAdmin', on)
    if (!on) nightScene.releaseVehicle()
  }
  free.onclick = () => {
    if (free.disabled) return
    setFree(!unrestricted)
    wake()
  }
  const skip = $('skipFirst'),
    exitSkip = $('skipToExit')
  $('adminClose').onclick = () => admin.close()
  $('adminOpen').onclick = () => admin.showModal()
  for (const button of [skip, exitSkip])
    button.onclick = () => {
      if (button.disabled) return
      horror.advanceStage(button === exitSkip)
      admin.close()
    }
  const shift = nightScene.shift
  let night = false,
    shifted = false
  const variant = () => (shifted ? 'shift' : night ? 'night' : 'battle')
  const field = battlefield({ ground, sample, wake, toast, refreshMap, land, audio: nightScene.audio })
  const loot = drops({ bike, ground, sample, wake, toast, refreshMap })
  const throws = equipment({
    ground,
    sample,
    wake,
    toast,
    hero,
    playing: nightScene.playing,
    audio: nightScene.audio,
  })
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
    throws.cancel()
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
  let observing = false
  const spectate = document.createElement('button')
  spectate.hidden = true
  $('battleCard').before(spectate)
  spectate.onclick = () => {
    if (observing) reset()
    else if (canEnter()) {
      observing = true
      night = picker.value !== 'battle'
      shifted = picker.value === 'shift'
      signed = true
    } else return toast('请先结束其他活动')
    wake()
  }
  let suggestedMode
  const picker = $('roomMode')
  const difficulty = $('shiftDifficulty')
  difficulty.onchange = () => {
    if (signed && shifted) wake(true)
  }
  function showMode(active = false) {
    const showNight = picker.value !== 'battle'
    const entering = picker.value === 'shift'
    $('shiftChoice').hidden = !entering || active
    $('nightTitle').textContent = entering ? '东校异闻录　·　错层' : '东校异闻录　·　凌晨两点的东校'
    if (!active && !signed)
      $('nightInfo').textContent = entering
        ? '1～6 人 · 20 分钟。分头探索，在零点站换乘。'
        : '1～6 人 · 在凌晨两点的东校调查三处异象。'
    $('modePicker').hidden = $('modeHelp').hidden = active
    $('nightCard').hidden = !showNight
    $('battleChoice').hidden = showNight || active
    $('battleCard').hidden = info.hidden = showNight && !active
  }
  picker.onchange = () => {
    if (!round && signed && picker.value !== variant()) {
      signed = night = shifted = request = false
      wake()
    }
    showMode()
  }
  enroll.onclick = () => {
    if (round) return
    if (!canEnter()) return toast('请先结束其他活动')
    signed = !night || !signed
    night = signed
    shifted = signed && picker.value === 'shift'
    join.textContent = '报名大逃杀'
    enroll.textContent = signed ? '取消逃亡报名' : '报名逃亡'
    wake()
  }
  launch.onclick = () => {
    if (signed && night) {
      request = true
      launch.disabled = true
      wake()
    }
  }
  join.onclick = () => {
    if (round) {
      out = true
      wake()
      return
    }
    if (!signed && !canEnter()) return toast('请先结束计时赛或剧场')
    signed = night || !signed
    night = shifted = false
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
    setFree(false)
    admin.close()
    ending.close()
    watchingExit = false
    observing = false
    spectate.hidden = true
    const was = round
    horror.reset()
    if (shift.online) shift.reset()
    night = shifted = false
    round = watch = 0
    signed = request = out = ghost = declined = wall.visible = false
    command = undefined
    host = paused = false
    panel.hidden = control.hidden = true
    loot.reset()
    field.reset()
    throws.reset()
    hud.hidden = true
    join.textContent = '报名大逃杀'
    if (was) {
      spectral(false)
      leave()
    }
  }
  return {
    loot,
    field,
    throws,
    horror,
    get ending() {
      return ending.open
    },
    get unrestricted() {
      return unrestricted
    },
    setFree,
    get night() {
      return night && !!round && !declined
    },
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
    message() {
      if (observing) return {}
      if (ending.open) return { round, night }
      const pause = command
      command = undefined
      const start = request
      request = false
      if (round && !night && hero.hp <= 0) out = true
      return {
        round,
        night,
        shift: shifted || undefined,
        difficulty: shifted && !round ? Number(difficulty.value) : undefined,
        unrestricted: unrestricted || undefined,
        pause,
        tactical: (start && !night && $('battleMode').value === 'air') || undefined,
        ...(round && !ghost
          ? {
              ...(shifted
                ? { act: shift.command(), voice: shift.voice }
                : night
                  ? horror.message()
                  : field.airborne
                    ? field.message()
                    : { ...loot.message(), ...throws.message() }),
              wounds: hero.wounds,
            }
          : {}),
        ready: signed && canEnter(),
        start,
        out,
      }
    },
    update({ players, self, match: m }, initial = false, oneWay = 0) {
      let me = players.find((p) => p.id === self)
      if (observing && (me.playing || (!round && (!m.round || !canEnter())))) reset()
      const eligible =
        me.name === 'administer' &&
        m.night &&
        !m.night.shift &&
        m.round &&
        me.playing &&
        !me.down &&
        !me.ghost &&
        !observing
      if (!eligible) setFree(false)
      free.disabled = !eligible || m.paused
      const reason =
        !m.night || !m.round
          ? '请先报名并开始异闻录。'
          : m.night.shift
            ? '错层中不可跳关或解除限制。'
            : m.paused
              ? '请先恢复游戏。'
              : !me.playing || me.down || me.ghost
                ? '仅限本局存活玩家使用。'
                : m.night.done === 15
                  ? '撤离通道已开放。'
                  : ''
      exitSkip.disabled = me.name !== 'administer' || !!reason
      skip.disabled = exitSkip.disabled || pursuit(m.night.done).second
      if ($('adminReason').textContent !== reason) $('adminReason').textContent = reason
      spectate.hidden = !m.round || me.playing
      spectate.textContent = observing ? '退出观战' : '进入观战'
      if (observing) me = { ...me, playing: true, ghost: true }
      if (initial && !m.round && me.nightReady) {
        night = signed = true
        shifted = !!me.shiftReady
        if (shifted) difficulty.value = String(me.shiftDifficulty ?? 1)
      }
      if (initial && me.playing && m.night?.shift && canEnter()) {
        night = shifted = signed = true
      }
      const waiting = !me.host && signed ? '已报名，等待房主开局。' : ''
      const n = players.filter((p) => p.ready).length
      const winnerName = players.find((p) => p.id === m.winner)?.name
      // Keep the current view until this player picks a destination. A final
      // escape can finish the room in the very same response as the exit.
      if (
        night &&
        !observing &&
        round &&
        !declined &&
        !out &&
        m.night &&
        (round !== m.round || (me.escaped && !watchingExit))
      ) {
        if (!ending.open) {
          nightScene.release()
          nightScene.closeOverlays()
          horror.desk.close()
          if (horror.guide.open) horror.guide.toggle()
          panel.hidden = true
        }
        if (shift.online) shift.finish(me.escaped, m.night)
        ending.show(me.escaped, m.night.escaped, round === m.round, m.night)
        return
      }
      if (round && round !== m.round) {
        if (!night && winnerName) celebrate(players.find((p) => p.id === m.winner))
        reset()
        toast(m.night ? horror.ending(m.night) : winnerName ? '本局胜者 · ' + winnerName : '本局结束')
      }
      if (me.playing && !round && m.round !== dismissed) {
        round = m.round
        declined = out = !signed || night !== !!m.night || shifted !== !!m.night?.shift || !canEnter()
        signed = false
        if (!out) {
          enter(m.spawn ?? 0, night, me.seat, !!m.tactical)
          if (shifted) shift.begin(m, me, wake)
          else if (night) horror.begin(round, me)
        } else {
          wake()
          return
        }
        wake()
      }
      alive = players.filter((p) => p.playing && !p.ghost)
      enroll.hidden = !!m.round
      enroll.textContent = night && signed ? '取消逃亡报名' : '报名逃亡'
      launch.hidden = !!m.round || !me.host
      launch.disabled = !me.nightReady || !night || shifted !== !!me.shiftReady
      if (m.round) picker.value = m.night?.shift ? 'shift' : m.night ? 'night' : 'battle'
      else if (signed) picker.value = variant()
      else {
        const owner = players.find((p) => p.host)
        const suggestion = owner?.shiftReady
          ? 'shift'
          : owner?.nightReady
            ? 'night'
            : owner?.ready
              ? 'battle'
              : null
        if (
          (initial && (!me.host || suggestion)) ||
          (!me.host && suggestion && suggestion !== suggestedMode)
        )
          picker.value = suggestion || 'battle'
        suggestedMode = suggestion
      }
      difficulty.disabled = !me.host
      if (!me.host) difficulty.value = String(players.find((p) => p.host)?.shiftDifficulty ?? 1)
      showMode(!!m.round)
      const pickingShift = picker.value === 'shift'
      const count = players.filter((p) => p.nightReady && !!p.shiftReady === pickingShift).length
      $('nightInfo').textContent = pickingShift
        ? m.round
          ? '错层 · ' +
            challenge(m.night).name +
            ' · 已登车 ' +
            m.night.escaped +
            ' 人。Tab 查看笔记，房主按 P 暂停。'
          : (night ? waiting : '') +
            count +
            '/6 人报名 · 可单人。20 分钟穿过公教、泵房和筱园，冲出隧道。含黑暗、追逐和突然的声音。'
        : m.round
          ? '已逃出 ' +
            (m.night?.escaped || 0) +
            ' 人 · R 调查或救援，F 手电，C 拍照，Shift 奔跑，M 看地图。护符可挡一次袭击。'
          : (night ? waiting : '') +
            (m.night ? horror.ending(m.night) + ' · ' : '') +
            count +
            '/6 人报名 · 可单人。20 分钟内调查三处异象，找到出口。含血迹、追逐与突发音效。'
      $('battleChoice').hidden = picker.value !== 'battle' || !!m.round || !me.host
      start.hidden = !me.host || !!m.round
      start.disabled = night || !me.ready || n < 2
      join.hidden = !!m.round && (!round || me.ghost)
      join.textContent = round ? '退出本局并观战' : signed && !night ? '取消报名' : '报名大逃杀'
      info.textContent = m.round
        ? (m.night ? '逃亡中 · 存活 ' : '大逃杀进行中 · 存活 ') + alive.length
        : (!night ? waiting : '') +
          (winnerName ? '上局胜者 · ' + winnerName + '　' : '') +
          '已报名 ' +
          n +
          ' / 6 · 至少两人，含房主。'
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
        toast(
          observing ? '正在观战 · 点击切换视角' : me.escaped ? '成功逃出 · 观战' : '已淘汰 · 幽灵观战',
        )
      }
      if (!night) field.update(m, me, players)
      if (!ghost) {
        hero.hp = m.health
        hero.armor = m.armor || 0
        absorb(hero, Math.max(0, hero.wounds - m.wounds))
        if (!night && !field.airborne) loot.update(m)
      }
      if (shifted) {
        hud.hidden = true
        shift.update(
          m,
          me,
          players.filter((p) => p.playing),
        )
        return
      }
      if (night) {
        horror.update(
          m,
          me,
          players.filter((p) => p.playing),
        )
        hud.hidden = false
        hud.disabled = !ghost
        if (ghost)
          hud.textContent =
            (me.escaped ? '已逃出' : '幽灵观战') +
            ' · ' +
            (alive[watch % alive.length]?.name || '') +
            ' · 点击切换'
        return
      }
      if (field.airborne) {
        hud.hidden = true
        wall.visible = false
        return
      }
      throws.update(m, ghost, oneWay)
      nextRadius = m.nextRadius
      radius = m.radius
      wall.visible = radius > 0
      wall.position.set(m.x ?? 0, 14, m.z ?? -90)
      wall.scale.set(radius, 1, radius)
      const [x, z] = sample(),
        d = Math.hypot(x - wall.position.x, z - wall.position.z)
      const nextDistance = Math.hypot(x - (m.nextX ?? 0), z - (m.nextZ ?? -90))
      const closed = m.phase === 'closed'
      const danger = closed || d > radius
      hud.hidden = false
      hud.disabled = !ghost
      hud.style.background = danger && !ghost ? '#912e35ed' : '#073e43ed'
      const untilHit = Math.max(0, zonePeriod - m.exposure)
      const timer = closed
        ? '决赛圈已关闭'
        : '第' +
          m.stage +
          '圈 · ' +
          Math.ceil(m.remaining / 1000) +
          (m.phase === 'wait' ? '秒后缩圈' : '秒后缩至') +
          (m.phase === 'shrink' ? nextRadius + 'm' : '')
      const line = ghost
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
              : nextRadius > 0 && nextDistance > nextRadius
                ? '需转移'
                : '安全') +
          (danger
            ? ' · ' +
              Math.ceil(untilHit / 1000) +
              's 后扣 ' +
              zoneDamage(m.tactical, m.elapsed + untilHit)
            : '') +
          (m.carFuel ? ' · GT 油 ' + Math.ceil(m.carFuel / 1000) + 's' : '') +
          (m.bikeFuel ? ' · 电量 ' + Math.ceil(m.bikeFuel / 1000) + 's' : '')
      if (ghost) hud.textContent = line
      else throws.meters(hud, line, names[m.gear])
    },
    mark(c, s, full) {
      if (!round || declined) return
      if (shifted) return
      if (night) return horror.mark(c, s, full)
      loot.mark(c, s, full)
      field.mark(c, s, full)
    },
  }
}
