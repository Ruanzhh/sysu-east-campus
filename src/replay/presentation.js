import { replayHud } from './hud.js'
import { jumpScare } from '../nightEffects.js'
import { figure } from '../nightFigures.js'
import { gl } from '../engine.js'
import { taskPanel } from '../absence/taskPanel.js'
import { artifact } from '../absence/evidence.js'
import { atTime } from './archive.js'
import { cue, items, devices } from './cues.js'
import styles from '../nightGuide.css' with { type: 'text' }

const noop = () => {}
export function presentation(models) {
  const root = document.createElement('div')
  root.className = 'replayFx'
  root.innerHTML =
    '<div class="nightDanger"></div><div id="nightPage" class="paperView" hidden></div><dialog id="nightCooperation" inert></dialog>'
  const css = document.createElement('style')
  css.textContent = styles
  document.head.append(css)
  document.getElementById('game').append(root)
  const [danger, page, box] = root.children
  for (const name of ['left', 'right', 'top', 'bottom', 'all', 'lamp']) {
    const edge = document.createElement('i')
    edge.className = name
    danger.append(edge)
  }
  const hud = replayHud(root, models)
  const panel = taskPanel(box, noop, noop, noop, true)
  const scare = jumpScare(),
    faces = []
  let hit, key, seat
  function show(tape, tracks, ms, id, original) {
    const state = tape.states[atTime(tape.states, ms)]
    const match = state?.[1],
      s = match?.night
    const active = original && s?.story
    const last = (k) => {
      const rows = tracks?.get(k)
      return active && rows ? rows[atTime(rows, ms)] : null
    }
    hud(tape,match,ms,id,last,active)
    const edge = last(cue.danger)
    danger.hidden = !edge
    if (edge) {
      danger.classList.toggle('urgent', !!edge[3])
      for (let i = 0; i < 6; i++) danger.children[i].style.opacity = edge[4 + i] / 100
    }
    const age = ms - last(cue.jolt)?.[0]
    gl.domElement.style.transform =
      age < 180 ? 'scale(1.015) translateX(' + Math.sin(age * 0.09) * (1 - age / 180) * 3 + 'px)' : ''
    const face = last(cue.scare)
    const next = ms - face?.[0] < 780 ? face : null
    if (hit !== next) {
      scare.clear()
      hit = next
      if (hit) {
        const kind = hit[3]
        scare.show((faces[kind] ??= figure(kind).face()), kind)
      }
    }
    if (hit) scare.frame(0, (ms - hit[0]) / 1000)
    const pageRow = last(cue.page)
    const item = active && (pageRow ? items[pageRow[3]] : items.find((k) => k === s.reading?.id))
    page.hidden = !item
    if (item && key !== item + ':' + match.round) {
      key = item + ':' + match.round
      page.replaceChildren(artifact(item, match.round))
    }
    const values = last(cue.panel)
    const team = s?.team
    if (seat !== id) panel.reset()
    seat = id
    if (
      !active ||
      !team ||
      item ||
      !devices.includes(team.kind) ||
      !team.ready ||
      !Array.isArray(team.seats) ||
      team.seats.length > 6 ||
      (values && devices[values[3]] !== team.kind)
    )
      return panel.reset()
    const elapsed = state[2] + (match.paused ? 0 : ms - state[0])
    panel.show(s, id, elapsed, false, false, values?.slice(4))
  }
  return show
}
