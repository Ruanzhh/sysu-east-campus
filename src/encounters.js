import { gun, impact as bulletImpact, roundHealth } from './arsenal.js'
import { isRanged, verticalHit } from './rangedAim.js'
import { absorb } from './ordnance.js'
import { closesGap, carContact } from './bodyContact.js'
// NPCs remain local. Remote punches use the same defensive checks.
import { abs, atan2, clamp, cos, hypot, lerp, min, max, pi, sin } from './engine.js'
import { tunnelWorld } from './tunnel.js'
import { animatePerson, contactTime } from './people.js'
import { streetStrike } from './streetMoves.js'
import { population, replyTo, conversation } from './campusLife.js'
import { dailyPose } from './dailyPose.js'

const names = [
  '小雨',
  '小周',
  '小齐',
  '阿岳',
  '逸凡',
  '小夏',
  '阿宁',
  '小许',
  '安安',
  '晓峰',
  '小悦',
  '大可',
]
const greetings = [
  '嗨！一起去图书馆吗？',
  '下课了，去操场走走？',
  '今天的晚霞一定很好看。',
  '哈喽！等会去跑步吗？',
  '这边的风好舒服。',
  '嗨！好久不见！',
]
const maxHP = 3
const turn = (a, b) => atan2(sin(a - b), cos(a - b))
const distance = (a, b) => hypot(a.x - b.x, a.z - b.z)
const bearing = (a, b) => atan2(b.x - a.x, b.z - a.z)
function act(actor, kind, seconds, side = 1) {
  actor.action = { kind, seconds, side, progress: 0, contact: false }
  return actor.action
}
function tick(action, dt) {
  action.progress = min(1, action.progress + dt / action.seconds)
  if (action.progress > 1 - 1e-8) action.progress = 1
}
function contact(action, instant = false) {
  if (action.contact || (!instant && action.progress < contactTime)) return false
  action.contact = true
  return true
}

