import css from './yellow.css' with { type: 'text' }
import propsCss from './props.css' with { type: 'text' }
import inquestCss from './inquest.css' with { type: 'text' }
import { mark, conflict } from './inquest.js'
import { inspect, edit, missingTrace, objection } from './fieldwork.js'
import plan from './plan-1910.jpg'
import { progress } from './evidence.js'
import { makeAudio, playback } from './audio.js'
import { typeset, incomplete, rejection } from './press.js'
import { createDesk, liveLabel, unroll } from './cooperate.js'
import { pack, roomState } from './dossier.js'
import { makeRoom } from './room.js'
import {
  fresh,
  recover,
  names,
  hintFor,
  record,
  saveKey,
  rotate,
  opening,
  angles,
  allowed,
  passages,
  files,
  atEnding,
} from './rules.js'
import { cover, bar, panorama, station, overlayPage } from './view.js'

// The exhibit shares the campus renderer. Allocate the set on entry and
// release all its resources when returning to the paused ride.
export function createYellow(host) {
  const audio = makeAudio()
  function cue(name, delay, ear) {
    if (!s.muted) audio.play(name, delay, ear)
  }
  function listen(stuck = false) {
    const ear = stuck ? 1 : s.ear
    audio.hush()
    room.play(stuck)
    transition = performance.now() + 2200
    cue('needle')
    cue(1, 0.31, ear)
    cue(2, 1.15, ear)
    if (stuck) cue('needle', 1.42)
    else notify(playback[ear])
  }
  let root, room, s, intro, overlay, drag, pins, messageTimer
  let desk, sent, composing
  let wipeTimer,
    sweeping = false
  let last = -Infinity,
    transition = 0,
    saved = true
  function open() {
    if (root || !host.canStart()) return
    if (!document.getElementById('yellowStyle')) {
      const tag = document.createElement('style')
      tag.id = 'yellowStyle'
      tag.textContent = css + propsCss + inquestCss
      document.head.append(tag)
    }
    try {
      s = recover(JSON.parse(localStorage.getItem(saveKey)))
    } catch {
      s = fresh()
    }
    if (!s.started) s.soft = matchMedia('(prefers-reduced-motion: reduce)').matches
    intro = true
    overlay = ''
    room = makeRoom()
    root = document.createElement('dialog')
    root.id = 'yellow'
    root.style.setProperty('--y-plan', 'url(' + plan + ')')
    root.setAttribute('aria-label', '黄屋奇案 · 第二声')
    root.innerHTML = '<div class="exhibit"></div><div class="notice" role="status"></div>'
    document.body.append(root)
    document.body.classList.add('in-yellow')
    host.release()
    bind()
    root.showModal()
    show()
    render(0, true)
  }
  function save() {
    if (desk) return
    try {
      localStorage.setItem(saveKey, JSON.stringify(s))
      saved = true
    } catch {
      if (saved) notify('浏览器未允许保存。此次调查仅本次有效。')
      saved = false
    }
  }
  function leave() {
    endPointer()
    save()
    clearTimeout(messageTimer)
    root.close()
    root.remove()
    root = null
    if (desk) {
      desk = sent = null
      host.wakeRoom()
    }
    audio.stop()
    room.dispose()
    room = drag = pins = null
    document.body.classList.remove('in-yellow')
    host.close()
  }
  function notify(text) {
    const target = root.querySelector('.notice')
    target.textContent = text
    clearTimeout(messageTimer)
    if (text) messageTimer = setTimeout(() => (target.textContent = ''), 3600)
  }
  function show(keep = false) {
    endPointer()
    composing = false
    const container = root.querySelector('.exhibit')
    const panel = !intro && s.station !== 'home'
    const focus = document.activeElement?.dataset?.y
    const editing = keep && document.activeElement?.matches('#yellow input')
    const selection = editing
      ? [document.activeElement.selectionStart, document.activeElement.selectionEnd]
      : null
    const query = keep && container.querySelector('input[type=search]')?.value
    const openPages = keep
      ? Array.from(container.querySelectorAll('details[open][data-note]'), (el) => el.dataset.note)
      : []
    const scroll = container.querySelector('article')?.scrollTop
    const expanded = keep ? Array.from(container.querySelectorAll('details'), (d) => d.open) : []
    root.className =
      (intro ? 'intro' : panel ? 'inspect' : 'wide') +
      (overlay ? ' overlay' : '') +
      (s.soft ? ' soft' : '') +
      (!overlay && !intro && ['survey', 'sound', 'bed'].includes(s.station) ? ' surveying' : '')
    notify('')
    if (desk && overlay === 'casebook') desk.unread = false
    container.innerHTML =
      bar(s, intro, overlay, panel, desk) +
      (overlay
        ? `<article class="paper">${overlayPage(s, overlay, desk)}</article>`
        : intro
          ? cover(s, !!host.invite, host.inRoom())
          : panel
            ? `<article class="paper">${station(s, desk)}</article>`
            : panorama(s))
    pins = Array.from(root.querySelectorAll('[data-pin]'), (b) => [b.dataset.pin, b])
    if (keep) {
      const article = container.querySelector('article')
      article?.querySelectorAll('details').forEach((d, i) => {
        if (d.dataset.note ? openPages.includes(d.dataset.note) : expanded[i]) d.open = true
      })
      const input = article?.querySelector('input')
      if (input && query) {
        input.value = query
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
      if (input && editing) {
        input.focus({ preventScroll: true })
        input.setSelectionRange(...selection)
      }
      if (article) article.scrollTop = scroll || 0
      const previous = Array.from(root.querySelectorAll('[data-y]')).find((b) => b.dataset.y === focus)
      previous?.focus({ preventScroll: true })
    }
    if (document.activeElement === document.body) root.focus({ preventScroll: true })
    last = -Infinity
    transition = Math.max(transition, performance.now() + 870)
  }
  function refreshBadge() {
    const badge = root?.querySelector('.team-badge')
    if (badge && desk) badge.textContent = liveLabel(desk)
  }
  function disconnect(reason) {
    if (!desk) {
      if (intro) show(true)
      if (reason) notify('同游连接已结束。单人调查不受影响。')
      return
    }
    desk.offline = true
    desk.pending = []
    sent = null
    show(true)
    notify('同游连接已结束。可在本页继续，原单人存档不变。')
  }
  function sync(reply, packet) {
    if (!root || !desk || packet !== sent || desk.offline) return
    if (!reply.yellow) return disconnect()
    const event = desk.receive(s, reply, packet)
    if (event.invalid) {
      desk.pending = []
      s = { ...roomState(desk.board), muted: s.muted, soft: s.soft }
      overlay = 'casebook'
    }
    if (!event.refresh) return
    const needsUpdate =
      event.added.length ||
      event.invalid ||
      overlay === 'casebook' ||
      (overlay === 'book' && !!reply.yellow.board) ||
      (!overlay && s.station === 'sound' && !!reply.yellow.board)
    if (needsUpdate && !composing) show(true)
    else refreshBadge()
    if (event.hear) listen()
    else if (event.notice) notify(event.notice)
  }
  function visit(id) {
    if (id === 'shutter' && s.done.includes('door') && !s.done.includes('lamp') && !s.oldPrint)
      id = 'lamp'
    if (id === 'press' && allowed(s, 'watch') && !s.done.includes('watch')) id = 'watch'
    if (id === 'sound' && allowed(s, 'copy') && !s.done.includes('copy')) id = 'copy'
    if (passages.includes(id) && !allowed(s, id)) return
    overlay = ''
    intro = false
    s.station = id
    if (desk) host.wakeRoom()
    room.center()
    show()
    // Two one-off returns. The player can always reproduce and dispel both
    // effects using the mechanism, including with sound or motion off.
    if (id === 'survey' && !s.done.includes('survey') && !(s.shivers & 1)) {
      s.shivers |= 1
      room.creak()
      transition = performance.now() + 1700
      cue('hinge', 0.22)
    }
    if (id === 'sound' && allowed(s, id) && !s.needle && !(s.shivers & 2)) {
      s.shivers |= 2
      listen(true)
    }
    save()
  }
  function back() {
    if (overlay) {
      overlay = ''
      return show()
    }
    if (intro) return leave()
    if (s.station !== 'home' && !atEnding(s)) return visit(s.done.includes('exit') ? 'door' : 'home')
    overlay = 'menu'
    show()
  }
  function take(part) {
    if (record(s, part)) {
      if (desk && part !== 'exit') desk.send(s, { op: 'record', part, data: pack(s, part) })
      if (part === 'lamp') s.oldLatch = false
      if (part === 'table') cue(1)
      else if (part === 'bed') cue('drag')
      else if (part !== 'sound') cue(part === 'shutter' ? 'door' : 'mark')
      save()
      show()
      if (part === 'plate') {
        cue('hinge', 0.19)
        notify('吱呀。镜框转了过去。')
      }
      if (part === 'copy') {
        listen(true)
        notify('隔壁一声闷响，接着一声脆响。屋里并没有人。')
      }
      return true
    }
    return false
  }
  function wipe(i) {
    if (s.wipe & (1 << i)) return
    s.wipe |= 1 << i
    const target = root.querySelector('[data-y="wipe-' + i + '"]')
    target.classList.add('clean')
    target.setAttribute('aria-pressed', 'true')
    root.querySelector('[data-polish]').textContent = progress(s)
    save()
    if (s.wipe === 255) {
      endPointer()
      root.querySelector('[data-y="polish"]').hidden = true
      const collect = root.querySelector('[data-y="take-stone"]')
      collect.hidden = false
      if (root.matches(':focus-within')) collect.focus({ preventScroll: true })
    }
  }
  function polish() {
    for (let i = 0; i < 8; i++) if (!(s.wipe & (1 << i))) return wipe(i)
  }
  function endPointer() {
    clearInterval(wipeTimer)
    sweeping = false
    drag = null
  }
  function act(k) {
    if (k === 'leave' && desk?.pending.length) {
      overlay = 'leaving'
      return show()
    }
    if (k === 'leave' || k === 'leave-now') return leave()
    if (k === 'invite' && intro) {
      leave()
      return host.invite()
    }
    if (k === 'join' && intro) {
      if (!host.inRoom()) return notify('请先加入同游房间。')
      desk = createDesk(host.wakeRoom)
      s = { ...fresh(), started: true, muted: s.muted, soft: s.soft }
      intro = false
      overlay = 'casebook'
      room.center()
      show()
      host.wakeRoom()
      return
    }
    if (desk && (k === 'reset' || k === 'restart')) return
    if (desk && k === 'casebook') {
      overlay = overlay === 'casebook' ? '' : 'casebook'
      return show()
    }
    if (desk && !desk.offline) {
      if (k.startsWith('read-')) {
        overlay = 'book'
        show()
        const leaf = root.querySelector(`[data-note="${k.slice(5)}"]`)
        if (leaf) {
          leaf.open = true
          leaf.querySelector('summary').focus({ preventScroll: true })
          leaf.scrollIntoView({ block: 'start' })
        }
        return
      }
      if (k.startsWith('discuss-')) {
        desk.selectPage(k.slice(8))
        overlay = 'casebook'
        show()
        const input = root.querySelector('.case-editor input')
        input.focus({ preventScroll: true })
        input.scrollIntoView({ block: 'center' })
        return
      }
      if (k === 'pin-note' || k === 'erase-note') {
        const data = k === 'pin-note' ? desk.text.trim() : ''
        if (k === 'pin-note' && !data) return notify('先在纸条上写几句话。')
        if (/[<>]/.test(data)) return notify('旁批不能含有尖括号。')
        desk.send(s, { op: 'note', part: desk.page, data })
        if (k === 'erase-note') desk.text = ''
        return show(true)
      }
      if (k === 'adopt' && desk.board.draft) {
        Object.assign(s, unroll(desk.board.draft))
        return visit('press')
      }
      if ((k === 'sign' || k === 'withdraw') && desk.board.draft) {
        desk.send(s, { op: k, draft: desk.board.draft.id })
        return show(true)
      }
      if (k === 'chorus') {
        desk.send(s, { op: 'chorus' })
        return notify('已请同伴在各自的位置听。')
      }
    }
    if (k === 'back') return back()
    if (k === 'magnify') {
      const map = root.querySelector('.map-copy')
      const zoom = map.classList.toggle('zoom')
      const toggle = root.querySelector('[data-y="magnify"]')
      toggle.textContent = zoom ? '适应纸面' : '放大原图'
      toggle.setAttribute('aria-pressed', String(zoom))
      return
    }
    if (k === 'mute') {
      s.muted = !s.muted
      if (s.muted) audio.stop()
      else cue('mark')
      save()
      // Leave open testimony, reading position and search query intact.
      root.querySelector('header').outerHTML = bar(
        s,
        intro,
        overlay,
        !intro && s.station !== 'home',
        desk,
      )
      const caption = root.querySelector('.caption')
      if (caption) caption.lastElementChild.textContent = s.muted ? '静音' : '试听'
      return
    }
    if (!k.startsWith('listen-') && !['compare', 'pair', 'polish', 'restore'].includes(k))
      cue(k.startsWith('visit-') || k === 'book' ? 'paper' : 'click')
    if (k === 'start' || k === 'restart') {
      if (k === 'restart') s = { ...fresh(), muted: s.muted, soft: s.soft }
      s.started = true
      cue('start')
      return visit(s.station)
    }
    if (['book', 'menu', 'more', 'hint', 'reset'].includes(k)) {
      overlay = overlay === k ? '' : k
      return show()
    }
    if (k.startsWith('answer-')) {
      const id = k.slice(7)
      if (id === s.station && passages.includes(id) && !take(id))
        notify(id === 'copy' ? objection(s) : id === 'survey' ? missingTrace(s) : conflict(s, id))
      return
    }
    if (k === 'audition') {
      audio.hush()
      if (!s.sheet) cue(1, 0, 1)
      cue(2, 0.84, s.sheet ? 2 : 1)
      if (s.muted) notify(s.sheet ? '屋外　·　只辨出第二声' : '门边　·　先闷后脆')
      return
    }
    if (k === 'deeper') {
      const part = hintFor(s)
      s.hint[part] = Math.min(3, (s.hint[part] || 1) + 1)
    } else if (k === 'motion') s.soft = !s.soft
    else if (k.startsWith('visit-')) return visit(k.slice(6))
    else if (s.station === 'survey' && inspect(s, k)) {
      if (k === 'inspect') cue(s.sight === 0 ? 'hinge' : s.sight === 2 ? 0 : 'paper')
    } else if (s.station === 'copy' && !s.done.includes('copy') && edit(s, k)) cue('paper')
    else if (
      passages.includes(s.station) &&
      !s.done.includes(s.station) &&
      mark(s, k.split('-')[0], Number(k.split('-')[1]))
    ) {
      save()
      show(true)
      return
    } else if (k.startsWith('take-')) return take(k.slice(5))
    else if (k === 'check-shutter') {
      if (!take('shutter')) notify(s.flipped ? '铜针还没贴紧齿尖。' : '尺上和窗框上的月牙还没对上。')
      return
    } else if (k.startsWith('listen-')) {
      s.sample = +k.slice(7)
      audio.hush()
      cue(s.sample, 0, s.ear)
    } else if (k === 'lift-needle') {
      audio.hush()
      room.lift()
      s.needle = true
      if (desk) host.wakeRoom()
      cue('needle')
      save()
      show()
      notify('针一抬，隔壁就静了。')
      return
    } else if (k.startsWith('ear-')) {
      audio.hush()
      s.ear = +k.slice(4)
      if (desk) host.wakeRoom()
    } else if (k === 'replay') {
      s.heard |= 1 << s.ear
      desk?.send(s, { op: 'listen' })
      save()
      show(true)
      listen()
      return
    } else if (k === 'load' && s.sounds.length < 2) s.sounds.push(s.sample)
    else if (k.startsWith('remove-')) s.sounds.splice(+k.slice(7), 1)
    else if (k === 'compare' || k === 'pair') {
      if (s.sounds.length !== 2) return notify('还差一声。')
      audio.hush()
      cue(s.sounds[0], 0, s.ear)
      cue(s.sounds[1], 0.84, s.ear)
      if (k === 'pair') {
        notify(playback[s.ear])
      } else if (!take('sound')) {
        notify(s.sounds[1] !== 2 ? '哪一声在屋外也听得真切？' : '对照教授说的第一声，再看看倒下的家具。')
      }
      return
    } else if (k === 'print') {
      const missing = incomplete(s)
      if (missing) return notify(missing)
      if (desk && !desk.offline) {
        desk.send(s, { op: 'draft', data: pack(s, 'press'), draft: desk.board.draft?.id ?? 0 })
        overlay = 'casebook'
        return show()
      }
      if (!take('press')) notify(rejection(s))
      return
    } else if (s.station === 'press' && !s.done.includes('press') && typeset(s, k)) {
      save()
      show(true)
      return
    } else if (k === 'key') {
      s.key = true
      cue(0)
    } else if (k === 'unlock') {
      s.unlocked = true
      cue('door')
    } else if (k === 'push') return take('exit')
    else if (k.startsWith('tile-')) {
      const i = +k.slice(5)
      s.tiles[i] = (s.tiles[i] + 1) % 4
    } else if (k === 'zero-map') s.tiles = angles.slice()
    else if (k === 'lock-map') {
      if (s.tiles.some((v) => v)) return notify('角花怎么跑到纸当中去了？')
      s.mapped = true
      save()
      return show()
    } else if (k.startsWith('window-')) {
      s.casement = +k.slice(7)
      if (!take('plate')) {
        save()
        show(true)
        notify(
          s.casement === 1
            ? '黄屋只有一扇窗，雅克摸过那几根铁栏。'
            : '看看图例，实验室的两扇窗都有铁栏。',
        )
      }
      return
    } else if (k.startsWith('wipe-')) return wipe(+k.slice(5))
    else if (k === 'polish') return polish()
    else if (k === 'board') s.board = true
    else if (k.startsWith('place-')) {
      const n = +k.slice(6)
      s.x = n % 3
      s.y = Math.floor(n / 3)
    } else if (k === 'rotate') s.r = (s.r + 1) % 4
    else if (k === 'restore') {
      if (!take('table'))
        notify(s.x || s.y !== 1 ? '地毯上那两个凹点还露在外头。' : '几角上的那点血，离枕头也太远了。')
      return
    } else if (k.startsWith('dial-')) s.dial = rotate(s.dial, +k.slice(5), 1)
    else if (k === 'flip') s.flipped = !s.flipped
    else if (k === 'zero') {
      s.dial = opening.slice()
      s.flipped = false
    } else return
    save()
    show(true)
  }
  function bind() {
    // A teammate changing stations must not tear down a Chinese IME before
    // the current word is committed.
    root.addEventListener('compositionstart', () => {
      composing = true
    })
    root.addEventListener('compositionend', (e) => {
      composing = false
      if (!desk) return
      requestAnimationFrame(() => {
        if (!composing && root?.contains(e.target)) show(true)
      })
    })
    root.oncancel = (e) => {
      e.preventDefault()
      back()
    }
    root.onclick = (e) => {
      const button = e.target.closest('button[data-y]')
      if (button && !button.disabled) act(button.dataset.y)
    }
    root.oninput = (e) => {
      if (desk && e.target.matches('input[type=text]')) desk.text = e.target.value
      if (!e.target.matches('input[type=search]')) return
      const q = e.target.value.trim()
      let found = false
      for (const item of root.querySelectorAll('details')) {
        item.hidden = !item.textContent.includes(q)
        found ||= !item.hidden
      }
      root.querySelector('[data-empty]').hidden = found
    }
    root.onchange = (e) => {
      if (desk && e.target.matches('[data-leaf]')) {
        desk.selectPage(e.target.value)
        show(true)
        root.querySelector('[data-leaf]')?.focus({ preventScroll: true })
        return
      }
      if (!e.target.matches('select[data-time]')) return
      const index = e.target.dataset.time
      act('date-' + index + '-' + e.target.value)
      root.querySelector(`[data-time="${index}"]`)?.focus({ preventScroll: true })
    }
    root.onpointerdown = (e) => {
      const action = e.target.dataset.y || ''
      if (action.startsWith('wipe-')) {
        sweeping = true
        e.target.setPointerCapture(e.pointerId)
        return wipe(+action.slice(5))
      }
      if (action === 'polish') {
        e.target.setPointerCapture(e.pointerId)
        clearInterval(wipeTimer)
        wipeTimer = setInterval(polish, 140)
        return
      }
      if (!e.target.hasAttribute('data-pan')) return
      e.target.setPointerCapture(e.pointerId)
      drag = [e.clientX, e.clientY, e.pointerId]
    }
    root.onpointermove = (e) => {
      if (sweeping) {
        const k = document.elementFromPoint(e.clientX, e.clientY)?.dataset.y
        if (k?.startsWith('wipe-')) wipe(+k.slice(5))
        return
      }
      if (drag && drag[2] === e.pointerId) {
        room.look(e.clientX - drag[0], e.clientY - drag[1])
        drag = [e.clientX, e.clientY, e.pointerId]
        transition = performance.now() + 700
      }
    }
    root.onpointerup = root.onpointercancel = endPointer
  }
  function key(e) {
    if (e.isComposing || composing) return
    if (e.code === 'Escape') {
      e.preventDefault()
      if (!e.repeat) back()
      return
    }
    if (e.target?.matches('input,textarea,select') || e.ctrlKey || e.metaKey || intro || e.repeat) return
    if (e.code === 'KeyN') act('book')
    else if (e.code === 'KeyH' && !atEnding(s)) act('hint')
    else if (!overlay && !s.done.includes('exit') && /^Digit[1-7]$/.test(e.code))
      visit(Object.keys(names)[Number(e.code.at(-1)) - 1])
    else if (!overlay && s.station === 'home') {
      if (e.code === 'ArrowLeft') room.look(-75, 0)
      if (e.code === 'ArrowRight') room.look(75, 0)
      if (e.code === 'Space' && e.target.tagName !== 'BUTTON') {
        e.preventDefault()
        room.center()
      }
    }
  }
  function render(dt, instant) {
    const view =
      s.station === 'survey' || (s.station === 'lamp' && !s.done.includes('lamp'))
        ? s.station
        : (files[s.station]?.[0] ?? s.station)
    room.frame(s, intro ? 'intro' : atEnding(s) ? 'leave' : view, dt, pins, instant)
  }
  function needsFrame(now) {
    const slow = (s.soft || overlay || s.station !== 'home') && now > transition
    if (now - last < (slow ? 260 : 1000 / 50)) return false
    last = now
    return true
  }
  return {
    message() {
      sent = desk?.message(s)
      return sent
    },
    sync,
    disconnect,
    lag() {
      if (desk) {
        desk.lag = true
        refreshBadge()
      }
    },
    open,
    key,
    needsFrame,
    frame: render,
    blur() {
      endPointer()
      audio.stop()
    },
    get active() {
      return !!root
    },
  }
}
