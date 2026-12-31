import { routeFor as nightRoute } from './nightRules.js'
import { buildingTest } from '../test/indoorWalk.js'
import { places as dailyPlaces } from './campusLife.js'
import { escapePath } from './nightPath.js'
import { supplies } from './supplies.js'
import { routeForBattle, landingPoint, stationRadius } from './battleRules.js'
import { trajectory, behindCover } from './ordnance.js'
import { wingDoor } from './thirdRooms.js'
import { companions } from './companions.js'
import { validPose } from './room-motion.js'
import { shotHistory, rewindDelay } from './shotHistory.js'
import { tunnelLocal } from './tunnel.js'
import { bridgePath, streetPath } from './bridge.js'
import { dormWalks } from './livingStreets.js'
import { frame as localFrame, stairs3, porches } from './diningPlan.js'
import {
  wings,
  links,
  courtPath,
  hall,
  depth,
  river,
  roomNumber,
  storeys,
  annex,
  riser,
} from './xiaoyuanPlan.js'
function runScenarios() {
  {
    const original = { yaw, riding, keys, v, ...controls }
    for (const bikeMode of [true, false]) {
      riding = bikeMode
      const field = bikeMode ? 'bike' : 'walk'
      for (const key of ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight']) {
        keys = { [key]: true }
        v = yaw = 0
        controls[field] = 1
        drive(1 / 60)
        const turn = yaw
        yaw = 0
        controls[field] = 0.5
        drive(1 / 60)
        if (!turn || abs(yaw - turn / 2) > 1e-8) throw Error('转向灵敏度异常 ' + field + key)
      }
      controls[field] = original[field]
    }
    ;({ yaw, riding, keys, v } = original)
  }

  function scan() {
    const checkedSites = new Set()
    for (let seed = 1; seed <= 500; seed++) {
      for (const p of nightRoute(seed).slice(1)) {
        if (checkedSites.has(p.name)) continue
        checkedSites.add(p.name)
        const inside = p.level > 0
        if (
          !validPose([p.x, p.z, 0, 0, 0, p.level]) ||
          collision(p.x, p.z, 0, 0, p.level) ||
          (inside
            ? abs(floorAt(p.x, p.z, p.level) - p.level) > 0.02 || !inRoom(p.x, p.z, p.level)
            : isEntry(p.x, p.z))
        )
          throw Error('异闻录地点不可达 ' + p.name)
      }
    }
    if (checkedSites.size !== 15) throw Error('异闻录地点覆盖不足 ' + checkedSites.size)
    const visited = new Set()
    for (let seed = 1; seed < 350; seed++) {
      const plan = routeForBattle(seed)
      if (visited.has(plan.name)) continue
      visited.add(plan.name)
      for (const p of plan.stations) {
        const y = floorAt(p.x, p.z, 0)
        for (let dx = -stationRadius; dx <= stationRadius; dx += 0.5)
          for (let dz = -stationRadius; dz <= stationRadius; dz += 0.5) {
            if (dx * dx + dz * dz > stationRadius ** 2) continue
            const x = p.x + dx,
              z = p.z + dz
            if (
              collision(x, z, 0, 0, 0) ||
              isEntry(x, z) ||
              inRoom(x, z, 0) ||
              abs(floorAt(x, z, 0) - y) > 0.1
            )
              throw Error('争夺点阻塞 ' + [plan.name, p.place, x, z])
          }
      }
      for (const [i, p] of plan.sites.entries()) {
        for (let seat = 0; seat < 6; seat++) {
          const a = landingPoint(plan, i, seat)
          if (collision(a.x, a.z, 0, 0, 0) || abs(floorAt(a.x, a.z) - floorAt(p.x, p.z)) > 0.58)
            throw Error('空降点阻塞 ' + [plan.name, p.name, seat, a.x, a.z])
        }
      }
    }
    if (visited.size !== 7) throw Error('没有覆盖所有航线')
    for (const p of supplies)
      if (
        collision(p.x, p.z, 0, 0, p.level ?? 0) ||
        (p.floor ? Math.abs(floorAt(p.x, p.z, p.level) - p.level) > 0.02 : isEntry(p.x, p.z))
      )
        throw Error('物资点阻塞 ' + p.id)
    for (const p of poi) if (p.id !== 2 && collision(p.x, p.z)) throw Error('大逃杀出生点阻塞 ' + p.name)
    const errors = []
    let count = 0
    for (let { p, name } of roads)
      for (let i = 2; i < p.length; i += 2) {
        let a = p[i - 2],
          b = p[i - 1],
          dx = p[i] - a,
          dz = p[i + 1] - b,
          L = hypot(dx, dz) * 2
        let bad = []
        for (let k = 0; k < L; k++) {
          let u = a + (dx * k) / L,
            v = b + (dz * k) / L
          count++
          if (collision(U(u), W(v))) bad.push([Math.round(u), Math.round(v)])
        }
        if (bad.length)
          errors.push([
            name,
            bad[0],
            bad.at(-1),
            bad.length,
            blocks
              .filter((o) => {
                let [u, v] = bad[0],
                  a = U(u) - o.x,
                  b = W(v) - o.z
                return abs(a * o.c - b * o.s) < o.w + 2 && abs(a * o.s + b * o.c) < o.d + 2
              })
              .map((o) => [o.name, mu(o.x), mw(o.z)]),
          ])
      }
    return [roads.length, count, errors]
  }

  function follow(results) {
    const p = aim,
      way = pathToGoal()
    results?.push([p.name, way.length])
    for (const { x: X, z: Z } of way) {
      let count = 0
      while (hypot(X - x, Z - z) > 0.37 && count++ < 7000) {
        yaw = atan2(X - x, Z - z)
        keys = { KeyW: true }
        simulate(1 / 60)
      }
      if (count >= 7000) throw Error('blocked at ' + x + ' ' + z + ' going to ' + X + ' ' + Z)
    }
    if (p === aim) throw Error('no progress at ' + p.name)
  }
  function expectRoaming() {
    if (
      nav >= 0 ||
      race >= 0 ||
      aim ||
      marker.visible ||
      !$('mission').hidden ||
      !$('tag').hidden ||
      pathToGoal().length
    )
      throw Error('自由漫游时仍有路线或目标提示')
  }
  function tour() {
    const results = []
    expectRoaming()
    select(1)
    // A different landmark along the way counts without replacing our destination.
    x = poi[0].x
    z = poi[0].z
    check()
    if (aim !== poi[1] || !state.found.includes(0) || !marker.visible) throw Error('途经地标打断了导航')
    $('stopRoute').click()
    expectRoaming()
    home()
    for (const p of poi) {
      select(p.id)
      if (aim !== p || !marker.visible || $('mission').hidden) throw Error('导航未开启 ' + p.name)
      follow(results)
      expectRoaming()
    }
    if (state.found.length !== poi.length) throw Error('collection')
    home()
    $('race').click()
    for (let i = 0; i < route.length; i++) follow(results)
    if (!state.best || race >= 0) throw Error('race')
    expectRoaming()
    return [results, state]
  }
  function characterBounds(p) {
    // These scenarios skip rendering. Refresh bone transforms as WebGLRenderer
    // would before sampling the vertices of a SkinnedMesh.
    p.updateMatrixWorld(true)
    return new T.Box3().setFromObject(p, true)
  }
  function campusTest() {
    const jobs = {
      图书馆借还台: 'desk',
      一饭取餐: 'line',
      公教随堂: 'teach',
      兰园实验课: 'lab',
      草坪约球: 'talk',
      明德园舍友: 'roommate',
    }
    const expect = (ok, reason) => {
      if (!ok) throw Error('校园日常 · ' + reason)
    }
    const slots = npcs.filter((n) => n.reserve)
    const seen = new Set()
    let routes = 0
    for (const s of dailyPlaces) {
      expect(s.name && s.role && s.walk >= 0 && Number.isFinite(s.x + s.z + s.angle + s.level), s.job)
      if (!seen.has(s.look)) {
        // A missing hair part or an unavailable distant outfit can poison a
        // shared geometry, even if the first visible model renders correctly.
        seen.add(s.look)
        const rig = slots[0]
        rig.setCampus(s.look)
        for (const distance of [1, 22]) {
          rig.setDistance(distance)
          const { attributes } = rig.p.children.find((o) => o.isSkinnedMesh).geometry
          expect(attributes.position.array.every(Number.isFinite), s.look + ' 号人物模型')
        }
      }
      const [a, b, u, w] = s.a
      const steps = Math.max(1, Math.ceil(s.walk / 0.55))
      if (s.walk) routes++
      for (let k = 0; k <= steps; k++) {
        const x = a + (u * k) / steps,
          z = b + (w * k) / steps
        if (s.level) expect(abs(floorAt(x, z, s.level, false) - s.level) < 0.84, '楼层 ' + [s.job, x, z])
        if (!s.seat)
          expect(!collision(x, z, 0, -0.27, s.level, undefined, false), '站位 ' + [s.job, x, z])
      }
    }
    for (const [name, job] of Object.entries(jobs)) {
      angleIndex = visits.findIndex((v) => v[0] === name)
      expect(angleIndex >= 0, name + ' 取景点')
      visit()
      simulate(0)
      const here = () => street.draw(playerHere())
      const { target } = here()
      expect(!riding && !collision(x, z) && target?.spot?.job === job, name + ' 就近招呼')
      const active = slots.filter((n) => n.p.visible)
      expect(
        active.length > 1 && active.every((n) => n.spot && n.campus === n.spot.look),
        name + ' 服装复用',
      )
      if (job === 'lab' || job === 'teach' || job === 'roommate') {
        const students = active.filter((n) => ['record', 'note', 'roommate'].includes(n.spot.job))
        expect(
          new Set(students.map((n) => n.campus)).size >= (job === 'roommate' ? 2 : 4),
          name + ' 人物造型',
        )
        for (const a of students)
          for (const b of students)
            if (a !== b && hypot(a.x - b.x, a.z - b.z) < 3)
              expect(a.name !== b.name && a.campus !== b.campus, name + ' 同桌区分')
      }
      const approach = yaw
      const greet = () => {
        street.input('KeyR')
        advanceFrame(0.17)
        const state = here()
        expect(!state.chat && state.target === target && target.action?.kind === 'wave', name + ' 回应')
        if (job === 'roommate')
          expect(
            abs(yaw - approach) < 0.01 && state.hero.close < 0.01 && abs(walker.head.rotation.y) > 0.1,
            name + ' 侧身招呼时镜头留在过道',
          )
        return state.greeting
      }
      const first = greet()
      expect(first && greet() !== first, name + ' 重复招呼')
      if (target.spot.seat)
        expect(target.hips.position.y < 0.7 && target.yaw === target.spot.angle, name + ' 保持坐姿')
      advanceFrame(3.6)
      here()
      expect(!target.action, name + ' 恢复活动')
      angleIndex = visits.findIndex((v) => v[0] === name)
      visit()
      advanceFrame(3.9)
      const one = here().chat
      advanceFrame(2.95)
      const two = here().chat
      expect(one?.line && two?.line && one.speaker !== two.speaker, name + ' 现场对话')
      street.input('KeyR')
      advanceFrame(0.1)
      expect(!here().chat, name + ' 玩家可以打断对话')
    }
    street.setSurvival(true)
    expect(
      !street.draw(playerHere()).chat && slots.every((n) => !n.spot && !n.p.visible),
      '比赛回收居民',
    )
    street.setSurvival(false)
    home()
    return { places: dailyPlaces.length, routes, slots: slots.length, views: lifeViews.length }
  }
  function interactionTest() {
    const hero = street.hero
    const tap = (key) => {
      press(key)
      keys[key] = false
    }
    const choose = () => {
      angleIndex = visits.indexOf(meetups[0])
      visit()
      simulate(0)
    }
    const expect = (ok, why) => {
      if (!ok) throw Error('人物互动 · ' + why)
    }
    const rigOK = () =>
      walker.bones.every((b) =>
        [...b.position.toArray(), ...b.quaternion.toArray()].every(Number.isFinite),
      )
    choose()
    const heading = yaw
    for (const [code, side] of [
      ['KeyQ', 1],
      ['KeyE', -1],
    ]) {
      window.dispatchEvent(new KeyboardEvent('keydown', { code }))
      followHeading(yaw, 0.32)
      expect(abs(wrap(view - heading - (side * pi) / 2)) < 0.01, '左右绕行方向')
      followHeading(yaw, 1)
      expect(abs(wrap(view - heading - pi)) < 0.01 && yaw === heading, '按住停在正脸')
      window.dispatchEvent(new KeyboardEvent('keyup', { code }))
      followHeading(yaw, 0.2)
      expect(abs(wrap(view - heading - (side * pi) / 2)) < 0.01, '镜头原路返回')
      followHeading(yaw, 1)
      expect(abs(wrap(view - heading)) < 0.01 && !hero.action, '松开复位且不触发互动')
    }
    const me = playerHere()
    const attack = [me.x, me.z - 1, 0, 0, 0]
    expect(!street.receive(me, [me.x, me.z - 1, 3.14, 0, 0]), '背向不能命中')
    expect(!street.receive(me, [me.x, me.z - 4, 0, 0, 0]), '远处不能命中')
    expect(street.receive(me, attack) && hero.hp === 2, '好友近身命中')
    expect(!street.receive(me, attack) && hero.hp === 2, '受击保护')
    const target = npcs.find((n) => n.name === '小程')
    expect(
      target.action?.kind === 'startled' && npcs.every((n) => n.hp === 3),
      '玩家之间交手时附近路人避让且不受伤',
    )
    advanceFrame(3.1)
    expect(hypot(x - target.x, z - target.z) > 3, '倒地起身前路人留出空间')
    advanceFrame(2.7)
    expect(!target.action, '交手结束后路人回到原位')
    choose()
    const front = [me.x, me.z + 1.1, pi, 0, 0]
    press('KeyX')
    advanceFrame(0.2)
    expect(rigOK() && characterBounds(walker.p).max.y - me.y > 1.45, '格挡时上半身完整')
    expect(
      hero.action?.kind === 'block' && street.receive(me, front, 'hand', 4) === 'block' && hero.hp === 3,
      '正面格挡旋风腿',
    )
    expect(street.receive(me, front, 'hand', 5) === 'hit' && hero.hp === 2, '扫堂腿突破站防')
    advanceFrame(0.5)
    expect(
      hero.action?.kind === 'block' && street.receive(me, attack, 'hand', 1) === 'hit',
      '背后出拳不能格挡',
    )
    keys.KeyX = false
    choose()
    tap('KeyK')
    advanceFrame(0.29)
    expect(rigOK(), '旋风腿骨骼有限')
    expect(hero.action?.move === 'spin' && street.draw(playerHere()).combo === 1, '原地旋风腿')
    advanceFrame(0.6)
    press('KeyX')
    advanceFrame(0.8)
    expect(hero.hp === 3 && hero.feedback === '格挡成功', '防住路人还击')
    keys.KeyX = false
    advanceFrame(0.05)
    expect(!hero.action && walker.hips.rotation.y === 0, '松开格挡恢复漫游骨架')
    choose()
    press('KeyS')
    tap('KeyK')
    keys.KeyS = false
    advanceFrame(0.28)
    expect(rigOK(), '扫堂腿骨骼有限')
    expect(hero.action?.move === 'sweep' && street.draw(playerHere()).combo === 1, '下加踢腿')
    choose()
    yaw = pi
    const rollStart = z
    press('KeyW')
    tap('KeyC')
    keys.KeyW = false
    advanceFrame(0.18)
    expect(rigOK(), '前滚骨骼有限')
    expect(hero.action?.move === 'roll' && !street.receive(playerHere(), attack), '前滚无敌帧')
    advanceFrame(0.4)
    expect(!hero.action && rollStart - z > 1.9 && walker.hips.rotation.x === 0, '前滚后恢复步行')
    choose()
    street.setSurvival(true)
    street.draw(playerHere())
    expect(
      !npcs.some((n) => n.p.visible) && !street.blocked(me, npcs[0].x, npcs[0].z),
      '比赛移除路人及碰撞',
    )
    expect(street.receive(me, attack, 'glove') && hero.hp === 126, '拳套伤害')
    hero.guard = 0
    expect(street.receive(me, [me.x, me.z - 4, 0, 0, 0], 'spark') && hero.hp === 112, '流光球伤害')
    mount(true, true)
    hero.guard = 0
    expect(street.receive({ ...me, riding: true }, attack) && hero.hp === 100, '骑车仍会受击')
    mount(false, true)
    expect(hero.hp === 100, '换乘保留生命')
    hero.guard = 0
    hero.hp = hero.maxHp
    const attacker = [me.x, me.z - 4, 0, 0, 0]
    const beforeBurst = hero.wounds
    for (const hp of [127, 104, 81])
      expect(street.receive(me, attacker, 'rifle', 0, [0, 0]) && hero.hp === hp, '步枪连射独立判伤')
    expect(
      !street.receive(me, attacker, 'smg', 0, [0, 0], { ...me, guarded: true }) && hero.hp === 81,
      '闪避能挡住连射',
    )
    expect(
      !street.receive(me, attacker, 'dmr', 0, [0, 0], { ...me, y: me.y + 4 }) && hero.hp === 81,
      '不能穿楼层射击',
    )
    hero.wounds = beforeBurst
    hero.hp = hero.maxHp
    expect(!street.receive(me, [me.x, me.z - 121, 0, 0, 0], 'sniper'), '狙击枪射程上限')
    expect(!street.receive(me, [me.x, me.z - 4, 1, 0, 0], 'sniper'), '狙击枪偏离目标')
    const origin = { x: me.x, y: me.y, z: me.z - 4 }
    const lens = new T.PerspectiveCamera(65, 1, 0.08, 490)
    lens.position.set(me.x + 1, me.y + 3, me.z - 8)
    lens.lookAt(me.x + 1, me.y + 1, me.z)
    lens.updateMatrixWorld()
    const mouse = V(me.x, me.y + 1, me.z).project(lens)
    const aimShot = shotAngles(lens, mouse, origin, [me], 'sniper')
    const shooter = [me.x, me.z - 4, 1, 0, 0]
    expect(!street.receive(me, shooter, 'sniper', 0, [0, 0.9]), '高过头顶的子弹不能命中')
    expect(
      street.receive(me, shooter, 'sniper', 0, aimShot) && hero.hp === 85,
      '准星偏离人物朝向仍按鼠标指向命中',
    )
    // At 8 m/s the target has crossed more than two metres by the time the
    // confirmed shot arrives. Intersect the defender's own history only once.
    const trail = shotHistory()
    const delay = rewindDelay({ at: 800, age: 94, gear: 'sniper', aim: aimShot }, 880, 94)
    const moved = { ...me, x: me.x + 0.008 * delay }
    for (let ms = -40; ms <= delay; ms += 10)
      trail.record(1000 + ms, { ...me, x: me.x + 0.008 * ms }, false)
    const then = trail.pose(1000 + delay, delay)
    hero.guard = 0
    hero.hp = hero.maxHp
    const wounds = hero.wounds
    expect(!street.receive(moved, shooter, 'sniper', 0, aimShot), '横移后准星已偏离')
    expect(!street.receive(me, shooter, 'sniper', 0, aimShot, moved), '回溯脱靶不能重判当前位置')
    expect(
      !street.receive(moved, shooter, 'sniper', 0, aimShot, { ...then, guarded: true }),
      '回溯保留闪避',
    )
    expect(
      !street.receive(moved, shooter, 'sniper', 0, aimShot, { ...then, y: then.y + 3 }),
      '回溯不能跨层',
    )
    expect(
      street.receive(moved, shooter, 'sniper', 0, aimShot, then) &&
        hero.hp === 85 &&
        hero.wounds === wounds + 65 &&
        moved.x === me.x + 0.008 * delay,
      '回溯命中且不挪动角色',
    )
    // Identical endpoints and aim. Only the line of sight changes.
    for (const obstacle of ['slope', 'bank', 'wall', 'other-level']) {
      const slope = (x, z) => z * 0.22 + (obstacle === 'bank' && Math.abs(z - 5) < 1 ? 2 : 0)
      const target = { ...me, x: 0, z: 10, level: obstacle === 'other-level' ? 3 : 0, y: 2.2 }
      const lane = createEncounters([], {
        floorAt: slope,
        roadHeight: slope,
        collision: (x, z) => obstacle === 'wall' && Math.abs(z - 5) < 0.3,
        sound() {},
      })
      lane.setSurvival(true)
      lane.hero.guard = 0
      const hit = lane.receive(target, [0, 0, 0, 0, 0], 'rifle', 0, [0, Math.atan(0.22)])
      expect(!!hit === (obstacle === 'slope'), '坡道枪线与障碍 ' + obstacle)
    }
    for (const ranged of [false, true]) {
      let shots = 0
      const test = createEncounters([], {
        floorAt,
        roadHeight,
        collision,
        sound() {},
        ranged: () => ranged,
        punch: () => shots++,
      })
      test.setSurvival(true)
      test.input('KeyF')
      for (let i = 0; i < 25; i++) {
        test.step(1 / 60, me, false, 0)
        test.resolve(1 / 60, me, false)
        if (!i) expect(shots === Number(ranged), '枪械首帧发射，近战保留前摇')
      }
      expect(shots === 1, '同一出招只触发一次')
    }
    for (const kind of ['smg', 'rifle', 'pump', 'dmr', 'sniper']) {
      const previous = walker.rifle
      equipRifle(walker, kind)
      const model = walker.rifle
      expect(
        model.visible && model.userData.kind === kind && model.parent === walker.body,
        '持枪模型 ' + kind,
      )
      expect(!previous?.parent, '切枪收回上一把')
      equipRifle(walker, kind, 0, 0.5)
      expect(
        model.rotation.z < 0 && (kind === 'pump' || model.children[1].position.y < 0),
        '换弹动画 ' + kind,
      )
    }
    equipRifle(walker, 'hand')
    expect(!walker.rifle.visible, '徒手收枪')
    equipArmor(walker, true)
    expect(walker.vest.visible && walker.vest.parent === walker.body, '护甲跟随躯干')
    equipArmor(walker, false)
    expect(!walker.vest.visible, '破甲后恢复原有服装')
    equipThrowable(walker, 'frag')
    expect(walker.frag.visible && walker.frag.parent === walker.sides[1].fore, '手雷跟随前臂')
    equipThrowable(walker, 'smoke')
    expect(!walker.frag.visible && walker.smoke.visible, '切换手中投掷物')
    equipThrowable(walker, null)
    expect(!walker.smoke.visible, '取消投掷后收起模型')
    street.setSurvival(false)
    choose()
    // Exercise remote animation and map pins locally, without joining a room.
    const peers = companions({ bike, brake }, { roadHeight, floorAt, pitch })
    const peopleBefore = scene.children.length
    const guest = { id: 'guest', seat: 1, tick: 1, name: '访客', pose: [1, -87, 0, 2, 0] }
    peers.update([guest], 100)
    peers.draw(100, 1 / 60, [0, -90])
    const models = scene.children
      .slice(peopleBefore)
      .flatMap((group) => group.children.filter((m) => m.isSkinnedMesh))
    expect(
      models.length === 2 &&
        models.every((m) => m.skeleton !== walker.skeleton && m.skeleton !== rider.skeleton),
      '联机角色各用独立骨架',
    )
    peers.draw(101, 1 / 60, [0, -90], null, { obscured: () => true })
    expect(
      models.every((m) => !m.parent.visible) && $('names').firstChild.hidden,
      '烟幕同时遮住对手模型和名牌',
    )
    peers.draw(102, 1 / 60, [0, -90])
    expect(
      models.some((m) => m.parent.visible),
      '烟幕消散后角色恢复可见',
    )
    const ctx = document.createElement('canvas').getContext('2d')
    peers.mark(ctx, 1, true, [0, -90])
    const forbidden = {
      save() {
        throw Error('地图泄露对手位置')
      },
    }
    equipGloves(walker, true)
    expect(
      walker.gloves.every((g, i) => g.visible && g.parent === walker.sides[i].fore),
      '双手拳套跟随前臂',
    )
    equipGloves(walker, false)
    const beforeFx = scene.children.length
    for (const gear of ['hand', 'glove', 'spark', 'sniper']) attackFx([0, -90, 0], 0, gear)
    const effects = scene.children.slice(beforeFx)
    drawAttacks(performance.now() + 50)
    expect(effects.length === 4 && effects.every((e) => e.visible), '四种攻击特效可同时播放')
    drawAttacks(performance.now() + 500)
    expect(
      effects.every((e) => !e.visible),
      '特效按时回收',
    )
    peers.update([{ ...guest, playing: true, tick: 1.1 }], 120)
    for (const full of [true, false]) peers.mark(forbidden, 1, full, [0, -90])
    peers.update([{ ...guest, fight: { hp: 3 }, tick: 1.2 }], 140)
    let pins = 0
    const arc = ctx.arc.bind(ctx)
    ctx.arc = (...args) => {
      pins++
      arc(...args)
    }
    peers.mark(ctx, 1, true, [0, -90])
    expect(pins === 1, '自由交手仍能在地图上找到好友')
    peers.update([{ ...guest, tick: 2, pose: [1, -86, 0, 5, 1] }], 200)
    peers.draw(200, 1 / 60, [0, -90])
    peers.mark(ctx, 1, false, [0, -90])
    peers.update([], 300)
    expect(
      scene.children.length === peopleBefore + effects.length && !$('names').children.length,
      '好友离开时回收角色',
    )
    const observer = npcs.find((n) => n.name === '小乔')
    home()
    tap('KeyF')
    advanceFrame(0.3)
    expect(!hero.action && npcs.every((n) => n.hp === 3), '骑车不能出拳')
    tap('KeyV')
    tap('KeyF')
    advanceFrame(0.09)
    tap('KeyV')
    picker.querySelector('[data-ride="-1"]').click()
    advanceFrame(0.28)
    expect(riding && !hero.action && npcs.every((n) => n.hp === 3), '上车取消未命中的动作')
    choose()
    tap('KeyR')
    advanceFrame(0.55)
    expect(hero.action?.kind === 'wave' && target.action?.kind === 'wave' && target.hp === 3, '挥手回应')
    tap('KeyF')
    advanceFrame(0.11)
    expect(target.hp === 3, '蓄力期间不命中')
    advanceFrame(0.16)
    expect(
      target.hp === 2 && target.action?.kind === 'hurt' && observer.action?.kind === 'startled',
      '受击和旁观反应',
    )
    advanceFrame(0.55)
    expect(
      target.hp === 2 && target.action?.kind === 'warn' && observer.action?.kind === 'flee',
      '只扣一次体力并提示反击',
    )
    advanceFrame(0.74)
    expect(hero.hp === 2 && hero.action?.kind === 'hurt', 'NPC 近身还手')
    advanceFrame(5.3)
    expect(
      hero.hp === 3 && target.hp === 3 && observer.action === null && !target.action,
      '结束互动后体力和原路线恢复',
    )
    choose()
    tap('KeyF')
    advanceFrame(0.9)
    const before = z
    tap('KeyC')
    advanceFrame(0.8)
    expect(hero.hp === 3 && before - z > 1.35, '后撤避开反击')
    choose()
    const side = x
    keys.KeyA = true
    tap('KeyC')
    advanceFrame(0.19)
    const footY = characterBounds(walker.p).min.y - walker.p.position.y
    expect(footY > -0.01 && footY < 0.03, '侧移时脚底贴地 ' + footY)
    advanceFrame(0.19)
    keys.KeyA = false
    expect(x - side > 1.34, '向左闪避')
    tap('KeyC')
    advanceFrame(0.05)
    expect(!hero.action, '闪避有冷却时间')
    // Take counters from two nearby walkers. Switching opponents must not
    // heal the player, and a knockdown must not reset progress or mount up.
    choose()
    tap('KeyF')
    advanceFrame(1.98)
    tap('KeyF')
    advanceFrame(2.52)
    expect(hero.hp === 1, '连续承受两次反击')
    const friend = npcs.find((n) => n.name === '阿然')
    x = friend.x
    z = friend.z - 1.23
    yaw = 0
    const progress = state.found.join()
    tap('KeyF')
    advanceFrame(1.71)
    expect(hero.hp === 0 && hero.action?.kind === 'down', '主角体力用尽倒地')
    tap('KeyV')
    tap('KeyF')
    advanceFrame(0.21)
    expect(!riding && hero.action?.kind === 'down', '倒地期间不能换乘或出拳')
    advanceFrame(2.75)
    expect(!hero.action && hero.hp === 3 && state.found.join() === progress, '主角恢复且保留打卡记录')
    choose()
    const timid = npcs.find((n) => n.name === '小乔')
    x = timid.x
    z = timid.z - 1.17
    yaw = 0
    tap('KeyF')
    advanceFrame(0.65)
    expect(timid.hp === 2 && timid.action?.kind === 'flee', '非还手路人逃离')
    advanceFrame(4)
    expect(hero.hp === 3, '逃离的路人不反击')
    choose()
    tap('KeyF')
    showMap(true)
    showMap(false)
    advanceFrame(0.5)
    expect(!hero.action && target.hp === 3, '地图清空尚未开始的按键')
    for (const fps of [20, 60, 120]) {
      choose()
      press('KeyF')
      const sequence = new Set()
      for (let i = 0; i < Math.ceil(fps * 1.26); i++) {
        advanceFrame(1 / fps)
        if (hero.action?.kind === 'punch') {
          expect(rigOK(), '出拳骨骼有限 ' + fps)
          sequence.add(hero.action.kick ? 'kick' : hero.action.side)
        }
      }
      expect([...sequence].join(',') === '-1,1,kick', '左右拳接抬腿踢 ' + fps)
      keys.KeyF = false
      expect(
        target.hp === 0 && target.action?.kind === 'down' && street.draw(playerHere()).combo === 3,
        '连续三下倒地 ' + fps,
      )
      tap('KeyF')
      advanceFrame(0.52)
      expect(target.hp === 0, '倒地不重复扣体力')
      advanceFrame(4.4)
      expect(
        target.hp === 3 && !target.action && abs(target.z - target.homeZ) < 0.06,
        '起身回原地 ' + fps,
      )
      tap('KeyR')
      advanceFrame(0.51)
      expect(
        hypot(target.x - x, target.z - z) > 1.12 && target.action?.kind === 'wave',
        '起身后挥手留出间距',
      )
    }
    choose()
    yaw = pi
    tap('KeyF')
    advanceFrame(0.5)
    expect(target.hp === 3, '不能攻击背后的人')
    choose()
    z -= 2.5
    tap('KeyF')
    advanceFrame(0.5)
    expect(target.hp === 3, '远处挥空')
    choose()
    const wall = { x, z: z + 0.65, c: 1, s: 0, w: 2, d: 0.05, base: 0, h: 10 }
    const ground = { floorAt, collision, roadHeight }
    blocks.push(wall)
    try {
      const landing = trajectory([x, z, 0, 0, 0], 'frag', 1, ground)
      expect(landing.z < wall.z, '投掷物落在墙前')
      expect(behindCover(landing, [x, z + 2, 0, 0, 0], ground), '墙后不会受到爆炸伤害')
      tap('KeyF')
      advanceFrame(0.5)
      expect(target.hp === 3 && z < wall.z - 0.53, '不能穿墙命中')
      tap('KeyK')
      advanceFrame(0.7)
      expect(target.hp === 3 && !street.receive(playerHere(), front, 'hand', 5), '踢腿不能隔墙互伤')
    } finally {
      blocks.pop()
    }
    choose()
    const upper = npcs.find((n) => n.level === storey(1))
    x = upper.x
    z = upper.z - 1.04
    yaw = 0
    indoorY = storey(0)
    simulate(0)
    expect(floorAt(x, z) + 3 < upper.y && !collision(x, z), '上下层测试位置')
    expect(behindCover(upper, [x, z, 0, 0, 0, indoorY], ground), '四饭的手雷不会炸到楼下的三饭')
    tap('KeyF')
    advanceFrame(0.51)
    expect(upper.hp === 3, '不能隔层攻击四饭路人')
    expect(!street.receive(playerHere(), [x, z + 1, pi, 0, 0, storey(1)], 'hand', 4), '不能隔层踢中好友')
    choose()
    keys.KeyW = true
    let gap = Infinity
    for (let i = 0; i < 42; i++) {
      simulate(1 / 60)
      gap = min(gap, hypot(target.x - x, target.z - z))
    }
    keys.KeyW = false
    expect(gap > 0.58 && z > target.homeZ + 0.4, '路人主动让路 ' + gap)
    advanceFrame(3)
    expect(!target.action && abs(target.x - target.homeX) < 0.06, '让路后回归')
    choose()
    tap('KeyF')
    advanceFrame(0.22)
    home()
    expect(!hero.action && npcs.every((n) => n.hp === 3 && !n.action), '复位清理互动')
    return {
      actors: npcs.length,
      comboFPS: [20, 60, 120],
      gap: +gap.toFixed(2),
      footY: +footY.toFixed(4),
    }
  }
  function jumpTest() {
    function place(a, b, h, level) {
      home()
      x = a
      z = b
      yaw = view = h
      indoorY = level
      mount(false)
      simulate(0)
      if (collision(x, z)) throw Error('跳跃测试起点受阻 ' + [x, z, level])
    }
    function go(name) {
      home()
      angleIndex = visits.findIndex(([n]) => n === name)
      visit()
      simulate(0)
    }
    function leap(fps = 60, boost = false) {
      const initial = feetY()
      const from = { x, z }
      keys = { KeyW: true, ShiftLeft: boost }
      advanceFrame(0.85)
      if (abs(feetY() - initial) > 0.08) throw Error('未跳跃就跌落 ' + initial)
      press('Space')
      if (!jump) throw Error('起跳失败 ' + region())
      let high = initial
      for (let i = 0; i < 4 * fps && jump; i++) {
        const before = feetY()
        advanceFrame(1 / fps)
        high = max(high, feetY())
        if (abs(feetY() - before) > 48 / fps || abs(walker.p.position.y - feetY()) > 0.001)
          throw Error('腾空期间高度不连续 ' + [initial, before, feetY(), x, z])
        if (!validPose(samplePlayer())) throw Error('联机跳跃坐标无效 ' + samplePlayer())
        if (i === Math.floor(0.31 * fps)) {
          const air = jump,
            vy = jump.vy
          press('Space')
          press('KeyV')
          if (jump !== air || jump.vy !== vy || riding) throw Error('空中重复起跳或换乘')
        }
      }
      if (jump || high < initial + 1.28 || collision(x, z) || jumpHeight(samplePlayer()) != null)
        throw Error('跳跃未正常结束 ' + [initial, high, feetY(), x, z])
      return hypot(x - from.x, z - from.z)
    }
    home()
    press('Space')
    if (jump) throw Error('骑车时触发步行跳跃')
    go('图书馆书库')
    const shelf = indoorY
    press('Jump')
    advanceFrame(0.35)
    if (!jump || feetY() < shelf + 1.3 || indoorY !== shelf) throw Error('室内跳跃楼层切换')
    if (abs(walker.p.position.y + walker.shadow.position.y - shelf - 0.066) > 0.001)
      throw Error('起跳后脚底阴影悬空')
    advanceFrame(0.65)
    if (jump || indoorY !== shelf || feetY() !== shelf || walker.shadow.material.opacity !== 1)
      throw Error('未落回原层')
    for (const fps of [20, 60, 120]) {
      for (const name of ['明德园阳台', '筱园四楼外廊', '筱园天台']) {
        go(name)
        if (name === '明德园阳台') yaw -= pi
        if (leap(fps) < 5 || indoorY || abs(feetY() - roadHeight(x, z)) > 0.05)
          throw Error('未落到楼外 ' + [name, fps, x, z, feetY()])
        const b = z
        advanceFrame(0.15)
        if (z < b + 0.25) throw Error('落地卡住 ' + name)
      }
    }
    go('筱园四楼外廊')
    if (leap(60, true) < 11 || indoorY) throw Error('助跑惯性丢失')
    // The open side of this sloped bridge faces the river. The other
    // side is glazed, even though both have a low sill.
    const l = links[3]
    for (const [side, floor, fraction] of [
      [-1, 3, 0.38],
      [1, 3, 0.38],
      [1, 4, 0.91],
    ]) {
      const q = l.length * fraction
      const height = l.from.base + floor * pitchY + q * l.slope
      const pos = localFrame(l.t, q, side * (l.half - 1.68))
      place(pos.x, pos.z, l.t.a + (side < 0 ? pi : 0), height)
      leap()
      if (side < 0 ? indoorY : abs(indoorY - height) > 0.1) throw Error('谷河回廊开口或玻璃碰撞异常')
    }
    const galleries = blocks.filter((o) => o.elevated && o.floors?.[1].name?.includes('连廊'))
    for (const p of galleries) {
      place(p.x + p.w - 2, p.z + 1, pi / 2, p.levels[3])
      leap()
      if (indoorY || x < p.x + p.w) throw Error('公教楼连廊未跳至庭院 ' + p.name)
    }
    // Sample rendered faces as well as the physics height. Coplanar slabs
    // from separate instances used to alternate as the camera moved.
    const slabs = scene.children.filter(
      (m) =>
        m.isInstancedMesh ||
        m.geometry?.type === 'ExtrudeGeometry' ||
        m.geometry?.type === 'CylinderGeometry',
    )
    for (const m of slabs) m.updateMatrixWorld()
    for (const [a, b] of [
      [31, 1],
      [-30, 82],
      [0.4, 4.9],
      [0, 46],
      [44, 42],
      [-44, 40],
      [17.5, 31.3],
    ]) {
      const ray = new T.Raycaster(new T.Vector3(a, 50, b), new T.Vector3(0, -1, 0), 0, 8.5)
      const hits = ray.intersectObjects(slabs, false)
      const faces = new Set(hits.map((hit) => hit.object.id + '/' + hit.instanceId))
      if (faces.size !== 1 || abs(hits[0].point.y - rooftop(a, b)) > 0.001)
        throw Error('图书馆屋顶重叠或高度错位 ' + [a, b, faces.size, hits.map((h) => h.point.y)])
    }
    for (const [a, b] of [
      [31, 1],
      [-30, 82],
      [0, 4.6],
      [0, 46],
    ]) {
      place(a, b, pi, 41.65)
      if (
        feetY() !== 41.65 ||
        gt.sky.probe(a, b)?.ground !== feetY() ||
        abs(walker.p.position.y - feetY()) > 0.001
      )
        throw Error(
          '图书馆天台、停机面与脚底高度不一致 ' +
            [a, b, feetY(), gt.sky.probe(a, b)?.ground, walker.p.position.y],
        )
    }
    place(46, 46, 0, 41.65)
    press('KeyV')
    if (!picker.open || picker.querySelectorAll('[data-ride]:not([hidden])').length !== 1)
      throw Error('天台选项异常')
    picker.querySelector('[data-ride="5"]').click()
    if (!riding || !gt.flight || gt.flight.y !== 41.65 || x > 45) throw Error('天台直接召唤失败')
    keys = { Space: true }
    advanceFrame(1)
    if (!gt.flight.air || gt.flight.y <= 41.65) throw Error('天台无法起飞')
    press('KeyV')
    advanceFrame(2)
    if (jump || riding || feetY() !== 41.65) throw Error('跳机后未落回天台')
    place(31, 7, pi, 41.65)
    leap()
    if (indoorY !== 41.65 || z >= 3) throw Error('跳至北侧屋檐时高度异常 ' + [indoorY, z])
    place(45, 41, pi / 2, 41.65)
    leap()
    if (indoorY || feetY() > 4) throw Error('图书馆天台外跳未落地')
    press('Space')
    home()
    if (jump || !riding) throw Error('复位残留跳跃状态')
    return { galleries: galleries.length }
  }
  function movementTest() {
    home()
    walkPhase = 0
    mount(false)
    simulate(0)
    const walkerH = characterBounds(walker.p).max.y - walker.p.position.y
    mount(true)
    simulate(0)
    const riderH = characterBounds(rider.p).max.y - bike.position.y + 0.06
    if (abs(walkerH - 1.75) > 0.02 || riderH > walkerH || riderH < 1.69)
      throw Error('站立和骑行人物高度异常 ' + [walkerH, riderH])
    function run(frames, input, bike = true, lawn = false) {
      home()
      x = U(lawn ? 735 : 379.7)
      z = W(lawn ? 459 : 903)
      const start = z
      mount(bike)
      keys = input
      for (let i = 0; i < frames; i++) advanceFrame(1 / frames)
      return { distance: z - start, speed: v }
    }
    const road = run(60, { KeyW: true })
    if (road.speed !== cruise || road.distance < 9.3) throw Error('平路起步过慢')
    const start = z
    keys = { KeyW: true, Space: true }
    advanceFrame(0.25)
    advanceFrame(0.15)
    const stop = z - start
    if (v !== 0 || stop > 2.55 || stop < 2.3) throw Error('全速刹车距离异常 ' + stop)
    for (const fps of [4, 6, 10, 30, 120]) {
      const pace = run(fps, { ArrowUp: true })
      if (abs(road.distance - pace.distance) > 0.09)
        throw Error('帧率改变行驶距离 ' + [fps, pace.distance])
    }
    const sprint = run(60, { ArrowUp: true, ShiftRight: true })
    const mobile = run(60, { TouchBoost: true })
    if (sprint.speed < 23.9 || abs(sprint.distance - mobile.distance) > 0.001 || fuel >= 1)
      throw Error('手机与键盘加速不一致')
    keys = { TouchBoost: true, KeyS: true }
    advanceFrame(0.25)
    advanceFrame(0.25)
    if (v !== 0 || fuel < 0.93) throw Error('前进与减速同时按下应刹停并回充')
    const lawn = run(60, { KeyW: true }, true, true)
    if (lawn.speed < 9 || run(60, { KeyW: true, ShiftLeft: true }, true, true).speed < 13.9)
      throw Error('草地加速无效')
    if (run(60, { KeyW: true }, false).speed < 5 || run(60, { TouchBoost: true }, false).speed < 8.4)
      throw Error('步行或跑步速度异常')
    if (run(60, { ShiftLeft: true }).distance !== 0) throw Error('单按键盘加速键不应移动')
    run(60, { KeyW: true })
    keys.KeyA = true
    advanceFrame(0.1)
    if (abs(v - cruise) > 0.01) throw Error('微调方向不应减速')
    advanceFrame(0.25)
    advanceFrame(0.12)
    if (v > 12.6 || v < 9 || yaw < 0.9 * controls.bike) throw Error('持续转向控速异常 ' + [v, yaw])
    home()
    keys = {}
    return {
      walkerH,
      riderH,
      road: road.speed,
      boost: mobile.speed,
      grass: lawn.speed,
      brake: Number(stop.toFixed(2)),
    }
  }

  function checkEgret() {
    home()
    keys = {}
    press('SummonX1')
    const { root, body } = gt.model,
      trip = gt.trip
    const part = (name) => root.getObjectByName(name)
    gt.model.crew(0, 2)
    const rider = part('passenger')
    const front = part('front')
    const boot = part('boot')
    const world = (object) => object.getWorldPosition(V())
    const y = roadHeight(x, z)
    const checkPose = () => {
      if (gt.trip !== trip || gt.model.root !== root || rider.parent !== body || !rider.visible)
        throw Error('变形过程中替换了车架或副驾')
      root.updateMatrixWorld(true)
      root.traverseVisible((part) => {
        if (!part.matrixWorld.elements.every(Number.isFinite))
          throw Error('白鹭关节或乘员姿态异常 ' + part.name)
      })
      if (characterBounds(part('shin')).min.y < y - 0.01) throw Error('变形时护甲穿地')
      if (samplePlayer()[11] !== gt.form || samplePlayer()[10] !== 0) throw Error('白鹭形态与桥面串位')
      if (!Number.isFinite(world(front).y) || world(boot).y < y - 0.04) throw Error('轮毂或足部姿态无效')
    }
    advanceFrame(1.2)
    checkPose()
    if (gt.form !== 2 || world(front).y - y < 2.6 || world(rider).y - y < 1.5)
      throw Error('轮轴和副驾没有展开')
    press('Digit1')
    advanceFrame(0.43)
    checkPose()
    if (gt.lift <= 0.2 || gt.lift >= 1.5) throw Error('车舱在变形中过早跳到终点')
    press('Digit3')
    advanceFrame(1.6)
    checkPose()
    if (!part('frontFan').visible || world(front).y - y < 0.6) throw Error('轮毂没有转为升力风扇')
    press('Digit1')
    advanceFrame(0.9)
    checkPose()
    if (part('frontFan').visible || abs(world(front).y - y - 0.36) > 0.05) throw Error('轮胎未着地')
    press('Digit4')
    advanceFrame(1.6)
    checkPose()
    if (gt.model.joints.dance < 0.99) throw Error('律动没有启动')
    keys = { KeyA: true }
    advanceFrame(0.39)
    if (gt.form !== 2 || abs(yaw) < 0.4 || v !== 0) throw Error('未能转身退出律动')
    keys = {}
    press('KeyV')
    if (rider.visible || !gt.parked) throw Error('离开座舱后乘员残留')
    press('KeyV')
    picker.querySelector('[data-ride="2"]').click()
    if (gt.form !== 2 || !gt.active || gt.trip === trip) throw Error('重新登舱丢失机甲状态')
    // The signs at the portals hang lower than the tunnel roof.
    const clearance = (s) => {
      const [a, b, h] = tunnelWorld(s, -4.2)
      const floor = roadHeight(a, b, false)
      gt.model.pose(a, floor, b, h, 0, 0, 3.5, 0, 0, false, 0, 2, 1 / 60)
      root.updateMatrixWorld(true)
      if (characterBounds(part('shin')).min.y < floor - 0.01) throw Error('隧道内护甲穿地')
      return Math.max(characterBounds(part('wing')).max.y, characterBounds(part('visor')).max.y) - floor
    }
    if (clearance(-26) > 3.55 || clearance(36) > 3.55 || clearance(48) < 3.9)
      throw Error('白鹭未在隧道招牌前收翼或驶出后未站直')
    $('race').click()
    press('Digit3')
    if (!gt.active || gt.form !== 1) throw Error('计时赛未锁定竞速形态')
    home()
    if (root.visible || !$('x1Dock').hidden) throw Error('返回校园后机甲或按键残留')
  }
  function checkHelicopter() {
    home()
    keys = {}
    press('SummonHeli')
    let f = gt.flight
    if (!f || samplePlayer()[11] !== HELI || f.air) throw Error('中央草坪无法召唤直升机')
    const pilot = gt.model.root
    const rotor = pilot.getObjectByName('rotor')
    const old = rotor.rotation.y
    const fly = (seconds, input = {}) => {
      keys = input
      advanceFrame(seconds)
    }
    fly(1, { Space: true })
    fly(6, { KeyW: true })
    if (!f.air || v || z >= 0 || !f.warning.includes('障碍') || rotor.rotation.y === old)
      throw Error('低空未在图书馆前停住，或旋翼未转动')
    const found = state.found.slice()
    press('SummonGT')
    press('KeyO')
    if (!gt.flight || flight.active) throw Error('飞行中不应切换到地面载具或赛道')
    fly(5.4, { Space: true })
    fly(0.5)
    const cruise = f.y
    fly(2.5, { KeyW: true })
    fly(1.4)
    if (
      x !== 0 ||
      z < 42 ||
      z > 62 ||
      !f.pad ||
      Math.abs(f.y - cruise) > 0.01 ||
      found.length !== state.found.length
    )
      throw Error('飞越图书馆时高度或地标状态有误')
    press('KeyL')
    fly(6, { KeyX: true })
    if (f.air || Math.abs(f.y - 41.65) > 0.01) throw Error('图书馆天台降落异常 ' + f.y)
    keys = {}
    press('KeyV')
    if (gt.active || riding || Math.abs(floorAt(x, z) - 41.65) > 0.01) throw Error('天台下机落脚点异常')
    press('KeyV')
    picker.querySelector('[data-ride="5"]').click()
    if (!gt.flight || Math.abs(gt.flight.y - 41.65) > 0.01) throw Error('天台无法重新登机')
    f = gt.flight
    fly(2, { Space: true })
    fly(3.45, { KeyW: true })
    fly(1.5)
    if (!f.pad) throw Error('体育馆前未找到开阔落点 ' + z)
    press('KeyL')
    fly(10)
    if (f.air || Math.abs(f.y - roadHeight(x, z)) > 0.05) throw Error('降落未跟随草坪到体育馆的地势落差')
    press('KeyV')
    if (gt.active || riding || !gt.parked || !gt.near(x, z)) throw Error('下机落脚点异常')
    press('KeyV')
    picker.querySelector('[data-ride="5"]').click()
    if (!gt.flight || gt.model.root !== pilot) throw Error('无法重新登机')
    home()
    if (gt.flight || pilot.visible || document.body.classList.contains('helicopter'))
      throw Error('回到校园后直升机残留')
  }

  function gtTest() {
    checkHelicopter()
    checkEgret()
    home()
    keys = {}
    summonGT()
    if (!gt.active || samplePlayer()[4] !== 2) throw Error('草坪无法召唤跑车')
    const { body, root } = gt.model
    gt.model.crew(0, 2)
    root.updateMatrixWorld(true)
    const left = body.getObjectByName('driver')
    const right = body.getObjectByName('passenger')
    for (const [rig, side] of [
      [left, 1],
      [right, -1],
    ]) {
      if (!rig?.visible || rig.position.x * side < 0.31) throw Error('驾驶座或副驾驶方向错误')
      const bounds = characterBounds(rig).translate(root.position.clone().negate())
      if (
        bounds.min.y < 0.238 ||
        bounds.max.y < 1.1 ||
        bounds.max.y > 1.34 ||
        bounds.min.x < -0.79 ||
        bounds.max.x > 0.79 ||
        bounds.min.z < -0.56 ||
        bounds.max.z > 0.81
      )
        throw Error('乘员超出座舱 ' + rig.name + ' ' + JSON.stringify(bounds))
    }
    gt.model.crew(0)
    if (right.visible || !left.visible) throw Error('单人驾驶座位错误')
    const car = samplePlayer()
    if (
      !gt.canBoard(x - 2, z, car) ||
      gt.canBoard(x - 4, z, car) ||
      gt.canBoard(x - 2, z, [x, z, yaw, 2, 2])
    )
      throw Error('上车距离或车速限制错误')
    for (const side of [-1, 1]) {
      blocks.push({ x: x + side * 1.85, z, w: 0.04, d: 3.5, c: 1, s: 0, h: 0, base: 0 })
      try {
        const d = gt.exitSpot(x, z, yaw)
        const p = gt.exitSpot(x, z, yaw, true)
        if (!d || !p || hypot(d.x - p.x, d.z - p.z) < 1 || collision(d.x, d.z) || collision(p.x, p.z))
          throw Error('靠墙下车落点重叠或被挡')
        if (gt.canBoard(x + side * 3, z, car)) throw Error('隔墙可以上车')
      } finally {
        blocks.pop()
      }
    }
    const nose = yaw
    for (const [code, side] of [
      ['KeyQ', 1],
      ['KeyE', -1],
    ]) {
      press(code)
      advanceFrame(0.68)
      if (abs(wrap(view - nose - side * pi)) > 0.01 || yaw !== nose) throw Error('跑车环视时车头偏转')
      keys[code] = false
      advanceFrame(0.68)
      if (abs(wrap(view - nose)) > 0.01) throw Error('跑车环视未回正')
    }
    const atDoor = npcs.find((n) => n.name === '阿林')
    if (abs(atDoor.x - x) < 1.38 && abs(atDoor.z - z) < 2.54) throw Error('路人未避让车身')
    Object.assign(atDoor, {
      x: x + 3 * sin(yaw),
      z: z + 3 * cos(yaw),
      y: roadHeight(x, z),
      action: { kind: 'wait', seconds: 2, progress: 0 },
    })
    if (!atDoor.hp) throw Error('停车时路人受伤')
    keys = { ArrowUp: true }
    advanceFrame(1.0)
    if (atDoor.hp !== 0 || atDoor.action?.kind !== 'down') throw Error('跑车撞击未击倒路人')
    keys.ShiftRight = keys.ArrowLeft = true
    advanceFrame(0.55)
    const slide = gt.drive.slip
    if (!gt.drive.drift || slide < 0.59 || gt.drive.charge <= 1.36) throw Error('草坪未能漂移集气')
    keys = { ArrowUp: true }
    advanceFrame(0.06)
    press('KeyX')
    press('ControlLeft')
    advanceFrame(0.2)
    if (!gt.model.jets.visible || samplePlayer()[8] !== 3) throw Error('小喷与氮气没有叠加')
    keys = { Space: true }
    advanceFrame(0.8)
    if (v !== 0 || gt.drive.nitro || gt.model.jets.visible) throw Error('跑车制动异常')
    press('KeyV')
    if (riding || !gt.parked || !gt.near(x, z)) throw Error('车门落点异常')
    if (left.visible || right.visible) throw Error('停车后乘员没有离开座舱')
    press('KeyV')
    picker.querySelector('[data-ride="0"]').click()
    if (!gt.active || gt.parked) throw Error('原地上车失败')
    press('SummonGT')
    if (gt.active || !riding) throw Error('跑车未切回骑行')
    // Straight road on the east side of the lawn. A nitro run covers the
    // same surface as a regular run and cannot cross a thin barrier.
    home()
    keys = { KeyW: true }
    x = U(752)
    z = W(390)
    summonGT()
    advanceFrame(2.12)
    const cruise = v
    press('KeyN')
    advanceFrame(0.61)
    const boosted = v
    if (cruise !== 32 || boosted !== 47) throw Error('跑车极速异常 ' + [cruise, boosted])
    const wall = { x, z: z + 7.86, w: 3.5, d: 0.04, c: 1, s: 0, h: 0, base: 0 }
    blocks.push(wall)
    try {
      advanceFrame(0.25)
      if (z > wall.z - 2.1 || v > 0.01 || gt.drive.nitro) throw Error('跑车穿过薄墙 ' + [wall.z - z, v])
      keys = { KeyS: true }
      advanceFrame(0.5)
      if (v >= 0 || wall.z - z < 3.6) throw Error('跑车无法倒出')
    } finally {
      blocks.splice(blocks.indexOf(wall), 1)
    }
    // A timed car run has a separate record from the scooter.
    const previousBest = state.best
    home()
    keys = {}
    summonGT()
    $('race').click()
    if (race !== 0 || !gt.active) throw Error('跑车开赛后车型丢失')
    press('KeyV')
    press('SummonGT')
    if (!gt.active) throw Error('计时中可以换车')
    for (let i = 0; i < route.length; i++) follow()
    if (!state.carBest || state.best !== previousBest || race !== -1) throw Error('跑车计时成绩串档')
    angleIndex = visits.findIndex(([name]) => name === '筱园 A 座')
    visit()
    summonGT()
    if (gt.active || !indoorY || riding) throw Error('楼上允许召唤跑车')
    home()
    keys = {}
    return { cruise, boosted, slide, checkpoints: route.length }
  }
  function stepsTest() {
    const dt = 1 / 60
    function go(n) {
      keys = { KeyW: true }
      for (let i = 0; i < n; i++) simulate(dt)
      keys = {}
    }
    let log = []
    for (let i = 1; i <= 5; i++) {
      angleIndex = i
      visit()
      simulate(0)
      let start = floorAt(x, z),
        sx = x,
        sz = z
      if (collision(x, z)) throw Error('bad spawn ' + i)
      go([0, 515, 483, 531, 110, 650][i])
      let end = floorAt(x, z)
      log.push([i, +(end - start).toFixed(2), +(z - sz).toFixed(2), +v.toFixed(2)])
      if (i === 1 || i === 2) draw()
      if ((i === 1 || i === 5) && end - start < 4.8) throw Error('ascent ' + JSON.stringify(log))
      if ((i === 2 || i === 3) && end - start > -4.8) throw Error('descent ' + JSON.stringify(log))
    }
    home()
    x = -7.3
    z = -23
    go(120)
    if (z > foot) throw Error('bike on stairs')
    return log
  }
  function verifySouth() {
    state.found = []
    updateRoute()
    $('south').click()
    const walk = (frames) => {
      keys = { KeyW: true }
      for (let n = 0; n < frames; n++) simulate(1 / 60)
      keys = {}
    }
    if (riding || collision(x, z)) throw Error('南门取景点异常')
    draw()
    if (gl.getContext().isContextLost() || !gl.info.render.triangles) throw Error('三维场景没有正常渲染')
    const footZ = 98.05
    let prev = 0,
      count = 0,
      restLength = 0
    for (let i = 0; i <= 1200; i++) {
      const y = floorAt(0, footZ + 0.1 - i / 100)
      if (y < prev || y - prev > 0.151) throw Error('南门踏步不连续')
      if (y > prev) count++
      if (abs(y - 2.1) < 1e-6) restLength += 0.01
      prev = y
    }
    if (count !== 28 || restLength < 1.8) throw Error('南门两段梯或中间平台缺失')
    if (!collision(0, 119) || collision(U(696), 119) || collision(U(757), 119))
      throw Error('南门绿岛或两侧过街通道异常')
    // Stop on the intermediate landing regardless of approach speed.
    for (let i = 0; i < 290 && z > 92.42; i++) walk(1)
    draw()
    if (southPitch(x, z) === 0 || abs(floorAt(x, z) - 2.1) > 0.16)
      throw Error('步行未到达南门休息平台 ' + z)
    mount(true)
    if (riding) throw Error('楼梯上可召回车辆')
    for (let i = 0; i < 200 && z > 85.2; i++) walk(1)
    draw()
    const h = floorAt(x, z)
    if (abs(h - 4.2) > 1e-6 || cam.position.y <= h + 1.35 || cam.position.y > southCeiling)
      throw Error('门廊高度或视角异常 ' + JSON.stringify([x, z, h, cam.position.y]))
    walk(270)
    draw()
    if (!atLockers(x, z) || !state.found.includes(0)) throw Error('南门书柜未触发图书馆打卡')
    expectRoaming()
    if (!collision(4, southWall) || collision(0, southWall) || !collision(8.4, 93))
      throw Error('南门玻璃隔断或梯侧碰撞异常')
    yaw = 0
    v = 0
    walk(690)
    if (z < 100 || floorAt(x, z) !== 0) throw Error('无法离开南门 ' + z)
    mount(true)
    yaw = pi
    v = 0
    walk(220)
    if (!riding || z < footZ + 0.7) throw Error('车辆驶上南门台阶')
    // Return via the other two landmarks, navigating only on request.
    yaw = 0
    v = 0
    walk(58)
    for (const id of [1, 2, 0]) {
      select(id)
      follow()
      expectRoaming()
    }
    if (state.found.filter((id) => id === 0).length !== 1) throw Error('图书馆两门重复打卡')
    // Walk the opposite terrace. The bike and the landmark trigger stay below it.
    state.found = state.found.filter((id) => id !== 5)
    x = U(731) + 5
    z = W(704)
    yaw = 0
    v = 0
    walk(105)
    if (floorAt(x, z) !== 0 || !state.found.includes(5)) throw Error('体育馆打卡或骑行边界异常')
    mount(false)
    walk(250)
    if (abs(floorAt(x, z) - 2.1) > 1e-6 || region() !== '体育馆 · 台阶')
      throw Error('体育馆前场上行异常 ' + z)
    yaw = pi
    v = 0
    walk(300)
    if (floorAt(x, z) !== 0 || z >= W(704) + 3.6) throw Error('体育馆前场下行异常 ' + z)
    return h
  }
  function surroundingsTest() {
    // A centreline can miss a post at the end of a bridge. Also sample a bike
    // about 1.6 metres off centre on each side of every road.
    let sides = 0,
      through = 0
    const passages = roads.filter(
      ({ name, p }) => ['公教楼', '谷河桥', '体育场入口', '行政会议中心'].includes(name) && p[0] >= 439,
    )
    for (const route of roads) {
      const { p, name } = route
      for (let i = 2; i < p.length; i += 2) {
        const u = p[i - 2],
          w = p[i - 1],
          du = p[i] - u,
          dw = p[i + 1] - w,
          d = hypot(du, dw)
        if (!d) throw Error(name + ' 路段两端重合')
        for (const j of [-1, 1])
          for (let k = 0; k <= d; k += 0.75) {
            const X = U(u + (du * k + j * dw * 1.32) / d),
              Z = W(w + (dw * k - j * du * 1.32) / d)
            sides++
            if (collision(X, Z)) throw Error(name + ' 路侧受阻 ' + [mu(X), mw(Z)])
          }
      }
    }

    home()
    for (const { name, p } of passages) {
      x = U(p[0])
      z = W(p[1])
      v = 0
      keys = { KeyW: true }
      for (let i = 2; i < p.length; i += 2) {
        const X = U(p[i]),
          Z = W(p[i + 1])
        let frames = 0
        while (hypot(X - x, Z - z) > 0.23) {
          if (++frames > 1800) throw Error(name + ' 穿行受阻 ' + [mu(x), mw(z)])
          yaw = atan2(X - x, Z - z)
          simulate(1 / 60)
        }
      }
      through++
    }
    if (through !== 9) throw Error('应穿过公教楼四院、三座桥、行政会议中心和看台')
    for (let i = 0; i < visits.length; i++) {
      angleIndex = i
      visit()
      simulate(0)
      if (collision(x, z)) throw Error('取景点不可达 ' + visits[i][0])
      if (visits[i][0] === '筱园桌球') {
        const a = U(poolSpot.u),
          b = W(poolSpot.w)
        if (nearTiles() !== 'pool' || riding || !collision(a, b) || collision(a, W(654)))
          throw Error('筱园球桌位置、碰撞或庭院通道异常')
      }
      if (interiorViews.includes(visits[i])) {
        const [name, , , , , , floor] = visits[i]
        const level = (interiorAt(x, z, indoorY)?.f.i ?? 0) + 1
        if (riding || level !== floor || visits.find((row) => row[0] === name) !== visits[i])
          throw Error('楼内取景点重复、楼层或步行状态错误 ' + [name, floor, level, riding])
        if (
          [
            '公教楼 A103',
            '明德园四人间',
            '体育馆看台',
            '管院 602 会议室',
            '管院 230 阶梯课室',
            '管院 230 讲台',
          ].includes(name)
        ) {
          draw()
          const eye = cam.position
          const lens = interiorAt(eye.x, eye.z, indoorY)
          if (!lens || indoorLabel(lens) !== region()) throw Error('取景镜头留在门外 ' + name)
          if (name === '管院 230 讲台' && new T.Vector3(x, indoorY, z).project(cam).y < -0.96)
            throw Error('讲台取景裁掉脚部')
          if (name === '体育馆看台' || name === '管院 230 阶梯课室') {
            // The next step behind the avatar should not hide the shoes.
            for (let t = 0.01; t < 1; t += 0.01) {
              const ground = floorAt(lerp(x, eye.x, t), lerp(z, eye.z, t))
              if (ground > lerp(indoorY + 0.07, eye.y, t)) throw Error('台阶遮挡人物 ' + name)
            }
          }
        }
        if (name === '管院 230 阶梯课室') {
          const aspect = cam.aspect
          cam.aspect = 390 / 844
          cam.updateProjectionMatrix()
          stairCamera = null
          draw()
          const top = interiorAt(x, z, indoorY).p.levels[2]
          if (cam.position.y > top - 0.5) throw Error('竖屏阶梯教室镜头穿过三楼楼板')
          cam.aspect = aspect
          cam.updateProjectionMatrix()
          stairCamera = null
        }
        // Turning to look at the lecturer must not make the aisle unusable.
        // Exercise link arrivals and manual rendezvous from the same host pose.
        const peer = { pose: samplePlayer() }
        const heading = peer.pose[2]
        const target = interiorAt(x, z, indoorY)?.f
        for (const turn of [0, 0.17, 0.74, -1.21]) {
          peer.pose[2] = wrap(heading + turn)
          for (const manual of [true, false]) {
            if (
              !meet(peer, [peer], manual) ||
              riding ||
              collision(x, z) ||
              interiorAt(x, z, indoorY)?.f !== target ||
              abs(indoorY - peer.pose[5]) > 1.25 ||
              hypot(x - peer.pose[0], z - peer.pose[1]) < 1.55
            )
              throw Error('楼内会合失败 ' + [name, turn, manual])
          }
        }
      }
      if (visits[i][0] === '筱园连廊') {
        // A lost texture can render as a black rectangle even when the
        // location HUD and WebGL draw counters are both correct.
        draw()
        const ctx = gl.getContext()
        const n = Math.floor(ctx.drawingBufferHeight / 10)
        const cx = Math.floor(ctx.drawingBufferWidth / 2)
        const pixels = new Uint8Array(4 * n * 2 * n)
        // The level C–B gallery frames the sign 30–40% down from the top.
        ctx.readPixels(cx - n, 6 * n, 2 * n, n, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels)
        let blue = 0,
          letters = 0
        for (let k = 0; k < pixels.length; k += 4) {
          const [r, g, b] = [pixels[k], pixels[k + 1], pixels[k + 2]]
          if (r < 75 && b > r + 44 && b > g + 10) blue++
          if (r > 195 && g > 185 && b > 160) letters++
        }
        if (blue < n * n * 0.5 || letters < n * n * 0.02)
          throw Error('筱园连廊的蓝底白字吊牌不可见 ' + [blue, letters])
      }
      if (visits[i][0] === '三饭和四饭') {
        draw()
        if (!rider.p.visible || hypot(cam.position.x - x, cam.position.z - z) < 4.6)
          throw Error('三饭西门镜头过近')
      }
    }
    home()
    // Camera behind the player in the low portico, including the exit.
    for (const u of [800, 807, 814]) {
      x = U(u)
      z = W(422)
      yaw = view = pi / 2
      tilt = -0.15
      draw()
      if (cam.position.y > rise + 3.1) throw Error('镜头穿过公教楼连廊 ' + u)
    }
    const walk = (frames) => {
      keys = { KeyW: true }
      for (let i = 0; i < frames; i++) simulate(1 / 60)
      keys = {}
    }
    x = U(731)
    z = W(806)
    yaw = view = pi
    v = 0
    walk(112)
    if (z < W(799) || floorAt(x, z) !== 0) throw Error('骑车驶上体育馆南侧台阶')
    mount(false)
    // The old south door stopped the walker. Check the terrace before
    // proceeding through the new doorway and down to the playing floor.
    walk(265)
    if (abs(floorAt(x, z) - 3.15) > 0.001 || region() !== '体育馆 · 台阶')
      throw Error('体育馆南侧台阶上行异常 ' + [mu(x), mw(z), floorAt(x, z)])
    walk(315)
    if (abs(indoorY - 2.1) > 0.001 || region() !== '体育馆 · 1F · 主场地')
      throw Error('未能走进体育馆 ' + [mw(z), region(), indoorY])
    yaw = v = 0
    walk(635)
    if (floorAt(x, z) !== 0 || z <= W(799)) throw Error('体育馆南侧台阶下行异常')
    for (const w of [702, 754]) {
      home()
      x = U(856)
      z = W(w)
      yaw = view = -pi / 2
      walk(109)
      if (x < U(851.6) || standHeight(x, z)) throw Error('骑车进入看台')
      mount(false)
      walk(315)
      if (abs(floorAt(x, z) - 4.6) > 0.01) throw Error('看台楼梯上行异常 ' + [mu(x), mw(z)])
      yaw = v = 0
      walk(150)
      if (abs(floorAt(x, z) - 4.6) > 0.01 || z < W(w + 3))
        throw Error('看台前排无法通行 ' + [mu(x), mw(z), floorAt(x, z)])
      yaw = pi
      v = 0
      walk(150)
      yaw = view = pi / 2
      v = 0
      walk(310)
      if (floorAt(x, z) !== 0 || x < U(852)) throw Error('看台楼梯下行异常')
    }
    return { sides, through, views: visits.length }
  }
  function livingTest() {
    const dt = 1 / 60
    function point([u, w]) {
      return [U(u), W(w)]
    }
    function start([X, Z], a) {
      x = X
      z = Z
      yaw = view = a
      v = 0
      orbit = 0
      tilt = 0.15
      keys = {}
      simulate(0)
      if (collision(x, z)) throw Error('路线起点受阻 ' + [mu(x), mw(z)])
    }
    function ride(points, name) {
      start(points[0], 0)
      keys = { KeyW: true }
      let maxY = 0
      for (const [X, Z] of points.slice(1)) {
        for (let i = 0; hypot(X - x, Z - z) > 0.24; i++) {
          if (i > 1800) throw Error(name + ' 受阻 ' + [mu(x), mw(z), v])
          const prev = floorAt(x, z)
          yaw = atan2(X - x, Z - z)
          simulate(dt)
          const h = floorAt(x, z)
          if (abs(prev - h) > (riding ? 0.1 : 0.17))
            throw Error(name + ' 出现断层 ' + [mu(x), mw(z), prev, h])
          maxY = max(h, maxY)
        }
      }
      keys = {}
      return maxY
    }
    home()
    for (const s of [-25, -13, 0, 15, 26, 35]) {
      const centre = point(tunnelPoint(s))
      if (!collision(...centre)) throw Error('隧道中柱或矮墙无碰撞 ' + s)
      for (const j of [-1, 1]) {
        const sidewalk = point(tunnelPoint(s, j * 7)),
          lane = point(tunnelPoint(s, j * 3))
        if (
          collision(...sidewalk) ||
          collision(...lane) ||
          !collision(...point(tunnelPoint(s, j * 8.6)))
        )
          throw Error('隧道边界异常 ' + [s, j])
        if (abs(floorAt(...sidewalk) - floorAt(...lane) - 0.16) > 1e-4) throw Error('隧道人行道缺少高差')
      }
    }
    for (let s = -194; s < 174; s += 0.68) {
      for (const q of [-13, -7.3, -3, 0, 3, 7.3, 13]) {
        const [X, Z] = point(tunnelPoint(s, q)),
          [d, r] = tunnelLocal(X, Z)
        if (abs(d - s) > 1e-6 || abs(r - q) > 1e-6) throw Error('隧道曲线坐标往返漂移 ' + [s, q, d, r])
      }
    }
    let lowest = 0,
      deviation = 0
    for (const j of [1, -1]) {
      const forward = j === 1,
        first = forward ? -180 : 156,
        end = forward ? 156 : -180
      start(point(tunnelPoint(first, -3 * j)), tunnelWorld(first)[2] + (forward ? 0 : pi))
      keys = { KeyW: true }
      let fastest = 0,
        slowest = Infinity
      for (let i = 0; i < 2200; i++) {
        const [s0] = tunnelLocal(x, z)
        const [tx, tz] = tunnelWorld(s0 + j * 1.3, -3 * j)
        // Use the same steering inputs and turn rate as a player following
        // the lane. No teleportation or automatic lateral correction.
        const delta = wrap(atan2(tx - x, tz - z) - yaw)
        keys.KeyA = delta > 0.015
        keys.KeyD = delta < -0.015
        const prev = floorAt(x, z)
        simulate(dt)
        const y = floorAt(x, z)
        const [s, q] = tunnelLocal(x, z)
        deviation = max(deviation, abs(q + 3 * j))
        if (deviation > 0.12 || abs(y - prev) > 0.05 || abs(bike.position.y - y - 0.06) > 0.001)
          throw Error('隧道坡面或车辆不连续 ' + [s, q, prev, y])
        if (s * j > end * j) break
        if (i === 2199) throw Error('隧道未贯通 ' + [s, q])
        lowest = min(lowest, y)
        if (i > 130) {
          fastest = max(fastest, v)
          slowest = min(slowest, v)
        }
      }
      if (fastest < cruise + 1 || slowest > cruise - 1 || abs(floorAt(x, z)) > 0.03)
        throw Error('隧道上下坡速度或坡顶高度异常')
      for (const s of [-24, 5, 35]) {
        start(point(tunnelPoint(s, -3 * j)), forward ? pi / 4 : (-3 * pi) / 4)
        tilt = -0.39
        draw()
        if (cam.position.y > -0.61 || cam.position.y < floorAt(x, z) + 1.39)
          throw Error('隧道镜头穿过顶板或低于视线 ' + s)
      }
    }
    if (lowest > -4) throw Error('隧道未下沉')
    for (const { name, base, dir, length, steps } of tunnelStairs) {
      const at = (d, q = -11.03) => point(tunnelPoint(base + dir * d, q))
      const path = [at(1.98, -6.8), at(1.98)]
      for (let d = 3; d <= length + 1.6; d += 0.5) path.push(at(d))
      path.push(at(length + 3))
      start(path[0], tunnelWorld(base + dir * 1.98)[2] - pi / 2)
      mount(true)
      keys = { KeyW: true }
      for (let i = 0; i < 50; i++) simulate(dt)
      if (tunnelStep(x, z) || tunnelLocal(x, z)[1] < -7.8) throw Error(name + ' 骑车闯入')
      mount(false)
      for (const points of [path, [...path].reverse()]) {
        start(points[0], 0)
        keys = { KeyW: true }
        let levels = 0
        for (const [X, Z] of points.slice(1)) {
          for (let i = 0; hypot(X - x, Z - z) > 0.055; i++) {
            if (i > 240) throw Error(name + ' 步行受阻 ' + [mu(x), mw(z)])
            const prev = floorAt(x, z)
            yaw = atan2(X - x, Z - z)
            simulate(dt)
            const dy = abs(prev - floorAt(x, z))
            if (dy > 0.2) throw Error(name + ' 高度断层 ' + dy)
            if (dy > 0.1) levels++
          }
        }
        if (levels !== steps * 2) throw Error(name + ' 实走级数 ' + levels)
        if (points === path && abs(floorAt(x, z)) > 0.01) throw Error(name + ' 未接地面')
      }
      home()
    }
    // Both layers occupy the same map cell. Reach the deck from each end,
    // cross directly above a tunnel lane and test its guards separately.
    let deckCrossings = 0
    for (const dir of [-1, 1]) {
      for (const offset of [-2.1, 0, 2.1]) {
        const ends = [-dir * 16, 0, dir * 16].map((q) => point(tunnelPoint(30 + offset, q)))
        home()
        const high = ride(ends, '隧道顶横路')
        if (abs(high - 0.14) > 0.01 || abs(floorAt(x, z)) > 0.001)
          throw Error('隧道上层路面标高异常 ' + high)
        deckCrossings++
      }
      home()
      const side = point(tunnelPoint(30, -dir * 16)),
        mid = point(tunnelPoint(30, dir * 3))
      ride([side, mid], '门岗到横路中间')
      view = yaw
      draw()
      if (!onDeck || region() !== '隧道顶横路' || cam.position.y < 1.4 || tunnelHeight(x, z) > -4)
        throw Error('隧道顶层识别错误 ' + [mu(x), mw(z), floorAt(x, z), cam.position.y])
      const lowerGT = [x, z, yaw, 0, 2, 0, 0, 0, 0, 0]
      if (gt.canBoard(x, z, lowerGT) || !gt.canBoard(x, z, [...lowerGT, 1]))
        throw Error('横路和隧道下层跑车没有分离')
      const target = point(tunnelPoint(30, dir * 16))
      const part = findPath(x, z, { x: target[0], z: target[1] }, true, true)
      if (!part[0].pin || hypot(part[0].x - target[0], part[0].z - target[1]) > 0.22)
        throw Error('横路上错误地吸附到下层导航')
      yaw = pi / 4 + (dir < 0 ? pi : 0)
      v = 0
      keys = { KeyW: true }
      for (let i = 0; i < 180; i++) simulate(dt)
      if (!onDeck || abs(tunnelLocal(x, z)[0] - 30) > 4.2) throw Error('冲出隧道顶护栏')
      home()
      const approach = [point([420, 1096]), point([455, 1072])]
      if (dir < 0) approach.reverse()
      const [[a, b], [X, Z]] = approach
      const turns = findPath(a, b, { x: X, z: Z })
      if (turns.filter((t) => t.pin).length !== 2)
        throw Error('明德园与门岗间导航未选上层横路 ' + JSON.stringify(turns).slice(0, 360))
      ride([[a, b], ...turns.map((p) => [p.x, p.z])], '明德园 6 号与门岗')
      home()
      start(mid, pi / 4)
      if (onDeck || floorAt(x, z) > -4.89 || collision(x, z)) throw Error('上层路面干扰地下车道')
      if (gt.canBoard(x, z, [...lowerGT, 1]) || !gt.canBoard(x, z, lowerGT))
        throw Error('隧道内可以穿过路面上车')
    }
    // The university's 2023 directions to the clinic call for a U-turn
    // after climbing the ramp, followed by a right at the gate.
    home()
    const clinicApproach = []
    for (let d = 4; d < 165; d += 2) clinicApproach.push(point(tunnelPoint(d, -3)))
    for (const [roadName, direction] of [
      ['门诊部掉头口', 1],
      ['生活区门岗', -1],
      ['明德园 6 号', 1],
      ['门诊部', 1],
    ]) {
      const r = roads.find((r) => r.name === roadName),
        segment = []
      for (let i = 0; i < r.p.length; i += 2) segment.push(point(r.p.slice(i, i + 2)))
      clinicApproach.push(...(direction === 1 ? segment : segment.reverse().slice(4)))
    }
    const clinicHigh = ride(clinicApproach, '隧道至门诊部')
    if (clinicHigh < 0.13 || floorAt(x, z) !== 0) throw Error('未经过隧道顶层横路至门诊部')
    // From the west approach, navigation to the canteen should use the right lane.
    home()
    start(point(tunnelPoint(-134, -3)), 0)
    select(2)
    let bore = 0
    const way = [{ x, z }, ...pathToGoal()]
    for (let i = 1; i < way.length; i++) {
      const A = way[i - 1],
        B = way[i],
        d = hypot(B.x - A.x, B.z - A.z)
      for (let k = 0; k < d; k++) {
        const [s, q] = tunnelLocal(lerp(A.x, B.x, k / d), lerp(A.z, B.z, k / d))
        if (s > -26 && s < 36 && abs(q) < 8.6) {
          if (q > -1 || q < -5.55) throw Error('一饭导航未沿隧道右侧车道 ' + [s, q])
          bore++
        }
      }
    }
    if (bore < 59) throw Error('西侧引坡去一饭的导航绕开隧道 ' + bore)
    select(-1)
    const bridge = []
    for (let i = 0; i < bridgePath.length; i += 2) bridge.push(point(bridgePath.slice(i, i + 2)))
    for (const [s, q, j] of [
      [0, 36.5, -1],
      [65 * S, -54.5, 1],
    ]) {
      start(point(bridgePoint(s, q)), atan2(25, 60) + (j * pi) / 2)
      mount(true)
      if (!riding) throw Error('天桥入口外无法骑行')
      keys = { KeyW: true }
      for (let i = 0; i < 150; i++) simulate(dt)
      if (onBridge(x, z) || bridgeHeight(x, z) > 0) throw Error('骑车冲上天桥')
      mount(false)
      const path = j === -1 ? bridge : [...bridge].reverse()
      const peak = ride(path, '天桥步行')
      if (abs(peak - 5.85) > 0.015 || floorAt(x, z) > 0.05 || riding) throw Error('天桥高度或落地异常')
      mount(true)
      if (riding) throw Error('天桥上不应允许骑车')
      home()
    }
    const cross = []
    for (let i = 0; i < streetPath.length; i += 2) cross.push(point(streetPath.slice(i, i + 2)))
    for (const path of [cross, [...cross].reverse()]) {
      if (ride(path, '天桥旁过街线') > 0.01) throw Error('地面过街误上天桥')
      const [a, b] = path[0],
        [u, w] = path.at(-1)
      const navPath = findPath(a, b, { x: u, z: w })
      if (ride([[a, b], ...navPath.map((p) => [p.x, p.z])], '骑行导航过街') > 0.01)
        throw Error('骑行导航误上天桥')
    }
    const trail = roads.find(({ name, p }) => name === '林间步道' && p[0] === 586).p
    const path = []
    for (let i = 0; i < trail.length; i += 2) path.push(point(trail.slice(i, i + 2)))
    const peak = ride(path, '林间步道')
    if (peak < 9 || floorAt(x, z) > 0.05) throw Error('生活区山顶或步道高度异常')
    // From the roundabout to the landing, across the spine to the
    // river and back down to the southern bridge, in both directions.
    function westPath(name) {
      const { p } = roads.find((r) => r.name === name)
      const points = []
      for (let i = 0; i < p.length; i += 2) points.push(point(p.slice(i, i + 2)))
      return points
    }
    const ridge = westPath('西岸山脊')
    const west = [
      ...westPath('西岸林道'),
      ...ridge.slice(1),
      ...ridge.slice(0, -1).reverse(),
      ...westPath('西岸南坡').slice(1),
      ...westPath('西岸山脚').slice(1),
      ...westPath('西岸小桥').slice(1),
      point([364, 1028]),
    ]
    let westHigh = 0
    for (const byBike of [true, false]) {
      mount(byBike)
      if (riding !== byBike) throw Error('西岸下车切换失败')
      westHigh = ride(byBike ? west : west.slice().reverse(), '谷河西岸')
      if (westHigh < 16 || floorAt(x, z) > 0.05) throw Error('西岸地形或小桥接地异常')
    }
    const level = floorAt(U(242), W(967))
    for (const j of [-1, 1])
      for (const [u, w] of [
        [242 + j * 4.6, 967],
        [242, 967 + j * 4.6],
      ]) {
        if (abs(floorAt(U(u), W(w)) - level) > 0.01) throw Error('西岸圆台边缘不平')
      }
    if (!collision(U(360), W(915)) || !collision(U(350.2), W(897)))
      throw Error('谷河水线或山脊尽头未封闭')
    home()
    // The centres of the paired wings are open at ground level.
    for (const [u, w, a] of [
      [649, 1046, 0.08],
      [726, 1241, 0.092],
      [627, 1376, 0.582],
    ]) {
      const ends = [-1, 1].map((j) => [U(u) + j * 14.3 * sin(a), W(w) + j * 14.3 * cos(a)])
      ride(ends, '宿舍底层')
    }
    state.found = state.found.filter((id) => id !== 2)
    updateRoute()
    angleIndex = visits.findIndex(([name]) => name === '一饭门前')
    visit()
    const go = (frames) => {
      keys = { KeyW: true }
      for (let n = 0; n < frames; n++) simulate(dt)
      keys = {}
    }
    go(160)
    const d = () => doorCoords(x, z)[1]
    if (!riding || d() > -4.61 || d() < -5.22 || !state.found.includes(2))
      throw Error('一饭打卡或骑行边界异常 ' + d())
    expectRoaming()
    mount(false)
    const levels = new Set()
    for (let i = 0; i < 120; i++) {
      go(1)
      levels.add(floorAt(x, z))
    }
    if (![0.15, 0.3, 0.45].every((h) => levels.has(h))) throw Error('一饭门口三级台阶异常')
    go(100)
    tilt = -0.3
    draw()
    if (d() < 9 || region() !== '第一食堂 · 就餐区' || cam.position.y >= 4.5)
      throw Error('一饭入口或镜头异常 ' + [d(), cam.position.y])
    mount(true)
    if (riding) throw Error('一饭室内可骑行')
    const inside = (q, z) => point(diningPoint(q, z))
    // No teleport between waypoints. Visit the serving line, test the
    // counters and furniture, then take both pairs of switchbacks on foot.
    let stairCount = 0
    function walkTo(q, d, expected) {
      const [X, Z] = inside(q, d)
      keys = { KeyW: true }
      const budget = 90 + Math.ceil(hypot(x - X, z - Z) / 0.035)
      for (let i = 0; hypot(x - X, z - Z) > 0.06; i++) {
        if (i > budget) throw Error('一饭步行受阻 ' + [q, d, ...doorCoords(x, z), indoorY])
        const before = floorAt(x, z)
        yaw = atan2(X - x, Z - z)
        simulate(dt)
        const dy = abs(before - floorAt(x, z))
        if (dy > 0.17) throw Error('一饭楼梯断层 ' + [dy, ...doorCoords(x, z)])
        const [side, depth] = doorCoords(x, z)
        if (dy > 0.1 && side < -10.8 && depth > 0 && depth < 34.5) stairCount++
      }
      keys = {}
      if (abs(indoorY - expected) > 0.01 || abs(walker.p.position.y - expected) > 0.01)
        throw Error('一饭层高异常 ' + [q, d, expected, indoorY])
    }
    walkTo(0, 12.73, 0.45)
    walkTo(11.35, 12.73, 0.45)
    yaw = view = (-137 * pi) / 180
    go(90)
    if (d() < 10.23 || d() > 10.61 || !collision(...inside(-3.61, 5.61)))
      throw Error('一饭餐桌或档口碰撞异常 ' + d())
    walkTo(11.35, 12.73, 0.45)
    walkTo(0, 12.73, 0.45)
    walkTo(0, -2.08, 0.45)
    walkTo(-17.54, -2.08, 0.45)
    if (!collision(...inside(-16.65, 3))) throw Error('外梯中央扶手可穿过')
    // Use the common landing in both directions. The second pair switches
    // back above the first flight at the same X/Z without changing floors.
    for (const direction of [1, -1]) {
      const loc = (d) => (direction > 0 ? d : 34.5 - d)
      const outer = -17.54,
        inner = -12.75
      const landing = (y) => {
        walkTo(outer, 17.25, y)
        walkTo(-4.9, 17.25, y)
        if (!region().includes(y > 8 ? '三楼' : '二楼')) throw Error('食堂楼层定位 ' + region())
        mount(true)
        if (riding) throw Error('高层可以骑车')
        if (!collision(...inside(-3.61, 5.61)) || !collision(...inside(0, 0)))
          throw Error('楼上餐桌或窗户穿透')
        if (y > 8 && direction === 1) {
          walkTo(0, 17.25, y)
          walkTo(0, 12.73, y)
          walkTo(16.22, 12.73, y)
          walkTo(16.22, 21.61, y)
          walkTo(39, 21.61, y)
          walkTo(41.6, 34.5, y)
          // Walk the entire east wing to the lit wall, without using a view jump.
          const aisle = (q, d) => walkTo(...fromEast(q, d), y)
          aisle(0, -11.34)
          aisle(40.18, -11.34)
          aisle(40.18, -9)
          if (!collision(...inside(...fromEast(51, -9)))) throw Error('五饭灯墙无碰撞')
          aisle(40.18, -11.34)
          aisle(0, -11.34)
          walkTo(41.6, 34.5, y)
          walkTo(39, 21.61, y)
          walkTo(16.22, 21.61, y)
          walkTo(16.22, 12.73, y)
          walkTo(0, 12.73, y)
          walkTo(0, 17.25, y)
        }
        walkTo(inner, 17.25, y)
      }
      const climb = (q, d, y) => {
        walkTo(q, loc(d), y)
        view = yaw
        draw()
        if (cam.position.y < indoorY + 0.53 || cam.position.y > indoorY + 3.79)
          throw Error('外梯镜头穿板')
      }
      walkTo(outer, loc(0.47), 0.45)
      climb(outer, 3.17, 1.575)
      walkTo(outer, loc(7.16), 2.7)
      climb(outer, 10.63, 3.825)
      landing(storey(1))
      climb(inner, 10.63, 6.075)
      walkTo(inner, loc(7.16), 7.2)
      walkTo(outer, loc(7.16), 7.2)
      climb(outer, 10.63, 8.325)
      landing(storey(2))
      walkTo(outer, 17.25, storey(2))
      walkTo(outer, loc(7.16), 7.2)
      walkTo(inner, loc(7.16), 7.2)
      walkTo(inner, 17.25, storey(1))
      walkTo(outer, 17.25, storey(1))
      walkTo(outer, loc(7.16), 2.7)
      walkTo(outer, loc(0.47), 0.45)
      // Switch sides below the new centre rail, cross the gallery, then
      // descend the corresponding lane at the other end.
      const otherLane = -15.76
      walkTo(outer, loc(-1.68), 0.45)
      walkTo(otherLane, loc(-1.68), 0.45)
      walkTo(otherLane, 17.25, storey(1))
      walkTo(otherLane, loc(36.29), 0.45)
      if (direction === 1) {
        walkTo(otherLane, 39.82, 0)
        walkTo(otherLane, 36.29, 0.45)
      }
      walkTo(outer, loc(36.29), 0.45)
    }
    if (stairCount !== 336) throw Error('一饭外梯上下级数 ' + stairCount)
    walkTo(-17.54, -2.09, 0.45)
    walkTo(-7.2, -2.09, 0.45)
    walkTo(-7.2, 2.38, 0.45)
    walkTo(-7.2, -2.09, 0.45)
    walkTo(0, -2.09, 0.45)
    walkTo(0, -7.9, 0)
    // Check the continuous incline alongside the three-step main approach.
    walkTo(0, -10.04, 0)
    walkTo(2.74, -10.04, 0)
    walkTo(2.74, -5.92, 0.225)
    walkTo(2.74, -2.71, 0.45)
    walkTo(2.74, -10.04, 0)
    mount(true)
    if (!riding || d() > -6 || floorAt(x, z) !== 0 || state.found.filter((id) => id === 2).length !== 1)
      throw Error('一饭出门、取车或重复打卡异常')
    // Ride up to the east entrance. Then take the three stairwells without
    // using visit() to change floors, and leave through the other facades.
    angleIndex = visits.findIndex(([name]) => name === '三饭东门')
    visit()
    go(134)
    const atThird = (q, d) => point(thirdPoint(q, d))
    // The right wing has a real door. Closing the play must put the collider
    // back for the next visitor, without sealing the front aisle.
    const wingY = storey(2)
    const inWing = (q, d) => collision(...atThird(q, d), 0, -0.14, wingY)
    if (!inWing(26.33, 24.14) || wingDoor.base !== wingY) throw Error('礼堂暗门初始穿透')
    try {
      wingDoor.base = wingY + 2.7
      for (const [q, d] of [
        [26.33, 22.7],
        [26.33, 25.73],
        [19.76, 24.14],
        [22.38, 20.77],
        [22.38, 27.5],
        [25.59, 22.32],
        [20.44, 24.14],
      ]) {
        if (!inWing(q, d)) throw Error('排练室墙面或桌体穿透 ' + [q, d])
      }
      const path = [
        [42, 11.74],
        [42, 24.14],
        [28.64, 24.14],
        [24.45, 24.14],
        [24.13, 23.54],
        [22.41, 25.15],
        [22.41, 23.13],
        [22.43, 24.14],
      ]
      for (let i = 1; i < path.length; i++) {
        const [a, b] = path[i - 1],
          [x, z] = path[i]
        for (let j = 0; j <= 80; j++)
          if (inWing(a + ((x - a) * j) / 80, b + ((z - b) * j) / 80))
            throw Error('礼堂通道受阻 ' + [i, j])
      }
    } finally {
      wingDoor.base = wingY
    }
    if (!inWing(26.33, 24.14)) throw Error('礼堂暗门未重新锁定')
    const [stopX, stopZ] = atThird(56, -3.53)
    if (!riding || hypot(x - stopX, z - stopZ) > 0.49 || indoorY) throw Error('三饭门前骑行越界')
    mount(false)
    let stairTreads = 0
    function walk3(q, d, expected = 0.45) {
      const [X, Z] = atThird(q, d)
      const budget = 90 + Math.ceil(hypot(x - X, z - Z) / 0.033)
      keys = { KeyW: true }
      for (let i = 0; hypot(x - X, z - Z) > 0.06; i++) {
        if (i > budget) throw Error('三饭步行受阻 ' + [q, d, mu(x), mw(z), indoorY])
        const y = indoorY
        yaw = view = atan2(X - x, Z - z)
        simulate(dt)
        const dy = abs(y - indoorY)
        if (dy > 0.17) throw Error('三饭台阶断层 ' + [q, d, dy])
        if (dy > 0.156) stairTreads++
      }
      keys = {}
      if (abs(indoorY - expected) > 0.01 || abs(walker.p.position.y - expected) > 0.01)
        throw Error('三饭高度异常 ' + [q, d, expected, indoorY])
    }
    function followFrame(transform, q, d, y) {
      const p = localFrame(transform, q, d)
      walk3(p.x, p.z, y)
    }
    function staircase3(t) {
      const lane = (q, d, y) => followFrame(t, q, d, y)
      const guard = localFrame(t, 2, 3)
      if (!collision(...atThird(guard.x, guard.z))) throw Error('三饭楼梯中央扶手可穿过')
      for (const [f, to] of [
        [0, 1],
        [1, 2],
        [2, 1],
        [1, 0],
      ]) {
        const up = f < to,
          a = up ? 1.5 : 4.5,
          b = 6 - a,
          half = (storey(f) + storey(to)) / 2
        lane(-1.94, a, storey(f))
        lane(6.12, a, half)
        tilt = -0.17
        draw()
        if (cam.position.y < half + 0.49 || cam.position.y > half + 3.75)
          throw Error('三饭转角相机穿楼板')
        lane(6.12, b, half)
        lane(-1.94, b, storey(to))
        if (!region().includes(['第三食堂', '第四食堂', '活动中心'][to]))
          throw Error('三饭楼层定位 ' + region())
        mount(true)
        if (riding) throw Error('三饭楼内可骑车')
        if (t === stairs3[0] && to === 2) {
          // Replay the actual evacuation markers in both directions.
          const path = escapePath()
          for (const p of path.slice(0, 3).reverse()) walk3(p.q, p.d, p.level)
          for (const p of path.slice(1)) walk3(p.q, p.d, p.level)
          for (const p of path.slice(2, -1).reverse()) walk3(p.q, p.d, p.level)
          walk3(42, 8.9, 9.45)
          walk3(42, 24.5, 9.45)
          if (!collision(...atThird(42, 27))) throw Error('三楼舞台无碰撞')
          walk3(28.64, 24.14, 9.45)
          const parked = [x, z]
          press('KeyR')
          if (!theatre.active || !document.querySelector('#seventh .act-ticket'))
            throw Error('右幕检票灯无法调查')
          document.querySelector('#seventh [data-act="flip"]').click()
          document.querySelector('#seventh [data-act="enter"]').click()
          theatre.frame(1 / 30)
          if (!theatre.playing || theatre.pose()[5] !== storey(2)) throw Error('剧场机位楼层错误')
          document.querySelector('#seventh [data-act="menu"]').click()
          document.querySelector('#seventh [data-act="leave"]').click()
          if (
            theatre.active ||
            hypot(x - parked[0], z - parked[1]) > 0.01 ||
            riding ||
            indoorY !== storey(2)
          )
            throw Error('离场后校园位置改变')
          walk3(42, 24.14, 9.45)
          walk3(42, 8.9, 9.45)
        }
      }
    }
    walk3(56, -2.51, 0.15)
    walk3(56, -2.1, 0.3)
    walk3(56, 20.74)
    if (!collision(...atThird(58.6, 17.73)) || !collision(...atThird(56, 31.89)))
      throw Error('三饭卡座或档口无碰撞')
    walk3(56, 8.87)
    walk3(41.54, 8.87)
    staircase3(stairs3[0])
    walk3(41.54, 8.87)
    walk3(12.79, 8.87)
    walk3(12.79, 15.26)
    staircase3(stairs3[2])
    walk3(12.79, 15.26)
    walk3(12.79, 8.87)
    for (const q of [67.5, 85.5, 91]) {
      walk3(q, 8.87)
      walk3(q, -4.42, 0)
      walk3(q, 8.87)
    }
    walk3(94.86, 8.39)
    if (!region().includes('弧形厅') || !collision(...atThird(102.78, 8)))
      throw Error('三饭弧形厅或玻璃窗异常')
    walk3(76.47, 8.52)
    walk3(76.47, 21.4)
    staircase3(stairs3[1])
    walk3(79.46, 24)
    walk3(78.1, 26.3)
    const side = porches[1].side
    followFrame(side, 26, 5.13)
    followFrame(side, 26, -4.5, 0)
    followFrame(side, 33.5, -4.5, 0)
    followFrame(side, 33.5, 5.1)
    followFrame(side, 26, 5.13)
    walk3(77.92, 26.32)
    walk3(77.92, 20.78)
    walk3(18, 20.78)
    walk3(18, 25.63)
    walk3(13.4, 25.63)
    followFrame(porches[2].side, 41, 7)
    followFrame(porches[2].side, 41, -4.5, 0)
    mount(true)
    if (!riding || stairTreads !== 448) throw Error('三饭取车或楼梯总级数异常 ' + stairTreads)
    for (const label of ['三饭东侧楼梯', '三饭西侧楼梯', '三饭北侧楼梯']) {
      angleIndex = visits.findIndex(([name]) => name === label)
      visit()
      go(215)
      if (riding || abs(indoorY - 2.7) > 0.01) throw Error(label + '直行未到半层平台')
    }
    home()
    // The two red construction areas and the intervening closed street must
    // stay impassable, including after route smoothing in either direction.
    const closed = [
      [488, 1267],
      [511, 1350],
      [541, 1386],
      [601, 1346],
      [567, 1311],
      [511, 1307],
      [751, 1444],
    ]
    for (const p of closed) {
      if (terrain(...p) >= 46 || !collision(...point(p))) throw Error('施工区仍可通行 ' + p)
    }
    for (const pos of [
      [636.1, 1310.2],
      [640, 1314],
    ]) {
      start(point(pos), (134 * pi) / 180)
      tilt = 0.247
      draw()
      const X = cam.position.x,
        Z = cam.position.z
      if (terrain(mu(X), mw(Z)) < 46 || collision(X, Z, cam.position.y))
        throw Error('三饭门口的镜头穿过施工围挡 ' + [mu(X), mw(Z)])
    }
    const detours = [
      [8, 9],
      [9, 8],
      [2, 9],
      [9, 2],
    ]
    for (const [from, to] of detours) {
      start([poi[from].x, poi[from].z], 0)
      const way = findPath(x, z, poi[to])
      const points = [[x, z], ...way.map((p) => [p.x, p.z])]
      // Cross east of the fence at w=1310. Do not use the old diagonal road.
      let outside = false
      for (let i = 1; i < points.length; i++) {
        const [a, b] = points[i - 1],
          [A, B] = points[i]
        const n = max(1, Math.ceil(hypot(A - a, B - b) / 0.46))
        for (let k = 0; k <= n; k++) {
          const X = lerp(a, A, k / n),
            Z = lerp(b, B, k / n)
          if (collision(X, Z)) throw Error('施工绕行碰撞 ' + [from, to, mu(X), mw(Z)])
          if (abs(mw(Z) - 1310) < 0.5 && mu(X) > 630) outside = true
        }
      }
      if (!outside) throw Error('导航未绕到工地东侧 ' + [from, to])
      ride(points, '施工绕行')
    }
    // Follow the streets, not a direct chord across the island or the construction zone.
    home()
    const island = roads.filter((r) => r.name === '生活区环岛')
    if (island.length !== 3) throw Error('缺少环岛或至善园分隔车道')
    for (const { p } of island) {
      const points = []
      for (let i = 0; i < p.length; i += 2) points.push(point(p.slice(i, i + 2)))
      ride(points, '环岛与至善园车道')
    }
    for (const [u, w] of [
      [741, 1369.6],
      [804, 1365.5],
    ]) {
      if (terrain(u, w) >= 152 || terrain(u, w + 7.5) < 248 || terrain(u, w - 7.5) < 248)
        throw Error('棕榈绿带与两侧车道的地表错位 ' + u)
    }
    if (terrain(773, 1369) < 248 || terrain(698, 1371) < 152 || !collision(...point([690, 1371])))
      throw Error('宿舍十字口、环岛步道或中心灯柱异常')
    for (const route of [
      [
        [632, 1115],
        [635, 1159],
        [600, 1161],
        [559, 1198],
        [544, 1208],
        [562, 1229],
        [581, 1255],
      ],
      [
        [581, 1255],
        [639, 1232],
        [679, 1217.2],
        [682, 1268],
        [690, 1348],
      ],
      [
        [690, 1348],
        [677, 1352],
        [665, 1337],
        [638.5, 1309.8],
        [607, 1277.8],
        [581, 1255],
      ],
    ])
      ride(route.map(point), '明德园、一饭与三饭绕行')
    mount(false)
    if (riding) throw Error('无法下车进入环岛步道')
    ride(
      [
        [707, 1371],
        [697.4, 1371],
      ].map(point),
      '环岛步道',
    )
    ride(
      [
        [588, 1264.5],
        [604, 1280.7],
        [635.5, 1312.7],
        [653, 1330.4],
      ].map(point),
      '三饭西侧围挡旁的红砖步道',
    )
    const halls = new Set()
    for (const {
      hall,
      p: [u, w, X, Z],
    } of dormWalks) {
      halls.add(hall.join(','))
      const route = [point(hall), point([u, w]), point([X, Z])]
      ride(route, '架空层至宿舍支路')
      ride(route.reverse(), '宿舍支路至架空层')
      const n = Math.ceil(hypot(X - u, Z - w))
      for (let i = 0; i <= n; i++) {
        if (terrain(lerp(u, X, i / n), lerp(w, Z, i / n)) < 152)
          throw Error('宿舍路面中断 ' + [u, w, X, Z])
      }
    }
    if (halls.size !== 24 || dormWalks.length !== 47) throw Error('开放宿舍步行路网不完整')
    home()
    return {
      dormWalks: dormWalks.length,
      detours: detours.length,
      tunnelLow: lowest,
      tunnelMaxError: Number(deviation.toFixed(3)),
      stairFlights: tunnelStairs.length * 2,
      bridgeHigh: bridgeHeight(...point(bridgePoint(36))),
      streetCrossings: 4,
      deckCrossings,
      hillHigh: peak,
      westHigh: Number(westHigh.toFixed(2)),
      diningSteps: 3,
      diningStairTreads: stairCount,
      diningFloors: 3,
      thirdHallStairTreads: stairTreads,
      thirdHallDoors: porches.flatMap((p) => p.doors).length,
      arcades: 3,
    }
  }
  function schoolTest() {
    let flights = 0,
      crossings = 0,
      entrances = 0,
      rooms = 0
    const dt = 1 / 60
    function startAt(frame, q, d, level = 0) {
      home()
      const p = localFrame(frame, q, d)
      x = p.x
      z = p.z
      indoorY = level
      mount(false)
      v = 0
      simulate(0)
      if (collision(x, z)) throw Error('筱园起点受阻 ' + [mu(x), mw(z), indoorY])
    }
    function walk(t, q, d, y) {
      const end = localFrame(t, q, d)
      const budget = 65 + Math.ceil(hypot(x - end.x, z - end.z) / 0.039)
      keys = { KeyW: true }
      for (let i = 0; hypot(x - end.x, z - end.z) > 0.061; i++) {
        if (i > budget)
          throw Error('筱园步行受阻 ' + [q, d, mu(x), mw(z), indoorY, mu(end.x), mw(end.z), y])
        yaw = view = atan2(end.x - x, end.z - z)
        const before = floorAt(x, z)
        simulate(dt)
        if (abs(walker.p.position.y - before) > 0.202)
          throw Error('筱园楼板跳变 ' + [q, d, mu(x), mw(z), before, indoorY])
      }
      keys = {}
      if (abs(indoorY - y) > 0.015) throw Error('筱园落点错误 ' + [q, d, y, indoorY])
    }
    function stairs(w, well, from, to) {
      const dir = Math.sign(to - from)
      const lane = dir * 1.44
      for (let i = from; i !== to; i += dir) {
        const y = w.base + i * pitchY,
          half = y + (dir * pitchY) / 2
        walk(well, -2.35, lane, y)
        walk(well, 6.41, lane, half)
        walk(well, 6.41, -lane, half)
        walk(well, -2.35, -lane, y + dir * pitchY)
        flights += 2
      }
    }
    for (const w of wings) {
      for (const door of w.doors) {
        const [a, b, c, d] = door.path
        startAt(door.t, 0, hypot(c - a, d - b) * S)
        walk(door.t, 0, -1.97, w.base)
        mount(true)
        if (riding) throw Error('室内可以骑车 ' + w.id)
        walk(door.t, 0, door.length + 1.48, 0)
        for (const side of [-1, 1]) {
          const offset = side * (door.halfWidth - 0.98)
          startAt(door.t, offset, door.length + 1.06)
          walk(door.t, offset, -0.84, w.base)
          walk(door.t, offset, door.length + 1.06, 0)
        }
        entrances++
      }
      for (let i = 0; i < storeys; i++) {
        const y = w.base + i * pitchY
        const rail = localFrame(w.t, hall, 5.92)
        if (i && !collision(rail.x, rail.z, 0, 0, y)) throw Error('筱园外廊缺少护栏 ' + w.id + i)
        for (const { gate, n } of w.rooms) {
          startAt(w.t, gate, 4, y)
          walk(w.t, gate, 0.09, y)
          if (!region().includes(roomNumber(w.id, i, n))) throw Error('筱园门牌与室内定位不符')
          walk(w.t, gate, 4, y)
          rooms++
        }
        if (w.id === 'A') {
          const passage = localFrame(w.t, hall, -5.91)
          if (i >= 2) {
            if (!collision(passage.x, passage.z, 0, 0, y)) throw Error('报告厅屋顶缺少外墙')
          } else {
            startAt(w.t, hall, 4, y)
            walk(w.t, hall, annex.back + 2.5, y)
            if (!i) {
              const high = y + annex.rows * riser
              walk(w.t, 81, annex.back + 2.5, y)
              walk(w.t, 81, annex.middle - annex.aisle, y)
              walk(w.t, 58.43, annex.middle - annex.aisle, high)
              walk(w.t, 58.43, annex.middle + annex.aisle, high)
              walk(w.t, 81, annex.middle + annex.aisle, y)
            } else {
              const wall = localFrame(w.t, annex.lobby, annex.back + 2.5)
              if (!collision(wall.x, wall.z)) throw Error('研讨室外墙缺失')
            }
            if (!region().includes(i ? '案例研讨室' : '模拟法庭')) throw Error('筱园附楼楼层不符')
            rooms++
          }
        }
      }
      for (const well of [w.east, w.west]) {
        const guard = localFrame(well, 2.3, 0)
        startAt(well, -2.35, 1.44, w.base)
        if (!collision(guard.x, guard.z)) throw Error('筱园楼梯中线缺失')
        stairs(w, well, 0, storeys - 1)
        if (!region().includes(storeys + ' 楼')) throw Error('筱园楼层标记丢失')
        stairs(w, well, storeys - 1, storeys)
        if (!region().includes('天台')) throw Error('天台标记丢失')
        stairs(w, well, storeys, 0)
      }
    }
    for (const link of links) {
      for (let i = 0; i < storeys; i++) {
        const a = link.from.base + i * pitchY,
          b = link.to.base + i * pitchY
        startAt(link.t, -1.86, 0, a)
        walk(link.t, link.length + 1.86, 0, b)
        walk(link.t, -1.86, 0, a)
        crossings += 2
      }
    }
    const [c, b, a] = wings
    // Stay outdoors through both crossings, in both directions.
    const path = []
    for (let i = 0; i < courtPath.length; i += 2)
      path.push({ x: U(courtPath[i]), z: W(courtPath[i + 1]), a: 0 })
    startAt(path[0], 0, 0)
    for (const p of path.slice(1)) walk(p, 0, 0, 0)
    for (const p of path.reverse().slice(1)) walk(p, 0, 0, 0)
    for (const link of links.slice(0, 2)) {
      entrances += link.steps?.length ?? 0
      for (const side of [-1, 1]) {
        const edge = localFrame(link.t, link.crossing, side * link.half)
        if (collision(edge.x, edge.z, 0, 0, 0)) throw Error('架空层开口受阻')
        if (link.ramp) {
          const wall = localFrame(link.t, link.crossing - 5, side * link.half)
          if (!collision(wall.x, wall.z, 0, 0, 0)) throw Error('谷河廊缺少侧墙')
          const mid = localFrame(link.t, link.crossing, side * (link.half + link.ramp.run / 2))
          for (const height of [roadHeight, floorAt]) {
            if (
              abs(height(edge.x, edge.z) - link.ramp.rise) > 0.01 ||
              abs(height(mid.x, mid.z) - link.ramp.rise / 2) > 0.01
            )
              throw Error('谷河廊过路坡道高度错误')
          }
        }
        for (let floor = 1; floor < storeys; floor++)
          if (!collision(edge.x, edge.z, 0, 0, c.base + floor * pitchY))
            throw Error('跨院连廊上层缺少护栏')
      }
    }
    if (links[0].steps.some((door) => door.steps !== 3)) throw Error('内院入口应为三级台阶')
    for (let q = 0; q <= links[1].length; q += 0.25) {
      const p = localFrame(links[1].t, q, 0)
      if (abs(floorAt(p.x, p.z, 0) - b.base) > 0.01) throw Error('谷河廊地面不平')
    }
    // The B stair tower must not interrupt the riverside route on the top floor.
    const high = (storeys - 1) * pitchY
    startAt(a.bend, 0, river, a.base + high)
    walk(b.bend, 0, river, b.base + high)
    walk(c.bend, 0, river, c.base + high)
    // Reproduce the sight line through both hanging signs on the steeper
    // gallery. The overhead sign starts 2.515 m above the sloping deck.
    const link = links[2]
    for (const dir of [-1, 1]) {
      const s = dir > 0 ? 6.71 : link.length - 6.71
      startAt(link.t, s, 0, link.from.base + s * link.slope + pitchY)
      v = 5
      yaw = view = link.t.a + (dir * pi) / 2
      tilt = 0.09
      draw()
      const eye = cam.position
      const clearance = eye.y - schoolHeight(eye.x, eye.z, indoorY)
      if (!walker.p.visible || clearance < 1.25 || clearance > 2.39)
        throw Error('跨院连廊镜头被吊牌遮挡 ' + clearance)
    }
    // One continuous trip from the C entrance, upstairs to an open
    // seminar room, through both bridges and down to the river at A.
    const y = c.base + pitchY
    startAt(c.t, hall, 19.4)
    mount(true)
    yaw = view = pi
    keys = { KeyW: true }
    for (let i = 0; i < 150; i++) simulate(dt)
    if (!riding || indoorY || z < c.t.z + depth + c.doors[0].length + 0.65)
      throw Error('骑车越过筱园台阶')
    mount(false)
    v = 0
    walk(c.t, hall, 4, c.base)
    walk(c.east, -2.35, 5.02, c.base)
    stairs(c, c.east, 0, 1)
    walk(c.east, -2.35, 5.02, y)
    walk(c.t, 22.83, 4, y)
    walk(c.t, 22.83, -1.23, y)
    walk(c.t, 22.83, 4, y)
    walk(c.t, hall, 4, y)
    walk(b.t, 0, 4, b.base + pitchY)
    walk(b.t, hall, 4, b.base + pitchY)
    walk(a.t, 0, 4, a.base + pitchY)
    walk(a.t, 0, 0, a.base + pitchY)
    stairs(a, a.west, 1, 0)
    walk(a.bend, -4.4, -3.3, a.base)
    walk(a.bend, -4.4, river, a.base)
    walk(a.bend, 0, river, a.base)
    walk(a.doors[1].t, 0, a.doors[1].length + 1.5, 0)
    home()
    // A constant draw places superfish exactly 23 m ahead on a clear paved tile.
    const spot = route.find(
      (p) =>
        terrain(mu(p.x), mw(p.z)) >= 220 && !isEntry(p.x, p.z, 1) && !collision(p.x, p.z, 0, 0.6, 0),
    )
    let hits = 0,
      blocked = true
    const visitor = createSuperfish(
      {
        collision: (...args) => (blocked && args[2] > 0) || collision(...args),
        isEntry,
        roadHeight,
        toast: () => {},
        teleport() {
          hits++
          sendToD504()
        },
      },
      () => 0.5,
    )
    x = spot.x
    z = spot.z - 23
    for (let i = 0; i < 190; i++) visitor.step(0.1, true, x, z, 0)
    if (visitor.position) throw Error('superfish 提前出现')
    for (let i = 0; i < 35; i++) visitor.step(0.1, true, x, z, 0)
    const p = visitor.position
    if (
      !p ||
      hypot(p.x - spot.x, p.z - spot.z) < 1 ||
      terrain(mu(p.x), mw(p.z)) < 220 ||
      collision(p.x, p.z)
    )
      throw Error('superfish 未沿路跳跃')
    x = p.x
    z = p.z - 2
    for (let i = 0; i < 12; i++) visitor.step(0.1, true, x, z, 0)
    if (hits) throw Error('superfish 隔墙攻击')
    blocked = false
    for (let i = 0; i < 12; i++) visitor.step(0.1, true, x, z, 0)
    simulate(0)
    if (
      hits !== 1 ||
      visitor.position ||
      riding ||
      collision(x, z) ||
      !region().includes('D504') ||
      superfishAllowed()
    )
      throw Error('superfish 传送落点异常 ' + [hits, region()])
    walk(b.t, b.rooms[3].gate, 4, b.base + 4 * pitchY)
    home()
    return { flights, crossings, entrances, rooms }
  }
  const [roadCount, samples, errors] = scan()
  const [legs, progress] = tour()
  window.testResults = {
    roadCount,
    samples,
    errors,
    legs: legs.length,
    stops: progress.found.length,
    steps: stepsTest(),
    southHeight: verifySouth(),
    surroundings: surroundingsTest(),
    school: schoolTest(),
    interiors: buildingTest({ blocks, collision, indoorHeight, floorAt, isEntry }),
    living: livingTest(),
    movement: movementTest(),
    jump: jumpTest(),
    car: gtTest(),
    interaction: interactionTest(),
    campus: campusTest(),
  }
}
