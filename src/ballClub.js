import { $ } from './engine.js'
import { ballMatch, ballStep, playKey, grounds, aimInfo } from './ballGame.js'
import { ballStage, verticalCourt } from './ballStage.js'
import { ringControls } from './duelControls.js'
import skin from './ballClub.css' with { type: 'text' }

const text = (el, value) => {
  if (el.textContent !== String(value)) el.textContent = value
}
const svg = (path) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  path +
  '</svg>'
const icons = {
  football: svg(
    '<circle cx="12" cy="12" r="10"/><path d="m12 7 4.7 3.4-1.8 5.5H9.1l-1.8-5.5Z" fill="currentColor"/><path d="M12 2v5m-10 2 5.6 1.8M6 20l3.3-4.6M18 20l-3.3-4.6M22 9l-5.6 1.8"/>',
  ),
  basketball: svg(
    '<circle cx="12" cy="12" r="10"/><path d="M5 5l14 14M5 19 19 5M2 11a11 11 0 0 1 11 11M11 2a11 11 0 0 0 11 11"/>',
  ),
  friends: svg(
    '<circle cx="9" cy="8" r="3.4"/><path d="M2 20v-1q0-5 7-5t7 5v1M15 5q6 3 0 6m3 4q4 .5 4 5"/>',
  ),
  target: svg(
    '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/>',
  ),
  pair: svg(
    '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M8 15h8"/>',
  ),
  play: svg('<path d="M5 3 21 12 5 21Z" fill="currentColor"/>'),
  back: svg('<path d="M20 12H4m7-7-7 7 7 7"/>'),
  menu: svg('<path d="M8 5v14m8-14v14" stroke-width="4"/>'),
  eye: svg('<rect x="2" y="5" width="15" height="14" rx="3"/><path d="m17 10 5-3v10l-5-3"/>'),
  pin: svg('<path d="M19 10q0 5-7 12-7-7-7-12a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>'),
}
const levels = ['轻松', '标准', '进阶']
function shell() {
  const sheet = document.createElement('style')
  sheet.textContent = skin
  document.head.append(sheet)
  for (const b of document.querySelectorAll('#sportMap [data-sport]'))
    b.insertAdjacentHTML('afterbegin', icons[b.dataset.sport])
  document.body.insertAdjacentHTML(
    'beforeend',
    `
    <section id="club" hidden aria-label="东校球赛">
      <div id="clubHome">
        <header><div class="clubLogo"><i>EC</i><div>东校球赛<small>EAST CAMPUS</small></div></div>
          <button id="sportExit">${icons.back} 返回校园</button></header>
        <div id="clubSheet">

          <div id="sportTitle"><h1></h1><em></em></div>
          <div id="sportVenue">${icons.pin}<span></span></div>
          <div class="clubStart"><button id="sportCPU">${icons.play}单人开赛</button>
            <button id="sportLevel" title="切换电脑难度"><i></i><span></span>⌄</button></div>
          <div id="clubModes">
            <button id="sportLocal" title="同屏共用一副键盘">${icons.pair}<span>同屏双人</span></button>
            <button id="sportFriends">${icons.friends}好友约战</button>
            <button id="sportPractice">${icons.target}自由练习</button>
          </div>
          <footer><button id="sportHelp"><b>?</b> 操作指南</button><span id="sportTip"></span></footer>
        </div>
      </div>
      <div id="clubMatch" hidden>
        <canvas id="courtInk" aria-hidden="true"></canvas>
        <div id="sportTools"><button id="sportCamera" aria-label="切换全景与跟随视角" title="切换视角 C">${icons.eye}</button>
          <button id="sportMenu" aria-label="比赛菜单" title="菜单 Esc">${icons.menu}</button></div>
        <div id="sportScore">
          <div id="squad0"><span></span><b>0</b></div>
          <div id="shotTime"><small></small><b></b></div>
          <div id="squad1"><b>0</b><span></span></div>
        </div>
        <div id="sportMode"><b></b><span></span></div>
        <div id="sportEvent" role="status" hidden></div>
        <div id="sportBanner" hidden><strong></strong><span></span></div>
        <div id="clubKeys"><b></b><span></span></div>
        <div id="courtTouch">
          <div id="courtPad" aria-label="移动摇杆"><i></i><b></b></div>
          <div id="courtButtons"></div>
        </div>
      </div>
      <div id="sportModal" hidden>
        <section role="dialog" aria-labelledby="sportHeadline" aria-modal="true">
          <small></small><h2 id="sportHeadline"></h2>
          <div id="sportDesc"></div><div id="sportActions"></div>
        </section>
      </div>
    </section>`,
  )
}
function signal(ac, event) {
  if (!ac || !event) return
  const cue = {
    go: [980, 1310],
    score: [493, 660, 740, 988],
    shoot: [140, 75],
    pass: [153],
    iron: [327, 493],
    glass: [197],
    block: [182, 116],
    steal: [277, 370],
    whistle: [1150, 1390],
    end: [740, 622, 494, 988],
    bounce: [105],
  }[event]
  if (!cue) return
  for (const [i, n] of cue.entries()) {
    const punch = n < 200,
      at = ac.currentTime + i * (punch ? 0.03 : 0.087)
    const osc = ac.createOscillator(),
      gain = ac.createGain()
    osc.type = punch ? 'sine' : 'triangle'
    osc.frequency.setValueAtTime(n, at)
    if (punch) osc.frequency.exponentialRampToValueAtTime(n * 0.35, at + 0.071)
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(
      event === 'bounce' ? 0.029 : punch ? 0.088 : 0.044,
      at + 0.009,
    )
    gain.gain.exponentialRampToValueAtTime(0.0001, at + (punch ? 0.105 : 0.241))
    osc.connect(gain).connect(ac.destination)
    osc.start(at)
    osc.stop(at + 0.25)
  }
}
function orient(bits) {
  if (!verticalCourt()) return bits
  // Portrait camera points down the long axis: screen up is positive X.
  const { left, right, up, down } = playKey
  return (
    (bits & ~15) |
    (bits & left ? up : 0) |
    (bits & right ? down : 0) |
    (bits & up ? right : 0) |
    (bits & down ? left : 0)
  )
}
function attackArrow(t) {
  return verticalCourt() ? (t ? '↓' : '↑') : t ? '←' : '→'
}
export function ballClub({ canPlay, release, style, unlock, audio, toast, openFriends, getLink }) {
  shell()
  const root = $('club'),
    homePanel = $('clubHome'),
    match = $('clubMatch'),
    modal = $('sportModal')
  const near = $('courtGate')
  let sport = 'football',
    mode = '',
    level = 1,
    game,
    view,
    watching = false,
    actor,
    slot = 0,
    fraction = 0,
    overlay = '',
    names = [],
    wide = false
  let localCourt,
    eventId = 0,
    bounce = 0,
    lastControls = ''
  const online = () => mode === 'online'
  const hoop = () => sport === 'basketball'
  const isTouch = () => matchMedia('(pointer:coarse), (max-width:680px)').matches
  const controls = ringControls({
    active: () => !!mode,
    local: () => mode === 'pair',
    enabled: () => mode !== 'home' && !overlay && game.stage !== 'end',
    menu,
    unlock,
    send: (held, pressed) => {
      if (online()) getLink().keys(held, pressed)
    },
    scheme: {
      prefix: 'court',
      key: playKey,
      orient,
      camera,
      leftKeys: {
        KeyW: 'up',
        KeyS: 'down',
        KeyA: 'left',
        KeyD: 'right',
        KeyF: 'shoot',
        Space: 'shoot',
        KeyG: 'pass',
        KeyR: 'skill',
        ShiftLeft: 'sprint',
        ShiftRight: 'sprint',
      },
      rightKeys: {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        KeyJ: 'shoot',
        KeyK: 'pass',
        KeyL: 'skill',
        KeyI: 'sprint',
      },
      buttons: [
        ['sprint', '冲刺'],
        ['skill', '变向'],
        ['pass', '传球'],
        ['shoot', '射门'],
      ],
    },
  })
  const actions = Object.fromEntries([...$('courtButtons').children].map((b) => [b.dataset.action, b]))
  function gate(kind) {
    if (kind === localCourt) return
    localCourt = kind
    near.hidden = !kind
    if (kind)
      near.firstElementChild.innerHTML =
        icons[kind] + (kind === 'football' ? '踢足球 · 3V3' : '打篮球 · 2V2')
  }
  function hide() {
    overlay = ''
    modal.hidden = true
    match.inert = homePanel.inert = false
    $('sportActions').replaceChildren()
  }
  function enter(kind, type, people, index = 0, controllers) {
    if (!mode) release()
    if (online()) getLink().leave()
    hide()
    controls.reset()
    mode = type
    sport = kind
    watching = index < 0
    actor = controllers?.[index]
    slot = watching ? 0 : actor == null ? index : actor % 2
    fraction = eventId = bounce = 0
    lastControls = ''
    wide = watching || !!controllers || mode === 'pair'
    game = ballMatch(kind, type === 'online' ? 'versus' : type, level)
    view ??= ballStage($('courtInk'))
    view.dress(
      kind,
      controllers
        ? Array.from(
            { length: kind === 'football' ? 6 : 4 },
            (_, i) => people[controllers.indexOf(i)]?.look,
          )
        : people
          ? people.map((p) => p.look)
          : [style(), 3],
    )
    document.body.classList.add('inClub')
    root.hidden = false
    root.dataset.sport = kind
    homePanel.hidden = mode !== 'home'
    match.hidden = mode === 'home'
    match.classList.toggle('clubPair', mode === 'pair')
    $('sportCamera').hidden = mode === 'pair'
    $('sportCamera').setAttribute('aria-pressed', String(wide))
    $('sportMenu').title = online() ? '比赛菜单 · 联机不暂停' : '暂停比赛 · Esc'
    $('sportEvent').hidden = $('sportBanner').hidden = true
    if (mode !== 'home') {
      unlock()
      names = controllers
        ? ['蓝队', '红队']
        : people
          ? people.map((p) => p.name)
          : mode === 'pair'
            ? ['蓝队 1P', '红队 2P']
            : mode === 'practice'
              ? ['命中', '出手']
              : ['我', '电脑']
      for (const i of [0, 1]) text($('squad' + i).querySelector('span'), names[i])
      hud(game)
    }
  }
  function home(kind = sport) {
    if (!mode && getLink()?.waiting) return toast('已发出约战，请先等候或撤回')
    if (!mode && !canPlay()) return toast('请先下副驾、结束当前比赛或取消报名')
    enter(kind, 'home')

    const b = hoop()
    text($('sportTitle').firstElementChild, b ? '全场篮球' : '草地足球')
    text($('sportTitle').lastElementChild, b ? '2V2' : '3V3')
    text(
      $('sportVenue').lastElementChild,
      (b ? '东区篮球场　·　先得 11 分' : '真草体育场　·　先入 3 球') + '　·　2 分钟',
    )
    text($('sportTip'), '按住' + (isTouch() ? (b ? '投篮' : '射门') : ' F ') + '蓄力，绿区松开')
    text($('sportLocal').lastElementChild, isTouch() ? '键盘双人' : '同屏双人')
    $('sportFriends').hidden = !getLink()
    showLevel()
    $('sportCPU').focus({ preventScroll: true })
  }
  function showLevel() {
    text($('sportLevel').querySelector('span'), levels[level])
    $('sportLevel').dataset.level = level
  }
  function exit() {
    if (online()) getLink().leave()
    mode = ''
    controls.reset()
    hide()
    root.hidden = true
    document.body.classList.remove('inClub')
    getLink()?.showOffer()
  }
  function friends() {
    exit()
    openFriends(sport)
  }
  function card(type, headline, html, choices, sub) {
    overlay = type
    controls.reset()
    modal.hidden = false
    match.inert = homePanel.inert = true
    text(modal.querySelector('small'), sub || '东校球赛　/　' + grounds[sport].name)
    text($('sportHeadline'), headline)
    $('sportDesc').innerHTML = html
    $('sportActions').replaceChildren()
    for (const [label, handler, id] of choices) {
      const button = document.createElement('button')
      if (id) button.id = id
      button.textContent = label
      button.onclick = handler
      $('sportActions').append(button)
    }
    modal.querySelector('section').scrollTop = 0
    $('sportActions').firstChild.focus({ preventScroll: true })
  }
  function help() {
    const b = hoop()
    const rules = b
      ? '<p>弧内 2 分，弧外 3 分，16 秒内要出手。贴近篮筐自动上篮，空位冲刺至篮下出手能扣篮。防守时贴身干扰，起跳封盖，投失后冲向黄色落点抢板。</p>'
      : '<p>每队两名场上球员和一名自动门将。蓄力时沿球门宽度选角，松开方向键自动瞄准。冲刺时传球能把球送到队友前方。场边有反弹板。</p>'
    card(
      'help',
      '操作指南',
      `
      <div class="clubRule"><b>移动</b><span>WASD 或摇杆，按住 Shift 冲刺</span>
      <b>进攻</b><span>按住 F，绿区松开${b ? '投篮' : '射门'}。G 传球，R ${b ? '变向突破' : '变向过人'}。传球后自动换人。</span>
      <b>防守</b><span>F ${b ? '盖帽或抢板' : '伸脚抢断'}，G 换人，R ${b ? '抢断' : '按住跟防'}。</span>
      <b>同屏 2P</b><span>方向键移动，J / K / L 对应 F / G / R，I 冲刺。</span></div>
      ${rules}<p>自由练习不限时。正式比赛两分钟，先到目标分提前结束。同分进入加时，下一次得分获胜。C 切换镜头，Esc 打开菜单。</p>`,
      [[mode === 'home' ? '知道了' : '返回菜单', menu, 'sportGot']],
    )
  }
  function menu() {
    if (overlay === 'end') return exit()
    if (overlay && (overlay !== 'help' || mode === 'home')) return hide()
    if (mode === 'home') return exit()
    const confirm = watching
      ? '退出不影响比赛'
      : online()
        ? '对局继续计时。现在离开将判负。'
        : '比赛已暂停。'
    const choices = [['继续比赛', hide, 'sportResume']]
    if (!online()) choices.push(['重新开始', () => enter(sport, mode), 'sportRestart'])
    choices.push(['操作指南', help, 'sportGuide'])
    if (!online()) choices.push(['选择玩法', () => home(), 'sportHome'])
    choices.push([watching ? '退出观战' : online() ? '认输离场' : '返回校园', exit, 'sportQuit'])
    card('pause', online() ? '联机比赛' : '暂停', confirm, choices)
  }
  function finish() {
    const stats = game.stats
    const name = watching ? '比赛结束' : game.winner === slot ? '胜利' : '惜败'
    const label = mode === 'pair' ? (game.winner ? '红队' : '蓝队') + '获胜' : name
    const rows = [
      ['出手', 'shots'],
      ['命中', 'made'],
      ['成功传球', 'passes'],
      ['抢断', 'steals'],
      [hoop() ? '盖帽' : '封堵与扑救', 'blocks'],
    ]
    if (hoop()) rows.push(['篮板', 'boards'])
    const table = rows
      .map(
        ([title, k]) =>
          '<div><b>' + stats[0][k] + '</b><span>' + title + '</span><b>' + stats[1][k] + '</b></div>',
      )
      .join('')
    card(
      'end',
      label + '　' + game.score.join(' ∶ '),
      '<div id="sportStats">' + table + '</div>',
      online()
        ? [
            ['再约一场', friends],
            ['返回校园', exit, 'sportQuit'],
          ]
        : [
            ['再来一局', () => enter(sport, mode), 'sportAgain'],
            ['选择玩法', () => home()],
            ['返回校园', exit, 'sportQuit'],
          ],
      '蓝队　 / 　' + (game.reason === '认输' ? '对手认输' : game.reason) + '　 / 　红队',
    )
  }
  function camera() {
    if (mode === 'pair') return
    wide = !wide
    $('sportCamera').setAttribute('aria-pressed', String(wide))
  }

  near.onclick = () => home(localCourt)
  $('sportExit').onclick = exit
  $('sportCPU').onclick = () => enter(sport, 'cpu')
  $('sportLocal').onclick = () => enter(sport, 'pair')
  $('sportPractice').onclick = () => enter(sport, 'practice')
  $('sportLevel').onclick = () => {
    level = (level + 1) % levels.length
    showLevel()
  }
  $('sportFriends').onclick = friends
  $('sportMenu').onclick = menu
  $('sportCamera').onclick = camera
  $('sportHelp').onclick = help
  function banner(head = '', sub = '') {
    const el = $('sportBanner')
    el.hidden = !head
    if (head) {
      text(el.firstElementChild, head)
      text(el.lastElementChild, sub)
    }
  }
  function legend(g) {
    const h = g.hoop,
      p = g.players[g.active[slot]],
      b = g.ball
    const offense = g.offense === slot
    const shot = h ? (b.type === 'miss' ? '抢板' : offense ? '投篮' : '盖帽') : offense ? '射门' : '抢断'
    let main = shot
    if (h && b.owner === p.id) {
      const { lay, dunk } = aimInfo(g, p)
      if (lay) main = dunk && controls.held[0] & playKey.sprint ? '扣篮' : '上篮'
    }
    const skill = offense ? '变向' : h ? '抢断' : '跟防'
    const pass = offense ? '传球' : '换人'
    const arrow = attackArrow(slot)
    const combo = [main, pass, skill, arrow].join('')
    if (combo === lastControls) return
    lastControls = combo
    text(actions.shoot, main)
    text(actions.pass, pass)
    text(actions.skill, skill)
    const pair = mode === 'pair'
    text(
      $('clubKeys').firstElementChild,
      watching
        ? '观战中'
        : pair
          ? '同屏双人'
          : (offense ? '进攻 ' : '防守 ') + (offense ? arrow : attackArrow(1 - slot)),
    )
    text(
      $('clubKeys').lastElementChild,
      pair
        ? '1P  WASD  ·  F G R  ·  Shift　　 2P  方向键  ·  J K L  ·  I'
        : 'WASD  移动　 Shift  冲刺　 F  ' + main + '　 G  ' + pass + '　 R  ' + skill + '　 C  视角',
    )
  }
  function hud(g, session) {
    const practice = mode === 'practice'
    const count = practice ? [g.stats[0].made, g.stats[0].shots] : g.score
    for (const i of [0, 1]) {
      const squad = $('squad' + i)
      text(squad.querySelector('b'), count[i])
      squad.classList.toggle('hasBall', !practice && g.offense === i)
    }
    const remain = Math.ceil(g.left / 60)
    const time = $('shotTime')
    const clock = g.hoop && !practice && g.stage === 'play'
    time.classList.toggle('urgent', clock && g.clock < 240)
    text(time.firstElementChild, clock ? '进攻 ' + Math.ceil(g.clock / 60) : g.hoop ? '2 V 2' : '3 V 3')
    text(
      time.lastElementChild,
      practice
        ? '练习'
        : g.extra
          ? '加时'
          : Math.floor(remain / 60) + ':' + String(remain % 60).padStart(2, '0'),
    )
    text(
      $('sportMode').firstElementChild,
      online()
        ? '好友约战　' + (session ? Math.round(session.ping) + ' ms' : '')
        : practice
          ? '自由练习'
          : mode === 'pair'
            ? '同屏双人'
            : '单人 · ' + levels[level],
    )
    text(
      $('sportMode').lastElementChild,
      watching
        ? '观战 · 蓝队 / 红队'
        : mode === 'pair'
          ? '蓝 ' + attackArrow(0) + '　红 ' + attackArrow(1)
          : (slot ? '红队' : '蓝队') + '  攻向 ' + attackArrow(slot),
    )
    const point = g.stage === 'point' && !session?.lag
    match.classList.toggle('celebrate', point)
    match.classList.toggle('nearGoal', point && g.scorer === 1)
    if (session?.lag) banner('重连中', '正在同步比赛')
    else if (session && !session.started && !session.done) banner('准备中', '等待双方就位')
    else if (g.stage === 'intro')
      banner(
        practice ? '自由练习' : g.hoop ? '先得 11 分' : '先入 3 球',
        practice
          ? '按住' + (isTouch() ? (g.hoop ? '投篮' : '射门') : ' F ') + '蓄力，绿区松开'
          : mode === 'pair'
            ? '蓝队 ' + attackArrow(0) + '　　红队 ' + attackArrow(1)
            : watching
              ? '观战中'
              : '你是' + (slot ? '红队' : '蓝队') + '，攻向 ' + attackArrow(slot),
      )
    else if (g.stage === 'point')
      banner(
        g.highlight,
        practice
          ? '命中 ' + count[0] + ' / ' + count[1]
          : (g.scorer ? '红队' : '蓝队') + '　' + g.score.join(' ∶ '),
      )
    else if (g.stage === 'reset') banner(g.highlight)
    else banner()
    const notice = $('sportEvent')
    const last = g.events.at(-1)
    const aiming = g.active.some((id, t) => (slot === t || mode === 'pair') && g.players[id].charge)
    notice.hidden =
      aiming || !$('sportBanner').hidden || !last?.text || g.tick - last.t > 80 || g.stage === 'end'
    if (!notice.hidden) {
      text(notice, last.text)
      notice.classList.toggle('orange', last.team === 1)
    }
    for (const e of g.events) {
      if (e.n > eventId) {
        if (g.tick - e.t < 20) signal(audio(), e.type)
        eventId = e.n
      }
    }
    const beat = Math.floor((g.tick * 0.139) / Math.PI + 0.5)
    if (
      g.hoop &&
      g.stage === 'play' &&
      g.ball.owner >= 0 &&
      !g.players[g.ball.owner].charge &&
      beat > bounce
    )
      signal(audio(), 'bounce')
    bounce = beat
    legend(g)
  }
  function blur() {
    if (!mode) return
    controls.reset()
    if (mode !== 'home' && !online() && !overlay && game.stage === 'play') menu()
  }
  addEventListener('blur', blur)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) blur()
  })
  addEventListener('resize', () => {
    if (mode) controls.reset()
  })
  function draw(now, dt) {
    if (!mode || (overlay && !online())) return
    const lobby = mode === 'home'
    let session
    if (online()) {
      session = getLink().view(now)
      if (!session) return
      game = session.view
      if (actor != null && game)
        game = { ...game, active: game.active.map((id, t) => (slot === t ? actor : id)) }
    } else if (!lobby) {
      fraction += dt * 60
      while (fraction >= 1) {
        fraction--
        ballStep(game, controls.held, controls.pressed)
        controls.pressed.fill(0)
      }
    }
    view.draw(game, lobby ? now * 0.001 : game.tick / 60, dt, slot, mode === 'pair', lobby, wide)
    if (lobby) return
    hud(game, session)
    if (game.stage === 'end' && (!session || session.done) && overlay !== 'end') finish()
  }
  return {
    get active() {
      return !!mode
    },
    home,
    gate,
    exit,
    draw,
    online: (kind, people, index, c) => enter(kind, 'online', people, index, c),
  }
}
