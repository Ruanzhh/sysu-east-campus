import { sign, showLine } from '../absence/redInk.js'
import { atTime } from './archive.js'
import { farewell, pools, replies } from '../absence/voices.js'

// Older recordings contain the host's rendered text, including quotes and countdown.
const stages = [
  ['awake', '想回家的话……', 2000],
  ['first', '想回家的话，也许你应该去', 6400, '看看……'],
  ['found', '你找到了啊……', 1600],
  ['second', '下一张在', 6400, '……小心点，它们注意到你了……'],
  ['doubt', '情况更糟了', 3000],
  ['third', '最后一张碎片在', 8500, '……'],
  ['leave', '如果你真的那么想离开的话', 3000],
  ['invite', '来麻将房找我吧', 5500],
  ['run', '跑！', 1000],
]
function parse([t, text, seat, d]) {
  const body = text.slice(1, text.lastIndexOf('”'))
  const stage = stages.find(([, prefix]) => body.startsWith(prefix))
  if (stage) {
    const [cue, prefix, duration, suffix] = stage
    return [t, { seat, text, side:d.side, cue, duration, prefix, suffix }]
  }
  const key = Object.keys(replies).find((k) => replies[k] === body)
  const kind =
    d.kind ||
    (farewell.includes(body) || pools[4].includes(body) || key === 'back'
      ? 'chase'
      : key?.startsWith('gone')
        ? 'monster'
        : key?.startsWith('memory')
          ? 'memory'
          : key
            ? 'team'
            : 'daily')
  const duration =
    kind === 'chase'
      ? body.length > 14
        ? 5000
        : 3500
      : kind === 'team'
        ? 4000
        : kind === 'memory' || kind === 'monster'
          ? 5000
          : body.length > 18
            ? 6000
            : body.length > 12
              ? 5000
              : 4000
  return [t, { seat, text, side:d.side, kind, duration }]
}

export function redLines() {
  const whisper = document.createElement('div'),
    murmur = document.createElement('div')
  whisper.id = 'nightWhisper'
  murmur.id = 'nightMurmur'
  whisper.hidden = murmur.hidden = true
  document.querySelector('.replayFx').append(whisper, murmur)
  let rows = [],
    previous
  return {
    load(events) {
      rows = events.filter((r) => r[3]?.line).map(parse)
      previous = null
      whisper.hidden = murmur.hidden = true
    },
    intersects(start, end, id) {
      return rows.some(([t, line]) => line.seat === id && t < end && t + line.duration > start)
    },
    show(ms, id, original) {
      const row = rows[atTime(rows, ms)]
      const line = row?.[1],
        age = ms - row?.[0]
      const visible = original && line?.seat === id && age < line.duration
      whisper.hidden = !visible || !line.cue
      murmur.hidden = !visible || !!line.cue
      if (!visible) return
      if (!line.cue) {
        showLine(murmur, line.text, line.kind, age, line.duration, ms, line.side)
        return
      }
      whisper.classList.toggle('abovePaper', !document.getElementById('nightPage').hidden)
      if (previous !== row) {
        previous = row
        const { cue, text, prefix, suffix } = line
        whisper.dataset.cue = cue
        const div = document.createElement('div')
        if (cue === 'run') {
          const split = text.indexOf('”') + 1
          const countdown = document.createElement('strong')
          countdown.id = 'swarmCountdown'
          countdown.textContent = text.slice(split)
          div.append(text.slice(0, split), countdown)
        } else if (suffix && text.endsWith(suffix + '”')) {
          const place = document.createElement('b')
          place.textContent = text.slice(1 + prefix.length, -1 - suffix.length)
          div.append('“' + prefix, place, suffix + '”')
        } else div.textContent = text
        whisper.replaceChildren(div)
      }
      sign(whisper.firstChild, ms, line.side)
      // Drive CSS with replay time so pause, seeking and speed changes stay in sync.
      for (const animation of whisper.firstChild.getAnimations()) {
        animation.pause()
        animation.currentTime = age
      }
    },
  }
}
