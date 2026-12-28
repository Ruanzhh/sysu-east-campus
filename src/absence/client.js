import { showLine } from './redInk.js'
import { taskPanel } from './taskPanel.js'
import { deviceAt, titles } from './tasks.js'
import { createVoice } from './voices.js'
import { guidance, cueAt } from './guidance.js'
import { title, artifact } from './evidence.js'
import {
  near,
  currentMemory,
  sites,
  sidePoint,
  sideAvailable,
  returnReady,
  pickups,
  clueSpots,
  nearestClue,
  storyRoute,
  phaseName,
  chaseCountdown,
  finalLeadMs,
  taskProtected,
} from './story.js'
const $ = (id) => document.getElementById(id)
export function investigation(wake, release, sample, tone, sound, toast, testingMonster = () => false) {
  const whisper = guidance(sound)
  const murmur = document.createElement('div')
  murmur.id = 'nightMurmur'
  murmur.hidden = true
  document.body.append(murmur)
  let attackWarning = false, alertLine, currentText
  let voice = createVoice(), fadeAt = 0, memoryChapter, quietZone = false
  function listen(m, players, memory, target) {
    if (s.mode === 'intro' || m.paused || me.down || me.ghost) return
    const pose = sample()
    const distance = target ? Math.hypot(target.x-pose[0], target.z-pose[1]) : Infinity
    quietZone = s.stage === 4 && (distance < 25 || s.boarded.includes(me.seat) || s.side >= 5)
    if (memory) {
      memoryChapter = memory.id - 7
      voice.cancelLocation()
      return
    }
    if (memoryChapter != null) {
      if (s.stage < 4) voice.event('memory' + memoryChapter, now, 'memory', 4000)
      memoryChapter = null
    }
    const location = [null, 'dorm', 'library', 'lab'][s.side]
    if (s.stage < 4 && location && spot && near(spot, pose, 4))
      voice.event(location, now, 'memory')
    else voice.cancelLocation()
    if (!chaseCountdown(s,now) && s.mode !== 'vote')
      voice.observe(now, pose, players.filter(p => p.seat !== me.seat), s.back)
  }
  const box = document.createElement('dialog')
  box.id = 'nightCooperation'
  const msg = document.createElement('div')
  msg.id = 'nightPage'
  msg.className = 'paperView'
  box.hidden = msg.hidden = true
  document.body.append(msg, box)
  const inventory = document.createElement('section')
  const bag = document.createElement('dialog')
  bag.id = 'nightBag'
  bag.setAttribute('aria-label', '物品栏')
  bag.innerHTML =
    '<header><strong>随身物品</strong><button>收起　B</button></header><small>线索全队共享 · 查看时游戏继续</small>'
  bag.append(inventory)
  const reader = document.createElement('dialog')
  reader.id = 'nightReader'
  const back = document.createElement('button')
  back.textContent = '收起线索　Esc'
  back.onclick = () => reader.close()
  function closeBag() {
    reader.close()
    bag.close()
  }
  function toggleBag() {
    if (bag.open) return closeBag()
    if (
      !s ||
      box.open ||
      s.mode === 'vote' ||
      s.mode === 'intro' ||
      !$('shade').hidden ||
      !$('roomPause').hidden
    )
      return
    release()
    bag.showModal()
    bag.scrollTop = 0
  }
  bag.querySelector('button').onclick = toggleBag
  $('bagOpen').onclick = toggleBag
  for (const modal of [reader, bag]) {
    modal.onkeydown = (e) => {
      e.stopPropagation()
      if (e.code === 'KeyB' && !e.repeat) {
        e.preventDefault()
        closeBag()
      }
    }
  }
  document.body.append(bag, reader)
  let s,
    me,
    seed,
    now,
    pending,
    lastTick = 0,
    stamp = 0,
    signature = '',
    book = '',
    spot
  let spots = []
  let dismissedPage
  const dismiss = document.createElement('button')
  dismiss.textContent = '阅读完毕 · 关闭　Esc'
  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || msg.hidden) return
      event.stopImmediatePropagation()
      event.preventDefault()
      if (!event.repeat) dismiss.click()
    },
    true,
  )
  dismiss.onclick = () => {
    if (msg.hidden || !s?.reading) return
    if (s.reading.owner === me.seat) send('read', s.readAt, s.reading.id)
    else dismissedPage = msg.dataset.key
    msg.hidden = true
  }
  function send(op, value, item) {
    if (!s || me.ghost || me.down) return
    stamp = Math.max(Date.now(), stamp + 1, (s.acks[me.seat] || 0) + 1)
    pending = { op, value, item, seq: stamp, stage: s.stage, taskVersion: s.taskVersion }
    wake()
  }
  function close() {
    box.close()
    signature = ''
  }
  const panel = taskPanel(box, send, tone, release)
  let hidePanel = true
  box.oncancel = (e) => {
    e.preventDefault()
    if (s.mode !== 'vote') send('leave')
  }
  function display(text, buttons) {
    const vote = s.mode === 'vote'
    const selected = vote ? s.votes[me.seat] : null
    const tag = JSON.stringify([text, buttons, selected, vote && s.votes])
    if (tag === signature) return
    signature = tag
    const focus = [...box.querySelectorAll('button')].indexOf(document.activeElement)
    box.classList.toggle('departureChoice', vote)
    box.setAttribute('aria-labelledby', 'nightQuestion')
    const header = document.createElement('header')
    header.textContent = vote ? '02:00　 /　 末班校车' : '02:00　 /　 协作任务'
    const question = document.createElement('h2')
    question.id = 'nightQuestion'
    const [first, ...lines] = text.split('\n')
    question.textContent = first
    const note = document.createElement('p')
    note.textContent = lines.join('\n').trim()
    const choices = document.createElement('section')
    box.replaceChildren(header, question, note, choices)
    for (const [label, op, value] of buttons) {
      const b = document.createElement('button')
      b.type = 'button'
      b.dataset.op = op
      const words = document.createElement('span')
      words.textContent = label
      b.append(words)
      if (vote) {
        b.setAttribute('aria-pressed', String(selected === value))
        const count = document.createElement('small')
        count.textContent = Object.values(s.votes).filter((v) => v === value).length + ' 票'
        b.append(count)
      }
      b.onclick = () => send(op, value)
      choices.append(b)
    }
    if (box.open && focus >= 0) choices.children[focus]?.focus({ preventScroll: true })
    if (!box.open) {
      release()
      box.hidden = false
      box.showModal()
    }
  }
  function frame(elapsed, busy = false) {
    if (!s) return
    const warning = !busy && !hidePanel && !me.down && !me.ghost && s.stage < 4 && alertLine
    if (warning) whisper.clear()
    else whisper.frame(s, elapsed, seed, me.seat, !msg.hidden)
    panel.show(s, me.seat, elapsed, false, hidePanel)
    const blocked = busy || warning || attackWarning || hidePanel || quietZone || bag.open || box.open || reader.open ||
      s.mode === 'intro' || s.mode === 'vote' || s.team?.ready[me.seat] || cueAt(s, elapsed) ||
      (s.stage <= 1 && elapsed - (s.introEnd ?? s.since) < 33400)
    if (blocked) fadeAt = 0
    if (s.mode !== 'intro') {
      const text = voice.tick(s.stage, elapsed, blocked, s.cast.length)
      if (text) {
        currentText = '“' + text + '”'
        fadeAt = elapsed + voice.duration
      }
    }
    murmur.dataset.side = s.side || 0
    if (warning) showLine(murmur, warning, 'alert', 0, Infinity, elapsed, s.side)
    else if (elapsed < fadeAt) showLine(murmur, currentText, voice.kind, elapsed + voice.duration - fadeAt, voice.duration, elapsed, s.side)
    else murmur.hidden = true
  }
  function sync(m, user, players = [], busy = false) {
    if (s && seed === m.round && s.taskVersion !== m.night.taskVersion) {
      close()
      toast('当前任务已修改 · 按 M 查看新地点')
    }
    if (s && seed === m.round && m.night.pages.length === s.pages.length + 1) {
      const added = m.night.pages.at(-1)
      if (typeof added === 'number' && !m.night.seenDiaries?.[user.seat]?.includes(added))
        toast('队友发现了一本旧日记 · 按 B 可查看一次回忆')
    }
    s = m.night
    $('bagOpen').hidden = $('bagHint').hidden = false
    const memory = currentMemory(s, user.seat, m.elapsed)
    const seen = s.seenDiaries?.[user.seat] || []
    if (m.paused || memory || s.film || s.mode === 'vote' || s.team?.ready[user.seat]) closeBag()
    me = user
    seed = m.round
    now = m.elapsed
    if (pending && (s.acks[me.seat] >= pending.seq || pending.stage !== s.stage)) pending = null
    const points = sites(s, seed)
    const target = points[0]
    spot = sideAvailable(s) && sidePoint(seed, s.side)
    spots = clueSpots(s, seed)
    const read = s.queue?.length > 0
    const pageKey = seed + '-' + s.readAt + '-' + s.reading?.id
    const owner = s.reading?.owner === me.seat
    const closing =
      pending?.op === 'read' && pending.value === s.readAt && pending.item === s.reading?.id
    const page =
      !memory &&
      !s.film &&
      !me.ghost &&
      !me.down &&
      (owner
        ? read && !s.until && !closing
        : s.reading?.audience.includes(me.seat) && dismissedPage !== pageKey)
        ? s.reading.id
        : null
    const vote = s.mode === 'vote' && now - s.since >= finalLeadMs
    const countdown = chaseCountdown(s, now)
    if (page && reader.open) reader.append(msg)
    else if (page && bag.open) bag.append(msg)
    else if (page && $('fieldBook').open) $('fieldBook').append(msg)
    else if (msg.parentElement !== document.body) document.body.append(msg)
    msg.hidden = !page
    if (page && msg.dataset.key !== pageKey) {
      msg.dataset.key = pageKey
      msg.replaceChildren(artifact(page, seed), dismiss)
      if (String(page).startsWith('ticket')) sound.paper()
    }
    hidePanel = !!(read || memory || s.film || m.paused || me.down || me.ghost)
    listen(m, players, memory, target)
    frame(now, busy)
    if (!read && !m.paused && !me.down && !me.ghost && vote)
      display(
        '总觉得……还有谁在麻将房里等我们。' +
          (s.cast.length > 1 ? '\n全队选择一致后出发，出发前可以改选。' : ''),
        [
          ['快走吧，要错过末班车了。', 'vote', 0],
          ['不行，得回去看看。', 'vote', 1],
        ],
      )
    else if (hidePanel || !s.team?.ready[me.seat]) close()
    const tools = []
    if (s.lamps?.includes(me.seat)) tools.push('手电筒 · F')
    if (s.cameras?.includes(me.seat)) tools.push('照相机 · C')
    const canRecall = s.stage < 4 || s.back
    const key = seed + JSON.stringify([s.pages, tools, seen, canRecall])
    const complete = ['ticket1', 'ticket2', 'ticket3', 'ticket4'].every((id) => s.pages.includes(id))
    if (key !== book) {
      book = key
      const head = document.createElement('h3')
      const entries = complete
        ? ['ticketFull', ...s.pages.filter((id) => !String(id).startsWith('ticket'))]
        : s.pages
      head.textContent = entries.length
        ? '线索 · ' + entries.length + ' 件　点击回看'
        : '还没有收集到线索。'
      inventory.replaceChildren(head)
      if (tools.length) {
        const gear = document.createElement('p')
        gear.textContent = tools.join('　 /　 ')
        inventory.append(gear)
      }
      for (const k of entries) {
        const line = document.createElement('button')
        const available = typeof k === 'number' && !seen.includes(k) && canRecall
        line.append(artifact(k, seed, true), title(k), available ? ' · 未看回忆' : '')
        line.onclick = () => {
          reader.replaceChildren(artifact(k, seed), back)
          if (available) {
            const view = document.createElement('button')
            view.textContent = '查看回忆（仅一次）'
            view.onclick = () => {
              if (pending || s.queue?.length || me.down || me.ghost) return
              closeBag()
              send('remember', k)
            }
            reader.prepend(view)
          }
          reader.showModal()
          if (String(k).startsWith('ticket')) sound.paper()
        }
        inventory.append(line)
      }
    }
    if (complete && !s.queue?.length)
      inventory.querySelector('h3').textContent = '物品栏 · 完整车票　' + storyRoute(seed)[4].name
    const goal = page
      ? '点击或按 Esc 合上'
      : read && s.until
        ? Math.max(1, Math.ceil((s.until - now) / 1000)) + ' 秒后继续'
        : read
          ? '线索已收好 · B 查看'
          : s.mode === 'intro'
            ? '请稍候'
            : s.mode === 'loot'
              ? 'R 拾取 · ' + pickups(s, false).map(title).join(' / ')
              : s.team
                ? titles[s.team.kind] + (s.team.kind === 'radio' ? ' · R 加入电报' : ' · R 查看')
                : s.stage === 4
                  ? s.back
                    ? s.side === 4 ? '查看小炒窗口旁的桌子' : '回到麻将房'
                    : 'R 上车'
                  : s.stage
                    ? 'R 调查'
                    : 'R 拾取车票 · 桌上有手电筒和照相机'
    $('caseNote').hidden = true
    $('caseList').textContent = phaseName[s.stage] + ' · ' + goal + '\n' + target.name
    $('caseMap').textContent = $('caseFull').textContent =
      goal + '\n' + points.map((p) => p.name).join('\n')
    if (!countdown && returnReady(s, now) && s.mode === 'task' && near(target, sample(), 5) && !pending) send('exit')
    return points
  }
  function message() {
    if (!s) return {}
    const tick =
      (chaseCountdown(s, now) > 0 ||
        (s.until && now >= s.until) ||
        (s.queue?.length && !s.until && s.reading?.owner !== me.seat) ||
        s.team ||
        s.mode === 'vote') &&
      performance.now() - lastTick > 450
    if (tick) lastTick = performance.now()
    return { storyTick: tick || undefined, storyAction: pending }
  }
  return {
    sync,
    encounter(index, at, warning, line) {
      alertLine = line
      attackWarning = warning
      if (s && !hidePanel) voice.threat(index, at, s.seenDiaries?.[me.seat] || [])
    },
    react: (name, at) => voice.event(name, at),
    frame,
    message,
    skip(start) {
      send('skip', start ?? s?.film?.start)
    },
    reserveEncounter(kind, count) {
      if (pending || me.ghost || me.down) return
      send('encounter', {kind, count})
      return pending?.seq
    },
    handoff(value) {
      if (pending || me.ghost || me.down) return
      send('handoff', value)
      return pending?.seq
    },
    toggleBag,
    get busy() {
      return box.open || bag.open
    },
    get extra() {
      return spot
    },
    get quiet() {
      return whisper.quiet
    },
    get reading() {
      return !msg.hidden || pending?.op === 'read'
    },
    takeGear: (op) => {
      if (!pending) send(op)
    },
    jump: (v) => send('jump', v),
    changeTask: (id) => send('changeTask', id),
    solve: (v) => send('solve', v),
    get safe() {
      return (
        s &&
        (currentMemory(s, me.seat, now) ||
          taskProtected(s, now) ||
          chaseCountdown(s, now) > 0 ||
          s.film ||
          (s.stage < 2 && !testingMonster()) ||
          (s.queue?.length && (!s.back || s.reading?.audience.includes(me.seat))) ||
          s.mode === 'vote' ||
          s.team?.ready[me.seat])
      )
    },
    closest(pose) {
      if (!s || s.queue?.length || s.mode === 'vote' || chaseCountdown(s, now)) return
      return nearestClue(spots, pose)
    },
    act(p, desk, item) {
      if (s.queue?.length || s.mode === 'vote') return
      if (item) return send(item.side ? 'side' : 'take', item.side ? s.side : undefined, item.id)
      if (s.team) {
        if (deviceAt(s, sample())) send('join')
        return
      }
      if (!p || !near(p, sample(), p.i === 4 ? 5 : 3.5)) return
      if (s.mode === 'loot' || !s.stage) return
      if (s.stage === 4) return (!s.back || returnReady(s, now)) && !chaseCountdown(s, now) && send('exit')
      desk.open(seed, p)
    },
    reset() {
      whisper.clear()
      voice = createVoice()
      memoryChapter = null
      alertLine = null
      attackWarning = quietZone = false
      fadeAt = 0
      murmur.hidden = true
      close()
      s = spot = pending = null
      spots = []
      delete msg.dataset.key
      dismissedPage = undefined
      book = ''
      closeBag()
      $('bagOpen').hidden = $('bagHint').hidden = true
      inventory.replaceChildren()
      panel.reset()

      msg.hidden = true
    },
  }
}
