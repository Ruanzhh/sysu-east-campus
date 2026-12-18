import { nightDesk } from './nightDesk.js'
import { campusDecay } from './nightDecay.js'
import { nightGuide } from './nightGuide.js'
import { stairLights } from './nightPath.js'
import { apparition, bloodTrail } from './nightEffects.js'
import { $, T, scene, cam, sky, sun } from './engine.js'
import { makePerson, animatePerson } from './people.js'
import { colors } from './room-protocol.js'
import {
  pursuit,
  clearLine,
  attackReady,
  deadline,
  routeFor,
  inReach,
  objectives,
} from './nightRules.js'

const rules = [
  '回头客 · 转身盯住它',
  '晚归者 · 别奔跑',
  '查寝人 · 熄灯并静止',
  '模仿者 · 靠近队友或拍照驱散',
]
const whispers = [
  '广播　请不要回答自己的点名。',
  '楼上的麻将还在响。',
  '你身后多了一双脚步。',
  '广播　四点以后，校门不再开放。',
]
export function nightGame({
  release,
  npcs,
  blocks,
  playing,
  clouds,
  audio,
  ground,
  sample,
  hero,
  wake,
  toast,
}) {
  const decay = campusDecay()
  let currentRound, inputs
  const desk = nightDesk(release, tone, (index, moves) => {
    inputs = moves
    clue = index
    wake()
    tone(675)
  })
  const guide = nightGuide(rules, release, key)
  const stairs = stairLights()
  const hud = $('matchHud'),
    hint = $('nightHint')
  const hemi = scene.children.find((o) => o.isHemisphereLight)
  const beam = new T.SpotLight(0xffedc3, 150, 46, 0.48, 0.68, 1.4)
  const signal = new T.Mesh(new T.OctahedronGeometry(0.48), new T.MeshBasicMaterial({ color: 0xffcc85 }))
  const shade = new T.MeshBasicMaterial({ color: 0x080612 })
  const label = document.createElement('div')
  label.className = 'nametag'
  label.hidden = true

  const pool = []
  let wave = []
  let distort,
    trail,
    rescue,
    kit,
    rig,
    original,
    normal,
    saved,
    route,
    targetsDone,
    targets,
    me,
    alive,
    clock,
    stamp,
    done,
    clue,
    light,
    battery,
    monster,
    next,
    flash,
    cool,
    until,
    notice,
    beat,
    seed,
    shield,
    inspection,
    last
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function tone(hz, len = 0.6, gain = 0.06) {
    const ac = audio()
    if (!ac) return
    const o = ac.createOscillator(),
      g = ac.createGain(),
      t = ac.currentTime
    o.frequency.setValueAtTime(hz, t)
    o.frequency.exponentialRampToValueAtTime(hz * 0.53, t + len)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gain, t + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    o.connect(g).connect(ac.destination)
    o.start()
    o.stop(t + len)
  }
  function say(text, seconds = 5) {
    notice = text
    until = clock + seconds
  }
  function begin(round, user) {
    currentRound = round
    decay.begin()
    $('names').append(label)
    if (!rig) {
      rig = makePerson()
      distort = apparition(rig)
      trail = bloodTrail()
      original = rig.p.children.find((o) => o.isSkinnedMesh)
      normal = original.material
      pool.push({ rig, distort, original, normal })
    }
    rig.p.visible = false
    saved = {
      fog: scene.fog,
      bg: scene.background,
      sun: sun.intensity,
      hemi: hemi.intensity,
      sky: sky.visible,
      clouds: clouds.visible,
    }
    for (const n of npcs) scene.remove(n.p)
    trail.begin()
    trail.add(-85.3, 9.45, 889.6, 1.4)
    scene.add(beam, beam.target, signal)
    scene.fog = new T.FogExp2(0x101627, 0.033)
    scene.background = new T.Color(0x101627)
    sky.visible = clouds.visible = false
    sun.intensity = 0.09
    hemi.intensity = 0.24
    stairs.begin()
    guide.begin()
    hint.hidden = false
    route = routeFor(round)
    seed = round + user.seat * 941
    done = clock = flash = cool = beat = 0
    stamp = performance.now()
    next = 32 + random() * 12
    light = false
    battery = 100
    shield = false
    last = -1
    inspection = 1
    $('chapter').textContent = '东校异闻录　/　02:00'
    say('最后一局散了。广播说，四点以前必须离校。', 7)
  }
  const visitors = []
  function syncVisitors(players, user) {
    let index = 0
    for (const p of players) {
      if (p.id === user.id) continue
      for (const [kind, x, y, z, angle] of p.entities || []) {
        if (kind === 4) continue
        if (!visitors[index]) {
          const body = makePerson()
          const mesh = body.p.children.find((o) => o.isSkinnedMesh)
          visitors.push({ body, mesh, normal: mesh.material, distort: apparition(body) })
        }
        const a = visitors[index++]
        a.kind = kind
        a.mesh.material = kind === 3 ? a.normal : shade
        a.body.p.scale.y = kind === 3 ? 1 : 1.22
        a.target = new T.Vector3(x / 100, y / 100, z / 100)
        if (!a.body.p.visible || a.body.p.position.distanceTo(a.target) > 6)
          a.body.p.position.copy(a.target)
        a.body.p.rotation.y = angle / 100
        a.body.p.visible = true
      }
    }
    for (; index < visitors.length; index++) visitors[index].body.p.visible = false
  }
  function vanish() {
    monster = null
    wave = []
    for (const item of pool) item.rig.p.visible = false
    label.hidden = true
    const { delay, jitter } = pursuit(done)
    next = clock + delay + random() * jitter
  }
  function reset() {
    if (!saved) return
    vanish()
    syncVisitors([], me)
    label.remove()
    rescue = undefined
    for (const n of npcs) scene.add(n.p)
    desk.close()
    inputs = undefined
    decay.reset()
    guide.reset()
    stairs.reset()
    trail.reset()
    scene.remove(beam, beam.target, signal)
    scene.fog = saved.fog
    scene.background = saved.bg
    sky.visible = saved.sky
    clouds.visible = saved.clouds
    sun.intensity = saved.sun
    hemi.intensity = saved.hemi
    me = null
    targets = null
    saved = null
    clue = undefined
    hint.classList.remove('danger')
    hint.hidden = true
    hint.textContent = ''
  }
  function update(m, user, players) {
    syncVisitors(players, user)
    desk.sync(m, user)
    guide.team(players)
    if (m.paused && guide.open) guide.toggle()
    if (!me?.down && user.down) say('对讲机已发出求救 · 等待队友', 4)
    if (me?.down && !user.down && !user.ghost) say('你被扶了起来。', 3)
    me = user
    alive = players.filter((p) => !p.ghost)
    kit = m.kits
    if (user.down) {
      vanish()
      hud.textContent = '倒地 · 等待救援 ' + Math.max(0, 20 - Math.floor(m.exposure / 1000)) + 's'
    }
    stamp = performance.now()
    clock = m.elapsed / 1000
    if (done !== m.night.done) {
      const old = done
      done = m.night.done
      battery = 100
      if (!old) {
        light = true
        say('纸条　沿走廊下楼。不要相信第二个自己。')
      } else {
        shield = true
        say(
          done === 15
            ? '广播　出口已开放。每个人都必须亲自离开。'
            : '调查完成 · 获得护符，抵挡下一次袭击',
        )
      }
      if (pursuit(done).second && !pursuit(old).second) {
        vanish()
        next = clock + 7
        cool = clock
        say('第二阶段 · 群影追逐。按 C 拍照可驱散整群，护符可挡一次袭击。', 7)
      }
      tone(517)
      if (done === 15) {
        vanish()
        scene.fog.color.setHex(0x35131e)
        scene.background.copy(scene.fog.color)
        next = Math.min(next, clock + 4)
      }
    }
    if (!targets || targetsDone !== done) {
      targetsDone = done
      targets = objectives(route, done)
      for (const p of targets) if (p.i) trail.add(p.x, ground.floorAt(p.x, p.z, p.level), p.z, p.i)
    }
    if (me.ghost) vanish()
  }
  const distance = (p, x, z) => Math.hypot(p.x - x, p.z - z)
  function nearby([x, z, , , , h = 0]) {
    return alive.find(
      (p) =>
        p.down && Math.abs((p.pose[5] || 0) - h) < 1 && Math.hypot(x - p.pose[0], z - p.pose[1]) <= 4,
    )
  }
  function key(k) {
    const pose = sample()
    if (k === 'KeyR' || k === 'KeyB') {
      const friend = nearby(pose)
      if (friend && kit && !pose[4]) {
        rescue = friend.seat
        wake()
        return
      }
      if (k === 'KeyB') return toast(kit ? '靠近倒地队友后救援' : '急救包已用完')
      const p = targets.find((t) => inReach(t, pose))
      if (!p) return toast('靠近地图上的菱形标记')
      if (p.game) return desk.open(currentRound, p)
      clue = p.i
      wake()
      return
    }
    if (!done) return toast('先按 R 调查麻将桌')
    if (k === 'KeyF') {
      light = !light && battery > 0
      return
    }
    if (k === 'KeyC') {
      if (clock < cool) return toast('相机正在充电')
      cool = clock + (pursuit(done).second ? 32 : 55)
      flash = clock + 0.25
      tone(1390, 0.12)
      if (monster) {
        vanish()
        say('底片上只有你一个人。', 3)
      } else say('快门响了。没有拍到任何东西。', 2)
    }
  }
  function spawn(x, z, yaw, check = false) {
    const kind = check ? 2 : done === 15 && last !== 3 ? 3 : (last + 1 + Math.floor(random() * 3)) % 4
    last = kind
    const a = yaw + (kind === 0 ? Math.PI : random() - 0.5)
    const copy = alive.find((p) => p.id !== me.id) || me
    const { size } = pursuit(done, check)
    const grace = guide.discover(kind) ? 8 : size > 1 ? 4 : 3
    // One countermeasure per wave. Keep the opposite half of the road open.
    wave = Array.from({ length: size }, (_, i) => {
      if (!pool[i]) {
        const body = makePerson()
        const mesh = body.p.children.find((o) => o.isSkinnedMesh)
        pool.push({ rig: body, distort: apparition(body), original: mesh, normal: mesh.material })
      }
      const actor = pool[i]
      actor.original.material = kind === 3 ? actor.normal : shade
      actor.rig.p.scale.y = kind === 3 ? 1 : 1.22
      const angle = a + (i - (size - 1) / 2) * 0.48
      const radius = 16 + (i % 2) * 3
      return {
        kind,
        x: x + Math.sin(angle) * radius,
        z: z + Math.cos(angle) * radius,
        start: clock,
        grace,
        seen: 0,
        windup: 0,
        actor,
      }
    })
    monster = wave[0]
    label.textContent = copy.name
    label.style.setProperty('--player', colors[copy.seat])
    tone(119, 1.8)
  }
  function haunt(dt, x, z, yaw, speed, ride, h) {
    // Each campus-wide inspection uses the room clock, even if players split up.
    const countdown = inspection * 150 - clock
    if (countdown <= 0) {
      inspection = Math.floor(clock / 150) + 1
      if (done) {
        vanish()
        spawn(x, z, yaw, true)
      }
    } else if (countdown < 8 && done) {
      if (monster) vanish()
      say('广播　八秒内熄灯，原地静止。', 1)
    } else if (!monster && clock >= next && done) spawn(x, z, yaw)
    if (clock >= beat) {
      beat = clock + (monster ? 0.74 : 7 + random() * 7)
      tone(monster ? 83 : 52, monster ? 0.32 : 2.9)
      if (!monster && random() < 0.32 && clock > until)
        say(
          random() < 0.3
            ? '广播　' + me.name + '，请留在原地。'
            : whispers[Math.floor(random() * whispers.length)],
          3,
        )
    }
    if (!monster) return
    if (clock - monster.start > 26 || wave.every((m) => distance(m, x, z) > 65)) return vanish()
    for (const m of wave) {
      pursue(m, dt, x, z, yaw, speed, ride, h)
      if (!monster) return
    }
    monster = wave.reduce((best, m) =>
      m.windup > best.windup || (m.windup === best.windup && distance(m, x, z) < distance(best, x, z))
        ? m
        : best,
    )
  }
  function pursue(m, dt, x, z, yaw, speed, ride, h) {
    const { rig, distort } = m.actor
    const d = distance(m, x, z),
      age = clock - m.start
    const gaze = ((m.x - x) * Math.sin(yaw) + (m.z - z) * Math.cos(yaw)) / Math.max(d, 0.01)
    const safe = [
      gaze > 0.76,
      !ride && Math.abs(speed) < 5.5,
      !light && Math.abs(speed) < 0.2 && !ride,
      alive.some(
        (p) =>
          p.id !== me.id &&
          Math.hypot(x - p.pose[0], z - p.pose[1]) < 8 &&
          Math.abs((p.pose[5] || 0) - h) < 2,
      ),
    ][m.kind]

    const velocity =
      safe || age < m.grace || d < 2.8 ? 0 : [3.5, 8.1, 5.9, 4.1][m.kind] * (wave.length > 1 ? 0.9 : 1)
    const step = Math.min(Math.max(0, d - 2.8), velocity * dt) / Math.max(0.01, d)
    m.x += (x - m.x) * step
    m.z += (z - m.z) * step
    const y = ground.floorAt(m.x, m.z, h)
    rig.p.visible = true
    rig.p.position.set(m.x, y, m.z)
    rig.p.rotation.y = Math.atan2(x - m.x, z - m.z)
    animatePerson(rig, clock * 13, Math.min(velocity, 5), null, clock)
    distort(m.kind, clock)
    const chest = new T.Vector3(m.x, y + 1.4, m.z)
    const screen = chest.clone().project(cam)
    const visible =
      playing() &&
      !guide.open &&
      !desk.active &&
      Math.abs(screen.x) < 0.88 &&
      Math.abs(screen.y) < 0.86 &&
      Math.abs(screen.z) < 1 &&
      d < 22 &&
      clearLine(cam.position, chest, blocks)
    const close = d < 3.4 && Math.abs(y - ground.floorAt(x, z, h)) < 1.25
    const bearing = Math.atan2(m.x - x, m.z - z) - yaw
    m.warning =
      (m.windup > 0
        ? '即将扑击！'
        : visible
          ? ''
          : Math.cos(bearing) < -0.5
            ? '身后 · '
            : Math.sin(bearing) > 0
              ? '左侧 · '
              : '右侧 · ') +
      Math.ceil(d) +
      'm　'
    screen.copy(chest)
    screen.y += 1
    screen.project(cam)
    if (m === monster) {
      label.hidden = !visible || m.kind !== 3 || Math.abs(screen.z) > 1
      if (!label.hidden)
        label.style.transform =
          'translate(' +
          ((1 + screen.x) * innerWidth) / 2 +
          'px,' +
          ((1 - screen.y) * innerHeight) / 2 +
          'px) translate(-50%,-100%)'
    }
    if (
      attackReady(
        m,
        visible,
        !safe &&
          age > m.grace &&
          close &&
          clearLine({ x, y: ground.floorAt(x, z, h) + 1.4, z }, chest, blocks),
        dt,
      )
    ) {
      trail.add(x, ground.floorAt(x, z, h), z, yaw)
      if (!shield) {
        hero.wounds += 35
        hero.hp = Math.max(0, hero.hp - 35)
        wake()
      }
      say(shield ? '护符碎了。' : '被抓住了 · 体力 −35', 3)
      shield = false
      tone(203, 1, 0.12)
      vanish()
    }
  }
  function frame(dt) {
    for (const a of visitors)
      if (a.body.p.visible) {
        a.body.p.position.lerp(a.target, 1 - Math.exp(-18 * dt))
        animatePerson(a.body, clock * 13, 3, null, clock)
        a.distort(a.kind, clock)
      }
    const [x, z, yaw, v, ride, h = 0] = sample()
    clock += Math.min(dt, Math.max(0, 3 - (performance.now() - stamp) / 1000))
    const left = Math.max(0, Math.ceil(deadline / 1000 - clock))
    const time = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
    let p = targets.slice().sort((a, b) => distance(a, x, z) - distance(b, x, z))[0]
    const step = stairs.target(x, z, done && !me.ghost ? h : 0)
    if (step) p = step
    guide.refresh(
      route,
      done,
      [x, z, yaw, v, ride, h],
      me,
      clock,
      time,
      '电量 ' +
        Math.ceil(battery) +
        '% · 急救包 ' +
        kit +
        ' · 护符 ' +
        (shield ? '有' : '无') +
        ' · 相机' +
        (clock >= cool ? '就绪' : '冷却 ' + Math.ceil(cool - clock) + 's'),
    )
    signal.position.set(p.x, ground.floorAt(p.x, p.z, p.level) + 1.5 + 0.18 * Math.sin(clock * 3), p.z)
    signal.rotation.y = clock * 2
    signal.material.color.setHex(step || done === 15 ? 0x8dffdd : 0xffc276)
    if (!me.ghost && !me.down) {
      if (light) {
        battery = Math.max(0, battery - dt * 0.27)
        if (!battery) light = false
      } else battery = Math.min(100, battery + dt * 0.5)
      if (!desk.active) haunt(dt, x, z, yaw, v, ride, h)
      const angle = yaw - Math.atan2(p.x - x, p.z - z)
      const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][
        (Math.round((angle * 4) / Math.PI) + 16) % 8
      ]
      $('target').textContent = p.name
      $('detail').textContent =
        p.i != null && inReach(p, sample())
          ? 'R ' + (p.i === 4 ? '撤离' : p.game ? '开始挑战' : p.name.split(' · ')[1])
          : arrow + ' ' + Math.ceil(distance(p, x, z)) + ' m · ' + (step ? '跟随绿色箭头' : 'M 查看目标')
      hud.style.background = monster ? '#721d32ed' : '#121624ed'
      hud.textContent =
        time +
        '　' +
        (pursuit(done).second ? '二阶段 · ' + (wave.length ? wave.length + '只追逐 · ' : '') : '') +
        (done === 15 ? '撤离' : done ? 3 - targets.length + '/3 线索' : 'R 调查麻将桌') +
        ' · 体力 ' +
        hero.hp +
        (shield ? ' ◇' : '') +
        (done
          ? ' · F ' +
            (light ? '灯亮' : '灯灭') +
            Math.ceil(battery) +
            '% · C ' +
            (clock >= cool ? '拍照' : Math.ceil(cool - clock) + 's')
          : '')
    }
    const patient = alive.find((p) => p.down)
    if (patient && !me.down && !me.ghost && kit && nearby(sample()))
      $('detail').textContent = 'R 使用急救包'
    hint.classList.toggle('danger', !!monster?.windup)
    hint.textContent = me.ghost
      ? ''
      : me.down
        ? '请等待救援'
        : kit && nearby(sample())
          ? '按 R 救援'
          : monster
            ? monster.grace === 8 && clock - monster.start < 8
              ? '首次遭遇 · ' +
                rules[monster.kind] +
                '\n' +
                (cool <= clock ? 'C 拍照驱散' : '相机冷却中') +
                '　保护 ' +
                Math.ceil(8 - clock + monster.start) +
                ' 秒'
              : monster.kind === 3 && clock - monster.start < 2
                ? '有人跟上来了。'
                : monster.warning + rules[monster.kind]
            : clock < until
              ? notice
              : patient
                ? '对讲机　' + patient.name + ' 倒地求救！'
                : ''
    beam.position.set(x, ground.floorAt(x, z, h) + 1.65, z)
    beam.target.position.set(x + Math.sin(yaw) * 12, beam.position.y - 1.6, z + Math.cos(yaw) * 12)
    beam.intensity =
      clock < flash ? 650 : light || me.ghost ? (monster && Math.sin(clock * 9) > 0.85 ? 28 : 165) : 0
  }
  function mark(c, s, full) {
    const [x, z] = sample()
    c.save()
    for (const p of targets) {
      const k = full ? 1 : Math.min(1, 104 / Math.max(1, distance(p, x, z)))
      const a = x + k * (p.x - x),
        b = z + k * (p.z - z)
      c.fillStyle = p.i === 4 ? '#85ffba' : '#ffd085'
      c.strokeStyle = '#211221'
      c.lineWidth = 3 / s
      c.font = 'bold ' + 24 / s + 'px sans-serif'
      const text = '◆' + (full ? ' ' + p.name : '')
      c.strokeText(text, a, b)
      c.fillText(text, a, b)
    }
    c.restore()
  }
  return {
    guide,
    desk,
    begin,
    reset,
    update,
    frame,
    key,
    mark,
    entities() {
      if (!wave.length || me?.ghost || me?.down) return
      return wave.map(({ kind, actor }) => {
        const p = actor.rig.p
        return [
          kind,
          ...[p.position.x, p.position.y, p.position.z, p.rotation.y].map((n) => Math.round(n * 100)),
        ]
      })
    },
    get ready() {
      return !!done
    },
    get minutes() {
      return 120 + Math.floor(clock / 10)
    },
    ending: (n) =>
      n.escaped ? '结局 · 末班车带走了 ' + n.escaped + ' 人' : '结局 · 牌桌又坐满了，无人逃出',
    message() {
      const cmd = { clue, rescue, inputs }
      clue = rescue = inputs = undefined
      return cmd
    },
  }
}
