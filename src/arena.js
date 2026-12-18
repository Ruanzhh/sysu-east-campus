import { $ } from './engine.js'
import { matchState, fightStep, coach, key } from './duel.js'
import { stage } from './duelStage.js'
import { effects } from './duelEffects.js'
import { ringControls } from './duelControls.js'
import { duelLink } from './duelLink.js'
import { ballClub } from './ballClub.js'
import skin from './duel.css' with { type: 'text' }

const text = (el, value) => {
  if (el.textContent !== String(value)) el.textContent = value
}
const rules =
  '<dl><dt>移动与防御</dt><dd>向前靠近，双点前疾步。按住后退站防，斜下后退蹲防。</dd>' +
  '<dt>轻拳连招</dt><dd>靠近后连按或按住轻拳，命中后接摆拳、回旋踢。挥空不能接段。</dd>' +
  '<dt>下段与跳攻</dt><dd>蹲下加脚攻击下段，站防挡不住。跳起出脚能破蹲防。蹲下出拳可对空。</dd>' +
  '<dt>投技与翻滚</dt><dd>贴身按前＋重拳可摔人。翻滚能穿过攻击，防不住投技。</dd>' +
  '<dt>穿云肘</dt><dd>快速依次按下、前、拳。前后方向随对手位置改变。</dd>' +
  '<dt>旋风腿</dt><dd>快速依次按下、后、脚。可从轻拳衔接。</dd>' +
  '<dt>赤霞三叠</dt><dd>攻击或受击蓄力，满格放三段绝招。血条下方细线是防御力，耗尽会破防。</dd></dl>'
function scoreboard() {
  const corners = [0, 1].map((i) => {
    const b = $('corner' + i),
      energy = $('power' + i)
    b.innerHTML =
      '<div class="ringIdentity"><small></small><b></b><em><i></i><i></i></em></div><div class="lifeOuter"><u></u><i></i><strong></strong></div><div class="guardOuter"><i></i></div>'
    energy.innerHTML = '<span>气</span><b></b><div class="energyOuter"><i></i></div>'
    return {
      who: b.querySelector('small'),
      name: b.querySelector('b'),
      wins: b.querySelectorAll('em i'),
      value: b.querySelector('strong'),
      life: b.querySelector('.lifeOuter i'),
      lag: b.querySelector('u'),
      guard: b.querySelector('.guardOuter i'),
      energy,
      meter: energy.querySelector('i'),
      count: energy.querySelector('b'),
    }
  })
  const banner = $('ringBanner')
  function show(big = '', small = '') {
    banner.hidden = !big
    if (big) {
      text(banner.firstElementChild, big)
      text(banner.lastElementChild, small)
    }
  }
  return {
    set(names, mode, slot, expert) {
      const local = mode === 'pair',
        net = mode === 'online',
        training = mode === 'study'
      corners.forEach((c, i) => {
        text(
          c.who,
          net && i === slot ? '我' : local || net || !i ? i + 1 + 'P' : training ? '陪练' : 'CPU',
        )
        text(c.name, names[i])
      })
      text(
        $('ringMode'),
        training
          ? '自由练习 · 满气'
          : net
            ? '好友约战'
            : local
              ? '本地双人'
              : expert
                ? '人机 · 进阶'
                : '人机 · 标准',
      )
      text(
        $('ringHints'),
        local
          ? '1P　WASD / FG RT HY　　　　2P　方向键 / JK UI LO'
          : 'J K　轻拳脚　　U I　重拳脚　　L　翻滚　　O　绝招',
      )
      text($('ringOptions'), net ? '离场' : '暂停')
      text($('ringPing'), '')
      show()
    },
    update(g, session, slot) {
      for (const [i, p] of g.players.entries()) {
        const c = corners[i]
        const percent = p.hp + '%'
        if (c.life.style.width !== percent) c.life.style.width = c.lag.style.width = percent
        text(c.value, p.hp)
        c.guard.style.width = p.guard + '%'
        c.meter.style.width = p.meter + '%'
        c.energy.classList.toggle('full', p.meter >= 100)
        text(c.count, p.meter === 100 ? '满气' : p.meter + '%')
        for (let j = 0; j < 2; j++) c.wins[j].classList.toggle('win', g.wins[i] > j)
      }
      $('ringButtons')
        .querySelector('[data-action="super"]')
        .classList.toggle('ready', g.players[slot].meter === 100)
      text($('ringRound'), g.practice ? '练习' : '第 ' + g.round + ' 局')
      text($('ringTime'), g.practice ? '∞' : Math.ceil(g.remain / 60))
      if (session) text($('ringPing'), session.lag ? '重连中' : Math.round(session.ping) + ' ms')
      if (session?.lag) show('重连中', '正在同步擂台状态')
      else if (session && !session.started && !session.done) show('准备中', '等待双方就位')
      else if (g.stage === 'intro')
        show(
          g.wait > 42 ? (g.practice ? '自由练习' : '第 ' + g.round + ' 局') : '开 打',
          g.wait > 42 ? (g.practice ? '无限气槽 · 对手不还击' : '三局两胜　/　60 秒') : '',
        )
      else if (g.stage === 'break')
        show(g.reason, g.winner === -1 ? '本局重赛' : corners[g.winner].name.textContent + '　胜')
      else show()
    },
  }
}

