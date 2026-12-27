// Pointer lock is shared with weapon aiming. Only release locks owned by walking.
export function walkLook(canvas, available, turn, toast) {
  let state = 'idle'
  let announced = false
  const locked = () => state === 'active' && document.pointerLockElement === canvas
  const enabled = () => locked() || state === 'window' || state === 'pending'
  function suspend(next = 'resume') {
    if (!enabled()) return
    state = next
    if (document.pointerLockElement === canvas) document.exitPointerLock()
  }
  function reset() {
    suspend('idle')
    state = 'idle'
    announced = false
  }
  function start() {
    if (state === 'pending' || document.pointerLockElement || !available()) return
    state = 'pending'
    try {
      canvas.requestPointerLock()?.catch(failed)
    } catch {
      failed()
    }
  }
  function failed() {
    if (state !== 'pending') return
    state = available() ? 'window' : 'resume'
    if (!announced) toast('窗口内鼠标环视 · 右键或 Esc 退出')
    announced = true
  }
  document.addEventListener('pointerlockerror', failed)
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas && state === 'pending') {
      state = 'active'
      if (!available()) return suspend()
      if (!announced) toast('鼠标环视 · WASD 移动 · 右键或 Esc 退出')
      announced = true
    } else if (!document.pointerLockElement && state === 'active') {
      state = 'manual'
    }
  })
  document.addEventListener('mousemove', (event) => {
    if ((locked() || (state === 'window' && event.target === canvas)) && available())
      turn(event.movementX, event.movementY)
  })
  return {
    reset,
    enabled,
    locked,
    toggle() {
      if (enabled()) suspend('manual')
      else start()
    },
    suspend,
    sync() {
      if (enabled() && !available()) suspend()
      else if (state === 'resume' && !document.pointerLockElement && available()) start()
    },
  }
}
