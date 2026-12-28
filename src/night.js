import { warnings } from './absence/warnings.js'
import {cue,emit} from './replay/cues.js'
import { nightSigns } from './nightSigns.js'
import { inThirdHall, chaseTarget, personalLimit, nearbyCooldown, regions, regionLimit, zoneOf } from './absence/chasePool.js'
import { nightDanger } from './nightDanger.js'
import {deviceAt,switches} from './absence/tasks.js'
import { holdGear, shutter, aimTorch, inspectionGlow } from './nightGear.js'
import { title as clueTitle } from './absence/evidence.js'
import {memoryRoom} from './absence/room.js'
import {investigation} from './absence/client.js'
import {canEncounter,canSummon,taskProtected, protectionMs, chaseCountdown,storyRoute,phaseName,near,lampRack,sites as sitesForTeam} from './absence/story.js'
import { tableLights, incidents } from './nightIncidents.js'
import { outageLeft } from './nightPower.js'
import { nightChase } from './nightChase.js'
import { guideSpot, mistGlimpse } from './nightMist.js'
import { nightAudio } from './nightAudio.js'
import { lookFor } from './looks.js'
import { decorate } from './accessories.js'
import { nightDesk } from './nightDesk.js'
import { campusDecay } from './nightDecay.js'
import { nightGuide } from './nightGuide.js'
import { hallExits, stairLights, protectedPassage } from './nightPath.js'
import { bloodTrail, jumpScare } from './nightEffects.js'
import { hideDiningPeople, $, T, scene, cam, sky, sun } from './engine.js'
import { figure } from './nightFigures.js'
import { colors } from './room-protocol.js'
import {
  pursuit,
  attackReady,
  chaseContact,
  teammateWatching, encounterExpired, inspectionState, redLightSeconds, violates,
  farthestCopy, nextTarget, spawnClear,
  watcherThreat,
  watcherContact,
  watcherWarning,
  watcherLeap,
  impostorReveal, attackReach, attackWindup,
  teammateFlash, inFlashRadius,
  reduceEncounter,
  onNightStairs,
  indoorLimit, indoorPace, indoorBearing, trackPlayer, corridorClear,
  pursuitSpeed,
  encounterGrace,
  encounterSites, summonSite, monsterSight,
  escapeBatch,
  preferUnseen,
  outOfPursuit,
  deadline,
  routeFor,
  inReach,
  objectives,
} from './nightRules.js'

