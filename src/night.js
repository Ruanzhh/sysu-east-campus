import { nightDanger } from './nightDanger.js'
import {deviceAt,switches} from './absence/tasks.js'
import { holdGear, shutter, aimTorch } from './nightGear.js'
import { title as clueTitle } from './absence/evidence.js'
import {memoryRoom} from './absence/room.js'
import {investigation} from './absence/client.js'
import {taskProtected, protectionMs, chaseCountdown,storyRoute,phaseName,near,lampRack,sites as sitesForTeam} from './absence/story.js'
import { tableLights, incidents } from './nightIncidents.js'
import { outageLeft } from './nightPower.js'
import { nightChase } from './nightChase.js'
import { mistGlimpse } from './nightMist.js'
import { nightAudio } from './nightAudio.js'
import { lookFor } from './looks.js'
import { decorate } from './accessories.js'
import { nightDesk } from './nightDesk.js'
import { campusDecay } from './nightDecay.js'
import { nightGuide } from './nightGuide.js'
import { stairLights, protectedPassage } from './nightPath.js'
import { bloodTrail, jumpScare } from './nightEffects.js'
import { hideDiningPeople, $, T, scene, cam, sky, sun } from './engine.js'
import { figure } from './nightFigures.js'
import { colors } from './room-protocol.js'
import {
  pursuit,
  clearLine,
  attackReady,
  firstInspection,
  watcherThreat,
  watcherAttack,
  watcherWarning,
  watcherLeap,
  impostorReveal,
  reduceEncounter,
  onNightStairs,
  indoorLimit, indoorPace, indoorBearing, trackPlayer, corridorClear,
  pursuitSpeed,
  encounterGrace,
  encounterSites,
  escapeBatch,
  preferUnseen,
  escapeRadius,
  deadline,
  routeFor,
  inReach,
  objectives,
} from './nightRules.js'

