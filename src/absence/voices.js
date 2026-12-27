// Local to each listener. Plot directions and countdown use the room clock in guidance.js.
export const pools = {
  1: [
    '是谁告诉你，这里有麻将房的',
    '你听说过一人麻将怪谈吗，也许那并不是真相……',
    '你喜欢打麻将吗',
    '平时凑齐四个人……容易吗',
    '放假了，学校里就这么安静啊……',
  ],
  2: ['学校的样子……有点奇怪……', '也许这个地方也没有那么糟……也许吧……', '你会害怕……熟悉的人吗'],
  3: [
    '它们到底是什么……幽灵、鬼魂',
    '留在这里……也是一种选择',
    '一个人打麻将……真的很奇怪吗',
    '你平时会等舍友一起吃饭吗',
    '如果你一直不回宿舍……会有人来找你吗',
    '你还记得……上一次有人主动找你聊天是什么时候吗',
    '平时有人陪你打麻将吗',
    '你平时一个人还是和同学吃饭',
  ],
  4: ['跑，别停下', '或者……存在着另一种选择'],
}
const afterEncounter = [
  '记得遵循规则……',
  '它们以前……长这样吗',
  '它们从哪儿来的啊……',
  '为什么它们会盯上你……',
]
export const farewell = [
  '你听说过吗……人会死三次',
  '第一次，是心脏停止跳动的时候',
  '第二次，是人们为他举行葬礼的时候',
  '第三次，是最后一个记得他的人……忘记他的时候',
  '……一定是这个顺序吗',
  '你会记住今晚吗……',
]
export const replies = {
  hurt: '……抱歉……',
  rescue: '你还真回去了……',
  together: '你们好像有说不完的话……',
  partners: '你们肯定不缺牌搭子吧',
  apart: '咦，刚才那个人呢',
  alone: '他们知道你在哪里吗',
  meet: '……只是暂时分开',
  dorm: '这里以前……住着几个人来着',
  library: '这里只有一张桌子吗',
  lab: '好熟悉的地方……',
  memory1: '后来……他们一起去吃饭了吗',
  memory2: '刚才……是不是有人在说话',
  memory3: '那个人……最后说了什么',
  back: '真的要这样吗……',
  // Monster indices follow night.js: watcher, latecomer, inspector, impostor.
  gone0: '与人对视并非坏事……',
  gone1: '终于安静了……又有点太安静了……',
  gone2: '夜晚的光……太过刺眼',
  gone3: '果然，还是不应该靠得太近……',
}
const intervals = { 1: [22, 32], 2: [18, 26], 3: [14, 22] }
const priorities = { daily: 0, team: 1, monster: 2, memory: 3 }
export function createVoice(random = Math.random) {
  const used = new Set()
  const cycle = new Set()
  let lastDaily
  const between = (lo, hi) => 1000 * (lo + random() * (hi - lo))
  const pick = (lines) => lines[Math.floor(random() * lines.length)]
  let phase, due, previous, paused, resumeAt, pending, group, since, encounter, returning
  let earliest = 0,
    beat = 0,
    kind = 'daily',
    duration = 0,
    met = false
  const teammates = new Map()

  function event(name, now, type = 'team', delay = 2000, text = replies[name]) {
    if (!text || phase === 4 || used.has(name) || used.has(text)) return
    if (pending && now < pending.until && priorities[pending.type] >= priorities[type]) return
    pending = { name, text, type, at: now + delay, until: now + delay + 10000 }
  }
  function threat(index, now, seen) {
    if (phase !== 2 && phase !== 3) return
    if (index != null) {
      if (!met && phase === 2) for (const line of pools[2]) if (used.has(line)) cycle.add(line)
      met = true
      encounter = index
      if (pending?.type === 'monster') pending = null
    } else if (encounter != null) {
      const diary = [5, 2, 3, 1][encounter]
      if (seen.includes(diary) || random() < 0.5) event('gone' + encounter, now, 'monster', 3000)
      encounter = null
    }
  }
  function observe(now, pose, friends, back) {
    returning = back
    if (phase === 4) return
    let near = false,
      active = false
    for (const p of friends) {
      const state = p.ghost ? 'lost' : p.down ? 'down' : 'up'
      const old = teammates.get(p.seat)
      teammates.set(p.seat, state)
      if (old && old !== state && state !== 'up') {
        const text = p.ghost ? '▓▓▓从你身边消失了……' : (p.name || '队友') + '倒下了……'
        event(state + p.seat, now, 'team', 2000, text)
      }
      if (state !== 'up' || !p.pose) continue
      active = true
      near ||=
        Math.abs((p.pose[5] || 0) - (pose[5] || 0)) < 3 &&
        Math.hypot(p.pose[0] - pose[0], p.pose[1] - pose[1]) < 10
    }
    const next = active ? (near ? 'together' : 'alone') : null
    if (group !== next) {
      if (pending && ['apart', 'meet', 'alone', 'together', 'partners'].includes(pending.name))
        pending = null
      if (group && next && now - since >= 5000) event(near ? 'meet' : 'apart', now)
      group = next
      since = now
    } else if (group && now - since >= 35000) {
      event(group === 'together' && used.has(group) ? 'partners' : group, now)
      since = now
    }
  }
  function tick(stage, now, blocked, size = 1) {
    stage = Math.max(1, stage)
    if (phase !== stage) {
      phase = stage
      pending = group = encounter = null
      cycle.clear()
      beat = 0
      previous = resumeAt = now
      paused = false
      due = now + (stage === 4 ? between(8, 10) : between(10, 15))
    }
    // Suspend the random timer during films, instructions and UI. Event deadlines stay local to the scene.
    if (paused) due += Math.max(0, now - previous)
    previous = now
    if (paused && !blocked) resumeAt = now + 3000
    paused = blocked
    if (blocked || now < earliest || now < resumeAt) return
    if (pending && now >= pending.until) pending = null
    let text
    if (stage === 4) {
      if (now < due || beat > farewell.length) return
      kind = 'chase'
      text = beat ? farewell[beat - 1] : returning ? replies.back : pick(pools[4])
      beat++
    } else if (pending) {
      if (now < pending.at) return
      ;({ text, type: kind } = pending)
      used.add(pending.name)
      pending = null
    } else if (now >= due) {
      kind = 'daily'
      const options = pools[stage].slice()
      if (stage === 1) options.push(size > 1 ? '你们是什么时候认识的' : '你一个人来的……怎么不叫上朋友呢')
      if (stage === 2 && met) options.push(...afterEncounter)
      let choices = options.filter((line) => !cycle.has(line))
      if (!choices.length) {
        cycle.clear()
        choices = options.filter((line) => line !== lastDaily)
      }
      text = lastDaily = pick(choices)
      cycle.add(text)
    }
    if (!text) return
    used.add(text)
    duration =
      kind === 'chase'
        ? text.length > 14
          ? 5000
          : 3500
        : kind === 'team'
          ? 4000
          : kind === 'monster' || kind === 'memory'
            ? 5000
            : text.length > 18
              ? 6000
              : text.length > 12
                ? 5000
                : 4000
    earliest = now + duration + 5000
    if (stage !== 4) due = now + between(...intervals[stage])
    else if (beat === 1) due = now + between(11, 12)
    else if (beat === 5) due = now + duration + 6000
    else if (beat === 6) due = now + 12000
    else due = now + between(7, 10)
    return text
  }
  return {
    tick,
    event,
    observe,
    threat,
    cancelLocation() {
      if (['dorm', 'library', 'lab'].includes(pending?.name)) pending = null
    },
    get kind() {
      return kind
    },
    get duration() {
      return duration
    },
  }
}
