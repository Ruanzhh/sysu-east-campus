import { taskPanel } from './taskPanel.js'
import { deviceAt, titles } from './tasks.js'
import { guidance } from './guidance.js'
import { title, artifact } from './evidence.js'
import {
  near,
  currentMemory,
  sites,
  sidePoint,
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
export function investigation(wake, release, sample, tone, sound, toast) {
  const whisper = guidance(sound)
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
  function frame(elapsed) {
    if (!s) return
    whisper.frame(s, elapsed, seed, me.seat, !msg.hidden)
    panel.show(s, me.seat, elapsed, false, hidePanel)
  }
  function sync(m, user) {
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
    spot = s.stage < 4 && !s.pendingSide && sidePoint(seed, s.side)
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
      if (String(page).startsWith('rumor')) sound.paper()
    }
    hidePanel = !!(read || memory || s.film || m.paused || me.down || me.ghost)
    frame(now)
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
    const key = seed + JSON.stringify([s.pages, tools, seen, s.stage < 4])
    if (key !== book) {
      book = key
      const head = document.createElement('h3')
      const complete = ['ticket1', 'ticket2', 'ticket3'].every((id) => s.pages.includes(id))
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
        const available = typeof k === 'number' && !seen.includes(k) && s.stage < 4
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
          if (String(k).startsWith('rumor')) sound.paper()
        }
        inventory.append(line)
      }
    }
    if (s.pages.includes('ticket3') && !s.queue?.length)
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
                ? titles[s.team.kind] + ' · R 查看'
                : s.stage === 4
                  ? s.back
                    ? '回到麻将房'
                    : 'R 上车'
                  : s.stage
                    ? 'R 调查'
                    : 'R 拾取传闻 · 桌上有手电筒和照相机'
    $('caseNote').hidden = true
    $('caseList').textContent = phaseName[s.stage] + ' · ' + goal + '\n' + target.name
    $('caseMap').textContent = $('caseFull').textContent =
      goal + '\n' + points.map((p) => p.name).join('\n')
    if (!countdown && s.back && s.mode === 'task' && near(target, sample(), 5) && !pending) send('exit')
    return points
  }
  function message() {
    if (!s) return {}
    const tick =
      (chaseCountdown(s, now) > 0 ||
        (s.until && now >= s.until) ||
        (s.queue?.length && !s.until && s.reading?.owner !== me.seat) ||
        s.team ||
        s.mode === 'vote' ||
        (s.call && now >= s.call.at + 9000)) &&
      performance.now() - lastTick > 450
    if (tick) lastTick = performance.now()
    return { storyTick: tick || undefined, storyAction: pending }
  }
  return {
    sync,
    frame,
    message,
    skip(start) {
      send('skip', start ?? s?.film?.start)
    },
    inspect() {
      if (!pending && s?.stage >= 2 && s.stage < 4 && now >= (s.cooldown || 0)) send('inspect')
    },
    cancelCall() {
      if (!pending) send('break')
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
          s.stage < 2 ||
          s.queue?.length ||
          s.mode === 'vote' ||
          s.team?.ready[me.seat])
      )
    },
    closest(pose) {
      if (!s || s.queue?.length || s.mode === 'vote') return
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
      if (s.stage === 4) return !chaseCountdown(s, now) && send('exit')
      desk.open(seed, p)
    },
    reset() {
      whisper.clear()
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