export function createEncounters(
  actors,
  { floorAt, roadHeight, collision, sound, punch, ranged, opponents, traffic, bodies },
) {
  const locals = actors.filter((n) => !n.reserve)
  const life = population(actors.filter((n) => n.reserve))
  const chats = conversation()
  let npcs = locals,
    speaker
  const hero = {}
  let queued, focus, linger, combo, chain, lastHit, rest, clock, impact, clearUntil
  function ground(n, x = n.x, z = n.z) {
    return n.level ? floorAt(x, z, n.level) : roadHeight(x, z, false)
  }
  function patrol(n) {
    const [a, b, u, w, q] = n.a
    const leg = n.length + n.pause
    const elapsed = n.t >= leg ? n.t - leg : n.t
    const moving = min(1, elapsed / n.length)
    const f = n.t >= leg ? 1 - moving : moving
    if (q !== undefined) {
      const [x, z, h] = tunnelWorld(a + u * f, q)
      n.x = x
      n.z = z
      n.yaw = h
    } else {
      n.x = a + u * f
      n.z = b + w * f
      n.yaw = n.heading
    }
    if (n.t >= leg) n.yaw += pi
    if (n.pause && elapsed > n.length)
      n.yaw += pi * clamp(((elapsed - n.length) / n.pause) * 2 - 0.55, 0, 1)
    n.homeX = n.x
    n.homeZ = n.z
    n.speed = elapsed < n.length ? n.v : 0
  }
  function restore(n) {
    n.hp = maxHP
    n.action = null
    n.recover = 0
    patrol(n)
    n.y = ground(n)
  }
  function setup(n, i) {
    n.name ??= names[i % names.length]
    n.bold = n.style === 2 || n.style === 4 || n.style === 5
    n.length = hypot(n.a[2], n.a[3]) || 1
    n.heading = n.yaw ?? atan2(n.a[2], n.a[3])
    n.pause = n.spot ? n.v * (0.64 + (n.spot.seed % 5) * 0.34) : 0
    n.t %= 2 * (n.length + n.pause)
    n.phase = n.t * 4
    n.blockedFor = 0
  }
  npcs.forEach(setup)
  function nearby(me) {
    if (hero.survival) return
    const active = life.around(me, (n) => {
      setup(n)
      restore(n)
    })
    if (active) {
      npcs = locals.concat(active)
      if (focus?.reserve && !focus.spot) focus = null
    }
  }
  function reset(keepPeople = false) {
    chats.reset()
    speaker = null
    if (!keepPeople) {
      life.clear()
      npcs = hero.survival ? [] : locals
    }
    queued = focus = impact = lastHit = null
    clock = rest = combo = chain = linger = clearUntil = 0
    Object.assign(hero, {
      hp: maxHP,
      action: null,
      dx: 0,
      dz: 0,
      dodge: 0,
      guard: 0,
      ready: 0,
      close: 0,
      hand: 1,
      form: 0,
      lastSwing: -1,
      feedback: '',
      feedbackUntil: 0,
    })
    for (const n of npcs) {
      if (!keepPeople) restore(n)
      else if (['warn', 'approach', 'counter', 'wave'].includes(n.action?.kind)) leave(n)
    }
  }
  reset()

  // Check the floor and the space between the two actors. Tests on screen
  // position alone would allow hits through walls or on a different storey.
  function clear(a, b, impactY, talking = false) {
    const ray = impactY != null
    if (ray) {
      // Floors remain opaque. Outdoors a slope can be traversed by an
      // unobstructed shot, even when ground heights differ substantially.
      if (abs((a.level || 0) - (b.level || 0)) > 0.54) return false
      if (!b.jumping && abs(floorAt(b.x, b.z, b.level || 0) - b.y) > 0.54) return false
    } else if (abs(a.y - b.y) > 0.54) return false
    const samples = Math.ceil(distance(a, b) / 0.31)
    const level = b.level || a.level || 0
    for (let i = 1; i <= samples; i++) {
      const t = i / samples,
        x = lerp(a.x, b.x, t),
        z = lerp(a.z, b.z, t)
      // A desk is below eye level. Ignore only the last bit of a seated
      // person's own chair, never the intervening walls or floor slab.
      const chat = talking && b.spot
      if (chat && b.spot.seat && hypot(x - b.x, z - b.z) < 0.47) break
      if (collision(x, z, chat ? min(a.y, b.y) + 1.39 : 0, chat ? -0.47 : -0.34, level)) return false
      if (ray && i < samples && floorAt(x, z, level) > lerp(a.y + 1.21, impactY, t) + 0.08) return false
    }
    return true
  }
  function pick(me, range, people = npcs, talking = false) {
    let closest = null,
      score = Infinity
    for (const n of people) {
      if (!n.hp || n.action?.kind === 'down' || abs(me.x - n.x) > range || abs(me.z - n.z) > range)
        continue
      const d = distance(me, n)
      if (d > range) continue
      const angle = abs(turn(bearing(me, n), me.yaw))
      const cost = d + 0.65 * angle
      if (angle < 1.15 && cost < score && clear(me, n, undefined, talking)) {
        closest = n
        score = cost
      }
    }
    return closest
  }
  let localBody,
    peers = []
  function blockedByPerson(from, x, z, self = null) {
    for (const p of peers) if (closesGap(from, x, z, p, p.riding ? 0.94 : 0.72)) return true
    for (const n of npcs)
      if (n !== self && !n.spot?.seat && n.hp && closesGap(from, x, z, n, 0.69)) return true
    return (
      !!self && localBody && !localBody.riding && hero.hp > 0 && closesGap(from, x, z, localBody, 0.69)
    )
  }
  function runOver(from, to) {
    for (const n of npcs) {
      if (!n.hp || !carContact(from, to, n) || !clear(to, n)) continue
      n.hp = 0
      n.recover = 0
      n.yaw = bearing(n, to)
      act(n, 'down', 3.9)
      flash(to, n, false, false, true)
      alertBystanders(n)
    }
  }
  function move(n, h, meters) {
    const x = n.x + sin(h) * meters,
      z = n.z + cos(h) * meters
    const y = ground(n, x, z)
    if (blockedByPerson(n, x, z, n) || abs(y - n.y) > 0.18 || collision(x, z, 0, -0.19, n.level || 0))
      return false
    n.x = x
    n.z = z
    n.y = y
    return true
  }
  function attend(n, seconds) {
    focus = n
    linger = seconds
  }
  function flash(a, b, received, blocked = false, low = false) {
    impact = {
      x: lerp(a.x, b.x, 0.8),
      y: b.y + (low ? 0.55 : 1.26),
      z: lerp(a.z, b.z, 0.8),
      time: clock,
      received,
      blocked,
    }
    sound(blocked ? 'block' : 'hit')
  }
  function countHit(id) {
    combo = chain > 0 && lastHit === id ? min(combo + 1, 3) : 1
    chain = 1.12
    lastHit = id
  }
  function feedback(text) {
    hero.feedback = text
    hero.feedbackUntil = clock + 0.72
  }
  function hit(me, n, a) {
    if (
      !n ||
      n.remote ||
      n.action?.kind === 'down' ||
      distance(me, n) > a.reach ||
      abs(turn(bearing(me, n), me.yaw)) > 1.02 ||
      !clear(me, n)
    )
      return
    countHit(n)
    n.hp--
    n.recover = 6
    if (!n.spot?.seat) n.yaw = bearing(n, me)
    act(n, n.hp ? 'hurt' : 'down', n.hp ? 0.34 : 3.9, hero.hand)
    attend(n, n.hp ? 3.3 : 4.3)
    flash(me, n, false, false, a.move === 'sweep')
    alertBystanders(n)
  }
  function alertBystanders(n, players = false) {
    // Don't walk back between the fighters during a combo or a knockdown.
    if (players) clearUntil = clock + 3.2
    for (const other of npcs) {
      if (other.action || other === n || distance(n, other) > 5.4 || !clear(n, other)) continue
      if (!other.spot?.seat) other.yaw = bearing(other, n)
      act(other, 'startled', 0.48)
    }
  }
  function retaliate(me, n, remote = false, gear = 'hand', form, target = me, shotLoss, impactY) {
    const weapon = hero.survival && gun(gear)
    const spark = hero.survival && gear === 'spark'
    const glove = hero.survival && gear === 'glove'
    const strike = !hero.survival && streetStrike(form)
    const range = weapon ? weapon.reach : spark ? 26 : glove ? 2.5 : (strike?.reach ?? 1.42)
    const cone = weapon
      ? shotLoss != null
        ? Math.PI
        : Math.atan2(0.46, distance(target, n)) + 0.008
      : spark
        ? Math.atan2(0.85, distance(target, n)) + 0.045
        : 1.1
    if (
      hero.guard > 0 ||
      hero.action?.kind === 'down' ||
      target.guarded ||
      distance(target, n) > range ||
      abs(turn(bearing(n, target), n.yaw)) > cone ||
      !clear(n, target, impactY)
    )
      return
    const sparring = remote && !hero.survival
    if (sparring) alertBystanders(me, true)
    const low = strike?.move === 'sweep'
    if (
      !hero.survival &&
      !low &&
      hero.action?.kind === 'block' &&
      abs(turn(bearing(me, n), me.yaw)) < 1.32
    ) {
      feedback('格挡成功')
      flash(n, me, false, true)
      return 'block'
    }
    const loss = hero.survival
      ? weapon
        ? (shotLoss ?? weapon.damage)
        : spark
          ? 14
          : glove
            ? 24
            : 12
      : 1
    if (hero.survival) {
      hero.wounds += loss
      absorb(hero, loss)
    } else hero.hp = Math.max(0, hero.hp - loss)
    // A bullet hit must not confer melee invulnerability for the next burst.
    // Keep dodge immunity, but do not stunlock someone returning fire.
    if (weapon && hero.hp) {
      flash(n, me, true)
      return 'hit'
    }
    hero.guard = sparring ? 0.35 : 0.75
    rest = 5
    chain = 0
    queued = null
    const a = act(hero, hero.hp ? 'hurt' : 'down', hero.hp ? (sparring ? 0.24 : 0.38) : 2.65)
    a.dir = bearing(n, me)
    if (!remote) attend(n, 3.2)
    flash(n, me, true, false, low)
    return hero.hp ? 'hit' : 'down'
  }

  function begin(me, key, steer) {
    if (key === 'KeyC' || key === 'roll') {
      if (hero.dodge > 0) return
      const forward = key === 'roll'
      const a = act(hero, 'dodge', forward ? 0.48 : 0.38, steer || 1)
      if (forward) a.move = 'roll'
      a.dir = me.yaw + (forward ? 0 : steer ? (steer * pi) / 2 : pi)
      hero.dodge = 0.79
      hero.guard = 0.4
      sound('swish')
      return
    }
    const greet = key === 'KeyR'
    const range = key === 'KeyK' || key === 'sweep' ? 2.25 : 1.92
    // Prioritise a nearby player in front, even when a pedestrian passes by.
    const opponent = !greet && !hero.survival && pick(me, range, opponents?.() || [])
    const talking =
      greet &&
      speaker?.spot &&
      !speaker.action &&
      distance(me, speaker) <= 3.8 &&
      abs(turn(bearing(me, speaker), me.yaw)) < 1.41 &&
      audible(me, speaker)
    const n = talking ? speaker : opponent || pick(me, greet ? 3.8 : range, npcs, greet)
    let glance = 0
    if (n) {
      const facing = bearing(me, n)
      const angle = turn(facing, me.yaw)
      // A seated neighbour is already visible beside the player. Keep the
      // camera in the aisle instead of swinging it into a bunk or bookcase.
      if (greet && n.spot?.seat && distance(me, n) < 2.5 && abs(angle) > 0.43) glance = angle
      else me.yaw = facing
      attend(n, greet ? 2.65 : 2.4)
    }
    if (greet) {
      act(hero, 'wave', 1.32).glance = glance
      if (n && n.hp === maxHP) {
        if (!n.spot?.seat) n.yaw = bearing(n, me)
        const wave = act(n, 'wave', n.spot ? 3.35 : 2.27)
        if (n.spot) {
          wave.line = replyTo(n.spot)
          wave.keepView = !!glance
          linger = wave.seconds
        }
        sound('hi')
      }
    } else {
      const follow = clock - hero.lastSwing < 0.76 && hero.form < 3
      hero.form = hero.survival
        ? 0
        : key === 'sweep'
          ? 5
          : key === 'KeyK'
            ? 4
            : follow
              ? hero.form + 1
              : 1
      hero.lastSwing = clock
      const strike = streetStrike(hero.form)
      hero.hand = strike?.side ?? -hero.hand
      const a = act(hero, 'punch', strike?.seconds ?? 0.435, hero.hand)
      if (strike) Object.assign(a, strike)
      a.target = n
      a.dir = me.yaw
      a.lunge = n ? clamp(distance(me, n) - (a.kick ? 1.16 : 1.01), -0.32, 0.82) : 0
      sound('swish')
    }
  }
  function player(me, dt, held, steer, blocking) {
    let a = hero.action
    if (a?.kind === 'block' && (!blocking || queued || held)) a = hero.action = null
    if (a?.kind === 'wave' && (queued || blocking)) a = hero.action = null
    if (!a && (queued || held)) {
      begin(me, queued || 'KeyF', steer)
      queued = null
      a = hero.action
    }
    hero.dx = hero.dz = 0
    if (!a && blocking) a = act(hero, 'block', 1)
    if (a?.kind === 'block') {
      me.yaw += steer * dt * 3.65
      return
    }
    if (!a) return
    const t = a.progress
    tick(a, dt)
    let meters = 0
    if (a.kind === 'punch') {
      meters = a.lunge * (min(a.progress / contactTime, 1) - min(t / contactTime, 1))
    } else if (a.kind === 'dodge') meters = (a.move ? 1 : 0.71) * (cos(pi * t) - cos(pi * a.progress))
    else if (a.kind === 'hurt' || a.kind === 'down')
      meters = 0.29 * (min(a.progress * 4, 1) - min(t * 4, 1))
    if (meters) {
      hero.dx = sin(a.dir) * meters
      hero.dz = cos(a.dir) * meters
    }
    if (a.progress === 1) {
      if (a.kind === 'down') {
        if (hero.survival) return
        hero.hp = maxHP
        hero.guard = 1
      }
      hero.action = null
    }
  }
  function leave(n) {
    const d = hypot(n.homeX - n.x, n.homeZ - n.z)
    if (d < 0.06) {
      n.action = null
      patrol(n)
    } else act(n, 'return', min(6, d / 1.5 + 1))
  }
  // Give way across the player's path, without interrupting navigation or
  // moving someone on the other side of a wall. Keep the original route
  // anchor until the player has left enough room to rejoin it.
  function giveWay(n, me) {
    const dx = n.x - me.x,
      dz = n.z - me.z
    if (abs(n.y - me.y) > 0.52) return
    const h = me.yaw - (me.car ? me.slip : 0) + (me.speed < 0 ? pi : 0)
    const ahead = dx * sin(h) + dz * cos(h)
    const across = dx * cos(h) - dz * sin(h)
    const approaching = me.car
      ? ahead > -2.64 && ahead < 2.64 + abs(me.speed) * 0.12 && abs(across) < 1.48 + abs(me.slip)
      : abs(me.speed) > 0.2 && ahead >= 0 && ahead < 1.06 + abs(me.speed) * 0.22 && abs(across) < 0.83
    const walkingIntoPlayer =
      n.v && dx * dx + dz * dz < 1.35 && dx * sin(n.yaw) + dz * cos(n.yaw) < -0.38
    if ((!approaching && !walkingIntoPlayer) || !clear(me, n)) return
    const dir = approaching ? h + ((across < 0 ? -1 : 1) * pi) / 2 : bearing(me, n) + pi / 2
    n.yaw = dir
    act(n, 'aside', me.car ? max(0.2, (2.12 + abs(me.slip) - abs(across)) / 4.25) : 0.34)
  }
  function respond(n, me, dt) {
    const a = n.action
    const d = distance(n, me)
    if (d > (me.car ? 30 : 15)) {
      restore(n)
      return
    }
    const t = a.progress
    tick(a, dt)
    n.speed = 0
    if (n.spot?.seat) {
      if (a.progress === 1) {
        if (a.kind === 'down') n.hp = maxHP
        leave(n)
      }
      return
    }
    switch (a.kind) {
      case 'aside':
        n.speed = me.car ? 4.25 : 3.36
        if (!move(n, n.yaw, n.speed * dt) || a.progress === 1) act(n, 'wait', 0.82)
        return
      case 'wave':
        n.yaw = bearing(n, me)
        // Make space for raised arms if the player is still at the spot
        // where a walker has just stood up.
        if (d < 1.15 && move(n, n.yaw, -min(1.15 - d, dt * 1.72))) n.speed = -1.72
        break
      case 'hurt':
      case 'down':
        move(n, n.yaw, -0.21 * (min(1, a.progress * 4) - min(1, t * 4)))
        if (a.progress < 1) return
        if (a.kind === 'down') n.hp = maxHP
        else if (n.bold && d < 4.8 && !me.riding) {
          act(n, 'approach', 1.65)
          return
        } else if (!n.bold) {
          n.yaw += pi
          act(n, 'flee', 1.24)
          return
        }
        break
      case 'approach':
        if (d > 5 || !clear(n, me)) break
        n.yaw = bearing(n, me)
        if (d <= 1.1) {
          act(n, 'warn', 0.68)
          return
        }
        n.speed = 2.5
        if (!move(n, n.yaw, n.speed * dt)) break
        if (a.progress < 1) return
        break
      case 'warn':
        if (a.progress < 0.6) n.yaw = bearing(n, me)
        if (a.progress === 1) {
          act(n, 'counter', 0.5, -1)
          sound('swish')
        }
        return
      case 'counter':
        if (contact(a)) retaliate(me, n)
        if (a.progress === 1) act(n, 'wait', 0.94)
        return
      case 'startled':
        if (a.progress === 1) {
          n.yaw += pi
          act(n, 'flee', 0.64)
        }
        return
      case 'flee':
        n.speed = 3.7
        if (!move(n, n.yaw, n.speed * dt)) act(n, 'wait', 1.1)
        else if (a.progress === 1) act(n, 'wait', 1.6)
        return
      case 'return': {
        n.yaw = atan2(n.homeX - n.x, n.homeZ - n.z)
        const remain = hypot(n.homeX - n.x, n.homeZ - n.z)
        n.speed = 1.52
        const clearance = me.car ? 2.96 : clock < clearUntil ? 3.3 : 0.65
        const blocked = traffic?.()?.some(
          (c) => abs(n.y - c.y) < 0.54 && distance(n, c) < 2.96 && cos(turn(n.yaw, bearing(n, c))) > 0,
        )
        if (remain > 0.06 && (blocked || (d < clearance && cos(turn(n.yaw, bearing(n, me))) > 0))) {
          act(n, 'wait', 0.62)
          return
        }
        if (remain < 0.06) {
          n.action = null
          patrol(n)
        } else if (!move(n, n.yaw, min(remain, n.speed * dt)) || a.progress === 1) {
          act(n, 'wait', 0.65)
        }
        return
      }
    }
    if (a.progress === 1 || a.kind === 'approach') leave(n)
  }
  function step(dt, me, held, steer, blocking = false) {
    nearby(me)
    localBody = me
    peers = bodies?.() ?? []
    clock += dt
    linger -= dt
    rest -= dt
    chain -= dt
    hero.guard -= dt
    hero.dodge -= dt
    if (clock >= hero.feedbackUntil) hero.feedback = ''
    if (focus?.remote) focus = opponents?.()?.find((p) => p.remote === focus.remote)
    if (!hero.survival && rest <= 0 && hero.action?.kind !== 'down') hero.hp = maxHP
    if (linger <= 0 || (focus && distance(focus, me) > 6)) focus = null
    if (impact && clock - impact.time > 0.27) impact = null
    for (const n of npcs) {
      if (n.recover > 0 && (n.recover -= dt) <= 0) n.hp = maxHP
      if (!n.action && n.v) {
        const prevT = n.t,
          prevX = n.x,
          prevZ = n.z
        n.t = (n.t + dt * n.v) % ((n.length + n.pause) * 2)
        patrol(n)
        n.y = ground(n)
        if (blockedByPerson({ x: prevX, z: prevZ, y: n.y }, n.x, n.z, n)) {
          n.t = prevT
          patrol(n)
          n.speed = 0
          n.y = ground(n)
          // If two walkers meet head-on, turn one back along the same
          // checked path instead of leaving both frozen at the crossing.
          if (n.spot && (n.blockedFor += dt) > 0.7 + n.spot.phase) {
            const leg = n.length + n.pause
            n.t = (leg * 2 - n.pause - n.t + 2 * leg) % (2 * leg)
            n.blockedFor = 0
          }
        } else n.blockedFor = 0
      }
      const range = me.car ? 3 + abs(me.speed) * 0.48 : 6
      if (!n.spot?.seat && !n.action && abs(me.x - n.x) < range && abs(me.z - n.z) < range) {
        n.y = ground(n)
        if (dt > 0) {
          // A waiting friend sees the same clear space by the doors as the driver.
          if (!me.car)
            for (const car of traffic?.() || []) {
              giveWay(n, car)
              if (n.action) break
            }
          if (!n.action) giveWay(n, me)
        }
      }
      n.phase += n.speed * dt * 3.85
    }
    if (!me.riding) player(me, dt, held, steer, blocking && !hero.survival)
    return hero
  }
  // Only commit contact after the host has resolved movement against walls.
  function resolve(dt, me, autoCamera) {
    const a = hero.action
    if (a?.kind === 'punch' && contact(a, hero.survival && ranged?.())) {
      hit(me, a.target, a)
      punch?.(a.target?.remote)
    }
    for (const n of npcs) {
      if (n.action) respond(n, me, dt)
    }
    // When standing face to face in a narrow field of view, our own
    // backpack can completely hide the other player. Ease out to the side.
    const framed =
      focus ||
      (!me.riding &&
        !hero.survival &&
        abs(me.speed) < 0.2 &&
        opponents?.()?.find(
          (n) =>
            n.hp && distance(me, n) < 2.2 && abs(turn(bearing(me, n), me.yaw)) < 0.43 && clear(me, n),
        ))
    const framing =
      autoCamera &&
      abs(me.speed) < 1 &&
      framed &&
      !framed.action?.keepView &&
      abs(turn(bearing(me, framed), me.yaw)) < 1.32 &&
      !me.riding
    // Hold the stance between punches or while a counter is being signalled.
    const poised =
      a?.kind === 'punch' ||
      (!a && focus?.hp > 0 && focus.hp < maxHP && linger > 1.4 && abs(me.speed) < 0.2)
    hero.ready = lerp(hero.ready, poised ? 1 : 0, 1 - Math.exp(-17 * dt))
    if (hero.ready < 0.001) hero.ready = 0
    hero.close = lerp(
      hero.close,
      framing ? clamp((4.6 - distance(me, framed)) / 2.3, 0, 1) : 0,
      1 - Math.exp(-6.8 * dt),
    )
  }
  function audible(a, b) {
    return clear(a, b, undefined, true)
  }
  function draw(me) {
    nearby(me)
    let chat
    if (me.riding || hero.survival || hero.action || focus || hero.hp < maxHP) chats.interrupt(clock)
    else
      chat = chats.hear(
        clock,
        npcs,
        (n) => {
          const d = distance(me, n)
          if (n.action || d > 8 || abs(turn(bearing(me, n), me.yaw)) > 1.41 || !audible(me, n))
            return Infinity
          return d
        },
        audible,
      )
    speaker = chat?.speaker
    for (const n of npcs) {
      n.p.visible = (n.x - me.x) ** 2 + (n.z - me.z) ** 2 < 67 * 67
      if (!n.p.visible) continue
      n.y = ground(n)
      const metres = distance(me, n)
      n.setDistance(metres)
      n.p.position.set(n.x, n.y, n.z)
      n.p.rotation.y = n.yaw
      animatePerson(n, n.phase, n.speed, n.action, clock + n.t)
      if (n.spot) dailyPose(n, clock, me, metres, chat?.speaker === n)
    }
    let target = null
    if (!me.riding) {
      if (
        focus &&
        distance(me, focus) < 5.2 &&
        abs(turn(bearing(me, focus), me.yaw)) < 1.35 &&
        clear(me, focus, undefined, true)
      )
        target = focus
      else target = pick(me, 3.8, npcs, true)
    }
    return {
      hero,
      chat,
      target: target?.remote ? null : target,
      clock,
      impact,
      combo: chain > 0 ? combo : 0,
      greeting:
        target?.action?.line ??
        (target &&
          (target.level
            ? '楼梯在两边，都能上楼！'
            : target.name === '阿杰'
              ? '走，一起去三饭！'
              : greetings[target.style - 1])),
    }
  }
  return {
    hero,
    setSurvival(on, night = false) {
      hero.survival = on
      hero.form = 0
      hero.wounds = 0
      hero.armor = 0
      life.clear()
      npcs = on ? [] : locals
      if (on) {
        hero.hp = hero.maxHp = roundHealth(night)
        for (const n of locals) n.p.visible = false
      }
    },
    receive(me, [x, z, yaw, , ride, level = 0], gear, form, angles, past) {
      if (ride || (me.riding && !hero.survival)) return
      const source = { x, z, yaw, level, y: floorAt(x, z, level) }
      if (hero.survival && isRanged(gear) && angles) {
        source.yaw = angles[0]
        const target = past ?? me
        if (gun(gear)) {
          const d = distance(source, target)
          const y = source.y + 1.21 + Math.tan(angles[1]) * d
          const loss = bulletImpact(gear, d, turn(bearing(source, target), source.yaw), y - target.y)
          if (!loss) return
          return retaliate(me, source, true, gear, form, target, loss, y)
        }
        if (!verticalHit(source, target, angles[1], gear)) return
        // Change only the intersection test. Reactions and knockback happen
        // at the current position and a miss never gets a second chance.
        return retaliate(me, source, true, gear, form, target)
      }
      if (hero.survival && gun(gear)) return
      return retaliate(me, source, true, gear, form)
    },
    confirmed(me, id, result) {
      if (hero.survival || me.riding) return
      const n = opponents?.()?.find((p) => p.remote === id)
      if (result === 'block') {
        chain = 0
        feedback('对方格挡')
      } else {
        countHit(id)
        feedback(result === 'down' ? '击倒' : combo === 1 ? '命中' : combo + ' 连击')
      }
      if (n && distance(me, n) <= 2.5 && clear(me, n)) {
        alertBystanders(n, true)
        attend(n, result === 'down' ? 2.65 : 1.8)
        flash(me, n, false, result === 'block')
      }
    },
    step,
    resolve,
    reset,
    draw,
    runOver,
    blocked(me, x, z) {
      return blockedByPerson(me, x, z)
    },
    get locked() {
      return !!(queued || hero.action)
    },
    invite(me) {
      const n = pick(me, 2)
      if (n) attend(n, Infinity)
    },
    input(key, keys = {}) {
      const a = hero.action
      if (a && (a.kind === 'down' || a.kind === 'hurt' || a.kind === 'dodge')) return
      if (key === 'KeyC' && hero.dodge > 0) return
      if (!hero.survival) {
        if (key === 'KeyK' && (keys.KeyS || keys.ArrowDown)) key = 'sweep'
        if (key === 'KeyC' && (keys.KeyW || keys.ArrowUp)) key = 'roll'
      }
      queued = key
    },
    release() {
      queued = null
      if (hero.action?.kind === 'block') hero.action = null
    },
  }
}