const rules = [
  '回头客 · 别靠近',
  '晚归者 · 步行拉开距离，别跑',
  '查寝人 · 避开光束',
  '模仿者 · 靠近队友或拍照驱散',
]
export function nightGame({
  release,
  walker,
  invincible,
  screening,
  carefulWalking,
  inRoom,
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
  const scare = jumpScare()
  const sound = nightAudio(audio)
  const dangerOverlay = nightDanger($('game'), sound)
  const chase = nightChase(ground, sound)
  const { tone } = sound
  const decay = campusDecay()
  const mist = mistGlimpse(ground, blocks)
  let currentRound, inputs
  const desk = nightDesk(release, tone, (index, moves) => {
    if(power?.story)return story.solve(moves)
    inputs = moves
    clue = index
    wake()
    tone(675)
  })
  const events = incidents(sound),
    lamps = tableLights()
  let relay,
    power,
    crew = []
  const guide = nightGuide(rules, release, key, (value) => {
    relay = value
    wake()
  })
  const story=investigation(wake,release,sample,tone,sound,toast)
 const memory=memoryRoom(ground)
  const stairs = stairLights()
  const hud = $('matchHud'),
    hint = $('nightHint')
  const hemi = scene.children.find((o) => o.isHemisphereLight)
  let indoorBlend = 0
  let outdoorExposure, indoorExposure, appliedExposure
  function applyExposure() {
    const percent = Math.round(T.MathUtils.lerp(outdoorExposure, indoorExposure, indoorBlend) * 10) / 10
    if (percent === appliedExposure) return
    appliedExposure = percent
    $('game').style.setProperty('--night-brightness', percent + '%')
  }
  const beam = new T.SpotLight(0xffedc3, 0, 42, 0.52, 0.55, 1.4)
  const signal = new T.Mesh(new T.OctahedronGeometry(0.48), new T.MeshBasicMaterial({ color: 0xffcc85 }))
  const label = document.createElement('div')
  label.className = 'nametag'
  label.hidden = true

  const cameraForward = new T.Vector3()
  const pool = []
  const spawnedKinds = new Set()
  let firstWave = false, teachUntil = 0, inspectionLesson = {}
  let wave = []
  let nextIndoorPursuer = 0
  let trail,
    rescue,
    kit,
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
    hasLamp,
    hasCamera,
    light,
    battery,
    monster,
    next,
    photoAt,
    clicked,
    cool,
    until,
    notice,
    seed,
    inspection,
    last
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  let stageCommand = null,
    calledAt=-1,callFailed=false,
    bellFor = 0
  // Local and replicated actors share a pool. Detached figures have no lights
  // or draw calls in the campus scene, and can be reused on the next wave.
  function take(kind) {
    let actor = pool.find((a) => a.kind === kind && !a.root.parent)
    if (!actor) {
      actor = { ...figure(kind), kind }
      if (actor.lamp) actor.lamp.lens.removeFromParent()
      pool.push(actor)
    }
    actor.resetPose?.()
    scene.add(actor.root)
    return actor
  }
  function dress(actor, look = 0, outfit = 0) {
    if (!actor.rig) return
    actor.rig.setStyle(lookFor(look).style, outfit)
    decorate(actor.rig, outfit)
    actor.look = look
    actor.outfit = outfit
  }
  // Only one dynamic beam regardless of party size. All inspectors retain
  // their sweeping visible cones, including those sent by another player.
  const patrol = new T.SpotLight(0xffbd71, 0, 35, Math.PI/6, 0.55, 1.4)
  function sweep() {
    let closest,
      range = 32 * 32
    for (const actor of pool) {
      if (!actor.lamp || !actor.root.parent || !actor.root.visible) continue
      const d = actor.root.position.distanceToSquared(cam.position)
      if (d < range) {
        range = d
        closest = actor.lamp
      }
    }
    patrol.intensity = closest ? 13 : 0
    if (!closest) return
    closest.updateWorldMatrix(true, false)
    patrol.position.set(0, 0, 0.38).applyMatrix4(closest.matrixWorld)
    patrol.target.position.set(0, 0, 3).applyMatrix4(closest.matrixWorld)
    patrol.color.copy(closest.lens.color)
  }
  function say(text, seconds = 5) {
    notice = text
    until = clock + seconds
  }
  // Printed signs normally bypass lighting. Let the beam reveal their lettering.
  const nightSigns = new Map()
  const signPanels = new Map()
  function shadeSigns() {
    scene.traverse((panel) => {
      const mat = panel.material
      if (!mat?.userData?.campusSign) return
      if (!nightSigns.has(mat)) nightSigns.set(mat, new T.MeshLambertMaterial({ map: mat.map, side: mat.side }))
      signPanels.set(panel, mat)
      panel.material = nightSigns.get(mat)
    })
  }
  function begin(round, user, scripted=false) {
    $('game').classList.add('nightScene')
    targetsDone=null
    nextIndoorPursuer = 0
    currentRound = round
    events.begin(round)
    if(!scripted)decay.begin()
    mist.reset()
    indoorBlend = scripted ? 1 : 0
    applyExposure()
    $('names').append(label)
    trail ??= bloodTrail()
    scene.add(patrol, patrol.target)
    saved = {
      fog: scene.fog,
      bg: scene.background,
      sun: sun.intensity,
      hemi: hemi.intensity,
      sky: sky.visible,
      clouds: clouds.visible,
    }
    hideDiningPeople(true)
    for (const n of npcs) scene.remove(n.p)
    trail.begin()
    if(!scripted)trail.add(-85.3, 9.45, 889.6, 1.4)
    scene.add(beam, beam.target, signal)
    scene.fog = new T.FogExp2(0x101627, 0.058)
    scene.background = new T.Color(0x101627)
    sky.visible = clouds.visible = false
    sun.intensity = 0.09
    hemi.intensity = 0.24
    stairs.begin()
    guide.begin()
    hint.hidden = false
    route = routeFor(round)
    seed = round + user.seat * 941
    done = clock = cool = 0
    photoAt = -Infinity
    clicked = true
    stamp = performance.now()
    next = 32 + random() * 12
    hasLamp = hasCamera = false
    light = false
    battery = 100
    spawnedKinds.clear()
    inspectionLesson = {}
    last = -1
    bellFor = 0
    inspection = 1
    $('chapter').textContent = '东校异闻录　/　02:00'
    if (scripted) {
      shadeSigns()
      scene.fog.density = 0.034
      hemi.intensity = 0.045
      sun.intensity = 0.009
      notice = ''
      until = 0
      return
    }
    say('最后一局散了。广播说，四点以前必须离校。', 7)
  }
  const visitors = []
  function syncVisitors(players, user) {
    let index = 0
    for (const p of players) {
      if (p.id === user.id) continue
      for (const [kind, x, y, z, angle, seat, gait, attack, morph, look, outfit] of p.entities || []) {
        if (kind === 4) continue
        let a = visitors[index]
        const fresh = !a || a.kind !== kind || a.owner !== p.id
        if (fresh) {
          a?.root.removeFromParent()
          a = take(kind)
          a.owner = p.id
          a.target ??= new T.Vector3()
          visitors[index] = a
        }
        index++
        const copy = kind === 3 ? players.find((u) => u.seat === seat) : null
        dress(a, look ?? copy?.pose?.[6], outfit ?? copy?.pose?.[7])
        a.gait = gait ?? (copy ? 1 : 2)
        a.attack = (attack ?? 0) / 100
        a.morph = (morph ?? (copy ? 0 : 100)) / 100
        a.target.set(x / 100, y / 100, z / 100)
        if (fresh || a.root.position.distanceTo(a.target) > 6) a.root.position.copy(a.target)
        a.root.rotation.y = angle / 100
        a.root.visible = true
      }
    }
    while (visitors.length > index) visitors.pop().root.removeFromParent()
  }
  function vanish() {
    dangerOverlay.clear()
    firstWave = false
    teachUntil = 0
    delete inspectionLesson.until
    monster = null
    for (const m of wave) m.actor.root.removeFromParent()
    wave = []
    label.hidden = true
    const { delay, jitter } = pursuit(done)
    next = clock + delay + random() * jitter
  }
  function reset() {
    story.reset();memory()
    stageCommand = null
    scare.clear()
    sound.stop()
    if (!saved) return
    $('game').classList.remove('nightScene')
    holdGear(walker,false)
    vanish()
    syncVisitors([], me)
    label.remove()
    rescue = undefined
    hideDiningPeople(false)
    for (const n of npcs) scene.add(n.p)
    desk.close()
    relay = power = undefined
    lamps.show(0)
    inputs = undefined
    chase.reset()
    decay.reset()
    mist.reset()
    guide.reset()
    stairs.reset()
    trail.reset()
    scene.remove(beam, beam.target, signal, patrol, patrol.target)
    scene.fog = saved.fog
    scene.background = saved.bg
    sky.visible = saved.sky
    clouds.visible = saved.clouds
    sun.intensity = saved.sun
    hemi.intensity = saved.hemi
    for (const [panel, mat] of signPanels) panel.material = mat
    for (const mat of nightSigns.values()) mat.dispose()
    signPanels.clear()
    nightSigns.clear()
    me = null
    targets = null
    saved = null
    clue = undefined
    hint.classList.remove('danger')
    hint.hidden = true
    hint.textContent = ''
  }
  function update(m, user, players) {
    const preparing = m.night.mode === 'vote' || chaseCountdown(m.night, m.elapsed) > 0
    syncVisitors(preparing || taskProtected(m.night,m.elapsed) || m.night.film ? [] : players, user)
    desk.sync(m, user)
    guide.team(players)
    if (m.paused) { sound.stop(); dangerOverlay.clear() }
    if (m.paused && guide.open) guide.toggle()
    if (!me?.down && user.down) say('对讲机已发出求救 · 等待队友', 4)
    if (me?.down && !user.down && !user.ghost) say('你被扶了起来。', 3)
    me = user
    alive = players.filter((p) => !p.ghost)
    crew = players
    if (m.night.story) {
      const owners = m.night.lamps || []
      const cameras = m.night.cameras || []
      lamps.show(alive.filter((p) => !owners.includes(p.seat)).length,
        alive.filter((p) => !cameras.includes(p.seat)).length)
      if (!hasCamera && cameras.includes(user.seat)) say('已拾取照相机 · C 拍照驱散', 3)
      hasCamera = cameras.includes(user.seat)
      const owned = owners.includes(user.seat)
      if (owned && !hasLamp) {
        light = true
        say('已拾取手电筒 · F 开关', 3)
      }
      hasLamp = owned
      if (!owned) light = false
    } else lamps.show(m.night.done ? 0 : alive.length)
    if (power && !power.powerBack && m.night.powerBack) {
      tone(800)
      say('合闸成功 · 应急照明恢复', 3)
    }
    if (power?.taskVersion !== m.night.taskVersion) desk.close()
    power = m.night
    kit = m.kits
    if (user.down) {
      vanish()
      hud.textContent = '倒地 · 等待救援 ' + Math.max(0, 20 - Math.floor(m.exposure / 1000)) + 's'
    }
    stamp = performance.now()
    clock = m.elapsed / 1000
    if(power.story){
 if(power.mode==='vote'&&guide.open)guide.toggle()
 targets=story.sync(m,user)
 const actual=preparing?7:power.done
 if(power.mode!=='task'||actual!==done||power.queue?.length)desk.close()
 if(!targetsDone||done!==actual){
 route=storyRoute(currentRound)
 if(actual===15)route[4]=targets[0]
 if(done===15)chase.reset()
 if(done<3&&actual>=3)decay.begin()
 if(done>=3&&actual<3)decay.reset()
 done=actual;targetsDone=done||-1
 vanish()
 next=clock+(done===15?0:protectionMs/1000);inspection=Math.floor(clock/150)+1
 scene.fog.density=done<3?.034:done===3?.035:.058
 if(done===15){cool=clock;chase.begin(route[4],clock)}
 }
 memory(currentRound,power,m.elapsed)
 if((story.safe||me.ghost)&&monster)vanish()
 if(power.mode==='loot'&&targets.length>1)targets.sort((a,b)=>distance(a,...sample())-distance(b,...sample()))
 return
 }
    if (done !== m.night.done) {
      const old = done
      done = m.night.done
      battery = 100
      if (!old) {
        light = true
        say('每人一支手电 · F 开关。沿走廊下楼。不要相信第二个自己。')
      } else {
        vanish()
        next = clock + protectionMs / 1000
        say(
          done === 15
            ? '广播　出口已开放。每个人都必须亲自离开。'
            : '调查完成',
        )
      }
      if (done !== 15 && pursuit(done).second && !pursuit(old).second) {
        vanish()
        next = clock + protectionMs / 1000
        say('第二阶段 · 第二份记录接入，照明过载。备用电源将在 30 秒内接管。', 7)
      }
      tone(517)
      if (done === 15) {
        vanish()
        cool = clock
        say('最终阶段 · 出口已开放，按住 Shift 无限冲刺。', 6)
        chase.begin(route[4], clock)
        next = clock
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
  function pickupAt(pose) {
    if (!power.story || power.mode === 'intro' || power.mode === 'vote' ||
        story.reading || me.ghost || me.down || (kit && nearby(pose))) return
    const item = story.closest(pose)
    if ((!hasLamp || !hasCamera) && near(lampRack, pose, 3.1) &&
        (!item || distance(lampRack, ...pose) < distance(item, ...pose))) return lampRack
    return item
  }
  function key(k) {
    const pose = sample()
    if (power.story && k === 'KeyB') return story.toggleBag()
    if (k === 'KeyR' || k === 'KeyB') {
      const friend = nearby(pose)
      if (friend && kit && !pose[4]) {
        rescue = friend.seat
        wake()
        return
      }
      const item = pickupAt(pose)
      if (item === lampRack) return story.takeGear(hasLamp ? 'camera' : 'lamp')
      if (k === 'KeyB') return toast(kit ? '靠近倒地队友后救援' : '急救包已用完')
      const p = targets.find((t) => power.story?near(t,pose,t.i===4?5:3.5):inReach(t, pose))
      if(power.story)return story.act(p,desk,item)
      if (!p) return toast('靠近地图上的菱形标记')
      if (p.game) return desk.open(currentRound, p)
      clue = p.i
      wake()
      return
    }
    if (power.story && k === 'KeyF' && !hasLamp) return toast('先到麻将桌旁按 R 拾取手电筒')
    if (power.story && k === 'KeyC' && !hasCamera) return toast('先到麻将桌旁按 R 拾取照相机')
    if (!done && !(power.story && (k === 'KeyF' || k === 'KeyC'))) return toast('先按 R 调查麻将桌')
    if (k === 'KeyF') {
      light = !light && battery > 0
      wake()
      return
    }
    if (k === 'KeyC') {
      if(power.call?.seat===me.seat)return
      if (clock < cool) return toast('相机正在充电')
      cool = clock + (done === 15 ? 32 : 55)
      photoAt = clock
      clicked = false
      wake()
      if (monster) {
        vanish()
        say('底片上只有你一个人。', 3)
      } else say('快门响了。没有拍到任何东西。', 2)
    }
  }
  function addMonster(kind, x, z, grace, copy) {
    // Only local spawns count. Replicated visitors and skipped waves never enter here.
    spawnedKinds.add(kind)
    const actor = take(kind)
    actor.root.visible = false
    const source = copy ?? me
    dress(actor, source.pose?.[6], source.pose?.[7])
    actor.gait = actor.attack = 0
    actor.morph = copy ? 0 : 1
    wave.push({
      kind,
      disguise: copy?.seat ?? null,
      x,
      z,
      start: clock,
      grace,
      seen: 0,
      windup: 0,
      actor,
    })
    if (copy) {
      label.textContent = copy.name
      label.style.setProperty('--player', colors[copy.seat])
    }
  }
  function habitat(x, z, h) {
    const indoors = inRoom(x, z, h, true)
    const floor = ground.floorAt(x, z, h)
    const blocked = (a, b) =>
      ground.collision(a, b, 0, 0, h) ||
      inRoom(a, b, h) !== indoors ||
      (indoors && pursuit(done).second && protectedPassage(a, b, h)) ||
      Math.abs(ground.floorAt(a, b, h) - floor) > (indoors ? 0.6 : 2)
    return { indoors, blocked }
  }
  function spawn(x, z, yaw, h, check = false) {
    if (pursuit(done).second && onNightStairs(inRoom, x, z, h)) return
    const { indoors, blocked } = habitat(x, z, h)
    const clue = targets.find((p) => p.game && distance(p, x, z) < 35 && Math.abs(p.level - h) < 1)
    const local = { card: 0, panel: 2, echo: 3, key: 1, radio: 1 }[clue?.game]
    const preferred = check
      ? 2
      : pursuit(done).second && last !== 3 && random() < 0.35
        ? 3
        : local != null && local !== last && random() < 0.55
          ? local
          : (last + 1 + Math.floor(random() * 3)) % 4
    const kind = check ? preferred : preferUnseen(preferred, spawnedKinds, random)
    const rearBias = indoors && pursuit(done).second
    const a = rearBias ? indoorBearing(yaw, random) : yaw + (kind === 0 ? Math.PI : random() - 0.5)
    const copy = kind === 3 ? alive.find((p) => p.id !== me.id) || me : null
    const { size } = pursuit(done, check)
    const sites = encounterSites(x, z, a, kind, size, indoors, (u, v) =>
      (rearBias && ((u-x)*Math.sin(yaw) + (v-z)*Math.cos(yaw)) * Math.cos(a-yaw) < 0) || blocked(u, v))
    if (!sites.length) {
      next = clock + 1
      return
    }
    if (!check && reduceEncounter(power.story ? sitesForTeam(power, currentRound) : targets,
      power.story && story.extra, x, z, h, sites, random, indoors)) {
      // Skip the whole wave. Re-rolling on the next frame would defeat the reduction.
      const { delay, jitter } = pursuit(done)
      next = clock + delay + random() * jitter
      return
    }
    last = kind
    firstWave = kind !== 3 && guide.discover(kind)
    teachUntil = firstWave && !(power.story && kind === 2) ? clock + encounterGrace.first : 0
    const grace = firstWave ? encounterGrace.first : encounterGrace.repeat
    for (const site of sites) addMonster(kind, site.x, site.z, grace, copy)
    monster = wave[0]
    if(power.story&&!desk.active&&!guide.open&&kind===2&&inspectionLesson.used&&random()<.3)story.inspect()
    sound.encounter(clock, kind)
  }
  function reinforce(x, z, h, yaw) {
    // Suspend replacement only. The existing wave still moves and attacks in haunt().
    if (onNightStairs(inRoom, x, z, h)) return
    // A flash or a hit clears the group briefly. Distance replacements never wait.
    if (clock < next && wave.length === 0) return
    for (let i = wave.length - 1; i >= 0; i--) {
      const m = wave[i]
      if (distance(m, x, z) <= escapeRadius) continue
      m.actor.root.removeFromParent()
      wave.splice(i, 1)
      if (monster === m) monster = null
    }
    if (wave.length >= (inRoom(x, z, h) ? indoorLimit : pursuit(15).size)) return
    const { indoors, blocked } = habitat(x, z, h)
    if (indoors && clock < nextIndoorPursuer) return
    const batch = escapeBatch(wave, x, z, last, random, blocked, yaw, indoors, spawnedKinds)
    if (indoors) nextIndoorPursuer = clock + (batch.length ? 3 : 0.5)
    for (const entry of batch) {
      last = entry.kind
      // Masks are already revealed in the final stampede.
      guide.discover(last, false)
      addMonster(last, entry.x, entry.z, 0, null)
    }
    monster ??= wave[0]
  }
  function haunt(dt, x, z, yaw, speed, ride, h) {
    // Each campus-wide inspection uses the room clock, even if players split up.
    if(power.call&&power.call.seat===me.seat){
 const moment=power.call.at
 if(calledAt!==moment){
 calledAt=moment;callFailed=false;sound.bell();tone(620,.38)
 }
 const age=clock-moment/1000
 if(!callFailed){
 if(age>=5&&age<9&&(light||ride||Math.abs(speed)>.2)){
 callFailed=true;story.cancelCall()
 for(const m of wave)if(m.kind===2){m.alarm=clock+10;m.grace=0}
 say('点名 · 已暴露，快离开！',2)
 }else if(age<9){
 for(const m of wave){
 m.actor.root.visible=true
 m.actor.pose(clock,0,0,m.actor.morph)
 }
 hint.textContent='◎ '+me.name+'　'+(age<5?'熄灯，站稳　'+Math.ceil(5-age):'不要动　'+Math.ceil(9-age))
 return
 }else{callFailed=true;story.cancelCall();vanish();say('放行。',3);return}
 }
 }
    const countdown = power.story?Infinity:inspection * 150 - clock
    if (done && done !== 15 && countdown < 8 && bellFor !== inspection) {
      sound.bell()
      bellFor = inspection
    }
    const indoorChase = pursuit(done).second && inRoom(x, z, h, true)
    const onSteps = indoorChase && onNightStairs(inRoom, x, z, h)
    if (indoorChase && wave.length > indoorLimit) {
      wave.sort((a, b) => distance(a, x, z) - distance(b, x, z))
      for (const m of wave.splice(indoorLimit)) m.actor.root.removeFromParent()
      monster = wave[0]
    }
    if (done === 15) reinforce(x, z, h, yaw)
    else if (countdown <= 0) {
      inspection = Math.floor(clock / 150) + 1
      if (done && done !== 15) {
        vanish()
        spawn(x, z, yaw, h, true)
      }
    } else if (countdown < 8 && done && done !== 15) {
      if (monster) vanish()
      say('点名 · 八秒内熄灯，保持步行。', 1)
    } else if (!monster && clock >= next && done) spawn(x, z, yaw, h)
    if (!monster) return
    if (done !== 15 && inspectionLesson.until == null && (clock - monster.start > 26 || wave.every((m) => distance(m, x, z) > 95)))
      return vanish()
    if (inspectionLesson.until != null) {
      const result = firstInspection(inspectionLesson, clock, false, light, ride || Math.abs(speed) > 0.2)
      if (result === 'pass') return vanish()
      if (result === 'alarm') {
        for (const m of wave) if (m.kind === 2) m.alarm = clock + 10
      }
    }
    const stairs = onSteps || (done === 15 && carefulWalking())
    for (const m of wave) {
      pursue(m, dt, x, z, yaw, speed, ride, h, stairs, indoorChase)
      if (!monster) return
    }
    for (let i = wave.length - 1; i >= 0; i--) {
      if (!wave[i].searchOver) continue
      wave[i].actor.root.removeFromParent()
      wave.splice(i, 1)
      nextIndoorPursuer = clock + 3
    }
    if (!wave.length) return vanish()
    monster = wave.reduce((best, m) =>
      m.windup > best.windup || (m.windup === best.windup && distance(m, x, z) < distance(best, x, z))
        ? m
        : best,
    )

  }
  function pursue(m, dt, x, z, yaw, speed, ride, h, stairs, indoorChase) {
    const actor = m.actor
    const d = distance(m, x, z),
      age = clock - m.start
    cam.getWorldDirection(cameraForward)
    const gaze =
      ((m.x - x) * cameraForward.x + (m.z - z) * cameraForward.z) /
      Math.max(0.01, d * Math.hypot(cameraForward.x, cameraForward.z))
    const evacuating = done === 15
    const watcher = m.kind === 0
    const sight = (a, b) => indoorChase || (watcher && inRoom(x, z, h, true)) ? corridorClear(ground, a, b, h) : clearLine(a, b, blocks)
    const eye = { x, y: ground.floorAt(x, z, h) + 1.4, z }
    const from = { x: m.x, y: ground.floorAt(m.x, m.z, h) + 1.4, z: m.z }
    const seesPlayer = !indoorChase || stairs || sight(from, eye)
    if (m.disguise != null && seesPlayer && d <= impostorReveal) {
      m.disguise = null
      m.seen = 0
      m.revealed = clock
      if (guide.discover(m.kind)) {
        firstWave = true
        teachUntil = clock + encounterGrace.first
      }
    }
    const hidden = m.disguise != null
    const solo = m.kind === 3 && !alive.some((p) => p.id !== me.id && !p.down)
    const walking = !ride && Math.abs(speed) < 5.5
    if (power.story && m.kind === 2 && !evacuating) {
      const scan = d < 35 && (d < 8 || Math.abs(0.58 * Math.sin(clock * 1.6)) < Math.PI / 6) && sight(from, eye)
      if (scan && !inspectionLesson.used) firstInspection(inspectionLesson, clock, true)
      if (inspectionLesson.until != null) {
        m.exposure = 0
      } else {
        m.exposure = Math.max(0, Math.min(1, (m.exposure || 0) + dt * (scan ? (d < 8 ? 1 / 0.6 : 1) : -0.5)))
        if (m.exposure >= 1) m.alarm = clock + 10
      }
    }
    const safe =
      !evacuating &&
      [
        gaze > 0.7,
        walking,
        power.story?!(m.alarm>clock):!light && walking,
        solo
          ? walking
          : alive.some(
              (p) =>
                p.id !== me.id &&
                Math.hypot(x - p.pose[0], z - p.pose[1]) < 8 &&
                Math.abs((p.pose[5] || 0) - h) < 2,
            ),
      ][m.kind]

    m.violating = !evacuating && !hidden && age >= m.grace && !safe
    m.rule = solo ? '模仿者 · 独处时步行拉开距离' : rules[m.kind]
    const goal = indoorChase ? trackPlayer(m, x, z, clock, seesPlayer) : eye
    if (!indoorChase) m.lastSeen = null
    const tx = goal?.x ?? m.x, tz = goal?.z ?? m.z
    const gap = seesPlayer ? d : distance(m, tx, tz)
    const speedLimit = pursuitSpeed(m.kind, evacuating, safe, hidden, solo, age < m.grace || inspectionLesson.until != null)
    const velocity = watcher && m.windup > 0 ? 0 : indoorChase ? indoorPace(speedLimit, stairs) : stairs ? Math.min(speedLimit, 2.1) : speedLimit
    const step = Math.min(Math.max(0, gap - (seesPlayer ? 2.8 : 0)), velocity * dt) / Math.max(0.01, gap)
    m.walking = step > 0
    m.x += (tx - m.x) * step
    m.z += (tz - m.z) * step
    const y = ground.floorAt(m.x, m.z, h)
    actor.root.visible = true
    actor.root.position.set(m.x, y, m.z)
    if (goal) actor.root.rotation.y = Math.atan2(tx - m.x, tz - m.z)
    else actor.root.rotation.y += Math.sin(clock * 4) * dt * 2
    actor.gait = !m.walking ? 0 : hidden || velocity < 5 ? 1 : 2
    actor.morph = hidden ? 0 : m.revealed == null ? 1 : T.MathUtils.smoothstep(clock - m.revealed, 0, 0.46)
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
      sight(cam.position, chest)
    const range = distance(m, x, z)
    const watcherClose = watcherThreat(m.kind, range)
    const close = (watcherClose || range < 3.4) && Math.abs(y - ground.floorAt(x, z, h)) < 1.25
    screen.copy(chest)
    screen.y += 1
    screen.project(cam)
    if (m === monster) {
      label.hidden = !visible || !hidden || Math.abs(screen.z) > 1
      if (!label.hidden)
        label.style.transform =
          'translate(' +
          ((1 + screen.x) * innerWidth) / 2 +
          'px,' +
          ((1 - screen.y) * innerHeight) / 2 +
          'px) translate(-50%,-100%)'
    }
    const near = !hidden && close && sight(eye, chest)
    const warned = !hidden && (visible || (near && playing() && !guide.open && !desk.active))
    const danger =
      near && age > m.grace && (evacuating || m.violating || watcherClose || m.kind === 1 || (!power.story&&m.kind === 2) || solo)
    const hit = watcher
      ? watcherAttack(m, warned && near, dt, m.grace - age)
      : attackReady(m, warned, danger, dt)
    if (watcher) {
      const flight = T.MathUtils.smoothstep(m.leap || 0, 0, watcherLeap)
      actor.attack = 0.4 * T.MathUtils.smoothstep(m.windup, 2, watcherWarning) + 0.6 * flight
      if (flight > 0) {
        const reach = flight * Math.max(0, range - 1.1) / Math.max(0.01, range)
        actor.root.position.lerp(new T.Vector3(x, eye.y - 1.4, z), reach)
        actor.root.position.y += 0.32 * Math.sin(flight * Math.PI)
      }
    } else actor.attack = T.MathUtils.smoothstep(m.windup, 0.67, 1.16)
    actor.pose(clock, actor.gait, actor.attack, actor.morph)
    if (hit) {
      if (invincible()) {
        say('管理模式 · 已免疫扑击', 2)
        vanish()
        return
      }
      trail.add(x, ground.floorAt(x, z, h), z, yaw)
      scare.show(actor.face(), m.kind)
      sound.voice(m.kind)
      hero.wounds += 35
      hero.hp = Math.max(0, hero.hp - 35)
      wake()
      say('被抓住了 · 生命 −35', 3)
      tone(203, 1, 0.12)
      vanish()
    }
  }
  function frame(dt) {
    for (const a of visitors) {
      a.root.position.lerp(a.target, 1 - Math.exp(-18 * dt))
      // Outside the maximum fog range, retain the replicated transform only.
      a.root.visible = a.root.position.distanceToSquared(cam.position) < 110 ** 2
      if (a.root.visible) a.pose(clock, a.gait, a.attack, a.morph)
    }
    const [x, z, yaw, v, ride, h = 0] = sample()
    clock += Math.min(dt, Math.max(0, 3 - (performance.now() - stamp) / 1000))
    if (power.story) story.frame(clock * 1000)
    const reserve = outageLeft(power, clock * 1000)
    guide.power(power, reserve, crew, me, currentRound, desk.active)
    scare.frame(dt)
    const rush =
      done === 15 ? chase.frame(clock, x, z, h, distance(route[4], x, z), !me.down && !me.ghost) : 0
    if (screening() || power.film || (power.story && power.mode === 'intro')) {
      sound.stopMusic()
    } else {
      const stage = power.story ? (done === 15 ? 4 : Math.min(3, power.stage)) : done === 15 ? 4 : pursuit(done).second ? 3 : 2
      const threat = wave.some(m => m.disguise == null && m.violating && distance(m, x, z) < 22)
      sound.music(stage, threat, rush, story.quiet || !!power.call || !!power.queue?.length || desk.active || me.down || me.ghost)
    }
    if (monster && !me.ghost && !me.down && !story.safe && !desk.active && !guide.open && playing() && !screening()) {
      cam.getWorldDirection(cameraForward)
      const pan = dangerOverlay.frame(dt, monster, x, z, cameraForward, done === 15, inspectionLesson.until != null)
      sound.approach(clock, distance(monster, x, z), monster.kind, monster.walking, monster.disguise != null, pan)
    } else dangerOverlay.clear()
    const left = Math.max(0, Math.ceil(deadline / 1000 - clock))
    const time = power.story?"02:00":Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
    let p = targets.slice().sort((a, b) => distance(a, x, z) - distance(b, x, z))[0]
    const step = stairs.target(x, z, !power.back&&done && !me.ghost ? h : 0)
    if (step) p = step
    if(power.story)$('caseGear').textContent='电量 '+Math.ceil(battery)+'% · 急救包 '+kit
 else guide.refresh(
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
        ' · 相机' +
        (clock >= cool ? '就绪' : '冷却 ' + Math.ceil(cool - clock) + 's'),
    )
    signal.position.set(p.x, ground.floorAt(p.x, p.z, p.level) + 1.5 + 0.18 * Math.sin(clock * 3), p.z)
    const boarding = p.i === 4 ? Math.max(0, 1 - distance(p, x, z) / 14) : 0
    signal.scale.setScalar(1 - boarding * 0.76)
    const busStop = p.i === 4 && !power.back
    signal.position.y += busStop ? 2.55 : boarding * 1.15
    signal.rotation.y = clock * 2
    signal.material.color.setHex(step || done === 15 ? 0x8dffdd : 0xffc276)
    if (!me.ghost && !me.down) {
      if (light) {
        battery = Math.max(0, battery - dt * 0.27)
        if (!battery) light = false
      } else battery = Math.min(100, battery + dt * 0.5)
      if (!desk.active&&!story.safe) haunt(dt, x, z, yaw, v, ride, h)
      if (!story.safe&&done && done !== 15) {
        const msg = events.frame(
          clock,
          targets,
          x,
          z,
          h,
          !monster &&
            !guide.open &&
            !desk.active &&
            playing() &&
            clock >= until &&
            (power.story||inspection * 150 - clock > 8),
        )
        if (msg) say(msg, 4)
      }
      const angle = yaw - Math.atan2(p.x - x, p.z - z)
      const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][
        (Math.round((angle * 4) / Math.PI) + 16) % 8
      ]
      $('target').textContent = p.name
      $('detail').textContent =
        p.i != null && (power.story?near(p,sample(),p.i===4?5:3.5):inReach(p, sample()))
          ? 'R ' + (p.i === 4 ? '撤离' : p.game ? '开始挑战' : p.name.split(' · ')[1])
          : p.game && distance(p, x, z) < 12 && Math.abs(p.level - h) >= 1
            ? (p.level > h ? '↑ 上楼' : '↓ 下楼') + ' · ' + p.name.split(' · ')[0]
            : arrow +
              ' ' +
              Math.ceil(distance(p, x, z)) +
              ' m · ' +
              (step ? '跟随绿色箭头' : 'M 查看目标')
      hud.style.background = monster && monster.disguise == null ? '#721d32ed' : '#121624ed'
      hud.textContent =
        time +
        '　' +
        (power.story?phaseName[power.stage]+(done===15?' · 冲刺∞':'')+' · '+(wave.length?wave.length+(done===15?'只追逐':'只异象')+' · ':''):pursuit(done).second
          ? (done === 15 ? '最终阶段 · 冲刺∞ · ' : '二阶段 · ') +
            (wave.length ? wave.length + (done === 15 ? '只追逐 · ' : '只异象 · ') : '')
          : '') +
        (done === 15 ? '撤离' : power.story?power.pages.filter(k=>String(k).startsWith('ticket')).length+'/3 车票':done ? 3 - targets.length + '/3 线索' : 'R 调查麻将桌') +
        (invincible() ? ' · 无敌 · 生命 ' : ' · 生命 ') +
        hero.hp +
        (power.story && !hasLamp
          ? ' · 未拿手电'
          : done || hasLamp
            ? ' · F ' + (light ? '灯亮' : '灯灭') + Math.ceil(battery) + '%'
            : '') +
        (power.story && !hasCamera ? ' · 未拿相机' : done || hasCamera ? ' · C ' + (clock >= cool ? '拍照' : Math.ceil(cool - clock) + 's') : '')
    }
    const pickup = pickupAt(sample())
    const canBoard = busStop && done === 15 && !me.escaped && !me.down && !me.ghost &&
      (power.story ? power.mode === 'task' && !chaseCountdown(power, clock * 1000) && near(p, sample(), 5)
        : inReach(p, sample()))
    const pickupText = power.story && !pickup && deviceAt(power,sample()) ? 'R 查看装置' : pickup ? 'R 拾取' + (pickup === lampRack ? (hasLamp ? '照相机' : '手电筒') : clueTitle(pickup.id)) : ''
    if(power.story){
 if (pickup) {
   if (!power.stage && pickup === lampRack) $('target').textContent = '麻将桌 · ' + (hasLamp ? '照相机' : '手电筒')
   $('detail').textContent = pickupText
 }
 else if(power.team && deviceAt(power,sample())){
   const spot=deviceAt(power,sample())
   $('target').textContent=spot.name
   $('detail').textContent='R 查看装置'
 } else if(!step&&near(p,sample(),p.i===4?5:3.5))$('detail').textContent=$('caseList').textContent.split(' · ').slice(1).join(' · ').split('\n')[0]
 if (monster?.kind === 2 && done !== 15 && firstWave && monster.alarm > clock) hud.textContent += ' · 已暴露'
 }
    const patient = alive.find((p) => p.down)
    if (patient && !me.down && !me.ghost && kit && nearby(sample()))
      $('detail').textContent = 'R 使用急救包'
    const boardText = 'R 键上车'
    if (canBoard && !(kit && nearby(sample()))) $('detail').textContent = boardText
    hint.classList.toggle('danger', inspectionLesson.until != null)
    let hintText = me.ghost
      ? ''
      : me.down
        ? '请等待救援'
        : kit && nearby(sample())
          ? '按 R 救援'
          : canBoard ? boardText
          : pickupText ? pickupText
          : monster && monster.disguise == null && done !== 15 && clock < teachUntil
            ? '首次遭遇 · ' + monster.rule
            : clock < until
              ? notice
              : patient
                ? '对讲机　' + patient.name + ' 倒地求救！'
                : ''
    if(power.call&&!story.safe&&!callFailed){
 const age=clock-power.call.at/1000
 const target=crew.find(p=>p.seat===power.call.seat)
 if(age<9&&target)hintText='◎ '+target.name+'　'+(age<5?'熄灯，站稳　'+Math.ceil(5-age):'不要动　'+Math.ceil(9-age))
 }
    if (!me.ghost && !me.down && !story.safe) {
      if (inspectionLesson.until != null) {
        hintText = '查寝人 · ' + Math.ceil(inspectionLesson.until - clock) + ' 秒内关灯，保持静止'
      }
      const attacker = firstWave && done !== 15 && wave.reduce((best, m) =>
        m.kind === 0 && m.windup > (best?.windup ?? 0) ? m : best, null)
      if (attacker) {
        const left = Math.ceil(Math.max(watcherWarning - attacker.windup, attacker.grace + attacker.start - clock))
        hintText = left > 0 ? '回头客 · ' + left + ' 秒后扑击！快退开或躲到墙后' : '回头客 · 扑击！'
      }
    }
    if (hint.textContent !== hintText) {
    if ((pickup && hintText === pickupText) || hintText === boardText) {
      const label = document.createElement('span')
      label.className = 'pickupLabel'
      const keycap = document.createElement('kbd')
      keycap.textContent = 'R'
      label.append(keycap, hintText.slice(1))
      hint.replaceChildren(label)
    } else hint.textContent = hintText
    }
    const carrying = !ride && !me.ghost && !me.down
    const age = carrying ? clock - photoAt : Infinity
    if (!clicked && age >= shutter) {
      clicked = true
      if (age < .93) sound.shutter()
    }
    const flashing = age >= shutter && age < shutter + .22
    beam.position.set(x, ground.floorAt(x, z, h) + 1.65, z)
    holdGear(walker, carrying && light, age, beam.position)
    const lit = (light && age >= .93) || me.ghost || flashing
    // Ease the fog separately so a brief lamp flicker never blinds the player.
    const blend = 1 - Math.exp(-9 * dt)
    const early = power.story && done < 3
    const inside = power.story && !me.ghost && inRoom(x, z, h, true)
    const fog = early ? (lit ? 0.024 : 0.034) : (lit ? 0.026 : 0.058)
    // Keep the switch instant, but ease lamp power and ambient light together at doors.
    indoorBlend += (Number(inside) - indoorBlend) * (1 - Math.exp(-3.5 * dt))
    applyExposure()
    const outdoor = early ? (lit ? 0.36 : 0.33) : (lit ? 0.29 : 0.23)
    const ambient = T.MathUtils.lerp(outdoor, early ? 0.045 : 0.032, indoorBlend)
    scene.fog.density += (fog - scene.fog.density) * blend
    hemi.intensity += (ambient * (reserve ? 0.38 : 1) - hemi.intensity) * blend
    sun.intensity += (T.MathUtils.lerp(0.09, 0.009, indoorBlend) - sun.intensity) * blend
    const flicker = monster && monster.disguise == null && Math.sin(clock * 9) > 0.85
    aimTorch(beam, ground, x, z, h, yaw, indoorBlend, lit, flashing, flicker)
    sweep()
    mist.frame(
      clock,
      (power.story && power.stage===1 && !taskProtected(power,clock*1000) && !power.queue?.length || !story.safe&&done) &&
        done !== 15 &&
        !monster &&
        !me.down &&
        !me.ghost &&
        !guide.open &&
        !desk.active &&
        playing() &&
        (power.story||inspection * 150 - clock > 8),
      x,
      z,
      h,
      yaw,
    )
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
    guide,story,
    setExposure(outdoor, indoor) {
      outdoorExposure = outdoor
      indoorExposure = indoor
      applyExposure()
    },
    stopMusic: sound.stopMusic,
    desk,
    begin,
    reset,
    update,
    frame,
    key,
    mark,
    entities() {
      if (!power || me?.ghost || me?.down) return
      const shot = clock - photoAt < 1.5 ? 1 + Math.round(photoAt * 1000) : 0
      if (!wave.length && !light && !shot) return
      const rows = wave.map(({ kind, actor, disguise }) => {
        const p = actor.root
        return [
          kind,
          ...[p.position.x, p.position.y, p.position.z, p.rotation.y].map((n) => Math.round(n * 100)),
          disguise ?? -1,
          actor.gait,
          Math.round(actor.attack * 100),
          Math.round(actor.morph * 100),
          actor.look ?? 0,
          actor.outfit ?? 0,
        ]
      })
      if (light || shot) rows.push([5, Number(light), shot])
      return rows
    },
    get destinations() {
      if(power?.story&&invincible()){
        const c=power.team
        const list=[...targets]
        if(c?.revealed)list.push(c.destination)
        if(c?.rooms)list.push(...switches.filter(p=>c.rooms.slice(1).includes(p.room)))
        if(story.extra)list.push(story.extra)
        return list
      }
      return targets || []
    },
    get evacuating() {
      return done === 15
    },
    advanceStage(exit) {
      if(power?.story)return story.jump(exit?4:2)
      stageCommand = exit ? { skipToExit: true } : { skipFirst: true }
      wake()
    },
    get ready() {
      return !!done
    },
    get minutes() {
      return power?.story?120:120 + Math.floor(clock / 10)
    },
    ending: (n) =>
      n.escaped
        ? '结局 · 末班车带走了 ' + n.escaped + ' 人'
        : n.shift
          ? '结局 · 还在下一层'
          : '结局 · 牌桌又坐满了，无人逃出',
    message() {
      const cmd = stageCommand ?? { clue, rescue, inputs, relay }
      stageCommand = null
      clue = rescue = inputs = relay = undefined
      return power?.story?{...cmd,...story.message()}:cmd
    },
  }
}
