import css from './yellow.css' with { type: 'text' }
import propsCss from './props.css' with { type: 'text' }
import inquestCss from './inquest.css' with { type: 'text' }
import { mark, conflict } from './inquest.js'
import plan from './plan-1910.jpg'
import { progress } from './evidence.js'
import { makeAudio } from './audio.js'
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

// This solo exhibit shares the campus renderer. Allocate the set on entry and
// release all its resources when returning to the paused ride.
export function createYellow(host) {
  const audio = makeAudio()
  function cue(name, delay) {
    if (!s.muted) audio.play(name, delay)
  }
  let root, room, s, intro, overlay, drag, pins, messageTimer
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
    const container = root.querySelector('.exhibit')
    const panel = !intro && s.station !== 'home'
    const focus = document.activeElement?.dataset?.y
    const scroll = container.querySelector('article')?.scrollTop
    const expanded = keep ? Array.from(container.querySelectorAll('details'), (d) => d.open) : []
    root.className =
      (intro ? 'intro' : panel ? 'inspect' : 'wide') +
      (overlay ? ' overlay' : '') +
      (s.soft ? ' soft' : '')
    notify('')
    container.innerHTML =
      bar(s, intro, overlay, panel) +
      (overlay
        ? `<article class="paper">${overlayPage(s, overlay)}</article>`
        : intro
          ? cover(s)
          : panel
            ? `<article class="paper">${station(s)}</article>`
            : panorama(s))
    pins = Array.from(root.querySelectorAll('[data-pin]'), (b) => [b.dataset.pin, b])
    if (keep) {
      const article = container.querySelector('article')
      article?.querySelectorAll('details').forEach((d, i) => {
        if (expanded[i]) d.open = true
      })
      if (article) article.scrollTop = scroll || 0
      const previous = Array.from(root.querySelectorAll('[data-y]')).find((b) => b.dataset.y === focus)
      previous?.focus({ preventScroll: true })
    }
    if (document.activeElement === document.body) root.focus({ preventScroll: true })
    last = -Infinity
    transition = performance.now() + 870
  }
  function visit(id) {
    if (id === 'shutter' && s.done.includes('door') && !s.done.includes('lamp') && !s.oldPrint)
      id = 'lamp'
    if (id === 'press' && allowed(s, 'watch') && !allowed(s, 'press')) id = 'watch'
    if (passages.includes(id) && !allowed(s, id)) return
    overlay = ''
    intro = false
    s.station = id
    room.center()
    show()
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
      if (part === 'lamp') s.oldLatch = false
      if (part === 'table') cue(1)
      else if (part !== 'sound') cue(part === 'shutter' ? 'door' : 'mark')
      save()
      show()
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
    if (k === 'leave') return leave()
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
      root.querySelector('header').outerHTML = bar(s, intro, overlay, !intro && s.station !== 'home')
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
      if (id === s.station && passages.includes(id) && !take(id)) notify(conflict(s, id))
      return
    }
    if (k === 'deeper') {
      const part = hintFor(s)
      s.hint[part] = Math.min(3, (s.hint[part] || 1) + 1)
    } else if (k === 'motion') s.soft = !s.soft
    else if (k.startsWith('visit-')) return visit(k.slice(6))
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
      cue(s.sample)
    } else if (k === 'load' && s.sounds.length < 2) s.sounds.push(s.sample)
    else if (k.startsWith('remove-')) s.sounds.splice(+k.slice(7), 1)
    else if (k === 'compare' || k === 'pair') {
      if (s.sounds.length !== 2) return notify('还差一声。')
      cue(s.sounds[0])
      cue(s.sounds[1], 0.74)
      if (k === 'pair') {
        notify(s.muted ? '一声闷响 · 一声脆响' : '门外传来的响声……')
      } else if (!take('sound')) {
        notify(s.sounds[1] !== 2 ? '哪一声在屋外也听得真切？' : '对照教授说的第一声，再看看倒下的家具。')
      }
      return
    } else if (k.startsWith('type-')) {
      if (s.lines.length >= 6) return notify('字盘满了。哪一枚要取下来？')
      const id = k.slice(5)
      if (!s.lines.includes(id)) s.lines.push(id)
    } else if (k.startsWith('pull-')) s.lines.splice(+k.slice(5), 1)
    else if (k === 'undo') s.lines.pop()
    else if (k === 'clear') s.lines = []
    else if (k === 'print') {
      if (s.lines.length !== 6) return notify('清样上还有空白。')
      if (!take('press')) {
        if (s.lines.includes('window')) notify('检查平面图。黄屋的窗能走人吗？')
        else if (s.lines.includes('hidden')) notify('破门之后，床底已经搜过。')
        else if (s.lines.indexOf('trace') < s.lines.indexOf('palm')) notify('看看印在墙上的到底是什么。')
        else notify('她落闩时，那只手还在黄屋里么？再听听后一声。')
      }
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
    root.oncancel = (e) => {
      e.preventDefault()
      back()
    }
    root.onclick = (e) => {
      const button = e.target.closest('button[data-y]')
      if (button && !button.disabled) act(button.dataset.y)
    }
    root.oninput = (e) => {
      if (!e.target.matches('input[type=search]')) return
      const q = e.target.value.trim()
      let found = false
      for (const item of root.querySelectorAll('details')) {
        item.hidden = !item.textContent.includes(q)
        found ||= !item.hidden
      }
      root.querySelector('[data-empty]').hidden = found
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
    if (e.code === 'Escape') {
      e.preventDefault()
      if (!e.repeat) back()
      return
    }
    if (e.target?.tagName === 'INPUT' || e.ctrlKey || e.metaKey || intro || e.repeat) return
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
      s.station === 'lamp' && !s.done.includes('lamp') ? 'lamp' : (files[s.station]?.[0] ?? s.station)
    room.frame(s, intro ? 'intro' : atEnding(s) ? 'leave' : view, dt, pins, instant)
  }
  function needsFrame(now) {
    const slow = (s.soft || overlay || s.station !== 'home') && now > transition
    if (now - last < (slow ? 260 : 1000 / 50)) return false
    last = now
    return true
  }
  return {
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
