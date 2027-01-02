import { $, gl } from './engine.js'
import { course, nextCourse } from './skyTrack.js'
import { buttons, gridCar, order } from './skyDrive.js'
import { advance, command, practice, reconcile, queueTap } from './skySession.js'
import { incoming, items } from './skyItems.js'
import { skyView } from './skyView.js'
import { skyHud } from './skyHud.js'
import { skyMusic } from './skyMusic.js'

const codes = {
  KeyW: 'gas',
  ArrowUp: 'gas',
  KeyS: 'brake',
  ArrowDown: 'brake',
  Space: 'brake',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'drift',
  ShiftRight: 'drift',
  KeyN: 'nitro',
  ControlLeft: 'nitro',
  ControlRight: 'nitro',
  KeyX: 'spray',
  KeyQ: 'item1',
  KeyE: 'item2',
}
const errors = {
  busy: '请先离开其他比赛或取消报名',
  alone: '至少需要两位车手报名',
  leader: '由第一位报名的车手发车',
  full: '六个席位都已满',
  running: '这一场已发车，结算后可报名',
  stale: '本场已结束，请重新报名',
}
function chime(ac, hz, duration = 0.12) {
  if (!ac) return
  const tone = ac.createOscillator(),
    vol = ac.createGain(),
    t = ac.currentTime
  tone.frequency.value = hz
  tone.type = 'triangle'
  vol.gain.setValueAtTime(0.085, t)
  vol.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  tone.connect(vol).connect(ac.destination)
  tone.start(t)
  tone.stop(t + duration + 0.01)
}

