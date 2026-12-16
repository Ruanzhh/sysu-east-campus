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

  function tour() {
    let results = [],
      dt = 1 / 60
    function travel(X, Z) {
      let count = 0
      while (hypot(X - x, Z - z) > 0.37 && count++ < 7000) {
        yaw = atan2(X - x, Z - z)
        keys = { KeyW: true }
        simulate(dt)
      }
      if (count >= 7000) throw Error('blocked at ' + x + ' ' + z + ' going to ' + X + ' ' + Z)
    }
    function follow() {
      const p = aim
      let way = pathToGoal()
      results.push([p.name, way.length])
      for (let goal of way) travel(goal.x, goal.z)
      if (p === aim) throw Error('no progress at ' + p.name)
    }
    for (let i = 0; i < 3; i++) follow()
    if (state.step !== 3) throw Error('quest')
    for (let i = 3; i < 12; i++) {
      select(i)
      follow()
    }
    if (state.found.length !== 12) throw Error('collection')
    home()
    $('race').click()
    for (let i = 0; i < route.length; i++) follow()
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
    walk(220)
    draw()
    const h = floorAt(x, z)
    if (h < 1 || h > 1.1) throw Error('南门台阶高度异常')
    mount(true)
    if (riding) throw Error('门廊内可召回车辆')
    walk(275)
    draw()
    if (!atLockers(x, z) || state.step !== 1 || !state.found.includes(0)) throw Error('未能在南门取书')
    if (!collision(4, 91) || collision(0, 91)) throw Error('南门玻璃隔断碰撞异常')
    yaw = 0
    v = 0
    walk(460)
    if (z < 100 || floorAt(x, z) !== 0) throw Error('无法离开南门')
    mount(true)
    yaw = pi
    v = 0
    walk(220)
    if (!riding || z < 98.7) throw Error('车辆驶上南门台阶')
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
