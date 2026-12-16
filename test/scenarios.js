function runScenarios() {
  function scan() {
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
  function tour() {
    const results = []
    for (let i = 0; i < 3; i++) follow(results)
    if (state.step !== 3) throw Error('quest')
    for (let i = 3; i < 12; i++) {
      select(i)
      follow(results)
    }
    if (state.found.length !== 12) throw Error('collection')
    home()
    $('race').click()
    for (let i = 0; i < route.length; i++) follow(results)
    if (!state.best || race >= 0) throw Error('race')
    return [results, state]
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
    state.step = 0
    state.found = []
    next()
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
    walk(290)
    draw()
    if (southPitch(x, z) === 0 || abs(floorAt(x, z) - 2.1) > 0.16)
      throw Error('步行未到达南门休息平台 ' + z)
    mount(true)
    if (riding) throw Error('楼梯上可召回车辆')
    walk(200)
    draw()
    const h = floorAt(x, z)
    if (abs(h - 4.2) > 1e-6 || cam.position.y <= h + 1.35 || cam.position.y > southCeiling)
      throw Error('门廊高度或视角异常 ' + JSON.stringify([x, z, h, cam.position.y]))
    walk(270)
    draw()
    if (!atLockers(x, z) || state.step !== 1 || !state.found.includes(0)) throw Error('未能在南门取书')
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
    // From the south exit, finish the same delivery route. Revisiting the north
    // marker afterwards must not grant a second pickup or reset the quest.
    yaw = 0
    v = 0
    walk(58)
    follow()
    follow()
    if (state.step !== 3) throw Error('南门取书后未能完成跑腿任务')
    select(0)
    follow()
    if (state.step !== 3 || state.found.filter((id) => id === 0).length !== 1)
      throw Error('两门取书重复计数')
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
  }
}