const rules = [
  '回头客 · 你或队友盯住她 8 秒，别靠近',
  '晚归者 · 步行拉开距离，别跑',
  '查寝人 · 脚下出现红光时关灯站定',
  '模仿者 · 冲刺拉开距离或拍照驱散',
]
export function nightGame({
  cameraYaw,
  release,
  walker,
  invincible,
  screening,
  carefulWalking,
  inRoom,
  nightZone,
  npcs,
  blocks,
  playing,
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
  let currentRound, inputs, alerts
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
  const story=investigation(wake,release,sample,tone,sound,toast,()=>monster?.summoned)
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
  let contactAfter = 0, contactFrame = 0
  const spawnedKinds = new Set()
  const received = new Map()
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
    pendingSpawn,
    next,
    photoAt,
    clicked,
    cool,
    until,
    notice,
    seed,
    last
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  let stageCommand = null
  // Local and replicated actors share a pool. Detached figures have no lights
  // or draw calls in the campus scene, and can be reused on the next wave.
  let replaySerial = 0
  function take(kind) {
    let actor = pool.find((a) => a.kind === kind && !a.root.parent)
    if (!actor) {
      actor = { ...figure(kind), kind }
      if (actor.lamp) actor.lamp.lens.removeFromParent()
      pool.push(actor)
    }
    actor.replayId = ++replaySerial
    actor.contact = {}
    actor.resetPose?.()
    scene.add(actor.root)
    return actor
  }
  // Sentries stand just outside the thresholds. They never acquire a target
  // or take a pursuit slot from a teammate who is still on the road.
  const sentries = new Map()
  const outsideDoors = hallExits.flatMap((door, i) => [-1, 0, 1].map(offset => ({
    x: door.x - Math.sin(door.a) * 1.2 + offset * Math.cos(door.a) * 0.78,
    z: door.z - Math.cos(door.a) * 1.2 - offset * Math.sin(door.a) * 0.78,
    a: door.a, kind: (i + offset + 1) % 2,
  })))
  function guardHall(active, x, z) {
    for (const door of outsideDoors) {
      let actor = sentries.get(door)
      if (!active || distance(door, x, z) > 48) {
        actor?.root.removeFromParent()
        sentries.delete(door)
        continue
      }
      if (!actor) {
        actor = take(door.kind)
        actor.root.position.set(door.x, ground.floorAt(door.x, door.z, 0), door.z)
        actor.root.rotation.y = door.a
        actor.root.visible = true
        sentries.set(door, actor)
      }
      actor.pose(clock, 0, 0, 1)
    }
  }
  function dress(actor, look = 0, outfit = 0) {
    if (!actor.rig) return
    actor.rig.setStyle(lookFor(look).style, outfit)
    decorate(actor.rig, outfit)
    actor.look = look
    actor.outfit = outfit
  }
  // Keep a single dynamic red light. Other inspectors still show their cones.
  const patrol = new T.SpotLight(0xff1609, 0, 35, Math.PI/6, 0.55, 1.4)
  const footLight = inspectionGlow()
  footLight.material = footLight.material.clone()
  function markInspection(x, z, h) {
    const inspector = done !== 15 && !me.down && !me.ghost && !story.safe &&
      wave.find(m => m.kind === 2 && !m.sending)
    footLight.visible = !!inspector
    if (!inspector) return
    footLight.position.set(x, ground.floorAt(x, z, h) + 0.045, z)
    footLight.material.opacity = inspector.inspection === 'wait' ? 0.48 :
      inspector.inspection === 'chase' ? 1 : 0.85
  }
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
    const local = wave.find(m => m.actor.lamp === closest && m.inspection)
    if (local) {
      const [x,z,,,,h = 0] = sample()
      patrol.target.position.set(x, ground.floorAt(x,z,h) + 0.1, z)
    } else patrol.target.position.set(0, 0, 3).applyMatrix4(closest.matrixWorld)
    patrol.color.copy(closest.lens.color)
  }
  function say(text, seconds = 5) {
    notice = text
    until = clock + seconds
  }
  const signs = nightSigns()
  const shots = new Map()
  function begin(round, user, scripted=false) {
    contactAfter = 0
    shots.clear()
    $('game').classList.add('nightScene')
    targetsDone=null
    nextIndoorPursuer = 0
    alerts = warnings()
    currentRound = round
    events.begin(round)
    if(!scripted)decay.begin()
    mist.reset()
    indoorBlend = scripted ? 1 : 0
    applyExposure()
    $('names').append(label)
    trail ??= bloodTrail()
    footLight.visible = false
    scene.add(patrol, patrol.target, footLight)
    saved = {
      fog: scene.fog,
      bg: scene.background,
      sun: sun.intensity,
      hemi: hemi.intensity,
      sky: sky.visible,
    }
    hideDiningPeople(true)
    for (const n of npcs) scene.remove(n.p)
    trail.begin()
    if(!scripted)trail.add(-85.3, 9.45, 889.6, 1.4)
    scene.add(beam, beam.target, signal)
    scene.fog = new T.FogExp2(0x101627, 0.058)
    scene.background = new T.Color(0x101627)
    sky.visible = false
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
    received.clear()
    last = -1
    $('chapter').textContent = '东校异闻录　/　02:00'
    if (scripted) {
      signs.begin()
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
  function syncVisitors(players, user, state, elapsed) {
    let index = 0
    for (const p of players) {
      if (p.id === user.id) continue
      for (const [kind, x, y, z, angle, seat, gait, attack, morph, look, outfit, slot] of p.entities || []) {
        if (kind === 4) continue
        // The source may still be publishing the last frozen pose until its ack arrives.
        const sent = state.handoffs?.[p.seat]
        if (sent?.kind === kind && elapsed - sent.at < 2000 &&
            Math.hypot(sent.x - x / 100, sent.z - z / 100) < 0.1) continue
        let a = visitors[index]
        const fresh = !a || a.kind !== kind || a.owner !== p.id || a.remoteSlot !== slot
        if (fresh) {
          a?.root.removeFromParent()
          a = take(kind)
          a.owner = p.id
          a.remoteSlot = slot
          if (a.lamp) {
            a.lamp.beam.scale.y = 1
            a.lamp.beam.position.z = 1.96
          }
          a.target ??= new T.Vector3()
          visitors[index] = a
        }
        index++
        const copy = kind === 3 ? players.find((u) => u.seat === seat) : null
        dress(a, look ?? copy?.pose?.[6], outfit ?? copy?.pose?.[7])
        a.copySeat = seat
        a.gait = gait ?? (copy ? 1 : 2)
        a.attack = (attack ?? 0) / 100
        a.morph = (morph ?? (copy ? 0 : 100)) / 100
        a.target.set(x / 100, y / 100, z / 100)
        if (fresh || a.root.position.distanceTo(a.target) > 6) {
          a.contact = {}
          a.root.position.copy(a.target)
        }
        a.root.rotation.y = angle / 100
        a.root.visible = true
      }
    }
    while (visitors.length > index) visitors.pop().root.removeFromParent()
  }
  function vanish() {
    pendingSpawn = null
    dangerOverlay.clear()
    monster = null
    for (const m of wave) m.actor.root.removeFromParent()
    wave = []
    label.hidden = true
    const { delay, jitter } = pursuit(done)
    next = clock + delay + random() * jitter
  }
  function receiveFlashes(players, night, elapsed) {
    for (const p of players) {
      if (p.id === me.id || !teammateFlash(shots, p, night, elapsed)) continue
      const remaining = wave.filter(m => {
        if (!inFlashRadius(p.pose, m.actor.root.position)) return true
        m.actor.root.removeFromParent()
        return false
      })
      if (remaining.length === wave.length) continue
      wave = remaining
      if (!wave.length) vanish()
      else {
        if (!wave.includes(monster)) monster = wave[0]
        label.hidden = true
        if (done === 15) next = clock + 3
      }
    }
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
    guardHall(false)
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
    scene.remove(beam, beam.target, signal, patrol, patrol.target, footLight)
    scene.fog = saved.fog
    scene.background = saved.bg
    sky.visible = saved.sky
    sun.intensity = saved.sun
    hemi.intensity = saved.hemi
    signs.reset()
    delete hint.dataset.threat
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
    syncVisitors(preparing || taskProtected(m.night,m.elapsed) || m.night.film ? [] : players, user, m.night, m.elapsed)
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
    if (power.story && kit && !m.kits && !user.down && !user.ghost) story.react('rescue', m.elapsed)
    kit = m.kits
    if (user.down) {
      vanish()
      hud.textContent = '倒地 · 等待救援 ' + Math.max(0, 20 - Math.floor(m.exposure / 1000)) + 's'
    }
    stamp = performance.now()
    clock = m.elapsed / 1000
    if(power.story){
 if(power.mode==='vote'&&guide.open)guide.toggle()
 targets=story.sync(m,user,players,guide.open || desk.active)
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
 if(done===15){next=clock;battery=100}
 scene.fog.density=done<3?.034:done===3?.035:.058
 if(done===15){cool=clock;chase.begin(route[4],clock)}
 }
 syncHandoffs(m.elapsed)
 syncEncounter(m.elapsed)
 receiveFlashes(players, power, m.elapsed)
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
      if (clock < cool) return toast('相机正在充电')
      cool = clock + (done === 15 ? 32 : 55)
      photoAt = clock
      clicked = false
      wake()
      if (monster) {
        alerts.usedCamera()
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
    if (!copy) wave.at(-1).teachUntil = clock + encounterGrace.first
    if (copy) {
      label.textContent = copy.name
      label.style.setProperty('--player', colors[copy.seat])
    }
  }
  function habitat(x, z, h, manual = false) {
    const indoors = inRoom(x, z, h, true)
    const zone = indoors && nightZone(x, z, h)
    const floor = ground.floorAt(x, z, h)
    const blocked = (a, b, kind, minimum = indoors ? 6 : done === 15 ? 12 : 10) =>
      !spawnClear(kind, a, b, h, alive, minimum, manual && indoors) ||
      ground.collision(a, b, 0, 0, h) ||
      inRoom(a, b, h) !== indoors ||
      (indoors && nightZone(a, b, h) !== zone) ||
      (!manual && indoors && pursuit(done).second && protectedPassage(a, b, h)) ||
      Math.abs(ground.floorAt(a, b, h) - floor) > (indoors ? 0.6 : 2)
    return { indoors, blocked }
  }
  function summon(kind) {
    if (!Number.isInteger(kind) || !rules[kind] || !me || me.down || me.ghost ||
        !canSummon(power, me.seat, clock * 1000)) return toast('当前暂时无法刷新怪物')
    const [x, z, yaw, , , h = 0] = sample()
    const { indoors, blocked } = habitat(x, z, h, true)
    const origin = { x, z, y: ground.floorAt(x, z, h) + 1.4 }
    const site = summonSite(x, z, yaw, (a, b) => {
      if (blocked(a, b, kind, indoors ? 4.7 : 6)) return true
      const end = { x: a, z: b, y: ground.floorAt(a, b, h) + 1.4 }
      return !monsterSight(ground, blocks, indoors, h, origin, end) ||
        (!indoors && !corridorClear(ground, origin, end, h))
    }, kind, indoors)
    if (!site) return toast('附近没有合适的空位，请换到开阔处')
    const slot = ownedSlots()[0]
    if (power.chasePool && slot == null) return toast('追兵正在追赶队友')
    vanish()
    const copy = kind === 3 && done !== 15 ? farthestCopy(me, alive, x, z) : null
    startWave(kind, [site], copy)
    monster.slot = slot
    monster.summoned = true
    monster.actor.root.position.set(site.x, ground.floorAt(site.x, site.z, h), site.z)
    if (done === 15) next = clock + 3
    wake()
  }
  function syncEncounter(elapsed) {
    if (!pendingSpawn) return
    const {seq, kind, sites, copy, sent} = pendingSpawn
    if ((power.acks[me.seat] || 0) < seq && clock - sent < 3) return
    pendingSpawn = null
    if (monster || me.ghost || me.down || story.safe) return
    const grant = power.encounters?.[me.seat]
    const [x,z,,,,h=0] = sample()
    // A delayed reply must never spawn on top of a player who moved meanwhile.
    if (grant?.seq !== seq || elapsed - grant.at >= 2500 || nightZone(x,z,h) !== grant.zone ||
        onNightStairs(inRoom,x,z,h)) return
    const {blocked} = habitat(x,z,h)
    const safe = sites.filter(site => !blocked(site.x,site.z,kind))
    if (!safe.length) return
    startWave(kind,safe,copy)
    for (const m of wave) m.actor.root.position.set(m.x, ground.floorAt(m.x,m.z,h), m.z)
  }
  function spawn(x, z, yaw, h) {
    if (pendingSpawn || onNightStairs(inRoom, x, z, h)) return
    if (power.story) {
      if (power.stage < 2 || !canEncounter(power,me.seat,clock*1000)) return
      // If the local budget is busy, wait without rerolling the personal timer.
      next = clock + 0.5
      const group = regions(alive.filter(p => !p.down)).find(g => g.some(p => p.seat === me.seat))
      const zone = nightZone(x,z,h)
      if (!group || group.some(p => clock*1000 - power.encounters?.[p.seat]?.at < nearbyCooldown(power.stage)) ||
          group.reduce((n,p) => n + (p.entities?.length || 0),0) >= regionLimit(power.stage,zone,group.length)) return
    }
    const { indoors, blocked } = habitat(x, z, h)
    const clue = targets.find((p) => p.game && distance(p, x, z) < 35 && Math.abs(p.level - h) < 1)
    const local = { card: 0, panel: 2, echo: 3, key: 1, radio: 1 }[clue?.game]
    const preferred = pursuit(done).second && last !== 3 && random() < 0.35
        ? 3
        : local != null && local !== last && random() < 0.55
          ? local
          : (last + 1 + Math.floor(random() * 3)) % 4
    const kind = preferUnseen(preferred, spawnedKinds, random)
    const rearBias = indoors && pursuit(done).second
    const a = rearBias ? indoorBearing(yaw, random) : yaw + (kind === 0 ? Math.PI : random() - 0.5)
    const copy = kind === 3 ? farthestCopy(me, alive, x, z) : null
    const size = indoors || !pursuit(done).second ? 1 : 1 + Math.floor(random() * pursuit(done).size)
    const sites = encounterSites(x, z, a, kind, size, indoors, (u, v) =>
      (rearBias && ((u-x)*Math.sin(yaw) + (v-z)*Math.cos(yaw)) * Math.cos(a-yaw) < 0) || blocked(u, v, kind))
    if (!sites.length) {
      next = clock + 1
      return
    }
    if (reduceEncounter(power.story ? sitesForTeam(power, currentRound) : targets,
      power.story && story.extra, x, z, h, sites, random, indoors)) {
      // Skip the whole wave. Re-rolling on the next frame would defeat the reduction.
      const { delay, jitter } = pursuit(done)
      next = clock + delay + random() * jitter
      return
    }
    if (!power.story) return startWave(kind, sites, copy)
    const seq = story.reserveEncounter(kind, sites.length)
    if (seq) pendingSpawn = {seq,kind,sites,copy,sent:clock}
  }
  function startWave(kind, sites, copy) {
    last = kind
    const first = done !== 15 && kind !== 3 && guide.discover(kind)
    const grace = done === 15 || kind === 3 ? 0 : kind === 2 ? redLightSeconds :
      first ? encounterGrace.first : encounterGrace.repeat
    for (const site of sites) {
      addMonster(kind, site.x, site.z, grace, copy)
    }
    monster ??= wave[0]
    if (done !== 15 && !copy) sound.encounter(clock, kind)
  }
  function ownedSlots() {
    return Object.keys(power.chasePool || {}).map(Number).filter(id => power.chasePool[id] === me.seat)
  }
  function syncPool(elapsed) {
    const slots = ownedSlots()
    wave = wave.filter(m => {
      if (!slots.includes(m.slot)) {
        m.actor.root.removeFromParent()
        return false
      }
      if (m.sending && (power.acks[me.seat] >= m.sending || clock - m.sentAt >= 3)) delete m.sending
      return true
    })
    if (!wave.includes(monster)) monster = wave[0] ?? null
    for (const slot of slots) {
      const event = power.chaseTransfers?.[slot]
      if (event?.target !== me.seat || received.get(slot) === event.at) continue
      received.set(slot, event.at)
      if (elapsed - event.at > 2500 || wave.some(m => m.slot === slot) || !canEncounter(power, me.seat, elapsed)) continue
      const [x,z,,,,h = 0] = sample()
      if (wave.length >= (inRoom(x,z,h,true) ? indoorLimit : 6)) continue
      addMonster(event.kind, event.x, event.z, 0, null)
      const m = wave.at(-1)
      m.slot = slot
      m.actor.root.position.set(m.x, ground.floorAt(m.x, m.z, h), m.z)
      monster ??= m
    }
  }
  function syncHandoffs(elapsed) {
    if (power.chasePool) return syncPool(elapsed)
    for (const m of wave) {
      if (!m.sending || ((power.acks[me.seat] || 0) < m.sending && clock - m.sentAt < 3)) continue
      if (power.handoffs?.[me.seat]?.seq === m.sending) {
        m.actor.root.removeFromParent()
        m.sent = true
      }
      delete m.sending
    }
    if (wave.some(m => m.sent)) {
      wave = wave.filter(m => !m.sent)
      if (!wave.length) vanish()
      else if (monster.sent) monster = wave[0]
    }
    for (const [from, event] of Object.entries(power.handoffs || {})) {
      if (event.target !== me.seat || received.get(from) === event.seq) continue
      received.set(from, event.seq)
      if (me.down || me.ghost || elapsed - event.at > 3000 || !canEncounter(power, me.seat, elapsed)) continue
      const [x,z,,,,h = 0] = sample()
      if (wave.some(m => m.kind !== event.kind) ||
          wave.length >= personalLimit(Math.max(2,power.stage),inRoom(x,z,h,true))) continue
      startWave(event.kind, [event], null)
      const m = wave.at(-1)
      m.summoned = power.stage < 2
      m.actor.root.position.set(m.x, ground.floorAt(m.x, m.z, h), m.z)
    }
  }
  function tryHandoff(m, floor, sight, from, currentDistance, watched) {
    if (clock < (m.retryAt || 0) || wave.some(other => other.sending)) return
    m.retryAt = clock + 0.25
    const target = nextTarget(m, alive, me.seat, floor, p => {
      if (!canEncounter(power, p.seat, clock * 1000)) return false
      const [x,z,,,,h = 0] = p.pose
      if (watched && !watcherThreat(m.kind, Math.hypot(x - m.x, z - m.z))) return false
      if (p.entities?.some(row => row[0] !== m.kind) ||
          (p.entities?.length || 0) >= personalLimit(Math.max(2,power.stage),inRoom(x,z,h,true))) return false
      return sight(from, { x, z, y: ground.floorAt(x,z,h) + 1.4 })
    }, currentDistance)
    if (target) {
      m.sending = story.handoff({ target: target.seat, kind: m.kind, x: m.x, z: m.z })
      if (m.sending) m.sentAt = clock
    }
  }
  function redirect(m, h, d, sight, from) {
    if (clock < (m.retryAt || 0)) return
    m.retryAt = clock + 0.15
    const target = chaseTarget(m, alive, me.seat, h, d, clock, p => {
      const [x,z,,,,floor=0] = p.pose
      if (zoneOf(p) !== zoneOf(me) || !canSummon(power,p.seat,clock*1000) || onNightStairs(inRoom,x,z,floor) ||
          (p.entities?.length || 0) >= (inRoom(x,z,floor,true) ? indoorLimit : 6)) return false
      return sight(from, {x,z,y:ground.floorAt(x,z,floor)+1.4})
    })
    if (target == null || wave.some(other => other.sending)) return
    m.sending = story.handoff({target,slot:m.slot,kind:m.kind,x:m.x,z:m.z})
    if (m.sending) m.sentAt = clock
  }
  function reinforce(x, z, h, yaw) {
    // Suspend replacement only. The existing wave still moves and attacks in haunt().
    if (onNightStairs(inRoom, x, z, h)) return
    // A flash or a hit clears the group briefly. Distance replacements never wait.
    if (clock < next) return
    for (let i = wave.length - 1; i >= 0; i--) {
      const m = wave[i]
      if (!outOfPursuit(m, x, z, yaw)) continue
      m.actor.root.removeFromParent()
      wave.splice(i, 1)
      if (monster === m) monster = null
    }
    monster ??= wave[0]
    if (wave.length >= (inRoom(x, z, h) ? indoorLimit : pursuit(15).size)) return
    const { indoors, blocked } = habitat(x, z, h)
    if (indoors && clock < nextIndoorPursuer) return
    const free = ownedSlots().filter(id => !wave.some(m => m.slot === id))
    if (power.chasePool && !free.length) return
    const others = alive.filter(p => p.seat !== me.seat).flatMap(p => p.entities || [])
    const occupied = (a,b,k) => (power.back && inThirdHall(nightZone(a,b,0))) || blocked(a,b,k) || others.some(r =>
      Math.abs(r[2]/100-h)<2 && Math.hypot(r[1]/100-a,r[3]/100-b)<3)
    const batch = escapeBatch(wave, x, z, last, random, occupied, yaw, indoors, spawnedKinds,
      power.chasePool ? free.length : undefined)
    if (indoors) nextIndoorPursuer = clock + (batch.length ? 3 : 0.5)
    for (const entry of batch) {
      last = entry.kind
      // Masks are already revealed in the final stampede.
      guide.discover(last, false)
      addMonster(last, entry.x, entry.z, 0, null)
      wave.at(-1).slot = free.shift()
    }
    monster ??= wave[0]
  }
  function haunt(dt, x, z, yaw, speed, ride, h) {
    const indoors = inRoom(x, z, h, true)
    const indoorChase = pursuit(done).second && indoors
    const onSteps = indoorChase && onNightStairs(inRoom, x, z, h)
    if (done === 15 && indoorChase && wave.length > indoorLimit) {
      wave.sort((a, b) => distance(a, x, z) - distance(b, x, z))
      for (const m of wave.splice(indoorLimit)) m.actor.root.removeFromParent()
      monster = wave[0]
    }
    if (done === 15) reinforce(x, z, h, yaw)
    else if (!monster && clock >= next && done) spawn(x, z, yaw, h)
    if (!monster) return
    if (done !== 15 && wave.every(m => distance(m, x, z) > 95)) return vanish()
    const stairs = onSteps || (done === 15 && carefulWalking())
    for (const m of wave) {
      if (m.sending) continue
      if (done !== 15 && encounterExpired(m, clock, distance(m, x, z))) {
        m.searchOver = true
        continue
      }
      pursue(m, dt, x, z, yaw, speed, ride, h, stairs, indoors, indoorChase)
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
  function pursue(m, dt, x, z, yaw, speed, ride, h, stairs, indoors, indoorChase) {
    const actor = m.actor
    const d = distance(m, x, z),
      age = clock - m.start
    cam.getWorldDirection(cameraForward)
    const gaze =
      ((m.x - x) * cameraForward.x + (m.z - z) * cameraForward.z) /
      Math.max(0.01, d * Math.hypot(cameraForward.x, cameraForward.z))
    const evacuating = done === 15
    const watcher = m.kind === 0
    const sight = (a, b) => monsterSight(ground, blocks, indoors, h, a, b)
    const eye = { x, y: ground.floorAt(x, z, h) + 1.4, z }
    const from = { x: m.x, y: ground.floorAt(m.x, m.z, h) + 1.4, z: m.z }
    const seesPlayer = !indoors || stairs || sight(from, eye)
    if (evacuating && m.slot != null && !m.windup && !stairs && alive.length > 1) {
      redirect(m, h, d, sight, from)
      if (m.sending) return
    } else m.candidate = undefined
    if (m.disguise != null && seesPlayer && d <= impostorReveal) {
      m.disguise = null
      m.seen = 0
      m.revealed = clock
      if (!evacuating) sound.encounter(clock, m.kind)
      guide.discover(m.kind)
      m.teachUntil = clock + encounterGrace.first
    }
    const hidden = m.disguise != null
    const reacting = !evacuating && age < m.grace
    m.alerting = reacting && !hidden
    const walking = reacting || !violates(1, speed, ride, light)
    const looking = watcher && !evacuating && (
      (gaze > 0.7 && sight(from, eye) && sight(cam.position, from)) ||
      teammateWatching(m, alive, me.seat, h, p => {
        if (!canEncounter(power, p.seat, clock * 1000)) return false
        const [a,b,,,,level=0] = p.pose
        return sight(from, {x:a, z:b, y:ground.floorAt(a,b,level)+1.4})
      })
    )
    if (!evacuating && m.kind === 2) {
      m.inspection = inspectionState(m, clock, !reacting && violates(2, speed, ride, light))
      if (m.inspection === 'leave') {
        m.searchOver = true
        return
      }
    }
    if (power.story && !evacuating && !reacting &&
        ((watcher && !m.windup && (!looking || !watcherThreat(m.kind, d))) || (m.kind === 1 && walking) || m.inspection === 'wait')) {
      tryHandoff(m, h, sight, from, d, looking)
      if (m.sending) return
    }
    const safe = !evacuating && [looking, walking, m.inspection !== 'chase', hidden][m.kind]
    m.violating = !evacuating && !hidden && !reacting && !safe
    const goal = indoors && m.inspection !== 'warning' && m.inspection !== 'wait' ? trackPlayer(m, x, z, clock, seesPlayer) : eye
    if (!indoors) m.lastSeen = null
    const tx = goal?.x ?? m.x, tz = goal?.z ?? m.z
    const gap = seesPlayer ? d : distance(m, tx, tz)
    const speedLimit = pursuitSpeed(m.kind, evacuating, safe, hidden, reacting)
    const velocity = watcher && m.windup > 0 ? 0 : indoorChase ? indoorPace(speedLimit, stairs) : stairs ? Math.min(speedLimit, 2.1) : speedLimit
    const step = Math.min(Math.max(0, gap - (seesPlayer ? 2.8 : 0)), velocity * dt) / Math.max(0.01, gap)
    m.walking = step > 0
    const nx = m.x + (tx - m.x) * step, nz = m.z + (tz - m.z) * step
    if (power.back && inThirdHall(nightZone(nx, nz, 0))) {
      m.searchOver = true
      return
    }
    m.x = nx
    m.z = nz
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
    const reach = attackReach(m.kind, evacuating)
    const close = (watcherClose || range < reach) && Math.abs(y - ground.floorAt(x, z, h)) < 1.25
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
      near && !reacting && (evacuating || m.violating || watcherClose || m.kind === 1)
    const hit = watcher
      ? watcherContact(m, looking, warned && near, dt, m.grace - age)
      : attackReady(m, warned && !reacting, danger, dt, evacuating)
    if (watcher) {
      const flight = T.MathUtils.smoothstep(m.leap || 0, 0, watcherLeap)
      actor.attack = 0.4 * T.MathUtils.smoothstep(m.windup, 2, watcherWarning) + 0.6 * flight
      if (flight > 0) {
        const reach = flight * Math.max(0, range - 1.1) / Math.max(0.01, range)
        actor.root.position.lerp(new T.Vector3(x, eye.y - 1.4, z), reach)
        actor.root.position.y += 0.32 * Math.sin(flight * Math.PI)
      }
    } else actor.attack = T.MathUtils.smoothstep(m.windup / attackWindup(evacuating), 0.56, 0.97)
    actor.pose(clock, actor.gait, actor.attack, actor.morph)
    if (actor.lamp) {
      const length = evacuating ? 3.4 : Math.min(30, d)
      actor.lamp.beam.scale.y = length / 3.4
      actor.lamp.beam.position.z = 0.26 + length / 2
    }
    if (hit) caught(actor, x, z, yaw, h)
  }
  function caught(actor, x, z, yaw, h) {
    if (done === 15) {
      if (clock < contactAfter) return
      contactAfter = clock + 3
    }
    if (invincible()) {
      say('管理模式 · 已免疫扑击', 2)
    } else {
      trail.add(x, ground.floorAt(x, z, h), z, yaw)
      emit(cue.scare,actor.kind)
      scare.show(actor.face(), actor.kind)
      sound.voice(actor.kind)
      hero.wounds += 35
      hero.hp = Math.max(0, hero.hp - 35)
      if (power.story) story.react('hurt', clock * 1000)
      wake()
      say('被抓住了 · 生命 −35', 3)
      tone(203, 1, 0.12)
    }
    vanish()
  }
  function checkContact(x, z, yaw, h, dt) {
    const eye = { x, y: ground.floorAt(x, z, h) + 1.4, z }
    const indoors = inRoom(x, z, h, true)
    const clear = (a, b) => monsterSight(ground, blocks, indoors, h, a, b)
    // Locally simulated monsters already attack in pursue().
    function touches(actor) {
      if (!actor.root.visible) return false
      // A skipped frame can be a cutscene, a respawn, or hit protection.
      if (actor.contact.frame !== contactFrame - 1) actor.contact.windup = 0
      actor.contact.frame = contactFrame
      const pos = actor.root.position
      return chaseContact(actor.contact, eye, { x: pos.x, y: pos.y + 1.4, z: pos.z, kind: actor.kind }, clear, dt)
    }
    const actor = visitors.find(touches)
    if (actor) caught(actor, x, z, yaw, h)
  }
  let stride=0
  function frame(dt) {
    for (const a of visitors) {
      a.root.position.lerp(a.target, 1 - Math.exp(-18 * dt))
      // Outside the maximum fog range, retain the replicated transform only.
      a.root.visible = a.root.position.distanceToSquared(cam.position) < 110 ** 2
      if (a.root.visible) a.pose(clock, a.gait, a.attack, a.morph)
    }
    const [x, z, yaw, v, ride, h = 0] = sample()
    contactFrame++
    clock += Math.min(dt, Math.max(0, 3 - (performance.now() - stamp) / 1000))
    const returning = done === 15 && power.back
    const sheltered = returning && inThirdHall(nightZone(x, z, h))
    guardHall(returning, x, z)
    if (sheltered && wave.length) vanish()
    if (power.story) {
      const warning = done !== 15 && wave.some(m => !m.sending &&
        (m.inspection === 'warning' || m.windup > 0 || (m.violating && distance(m, x, z) < 22)))
      const line = done !== 15 && !me.ghost && !me.down && !story.safe && !guide.open && !desk.active && !screening()
        ? alerts.frame(wave, clock, power.stage, hasCamera && clock >= cool,
            monster?.kind === 0 && alive.some(p => p.seat !== me.seat && !p.down &&
              Math.abs((p.pose[5] || 0) - h) < 2 && Math.hypot(p.pose[0] - x, p.pose[1] - z) < 20), light)
        : null
      story.encounter(monster?.disguise == null ? monster?.kind : undefined, clock * 1000, warning, line)
      story.frame(clock * 1000, guide.open || desk.active || screening())
    }
    const reserve = outageLeft(power, clock * 1000)
    guide.power(power, reserve, crew, me, currentRound, desk.active)
    scare.frame(dt)
    const rush =
      done === 15 ? chase.frame(clock, x, z, h, distance(route[4], x, z), !sheltered && !me.down && !me.ghost) : 0
    if (screening() || power.film || (power.story && power.mode === 'intro')) {
      sound.stopMusic()
    } else {
      const stage = power.story ? (done === 15 ? 4 : Math.min(3, power.stage)) : done === 15 ? 4 : pursuit(done).second ? 3 : 2
      const danger = done !== 15 && !sheltered && !me.down && !me.ghost && !story.safe &&
        !desk.active && !guide.open && playing() && wave.find(m => !m.sending && m.disguise == null)
      const threat = !!danger && wave.some(m => !m.sending && m.violating && distance(m, x, z) < 22)
      const duck = danger && clock - (danger.revealed ?? danger.start) < 2.5
      if (danger) sound.warning(clock, distance(danger, x, z), danger.inspection === 'warning' ? danger.start : null)
      if(power.story && !ride && !me.ghost && !me.down && playing() && Math.abs(v)>.5){
        stride+=Math.abs(v)*dt
        if(stride>=(Math.abs(v)>4?2.2:1.6)){
          stride=0
          sound.tone(132,.13,.023)
          sound.tone(295,.05,.009)
        }
      }else stride=0
      sound.music(sheltered ? 1 : stage, threat, rush, story.quiet || !!power.queue?.length || desk.active || me.down || me.ghost, duck)
    }
    const checking = wave.find(m => m.inspection === 'warning' && !m.sending)
    if (monster && !me.ghost && !me.down && !story.safe && !desk.active && !guide.open && playing() && !screening()) {
      cam.getWorldDirection(cameraForward)
      const pan = dangerOverlay.frame(dt, monster, x, z, cameraForward, done === 15, !!checking)
      sound.approach(clock, distance(monster, x, z), monster.kind, monster.walking, monster.disguise != null, pan, done === 15)
    } else dangerOverlay.clear()
    const left = Math.max(0, Math.ceil(deadline / 1000 - clock))
    const time = power.story?"02:00":Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
    let p = targets.slice().sort((a, b) => distance(a, x, z) - distance(b, x, z))[0]
    const step = stairs.target(x, z, !power.back&&done && !me.ghost ? h : 0)
    if (step) p = step
    const unlimited = done === 15 || power.stage === 4
    if (unlimited) battery = 100
    const charge = unlimited ? '∞' : Math.ceil(battery) + '%'
    if(power.story)$('caseGear').textContent='电量 '+charge+' · 急救包 '+kit
 else guide.refresh(
      route,
      done,
      [x, z, yaw, v, ride, h],
      me,
      clock,
      time,
      '电量 ' +
        charge +
        ' · 急救包 ' +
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
      if (!unlimited) {
        battery = Math.max(0, Math.min(100, battery + dt * (light ? -0.27 : 0.5)))
        if (!battery) light = false
      }
      if (!sheltered && !desk.active && !story.safe) {
        haunt(dt, x, z, yaw, v, ride, h)
        if (done === 15 && clock >= contactAfter && !screening() &&
            (!power.story || canEncounter(power, me.seat, clock * 1000)))
          checkContact(x, z, yaw, h, dt)
      }
      if (!story.safe&&done && done !== 15) {
        const msg = events.frame(
          clock,
          targets,
          x,
          z,
          !monster &&
            !guide.open &&
            !desk.active &&
            playing() &&
            clock >= until,
        )
        if (msg) say(msg, 4)
      }
      const angle = (cameraYaw?.() ?? yaw) - Math.atan2(p.x - x, p.z - z)
      const arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][
        (Math.round((angle * 4) / Math.PI) + 16) % 8
      ]
      $('target').textContent = p.name
      $('detail').textContent =
        p.i != null && (power.story?near(p,sample(),p.i===4?5:3.5):inReach(p, sample()))
          ? 'R ' + (p.i === 4 ? (power.back ? '调查' : '撤离') : p.game ? '开始挑战' : p.name.split(' · ')[1])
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
        (power.story?phaseName[power.stage]+(done===15?' · 冲刺∞':'')+' · '+(wave.length?wave.length+(done===15?'只追你':'只异象')+' · ':''):pursuit(done).second
          ? (done === 15 ? '最终阶段 · 冲刺∞ · ' : '二阶段 · ') +
            (wave.length ? wave.length + (done === 15 ? '只追你 · ' : '只异象 · ') : '')
          : '') +
        (done === 15 ? '撤离' : power.story?power.pages.filter(k=>String(k).startsWith('ticket')).length+'/4 车票':done ? 3 - targets.length + '/3 线索' : 'R 调查麻将桌') +
        (invincible() ? ' · 无敌 · 生命 ' : ' · 生命 ') +
        hero.hp +
        (power.story && !hasLamp
          ? ' · 未拿手电'
          : done || hasLamp
            ? ' · F ' + (light ? '灯亮' : '灯灭') + charge
            : '') +
        (power.story && !hasCamera ? ' · 未拿相机' : done || hasCamera ? ' · C ' + (clock >= cool ? '拍照' : Math.ceil(cool - clock) + 's') : '')
    }
    const pickup = pickupAt(sample())
    const canBoard = busStop && done === 15 && !me.escaped && !me.down && !me.ghost &&
      (power.story ? power.mode === 'task' && !chaseCountdown(power, clock * 1000) && near(p, sample(), 5)
        : inReach(p, sample()))
    const deviceHint = power.team?.kind === 'radio' ? 'R 加入电报 · 准备' : 'R 查看装置'
    const pickupText = power.story && !pickup && deviceAt(power,sample()) ? deviceHint : pickup ? 'R 拾取' + (pickup === lampRack ? (hasLamp ? '照相机' : '手电筒') : clueTitle(pickup.id)) : ''
    if(power.story){
 if (pickup) {
   if (!power.stage && pickup === lampRack) $('target').textContent = '麻将桌 · ' + (hasLamp ? '照相机' : '手电筒')
   $('detail').textContent = pickupText
 }
 else if(power.team && deviceAt(power,sample())){
   const spot=deviceAt(power,sample())
   $('target').textContent=spot.name
   $('detail').textContent=deviceHint
 } else if(!step&&near(p,sample(),p.i===4?5:3.5))$('detail').textContent=$('caseList').textContent.split(' · ').slice(1).join(' · ').split('\n')[0]

 }
    const patient = alive.find((p) => p.down)
    if (patient && !me.down && !me.ghost && kit && nearby(sample()))
      $('detail').textContent = 'R 使用急救包'
    const boardText = 'R 键上车'
    if (canBoard && !(kit && nearby(sample()))) $('detail').textContent = boardText
    hint.classList.toggle('danger', !!checking)
    let hintText = me.ghost
      ? ''
      : me.down
        ? '请等待救援'
        : kit && nearby(sample())
          ? '按 R 救援'
          : canBoard ? boardText
          : pickupText ? pickupText
          : clock < until
              ? notice
              : patient
                ? '对讲机　' + patient.name + ' 倒地求救！'
                : ''
    const showRules = !power.story && !unlimited && !me.ghost && !me.down
    if (showRules && !story.safe) {
      if (checking) {
        const left = Math.max(1, Math.ceil(checking.start + redLightSeconds - clock))
        hintText = '查寝人 · ' + left + ' 秒内关灯，保持静止'
      } else if (wave.some(m => m.inspection === 'chase')) {
        hintText = '查寝人 · 关灯，停下！'
      }
      const attacker = !checking && wave.reduce((best, m) =>
        m.kind === 0 && m.windup > (best?.windup ?? 0) ? m : best, null)
      if (attacker) {
        const left = Math.ceil(Math.max(watcherWarning - attacker.windup, attacker.grace + attacker.start - clock))
        hintText = left > 0 ? '回头客 · ' + left + ' 秒后扑击！退远或躲到墙后' : '回头客 · 扑击！'
      }
    }
    // Teach on every arrival, including handoffs. Disguises stay secret until revealed.
    const arrivals = new Set()
    if (showRules) for (const m of wave) {
      if (!(clock < m.teachUntil) || m.disguise != null || m.sending) continue
      const name = rules[m.kind].split(' · ')[0]
      if (!hintText.startsWith(name + ' · ')) arrivals.add(rules[m.kind])
    }
    const advice = [...arrivals].join('\n')
    const interacting = (pickup && hintText === pickupText) || hintText === boardText ||
      hintText === '按 R 救援' || hintText === deviceHint
    const urgent = checking || wave.some(m => m.inspection === 'chase' || (m.kind === 0 && m.windup > 0))
    if (advice && !interacting && !urgent && !patient) hintText = advice
    const threats = hintText === advice ? '' : advice
    if (threats !== hint.dataset.threat) hint.dataset.threat = threats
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
    const aim = cameraYaw?.() ?? yaw
    holdGear(walker, carrying && light, age, beam.position, aim - walker.p.rotation.y)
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
    aimTorch(beam, ground, x, z, h, aim, indoorBlend, lit, flashing, flicker)
    markInspection(x, z, h)
    sweep()
    const passing = power.story && done === 15 && !story.safe && !sheltered &&
      !nightZone(x,z,h) && distance(route[4],x,z) > 35
    const anchor = power.story && story.extra && guideSpot(power.side, currentRound)
    const guiding = anchor && Math.abs(h - anchor.level) < 0.4 &&
      nightZone(x, z, h) === nightZone(anchor.x, anchor.z, anchor.level)
    const glimpseAllowed = guiding
      ? !story.reading && !story.busy && !screening()
      : (power.story && power.stage === 1 && !taskProtected(power, clock * 1000) && !power.queue?.length) ||
        (!story.safe && done)
    mist.frame(
      clock,
      glimpseAllowed &&
        (passing || (done !== 15 && !monster)) &&
        !me.down &&
        !me.ghost &&
        !guide.open &&
        !desk.active &&
        playing(),
      x,
      z,
      h,
      yaw,
      power.story && power.stage === 3 && power.mode === 'task' ? targets[0] : null,
      passing,
      guiding ? anchor : null,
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
      // Anchor the diamond itself to the device, regardless of label width.
      const r = 11 / s
      c.beginPath()
      c.moveTo(a, b - r)
      c.lineTo(a + r, b)
      c.lineTo(a, b + r)
      c.lineTo(a - r, b)
      c.closePath()
      c.fill()
      c.stroke()
      if (full) {
        c.font = 'bold ' + 24 / s + 'px sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.strokeText(p.name, a, b - 30 / s)
        c.fillText(p.name, a, b - 30 / s)
      }
    }
    c.restore()
  }
  return {
    guide,story,summon,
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
    // Sample the models seen by the host, without waiting for a server echo.
    replayEntities() {
      const result = new Map()
      function add(id, actor, disguise, stationary = false) {
        const p = actor.root
        if (!result.has(id)) result.set(id, [])
        result.get(id).push([
          actor.kind,
          ...[p.position.x, p.position.y, p.position.z, p.rotation.y].map(n => Math.round(n * 100)),
          disguise ?? -1, stationary ? 0 : actor.gait,
          stationary ? 0 : Math.round(actor.attack * 100),
          stationary ? 100 : Math.round(actor.morph * 100),
          actor.look ?? 0, actor.outfit ?? 0, actor.replayId,
        ])
      }
      if (me) {
        for (const m of wave) add(me.id, m.actor, m.disguise)
        for (const actor of sentries.values()) add(me.id, actor, null, true)
      }
      for (const actor of visitors) add(actor.owner, actor, actor.copySeat)
      return result
    },
    entities() {
      if (!power || me?.ghost || me?.down) return
      const shot = clock - photoAt < 1.5 ? 1 + Math.round(photoAt * 1000) : 0
      const [x,z,,,,h=0] = sample()
      const zone = power.story ? nightZone(x,z,h) : 0
      const offset = cameraYaw ? cameraYaw() - walker.p.rotation.y : 0
      const turn = Math.round(Math.atan2(Math.sin(offset), Math.cos(offset)) * 100)
      if (!wave.length && !light && !shot && !zone && !turn) return
      const rows = wave.map(({ kind, actor, disguise, slot }) => {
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
          ...(slot == null ? [] : [slot]),
        ]
      })
      if (zone || light || shot || turn) {
        const gear = [5, Number(light), shot]
        if (zone || turn) gear.push(zone)
        if (turn) gear.push(turn)
        rows.push(gear)
      }
      return rows
    },
    get storyTargets() { return targets || [] },
    get destinations() {
      if(power?.story&&(invincible() || me?.ghost)){
        const c=power.team
        const list=[...targets]
        if(c?.revealed)list.push(c.destination)
        if(c?.rooms)list.push(...switches.filter(p=>c.rooms.slice(1).includes(p.room)))
        if(story.extra)list.push(story.extra)
        return list
      }
      return targets || []
    },
    get exploring() {
      return power?.story && power.stage < 4 && !wave.length && !me?.ghost && !me?.down
    },
    blockedExit(x, z, a, b, h) {
      return power?.back && done === 15 && !me.ghost &&
        inThirdHall(nightZone(x, z, h)) && !inThirdHall(nightZone(a, b, h))
    },
    get evacuating() {
      return done === 15
    },
    advanceStage(exit, value) {
      if(power?.story)return story.jump(value ?? (exit?4:2))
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
