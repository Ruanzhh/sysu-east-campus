import { taskAnswer, titles } from './absence/tasks.js'
import { canSummon, currentMemory, taskOptions, sites, phaseName } from './absence/story.js'
import {cinema} from './absence/cinema.js'
import { battlefield } from './battlefield.js'
import { challenge } from './shift/rules.js'
import { pursuit } from './nightRules.js'
import { celebrate } from './victory.js'
import { endingScene, storyEndingId } from './nightEnding.js'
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
    screening: () => films.open || ending.open,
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
  let attempt = 0, decision, wipePlaying = false
  const wipe = document.createElement('dialog')
  wipe.id = 'nightWipe'
  wipe.setAttribute('aria-labelledby', 'wipeTitle')
  wipe.innerHTML = `<small>东校异闻录　 /　 02:00</small>
    <h2 id="wipeTitle">没有人赶上末班车</h2>
    <p></p><footer><button value="retry"></button><button value="ending">退出本局</button></footer>`
  document.body.append(wipe)
  wipe.oncancel = e => e.preventDefault()
  for (const button of wipe.querySelectorAll('button')) button.onclick = () => {
    if (decision || button.disabled) return
    decision = button.value
    wake()
  }
  function playEnding(s, me, finish) {
    const cast = s.cast.slice().sort((a,b) => Number(b.seat === me.seat) - Number(a.seat === me.seat))
    films.play(storyEndingId(s), cast, s.boarded, 0, finish)
  }
  function showWipe(s, me, players) {
    if (wipePlaying) return
    if (!wipe.open) {
      wipePlaying = true
      nightScene.release()
      nightScene.closeOverlays()
      admin.close()
      horror.desk.close()
      if (horror.guide.open) horror.guide.toggle()
      horror.story.reset()
      horror.stopMusic()
      playingScene = null
      playEnding(s, me, () => {
        wipePlaying = false
        showChoices(state, me, roster)
      })
      return
    }
    showChoices(s, me, players)
  }
  function showChoices(s, me, players) {
    const lead = s.wipeLeader === me.seat
    const name = players.find(p => p.seat === s.wipeLeader)?.name || '队长'
    const retry = s.stage === 1 ? '重试第一处任务' : '回到上一个任务点'
    const chapter = phaseName[Math.max(1, s.stage - 1)]
    wipe.querySelector('p').textContent = decision ? '正在同步…'
      : '全队可以' + retry + '（' + chapter + '），恢复全部生命，保留支线物品和装备。' +
        (lead ? '' : '等待 ' + name + ' 选择…')
    wipe.querySelector('footer').hidden = !lead
    wipe.querySelector('button').textContent = retry
    for (const b of wipe.querySelectorAll('button:not(.saveReplay)')) b.disabled = !lead || !!decision
    if (!wipe.open) wipe.showModal()
  }
  const enroll = $('joinNight'),
    launch = $('startNight')
  const admin = $('adminPanel')
  const free = $('adminFree')
  const task = $('adminTask'), applyTask = $('changeTask')
  const answer = $('adminAnswer'), answerText = $('adminAnswerText')
  let taskKey = ''
  function updateAnswer(team, elapsed) {
    answer.hidden = !team
    if (!team) answer.open = false
    const text = team && answer.open ? titles[team.kind] + '\n' + taskAnswer(team, elapsed) : ''
    if (answerText.textContent !== text) answerText.textContent = text
  }
  admin.addEventListener('close', () => updateAnswer(null))
  function updateTaskMenu(state, seed) {
    const key = state ? [seed, state.stage, state.mode, state.team?.kind, state.taskVersion,
      state.spots?.[0]?.name, !!state.queue?.length, !!state.film].join(':') : ''
    if (key === taskKey) return
    taskKey = key
    const options = taskOptions(state)
    task.disabled = applyTask.disabled = !options.length
    if (!options.length) {
      task.replaceChildren(new Option('调查阶段可用'))
      return
    }
    const here = sites(state, seed)[0].name
    task.replaceChildren(...options.map(([id, label]) => {
      const current = state.team ? state.team.kind === id : label === here
      return new Option((current ? '当前 · ' : '') + label, id, false, current)
    }))
  }
  applyTask.onclick = () => {
    if (applyTask.disabled) return
    if (directing) direct('changeTask', task.value)
    else horror.story.changeTask(task.value)
    admin.close()
  }
  const monsterMenu = $('adminMonster'), spawn = $('spawnMonster')
  spawn.onclick = () => {
    if (spawn.disabled) return
    const kind = Number(monsterMenu.value)
    if (directing) {
      const target = watched()
      if (!target) return
      direct('spawn', kind, target.id)
    } else horror.summon(kind)
    admin.close()
  }
  const exposure = [$('outdoorBrightness'), $('indoorBrightness')]
  function updateExposure() {
    for (const slider of exposure)
      $('nightExposure').querySelector('output[for="' + slider.id + '"]').value = slider.value + '%'
    horror.setExposure(exposure[0].valueAsNumber, exposure[1].valueAsNumber)
  }
  function resetExposure() {
    for (const slider of exposure) slider.value = slider.defaultValue
    updateExposure()
  }
  for (const slider of exposure) slider.oninput = updateExposure
  $('resetExposure').onclick = resetExposure
  updateExposure()
  let directing = false, pendingControl, lastControl = 0, lastMove = 0, lastSpawn = 0, state
  const watched = () => ghost && alive[watch % alive.length]
  const grant = (p) => {
    const c = state?.supervision?.[p.seat]
    return c?.id === p.id ? c : undefined
  }
  function direct(op, value, target) {
    if (!directing || paused || !round) return
    if (pendingControl) return toast('上一条指令正在同步')
    if (target && (watched()?.id !== target || watched().down)) return toast('观战对象已变化或倒地，请重新选择')
    lastControl = Math.max(Date.now(), lastControl+1, (state.directAck?.[mySeat.id] || 0)+1)
    pendingControl = {round, seq:lastControl, op, value, target, stage:state.stage, taskVersion:state.taskVersion}
    wake()
  }
  function jumpStage(value) {
    if (directing) direct('jump', value)
    else horror.advanceStage(value === 4, value)
  }
  const films=cinema(admin,()=>roster.filter(p=>!round||p.playing&&p.round===round),jumpStage,()=>{horror.stopMusic();nightScene.release()},nightScene.audio,nightScene.capture)
  let playingScene = null
  let unrestricted = false
  let restrictedRound = null
  function setFree(on) {
    if (!directing) {
      free.setAttribute('aria-pressed', String(on))
      free.textContent = on ? '恢复限制 · 当前无敌' : '解除限制'
    }
    if (on === unrestricted) return
    unrestricted = on
    document.body.classList.toggle('nightAdmin', on)
    if (!on) nightScene.releaseVehicle()
  }
  free.onclick = () => {
    if (free.disabled) return
    if (directing) {
      const target = watched()
      if (target) direct('free', free.getAttribute('aria-pressed') !== 'true', target.id)
      return
    }
    restrictedRound = unrestricted ? round : null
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
      jumpStage(button === exitSkip ? 4 : 2)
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
  let captain = false,
    paused = false,
    command
  function togglePause() {
    if (!captain) return toast('本局由队长暂停')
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
  let picked = false,
    roster = [],
    mySeat
  const picker = $('roomMode')
  const difficulty = $('shiftDifficulty')
  const labels = new Map(Array.from(picker.options, (o) => [o.value, o.textContent]))
  difficulty.onchange = () => {
    if (signed && shifted) wake(true)
  }
  function lobby(me) {
    const selected = picker.value
    const group = roster.filter((p) => p.game === selected)
    const running = group.some((p) => p.playing)
    const lead = group.find((p) => p.captain)
    const mine = !!lead && lead.id === me?.id && !observing
    const count = group.length
    const active = !!round
    const showNight = selected !== 'battle'
    $('nightTitle').textContent =
      selected === 'shift' ? '东校异闻录　·　错层' : '东校异闻录　·　凌晨两点的东校'
    $('modePicker').hidden = $('modeHelp').hidden = active
    $('nightCard').hidden = !showNight
    $('battleCard').hidden = info.hidden = showNight && !active
    for (const o of picker.options) {
      const people = roster.filter((p) => p.game === o.value)
      const line =
        labels.get(o.value) +
        (people.length
          ? ' · ' + people.length + ' 人' + (people.some((p) => p.playing) ? '游戏中' : '候场')
          : '')
      if (o.textContent !== line) o.textContent = line
    }
    const waiting = signed && !mine && lead ? '等待队长 ' + lead.name + ' 开局。' : ''
    const busy = count + ' 人游戏中 · 可观战或切换玩法另开一局。'
    spectate.hidden = !observing && (active || !running)
    spectate.textContent = observing ? '退出观战' : '进入观战'
    enroll.hidden = active || running
    enroll.textContent = night && signed ? '取消逃亡报名' : '报名逃亡'
    launch.hidden = active || running || !mine
    launch.disabled = !signed || !night || !me?.nightReady || shifted !== !!me.shiftReady
    $('shiftChoice').hidden = selected !== 'shift' || active || running
    if (selected === 'shift') {
      difficulty.disabled = !!lead && !mine
      if (lead && !mine) difficulty.value = String(lead.shiftDifficulty ?? 1)
    }
    $('battleChoice').hidden = selected !== 'battle' || active || running || (!!lead && !mine)
    $('battleHelp').hidden = selected !== 'battle' || active || running
    start.hidden = selected !== 'battle' || active || running || !mine
    start.disabled = !signed || night || !me?.ready || count < 2
    join.hidden = active ? !!me?.ghost : running
    join.textContent = active ? '退出本局并观战' : signed && !night ? '取消报名' : '报名大逃杀'
    if (active) return
    $('nightInfo').textContent = running
      ? busy
      : waiting +
        count +
        '/6 人报名 · 可单人。' +
        (selected === 'shift'
          ? '20 分钟穿过公教、泵房和筱园，冲出隧道。含黑暗、追逐和突然的声音。'
          : '20 分钟内调查三处异象，找到出口。含血迹、追逐与突发音效。')
    info.textContent = running ? busy : waiting + '已报名 ' + count + ' / 6 · 至少两人。'
  }
  picker.onchange = () => {
    picked = true
    if (!round && signed && picker.value !== variant()) {
      signed = night = shifted = request = false
    }
    lobby(mySeat)
    wake(true)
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
    wipe.close()
    wipePlaying = false
    attempt = 0
    decision = undefined
    directing = false
    pendingControl = state = undefined
    lastMove = lastSpawn = 0
    document.body.classList.remove('nightDirector')
    restrictedRound = null
    setFree(false)
    admin.close()
    ending.close()
    films.close()
    playingScene = null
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
    captain = paused = false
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
    roomRendered: films.roomRendered,
    get ending() {
      return ending.open||films.open||wipe.open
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
      return watched()
    },
    get directing() {
      return directing
    },
    moveWatched(target, point) {
      direct('move', point, target)
    },
    reset,
    message() {
      if (observing) return { view: variant(), watch: true, direct: pendingControl }
      if (wipePlaying || wipe.open) return { round, night, attempt, decision }
      if (pendingControl && ghost) return {round, night, direct:pendingControl}
      if (ending.open) return { round, night }
      const pause = command
      command = undefined
      const start = request
      request = false
      if (round && !night && hero.hp <= 0) out = true
      return {
        round,
        attempt: attempt || undefined,
        view: !round && !signed ? picker.value : undefined,
        night,
        shift: shifted || undefined,
 story:night&&!shifted||undefined,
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
      const wasPlaying = !!round
      roster = players
      mySeat = players.find((p) => p.id === self)
      let me = mySeat
      const mode = m.night?.shift ? 'shift' : m.night ? 'night' : 'battle'
      if (observing && (me.playing || (!round && !canEnter()))) reset()
      if (observing && !round && (!m.round || variant() !== mode)) {
        if (!players.some((p) => p.playing && p.game === variant())) reset()
        else return
      }
      if (me.name !== 'administer' && exposure.some((slider) => slider.value !== slider.defaultValue))
        resetExposure()
      state = m.night
      if (round && round === m.round && !observing && !out && me.playing && state?.wipeLeader != null) {
        showWipe(state, me, players)
        return
      }
      if (wipePlaying || wipe.open) {
        // The leader may have finished the film before another client.
        if (round !== m.round) {
          dismissed = round
          reset()
          wake()
          return
        }
        if (wipePlaying) films.close()
        wipePlaying = false
        wipe.close()
        decision = undefined
      }
      const eligible = me.name === 'administer' && state && !state.shift && m.round &&
        me.playing && !me.down && !me.ghost && !observing
      directing = !!(me.name === 'administer' && state?.story && m.round &&
        (observing || (me.playing && me.ghost)) && !declined)
      document.body.classList.toggle('nightDirector', directing)
      if (pendingControl) {
        if (!directing || pendingControl.round !== m.round || m.paused) pendingControl = undefined
        else if (state.directAck?.[me.id] >= pendingControl.seq) {
          toast(pendingControl.op === 'move' ? '已发送转移指令' : '管理操作已同步')
          pendingControl = undefined
        } else if (Date.now() - pendingControl.seq > 6000) {
          pendingControl = undefined
          toast('指令未确认，请检查观战对象和游戏状态')
        }
      }
      const mine = me.playing && !me.ghost && !me.down && state?.story && grant(me)
      const wasFree = unrestricted
      setFree(mine?.free ?? (!!eligible && restrictedRound !== m.round))
      if (!eligible && !directing && wasFree !== unrestricted && me.playing && !me.ghost)
        toast(unrestricted ? '管理员已解除你的限制 · 无敌 · M 转移 · V 载具' : '已恢复游戏限制')
      const manage = (eligible || directing) && !m.paused && !pendingControl
      films.enable(manage && state.story && !state.boarded.length)
      if (admin.open)
        updateAnswer((eligible || directing) && state.mode === 'task' ? state.team : null, m.elapsed)
      updateTaskMenu(manage && (directing || !currentMemory(state, me.seat, m.elapsed)) ? state : null, m.round)
      spawn.disabled = monsterMenu.disabled = true
      free.disabled = !manage
      const locked = !!state?.story && state.boarded.length > 0
      const reason =
        !m.night || !m.round
          ? '请先开始或进入异闻录观战。'
          : m.night.shift
            ? '错层中不可跳关或解除限制。'
            : m.paused
              ? '请先恢复游戏。'
              : pendingControl
                ? '管理指令同步中…'
              : locked
                ? '已有玩家上车，不能切换阶段。'
              : !directing && (!me.playing || me.down || me.ghost)
                ? '仅限本局存活玩家使用。'
                : m.night.done === 15
                  ? '撤离通道已开放。'
                  : ''
      exitSkip.disabled = me.name !== 'administer' || !!reason
      skip.disabled = exitSkip.disabled || pursuit(m.night.done).second
      if ($('adminReason').textContent !== reason) $('adminReason').textContent = reason
      if (observing) me = { ...me, playing: true, ghost: true, captain: false }
      if (initial) {
        picked = false
        if ((me.playing || me.ready || me.nightReady) && canEnter()) {
          signed = true
          night = me.game !== 'battle'
          shifted = me.game === 'shift'
          if (shifted) difficulty.value = String(me.shiftDifficulty ?? 1)
        }
      }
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
        (round !== m.round || (me.escaped && !watchingExit&&!m.night.story))
      ) {
        if(m.night.story&&(films.open||ending.open))return
        if (!ending.open) {
          nightScene.release()
          nightScene.closeOverlays()
          horror.desk.close()
          if (horror.guide.open) horror.guide.toggle()
          panel.hidden = true
        }
        if(m.night.story){
 const s=m.night
 horror.story.reset()
 if(s.hidden){ghost=false;spectral(false);hero.hp=100;nightScene.reunion(me.seat)}
 playEnding(s, me, () => ending.show(me.escaped, s.escaped, false, s))
 return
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
          else if (night) horror.begin(round, me,m.night?.story)
        } else {
          wake()
          return
        }
        wake()
      }
      if (round && !observing && !out && m.night?.story) {
        if (state.attempt && state.attempt !== attempt && !me.ghost) {
          attempt = state.attempt
          ghost = false
          spectral(false)
          hero.wounds = m.wounds
          hero.hp = m.health
          horror.reset()
          horror.begin(round, me, true)
          nightScene.restartAt(state.restartPoint || state.spots?.[0], me.seat)
          toast('重新出发 · ' + phaseName[state.stage])
        }
        const clip = m.night.film || currentMemory(m.night, me.seat, m.elapsed)
        if (clip) {
          const time = Math.max(0, (m.elapsed - clip.start) / 1000)
          if (playingScene !== clip.id) {
            playingScene = clip.id
            const cast = m.night.cast.slice().sort((a, b) => Number(b.seat === me.seat) - Number(a.seat === me.seat))
            films.play(clip.id, cast, [], time, () => {}, false, () => horror.story.skip(clip.start), m.round)
          }
          films.sync(time, m.paused)
        } else if (m.night.mode === 'intro') {
          if (playingScene === null) {
            playingScene = 0
            const cast = m.night.cast.slice().sort((a, b) => Number(b.seat === me.seat) - Number(a.seat === me.seat))
            films.play(0, cast, [], m.elapsed / 1000, () => {}, false, () => horror.story.skip(), m.round, !!m.night.cleared)
          }
          films.sync(m.elapsed / 1000, m.paused)
        } else if (playingScene !== null && m.night.mode !== 'intro') {
          films.resumeRoom()
          playingScene = null
        }
      }
      if (round || signed) picker.value = variant()
      else if (!picked) {
        const suggestion = players.find((p) => p.captain && !p.playing)
        if (suggestion) picker.value = suggestion.game
      }
      if (!round && !observing && signed && !me.game && m.refused) {
        const late = players.some((p) => p.playing && p.game === variant())
        signed = request = night = shifted = false
        toast(late ? '这组已开局，可观战或切换玩法' : '请先退出其他比赛或处理约战')
      }
      lobby(me)
      // The room list stays complete. Gameplay, voice, targets and cameras
      // only use the selected round, including when spectating.
      players = players.filter((p) => p.playing && p.round === m.round)
      alive = players.filter((p) => !p.ghost)
      const target = directing && alive[watch % alive.length]
      const subject = directing ? target : me
      const available = manage && subject && !subject.down && canSummon(state, subject.seat, m.elapsed)
      spawn.disabled = monsterMenu.disabled = !available
      const note = available ? '替换该玩家当前的一波怪物，其他玩家可见' : '请在玩家恢复自由行动后刷新'
      if ($('spawnNote').textContent !== note) $('spawnNote').textContent = note
      $('adminSubject').textContent = directing
        ? target ? '当前观战 · ' + target.name + '（' + (target.seat + 1) + ' 号位）' : '没有可观战的玩家'
        : '当前操作 · 自己'
      if (directing) {
        const on = target && (grant(target)?.free ?? (target.name === 'administer'))
        free.disabled = !target || !!target.down || !!pendingControl || !!m.paused
        free.setAttribute('aria-pressed', String(!!on))
        free.textContent = target?.down ? '倒地中，暂不可操作' : on ? '恢复该玩家限制' : '解除该玩家限制'
      }
      if (mine?.move && mine.move.rev > lastMove && round === m.round && !m.paused && !out) {
        lastMove = mine.move.rev
        if (m.elapsed - mine.move.at < 10000) nightScene.transfer(...mine.move.point)
      }
      if (round) {
        info.textContent = (m.night ? '逃亡中 · 存活 ' : '大逃杀进行中 · 存活 ') + alive.length
        if (m.night)
          $('nightInfo').textContent = shifted
            ? '错层 · ' +
              challenge(m.night).name +
              ' · 已登车 ' +
              m.night.escaped +
              ' 人。Tab 查看笔记，队长按 P 暂停。'
            : '已逃出 ' +
              m.night.escaped +
              ' 人 · R 调查或救援，F 手电，C 拍照，Shift 奔跑，M 看地图。'
      } else if (winnerName && picker.value === 'battle' && !m.round)
        info.textContent = '上局胜者 · ' + winnerName + '　' + info.textContent
      if (wasPlaying && round && !captain && me.captain && !me.ghost && !declined && !observing)
        toast('你是本局队长 · 按 P 暂停')
      captain = !!round && !!me.captain && !observing
      control.hidden = !round || !captain || declined
      paused = !!(round && !declined && m.paused)
      panel.hidden = !paused
      resume.hidden = !captain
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
      const watchLabel =
        ghost &&
        (observing ? '正在观战' : me.escaped ? '已逃出' : '幽灵观战') +
          ' · ' +
          (alive[watch % alive.length]?.name || '') +
          ' · 点击切换'
      if (shifted) {
        hud.hidden = true
        shift.update(m, me, players)
        return
      }
      if (night) {
        horror.update(m, me, players)
        const order = mine?.spawn
        if (order && order.rev > lastSpawn && !m.paused && !out) {
          lastSpawn = order.rev
          if (order.stage === state.stage && m.elapsed - order.at < 5000) horror.summon(order.kind)
        }
        hud.hidden = false
        hud.disabled = !ghost
        if (ghost) hud.textContent = watchLabel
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
        ? watchLabel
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
