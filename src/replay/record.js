import { observeActions } from './actions.js'
import { cue, items, currentMix, listenCues, observeNight, validCue } from './cues.js'
import { cam, scene, sun, sky } from '../engine.js'
import { recordLighting } from './lighting.js'
import { filmTitle } from '../absence/cinema.js'
import { backupPanel, download } from './backup.js'
import { packageReplay } from './segments.js'
import { newTape, person, contextOf, encodeTape } from './archive.js'
import { titles } from '../absence/tasks.js'
import { title } from '../absence/evidence.js'
const round = (v) => Math.round(v * 10000) / 10000
const limit = 2048 * 1024 * 1024
const encoder = new TextEncoder()
export function recorder(sample, hero, send, toast, connection, monsters) {
  const setup = backupPanel(toast)
  let recording = false,
    stoppedAt = 0
  function capture(on) {
    if (recording === on) return
    recording = on
    observe.reset()
    queue.length = 0
    views.clear()
    if (on) currentMix()
    else if (tape) {
      stoppedAt = elapsed()
      flush()
    }
  }
  let backup,
    checkpoint = 0,
    checkpointBytes = 0,
    priorPeople = []
  function flush() {
    if (!tape?.frames.length) return
    const last = tape.states.at(-1)
    backup.add(tape)
    checkpoint = elapsed()
    checkpointBytes = total
    tape = { ...newTape(tape.host), created: tape.created, liveMonsters: true }
    if (last)
      tape.states.push([checkpoint, last[1], last[2] + (last[1].paused ? 0 : checkpoint - last[0])])
  }
  function finish() {
    capture(false)
    backup?.close()
    backup = undefined
    tape = undefined
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush()
  })
  let tape,
    origin,
    previous,
    latest,
    lastState,
    next = 0,
    relay = 0,
    total = 0,
    writing = false,
    lastFilm,
    lastMessage,
    activeRound = 0
  const observe = observeNight(observeActions(() => recording && latest?.match.night?.story)),
    queue = []
  listenCues((row) => {
    if (!recording || !latest?.match.night?.story || !validCue(row)) return
    if (tape) entry('cues', [elapsed(), tape.host, ...row])
    else if (queue.length < 64) queue.push(row)
  })
  // Also catch the final input before an immediate server acknowledgement
  // replaces the panel, even on a frame slower than the normal sample rate.
  function onControl(e) {
    if (recording && latest?.match.night?.story && e.target.closest?.('#nightCooperation .taskConsole'))
      observe.sample()
  }
  for (const event of ['click', 'input', 'change']) document.addEventListener(event, onControl)
  const views = new Map()
  const elapsed = () => Math.max(0, Math.round(performance.now() - origin))
  const hemi = scene.children.find((o) => o.isHemisphereLight)
  const buttons = []
  const rounds = document.createElement('select')
  rounds.setAttribute('aria-label', '要导出的场次')
  rounds.hidden = true
  const cuts = []
  function resetCuts() {
    cuts.length = 0
    rounds.replaceChildren(new Option('全部记录', 'all'))
  }
  function mount(parent) {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = '导出回放'
    button.hidden = true
    button.className = 'saveReplay'
    button.onclick = save
    if (!buttons.length) parent.append(rounds)
    parent.append(button)
    buttons.push(button)
  }
  function start(host, cloud) {
    observe.reset()
    queue.length = 0
    backup?.close()
    tape = newTape(host)
    tape.liveMonsters = true
    backup = setup(connection(), tape.created, cloud)
    priorPeople = []
    checkpoint = checkpointBytes = 0
    resetCuts()
    origin = performance.now()
    next = relay = total = activeRound = 0
    previous = lastFilm = lastState = lastMessage = undefined
    views.clear()
  }
  function entry(key, row) {
    if (!recording || !tape || total >= limit) return
    const text = JSON.stringify(row)
    total += encoder.encode(text).byteLength + 1
    tape[key].push(JSON.parse(text))
    if (total >= limit) {
      tape.truncatedAt = row[0]
      tape.events.push([row[0], '缓存已满，记录在此停止', -1])
      send(['record', false])
      capture(false)
      toast('回放缓存已满，请导出后清空缓存以继续记录')
    }
  }
  const event = (label, seat = -1, detail) => entry('events', [elapsed(), label, seat, detail])
  function sync(reply, me) {
    if (latest?.match.round !== reply.match.round) {
      observe.reset()
      queue.length = 0
    }
    const before = latest?.match
    latest = reply
    const night = reply.match.night
    if (recording && night?.story && before?.night?.story && before.round === reply.match.round) {
      const collected = (seat, code) => {
        if (tape && Number.isInteger(seat) && seat >= 0 && seat < 6)
          entry('cues', [elapsed(), seat, cue.collected, code])
      }
      for (const [key, code] of [
        ['lamps', 5],
        ['cameras', 6],
      ])
        for (const seat of night[key] || [])
          if (!before.night[key]?.includes(seat)) collected(seat, code)
      const page = night.reading
      if (
        page &&
        items.indexOf(page.id) > 0 &&
        !before.night.pages?.includes(page.id) &&
        night.pages?.includes(page.id)
      )
        collected(page.owner, 6 + items.indexOf(page.id))
    }
    if (!me.host) {
      if (tape) {
        finish()
        rounds.hidden = true
        for (const b of buttons) b.hidden = true
      }
      capture(!!reply.recording)
      return
    }
    if (!tape && recording) capture(false)
    if (reply.recording != null && recording !== reply.recording) send(['record', recording])
    if (!recording) return
    if (total >= limit) return
    const m = reply.match,
      n = m.night
    const state = contextOf(m)
    const key = JSON.stringify(state)
    if (key !== lastState) {
      entry('states', [elapsed(), state, m.elapsed])
      lastState = key
      const before = previous?.night
      if (m.round && m.round !== activeRound) {
        activeRound = m.round
        const label = n?.shift ? '错层' : n ? '凌晨两点' : '大逃杀'
        if (total < limit) {
          const index = cuts.push(tape.states.at(-1)[0]) - 1
          rounds.add(new Option('第 ' + (index + 1) + ' 局 · ' + label, index))
          rounds.value = String(index)
          rounds.hidden = false
        }
        event(label + '开始', -1, { round: m.round })
      }
      if (!m.round && activeRound) {
        activeRound = 0
        event('本局结束')
        toast('房主可在联机面板导出回放')
      }
      if (m.paused !== previous?.paused && m.round && previous?.round === m.round)
        event(m.paused ? '暂停' : '继续')
      if (m.finished && !previous?.finished) event('本局结算')
      if (n?.story) {
        if (n.back && !before?.back) event('折返三饭')
        if (n.mode === 'vote' && before?.mode !== 'vote') event('最终选择')
        if (n.stage !== before?.stage)
          event(['序章', '第一阶段', '第二阶段', '第三阶段', '最终追逐'][n.stage] || '阶段切换')
        if (n.team && n.team.kind !== before?.team?.kind)
          event(titles[n.team.kind] + ' · ' + (n.spots?.[0]?.name || '任务'))
        for (const id of n.pages || []) if (!before?.pages?.includes(id)) event('拾取 · ' + title(id))
        if (n.wipeLeader != null && before?.wipeLeader == null) event('全员倒下')
        if (n.attempt && n.attempt !== before?.attempt) event('返回任务点')
      }
      previous = JSON.parse(key)
    }
    for (const b of buttons) b.hidden = false
  }
  function view(seat, data) {
    if (!recording) return
    views.set(seat, [performance.now(), data])
  }
  function frame(now) {
    if (!recording || !latest || now < next) return
    next = now + 100
    const self = latest.players.find((p) => p.id === latest.self)
    if (!self) return
    if (latest.match.night?.story) observe.sample()
    else {
      observe.reset()
      queue.length = 0
    }
    if (!self.host && queue.length) {
      let n = Math.min(queue.length, 24)
      while (n > 1 && JSON.stringify(queue.slice(0, n)).length > 850) n--
      send(['effects', queue.splice(0, n)])
    }
    const x = latest.match.night?.story && scene.children.find((o) => o.name === 'X · 雾中剪影')
    const v = [...cam.position.toArray(), ...cam.quaternion.toArray(), cam.fov, hero.hp || 0].map(round)
    if (x?.visible)
      v.push(
        ...[
          ...x.position.toArray(),
          x.rotation.y,
          x.children.find((c) => c.isSkinnedMesh)?.material.opacity ?? 0.7,
        ].map(round),
      )
    if (latest.match.night?.story) {
      const brightness = parseFloat(
        document.getElementById('game').style.getPropertyValue('--night-brightness'),
      )
      recordLighting(v, scene.fog.density, sun.intensity, hemi?.intensity || 0, brightness || 92)
    }
    if (!self.host) {
      if (now >= relay) {
        relay = now + 200
        send(['view', v])
      }
      return
    }
    if (!tape || total >= limit) return
    const all = { [self.seat]: v }
    const actors = latest.match.night?.story && monsters()
    const people = latest.players.map((p) => {
      const u = person(p)
      if (actors) {
        const gear = u.entities?.filter((r) => r[0] >= 4) ?? []
        u.entities = [...(actors.get(p.id) ?? []), ...gear]
      }
      if (p === self && !p.ghost && !p.down) u.pose = sample()
      const remote = views.get(p.seat)
      if (p !== self && remote && performance.now() - remote[0] < 1200) all[p.seat] = remote[1]
      return u
    })
    const prior = priorPeople
    priorPeople = people
    for (const p of people) {
      const old = prior.find((o) => o.seat === p.seat)
      if (!old) event(p.name + ' 加入', p.seat)
      if (old?.fight?.hp != null && p.fight?.hp < old.fight.hp)
        event(p.name + ' 受伤', p.seat, { hp: p.fight.hp })
      if (p.strike && p.strike.at !== old?.strike?.at)
        event(p.name + ' 攻击', p.seat, { gear: p.fight?.gear })
      if (p.down && !old?.down) event(p.name + ' 倒下', p.seat)
      if (old?.down && !p.down && !p.ghost) event(p.name + ' 获救', p.seat)
      if (p.ghost && !old?.ghost) event(p.name + (p.escaped ? ' 上车' : ' 淘汰'), p.seat)
      if (p.pose[4] !== old?.pose[4] && old) event(p.name + (p.pose[4] ? ' 上车' : ' 下车'), p.seat)
      if (p.nightGear?.[1] && p.nightGear[1] !== old?.nightGear?.[1]) event(p.name + ' 拍照', p.seat)
      if (p.flight && !old?.flight) event(p.name + ' 跳伞', p.seat)
      if (p.game && old?.game !== p.game) event(p.name + ' 加入活动', p.seat, { game: p.game })
      if (p.nightGear?.[0] !== old?.nightGear?.[0] && (p.nightGear?.[0] || old?.nightGear?.[0]))
        event(p.name + (p.nightGear?.[0] ? ' 打开手电筒' : ' 关闭手电筒'), p.seat)
      if (latest.match.night?.story)
        for (const [k] of p.entities || [])
          if (k < 4 && !old?.entities?.some((r) => r[0] === k))
            event(['回头客', '晚归者', '查寝人', '模仿者'][k] + ' 出现', p.seat)
    }
    for (const p of prior) if (!people.some((q) => q.id === p.id)) event(p.name + ' 离开', p.seat)
    const screen = document.querySelector('iframe[data-scene]:not([hidden])')
    const film = screen?.dataset.scene
    if (film !== lastFilm) {
      lastFilm = film
      event(film == null ? '动画结束' : '剧情动画 · ' + filmTitle(Number(film)), self.seat, {
        film: film == null ? null : Number(film),
        cue: screen?.cue && { ...screen.cue, offset: screen.roomTime?.() ?? screen.cue.offset },
      })
    }
    const line = ['nightWhisper', 'nightMurmur']
      .map((id) => document.getElementById(id))
      .find((e) => e && !e.hidden)
    const text = line?.textContent
    if (text && text !== lastMessage)
      event(text, self.seat, {
        line: true,
        kind: line.dataset.kind,
        side: Number(line.dataset.side) || 0,
      })
    lastMessage = text
    entry('frames', [
      elapsed(),
      people,
      all,
      [
        scene.fog?.color.getHex(),
        round(scene.fog?.density || 0),
        scene.background?.getHex?.(),
        round(sun.intensity),
        round(hemi?.intensity || 0),
        sky.visible,
      ],
      latest.match.elapsed,
    ])
    if (
      elapsed() - checkpoint >= (checkpoint ? 20000 : 5000) ||
      total - checkpointBytes >= 4 * 1024 * 1024
    )
      flush()
  }
  async function save(e) {
    if (writing || !tape || (!tape.frames.length && !backup.parts.length)) return
    writing = true
    try {
      if (tape.truncatedAt != null && !confirm('缓存已满，文件只包含停止记录之前的内容。继续导出？'))
        return
      const index =
        e.currentTarget.parentElement === rounds.parentElement ? Number(rounds.value) : cuts.length - 1
      const start = cuts[index] ?? 0
      const created = new Date(Date.parse(tape.created) + start).toISOString()
      const parts = backup.parts.slice()
      if (tape.frames.length) parts.push(encodeTape(tape))
      const file = await packageReplay(parts, start, cuts[index + 1])
      download(file, created)
      toast('已导出回放 · ' + (file.size / 1048576).toFixed(1) + ' MB')
    } catch {
      toast('导出失败，缓存仍保留')
    } finally {
      writing = false
    }
  }
  return {
    mount,
    get recording() {
      return recording
    },
    get available() {
      return !!tape
    },
    follow(on) {
      if (!tape) capture(on)
    },
    toggle(me, cloud = false) {
      if (!me?.host || !latest) return
      if (recording) {
        capture(false)
        send(['record', false])
        toast('已停止录制，可以导出回放')
        return
      }
      if (tape && !confirm('开始新录制会替换上一份本机临时记录。需要保留时请先导出。继续吗？')) return
      start(me.seat, cloud)
      capture(true)
      send(['record', true])
      sync(latest, me)
      frame(performance.now())
      toast('开始录制回放、文字和语音')
    },
    async checkpoint() {
      if (!tape) return true
      flush()
      return backup.drain()
    },
    effects(seat, rows) {
      if (!tape || !latest?.match.night?.story) return
      for (const row of rows) if (validCue(row)) entry('cues', [elapsed(), seat, ...row])
    },
    frame,
    sync,
    view,
    event,
    voice: (seat, data) => entry('voice', [elapsed(), seat, data]),
    clear() {
      if (!tape) return
      if (recording) send(['record', false])
      finish()
      rounds.hidden = true
      resetCuts()
      for (const b of buttons) b.hidden = true
    },
    get full() {
      return total >= limit && !!tape
    },
    status() {
      if (!tape) return '未录制'
      const ms = tape.truncatedAt ?? (recording ? elapsed() : stoppedAt)
      return (
        (total >= limit ? '已停止，请导出后清空' : recording ? '录制中' : '已停止') +
        ' · ' +
        Math.floor(ms / 60000) +
        ' 分 ' +
        Math.floor((ms / 1000) % 60) +
        ' 秒 · ' +
        (total / 1048576).toFixed(1) +
        ' MiB · ' +
        backup.status()
      )
    },
    stop() {
      observe.reset()
      queue.length = 0
      finish()
      latest = undefined
      rounds.hidden = true
      resetCuts()
      views.clear()
      for (const b of buttons) b.hidden = true
    },
  }
}
