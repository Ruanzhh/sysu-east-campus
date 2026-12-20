import { $ } from '../engine.js'
import { ending, offered } from './operations.js'
import {
  layout,
  spawn,
  point,
  move,
  distance,
  lastFloor,
  itinerary,
  locations,
  field,
  hub,
} from './layout.js'
import {
  advance,
  difficulties,
  difficultyIndex,
  belongings,
  newShift,
  walkingSpeed,
  maxTime,
  person,
  campusPose,
  interactable,
  nearbyFriend,
} from './rules.js'
import { headsUp } from './hud.js'
import { buildWorld } from './world.js'
import { radio } from './radio.js'
import { acoustics } from './audio.js'

const slot = 'sysu.east.night.shift.1'
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x))

export function shiftGame({ unlock, audio, openAudio, release, team, campus }) {
  let active = false,
    online = false,
    pause = false,
    finished = false,
    practice = false,
    watch = 0
  let map,
    world,
    state,
    round,
    hero,
    crew,
    me,
    wake,
    pending,
    roster,
    clock = 0,
    checkpoint
  let keys = {},
    side = 0,
    forward = 0,
    sprint = false,
    crouch = false,
    playing = false
  const sound = acoustics(audio, campus)
  let record = { unlocked: 0, cleared: 0, difficulty: 1 }
  try {
    const stored = JSON.parse(localStorage.getItem(slot))
    if (
      stored &&
      Number.isInteger(stored.unlocked) &&
      stored.unlocked >= 0 &&
      stored.unlocked <= itinerary.length
    ) {
      record = stored
      record.cleared = Number.isInteger(record.cleared)
        ? record.cleared & 4095
        : itinerary.slice(0, Math.min(5, record.unlocked)).reduce((n, i) => n | (1 << i), 0)
      record.unlocked = itinerary.filter((i) => record.cleared & (1 << i)).length
      record.difficulty = difficultyIndex(stored.difficulty)
      const s = stored.save
      if (
        !itinerary.includes(s?.level) ||
        !Number.isSafeInteger(s?.round) ||
        s.round < 1 ||
        !Number.isFinite(s.elapsed) ||
        s.elapsed < 0 ||
        s.elapsed >= maxTime ||
        s.difficulty === 2
      )
        delete record.save
    }
  } catch {}
  function save() {
    try {
      localStorage.setItem(slot, JSON.stringify(record))
    } catch {}
  }
  const ui = headsUp(
    action,
    (x, z) => {
      side = x
      forward = z
    },
    (dx, dy, touch) => {
      if (!playing || ui.panel || pause || me?.ghost) return
      hero.yaw = wrap(hero.yaw + dx * (touch ? 0.007 : 0.0046))
      hero.pitch = Math.max(-1.12, Math.min(1.14, hero.pitch - dy * (touch ? 0.005 : 0.0035)))
    },
    campus,
  )
  const talk = radio({
    team,
    openAudio,
    wake: () => wake?.(true),
    say: (text) => ui.say(text, clock),
    status() {
      if (
        !online ||
        !playing ||
        finished ||
        pause ||
        !hero?.hp ||
        me?.ghost ||
        ui.panel ||
        document.hidden ||
        team()?.showing
      )
        return
      const p = state.people[hero.seat]
      if (!p?.waiting && !p?.hidden) return { map, hero, crew, state, round }
    },
  })
  function releaseControls() {
    talk.mute()
    keys = {}
    side = forward = 0
    sprint = crouch = false
    if (hero) hero.speed = 0
    ui.touch(false, false)
  }
  function panel(open) {
    releaseControls()
    if (open === 'guide') ui.guide(state, map, online, practice)
    else if (open === 'pause') ui.pause()
    else ui.open('')
  }
  function reset() {
    talk.disable()
    active = online = pause = finished = playing = practice = false
    releaseControls()
    sound.stop()
    world?.dispose()
    world = null
    campus.decay.reset()
    ui.reset()
    ui.root.hidden = true
    document.body.classList.remove('shiftMode')
    hero = me = state = map = roster = crew = pending = undefined
    wake = undefined
  }
  function activate(multiplayer) {
    release()
    unlock()
    if (!active) campus.decay.begin(campus.scenery)
    active = true
    online = multiplayer
    finished = pause = practice = false
    watch = clock = 0
    document.body.classList.add('shiftMode')
    ui.root.hidden = false
  }
  function station(level, restore) {
    releaseControls()
    pending = null
    const seat = me?.seat ?? 0
    const m = layout(round, level)
    const incoming = restore && person(seat, restore, field(m, state))
    const position = incoming?.present ? incoming : spawn(m, seat, state)
    hero = {
      ...position,
      seat,
      name: me?.name || '你',
      look: me?.pose?.[6] || 0,
      present: true,
      hp: hero?.hp ?? 100,
      kits: hero?.kits ?? 1,
      host: !me || !!me.captain,
      pitch: -0.06,
    }
    if (level === hub) hero.pitch = 0.105
    if (level === 0) hero.pitch = 0.042
    state.people[seat] ??= belongings()
    if (m !== (map?.base ?? map) || !world) {
      world?.dispose()
      world = buildWorld(round, m, campus)
    }
    map = field(m, state)
    ui.reset()
    if (state.lap && !restore) sound.chime(state.mistake)
    playing = true
    crew = [hero]
  }
  function title() {
    round = 13572
    hero = undefined
    state = newShift(round)
    sound.stop()
    station(0)
    playing = false
    hero.yaw = 0.055
    ui.title(record, !!team())
  }
  function start() {
    activate(false)
    title()
  }
  function saveLevel() {
    const { level, archive, difficulty, at: elapsed } = state
    const { power, focus, bottles, cells, bells } = state.people[0]
    checkpoint = {
      round,
      level,
      archive,
      stamps: state.stamps,
      pass: state.pass,
      revealed: state.revealed,
      elapsed,
      difficulty,
      hp: hero.hp,
      power,
      focus,
      bottles,
      cells,
      bells,
    }
    if (!practice && difficulty !== 2) {
      record.save = checkpoint
      save()
    }
  }
  function solo(data, drill = false) {
    practice = drill
    round = data.round
    const difficulty = difficultyIndex(
      data.difficulty ?? (data.elapsed === undefined ? record.difficulty : 1),
    )
    clock = data.elapsed || 0
    if (difficulty === 0 && !drill)
      clock = Math.min(clock, maxTime - ([840, 600, 330, 90, 430, 720][data.level] ?? 480))
    state = newShift(round, data.level, clock, null, difficulty)
    state.archive = (data.archive || 0) & 7
    state.stamps = (data.stamps ?? ([2, 3].includes(data.level) ? 1 : 0)) & 7
    state.pass = data.pass === true
    state.revealed = (data.revealed || 0) & 96
    if (drill && data.level === hub) {
      state.stamps = 7
      state.pass = true
    }
    hero = undefined
    station(state.level)
    // Persist carry-in resources, never positions, pending actions or attacks.
    if (Number.isInteger(data.hp) && data.hp >= 1 && data.hp <= 100) hero.hp = data.hp
    const bag = state.people[0]
    for (const key of ['power', 'focus'])
      if (Number.isFinite(data[key]) && data[key] >= 0 && data[key] <= 100) bag[key] = data[key]
    for (const key of ['bottles', 'cells', 'bells'])
      if (Number.isInteger(data[key]) && data[key] >= 0 && data[key] <= 4) bag[key] = data[key]
    if (clock < data.elapsed) ui.say('初探 · 已补足本层逃生时间', clock, 4)
    saveLevel()
  }
  function unlocked(level) {
    if (practice || me?.ghost) return
    record.cleared |= 1 << level
    record.unlocked = itinerary.filter((i) => record.cleared & (1 << i)).length
    save()
  }
  function result(won) {
    if (!playing) return
    if (won) {
      if (!practice) {
        if (state.difficulty !== 2) delete record.save
        record.endings = (record.endings || 0) | ending(state).id
        unlocked(state.level)
      }
      sound.chime()
    }
    releaseControls()
    sound.stop()
    playing = false
    const why =
      clock >= maxTime
        ? '零点站已经封闭'
        : '你倒在了' +
          locations[state.level].title +
          '，最后一次受伤来自' +
          (state.people[0].reason || '黑暗')
    ui.result(state, won, why, practice)
  }
  function inform(p) {
    if (p.note) ui.say(p.note, clock)
    if (p.warp && p.warp.at === state.at) {
      Object.assign(hero, point(map, p.warp.i))
      hero.speed = 0
    }
  }
  function step(cmd) {
    const old = state
    const lap = state.lap
    state = advance(state, round, [hero], clock, cmd)
    if (old.level === state.level) map = field(map, state)
    if (hero.escaped) return result(true)
    if (hero.hp <= 0 || clock >= maxTime) return result(false)
    if (old.level !== state.level) {
      if (practice) {
        state = old
        return result(true)
      }
      unlocked(old.level)
      station(state.level)
      saveLevel()
      sound.chime()
    } else if (state.lap !== lap) station(state.level)
    else if (cmd) inform(state.people[0])
  }

  function begin(m, user, notify) {
    activate(true)
    wake = notify
    me = user
    round = m.round
    clock = m.elapsed / 1000
    state = m.night
    station(state.level, user.pose)
  }
  function players() {
    if (!online || !roster) return
    crew = roster
      .filter((u) => !u.ghost)
      .map((u) => {
        if (u.id === me.id) return hero
        const peer = person(u.seat, u.pose, map, u.down ? 0 : 100)
        peer.look = u.pose[6] || 0
        peer.name = u.name
        peer.id = u.id
        return peer
      })
  }
  function update(m, user, members) {
    // Late snapshots from before a handoff must not put us back at the old gate.
    if (m.round === round && m.night.rev < state.rev) return
    finished = false
    roster = members
    me = user
    const previous = state
    state = m.night
    if (previous.level === state.level) map = field(map, state)
    clock = m.elapsed / 1000
    if (previous.level !== state.level || previous.lap !== state.lap) {
      if (previous.level !== state.level) unlocked(previous.level)
      station(state.level)
      sound.chime()
    }
    const p = (state.people[user.seat] ??= belongings())
    if (pending && p.ack >= pending.id) {
      pending = null
      if (p.warp?.at !== previous.people[user.seat]?.warp?.at && p.warp)
        Object.assign(hero, point(map, p.warp.i))
      if (p.note) ui.say(p.note, clock)
    }
    hero.hp = m.health
    hero.kits = m.kits
    hero.downTime = m.exposure / 1000
    hero.host = !!user.captain
    players()
    if (m.paused !== pause || user.ghost || user.down) {
      pause = m.paused
      if (ui.panel) panel()
      releaseControls()
    }
    if (pause) sound.stop()
    talk.check()
  }
  function finish(escaped, outcome) {
    if (finished) return
    if (escaped) {
      record.endings = (record.endings || 0) | ending(outcome).id
      unlocked(outcome.level)
    }
    talk.disable()
    finished = true
    panel()
    sound.stop()
  }
  function send(type, arg) {
    const bag = state.people[hero.seat]
    const cmd = { level: state.level, type, id: bag.ack + 1, arg }
    if (online) {
      if (pending) return ui.say('正等待房间确认', clock, 1)
      pending = cmd
      wake(true)
    } else step({ ...cmd, seat: 0 })
    sound.click()
  }

  function action(k) {
    if (k === 'releaseT' || k === 'releaseY') return talk.drop()
    if (!active || finished || team()?.showing) return
    unlock()
    if (online && k === 'KeyJ') {
      panel()
      return team().open()
    }
    if (!playing) {
      if (k === 'difficulty' && ui.panel === 'title') {
        record.difficulty = (record.difficulty + 1) % difficulties.length
        save()
        return ui.setDifficulty(record.difficulty)
      }
      if (k === 'exit' || (k === 'Escape' && ui.panel === 'title')) return reset()
      if (k === 'start' || (k === 'Enter' && ui.panel === 'title'))
        return solo({ level: 0, round: seed() })
      if (k === 'home' || k === 'Escape') return title()
      if (k === 'continue' && record.save) return solo(record.save)
      if (k === 'retry')
        return solo(
          !practice && state.difficulty === 2 ? { round: seed(), level: 0, difficulty: 2 } : checkpoint,
          practice,
        )
      if (k === 'practice') return ui.practice(record)
      if (/^practice\d{1,2}$/.test(k)) {
        const level = Number(k.slice(8))
        if (itinerary.includes(level) && record.cleared & (1 << level))
          return solo({ level, round: seed() }, true)
      }
      if (k === 'online') {
        reset()
        team().open()
        $('roomMode').value = 'shift'
        $('shiftDifficulty').value = String(record.difficulty)
        $('roomMode').onchange()
      }
      return
    }
    if (k === 'KeyP' && online) {
      talk.mute()
      return team().match.togglePause()
    }
    if (pause) return
    if (!online && k === 'exit') return reset()
    if (!online && k === 'home') return title()
    if (k === 'close') return panel()
    if (online && hero.hp && !me.ghost) {
      if (k === 'voice' && !ui.panel) {
        if (talk.enabled) {
          talk.disable()
          wake(true)
          return ui.say('本局近讲已关闭', clock)
        }
        releaseControls()
        return ui.consent()
      }
      if (k === 'agree' && ui.panel === 'voice') {
        panel()
        return talk.enable()
      }
      if (k === 'tune' && ui.panel === 'bag') {
        if (talk.tuned) {
          panel()
          talk.tune(false)
          return ui.say('对讲机已关', clock)
        }
        if (!talk.enabled) return ui.consent()
        return ui.walkie()
      }
      if (k === 'tuned' && ui.panel === 'walkie' && talk.enabled) {
        panel()
        talk.tune(true)
        return
      }
      if (k === 'KeyT' && !ui.panel) return talk.press()
      if (k === 'KeyY' && !ui.panel) return talk.press(true)
    }
    if (k === 'Escape' || k === 'KeyP') {
      if (ui.panel) return panel()
      if (online) return panel('guide')
      return panel('pause')
    }
    // A teammate may have unlocked the lift between this input and the next frame.
    if (k === 'KeyR' && ui.panel === 'puzzle' && state.decoded) panel()
    if (ui.panel === 'puzzle') {
      const arg = ui.input(k)
      sound.click()
      if (arg) {
        panel()
        send('use', arg)
      }
      return
    }
    if (!me?.ghost && hero.hp) {
      if (k === 'KeyG' && (!ui.panel || ui.panel === 'guide' || ui.panel === 'bag')) {
        if (ui.panel === 'bag') return panel()
        releaseControls()
        return ui.bag(state, map, state.people[hero.seat], hero, online, talk)
      }
      if (ui.panel === 'bag') {
        const item = /^(Digit|Numpad)[123]$/.test(k) ? +k.at(-1) - 1 : -1
        if (item !== -1) {
          panel()
          return send('drop', item)
        }
        if (k === 'take') {
          const d = offered(state, map, hero)
          panel()
          if (d) send('take', d.id)
          return
        }
        if (k === 'KeyV') {
          panel()
          return send('scan')
        }
      }
    }
    if (k === 'Tab' || k === 'KeyM') return panel(ui.panel === 'guide' ? '' : 'guide')
    if (ui.panel || !hero.hp || me?.ghost) {
      if (me?.ghost && k === 'KeyR') watch++
      return
    }
    if (k === 'sprint' || k === 'crouch') {
      sprint = k === 'sprint' && !sprint
      crouch = k === 'crouch' && !crouch
      return ui.touch(sprint, crouch)
    }
    const kind = {
      KeyB: 'rescue',
      KeyV: 'scan',
      KeyE: 'mark',
      KeyQ: 'guide',
      KeyC: 'ring',
      KeyF: 'lamp',
      Digit1: 'drink',
      Digit2: 'battery',
    }[k]
    if (kind) return send(kind)
    if (k !== 'KeyR') return
    const p = state.people[hero.seat]
    const n = interactable(state, map, p, hero)
    if (!p.hidden && !p.waiting && !(hero.kits && nearbyFriend(map, crew, hero))) {
      if (!n) return ui.say('够不到', clock, 1)
      if (
        n.type === 'valve' ||
        n.type === 'receiver' ||
        (n.type === 'gate' && state.level === 2 && !state.decoded && state.done === 7)
      ) {
        releaseControls()
        return ui.examine(state, map, n, round, p)
      }
    }
    send('use', { id: n?.id, lap: state.lap })
  }
  const enabled = () =>
    active && !finished && !team()?.showing && !document.querySelector('dialog[open]')
  window.addEventListener(
    'keydown',
    (e) => {
      if (!enabled() || e.metaKey || e.altKey || e.ctrlKey) return
      if (e.code === 'Tab' && ui.panel && !['guide', 'pause'].includes(ui.panel)) return
      if (
        (e.code === 'Enter' || e.code === 'Space') &&
        e.target.closest?.('#shift button') &&
        ui.panel !== 'puzzle'
      )
        return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.repeat) return
      keys[e.code] = true
      action(e.code)
    },
    true,
  )
  window.addEventListener('keyup', (e) => {
    if (active) keys[e.code] = false
    if (e.code === 'KeyT' || e.code === 'KeyY') talk.drop()
  })
  window.addEventListener('pagehide', talk.disable)
  window.addEventListener('blur', () => {
    if (active) releaseControls()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active) {
      releaseControls()
      sound.stop()
      if (playing && !online && !ui.panel) panel('pause')
    }
  })

  function walk(dt, p) {
    hero.speed = 0
    if (!hero.hp || me?.ghost || ui.panel || team()?.showing) return
    const yaw = (Number(!!keys.ArrowRight) - Number(!!keys.ArrowLeft)) * dt * 2.62
    hero.yaw = wrap(hero.yaw + yaw)
    if (p.hidden || p.waiting) return
    const h = hero.yaw
    const x = side + Number(!!keys.KeyD) - Number(!!keys.KeyA)
    const z = forward + Number(!!(keys.KeyW || keys.ArrowUp)) - Number(!!(keys.KeyS || keys.ArrowDown))
    const d = Math.hypot(x, z)
    hero.crouch = (crouch || !!keys.KeyX) && state.level !== lastFloor
    if (d < 0.08 || dt <= 0) return
    const v = walkingSpeed(p, sprint || keys.ShiftLeft || keys.ShiftRight, hero.crouch, state.level)
    const amount = (v * dt) / Math.max(d, 1)
    const old = { x: hero.x, z: hero.z }
    move(
      map,
      hero,
      (x * Math.cos(h) + z * Math.sin(h)) * amount,
      (x * Math.sin(h) - z * Math.cos(h)) * amount,
      world.canStand,
    )
    hero.speed = Math.min(v, distance(hero, old) / dt)
  }
  function frame(dt) {
    if (finished || pause) return
    const live = playing && (online || !['guide', 'pause', 'bag'].includes(ui.panel))
    if (live) {
      if (online) {
        players()
        talk.check()
      }
      const p = state.people[hero.seat]
      walk(Math.min(dt, 0.12), p)
      if (online) clock = Math.min(state.at + 0.65, clock + dt)
      else {
        clock += dt
        step()
      }
    }
    const view = me?.ghost && crew.length ? crew[watch % crew.length] : hero
    const bag = state.people[view.seat] ?? belongings()
    if (playing) ui.draw(state, map, bag, view, crew, clock, online, !!me?.ghost, pause, practice)
    if (playing) ui.talk(online && !me.ghost && !!hero.hp, talk)
    if (live && playing)
      sound.step(map, state, bag, view, clock, document.hidden || team()?.showing, crew)
    else sound.stop()
    world.draw(state, bag, view, crew, dt, clock)
  }
  return {
    get active() {
      return active
    },
    get online() {
      return online
    },
    start,
    begin,
    update,
    finish,
    reset,
    frame,
    pose: () => campusPose(map, hero),
    command: () => pending,
    receive: talk.receive,
    get voice() {
      return talk.code
    },
  }
}
