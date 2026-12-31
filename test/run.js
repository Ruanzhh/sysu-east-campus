import { launchGameBrowser } from './browser.js'
import { strict as assert } from 'node:assert'
import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { offlineHtml } from '../scripts/bundle.js'
await mkdir('dist', { recursive: true })
const browser = await launchGameBrowser()
try {
  for (const test of [true, false]) {
    const file = test ? 'dist/scenarios.html' : 'dist/东校漫游.html'
    await writeFile(file, await offlineHtml({ test }))
    const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.stack))
    if (!test)
      await page.addInitScript(() => {
        if (!localStorage.getItem('east_routes_v2'))
          localStorage.setItem(
            'east_routes_v2',
            JSON.stringify({ best: 125, found: [2, 7], sound: false, step: 1 }),
          )
      })
    // The scenario page runs the entire WebGL regression suite before load.
    await page.goto(pathToFileURL(file).href, { timeout: test ? 180000 : 90000 })
    assert.deepEqual(errors, [])
    if (test) {
      const result = await page.evaluate(() => window.testResults)
      assert.ok(result)
      const { roadCount, samples, errors: blocked, steps, stops, legs } = result
      assert.deepEqual(blocked, [])
      assert.deepEqual(result.school, { flights: 124, crossings: 40, entrances: 9, rooms: 72 })
      assert.deepEqual(result.interiors.failures, [])
      assert.deepEqual(result.interiors, {
        doors: 77,
        flights: 383,
        classrooms: 112,
        links: 32,
        dorms: 24,
        bedrooms: 3408,
        facilities: 27,
        collegeRooms: 638,
        guestRooms: 231,
        failures: [],
      })
      assert.equal(result.car.checkpoints, 17)
      assert.equal(result.jump.galleries, 8)
      assert.ok(samples > 0 && stops >= 12 && legs >= 29)
      console.log({
        roadCount,
        samples,
        stops,
        legs,
        steps,
        southHeight: result.southHeight,
        ...result.surroundings,
        school: result.school,
        interiors: result.interiors,
        ...result.living,
        movement: result.movement,
        jump: result.jump,
        car: result.car,
        interaction: result.interaction,
        campus: result.campus,
      })
    } else {
      await page.locator('#game canvas').waitFor()
      async function checkRoaming() {
        assert.equal(await page.locator('#mission').isVisible(), false)
        assert.equal(await page.locator('#tag').isVisible(), false)
      }
      await checkRoaming()
      // The night library has its own key handling and uses the campus WebGL canvas.
      await page.locator('#introBtn').click()
      await page.locator('#gameIntro [data-group="惊悚"]').click()
      // Texture size changes after an async image load can silently leave
      // the procedural placeholder on screen without a JavaScript exception.
      const textureErrors = (message) => {
        if (/GL_INVALID.*Tex|WebGLProgram: Shader Error/i.test(message.text()))
          errors.push(message.text())
      }
      page.on('console', textureErrors)
      await page.locator('#gameIntro [data-go="afterHours"]').click()
      const library = page.locator('#closedLibrary')
      const go = (id) => library.locator('[data-act="' + id + '"]').click()
      const use = library.locator('.ahUse')
      await library.locator('header b').filter({ hasText: '2F' }).waitFor()
      await page.keyboard.press('f')
      assert.equal(await library.locator('[data-act=torch]').getAttribute('aria-pressed'), 'false')
      await page.keyboard.press('m')
      await go('level-2')
      await go('view-6')
      await use.filter({ hasText: '推开 311' }).waitFor()
      await page.keyboard.press('e')
      await use.filter({ hasText: '关上 311' }).waitFor()
      const view = async (level, name) => {
        await go('map')
        await go('level-' + (level - 1))
        await library.locator('.ahLinks button').filter({ hasText: name }).click()
        await library
          .locator('header b')
          .filter({ hasText: level + 'F' })
          .waitFor()
      }
      await view(3, '317 室')
      await use.filter({ hasText: '推开 317' }).click()
      await use.filter({ hasText: '关上 317' }).waitFor()
      await view(3, '318 回望')
      await view(4, '横架前')
      await view(5, '雨窗阅览廊')
      await go('map')
      await go('level-4')
      await go('view-10')
      await use.filter({ hasText: '计划本' }).click()
      await library.locator('h2').filter({ hasText: '今日计划' }).waitFor()
      await page.keyboard.press('Escape')
      await go('map')
      await go('level-1')
      await go('view-12')
      await use.filter({ hasText: '乘电梯' }).click()
      await go('floor-0')
      await library.locator('header b').filter({ hasText: '1F' }).waitFor()
      await page.keyboard.press('Escape')
      await library.waitFor({ state: 'hidden' })
      page.off('console', textureErrors)
      assert.deepEqual(errors, [])
      await checkRoaming()
      const bulletin = page.locator('#bulletin')
      for (const [width, height] of [
        [390, 844],
        [740, 360],
        [960, 640],
      ]) {
        await page.setViewportSize({ width, height })
        await page.locator('#bulletinBtn').click()
        assert.ok(await bulletin.isVisible())
        assert.ok(await bulletin.locator('article').count())
        assert.ok(
          await bulletin
            .locator('article')
            .evaluateAll((rows) =>
              rows.every((row) => row.querySelector('span')?.textContent.length > 5),
            ),
        )
        assert.ok(await bulletin.evaluate((el) => el.scrollWidth <= el.clientWidth))
        await bulletin.locator('article').last().scrollIntoViewIfNeeded()
        await page.keyboard.press('m')
        assert.equal(await page.locator('#panel').isVisible(), false)
        if (width === 390) await bulletin.locator('button').click()
        else if (width === 740) await page.mouse.click(2, 2)
        else await page.keyboard.press('Escape')
        await bulletin.waitFor({ state: 'hidden', timeout: 5000 })
        await page.locator('#controlsBtn').click({ timeout: 5000 })
        const controls = page.locator('#controlPanel')
        assert.ok(await controls.isVisible())
        assert.ok(await controls.evaluate((el) => el.scrollWidth <= el.clientWidth))
        const daylight = controls.locator('#daylightShading')
        const defaultLight = await page.evaluate(() => matchMedia('(pointer: fine)').matches)
        assert.equal(await daylight.isChecked(), defaultLight)
        const quality = (mode) => controls.locator('[name=quality][value=' + mode + ']')
        const canvasWidth = () => page.locator('#game canvas').first().evaluate(el => el.width)
        assert.ok(await quality('auto').isChecked())
        await quality('high').check()
        const high = await canvasWidth()
        await quality('medium').check()
        const medium = await canvasWidth()
        await quality('low').check()
        assert.ok(await daylight.isDisabled())
        assert.ok(high > medium && medium > await canvasWidth())
        await quality('high').check()
        await daylight.click()
        const mouse = controls.locator('[name=mouse]')
        const mouseWalk = controls.locator('#mouseWalk')
        assert.equal(await mouseWalk.isChecked(), false)
        await mouseWalk.check()
        await mouse.press('ArrowRight')
        const walk = controls.locator('[name=walk]')
        assert.equal(await walk.inputValue(), '75')
        await walk.press('ArrowLeft')
        assert.equal(await walk.inputValue(), '70')
        await page.keyboard.press('m')
        assert.equal(await page.locator('#panel').isVisible(), false)
        await page.locator('#invertLook').check()
        await page.keyboard.press('Escape')
        await controls.waitFor({ state: 'hidden', timeout: 5000 })
        if (width === 390) await page.reload()
        await page.locator('#controlsBtn').click()
        assert.equal(await walk.inputValue(), '70')
        assert.equal(await mouse.inputValue(), '105')
        assert.ok(await mouseWalk.isChecked())
        assert.ok(await page.locator('#invertLook').isChecked())
        assert.ok(await quality('high').isChecked())
        assert.equal(await daylight.isChecked(), !defaultLight)
        await page.locator('#resetControls').click()
        assert.equal(await mouseWalk.isChecked(), false)
        assert.equal(await mouse.inputValue(), '100')
        assert.ok(await quality('auto').isChecked())
        assert.equal(await walk.inputValue(), '75')
        assert.equal(await controls.locator('[name=bike]').inputValue(), '85')
        assert.ok(!(await page.locator('#invertLook').isChecked()))
        assert.equal(await daylight.isChecked(), defaultLight)
        await page.locator('#doneControls').click()
      }
      assert.equal(await page.locator('#scenery optgroup').first().getAttribute('label'), '楼内漫游')
      assert.ok((await page.locator('#scenery optgroup[label="楼内漫游"] option').count()) >= 48)
      assert.ok((await page.locator('#scenery optgroup[label="校园日常"] option').count()) >= 6)
      await page.keyboard.press('m')
      await page.locator('#panel').waitFor({ timeout: 5000 })
      await page.locator('#scenery').click()
      const search = page.locator('#visitPicker #visitQuery')
      await search.fill('图书馆电梯')
      assert.equal(await page.locator('#visitPicker #visitResults button').count(), 1)
      await search.press('Escape')
      await page.locator('#visitQuery').fill('')
      await page.locator('#visitQuery').blur()
      assert.equal(await page.locator('#list .sel').count(), 0)
      assert.equal(await page.locator('#stopRoute').isVisible(), false)
      assert.equal(await page.locator('#progress').textContent(), '已打卡 2 / 12')
      await page.locator('#list button').filter({ hasText: '公共教学楼' }).click()
      await page.locator('#mission').waitFor()
      assert.equal(await page.locator('#target').textContent(), '公共教学楼')
      await page.keyboard.press('m')
      assert.equal(await page.locator('#routeName').textContent(), '前往 · 公共教学楼')
      assert.equal(await page.locator('#stopRoute').textContent(), '取消导航')
      await page.locator('#stopRoute').click()
      await checkRoaming()
      await page.keyboard.press('m')
      await page.locator('#race').click()
      await page.locator('#mission').waitFor()
      await page.keyboard.press('m')
      assert.equal(await page.locator('#stopRoute').textContent(), '退出计时赛')
      await page.locator('#stopRoute').click()
      await checkRoaming()
      await page.keyboard.press('m')
      // Text, markers and block outlines can survive a cleared atlas.
      // Require actual water and lawn pixels in the rendered map as well.
      const layers = await page.locator('#chart').evaluate((canvas) => {
        const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
        let green = 0,
          water = 0
        for (let k = 0; k < data.length; k += 32) {
          if (data[k] === 154 && data[k + 1] === 201 && data[k + 2] === 138) green++
          if (data[k] === 101 && data[k + 1] === 190 && data[k + 2] === 205) water++
        }
        return { green, water }
      })
      assert.ok(
        layers.green > 2000 && layers.water > 300,
        '地图草地或水系缺失 ' + JSON.stringify(layers),
      )
      await page.locator('#visit').click()
      await page.waitForFunction(
        () => document.getElementById('mode').textContent.includes('步行'),
        null,
        { timeout: 5000 },
      )
      await page.keyboard.press('m')
      await page.locator('#visit').click()
      await page.locator('#place').filter({ hasText: '图书馆北门 · 台阶' }).waitFor({ timeout: 5000 })
      await page.keyboard.press('m')
      await page.locator('#south').click()
      await page.locator('#place').filter({ hasText: '图书馆南门' }).waitFor({ timeout: 5000 })
      await page.keyboard.press('m')
      await page.locator('#visit').click()
      await page.locator('#place').filter({ hasText: '公教楼' }).waitFor({ timeout: 5000 })
      await page.keyboard.press('m')
      await page.locator('#scenery').selectOption({ label: '北门牌坊' })
      await page.locator('#place').filter({ hasText: '北门牌坊' }).waitFor({ timeout: 5000 })
      for (const [label, place] of [
        ['隧道内', '中环路隧道'],
        ['谷风路看一饭', '谷风路'],
        ['一饭后巷', '第一食堂'],
        ['三饭北门路口', '中二横路'],
        ['环岛内步道', '生活区环岛'],
        ['至善园棕榈道', '至善园 · 棕榈道'],
        ['至善园 6 号楼下', '至善园'],
        ['一饭里面', '就餐区'],
        ['一饭外梯', '门廊'],
        ['一饭二楼', '第二食堂 · 二楼'],
        ['三楼五饭', '三楼'],
        ['五饭灯墙', '第五食堂'],
        ['一饭弧形厅', '二楼'],
        ['三饭主厅', '第三食堂 · 就餐区'],
        ['二楼四饭', '第四食堂 · 二楼'],
        ['三楼活动中心', '活动中心'],
        ['三饭弧形厅', '第三食堂 · 弧形厅'],
        ['筱园', '心理学系楼前'],
        ['C202 教室', 'C202'],
        ['筱园连廊', '跨院连廊 3 楼'],
        ['管理学院旧址', 'B 座 · 2 楼'],
        ['筱园 A 座', 'A 座 · 5 楼'],
        ['法学院报告厅', '模拟法庭'],
        ['天桥上看明德园', '跨路天桥'],
        ['教学区侧梯', '教学区侧梯'],
        ['生活区侧梯', '生活区侧梯'],
      ]) {
        await page.keyboard.press('m')
        await page.locator('#scenery').selectOption({ label })
        await page.locator('#place').filter({ hasText: place }).waitFor({ timeout: 5000 })
      }
      assert.equal(await page.locator('#mode').textContent(), '步行')
      for (const key of ['r', 'l', 'g', 'i']) await page.keyboard.press(key)
      assert.match(await page.locator('#place').textContent(), /生活区侧梯/)
      assert.equal(await page.locator('#gtPanel').isVisible(), false)
      await page.keyboard.press('m')
      await page.locator('#reset').click()
      await page.waitForFunction(
        () => document.getElementById('mode').textContent.includes('小电驴'),
        null,
        { timeout: 5000 },
      )
      // Progress is written lazily. Trigger a real save instead of relying
      // on a visit marker landing within the radius of an uncollected POI.
      await page.keyboard.press('m')
      await page.locator('#sound').click()
      await page.locator('#sound').click()
      await page.keyboard.press('m')
      const migrated = await page.evaluate(() => [
        JSON.parse(localStorage.getItem('east_routes_v2')),
        JSON.parse(localStorage.getItem('east_routes_v3')),
      ])
      assert.equal(migrated[0].best, 125)
      assert.equal(migrated[1].best, 0)
      assert.ok(migrated[1].found.includes(2) && migrated[1].found.includes(7))
      assert.equal(migrated[1].sound, false)
      assert.equal('step' in migrated[1], false)
      await page.evaluate(() =>
        localStorage.setItem(
          'east_routes_v3',
          JSON.stringify({
            step: 3,
            found: [0, 1, 2, 7],
            best: 184.32,
            carBest: 112.78,
            sound: false,
          }),
        ),
      )
      await page.reload()
      await checkRoaming()
      await page.keyboard.press('m')
      assert.equal(
        await page.locator('#progress').textContent(),
        '已打卡 4 / 12　·　最佳 184.32 秒　·　跑车最佳 112.78 秒',
      )
      await page.locator('#sound').click()
      await page.keyboard.press('m')
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('east_routes_v3'))), {
        found: [0, 1, 2, 7],
        best: 184.32,
        carBest: 112.78,
        sound: true,
      })
      // View settings are opt-in, survive reload, and clamp out-of-range saved values.
      assert.equal(await page.locator('#fightFov').inputValue(), '72')
      await page.evaluate(() => {
        const raw = JSON.parse(localStorage.getItem('east_routes_v3'))
        raw.battleView = { fightFov: 78, lookGain: 190, aimGain: 70 }
        localStorage.setItem('east_routes_v3', JSON.stringify(raw))
      })
      await page.reload()
      assert.equal(await page.locator('#fightFov').inputValue(), '78')
      assert.equal(await page.locator('#lookGain').inputValue(), '180')
      assert.equal(await page.locator('#aimGain').inputValue(), '70')
      const link = pathToFileURL(file).href + '#view='
      await page.goto(link + encodeURIComponent('贝岗村大街西段'))
      await page.locator('#place').filter({ hasText: '施工绕行' }).waitFor({ timeout: 5000 })
      await page.goto(link + encodeURIComponent('一饭里面'))
      await page.reload()
      await page.locator('#place').filter({ hasText: '第一食堂 · 就餐区' }).waitFor({ timeout: 5000 })
      assert.equal(await page.locator('#mode').textContent(), '步行')
      assert.equal(await page.evaluate(() => 'testResults' in window), false)

      await page.keyboard.press('m')
      await page.locator('#scenery').selectOption({ label: '图书馆电梯' })
      await page.locator('#liftCall').waitFor()
      await page.keyboard.press('r')
      assert.equal(await page.locator('#liftFloors button').count(), 8)
      await page.locator('#liftFloors button').last().click()
      await page.locator('#mapBtn[data-floor="8F · 电梯厅"]').waitFor({ timeout: 5000 })
      await page.locator('#liftCall').click()
      await page.locator('#liftFloors button').first().click()
      await page.locator('#mapBtn[data-floor="1F · 电梯厅"]').waitFor({ timeout: 5000 })
      for (const [label, place] of [
        ['公教楼 A103', 'A103'],
        ['明德园阳台', '4F · 阳台'],
        ['体育馆看台', '看台'],
      ]) {
        await page.keyboard.press('m')
        await page.locator('#scenery').selectOption({ label })
        await page.locator('#place').filter({ hasText: place }).waitFor({ timeout: 5000 })
        await page.keyboard.press('v')
        assert.equal(await page.locator('#mode').textContent(), '步行')
      }
      await page.goto(link + encodeURIComponent('筱园 B 座电梯'))
      await page.locator('#liftCall').waitFor({ timeout: 5000 })
      await page.keyboard.press('r')
      await page.locator('#liftFloors button').last().click()
      await page.locator('#mapBtn[data-floor="B 座 · 5F"]').waitFor({ timeout: 5000 })
      await page.locator('#liftCall').click({ timeout: 5000 })
      await page.locator('#liftFloors button').first().click()
      await page.locator('#mapBtn[data-floor="B 座 · 1F"]').waitFor({ timeout: 5000 })
      await page.goto(link + encodeURIComponent('筱园 A 座'))
      await page.locator('#mapBtn[data-floor="A 座 · 5F"]').waitFor({ timeout: 5000 })
      await page.keyboard.press('Shift+g')
      assert.equal(await page.locator('#mode').textContent(), '步行')
      for (const [width, height] of [
        [320, 568],
        [390, 844],
        [480, 320],
        [561, 320],
        [667, 375],
      ]) {
        await page.setViewportSize({ width, height })
        const floor = await page
          .locator('#mapBtn')
          .evaluate((el) => getComputedStyle(el, '::after').content)
        assert.match(floor, /5F/, '窄屏应显示筱园楼层')
        const overlaps = await page.evaluate(() => {
          const items = [...document.querySelectorAll('#mobile button,#mapBtn,#gauge')].filter(
            (el) => el.getClientRects().length,
          )
          const failures = []
          if (
            items.length !== 14 ||
            !items.some((el) => el.dataset.key === 'Jump') ||
            !items.some((el) => el.dataset.key === 'KeyK') ||
            !items.some((el) => el.dataset.key === 'KeyX')
          )
            failures.push('步行按钮显隐异常')
          for (const [i, el] of items.entries()) {
            const a = el.getBoundingClientRect()
            if (a.width < 44 || a.left < 0 || a.right > innerWidth || a.bottom > innerHeight)
              failures.push(el.id || el.dataset.key)
            for (const other of items.slice(0, i)) {
              const b = other.getBoundingClientRect()
              if (
                a.right + 4 > b.left &&
                b.right + 4 > a.left &&
                a.bottom + 4 > b.top &&
                b.bottom + 4 > a.top
              )
                failures.push([el.id || el.dataset.key, other.id || other.dataset.key])
            }
          }
          return failures
        })
        assert.deepEqual(overlaps, [], '窄屏按键或速度表重叠 ' + JSON.stringify(overlaps))
      }
      for (const width of [681, 881, 1011, 1081, 1321, 1460, 1461]) {
        await page.setViewportSize({ width, height: 620 })
        assert.ok(
          await page.evaluate(() => {
            const rect = (id) => document.getElementById(id).getBoundingClientRect()
            const keys = rect('keys')
            return (
              keys.left >= Math.max(rect('mapBtn').right, rect('place').right) + 4 &&
              keys.right + 4 <= rect('gauge').left
            )
          }),
          '步行操作提示遮住地图或仪表 ' + width,
        )
      }
      await page.setViewportSize({ width: 960, height: 640 })
      await page.keyboard.press('m')
      await page.locator('#reset').click()
      await page.keyboard.press('g')
      await page.keyboard.press('Shift+r')
      assert.equal(await page.locator('#mode').textContent(), '小电驴')
      await page.keyboard.press('Shift+g')
      await page.locator('#gtPanel').waitFor()
      assert.equal(await page.locator('#mode').textContent(), '木棉 GT')
      await page.keyboard.press('b')
      await page.locator('#dojo').waitFor()
      assert.equal(await page.locator('#ringFriends').isVisible(), false)
      await page.locator('#ringStudy').click()
      await page.locator('#power0.full').waitFor()
      await page.keyboard.press('Escape')
      await page.locator('#ringChoices button').filter({ hasText: '下蹲防御' }).click()
      await page.locator('#corner1 b').filter({ hasText: '下蹲防御' }).waitFor()
      await page.keyboard.press('Escape')
      await page.locator('#ringChoices button').filter({ hasText: '返回校园' }).click()
      await page.locator('#gtPanel').waitFor()
      assert.equal(await page.locator('#mode').textContent(), '木棉 GT', '退出擂台应保留载具')
      await page.keyboard.press('t')
      assert.equal(await page.locator('#clubHome').isVisible(), false)
      await page.keyboard.press('m')
      await page.click('[data-venue="筱园桌球"]')
      await page.locator('#mjDoor').filter({ hasText: '打桌球' }).waitFor()
      await page.keyboard.press('m')
      assert.equal(await page.locator('#mjDoor').isVisible(), false, '地图应遮住桌边入口')
      await page.keyboard.press('m')
      await page.locator('#mjDoor').waitFor()
      await page.keyboard.press('r')
      await page.click('#poolLocal')
      assert.equal(await page.locator('#poolOnline').isVisible(), false)
      await page.locator('#poolPower').fill('8')
      await page.keyboard.press('Space')
      await page.locator('#poolNote').filter({ hasText: '自由球' }).waitFor()
      await page.click('#poolShoot')
      await page.click('#poolExit')
      await page.click('#poolLeave')
      await page.locator('#pool').waitFor({ state: 'hidden' })
      assert.equal(await page.locator('#mode').textContent(), '步行')
      for (const sport of ['football', 'basketball']) {
        await page.keyboard.press('m')
        await page.click('#sportMap [data-sport=' + sport + ']')
        await page.click('#courtGate')
        assert.equal(await page.locator('#club').getAttribute('data-sport'), sport)
        assert.equal(await page.locator('#sportFriends').isVisible(), false)
        await page.locator('#sportPractice').click()
        await page.locator('#sportBanner').waitFor({ state: 'hidden' })
        await page.keyboard.press('f')
        await page.locator('#squad1 b').filter({ hasText: '1' }).waitFor()
        await page.keyboard.press('Escape')
        await page.locator('#sportHome').click()
        await page.locator('#sportExit').click()
      }
      await page.keyboard.press('Shift+g')
      await page.locator('#gtPanel').waitFor()
      assert.equal(await page.locator('#mode').textContent(), '木棉 GT', '球场可重新召唤载具')
      console.log('离线足球、篮球、场地限制和跑车召唤通过')
      // First desktop width after the touch layout. The speedometer is
      // wider than the map, so the keyboard hints need an asymmetric gap.
      await page.setViewportSize({ width: 681, height: 560 })
      assert.ok(
        await page.evaluate(() => {
          const rect = (id) => document.getElementById(id).getBoundingClientRect()
          const keys = rect('gtKeys')
          return keys.left >= rect('mapBtn').right + 4 && keys.right + 4 <= rect('gauge').left
        }),
        '跑车快捷键遮住地图或仪表',
      )
      await page.setViewportSize({ width: 960, height: 640 })
      await page.keyboard.press('Control')
      await page.locator('body.gt.boosting').waitFor({ state: 'attached' })
      await page.keyboard.down('Space')
      await page.waitForFunction(
        () =>
          document.getElementById('speed').textContent === '00' &&
          !document.body.classList.contains('boosting'),
      )
      await page.keyboard.up('Space')
      await page.keyboard.press('v')
      assert.equal(await page.locator('#mode').textContent(), '步行')
      await page.keyboard.press('v')
      assert.equal(await page.locator('#vehiclePicker [data-ride]:visible').count(), 4)
      await page.locator('[data-ride="0"]').click()
      assert.equal(await page.locator('#mode').textContent(), '木棉 GT')
      await page.keyboard.press('Shift+g')
      assert.equal(await page.locator('#mode').textContent(), '小电驴')
      await page.keyboard.press('m')
      await page.locator('#scenery').selectOption({ label: '草坪互动' })
      await page.locator('#npcName').filter({ hasText: '小程' }).waitFor({ timeout: 5000 })
      assert.equal(await page.locator('#mapBtn').getAttribute('data-floor'), null)
      await page.keyboard.press('r')
      await page.locator('#remark').filter({ hasText: '跑步' }).waitFor({ timeout: 5000 })
      await page.mouse.move(525, 310)
      await page.mouse.down()
      await page.mouse.move(567, 332, { steps: 4 })
      await page.mouse.up()
      await page.waitForFunction(() => !document.getElementById('remark').textContent, null, {
        timeout: 8500,
      })
      assert.equal(await page.locator('#npcHP').isVisible(), false, '拖镜头不会出拳')
      await page.mouse.click(525, 310)
      await page.locator('#npcHP[aria-label="体力 2 / 3"]').waitFor({ timeout: 5000 })
      await page.keyboard.press('m')
      await page.locator('#scenery').selectOption({ label: '草坪互动' })
      await page.setViewportSize({ width: 390, height: 844 })
      await page.locator('[data-key="KeyF"]').click()
      await page.locator('#npcHP[aria-label="体力 2 / 3"]').waitFor({ timeout: 5000 })
      await page.locator('[data-key="KeyC"]').click()
      await page.locator('#dodge.cooling').waitFor({ timeout: 5000 })
      await page.locator('[data-key="KeyV"]').click()
      await page.locator('[data-ride="-1"]').click()
      await page.locator('#vitals').waitFor({ state: 'hidden', timeout: 5000 })
      assert.equal(await page.locator('[data-key="KeyF"]').isVisible(), false, '骑车隐藏步行动作')
      console.log('离线启动、地图、取景、复位、场景直达、刷新、鼠标和窄屏动作键通过')
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
