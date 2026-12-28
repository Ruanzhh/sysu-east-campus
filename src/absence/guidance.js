import { sign } from './redInk.js'
import { invitationMs, chaseCountdown, finalLeadMs, storyRoute, sites } from './story.js'

export function whisperLocation(name) {
  // Keep room numbers and reading areas, including the dorm's building separator.
  const [building, detail] = name.split(' · ')
  return /^(?:\d+楼 \d+|[AB]\d+|阅览区)$/.test(detail) ? name : building
}

// Use the room timeline, including pauses. Picking up the first ticket changes stage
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
  if (s.back && elapsed >= s.inviteAt && elapsed < s.inviteAt + invitationMs) return 'invite'
  return chaseCountdown(s, elapsed) || ''
}

export function guidance(sound) {
  const layer = document.createElement('div')
  layer.id = 'nightWhisper'
  layer.hidden = true
  document.body.append(layer)
  let key
  const lines = {
    invite: '来麻将房找我吧……\n给你留了个位置……',
    awake: '想回家的话……',
    found: '你找到了啊……',
    doubt: '情况更糟了，真的还要继续吗……',
    leave: '如果你真的那么想离开的话……',
    resign: '如果你真的那么想离开的话……',
  }
  function clear() {
    if (key == null) return
    layer.hidden = true
    key = null
  }
  function frame(s, elapsed, seed, seat, reading) {
    const cue = cueAt(s, elapsed)
    if (!cue) return clear()
    if (!layer.hidden && layer.dataset.cue !== 'black') sign(layer.firstChild, elapsed, s.side)
    layer.dataset.side = s.side || 0
    const index = 0
    layer.classList.toggle('abovePaper', reading)
    if (typeof cue === 'number' && !layer.hidden && layer.dataset.cue === 'run') {
      const seconds = layer.querySelector('strong')
      if (seconds.dataset.count !== String(cue)) {
        seconds.dataset.count = cue
        seconds.firstChild.data = '还有 ' + cue + ' 秒，它们将蜂拥而至……规则将失去作用'
        sound.heartbeat()
      }
      return
    }
    const token = [seed, cue === 'resign' ? 'leave' : cue, index, s.team?.seats.length, s.taskVersion].join(':')
    if (token === key) return
    key = token
    layer.hidden = false
    const run = typeof cue === 'number'
    layer.dataset.cue = run ? 'run' : cue
    const line = document.createElement('div')
    layer.replaceChildren(line)
    if (cue === 'black') return
    const place = (p, mine = true) => {
      const label = document.createElement(mine ? 'b' : 'span')
      label.textContent = whisperLocation(p.name)
      line.append(label)
    }
    sign(line, elapsed, s.side)
    line.append('“')
    if (cue === 'first') {
      line.append('想回家的话，也许你应该去')
      place(s.stage === 1 ? sites(s, seed)[0] : storyRoute(seed, s.cast.length)[1])
      line.append('看看……')
    } else if (cue === 'second') {
      line.append('下一张在')
      place(sites(s, seed)[index] ?? sites(s, seed)[0])
      line.append('……小心点，它们注意到你了……')
    } else if (cue === 'third') {
      line.append('最后一张碎片在')
      place(sites(s, seed)[0])
      line.append('……')
    } else if (run) {
      line.append('跑！\n别回头！')
      sound.heartbeat()
    } else {
      line.append(lines[cue])
      if (cue === 'found' || cue === 'invite') sound.tile()
      if (cue === 'awake' || cue === 'doubt') sound.hush(cue === 'doubt')
    }
    line.append('”')
    if (run) {
      const warning = document.createElement('strong')
      warning.id = 'swarmCountdown'
      warning.dataset.count = cue
      warning.textContent = '还有 ' + cue + ' 秒，它们将蜂拥而至……规则将失去作用'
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
