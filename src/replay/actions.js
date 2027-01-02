// Only public game controls are recorded. No key log, typed strings or DOM snapshots.
import { cue, emit, items } from './cues.js'
import { title } from '../absence/evidence.js'

export const prompts = [
  '',
  'R 键上车',
  '按 R 救援',
  'R 加入电报 · 准备',
  'R 查看装置',
  'R 拾取手电筒',
  'R 拾取照相机',
  ...items.slice(1).map((k) => 'R 拾取' + title(k)),
]
const byId = (id) => document.getElementById(id)
export function interactionHint() {
  const el = byId('nightHint')
  return el && !el.hidden ? Math.max(0, prompts.indexOf(el.textContent)) : 0
}
export function observeActions(active) {
  let point
  function pointer(e) {
    if (!active() || !(e.target instanceof Element)) return
    const region = e.target.closest(
      '#nightBag,#nightReader,#nightPage,#nightCooperation,#mapBtn,#chart,#close,#mission,#bagOpen,#nightHint,.radioMonitor',
    )
    if (!region) return
    const button = e.target.closest('button')
    const index =
      region.id === 'nightBag' && button
        ? [...region.querySelectorAll('button')].indexOf(button) + 1
        : { mapBtn: 21, close: 22, mission: 23, bagOpen: 24, nightHint: 25 }[region.id] || 0
    const chart = region.id === 'chart'
    const rect = chart
      ? region.getBoundingClientRect()
      : { left: 0, top: 0, width: innerWidth, height: innerHeight }
    const scale = (v) => Math.max(0, Math.min(1000, Math.round(1000 * v)))
    point = [
      scale((e.clientX - rect.left) / rect.width),
      scale((e.clientY - rect.top) / rect.height),
      chart ? 30 : index,
    ]
    if (e.type === 'pointerdown') emit(cue.click, ...point)
  }
  let listening = false
  return {
    reset() {
      point = undefined
      listening = false
      document.removeEventListener('pointermove', pointer, true)
      document.removeEventListener('pointerdown', pointer, true)
    },
    sample(change) {
      if (!listening) {
        listening = true
        document.addEventListener('pointermove', pointer, true)
        document.addEventListener('pointerdown', pointer, true)
      }
      const bag = byId('nightBag')
      const reader = byId('nightReader')
      const gear = reader?.open ? reader.querySelector('.gearCard')?.dataset.gear : null
      const mode =
        gear === 'lamp'
          ? 3
          : gear === 'camera'
            ? 4
            : bag?.open
              ? 1
              : byId('shade')?.hidden === false
                ? 2
                : 0
      change(cue.menu, mode, mode === 1 ? Math.min(9999, Math.round(bag.scrollTop)) : 0)
      const hud = byId('matchHud')?.textContent || ''
      const energy = parseFloat(byId('fuel')?.style.width)
      change(
        cue.hud,
        interactionHint(),
        +(hud.match(/灯[亮灭](\d+)%/)?.[1] ?? 101),
        +(hud.match(/C (\d+)s/)?.[1] ?? 0),
        Number.isFinite(energy) ? Math.round(energy) : 101,
        +hud.includes('无敌'),
        +(hud.match(/(\d+)只(?:追你|异象)/)?.[1] ?? 0),
      )
      if (point) {
        change(cue.pointer, ...point)
        point = undefined
      }
    },
  }
}