export function createArena({ canStart, release, style, unlock, audio, toast, openFriends }) {
  const sheet = document.createElement('style')
  sheet.textContent = skin
  document.head.append(sheet)
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div id="ring" hidden>
  <canvas id="ringEffects" aria-hidden="true"></canvas>
  <section id="dojo">
    <div class="dojoTitle">
      <small>东 校 漫 游　 /　 1 V 1</small>
      <h1>东校<span>擂台</span></h1>
      <p>中央草坪 · 黄昏场</p>
    </div>
    <div class="dojoMenu">
      <div class="dojoMain">
        <button id="ringCPU" class="ringGold"><b>人机切磋</b><small>单人　/　迎战陪练</small></button>
        <button id="ringPair"><b>本地双人</b><small>同一键盘　/　1P 对 2P</small></button>
        <button id="ringFriends"><b>好友约战</b><small>同游房间　/　在线对决</small></button>
      </div>
      <div class="dojoExtra">
        <button id="ringStudy">自由练习</button><button id="ringLevel">陪练 · 标准</button>
        <button class="ringBook">招式表</button><button id="dojoBack">返回校园</button>
      </div>
    </div>
  </section>
  <div id="ringGame" hidden>
    <div id="ringScore">
      <div id="corner0" class="ringSide"></div>
      <div id="ringClock"><small id="ringRound"></small><b id="ringTime">60</b></div>
      <div id="corner1" class="ringSide"></div>
    </div>
    <div id="ringPlace"><span id="ringMode"></span><span id="ringPing"></span></div>
    <div id="ringBanner" hidden><b></b><small></small></div>
    <div id="ringFeet">
      <div class="ringMeter" id="power0"></div>
      <div id="ringHints"></div>
      <div class="ringMeter" id="power1"></div>
    </div>
    <div id="ringActions">
      <button class="ringBook">招式表</button><button id="ringOptions">暂停</button>
    </div>
    <div id="ringTouch">
      <div id="ringPad" aria-label="滑动控制方向"><i>▲</i><i>▶</i><i>▼</i><i>◀</i><b></b></div>
      <div id="ringButtons"></div>
    </div>
  </div>
  <div id="ringVeil" hidden>
    <section id="ringCard">
      <small id="ringOverline"></small>
      <h2 id="ringHeadline"></h2>
      <div id="ringInfo"></div>
      <div id="ringChoices"></div>
    </section>
  </div>
</div>`,
  )
  const score = scoreboard()
  const fx = effects(audio)
  let mode = '',
    game,
    scene,
    bot,
    watching = false,
    slot = 0,
    expert = false,
    overlay = '',
    names = [],
    spare = 0,
    first = false
  const stances = ['不防御', '站立防御', '下蹲防御']
  let practiceGuard = 0
  const online = () => mode === 'online'
  const canPlay = () => !mode && !club.active && canStart()
  const veil = $('ringVeil')
  const club = ballClub({
    canPlay,
    release,
    style,
    unlock,
    audio,
    toast,
    openFriends,
    getLink: () => link,
  })
  const link = __ROOMS__
    ? duelLink({
        canPlay,
        toast,
        exit: () => (club.active ? club.exit() : exit()),
        begin: (people, seat, sport, controllers) =>
          sport ? club.online(sport, people, seat, controllers) : start('online', people, seat),
      })
    : null
  if (link) text($('dojoOpen').querySelector('small'), '练习 · 双人 · 约战　B')
  const input = ringControls({
    active: () => !!mode,
    local: () => mode === 'pair',
    enabled: () => mode !== 'home' && !overlay && game?.stage !== 'end',
    unlock,
    menu,
    send: (held, pressed) => {
      if (online()) link.keys(held, pressed)
    },
  })
  function hideCard() {
    overlay = ''
    $('ringGame').inert = $('dojo').inert = false
    veil.hidden = true
    $('ringChoices').replaceChildren()
    if (mode === 'home') $('ringCPU').focus({ preventScroll: true })
  }
  function card(type, title, overline, info, actions) {
    input.reset()
    overlay = type
    $('ringGame').inert = $('dojo').inert = true
    veil.hidden = false
    text($('ringOverline'), overline)
    text($('ringHeadline'), title)
    $('ringInfo').innerHTML = info
    const buttons = $('ringChoices')
    buttons.replaceChildren()
    for (const [i, [label, action]] of actions.entries()) {
      const b = document.createElement('button')
      b.textContent = label
      if (!i) b.className = 'ringGold'
      b.onclick = action
      buttons.append(b)
    }
    $('ringCard').scrollTop = 0
    buttons.firstChild.focus({ preventScroll: true })
  }
  function enter() {
    if (!mode) release()
    $('ring').hidden = false
    document.body.classList.add('inRing')
    scene ??= stage()
    first = true
    spare = 0
    input.reset()
    hideCard()
    fx.reset()
  }
  function home() {
    if (!mode && link?.waiting) return toast('已发出约战，请先等待应战或撤回')
    if (!mode && !canStart()) return toast('先结束当前比赛或退出其他玩法，再进擂台')
    if (online()) link.leave()
    enter()
    mode = 'home'
    game = matchState()
    $('dojo').hidden = false
    $('ringGame').hidden = true
    scene.dress([style(), 0])
    $('ringFriends').hidden = !link
    $('ringCPU').focus({ preventScroll: true })
  }
  function exit() {
    if (online()) link.leave()
    input.reset()
    mode = ''
    $('ring').hidden = true
    document.body.classList.remove('inRing')
    hideCard()
    link?.showOffer()
  }
  function start(type, people, index = 0) {
    enter()
    unlock()
    mode = type
    watching = index < 0
    slot = Math.max(0, index)
    game = matchState(type === 'study')
    bot = coach(expert)
    names = people
      ? people.map((p) => p.name)
      : [
          type === 'pair' ? '青岚' : '我',
          type === 'pair' ? '赤枫' : type === 'study' ? '训练搭档' : '赤枫',
        ]
    scene.dress(people ? people.map((p) => p.look) : [style(), 0])
    $('dojo').hidden = true
    $('ringGame').hidden = false
    score.set(names, type, watching ? -1 : slot, expert)
    if (type === 'study') setGuard(0)
  }
  function setGuard(i) {
    practiceGuard = i
    text($('corner1').querySelector('b'), stances[i])
  }
  function practiceInput() {
    if (!practiceGuard) return 0
    const [a, b] = game.players
    const back = a.x < b.x ? key.right : key.left
    return practiceGuard === 2 ? key.down | back : back
  }
  function book() {
    const local = mode === 'pair' || mode === 'home'
    card(
      'guide',
      '擂台招式表',
      online() ? '联机中，查阅时比赛继续' : 'EAST CAMPUS　/　练习手册',
      '<p>' +
        (mode === 'home'
          ? '单人或联机　WASD 或方向键移动，J K 轻拳脚，U I 重拳脚，L 翻滚，O 绝招。<br>'
          : '') +
        (local
          ? '同屏 1P　WASD 移动，F G 轻拳脚，R T 重拳脚，H 翻滚，Y 绝招。<br>同屏 2P　方向键移动'
          : 'WASD 或方向键移动') +
        '，J K 轻拳脚，U I 重拳脚，L 翻滚，O 绝招。</p>' +
        rules,
      [['知道了', hideCard]],
    )
  }
  function menu() {
    if (overlay === 'end') return
    if (overlay) return hideCard()
    if (mode === 'home') return exit()
    if (online())
      card(
        'pause',
        '离开擂台？',
        '联机比赛仍在继续',
        watching ? '退出观战不会影响对局。' : '中途离开会判本场认输。',
        [
          ['继续对战', hideCard],
          [watching ? '退出观战' : '认输并退出', exit],
        ],
      )
    else if (mode === 'study')
      card(
        'pause',
        '自由练习',
        '已暂停　/　无限气槽',
        '陪练当前' + stances[practiceGuard] + '。切换防御方式后继续练习。',
        [
          ['继续', hideCard],
          ...stances.map((label, i) => [
            label,
            () => {
              setGuard(i)
              hideCard()
            },
          ]),
          [
            '重置位置',
            () => {
              const guard = practiceGuard
              start('study')
              setGuard(guard)
            },
          ],
          ['选择模式', home],
          ['返回校园', exit],
        ],
      )
    else
      card('pause', '已暂停', '东校擂台', '暂停时双方都不能出招。', [
        ['继续', hideCard],
        ['重新开始', () => start(mode)],
        ['选择模式', home],
        ['返回校园', exit],
      ])
  }
  function finish() {
    const p = game.winner
    const verdict = watching ? names[p] + ' 胜出' : p === slot ? '胜利' : '惜败'
    card(
      'end',
      mode === 'pair' ? names[p] + ' 胜出' : verdict,
      '东校擂台　/　' + game.reason,
      '<strong style="font-size:32px">' + game.wins[0] + '　∶　' + game.wins[1] + '</strong>',
      online()
        ? [
            ['返回校园', exit],
            ['再约一场', friends],
          ]
        : [
            ['再来一局', () => start(mode)],
            ['选择模式', home],
            ['返回校园', exit],
          ],
    )
  }
  function friends() {
    exit()
    openFriends()
  }
  $('dojoBack').onclick = exit
  $('ringCPU').onclick = () => start('cpu')
  $('ringPair').onclick = () => start('pair')
  $('ringStudy').onclick = () => start('study')
  $('ringFriends').onclick = friends
  $('ringOptions').onclick = menu
  $('dojoOpen').onclick = home
  $('ringLevel').onclick = () => {
    expert = !expert
    text($('ringLevel'), expert ? '陪练 · 进阶' : '陪练 · 标准')
  }
  for (const b of document.querySelectorAll('.ringBook')) b.onclick = book
  function blur() {
    if (!mode) return
    input.reset()
    if (!online() && mode !== 'home' && !overlay && game.stage === 'fight') menu()
  }
  addEventListener('blur', blur)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) blur()
  })
  function draw(now, dt) {
    if (club.active) return club.draw(now, dt)
    if (!mode || (overlay && !online() && !first)) return
    const lobby = mode === 'home'
    let session
    if (lobby) game.tick = now * 0.06
    else if (online()) {
      session = link.view(now)
      if (!session) return
      game = session.view
    } else {
      spare += dt * 60
      while (spare >= 1) {
        spare--
        const other = mode === 'pair' ? input.held[1] : mode === 'study' ? practiceInput() : bot(game)
        fightStep(game, [input.held[0], other], input.pressed)
        input.pressed.fill(0)
      }
    }
    scene.draw(game, first ? 0 : dt, fx.update(game, dt), lobby)
    first = false
    if (!lobby) {
      score.update(game, session, slot)
      fx.paint(scene, game, dt)
      if (game.stage === 'end' && (!session || session.done) && overlay !== 'end') finish()
    }
  }
  return {
    home,
    courts: club.home,
    gate: club.gate,
    draw,
    link,
    get active() {
      return !!mode || club.active
    },
  }
}
