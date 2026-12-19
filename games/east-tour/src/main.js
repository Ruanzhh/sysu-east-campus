import { cards, board, spirits, current, seat, format, groups } from './catalog.js'
import { Game, fresh, options, nextDraw, resumable, giftEvery } from './engine.js'
import { decide } from './opponent.js'
import { BoardView } from './view.js'
import { Sound } from './sound.js'
import { ready } from './images.js'
import { icon, item, spirit } from './icons.js'
import * as ui from './screens.js'

// A campus table mounts the same game into a shadow root. The offline file uses the document.
export async function mountTour(root, host = null) {
  const $ = (id) => root.getElementById(id)
  const { tool, button, esc } = ui
  const saveKey = 'east-tour.single.v1'
  const prefsKey = saveKey + '.prefs'
  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback
    } catch {
      return fallback
    }
  }
  const prefs = { sound: true, music: false, speed: 1, ...read(prefsKey, {}) }
  if (![1, 2, 4, 8].includes(prefs.speed)) prefs.speed = 1
  const audio = new Sound(prefs)
  const dialog = $('sheet')
  const view = new BoardView($('world'), tilePress)
  let saved = read(saveKey, null),
    persisted = true
  if (saved?.me != null || !resumable(saved)) saved = null
  let state = null,
    visible = null,
    session = 0,
    count = 1,
    fast = false,
    auto = false,
    busy = false,
    target = null,
    modal = '',
    nums = [],
    timer = 0,
    mini = null,
    returnPage = ''
  const setup = {
    avatar: saved?.players[0].face ?? 0,
    count: saved?.players.length ?? 4,
    days: saved?.days ?? 30,
    level: saved?.level ?? 1,
    name: '',
  }
  function save() {
    if (state.me != null) return
    saved = state.phase === 'end' ? null : state
    try {
      if (saved) localStorage.setItem(saveKey, JSON.stringify(saved))
      else localStorage.removeItem(saveKey)
      persisted = true
    } catch {
      persisted = false
    }
  }
  function preferences() {
    try {
      localStorage.setItem(prefsKey, JSON.stringify(prefs))
    } catch {}
    tools()
  }
  const html = (node, markup) => {
    if (node._last !== markup) {
      node.innerHTML = markup
      node._last = markup
    }
  }
  function toast(text) {
    const el = $('pop')
    el.textContent = text
    el.classList.add('show')
    clearTimeout(timer)
    timer = setTimeout(() => el.classList.remove('show'), 2100)
  }
  function tools() {
    const speaker = tool('sound', prefs.sound ? 'sound' : 'mute', prefs.sound ? '关闭音效' : '打开音效')
    html(
      $('homeTools'),
      speaker + tool('guide:0', 'book', '游戏手册') + (host ? button('leave', '离桌', 'tool leave') : '')
    )
    html(
      $('tools'),
      speaker +
        button('pace', prefs.speed + '×', 'tool speed', false, 'aria-label="切换速度"') +
        tool('guide:0', 'book', '游戏手册') +
        tool('menu', 'menu', '菜单')
    )
    html(
      $('zoom'),
      tool('all', 'map', '全图') +
        tool('in', 'plus', '放大') +
        tool('out', 'minus', '缩小') +
        tool('follow', 'focus', '跟随棋子')
    )
  }
  function reset() {
    session++
    if (state) save()
    hide()
    stopMini()
    view.stop()
    state = null
    visible = null
    busy = false
    target = null
    auto = false
    fast = false
    $('pop').classList.remove('show')
    $('cue').innerHTML = ''
    $('match').hidden = true
    $('home').hidden = false
  }
  function home() {
    reset()
    tools()
    const el = root.querySelector('.entry')
    if (host?.online) return host.lobby(el)
    el.innerHTML = saved
      ? button(
          'continue',
          icon('play') +
            `<div>继续游戏<small>${saved.players.length} 人 · 第 ${saved.day} / ${saved.days} 天</small>` +
            '</div>',
          'startBtn'
        ) + button('new', '开始新局', 'altBtn')
      : button('new', icon('play') + (host ? ' 单人游戏' : ' 开始游戏'), 'startBtn')
    if (host) host.solo(el)
  }
  function show(kind, title, body, style = '') {
    modal = kind
    dialog.className = style
    dialog.innerHTML = `<div class="sheetHead"><h2>${title}</h2>${kind === 'mini' ? '' : tool('close', 'close', '关闭')}</div><div class="sheetBody">${body}</div>`
    if (!dialog.open) dialog.showModal()
    dialog.querySelector('.sheetBody').scrollTop = 0
  }
  function hide() {
    if (dialog.open) {
      dialog.close()
      dialog.replaceChildren()
    }
    modal = ''
    view.selected = -1
  }
  function closeModal() {
    if (modal === 'mini') return
    if (modal === 'detail' && returnPage === 'index') {
      returnPage = ''
      view.selected = -1
      show('index', '校园地图', ui.indexPage(visible), 'large')
      return
    }
    if (modal === 'targetConfirm') {
      hide()
      return
    }
    const setupReturn = modal === 'setup' && state?.phase === 'end'
    hide()
    if (setupReturn) showResult()
  }
  function config() {
    show('setup', '准备出发', ui.setup(setup, !!saved), 'large')
  }
  function launch(s) {
    hide()
    stopMini()
    session++
    state = s
    visible = state
    fast = false
    auto = false
    busy = false
    target = null
    count = 1
    nums = []
    returnPage = ''
    $('home').hidden = true
    $('match').hidden = false
    $('cue').innerHTML = ''
    save()
    tools()
    view.start(state)
    if (s.me != null) {
      draw()
      if (s.phase === 'end') showResult()
      else prompt()
      return
    }
    if (!persisted) toast('无法保存到浏览器，请保持此页面打开。')
    runLoop()
  }
  function draw(s = state) {
    if (!s) return
    visible = s
    view.s = s
    view.distance =
      !busy && s.phase === 'roll' && !target && current(s).id === seat(s) && !auto
        ? current(s).slow
          ? 1
          : count * 6
        : 0
    view.allowed = target?.allowed ?? null
    html($('scores'), ui.scores(s))
    const until = giftEvery - ((s.day - 1) % giftEvery)
    const note =
      s.phase === 'end'
        ? '已结算'
        : s.day === s.days
          ? '最后一天'
          : s.day + until > s.days
            ? '还剩 ' + (s.days - s.day) + ' 天'
            : until + ' 天后补给'
    html(
      $('day'),
      button(
        'calendar',
        `<b>第 <strong>${s.day}</strong> / ${s.days} 天</b><small>${item(18)} ${note}</small>`,
        'calendar'
      )
    )
    html($('turn'), ui.turnLabel(s))
    html($('deck'), ui.hand(s, { count, busy, auto, target }))
    html(
      $('ticker'),
      button('log', icon('history') + '<span>' + esc(s.log[0]?.text ?? '') + '</span>', 'tickerBtn')
    )
    html(
      $('target'),
      target
        ? `<div>点选发光的地块 · ${target.key === 'fly' ? '热气球' : cards[target.key].name}${button('listTarget', '列表', 'little')}${button('cancelTarget', '取消', 'little')}</div>`
        : ''
    )
    $('match').classList.toggle('choosing', !!target)
    $('match').classList.toggle(
      'live',
      !busy && s.phase === 'roll' && current(s).id === seat(s) && !auto && !target
    )
  }
  function showResult() {
    if (state?.phase !== 'end') return
    show('result', '本局成绩', ui.result(state), 'result')
  }
  function prompt() {
    if (!state || state.phase === 'end' || busy || current(state).id !== seat(state) || target) return
    const phase = state.phase
    if (phase === 'roll') return
    show('choice', ui.titleByPhase[phase], ui.promptPage(state, nums), phase === 'fly' ? 'large' : '')
  }
  function manage() {
    show(
      'menu',
      '游戏菜单',
      ui.menu(visible, prefs, auto, persisted) +
        (host && state.me == null ? button('leave', '保存并离桌', 'primary wide') : '')
    )
  }
  function tilePress(i) {
    if (!state || dialog.open || (busy && target)) return
    if (target && !target.allowed.includes(i)) {
      toast('请点选亮起的地块')
      return
    }
    view.selected = i
    returnPage = ''
    const b = board[i],
      t = target
    if (t) {
      const picked = t.group ? b.group : i
      const action = t.key === 'fly' ? 'fly:' + i : 'use:' + t.key + ':' + picked
      show(
        'targetConfirm',
        b.name,
        ui.detail(visible, i) +
          button(
            action,
            t.key === 'fly' ? '飞往这里' : t.group ? '选择' + groups[b.group].name : '用在这里',
            'primary wide'
          )
      )
    } else show('detail', b.name, ui.detail(visible, i))
  }
  function aim(key) {
    const group = cards[key]?.target === 'group'
    let allowed
    if (key === 'fly') allowed = board.filter((b) => b.kind !== 'fly').map((b) => b.i)
    else {
      const valid = options(state, key)
      allowed = group ? board.filter((b) => valid.includes(b.group)).map((b) => b.i) : valid
    }
    if (!allowed.length) return
    target = { key, group, allowed }
    hide()
    view.setMode('target')
    draw()
  }
  function card(key) {
    show(
      'card',
      '道具卡',
      ui.cardDialog(
        visible,
        key,
        !busy && !auto && current(visible).id === seat(visible) && visible.phase === 'roll'
      )
    )
  }
  const duration = {
    step: 161,
    dice: 695,
    travel: 720,
    land: 200,
    build: 710,
    demolish: 500,
    notice: 795,
    shield: 700,
    cash: 770,
    rent: 1000,
    place: 360,
    clean: 685,
    card: 790,
    blast: 660,
    spirit: 1750,
    news: 1250,
    lotto: 1150,
    skip: 700,
    draw: 715,
    day: 665,
    end: 450,
  }
  function cue(e, s) {
    const el = $('cue')
    el.className = e.type
    if (e.type === 'spirit') {
      const k = spirits[e.god]
      const mood = e.god === 6 ? 'demon' : k.mood
      el.innerHTML = `<div class="encounter ${mood}"><div class="event god"><b>${ui.who(s.players[e.id])} · ${board[s.players[e.id].pos].name}</b>${spirit(e.god)}<strong>${k.name}降临</strong><small>${k.info}</small></div></div>`
    } else if (e.type === 'draw' || e.type === 'card') {
      el.innerHTML = `<div class="event cardCue">${item(cards[e.key].icon)}<div><small>${ui.who(s.players[e.id])} · ${e.type === 'draw' ? '获得' : '使用'}</small><strong>${cards[e.key].name}${e.dest ? '　' + esc(e.dest) : ''}</strong></div></div>`
    } else if (e.type === 'news' || e.type === 'lotto') {
      el.innerHTML = `<div class="event newsflash">${item(e.type === 'news' ? 18 : 19)}<div><small>${e.type === 'news' ? '校园快讯' : '幸运彩站'}</small><strong>${esc(e.text)}</strong></div></div>`
    } else if (
      e.type === 'day' ||
      e.type === 'skip' ||
      e.type === 'out' ||
      e.type === 'notice' ||
      e.type === 'shield'
    ) {
      el.innerHTML = `<div class="bubble">${esc(e.text)}</div>`
    } else if (e.type === 'rent' && e.parts?.length > 1) {
      el.innerHTML = `<div class="bubble">${e.parts.length} 栋连锁　${e.parts.map(([k, n]) => board[k].name + ' ' + n).join(' ＋ ')}</div>`
    } else el.innerHTML = ''
  }
  function play(e, s, token, bot) {
    if (fast || token !== session) return
    const ms = (duration[e.type] || 460) * (bot ? (e.id === seat(s) || e.other === seat(s) ? 0.85 : 0.49) : 1)
    if (e.type !== 'step') draw(s)
    else {
      view.s = visible = s
    }
    cue(e, s)
    if (!bot || prefs.speed <= 2 || e.id === seat(s) || e.other === seat(s)) audio.cue(e.type, e)
    if (view.reduce && e.type === 'step') return
    let t = 0,
      last = performance.now()
    return new Promise((resolve) => {
      function frame(time) {
        if (token !== session || fast) return resolve()
        if (!dialog.open && !document.hidden) {
          t += Math.max(0, Math.min(90, time - last)) * prefs.speed
          view.fx = { event: e, pct: Math.min(1, t / ms) }
          if (t >= ms) return resolve()
        }
        last = time
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
  }
  async function runLoop(cmd) {
    if (busy || !state || state.me != null) return
    const token = session
    busy = true
    if (cmd) {
      hide()
      target = null
      nums = []
    }
    let request = cmd
    try {
      while (token === session && state.phase !== 'end') {
        const bot = current(state).id !== 0 || auto
        if (!request && !bot) break
        if (!request && dialog.open) {
          await new Promise((r) => requestAnimationFrame(r))
          continue
        }
        let events = []
        const g = new Game(state, (e, s) => {
          if (!fast) events.push([e, structuredClone(s)])
        })
        const act = request ?? decide(state)
        request = null
        const old = structuredClone(state)
        try {
          g.run(act)
        } catch (error) {
          state = old
          throw error
        }
        save()
        if (!fast) {
          draw(old)
          if (view.mode === 'free' || view.mode === 'target' || (view.mode === 'all' && !bot))
            view.setMode('follow')
          if (events.length === 0) await play({ type: 'land', id: current(old).id }, old, token, bot)
          for (const [e, s] of events) {
            if (token !== session) return
            if (fast) break
            await play(e, s, token, bot)
            if (token !== session) return
          }
        }
        if (token !== session) return
        view.fx = null
        $('cue').innerHTML = ''
        if (fast && state.players[0].out && !auto) continue
        if (!fast) draw()
        if (!bot && state.players[0].out && state.phase !== 'end') toast('你已出局，可旁观或直接结算。')
      }
    } catch (err) {
      console.error(err)
      toast('这一步没有生效，已恢复到行动前。')
    } finally {
      if (token === session) {
        busy = false
        fast = false
        view.fx = null
        $('cue').innerHTML = ''
        draw()
        if (state.phase === 'end') {
          auto = false
          audio.cue('end')
          showResult()
        } else if (!dialog.open) prompt()
      }
    }
  }
  function command(a) {
    if (busy || !state || state.phase === 'end' || current(state).id !== seat(state) || auto) return
    if (state.me == null) return runLoop(a)
    busy = true
    hide()
    target = null
    nums = []
    draw()
    if (a.type === 'mini') host.send('mini')
    else host.send('move', a)
  }

  function stopMini() {
    if (mini) cancelAnimationFrame(mini.frame)
    mini = null
  }
  function startMini() {
    const duck = state.prompt === 'duck'
    const count = duck ? 9 : 3,
      verb = duck ? '抓到' : '接住'
    const rows = Array.from({ length: count }, (_, i) =>
      button(
        'hit:' + i,
        '<small>' + (i + 1) + '</small>' + (duck ? '<i class="duckling"><em></em></i>' : ''),
        duck ? 'hole' : 'lane',
        false,
        'aria-label="第 ' + (i + 1) + (duck ? ' 格' : ' 道') + '"'
      )
    ).join('')
    show(
      'mini',
      duck ? '抓黄鸭' : '金币屋',
      `<div class="minihead"><b id="miniHits">${verb} 0 / 12</b><b id="miniClock">8.0 秒</b></div><progress max="8000" id="time" value="8000"></progress><div class="${duck ? 'holes' : 'lanes'}">${rows}${duck ? '' : '<div class="basket" aria-hidden="true"></div>'}</div>`,
      'miniDialog'
    )
    const cells = [...dialog.querySelectorAll(duck ? '.hole' : '.lane')]
    const targets = state.targets
    const answers = Array(12).fill(-1)
    mini = { t: 8000, score: 0, spot: -1, prev: 0, refresh: 0, frame: 0 }
    const done = () => {
      const n = mini.score
      stopMini()
      command(targets ? { type: 'arcade', numbers: answers } : { type: 'arcade', n })
    }
    const score = () => {
      mini.score++
      audio.cue('hit')
      $('miniHits').textContent = verb + ' ' + mini.score + ' / 12'
    }
    if (duck && targets) {
      let slot = -1
      mini.advance = () => {
        const index = Math.min(11, Math.floor(((8000 - mini.t) * 12) / 8000))
        if (index === slot) return
        if (slot >= 0) cells[targets[slot]].classList.remove('lit')
        slot = index
        cells[targets[slot]].classList.add('lit')
      }
      mini.hit = (i) => {
        if (answers[slot] !== -1) return
        answers[slot] = i
        cells[targets[slot]].classList.remove('lit')
        if (i === targets[slot]) score()
      }
      mini.advance()
    } else if (duck) {
      const next = () => {
        if (mini.spot >= 0) cells[mini.spot].classList.remove('lit')
        mini.spot = (mini.spot + 1 + Math.floor(Math.random() * 8)) % 9
        cells[mini.spot].classList.add('lit')
        mini.refresh = 880
      }
      next()
      mini.hit = (i) => {
        if (i !== mini.spot) return
        score()
        if (mini.score >= 12) return done()
        next()
      }
      mini.advance = (dt) => {
        mini.refresh -= dt
        if (mini.refresh <= 0) next()
      }
    } else {
      const stage = dialog.querySelector('.lanes'),
        basket = stage.querySelector('.basket')
      const drops = Array.from({ length: 12 }, (_, i) => {
        const lane = targets?.[i] ?? Math.floor(Math.random() * 3)
        const el = document.createElement('span')
        el.className = 'drop'
        el.innerHTML = item(17)
        cells[lane].appendChild(el)
        el.hidden = true
        return { el, lane, i, start: i * 560, over: false }
      })
      mini.hit = (i) => {
        if (i < 0 || i >= 3) return
        mini.spot = i
        basket.style.left = ((i + 0.5) * 100) / 3 + '%'
        cells.forEach((cell, j) => cell.classList.toggle('lit', j === i))
      }
      mini.hit(1)
      const move = (e) => {
        if (!mini || (e.type === 'pointermove' && !e.buttons)) return
        const box = stage.getBoundingClientRect()
        mini.hit(Math.max(0, Math.min(2, Math.floor((3 * (e.clientX - box.left)) / box.width))))
      }
      stage.addEventListener('pointerdown', move)
      stage.addEventListener('pointermove', move)
      mini.advance = () => {
        const elapsed = 8000 - mini.t
        for (const d of drops) {
          if (d.over || elapsed < d.start) continue
          const f = (elapsed - d.start) / 1490
          d.el.hidden = false
          d.el.style.top = 6 + 77 * (0.54 * f + 0.46 * f * f) + '%'
          if (f >= 1) {
            d.el.hidden = true
            d.over = true
            answers[d.i] = mini.spot
            if (mini.spot === d.lane) {
              score()
              basket.animate?.(
                [{ transform: 'translateX(-50%) scaleY(.78)' }, { transform: 'translateX(-50%)' }],
                170
              )
            }
          }
        }
      }
    }
    function tick(now) {
      if (!mini) return
      const m = mini,
        dt = !m.prev || document.hidden ? 0 : Math.min(100, now - m.prev)
      m.prev = now
      m.t -= dt
      m.advance(dt)
      if (m.t <= 0 || (!targets && m.score >= 12)) return done()
      $('time').value = m.t
      $('miniClock').textContent = (m.t / 1000).toFixed(1) + ' 秒'
      m.frame = requestAnimationFrame(tick)
    }
    mini.frame = requestAnimationFrame(tick)
  }
  function handle(str) {
    const [key, arg, v] = str.split(':'),
      n = Number(arg)
    if (key === 'close') {
      closeModal()
      return
    }
    if (key === 'leave') return askLeave()
    if (key === 'leaveNow') return host.leave()
    if (host && host.action(key, n)) return
    if (key === 'new') {
      config()
      return
    }
    if (['count', 'level', 'days', 'face'].includes(key)) {
      setup[key === 'face' ? 'avatar' : key] = n
      const pos = dialog.querySelector('.sheetBody').scrollTop
      config()
      dialog.querySelector('.sheetBody').scrollTop = pos
      return
    }
    if (key === 'launch') {
      try {
        launch(
          fresh({ ...setup, name: setup.name.trim(), seed: crypto.getRandomValues(new Uint32Array(1))[0] })
        )
      } catch (e) {
        console.error(e)
        toast('无法开局，请重新选择角色。')
      }
      return
    }
    if (key === 'continue' && saved) {
      launch(saved)
      return
    }
    if (key === 'guide') {
      show('guide', '环游手册', ui.guide(n, host?.online), 'large')
      return
    }
    if (key === 'sound' || key === 'music') {
      prefs[key] = !prefs[key]
      audio.cue('toggle')
      preferences()
      if (modal === 'menu') manage()
      else toast((key === 'sound' ? '音效' : '音乐') + (prefs[key] ? '已开启' : '已关闭'))
      return
    }
    if (!state) return
    switch (key) {
      case 'home':
        home()
        return
      case 'pause':
      case 'menu':
        manage()
        return
      case 'in':
        view.zoom(1.24)
        return
      case 'out':
        view.zoom(1 / 1.24)
        return
      case 'all':
        view.setMode('all')
        return
      case 'follow':
        view.setMode('follow')
        return
      case 'index':
        show('index', '校园地图', ui.indexPage(visible), 'large')
        return
      case 'inspect':
        returnPage = 'index'
        view.selected = n
        show('detail', board[n].name, ui.detail(visible, n))
        return
      case 'auto':
      case 'take':
        hide()
        fast = false
        auto = key === 'take' ? false : !auto
        if (!busy) runLoop()
        else draw(visible)
        return
      case 'speed':
      case 'pace':
        prefs.speed = key === 'speed' ? n : prefs.speed === 8 ? 1 : prefs.speed * 2
        preferences()
        if (modal === 'menu') manage()
        else toast('行动速度 ' + prefs.speed + '×')
        return
      case 'calendar': {
        const s = visible
        show(
          'calendar',
          '校园日历',
          `<h3>第 ${s.day} 天　·　共 ${s.days} 天</h3><div class="detailrow">${item(18)}<div><b>卡牌补给</b><p>${s.day + 3 - ((s.day - 1) % 3) > s.days ? '本局补给已全部发放。' : '第 ' + (s.day + 3 - ((s.day - 1) % 3)) + ' 天每人获得一张随机卡。'}</p></div></div><div class="detailrow">${item(19)}<div><b>奖池 ${format(s.pot)}</b><p>第 ${nextDraw(s)} 天开奖，已有 ${s.ticketCount ?? s.tickets.length} 注。${s.lastDraw ? '上期号码 ' + s.lastDraw.num + '。' : ''}</p></div></div>`
        )
        return
      }
      case 'rank':
        show('rank', '资产排名', ui.standings(visible), 'large')
        return
      case 'profile':
        show('profile', '个人账本', ui.profile(visible, visible.players[n]))
        return
      case 'log':
        show('log', '对局账本', ui.history(visible, n || 0))
        return
      case 'result':
        showResult()
        return
      case 'card':
        if (!target) card(arg)
        return
      case 'listTarget': {
        const k = target.key
        target = null
        draw()
        if (k === 'fly') prompt()
        else card(k)
        return
      }
      case 'cancelTarget':
        target = null
        view.setMode('follow')
        draw()
        return
      case 'aim':
        aim(arg)
        return
      case 'fast':
      case 'fastend':
        if (key === 'fastend' && !state.players[0].out) return
        hide()
        fast = true
        if (!busy) runLoop()
        return
      case 'decide':
        prompt()
        return
    }
    if (busy || auto || state.phase === 'end') return
    switch (key) {
      case 'n':
        count = n
        draw()
        return
      case 'roll':
        if (state.phase === 'roll' && !target) command({ type: 'roll', n: current(state).slow ? 1 : count })
        return
      case 'use':
        command({ type: 'card', key: arg, target: v === undefined ? null : +v })
        return
      case 'pass':
      case 'bail':
      case 'pair':
        command({ type: key })
        return
      case 'fly':
      case 'buy':
      case 'quiz':
      case 'oracle':
      case 'arcade':
        command({ type: key, n })
        return
      case 'shop':
        command({ type: key, key: arg })
        return
      case 'number':
        nums = nums.includes(n) ? nums.filter((a) => a !== n) : [...nums, n]
        prompt()
        return
      case 'tickets':
        command({ type: 'lotto', numbers: nums })
        return
      case 'buyStock':
      case 'sellStock':
        command({ type: 'market', target: n, n: key === 'buyStock' ? 1 : -current(state).shares[n] })
        return
      case 'play':
        if (state.me != null) command({ type: 'mini' })
        else startMini()
        return
      case 'hit':
        mini?.hit(n)
        return
    }
  }
  try {
    await ready(root)
  } catch (e) {
    root.querySelector('.entry').textContent = '美术素材载入失败，请重新打开游戏。'
    throw e
  }
  root.addEventListener('input', (e) => {
    if (e.target.id === 'playerName') setup.name = e.target.value
  })
  root.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]')
    if (!btn || btn.disabled) return
    audio.unlock()
    if (!btn.dataset.act.startsWith('hit:')) audio.cue('tap')
    handle(btn.dataset.act)
  })
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault()
    closeModal()
  })
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeModal()
  })
  // Closing a nested native dialog can move focus back to the outer table.
  // Listen at document level while the table is open, including after a roll.
  document.addEventListener('keydown', (e) => {
    if (host && !host.active) return
    if (host) e.stopPropagation()
    const origin = e.composedPath()[0]
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || origin.matches?.('input')) return
    if (mini && /^[1-9]$/.test(e.key)) {
      mini.hit(+e.key - 1)
      return
    }
    if (mini && state.prompt === 'coin' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault()
      mini.hit(mini.spot + (e.key === 'ArrowLeft' ? -1 : 1))
      return
    }
    if (dialog.open || !state) return
    if (e.key === 'Escape') {
      if (host) e.preventDefault()
      handle(target ? 'cancelTarget' : 'menu')
      return
    }
    if (e.code === 'Space' && origin.tagName !== 'BUTTON') {
      e.preventDefault()
      audio.unlock()
      handle('roll')
    }
    if ((e.key === '1' || e.key === '2') && !target) handle('n:' + e.key)
  })

  function askLeave() {
    if (!host) return
    if (state?.me >= 0 && state.phase !== 'end') {
      show(
        'leave',
        '要离开牌桌吗？',
        '<p>离桌会结束本局，其他玩家将回到候桌区。</p><div class="actions">' +
          button('close', '继续游戏', 'minor') +
          button('leaveNow', '确认离桌', 'primary') +
          '</div>'
      )
    } else host.leave()
  }
  function recover(message) {
    if (state?.me != null && busy) {
      session++
      busy = false
      view.fx = null
      $('cue').innerHTML = ''
      draw()
      if (!dialog.open) prompt()
    }
    toast(message)
  }

  // Only animate a contiguous move. After reconnecting or missing a revision,
  // take the latest server snapshot without replaying another seat's input.
  async function update(next, previous) {
    const s = next.game
    if (!s) return home()
    if (!state || state.phase === 'end' || state.me !== s.me || previous?.rev + 1 !== next.rev)
      return launch(s)
    const token = ++session
    const frame = structuredClone(state)
    state = s
    target = null
    nums = []
    busy = true
    view.fx = null
    $('cue').innerHTML = ''
    if (s.targets && s.me === next.turn) {
      busy = false
      draw()
      startMini()
      return
    }
    if (!dialog.open && !document.hidden) {
      if (view.mode === 'target') view.setMode('follow')
      for (const e of next.events) {
        if (token !== session || dialog.open || document.hidden) break
        const p = frame.players[e.id]
        if (e.type === 'step' || e.type === 'travel') p.pos = e.i
        if (e.type === 'cash' || e.type === 'rent') {
          p.cash += e.amount
          if (e.other != null) frame.players[e.other].cash -= e.amount
        }
        if (e.type === 'build' || e.type === 'demolish' || e.type === 'place') frame.tiles[e.i] = s.tiles[e.i]
        if (e.text) frame.log.unshift({ text: e.text, day: frame.day, id: e.id })
        await play(e, frame, token, current(frame).id !== seat(s))
      }
    }
    if (token !== session) return
    busy = false
    view.fx = null
    $('cue').innerHTML = ''
    draw()
    if (s.phase === 'end') showResult()
    else if (!dialog.open) prompt()
  }
  window.addEventListener('resize', () => view.resize())
  if (!host) home()
  return {
    home,
    update,
    recover,
    cancel() {
      if (dialog.open) closeModal()
      else if (state) handle(target ? 'cancelTarget' : 'menu')
      else askLeave()
    },
    close() {
      reset()
      audio.close()
    },
  }
}
