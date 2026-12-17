import { $ } from './engine.js'
import { key as ringKey } from './duel.js'

const ringLeft = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyF: 'jab',
  KeyG: 'kick',
  KeyR: 'heavy',
  KeyT: 'high',
  KeyH: 'roll',
  KeyY: 'super',
}
const ringRight = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyJ: 'jab',
  KeyK: 'kick',
  KeyU: 'heavy',
  KeyI: 'high',
  KeyL: 'roll',
  KeyO: 'super',
}
// Duels and court games share pointer capture, edge buffering and local P2.
export function ringControls({ active, local, enabled, menu, send, unlock, scheme }) {
  const { leftKeys = ringLeft, rightKeys = ringRight, key = ringKey, prefix = 'ring' } = scheme || {}
  const pad = $(prefix + 'Pad'),
    stick = pad.querySelector('b')
  const keys = new Map(),
    pointers = new Map()
  const held = [0, 0],
    pressed = [0, 0]
  let drag = null,
    direction = 0
  const buttons = scheme?.buttons || [
    ['heavy', '重拳'],
    ['high', '重脚'],
    ['super', '绝招'],
    ['jab', '轻拳'],
    ['kick', '轻脚'],
    ['roll', '翻滚'],
  ]
  function change() {
    for (let i = 0; i < 2; i++) {
      let bits = i === 0 ? direction : 0
      if (i === 0) for (const value of pointers.values()) bits |= value
      for (const [code, value] of keys) if (i === Number(local() && code in rightKeys)) bits |= value
      if (scheme) bits = scheme.orient(bits)
      if (held[i] === bits) continue
      const edge = bits & ~held[i]
      pressed[i] |= edge
      held[i] = bits
      if (i === 0) send(bits, edge)
    }
  }
  function reset() {
    keys.clear()
    pointers.clear()
    pressed.fill(0)
    drag = null
    direction = 0
    stick.style.left = stick.style.top = '50%'
    for (const el of $(prefix + 'Buttons').children) el.classList.remove('pressed')
    change()
  }
  function dragPad(e) {
    if (e.pointerId !== drag) return
    const b = pad.getBoundingClientRect()
    const x = (e.clientX - b.left) / b.width - 0.5,
      y = (e.clientY - b.top) / b.height - 0.5
    const r = Math.hypot(x, y),
      m = Math.max(r, 0.31)
    stick.style.left = 50 + (x / m) * 31 + '%'
    stick.style.top = 50 + (y / m) * 31 + '%'
    direction = 0
    if (r > 0.088) {
      if (Math.abs(x / r) > 0.4) direction |= x < 0 ? key.left : key.right
      if (Math.abs(y / r) > 0.48) direction |= y < 0 ? key.up : key.down
    }
    change()
  }
  pad.onpointerdown = (e) => {
    if (!enabled() || drag !== null) return
    unlock()
    drag = e.pointerId
    pad.setPointerCapture(drag)
    dragPad(e)
  }
  pad.onpointermove = dragPad
  pad.onlostpointercapture =
    pad.onpointerup =
    pad.onpointercancel =
      (e) => {
        if (e.pointerId === drag) {
          drag = null
          direction = 0
          stick.style.left = stick.style.top = '50%'
          change()
        }
      }
  for (const [name, label] of buttons) {
    const b = document.createElement('button')
    b.dataset.action = name
    b.textContent = label
    b.onpointerdown = (e) => {
      if (!enabled()) return
      e.preventDefault()
      unlock()
      b.setPointerCapture(e.pointerId)
      b.classList.add('pressed')
      pointers.set(e.pointerId, key[name])
      change()
    }
    b.onlostpointercapture =
      b.onpointercancel =
      b.onpointerup =
        (e) => {
          b.classList.remove('pressed')
          pointers.delete(e.pointerId)
          change()
        }
    $(prefix + 'Buttons').append(b)
  }
  function input(e) {
    if (!active() || e.metaKey || e.ctrlKey || e.altKey) return
    const code = e.code,
      down = e.type === 'keydown'
    e.stopImmediatePropagation()
    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault()
      if (down && !e.repeat) menu()
      return
    }
    if (!enabled()) return
    if (scheme && code === 'KeyC') {
      if (down && !e.repeat) scheme.camera()
      return
    }
    const action =
      leftKeys[code] || rightKeys[code] || (!scheme && !local() && code === 'KeyC' ? 'roll' : '')
    if (!action) return
    e.preventDefault()
    if (e.repeat) return
    if (down) {
      unlock()
      keys.set(code, key[action])
    } else keys.delete(code)
    change()
  }
  addEventListener('keydown', input, true)
  addEventListener('keyup', input, true)
  return { held, pressed, reset }
}