export function createSkyRace({
  room,
  allowed,
  release,
  restore,
  npcs,
  unlock,
  audio,
  style,
  equipped,
  toast,
}) {
  const hud = skyHud()
  const music = skyMusic(hud.ui, audio, unlock)
  const view = skyView(npcs, $('skyTags'), $('skyMenu'), $('skyAtlas'), $('skyResults'))
  const preview = { id: 'preview', seat: 0, name: '', car: gridCar(0), egret: false }
  let preferred = 'campus'
  let itemMode = false
  function selectTrack(track, battle = itemMode) {
    itemMode = battle
    const { id, preview: lookout } = course(track)
    preview.car = Object.assign(gridCar(0, id), lookout)
    hud.select(id, itemMode)
  }
  function selectCar(egret) {
    preview.egret = egret
    $('skyGT').setAttribute('aria-pressed', String(!egret))
    $('skyX1').setAttribute('aria-pressed', String(egret))
    if (phase === 'menu') view.reset()
  }
  const held = new Map()
  let watching = false
  let phase = '',
    run,
    packet,
    grids = [],
    self,
    pending,
    withdraw = false
  let mask = 0,
    taps = 0,
    paused = 0,
    lastTone = -1,
    lastEvent = -1,
    warning = -1,
    bestSeen = 0,
    disconnected = false
  function clear() {
    mask = taps = 0
    held.clear()
    for (const el of hud.ui.querySelectorAll('.down')) el.classList.remove('down')
  }
  function controls(code, action, down) {
    if (down) {
      if (
        phase !== 'race' ||
        paused ||
        watching ||
        run.mine.car.finish ||
        (!run.battle && buttons[action] > 255)
      )
        return
      // A touch driver has one thumb on the steering pad. The other can
      // transfer from throttle to drift without needing a third finger.
      const pedal = typeof code === 'number' && action === 'drift' && run?.mine.car.line
      held.set(code, buttons[action] | (pedal ? buttons.gas : 0))
    } else held.delete(code)
    let next = 0
    for (const button of held.values()) next |= button
    taps = queueTap(taps, next & ~mask)
    mask = next
  }
  function refresh() {
    packet = grids.find((g) => g.mode === (itemMode ? 'items' : 'race'))
    hud.room(packet, self, room()?.connected, pending, grids)
  }
  function show(value) {
    clear()
    paused = 0
    phase = value
    hud.show(phase)
    music.scene(phase)
    if (phase) {
      view.reset()
      refresh()
    }
  }
  function menu() {
    watching = false
    preview.seat = 0
    run = null
    show('menu')
  }
  function note(text) {
    $(phase === 'result' ? 'skyRetry' : 'skyNote').textContent = text
  }
  function send(cmd, id = packet?.id) {
    pending =
      cmd === 'join'
        ? { cmd, egret: preview.egret, track: preview.car.track, mode: itemMode ? 'items' : 'race' }
        : { cmd, id }
    refresh()
    room()?.syncPosition()
  }
  function leave() {
    if (watching) return
    // A join may still be in flight. Withdraw it as soon as its roster ID
    // arrives, even when the player has already returned to the campus.
    if (pending?.cmd === 'join') withdraw = true
    else if (phase === 'lobby' || (phase === 'race' && run.id && !run.done))
      send('quit', run?.id ?? packet?.id)
  }
  function close(notify = true) {
    if (!phase) return
    if (notify) leave()
    watching = false
    show('')
    view.hide()
    run = null
    restore()
    room()?.syncPosition()
  }
  function open(friends = false, track = preferred, battle = itemMode) {
    if (phase) return
    if (!allowed()) return toast('请先结束当前活动、离开副驾或取消报名')
    unlock()
    release()
    view.show()
    preferred = track
    selectTrack(track, battle)
    selectCar(equipped() ?? preview.egret)
    menu()
    room()?.syncPosition()
    if (friends) join()
  }
  function join() {
    unlock()
    if (!__ROOMS__) {
      window.open(
        'https://sysu-east-campus-apac.sysu-east-campus.workers.dev/#view=飞车&track=' +
          preview.car.track +
          (itemMode ? '&mode=items' : ''),
        '_blank',
        'noopener',
      )
      return
    }
    if (!room()?.connected) {
      close()
      room()?.open()
      $('notice').textContent = '创建房间后点「东校飞车」，把邀请链接发给朋友。'
      return
    }
    if (pending) return
    if (packet?.phase === 'race' && packet.drivers.some((d) => d.id === self && !d.out && d.car)) {
      startRemote(packet, 0)
      return
    }
    if (packet?.phase === 'race') {
      watching = true
      room()?.syncPosition()
      return
    }
    // A spectator may sign up directly from the results screen.
    // Stop watching before the join reply opens the new lobby.
    watching = false
    withdraw = false
    send('join')
    note('正在报名…')
  }
  function start() {
    unlock()
    lastTone = lastEvent = warning = -1
    bestSeen = 0
    show('race')
    $('skyControls').hidden = $('skyKeys').hidden = watching
  }
  function solo() {
    watching = false
    run = practice(performance.now(), preview.car.track, itemMode)
    run.mine.egret = preview.egret
    start()
  }
  function startRemote(s, age) {
    const fresh = run?.id !== s.id
    run = reconcile(
      run,
      s,
      watching ? (s.drivers.find((d) => !d.out && !d.car.finish) || s.drivers[0]).id : self,
      performance.now(),
      age,
    )
    run.watching = watching
    if (fresh) {
      selectTrack(s.track, s.mode === 'items')
      preview.seat = run.mine.seat
      selectCar(!!run.mine.egret)
      start()
    }
    if (run.done) results()
  }
  function results() {
    if (phase === 'result') return
    view.silence()
    show('result')
    hud.results(run)
    chime(audio(), 1174, 0.54)
  }
  function message() {
    if (pending) return pending
    if (watching && phase !== 'result') return { cmd: 'watch', id: run?.id ?? packet?.id }
    if (phase === 'race' && run.id) {
      // WebGL may be waiting for a frame (especially on mobile). Keep
      // the input stream on the room stopwatch independently of rendering.
      taps = advance(run, performance.now(), mask, taps)
      return command(run)
    }
  }
  function sync(reply, age, sent) {
    const response = reply.circuit
    const prior = grids
    self = reply.self
    disconnected = false
    if (response?.error === 'retry') return
    grids = [response, reply.otherCircuit].filter((g) => g?.id)
    packet = grids.find((g) => g.mode === (itemMode ? 'items' : 'race'))
    const ack = pending && pending === sent
    const s = ack ? response : packet
    const member = s?.drivers.find((d) => d.id === self)
    if (ack) {
      const cmd = sent.cmd
      pending = null
      if (withdraw && cmd === 'join') {
        withdraw = false
        if (member && !member.out) send('quit', s.id)
        return
      }
      if (phase && s?.error && cmd !== 'quit') {
        if (phase === 'lobby' && (!member || s.phase !== 'lobby')) menu()
        note(errors[s.error] || '暂时未能报名，请重试')
      } else if (phase && cmd === 'join' && member) {
        if (s.phase === 'lobby') {
          run = null
          selectTrack(s.track, s.mode === 'items')
          preview.seat = member.seat
          selectCar(!!member.egret)
          show('lobby')
        } else if (s.phase === 'race') return startRemote(s, age)
      }
    }
    if (watching) {
      if (!packet || packet.phase === 'lobby' || (run && run.id !== packet.id)) menu()
      else if (packet.drivers[0]?.car && phase !== 'result') startRemote(packet, age)
      return
    }
    if (phase === 'lobby') {
      if (!member || member.out) {
        menu()
        note('你已离开本场，请重新报名')
      } else if (s.phase === 'race' || s.phase === 'result') startRemote(s, age)
    } else if (phase === 'race' && run.id) {
      if (!member || run.id !== s.id || !member.car || (member.out && s.phase !== 'result')) {
        menu()
        note('已离开本场竞速')
      } else startRemote(s, age)
    }
    if (!phase && !room()?.match.active)
      for (const g of grids) {
        if (
          g.phase === 'lobby' &&
          !g.drivers.some((d) => d.id === self) &&
          !prior.some((p) => p.id === g.id)
        )
          toast(g.mode === 'items' ? '好友发起道具战 · 按 J 报名' : '好友发起飞车竞速 · 按 J 报名')
      }
    refresh()
  }
  function disconnect() {
    grids = []
    pending = packet = self = null
    withdraw = disconnected = false
    if (phase === 'lobby' || run?.id) {
      if (phase !== 'result') close(false)
    }
    refresh()
  }
  function pause() {
    if (phase !== 'race') return
    const now = performance.now()
    if (paused) {
      if (!run.id) run.start += now - paused
      paused = 0
      unlock()
    } else {
      paused = now
      clear()
      view.silence()
      hud.map(false)
    }
    music.pause(!!paused)
    hud.prompt(!!paused, !!run.id, !!run.mine.car.finish, watching)
  }
  function toggleMap() {
    if (!paused && phase !== 'result') hud.map(!hud.ui.classList.contains('big-map'))
  }
  function key(e, down) {
    if (music.editing || e.altKey || e.metaKey) return
    const code = e.code
    if (['KeyM', 'Escape', 'KeyP'].includes(code)) {
      e.preventDefault()
      if (!down || e.repeat) return
      if (code === 'KeyM' || hud.ui.classList.contains('big-map')) return toggleMap()
      if (phase === 'race') return pause()
      if (code === 'Escape') close()
      return
    }
    if (phase !== 'race' || paused || !codes[code]) return
    e.preventDefault()
    if (e.repeat) return
    if (down) unlock()
    controls(code, codes[code], down)
  }
  function blur() {
    clear()
    view.silence()
    music.blur()
    if (phase === 'race' && !paused && !run.id) pause()
  }
  function frame(now, dt) {
    if (gl.getContext().isContextLost()) return
    if (phase !== 'race') {
      preview.celebrate = phase === 'result' && !!run.mine.car.finish
      view.render(
        [preview],
        preview,
        now / 1000,
        dt,
        null,
        null,
        style(),
        itemMode && phase !== 'result',
      )
      return
    }
    const clock = run.id ? performance.now() : paused || now
    const elapsed = clock - run.start
    if (!watching) {
      const urgent = taps & (buttons.item1 | buttons.item2 | buttons.nitro | buttons.spray)
      const before = run.edges?.length
      taps = advance(run, clock, mask, taps)
      // Flush after the press has a tick. The room coalesces wakeups while
      // another request is in flight, so holding a button never floods it.
      if (run.id && urgent & ~taps && run.edges.length > before) room()?.syncPosition()
    }
    if (run.done) return results()
    const mine = run.mine.car
    const focus =
      (mine.finish && run.drivers.filter((d) => !d.out && !d.car.finish).sort(order)[0]) || run.mine
    const ac = paused ? null : audio()
    const count = Math.max(0, Math.ceil(-elapsed / 1000))
    if (count !== lastTone && count <= 3) {
      lastTone = count
      if (!count) music.go()
      chime(ac, count ? 492 : 987, count ? 0.17 : 0.43)
    }
    const points = mine.pads + (mine.line?.clean || 0)
    if (points > bestSeen) {
      bestSeen = points
      chime(ac, mine.line?.flash ? (mine.line.tight ? 1320 : 990) : 780, 0.19)
    }
    if (run.battle && !watching && !mine.finish) {
      const { tick } = run.battle
      const event = mine.kit.event
      if (event && event.at > lastEvent) {
        lastEvent = event.at
        if (tick - event.at < 16) {
          const sound = {
            struck: 118,
            hit: 1240,
            blocked: 1460,
            locked: 390,
            guard: 960,
            rush: 540,
            drop: 290,
            pull: 480,
            wave: 235,
          }
          const tone = items[event.kind] ? 1080 : sound[event.kind]
          if (tone) chime(ac, tone, 0.24)
        }
      }
      const danger = incoming(run.battle, run.mine.seat)
      if (danger && mine.kit.shield <= danger.end && mine.kit.safe <= danger.end && tick >= warning) {
        chime(ac, 745, 0.13)
        warning = tick + (danger.end - tick < 36 ? 10 : 24)
      }
    }
    hud.update(run, elapsed, focus, now)
    if (watching) $('skyGuide').textContent = '观战 · ' + focus.name
    if (run.id && disconnected) $('skyGuide').textContent = '网络中断 · 正在重新连接'
    view.render(run.drivers, focus, clock / 1000, dt, elapsed, ac, style(), run.battle)
  }
  for (const b of hud.ui.querySelectorAll('button[data-drive]')) {
    b.oncontextmenu = (e) => e.preventDefault()
    b.onpointerdown = (e) => {
      e.preventDefault()
      unlock()
      b.setPointerCapture(e.pointerId)
      b.classList.add('down')
      controls(e.pointerId, b.dataset.drive, true)
    }
    b.onpointerup =
      b.onpointercancel =
      b.onlostpointercapture =
        (e) => {
          controls(e.pointerId, b.dataset.drive, false)
          b.classList.remove('down')
        }
  }
  $('flightOpen').onclick = () => open()
  $('flightParty').onclick = () => open(true, preferred, false)
  $('itemParty').onclick = () => open(true, preferred, true)
  $('skySwitch').onclick = () => {
    preferred = nextCourse(preview.car.track)
    selectTrack(preferred)
    view.reset()
  }
  for (const [i, id] of ['skyModeRace', 'skyModeItems'].entries()) {
    $(id).onclick = () => {
      selectTrack(preview.car.track, i === 1)
      view.reset()
      refresh()
    }
  }
  $('skyGT').onclick = () => selectCar(false)
  $('skyX1').onclick = () => selectCar(true)
  $('skySolo').onclick = $('skyRestart').onclick = solo
  $('skyFriends').onclick = join
  $('skyAgain').onclick = () => (run.id ? join() : solo())
  $('skyStart').onclick = () => {
    unlock()
    send('start')
  }
  $('skyLeave').onclick = $('skyRetire').onclick = () => {
    leave()
    menu()
  }
  $('skyExit').onclick = $('skyBack').onclick = close
  $('skyPause').onclick = $('skyResume').onclick = pause
  $('skySmall').onclick = $('skyShowMap').onclick = $('skyAtlas').onclick = toggleMap
  $('skyInvite').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('invite').value)
      note('链接已复制 · 好友进房后按 O 选「' + (itemMode ? '好友道具战' : '好友竞速') + '」')
    } catch {
      const input = document.createElement('input')
      input.value = $('invite').value
      input.readOnly = true
      input.setAttribute('aria-label', '邀请链接')
      note('请复制下方链接发给好友')
      $('skyNote').append(input)
      input.select()
    }
  }
  return {
    open,
    frame,
    key,
    blur,
    message,
    items(s) {
      if (phase !== 'race' || watching || !run.battle || run.id !== s.id) return
      if (!s.drivers.some((d) => d.id === self && !d.out)) return
      reconcile(run, s, self, performance.now())
    },
    sync,
    disconnect,
    retrying() {
      disconnected = true
    },
    get active() {
      return !!phase
    },
  }
}
