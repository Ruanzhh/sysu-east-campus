// NPCs remain local. Remote punches use the same defensive checks.
import { abs, atan2, clamp, cos, hypot, lerp, min, max, pi, sin } from './engine.js'
import { tunnelWorld } from './tunnel.js'
import { animatePerson, contactTime } from './people.js'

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
function contact(action) {
  if (action.contact || action.progress < contactTime) return false
  action.contact = true
  return true
}

export function createEncounters(npcs, { floorAt, roadHeight, collision, sound, punch }) {
  const locals = npcs
  const hero = {}
  let queued, focus, linger, combo, chain, rest, clock, impact
  function ground(n, x = n.x, z = n.z) {
    return n.level ? floorAt(x, z, n.level) : roadHeight(x, z, false)
  }
  function patrol(n) {
    const [a, b, u, w, q] = n.a
    const f = n.t > n.length ? 2 - n.t / n.length : n.t / n.length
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
    if (n.t > n.length) n.yaw += pi
    n.homeX = n.x
    n.homeZ = n.z
    n.speed = n.v
  }
  function restore(n) {
    n.hp = maxHP
    n.action = null
    n.recover = 0
    patrol(n)
    n.y = ground(n)
  }
  for (const [i, n] of npcs.entries()) {
    n.name ??= names[i % names.length]
    n.bold = n.style === 2 || n.style === 4 || n.style === 5
    n.length = hypot(n.a[2], n.a[3]) || 1
    n.heading = n.yaw ?? atan2(n.a[2], n.a[3])
    n.t %= 2 * n.length
    n.phase = n.t * 4
  }
  function reset(keepPeople = false) {
    queued = focus = impact = null
    clock = rest = combo = chain = linger = 0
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
    })
    for (const n of npcs) {
      if (!keepPeople) restore(n)
      else if (['warn', 'approach', 'counter', 'wave'].includes(n.action?.kind)) leave(n)
    }
  }
  reset()

  // Check the floor and the space between the two actors. Tests on screen
  // position alone would allow hits through walls or on a different storey.
  function clear(a, b) {
    if (abs(a.y - b.y) > 0.54) return false
    const samples = Math.ceil(distance(a, b) / 0.31)
    for (let i = 1; i <= samples; i++)
      if (
        collision(
          lerp(a.x, b.x, i / samples),
          lerp(a.z, b.z, i / samples),
          0,
          -0.34,
          b.level || a.level || 0,
        )
      )
        return false
    return true
  }
  function pick(me, range) {
    let closest = null,
      score = Infinity
    for (const n of npcs) {
      if (n.action?.kind === 'down' || abs(me.x - n.x) > range || abs(me.z - n.z) > range) continue
      const d = distance(me, n)
      if (d > range) continue
      const angle = abs(turn(bearing(me, n), me.yaw))
      const cost = d + 0.65 * angle
      if (angle < 1.15 && cost < score && clear(me, n)) {
        closest = n
        score = cost
      }
    }
    return closest
  }
  function move(n, h, meters) {
    const x = n.x + sin(h) * meters,
      z = n.z + cos(h) * meters
    const y = ground(n, x, z)
    if (abs(y - n.y) > 0.18 || collision(x, z, 0, -0.19, n.level || 0)) return false
    n.x = x
    n.z = z
    n.y = y
    return true
  }
  function attend(n, seconds) {
    focus = n
    linger = seconds
  }
  function flash(a, b, received) {
    impact = { x: lerp(a.x, b.x, 0.8), y: b.y + 1.26, z: lerp(a.z, b.z, 0.8), time: clock, received }
    sound('hit')
  }
  function hit(me, n) {
    if (
      !n ||
      n.action?.kind === 'down' ||
      distance(me, n) > 1.32 ||
      abs(turn(bearing(me, n), me.yaw)) > 1.02 ||
      !clear(me, n)
    )
      return
    combo = chain > 0 && focus === n ? min(combo + 1, 3) : 1
    chain = 1.02
    n.hp--
    n.recover = 6
    n.yaw = bearing(n, me)
    act(n, n.hp ? 'hurt' : 'down', n.hp ? 0.34 : 3.9, hero.hand)
    attend(n, n.hp ? 3.3 : 4.3)
    flash(me, n, false)
    for (const other of npcs) {
      if (other.action || other === n || distance(n, other) > 5.4 || !clear(n, other)) continue
      other.yaw = bearing(other, n)
      act(other, 'startled', 0.48)
    }
  }
  function retaliate(me, n, remote = false, gear = 'hand') {
    const spark = hero.survival && gear === 'spark'
    const glove = hero.survival && gear === 'glove'
    const range = spark ? 26 : glove ? 2.5 : 1.42
    const cone = spark ? Math.atan2(0.85, distance(me, n)) + 0.045 : 1.1
    if (
      hero.guard > 0 ||
      hero.action?.kind === 'down' ||
      distance(me, n) > range ||
      abs(turn(bearing(n, me), n.yaw)) > cone ||
      !clear(n, me)
    )
      return
    const loss = hero.survival ? (spark ? 14 : glove ? 24 : 12) : 1
    hero.hp = Math.max(0, hero.hp - loss)
    if (hero.survival) hero.wounds += loss
    hero.guard = 0.75
    rest = 5
    chain = 0
    queued = null
    const a = act(hero, hero.hp ? 'hurt' : 'down', hero.hp ? 0.38 : 2.65)
    a.dir = bearing(n, me)
    if (!remote) attend(n, 3.2)
    flash(n, me, true)
    return true
  }

  function begin(me, key, steer) {
    if (key === 'KeyC') {
      if (hero.dodge > 0) return
      const a = act(hero, 'dodge', 0.38, steer || 1)
      a.dir = me.yaw + (steer ? (steer * pi) / 2 : pi)
      hero.dodge = 0.79
      hero.guard = 0.4
      sound('swish')
      return
    }
    const greet = key === 'KeyR'
    const n = pick(me, greet ? 3.8 : 1.92)
    if (n) {
      me.yaw = bearing(me, n)
      if (n !== focus) chain = 0
      attend(n, greet ? 2.65 : 2.4)
    }
    if (greet) {
      act(hero, 'wave', 1.32)
      if (n && n.hp === maxHP) {
        n.yaw = bearing(n, me)
        act(n, 'wave', 2.27)
        sound('hi')
      }
    } else {
      // The third quick attack is a kick. Weapons keep their original swing.
      hero.form = hero.survival ? 0 : clock - hero.lastSwing < 0.76 ? (hero.form % 3) + 1 : 1
      hero.lastSwing = clock
      hero.hand = hero.form ? (hero.form === 2 ? 1 : -1) : -hero.hand
      const a = act(hero, 'punch', 0.435, hero.hand)
      a.kick = hero.form === 3
      a.target = n
      a.dir = me.yaw
      a.lunge = n ? clamp(distance(me, n) - 1.01, -0.32, 0.8) : 0
      sound('swish')
    }
  }
  function player(me, dt, held, steer) {
    let a = hero.action
    if (a?.kind === 'wave' && queued) a = hero.action = null
    if (!a && (queued || held)) {
      begin(me, queued || 'KeyF', steer)
      queued = null
      a = hero.action
    }
    hero.dx = hero.dz = 0
    if (!a) return
    const t = a.progress
    tick(a, dt)
    let meters = 0
    if (a.kind === 'punch') {
      meters = a.lunge * (min(a.progress / contactTime, 1) - min(t / contactTime, 1))
    } else if (a.kind === 'dodge') meters = 0.71 * (cos(pi * t) - cos(pi * a.progress))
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
      ? ahead > -2.64 && ahead < 2.64 + abs(me.speed) * 0.48 && abs(across) < 1.48 + abs(me.slip)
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
        if (d < (me.car ? 2.96 : 0.65) && remain > 0.06 && cos(turn(n.yaw, bearing(n, me))) > 0) {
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
  function step(dt, me, held, steer) {
    clock += dt
    linger -= dt
    rest -= dt
    chain -= dt
    hero.guard -= dt
    hero.dodge -= dt
    if (!hero.survival && rest <= 0 && hero.action?.kind !== 'down') hero.hp = maxHP
    if (linger <= 0 || (focus && distance(focus, me) > 6)) focus = null
    if (impact && clock - impact.time > 0.27) impact = null
    for (const n of npcs) {
      if (n.recover > 0 && (n.recover -= dt) <= 0) n.hp = maxHP
      if (!n.action && n.v) {
        n.t = (n.t + dt * n.v) % (n.length * 2)
        patrol(n)
      }
      const range = me.car ? 3 + abs(me.speed) * 0.48 : 6
      if (!n.action && abs(me.x - n.x) < range && abs(me.z - n.z) < range) {
        n.y = ground(n)
        if (dt > 0) giveWay(n, me)
      }
      n.phase += n.speed * dt * 3.85
    }
    if (!me.riding) player(me, dt, held, steer)
    return hero
  }
  // Only commit contact after the host has resolved movement against walls.
  function resolve(dt, me, autoCamera) {
    const a = hero.action
    if (a?.kind === 'punch' && contact(a)) {
      hit(me, a.target)
      punch?.()
    }
    for (const n of npcs) {
      if (n.action) respond(n, me, dt)
    }
    const framing =
      autoCamera &&
      abs(me.speed) < 1 &&
      focus &&
      abs(turn(bearing(me, focus), me.yaw)) < 1.32 &&
      !me.riding
    // Hold the stance between punches or while a counter is being signalled.
    const poised =
      a?.kind === 'punch' ||
      (!a && focus?.hp > 0 && focus.hp < maxHP && linger > 1.4 && abs(me.speed) < 0.2)
    hero.ready = lerp(hero.ready, poised ? 1 : 0, 1 - Math.exp(-17 * dt))
    if (hero.ready < 0.001) hero.ready = 0
    hero.close = lerp(
      hero.close,
      framing ? clamp((4.6 - distance(me, focus)) / 2.3, 0, 1) : 0,
      1 - Math.exp(-6.8 * dt),
    )
  }
  function draw(me) {
    for (const n of npcs) {
      n.p.visible = (n.x - me.x) ** 2 + (n.z - me.z) ** 2 < 67 * 67
      if (!n.p.visible) continue
      n.y = ground(n)
      n.p.position.set(n.x, n.y, n.z)
      n.p.rotation.y = n.yaw
      animatePerson(n, n.phase, n.speed, n.action, clock + n.t)
    }
    let target = null
    if (!me.riding) {
      if (
        focus &&
        distance(me, focus) < 5.2 &&
        abs(turn(bearing(me, focus), me.yaw)) < 1.35 &&
        clear(me, focus)
      )
        target = focus
      else target = pick(me, 3.8)
    }
    return {
      hero,
      target,
      clock,
      impact,
      combo: chain > 0 ? combo : 0,
      greeting:
        target &&
        (target.level
          ? '楼梯在两边，都能上楼！'
          : target.name === '阿杰'
            ? '走，一起去三饭！'
            : greetings[target.style - 1]),
    }
  }
  return {
    hero,
    setSurvival(on) {
      hero.survival = on
      hero.form = 0
      hero.wounds = 0
      npcs = on ? [] : locals
      if (on) {
        hero.hp = 100
        for (const n of locals) n.p.visible = false
      }
    },
    receive(me, [x, z, yaw, , ride, level = 0], gear) {
      if (!ride && (!me.riding || hero.survival))
        return retaliate(me, { x, z, yaw, level, y: floorAt(x, z, level) }, true, gear)
    },
    step,
    resolve,
    reset,
    draw,
    blocked(me, x, z) {
      for (const n of npcs) {
        const r2 = (x - n.x) ** 2 + (z - n.z) ** 2
        if (
          r2 < 0.61 ** 2 &&
          n.action?.kind !== 'down' &&
          abs(me.y - n.y) < 0.54 &&
          r2 < (me.x - n.x) ** 2 + (me.z - n.z) ** 2 - 1e-7
        )
          return true
      }
      return false
    },
    get locked() {
      return !!(queued || hero.action)
    },
    invite(me) {
      const n = pick(me, 2)
      if (n) attend(n, Infinity)
    },
    input(key) {
      const a = hero.action
      if (a && (a.kind === 'down' || a.kind === 'hurt' || a.kind === 'dodge')) return
      if (key === 'KeyC' && hero.dodge > 0) return
      if (!a || a.kind === 'wave' || a.kind === 'punch') queued = key
    },
    release() {
      queued = null
    },
  }
}
