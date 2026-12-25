import { chaseCountdown, finalLeadMs, storyRoute, sites } from './story.js'

export function whisperLocation(name) {
  // Keep room numbers and reading areas, including the dorm's building separator.
  const [building, detail] = name.split(' · ')
  return /^(?:\d+楼 \d+|[AB]\d+|阅览区)$/.test(detail) ? name : building
}

// Use the room timeline, including pauses. Picking up rumor 1 changes stage
// but must neither start nor restart the opening whisper.
export function cueAt(s, elapsed) {
  if (s.mode === 'intro' || s.film) return ''
  if (s.stage <= 1) {
    const t = elapsed - (s.introEnd ?? s.since) - 25000
    return t < 0 ? '' : t < 2000 ? 'awake' : t < 8400 ? 'first' : ''
  }
  const t = elapsed - s.since
  if (s.stage === 2) return t < 1600 ? 'found' : t < 8000 ? 'second' : ''
  if (s.stage === 3) return t < 3000 ? 'doubt' : t < 11500 ? 'third' : ''
  if (s.mode === 'vote' ? t < finalLeadMs : elapsed < s.countdownAt)
    return t < 2000 ? 'leave' : t < 3000 ? 'resign' : 'black'
  return chaseCountdown(s, elapsed) || ''
}

export function guidance(sound) {
  const layer = document.createElement('div')
  layer.id = 'nightWhisper'
  layer.hidden = true
  document.body.append(layer)
  let key
  const lines = {
    awake: '你怎么在这里？',
    found: '找到了啊。',
    doubt: '情况更糟了，真的还要继续吗？',
    leave: '……就这么想走吗？',
    resign: '算了。',
  }
  function clear() {
    if (key == null) return
    layer.hidden = true
    key = null
  }
  function frame(s, elapsed, seed, seat, reading) {
    const cue = cueAt(s, elapsed)
    if (!cue) return clear()
    const index = 0
    layer.classList.toggle('abovePaper', reading)
    const token = [seed, cue, index, s.team?.seats.length, s.taskVersion].join(':')
    if (token === key) return
    key = token
    layer.hidden = false
    const run = typeof cue === 'number'
    layer.dataset.cue = run ? 'run' : cue
    const line = document.createElement('div')
    layer.replaceChildren(line)
    if (cue === 'black') return
    const you = s.cast.length > 1 ? '你们' : '你'
    const place = (p, mine = true) => {
      const label = document.createElement(mine ? 'b' : 'span')
      label.textContent = whisperLocation(p.name)
      line.append(label)
    }
    line.append('“')
    if (cue === 'first') {
      line.append('想回家的话，就去')
      place(s.stage === 1 ? sites(s, seed)[0] : storyRoute(seed)[1])
      line.append('吧。\n那里有' + you + '的车票。')
    } else if (cue === 'second') {
      line.append('它们应该也注意到' + you + '了。\n下一处在')
      place(sites(s, seed)[index] ?? sites(s, seed)[0])
      line.append('。')
    } else if (cue === 'third') {
      line.append('最后一张碎片在')
      place(sites(s, seed)[0])
      line.append('。\n别怪我没提醒过' + you + '。')
    } else if (run) {
      line.append('跑！\n别回头！')
      sound.heartbeat()
    } else {
      line.append(lines[cue])
      if (cue === 'found') sound.tile()
      if (cue === 'awake' || cue === 'doubt') sound.hush(cue === 'doubt')
    }
    line.append('”')
    if (run) {
      const warning = document.createElement('strong')
      warning.id = 'swarmCountdown'
      warning.textContent = '还有 ' + cue + ' 秒，它们将蜂拥而至。'
      line.append(warning)
    }
  }
  return {
    frame,
    clear,
    get quiet() {
      return !layer.hidden && ['awake', 'doubt', 'leave', 'resign', 'black'].includes(layer.dataset.cue)
    },
  }
}
