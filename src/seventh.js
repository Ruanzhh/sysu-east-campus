import { createYellow } from './yellow/index.js'
import { sideView } from './sideView.js'
import dawn from './theatre/dawn.webp'
import backdrop from './theatre/rain.webp'
import css from './seventh.css' with { type: 'text' }
import { T, $, cam, pi, sin, cos, clamp } from './engine.js'
import { third, storey } from './diningPlan.js'
import { createSet, world, local } from './seventhSet.js'
import { theatreSound } from './seventhSound.js'
import { workbench } from './seventhPlay.js'
import {
  chapter,
  fresh,
  restore,
  GATE,
  CALL,
  LIGHT,
  SOUND,
  FOLD,
  both,
  PLAY,
  ROW,
  BOX,
  SYNC,
  END,
  full,
  scope,
  inspectStub,
} from './seventhRules.js'
import { icon, button, controls, intro, gate, handleObjects } from './seventhProps.js'
import { prompts, scraps } from './seventhScript.js'

const archive = 'east_seventh_v1'
const wrap = (x) => Math.atan2(sin(x), cos(x))
const center = [42, 24.14],
  threshold = [28.64, 24.14],
  hall = [42, 11.74],
  indoor = [24.45, 24.14]
const stops = {
  hall: [...hall, 0, -0.077],
  door: [...threshold, -pi / 2, -0.08],
  inside: [...indoor, -pi / 2, -0.08],
  desk: [24.13, 23.54, 2.31, -0.165],
  lens: [22.41, 25.15, 0, -0.065],
  tape: [22.41, 23.13, pi, -0.073],
  mix: [22.43, 24.14, -pi / 2, -0.122],
  stage: [42, 22.36, 0, 0.036],
  row: [41.19, 12.46, -1.97, -0.28],
  sofa: [20.86, 26.58, 2.04, -0.05],
}
const objects = {
  gate: [26.63, 1.42, 24.14, '检票灯', 'door'],
  desk: [25.34, 1.49, 22.31, '分机桌', 'desk'],
  tape: [22.32, 1.42, 21.19, '开盘机', 'tape'],
  lens: [22.24, 1.46, 26.79, '追光机', 'lens'],
  mix: [20.71, 1.27, 24.14, '音控台', 'mix'],
  lightRule: [42, 2.26, 26.38, '查看留夜灯', 'stage'],
  shade: [42, 2.26, 26.38, '留夜灯', 'stage'],
  seats: [39.62, 1.18, 11.34, '第七排', 'row'],
  cue: [42, 2.26, 26.38, '谢幕就位', 'stage'],
}
function init() {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const entry = document.createElement('button')
  entry.id = 'nightTicket'
  entry.innerHTML = icon('ticket') + 'R · 旧戏票报名'
  entry.title = '不存在的第七排 · 剧场密室 (R)'
  entry.hidden = true
  $('mjDoor').after(entry)
  const layer = document.createElement('section')
  layer.id = 'seventh'
  layer.hidden = true
  layer.style.setProperty('--theatre-art', 'url(' + backdrop + ')')
  layer.style.setProperty('--theatre-dawn', 'url(' + dawn + ')')
  layer.setAttribute('aria-label', '不存在的第七排')
  layer.innerHTML =
    '<div class="act-dim"></div><div class="act-hud"></div><div class="act-bottom"></div><div class="act-float" hidden></div><div class="act-top"></div><div class="act-msg" role="status"></div>'
  document.body.append(layer)
  return [layer, entry]
}
export function createTheatre(host) {
  const [layer, entry] = init(),
    get = (sel) => layer.querySelector('.act-' + sel)
  const yellow = createYellow({ ...host, canStart: () => layer.hidden && host.canStart() })
  const top = get('top'),
    bottom = get('bottom'),
    board = get('float'),
    hud = get('hud'),
    status = get('msg')
  const view = createSet(),
    sfx = theatreSound()
  const player = { q: 42, d: 11.74, angle: 0, look: -0.08, bob: 0 }
  let saved = true,
    state = fresh(),
    playing = false,
    flipped = false,
    screen = '',
    previous = '',
    cursor = 'hall',
    reading = '',
    drag = null
  let lastPaint = -Infinity,
    previousScroll = 0
  let route = [],
    arrive = null,
    keys = {},
    moving = 0,
    step = 0,
    elapsed = 0,
    hideMessage = 0,
    markers = []
  try {
    state = restore(JSON.parse(localStorage.getItem(archive)))
  } catch {
    saved = false
  }
  let readAloud = false,
    ringAt = 0,
    thunderAt = 12,
    baseSave = null
  const bench = workbench({ state, sfx, save, bump, show, move, tell, popup, sting })
  const clearHand = handleObjects(layer, board, bench.drop)
  function sting() {
    if (state.soft) return
    player.haunt = 1
    if (screen === 'desk') board.querySelector('.act-shot')?.classList.add('haunted')
    sfx.play('shadow')
  }
  function save() {
    if (baseSave) for (const k of ['lit', 'soft', 'muted']) baseSave[k] = state[k]
    if (solo) {
      solo.unlocked ||= state.unlocked
      for (const k of ['lit', 'soft', 'muted']) solo[k] = state[k]
    }
    try {
      localStorage.setItem(archive, JSON.stringify(solo || baseSave || state))
      saved = true
    } catch {
      saved = false
    }
  }
  // Invitation progress has its own lifetime. Never upload someone's solo
  // save into a new room, or include unsubmitted guesses in a pose.
  let solo = null
  function progress() {
    return solo ? (baseSave || state).done : 0
  }
  function disconnect() {
    if (!solo) return
    if (!layer.hidden) leave()
    Object.assign(state, solo)
    solo = null
    entry.innerHTML = icon('ticket') + 'R · 旧戏票报名'
    save()
  }
  function sync(value, initial) {
    if (initial) {
      if (playing) leave()
      solo = structuredClone(state)
      Object.assign(state, fresh(), {
        soft: solo.soft,
        lit: solo.lit,
        muted: solo.muted,
        unlocked: solo.unlocked,
      })
      entry.innerHTML = icon('ticket') + 'R · 组队密室报名'
    }
    if (!solo) return
    const active = baseSave || state
    const more = scope(value) & ~active.done
    if (!more && !initial) return
    active.done |= more
    if (active.done & END) active.unlocked = true
    save()
    if (layer.hidden || baseSave) return
    if (screen === 'intro') {
      flipped = !!active.done
      show('intro')
      return
    }
    if (more & END) {
      clearWalk()
      sfx.stop()
      sfx.play('music')
      bench.start('end')
      return
    }
    if (!screen && !route.length) explore()
    const label = [
      [SYNC, '修好音控台'],
      [BOX, '打开水纹匣'],
      [ROW, '取到铜钥匙'],
      [PLAY, '唤出第七排'],
      [SOUND, '接好了录音'],
      [LIGHT, '显出了底片'],
      [FOLD, '读出走台单'],
      [CALL, '接起电话'],
      [GATE, '打开暗门'],
    ].find(([flag]) => more & flag)
    if (label) tell('同伴' + label[1] + '，证物已放入夹页。')
  }
  function tell(message, duration = 4500) {
    clearTimeout(hideMessage)
    status.textContent = message
    if (message)
      hideMessage = setTimeout(() => {
        status.textContent = ''
      }, duration)
  }
  function open() {
    if (!host.atTicket() || yellow.active || !layer.hidden || !host.canStart()) return
    host.release()
    sfx.configure(state, false)
    flipped = !!state.done
    layer.hidden = false
    document.body.classList.add('in-theatre')
    show('intro')
  }
  function leave() {
    clearHand()
    sfx.stop()
    view.stop()
    if (baseSave) {
      Object.assign(state, baseSave)
      baseSave = null
    }
    playing = false
    layer.hidden = true
    document.body.classList.remove('in-theatre')
    clearWalk()
    entry.blur()
    tell('')
    screen = ''
    save()
    host.close()
  }
  function clearWalk() {
    keys = {}
    route = []
    drag = null
    moving = 0
    arrive = null
  }
  function warp(place) {
    const [q, d, angle, look] = stops[place]
    Object.assign(player, { q, d, angle, look, bob: 0 })
    if (place === 'hall' && cam.aspect < 0.98)
      Object.assign(player, { angle: 0.32, d: 10.96, look: -0.242 })
    player.sitting = place === 'sofa'
    cursor = place
  }
  function enter() {
    view.start()
    playing = true
    sfx.configure(state, !(state.done & END))
    sfx.play('page')
    if (state.done & END) sfx.play('morning')
    ringAt = elapsed + 0.7
    warp(state.done & PLAY && !(state.done & ROW) ? 'row' : state.done & GATE ? 'inside' : 'hall')
    show('')
    save()
  }
  function bump(k) {
    state.done |= k
    save()
  }
  function objective() {
    if (['lens', 'tape', 'seats', 'mix', 'cue', 'shade'].includes(screen)) return screen
    if (screen === 'desk' && state.done & CALL && !(state.done & FOLD)) return 'bird'
    return chapter(state.done)
  }
  function popup(title, body, tag = '雨 剧 社　 /　 夹 页') {
    return `<section class="act-doc"><div class="act-label">${tag}</div><h2>${title}</h2>${body}</section>`
  }
  function hintPage() {
    const id = reading,
      steps = state.hints[id] || 0
    const body = prompts[id]
      .slice(0, steps)
      .map((p, i) => '<p><b>' + ['观察', '方向', '完整解法'][i] + '</b>　' + p + '</p>')
      .join('')
    return popup(
      '舞监提示',
      body +
        controls([
          ...(steps < 3 ? [['moreHint', steps === 2 ? '揭晓解法' : '再给一点方向']] : []),
          ['back', '回到现场', 'primary'],
        ]),
      '对讲机　/　' + steps + ' · 3',
    )
  }
  function contents() {
    switch (screen) {
      case 'intro':
        return intro(state, flipped, !!state.done, saved, !!solo)
      case 'gate':
        return gate(state)
      case 'hint':
        return hintPage()
      case 'restart':
        return popup(
          '重新演一遍？',
          '<p>从旧票开始，清空本次摆放与提示。已解锁的排练室会保留。</p>' +
            controls([
              ['cancelRestart', '取消'],
              ['confirmRestart', '从头演出', 'primary'],
            ]),
        )
      case 'menu':
        return popup(
          '排演暂停',
          `<p>${solo ? '同一邀请内共享已解的机关，个人存档独立。新房间可以从头开始。' : saved ? '进度已保存在本机。' : '浏览器无法保存，下次打开可能需要重新开始。'}</p>` +
            controls([
              ['soft', state.soft ? '轻悬疑 · 已减弱' : '沉浸模式'],
              ...(sfx.localVoice() ? [['voice', readAloud ? '关闭本机读白' : '开启本机读白']] : []),
              ...(state.unlocked && !(state.done & END) && !solo ? [['returnBase', '进排练室']] : []),
              ...(solo ? [] : [['restart', '重新演出']]),
              ['leave', '离开礼堂'],
              ['back', '继续', 'primary'],
            ]),
        )
    }
    return bench.contents(screen, previous)
  }
  function show(next, preserve = false) {
    clearHand()
    const oldScroll = board.scrollTop
    const focused = layer.contains(document.activeElement) ? document.activeElement.dataset.act : null
    if (screen !== next) {
      tell('')
      keys = {}
      drag = null
    }
    if (screen !== next) {
      lastPaint = -Infinity
      if (next === 'reveal' || (next === 'echo' && screen === 'cue')) player.revealTime = 0
    }
    screen = next
    const task = screen === 'intro'
    const extra = ['hint', 'book', 'menu'].includes(screen)
    top.innerHTML = task
      ? button('yellow', '黄屋奇案 · 第二声', '', 'title="推理夜展 (Y)"') +
        button('leave', icon('close'), '', 'aria-label="返回校园"')
      : `<div class="act-head">${player.q < 26.33 ? (state.done & END ? '排练室' : '排演室') : '学生活动中心'}</div>` +
        (extra
          ? ''
          : button(
              'lit',
              icon('lamp'),
              '',
              'aria-label="切换照明" title="切换照明" aria-pressed="' + state.lit + '"',
            ) +
            button(
              'audio',
              icon(state.muted ? 'muted' : 'audio'),
              '',
              'aria-label="切换音效" title="切换音效"',
            ) +
            button(
              'book',
              icon('book') + '<span class="act-txt">夹页</span>',
              '',
              'aria-label="证物夹页"',
            ) +
            button('hint', '提示')) +
        (screen ? button('back', icon('close'), '', 'aria-label="关闭"') : button('menu', '暂停'))
    board.hidden = !screen
    board.dataset.view = screen
    board.classList.toggle('act-day', screen === 'end' || (screen === 'intro' && !!(state.done & END)))
    board.innerHTML = contents()
    board.scrollTop = preserve ? oldScroll : 0
    bottom.hidden = !!screen
    hud.hidden = !!screen
    if (!screen) explore()
    if (preserve && focused)
      layer.querySelector('[data-act="' + focused + '"]')?.focus({ preventScroll: true })
  }
  function explore() {
    const done = state.done
    let caption,
      buttons,
      targets = []
    if (!(done & GATE)) {
      targets = ['gate', 'lightRule']
      caption =
        cursor === 'door'
          ? '铜片里夹着一张打过三个孔的票根。'
          : cursor === 'stage'
            ? '舞台上只留了一盏灯。灯座上密密麻麻，刻满了字。'
            : '你的票是第七排。过道两旁，蓝椅一直排到了墙边。'
      buttons =
        cursor === 'door'
          ? [
              ['count', '回过道'],
              ['use-gate', '放上票根', 'primary'],
            ]
          : [
              ...(cursor === 'stage' ? [['count', '回过道']] : [['use-lightRule', '看留夜灯']]),
              ['use-gate', '去舞台右侧验票 ' + icon('arrow'), 'primary'],
            ]
    } else if (done & END) {
      caption = '灯亮着，钥匙在你手里。欢迎回来。'
      buttons = [
        ['sofa', cursor === 'sofa' ? '起身' : '去沙发坐坐'],
        ['music', '放一段唱片'],
        ['mood', '换灯色'],
        ['memory', '重看谢幕'],
        ['menu', solo ? '离开' : '重演 / 离开'],
      ]
    } else if (cursor === 'door' && !(done & CALL) && player.q >= 26.33) {
      caption = scraps.entrance
      buttons = [['cross', '走进暗门', 'primary']]
    } else if (!(done & CALL)) {
      caption = '【右后方 · 急促的铃声】值班室的电话响了。'
      targets = ['desk']
      buttons = [['use-desk', '看分机桌', 'primary']]
    } else if (player.q < 26.33) {
      targets = ['desk', 'lens', 'tape', 'mix']
      const solved = (done & both) === both
      const onBoard = done & BOX
      const lamp = solved && !(done & PLAY)
      const dest =
        done & SYNC
          ? 'cue'
          : onBoard
            ? 'mix'
            : done & ROW
              ? 'desk'
              : done & PLAY
                ? 'seats'
                : lamp
                  ? 'shade'
                  : done & LIGHT
                    ? 'tape'
                    : 'lens'
      caption =
        done & SYNC
          ? '舞台上，留夜灯还等着最后一个人。'
          : onBoard
            ? '音控台能分开听当晚的两路声音。'
            : done & ROW
              ? '手心的铜钥匙上有一圈水波纹。'
              : done & PLAY
                ? '走回礼堂。刚才的声音来自蓝椅后面。'
                : lamp
                  ? '从右幕原路回去。影箱在舞台正中的灯下。'
                  : '灯和录音总有一个记得那晚。两张工作台，先看哪边都行。'
      buttons = [
        'desk',
        'lens',
        'tape',
        ...(onBoard ? ['mix'] : []),
        ...(solved ? [done & SYNC ? 'cue' : done & PLAY ? 'seats' : 'shade'] : []),
      ].map((k) => [
        'use-' + k,
        objects[k][3] + ((k === 'lens' && done & LIGHT) || (k === 'tape' && done & SOUND) ? ' ✓' : ''),
        k === dest ? 'primary' : '',
      ])
    } else {
      if (done & SYNC) {
        caption = '最后一次点名即将开始。'
        targets = ['cue']
      } else if (done & ROW) {
        caption = '五块牌子挂好了。带着椅垫下的东西回排演室。'
      } else if (done & PLAY) {
        caption = '刚才空着的那一条过道，多了一排红椅。'
        targets = ['seats']
      } else if ((done & both) === both) {
        caption = '灯前的影箱，空了两处。'
        targets = ['shade']
      } else {
        caption = '暗门开着。舞台上的灯还亮着。'
        targets = ['lightRule']
      }
      buttons = [...targets.map((k) => ['use-' + k, objects[k][3], 'primary']), ['cross', '回排演室']]
    }
    bottom.innerHTML =
      '<div class="act-caption">' +
      caption +
      '</div>' +
      controls(buttons) +
      `<div class="act-help">${innerWidth < 700 ? '拖动环顾　·　轻点物件或下方按钮靠近' : '拖动看四周　·　点选靠近　·　W S 步行　A D 转向　R 调查　H 夹页'}</div>`
    hud.innerHTML = targets.map((k) => button('use-' + k, objects[k][3], 'act-marker')).join('')
    markers = targets.map((key, i) => {
      const [q, h, d] = objects[key],
        [x, z] = world(q, d)
      hud.children[i].hidden = true
      return { key, p: new T.Vector3(x, storey(2) + h, z), el: hud.children[i] }
    })
  }
  function project() {
    const pos = new T.Vector3()
    for (const { el, p } of markers) {
      pos.copy(p).project(cam)
      el.hidden =
        (el.dataset.act === 'use-lightRule' && player.d < 18) ||
        pos.z > 1 ||
        pos.z < 0 ||
        Math.abs(pos.x) > 0.78 ||
        pos.y < -0.46 ||
        pos.y > 0.7
      if (!el.hidden)
        el.style.transform = `translate(${((pos.x + 1) * innerWidth) / 2}px,${((1 - pos.y) * innerHeight) / 2}px) translate(-50%,-50%)`
    }
  }
  function move(place, after) {
    clearWalk()
    const [q, d] = stops[place]
    const via = []
    const inside = player.q < 26.33,
      into = q < 26.33
    // Funnel paths through the central aisle and the narrow front passage.
    if (inside && !into) {
      if (player.q < indoor[0]) via.push(indoor)
      else via.push([player.q, center[1]])
      via.push(threshold)
    }
    if (!inside && player.d < 23.53 && (into || q < 40.75)) {
      if (player.d <= 12.56 || player.q >= 40.8) via.push([42, player.d])
      via.push(center)
    }
    if (!into && q >= 40.75) {
      if (inside || (player.q < 40.8 && player.d >= 23.53)) via.push(center)
      else if (player.q < 40.8) via.push([42, player.d])
    }
    if (into && !inside) via.push(threshold, indoor)
    via.push([q, d])
    route = via.filter(
      ([a, b], i) =>
        Math.hypot(a - (i ? via[i - 1][0] : player.q), b - (i ? via[i - 1][1] : player.d)) > 0.06,
    )
    arrive = () => {
      warp(place)
      show('')
      after?.()
    }
    if (!route.length) {
      const fn = arrive
      arrive = null
      fn()
      return
    }
    hud.hidden = true
    bottom.innerHTML = controls([['skip', '直接到达' + icon('arrow')]])
  }
  function interact(key) {
    const dest = objects[key][4]
    if (key === 'mix' && !(state.done & BOX))
      return tell(state.done & ROW ? '铜钥匙开的是另一把锁。' : scraps.clock)
    move(dest, () => bench.start(key))
  }
  function back() {
    if (screen === 'intro') leave()
    else if (['book', 'hint', 'menu'].includes(screen)) {
      show(previous)
      board.scrollTop = previousScroll
    } else if (screen === 'restart') show('menu')
    else if (screen) bench.close(screen)
    else auxiliary('menu')
  }
  function auxiliary(k) {
    if (screen === 'intro' || route.length) return
    if (['hint', 'book', 'menu'].includes(screen)) {
      back()
      return
    }
    previous = screen
    previousScroll = board.scrollTop
    if (k === 'hint') {
      reading = objective()
      state.hints[reading] ||= 1
      save()
    }
    show(k)
  }
  function action(k) {
    if (!k) return
    if (k === 'yellow') {
      leave()
      return yellow.open()
    }
    if (k === 'leave') return leave()
    if (k === 'cancelRestart') return show('menu')
    if (k === 'restart' && !solo) return show('restart')
    if (k === 'confirmRestart' && !solo) {
      baseSave = null
      const { unlocked, muted, lit, soft } = state
      Object.assign(state, fresh(), { unlocked, muted, lit, soft })
      view.stop()
      playing = false
      sfx.stop()
      flipped = false
      save()
      return show('intro')
    }
    if (k === 'base' || k === 'returnBase') {
      if (!state.unlocked) return
      if (k === 'returnBase') {
        baseSave = structuredClone(state)
        state.done = full
        if (!playing) {
          view.start()
          playing = true
        }
      }
      sfx.stop()
      sfx.configure(state, false)
      sfx.play('morning')
      warp('inside')
      return show('')
    }
    if (k === 'memory') return bench.start('end')
    if (k === 'music') {
      sfx.cut()
      sfx.play('music')
      return tell('留声机　·　《等雨停》尾奏')
    }
    if (k === 'mood') {
      player.mood = ((player.mood || 0) + 1) % 3
      return tell(['灯色　·　钨丝', '灯色　·　雨夜', '灯色　·　晚霞'][player.mood])
    }
    if (k === 'sofa') return move(cursor === 'sofa' ? 'inside' : 'sofa')
    if (k === 'voice') {
      readAloud = sfx.setVoice(!readAloud)
      sfx.say('音控，预备。')
      return show(screen, true)
    }
    if (k === 'flip') {
      sfx.play('page')
      flipped = !flipped
      return show('intro')
    }
    if (k === 'enter') return enter()
    if (k === 'back') return back()
    if (k === 'skip') {
      const fn = arrive
      clearWalk()
      return fn?.()
    }
    if (k === 'menu' || k === 'book' || k === 'hint') return auxiliary(k)
    if (k === 'soft' || k === 'audio' || k === 'lit') {
      const setting = k === 'audio' ? 'muted' : k
      state[setting] = !state[setting]
      sfx.configure(state, playing && !(state.done & END))
      sfx.play('tick')
      save()
      if (!route.length) show(screen, true)
      return
    }
    if (k === 'moreHint') {
      state.hints[reading] = Math.min(3, (state.hints[reading] || 0) + 1)
      save()
      return show('hint', true)
    }
    if (k === 'count') {
      show('')
      return move('hall')
    }
    if (k === 'cross') return move('inside')
    if (k.startsWith('use-')) return interact(k.slice(4))
    if (screen === 'gate') {
      sfx.play(k.startsWith('stamp') ? 'stamp' : 'turn')
      if (k === 'more' || k === 'less') state.rows = 1 + ((state.rows + (k === 'more' ? 0 : 6)) % 8)
      if (k === 'rotate') {
        state.turn = (state.turn + 1) % 4
        state.order = ''
      }
      if (k === 'undo') state.order = state.order.slice(0, -1)
      if (k.startsWith('stamp-'))
        state.order = state.order.length < 3 ? state.order + k.slice(6) : k.slice(6)
      if (k === 'verify') {
        const problem = inspectStub(state.rows, state.turn, state.order)
        if (problem) {
          sfx.play('error')
          return tell(problem)
        }
        sfx.play('door')
        ringAt = elapsed + 1.8
        bump(GATE)
        return show('')
      }
      tell('')
      save()
      return show('gate', true)
    }
    return bench.action(k, screen)
  }
  function free(q, d) {
    if (q < 20.35 || d < 11.09 || d > 27.62 || q > 43.22) return false
    if (state.done & PLAY && !(state.done & END) && Math.abs(q - 37.86) < 2.83 && d < 12.02) return false
    if (q >= 26.33 && (d > 25.14 || (d < 23.53 && d > 12.56 && q < 40.8))) return false
    return !host.blocked(...world(q, d))
  }
  function advance(dt) {
    const p = player
    if (route.length) {
      const [q, d] = route[0],
        a = q - p.q,
        b = d - p.d,
        dist = Math.hypot(a, b)
      const step = Math.min(dist, dt * 6.7)
      moving = 4
      const ratio = step / Math.max(dist, 0.00001)
      p.q += ratio * a
      p.d += ratio * b
      const target = Math.atan2(a, b)
      p.angle += wrap(target - p.angle) * (1 - Math.exp(-dt * 8))
      p.look *= Math.exp(-dt * 3)
      if (dist - step < 0.001) {
        route.shift()
        if (!route.length) {
          const fn = arrive
          clearWalk()
          fn?.()
        }
      }
      return
    }
    const turn = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0)
    p.angle += turn * dt * 2
    moving = ((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0)) * 3.15
    if (moving) {
      const inside = p.q < 26.33
      if (player.sitting) {
        warp('inside')
        show('')
        return
      }
      player.sitting = false
      const q = p.q + sin(p.angle) * moving * dt,
        d = p.d + cos(p.angle) * moving * dt
      if (free(q, p.d)) p.q = q
      if (free(p.q, d)) p.d = d
      if (inside !== p.q < 26.33) {
        cursor = p.q < 26.33 ? 'inside' : 'door'
        show('')
      }
    }
  }
  function frame(dt) {
    if (!playing) return
    elapsed += dt
    player.sideView = sideView(screen || route.length ? {} : keys, player.sideView || 0, dt)
    if (!screen) {
      for (let left = dt; left > 0; left -= 0.025) advance(Math.min(0.025, left))
    } else moving = 0
    if (screen === 'cue' || screen === 'bow') bench.tick(dt)
    if (!screen && state.done & GATE && !(state.done & CALL) && elapsed >= ringAt) {
      sfx.play('phone')
      ringAt = elapsed + 5.6
    }
    if (!screen && elapsed > thunderAt && !(state.done & END)) {
      sfx.play('thunder')
      thunderAt = elapsed + 22
    }
    const stride = Math.floor(step / 1.04)
    step += Math.abs(moving) * dt
    if (Math.floor(step / 1.04) !== stride) sfx.play('step', stride % 2 ? 0.21 : -0.21)
    player.haunt = Math.max(0, (player.haunt || 0) - dt * 0.48)
    if (screen === 'reveal' || screen === 'echo') player.revealTime += dt
    player.live =
      screen === 'cue' || screen === 'bow'
        ? bench.cue
        : screen === 'echo' && !state.soft
          ? { step: -2, lamp: false, time: player.revealTime }
          : screen === 'reveal'
            ? { step: -1, lamp: true, time: player.revealTime }
            : null
    player.bob = state.soft || !moving ? 0 : sin(step * 5.1) * 0.018
    view.frame(player, state, elapsed, dt)
    if (!screen && !route.length) project()
  }
  function key(e) {
    if (yellow.active) return yellow.key(e)
    if (e.target.id === 'actOffset' && e.code.startsWith('Arrow')) return
    if (
      e.code === 'Tab' ||
      ((e.code === 'Space' || e.code === 'Enter') && layer.contains(document.activeElement))
    )
      return
    e.preventDefault()
    if (e.repeat) return
    const k = e.code
    if (k === 'Escape') return route.length ? action('skip') : back()
    if (k === 'KeyH') return auxiliary('book')
    if (screen || route.length) return
    if (k === 'KeyR') {
      const item = markers
        .filter((m) => !m.el.hidden)
        .sort((a, b) => a.p.distanceToSquared(cam.position) - b.p.distanceToSquared(cam.position))[0]
      if (item) return interact(item.key)
      bottom.querySelector('.primary')?.click()
    }
    keys[k] = true
  }
  entry.onclick = open
  board.addEventListener('input', (e) => {
    if (e.target.id !== 'actOffset') return
    state.offset = e.target.valueAsNumber
    const template = document.createElement('template')
    template.innerHTML = bench.contents('mix')
    board.querySelector('.act-tracks').replaceWith(template.content.querySelector('.act-tracks'))
    e.target.parentElement.firstChild.textContent = '备带起点　0' + (state.offset + 1)
    sfx.play('tick')
    save()
  })
  layer.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]')
    if (b) {
      e.preventDefault()
      action(b.dataset.act)
    }
  })
  function pointer(e) {
    if (yellow.active) return
    if (screen || route.length || !playing) return
    if (e.type === 'pointerdown') {
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
      e.target.setPointerCapture(e.pointerId)
    } else if (e.type === 'pointermove' && e.pointerId === drag?.id) {
      player.angle -= (e.clientX - drag.x) * 0.006
      player.look = clamp(player.look - (e.clientY - drag.y) * 0.005, -1.03, 0.89)
      drag.x = e.clientX
      drag.y = e.clientY
    } else if (e.pointerId === drag?.id) drag = null
  }
  function blur() {
    if (yellow.active) return yellow.blur()
    clearHand()
    drag = null
    keys = {}
  }
  function pose() {
    const [x, z] = world(player.q, player.d)
    return [x, z, wrap(third.a + player.angle), moving, 0, storey(2)]
  }
  // Keep network exchanges running even with a static close-up open.
  addEventListener('resize', () => {
    lastPaint = -Infinity
  })
  function needsFrame(now) {
    if (yellow.active) return yellow.needsFrame(now)
    if (
      screen &&
      screen !== 'cue' &&
      screen !== 'bow' &&
      screen !== 'reveal' &&
      screen !== 'echo' &&
      !player.haunt &&
      now - lastPaint < 900
    )
      return false
    lastPaint = now
    return true
  }
  function atPanel(x, z, y) {
    if (Math.abs(y - storey(2)) > 0.25) return false
    const [q, d] = local(x, z)
    return q < 29.7 && q >= 26.33 && Math.abs(d - 24.14) < 1.69
  }
  function nearFriend(pose) {
    const [a, b, , , ride, height] = pose
    if (ride || !height || Math.abs(height - storey(2)) > 0.15) return false
    const [q, d] = local(a, b)
    return q < 26.95 && q > 19.61 && d > 20.03 && d < 28.27
  }
  return {
    yellow,
    atPanel,
    nearFriend,
    sync,
    progress,
    disconnect,
    open,
    frame,
    needsFrame,
    key,
    pointer,
    pose,
    blur,
    up: (k) => {
      keys[k] = false
    },
    get active() {
      return yellow.active || !layer.hidden
    },
    get playing() {
      return playing
    },
  }
}
