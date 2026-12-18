import markup from './pool.html' with { type: 'text' }
import css from './pool.css' with { type: 'text' }
import { rack, targets, hz, strike, settle, tick, colors, canPlace, radius } from './poolGame.js'
import { suggest, trace } from './poolAim.js'
import { poolSurface } from './poolSurface.js'

const modes = { cpu: '人机对战', local: '同屏双人', online: '好友对战' }
const { atan2, cos, sin, min, max, hypot } = Math

export function poolTable(team, release, sound) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const d = document.createElement('dialog')
  d.id = 'pool'
  d.setAttribute('aria-label', '筱园桌球')
  d.innerHTML = markup
  document.body.append(d)
  const get = (s) => d.querySelector(s)
  const canvas = get('#poolCanvas'),
    surface = poolSurface(canvas)
  const seats = d.querySelectorAll('.pool-seat')
  const help = get('#poolRules'),
    confirm = get('#poolConfirm'),
    error = get('#poolError')
  const slider = get('#poolPower'),
    shoot = get('#poolShoot'),
    hint = get('#poolHint')
  const spins = d.querySelectorAll('[data-spin]')
  const menuRack = rack()
  let mode,
    game,
    room,
    sending,
    pendingExit,
    poll,
    epoch = 0
  let cue,
    angle,
    spin,
    stroke,
    placing,
    drag,
    pull = 0,
    dirty,
    cpuAt,
    computer,
    errorTimer
  let audio,
    lastHit = 0
  const isCPU = () => mode === 'cpu' && game.turn === 1
  const playing = () => game && game.winner === -1
  const mine = () => playing() && !stroke && !isCPU() && (mode !== 'online' || room.me === game.turn)
  const enabled = () => mine() && !sending && help.hidden && confirm.hidden
  const names = () =>
    mode === 'online'
      ? room.seats.map((s) => s.name)
      : mode === 'cpu'
        ? ['你', '电脑']
        : ['玩家一', '玩家二']

  function notice(text = '') {
    clearTimeout(errorTimer)
    error.textContent = text
    error.hidden = !text
    if (text) errorTimer = setTimeout(() => notice(), 2600)
  }

  function impact(kind, speed, n, b) {
    if (kind === 'pocket') stroke.drops.push({ n, x: b.x, y: b.y, at: stroke.s.steps / hz })
    if (!audio) return
    const t = audio.currentTime
    if (kind !== 'pocket' && t - lastHit < 0.024) return
    lastHit = t
    const o = audio.createOscillator(),
      gain = audio.createGain()
    const tone = { ball: 1350, rail: 260, cue: 580, pocket: 155 }[kind]
    const duration = kind === 'pocket' ? 0.16 : 0.048
    o.frequency.value = tone
    o.frequency.exponentialRampToValueAtTime(tone * 0.35, t + duration)
    gain.gain.value = min(0.115, speed * 0.00017)
    gain.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    o.connect(gain).connect(audio.destination)
    o.start(t)
    o.stop(t + duration)
  }

  function score(i) {
    const node = seats[i]
    node.classList.toggle('active', i === (playing() ? game.turn : game.winner))
    node.querySelector('strong').textContent =
      names()[i] + (mode === 'online' && room.me === i ? ' · 你' : '')
    const open = game.solids < 0
    const label = open ? '未分色' : i === game.solids ? '全色' : '花色'
    node.querySelector('small').textContent = label
    const row = node.querySelector('div')
    row.replaceChildren()
    if (open) {
      row.textContent = game.shots ? '先打任一彩球' : '开球不分色'
      return
    }
    for (const n of targets(game, i)) {
      if (!game.balls[n]) continue
      const ball = document.createElement('i')
      ball.style.setProperty('--ball', colors[n])
      ball.textContent = n
      if (n > 8) ball.className = 'stripe'
      row.append(ball)
    }
  }
  function power(v) {
    slider.value = Math.round(v * 100)
    get('output').textContent = slider.value + '%'
    dirty = true
  }
  function controls() {
    const block = !enabled()
    for (const b of d.querySelectorAll('.pool-controls button, .pool-controls input'))
      b.disabled = block || placing
    for (const btn of spins) btn.setAttribute('aria-pressed', String(Number(btn.dataset.spin) === spin))
    get('#poolReplace').hidden = !mine() || !game.hand || placing
    shoot.disabled = block
    shoot.textContent = placing
      ? '放好白球'
      : sending
        ? '同步中'
        : stroke
          ? '走球中'
          : mine()
            ? '击球'
            : '等待'
    canvas.classList.toggle('waiting', block)
    dirty = true
  }
  function display() {
    get('#poolWelcome').hidden = !!mode
    get('#poolLobby').hidden = mode !== 'online' || !!game
    get('#poolResult').hidden = !game || playing()
    get('#poolMode').textContent = modes[mode] || 'B / C 座庭院'
    get('footer').hidden = get('.pool-scores').hidden = !game
    if (!mode) {
      get('#poolOnline').hidden = !team()
      get('#poolOnline span').textContent = team()?.connected ? '同游房间' : '创建房间'
      get('#poolInvite').textContent = team()
        ? '好友进入同一房间后，在地图选「筱园桌球」，到桌边按 R 入座。'
        : '联机版还可以邀请好友同桌。'
    } else if (!game) {
      const seated = room?.me >= 0
      get('#poolLobby p').textContent = !room
        ? '正在连接球桌…'
        : seated
          ? '你已入座，等好友到桌边选择「好友对战」并入座。'
          : room.seats.length
            ? room.seats[0].name + ' 已在桌边，入座即可开局。'
            : '还没有人入座，两人到齐自动开局。'
      get('#poolSit').hidden = !room || seated
    } else {
      score(0)
      score(1)
      const player = names()
      const over = !playing()
      const watching = mode === 'online' && room.me < 0
      get('#poolCount').textContent = '第 ' + (game.shots + (over ? 0 : 1)) + ' 杆'
      get('#poolTurn').textContent =
        (watching ? '观战 · ' : '') +
        player[over ? game.winner : game.turn] +
        (over ? ' 获胜' : stroke ? ' 出杆' : isCPU() ? ' 瞄准中' : '的回合')
      const sunk = (stroke?.s ?? game).sunk.filter((n) => n && n !== 8)
      const potted = sunk.length ? '进袋 ' + sunk.join('、') + ' · ' : ''
      get('#poolNote').textContent = potted + (stroke ? '走球中' : game.note)
      if (over) {
        get('#poolResult h2').textContent = player[game.winner] + ' 获胜'
        get('#poolResult p').textContent = game.note + '　·　共 ' + game.shots + ' 杆'
        const again = get('#poolAgain')
        again.hidden = watching
        again.disabled = !!room?.ready.includes(room.me)
        again.textContent = again.disabled
          ? '等好友同意再战'
          : room?.ready.length
            ? '接受再战'
            : '再来一局'
      }
      controls()
    }
    dirty = true
  }

  function faceTarget() {
    let best = Infinity
    for (const n of targets(game)) {
      const b = game.balls[n],
        dx = b.x - cue.x,
        dy = b.y - cue.y
      const a = atan2(dy, dx)
      const cost = hypot(dx, dy) + (trace(game.balls, cue, a).n === n ? 0 : 1200)
      if (cost < best) {
        angle = a
        best = cost
      }
    }
  }

  function resetPointer() {
    drag = null
    pull = 0
    dirty = true
  }
  function turn(next) {
    game = next
    stroke = null
    resetPointer()
    spin = 0
    placing = false
    if (playing()) {
      cue = game.balls[0]
      placing = game.hand && mine()
      faceTarget()
      power(game.shots ? 0.58 : 1)
      if (isCPU()) {
        cpuAt = performance.now() + 1040
        computer = suggest(game)
        if (game.shots) computer.angle += sin(game.shots * 2.37) * 0.012
        cue = computer.cue ?? cue
        angle = computer.angle
        power(computer.power)
      } else if (mine() && help.hidden && confirm.hidden) canvas.focus({ preventScroll: true })
    }
    display()
  }

  function animate(input, result) {
    const s = strike(game, input)
    if (!s) {
      if (result) turn(result)
      return
    }
    stroke = { s, result, start: performance.now(), time: 0, drops: [] }
    placing = false
    resetPointer()
    impact('cue', input.power * 820)
    display()
  }
  function act() {
    if (!enabled()) return
    if (placing) {
      if (!canPlace(game.balls, cue)) return notice('白球不能与其他球重叠')
      placing = false
      faceTarget()
      display()
      return
    }
    const input = { angle, power: Number(slider.value) / 100, spin }
    if (game.hand) input.cue = cue
    if (mode === 'online') sync('shoot', input)
    else animate(input)
  }
  function draw() {
    const g = game || menuRack
    const preview = surface.draw(g, {
      balls: stroke ? stroke.s.balls : g.balls,
      cue: playing() && !stroke ? cue : null,
      angle,
      aim: playing() && !stroke && (mine() || isCPU()) && !placing,
      spin,
      stroke,
      placing,
      pull,
    })
    hint.classList.toggle('warn', !!preview?.warn)
    hint.textContent = placing
      ? '点空位摆白球，再确认位置'
      : mine() && preview
        ? preview.warn
          ? preview.label + ' · 可能犯规'
          : preview.label + ' · ' + (game.hand ? '可重摆白球' : '点台面瞄准，后拉白球击球')
        : mode === 'online' && room?.me < 0
          ? '正在观战'
          : ''
    dirty = false
  }
  function frame(now) {
    if (stroke) {
      const { s, start, result } = stroke
      stroke.time = (now - start) / 1000
      const target = stroke.time * hz
      const count = s.sunk.length
      while (!s.done && s.steps < target) tick(s, impact)
      if (s.done && (!stroke.drops.length || stroke.time - stroke.drops.at(-1).at >= 0.24))
        turn(result ?? settle(game, s))
      else if (count !== s.sunk.length) display()
      dirty = true
    } else if (playing() && isCPU() && help.hidden && confirm.hidden) {
      const left = cpuAt - now
      pull = computer.power * max(0, min(1, 1 - left / 920, left / 100))
      if (left <= 0) animate(computer)
      dirty = true
    }
    if (dirty) draw()
  }

  function stop() {
    epoch++
    clearTimeout(poll)
    room = mode = sending = pendingExit = null
    notice()
    turn(null)
  }
  function close() {
    stop()
    surface.clear()
    d.close()
    release()
  }
  function depart(menu) {
    // Finish an in-flight seat or shot before leaving, using its new revision.
    if (sending) {
      pendingExit = menu
      return
    }
    if (room?.me >= 0) return sync('leave', {}, menu)
    if (menu) stop()
    else close()
  }
  function exit() {
    if (!help.hidden) return rules(false)
    if (!confirm.hidden) return stay()
    if (playing() && (mode === 'online' ? room.me >= 0 : game.shots > 0 || stroke)) {
      confirm.hidden = false
      get('#poolStay').focus()
      resetPointer()
      controls()
    } else depart(false)
  }

  // Fetch and shoot may cross. Ignore old revisions and only replay a shot
  // from its exact starting rack. Late arrivals use the settled snapshot.
  async function sync(action, input = {}, menu = false) {
    if (action && sending) return
    clearTimeout(poll)
    const e = epoch
    if (action) {
      sending = action
      if (game) controls()
    }
    try {
      const r = await team().club('pool', { action, rev: room?.rev, ...input })
      if (epoch !== e) return
      if (r.error === 'expired') return close()
      const next = r.table
      if (action === 'leave' && (!r.error || next?.me < 0)) return menu ? stop() : close()
      if (next && (!room || next.rev > room.rev)) {
        const replay =
          room &&
          next.rev === room.rev + 1 &&
          next.last &&
          playing() &&
          next.game?.shots === game.shots + 1
        room = next
        if (replay) animate(next.last, next.game)
        else turn(next.game)
      }
      if (action === 'leave' && r.error === 'stale' && next?.me >= 0) pendingExit = menu
      else if (r.error)
        notice(
          {
            venue: '正在同步桌球地点…',
            illegal: '请检查当前轮次和白球落点',
            stale: '对局已更新，请重新操作',
          }[r.error] || '等待同步…',
        )
    } catch {
      if (epoch === e) notice('网络不稳，正在重新同步…')
    } finally {
      if (e === epoch) {
        if (action) sending = null
        if (game) controls()
        clearTimeout(poll)
        if (!sending && pendingExit != null) {
          const destination = pendingExit
          pendingExit = null
          depart(destination)
        } else if (!sending) poll = setTimeout(() => sync(), mine() ? 2000 : 850)
      }
    }
  }
  function start(kind) {
    if (mode) return
    if (kind === 'online' && !team()?.connected) {
      close()
      return team()?.open()
    }
    audio = sound()
    mode = kind
    if (kind === 'online') {
      turn(null)
      sync()
    } else turn(rack())
  }

  function rules(open) {
    help.hidden = !open
    resetPointer()
    if (open) {
      help.scrollTop = 0
      get('#poolGot').focus({ preventScroll: true })
    } else get('#poolHelp').focus()
    if (game) controls()
  }
  function stay() {
    confirm.hidden = true
    if (game) controls()
  }
  get('#poolHelp').onclick = () => rules(true)
  get('#poolGot').onclick = () => rules(false)
  get('#poolExit').onclick = exit
  get('#poolStay').onclick = stay
  get('#poolLeave').onclick = () => {
    stay()
    depart(false)
  }
  d.oncancel = (e) => {
    e.preventDefault()
    exit()
  }
  get('#poolCPU').onclick = () => start('cpu')
  get('#poolLocal').onclick = () => start('local')
  get('#poolOnline').onclick = () => start('online')
  get('#poolSit').onclick = () => sync('sit')
  get('#poolAgain').onclick = () => (mode === 'online' ? sync('again') : turn(rack(1 - game.winner)))
  for (const b of d.querySelectorAll('.pool-back')) b.onclick = () => depart(true)
  shoot.onclick = act
  slider.oninput = () => power(slider.value / 100)
  for (const b of spins)
    b.onclick = () => {
      spin = Number(b.dataset.spin)
      controls()
    }
  get('#poolReplace').onclick = () => {
    placing = true
    display()
  }

  function adjust(delta) {
    if (!enabled() || placing) return
    angle = atan2(sin(angle + delta), cos(angle + delta))
    dirty = true
  }
  get('#poolCCW').onclick = () => adjust(-0.002)
  get('#poolCW').onclick = () => adjust(0.002)
  addEventListener('keydown', (e) => {
    if (!d.open || !enabled() || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) act()
    } else if (!placing && e.code.startsWith('Arrow')) {
      e.preventDefault()
      if (e.code === 'ArrowUp' || e.code === 'ArrowDown')
        power((Number(slider.value) + (e.code === 'ArrowUp' ? 2 : -2)) / 100)
      else adjust((e.code === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 0.012 : 0.002))
    }
  })

  function point(p) {
    if (placing) {
      if (!canPlace(game.balls, p)) return false
      cue = p
    } else angle = atan2(p.y - cue.y, p.x - cue.x)
    dirty = true
    return true
  }
  canvas.onpointerdown = (e) => {
    if (!enabled() || drag || e.button !== 0) return
    const p = surface.point(e)
    const distance = hypot(p.x - cue.x, p.y - cue.y)
    const onBall =
      distance < max(radius * 1.55, (e.pointerType === 'touch' ? 20 : 9) / surface.scale) &&
      !game.balls.some((b, n) => n && b && hypot(p.x - b.x, p.y - b.y) < distance)
    drag = { id: e.pointerId, p, pulling: !placing && onBall, angle }
    canvas.setPointerCapture(e.pointerId)
    if (!drag.pulling) point(p)
  }
  canvas.onpointermove = (e) => {
    if (!enabled() || drag?.id !== e.pointerId) return
    const p = surface.point(e)
    if (!drag.pulling) return point(p)
    const dx = drag.p.x - p.x,
      dy = drag.p.y - p.y,
      dist = hypot(dx, dy)
    pull = min(1, dist / 208)
    if (pull > 0.08) {
      const a = atan2(dy, dx)
      // A straight pull can preserve a previously fine-tuned bearing.
      angle = cos(a - drag.angle) > 0.9992 ? drag.angle : a
      power(pull)
    }
    dirty = true
  }
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    const fire = drag.pulling && pull >= 0.1
    if (!drag.pulling && enabled() && !point(surface.point(e))) notice('请选择球台内没有球的空位')
    resetPointer()
    if (fire) act()
  }
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (drag?.id === e.pointerId) resetPointer()
  }
  new ResizeObserver(() => {
    dirty = true
  }).observe(canvas)
  return {
    get active() {
      return d.open
    },
    get online() {
      return mode === 'online'
    },
    open() {
      if (d.open) return
      release()
      help.hidden = confirm.hidden = true
      stop()
      d.showModal()
      get('#poolCPU').focus({ preventScroll: true })
      draw()
    },
    close,
    frame,
  }
}
