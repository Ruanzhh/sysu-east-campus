import { supplies, kindAt } from '../src/supplies.js'
import { build } from 'esbuild'
import { routeFor } from '../src/nightRules.js'
import { puzzleFor } from '../src/nightPuzzles.js'
import { solve } from './nightPuzzleMoves.js'
import { strict as assert } from 'node:assert'
import { launchGameBrowser } from './browser.js'
import { freshToken } from '../src/room-protocol.js'
import { preview } from '../online/preview.js'
import { mkdir } from 'node:fs/promises'
import { control, traffic, waitPacket } from './roomTraffic.js'

// Optional target is the actual deployed game. Use separate storage, session
// secrets and page lifecycles, just like two friends following an invitation.
const prod = process.env.CAMPUS_URL
const server = prod ? null : await preview()
const origin = server?.origin || new URL(prod).origin
const browser = await launchGameBrowser()
const errors = []
const frames = new Map()
const log = (...s) => console.log(...s)
const shots = process.env.GAME_SHOTS
async function photo(page, name) {
  if (!shots) return
  await mkdir(shots, { recursive: true })
  await page.screenshot({
    path: shots + '/' + name + '.jpg',
    quality: 91,
    mask: [page.locator('#invite')],
  })
}
async function user(width, height, touch = false) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
  page.setDefaultTimeout(30000)
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /Shader Error|VALIDATE_STATUS/.test(msg.text()))
      errors.push(msg.text().slice(0, 500))
  })
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 140)))
  const history = []
  frames.set(page, history)
  traffic(page).on('reply', (packet, status) => {
    if (status !== 200) log('room status', status)
    if (packet?.players) history.push(packet)
    else if (packet?.error) log('server', packet.error)
  })
  return page
}
const active = (p, n) =>
  p
    .locator('#onlineLabel')
    .filter({ hasText: '同游 ' + n + ' 人' })
    .waitFor()
const play = async (p) => {
  await p.bringToFront()
  if (await p.locator('#pause').isVisible()) await p.locator('#unpause').click()
}
async function waitPose(p, predicate) {
  const start = Date.now()
  while (Date.now() - start < 25000) {
    const packet = frames.get(p).at(-1)
    const other = packet?.players.find((u) => u.id !== packet.self)
    if (other && predicate(other.pose)) return other.pose
    await p.waitForTimeout(120)
  }
  throw Error('未同步同伴状态')
}
let a, b
try {
  if (!prod) {
    const page = await user(390, 844, true)
    const bundle = await build({
      stdin: {
        contents: `import {nightDesk} from './src/nightDesk.js'
      window.desk=nightDesk(()=>{},()=>{},(i,moves)=>window.result=moves)`,
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
    })
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    for (const game of ['card', 'panel', 'key', 'echo', 'radio']) {
      const point = { game, i: 1 }
      await page.evaluate((p) => window.desk.open(1234, p), point)
      if (game === 'echo')
        await page.locator('#nightDesk output').filter({ hasText: '轮到你了' }).waitFor()
      const inputs = solve(puzzleFor(1234, point))
      for (const i of inputs) await page.locator('#nightDesk .pads button').nth(i).click()
      await page.locator('#nightDesk').waitFor({ state: 'hidden' })
      assert.deepEqual(await page.evaluate(() => window.result), inputs)
    }
    await page.close()
    log('五种调查小游戏交互通过')
  }
  a = await user(1080, 720)
  const wire = !prod && (await control(a))
  await a.goto(origin + '/', { waitUntil: 'domcontentloaded' })
  await a.locator('#game canvas').waitFor()
  assert.equal(frames.get(a).length, 0)
  await a.locator('#onlineBtn').click()
  await a.locator('#nickname').fill('阿榕')
  await a.locator('#createRoom').click()
  await active(a, 1)
  await a
    .locator('#roomTiming')
    .filter({ hasText: /WebSocket.*往返 \d+ ms.*服务端处理 \d+ ms/ })
    .waitFor()
  const invite = await a.locator('#invite').inputValue()
  assert.ok(invite.startsWith(origin + '/#room=') && /^#room=[0-9a-f]{32}$/.test(new URL(invite).hash))
  await photo(a, 'room')
  await a.locator('#backToGame').click()
  log('创建邀请通过，初始单机无联机请求')
  if (!prod) {
    await a.keyboard.press('j')
    await a.selectOption('#roomMode', 'night')
    await a.locator('#joinNight').click()
    await a.locator('#startNight').click()
    await a.locator('#matchHud').filter({ hasText: '调查麻将桌' }).waitFor()
    await a.locator('#mission').filter({ hasText: '东校异闻录' }).waitFor()
    await a.locator('#caseNote').waitFor()
    await a.keyboard.press('Tab')
    await a.locator('#fieldBook[open]').waitFor()
    await a.locator('#caseTeam').filter({ hasText: '阿榕' }).waitFor()
    await a.keyboard.press('Tab')
    await a.keyboard.press('r')
    await a.locator('#matchHud').filter({ hasText: '0/3' }).waitFor()
    await a.locator('#caseNote').waitFor({ state: 'hidden' })
    await a.keyboard.press('v')
    assert.equal(await a.locator('[data-key="KeyV"]').isVisible(), false)
    assert.match(await a.locator('#toast').textContent(), /仅限步行/)
    await a.locator('#caseList').filter({ hasText: '✓ 调查麻将桌' }).waitFor()
    assert.equal((await a.locator('#caseList').textContent()).split('m').length, 4)
    await a.keyboard.press('m')
    await a.locator('#caseMap').filter({ hasText: '出口尚未开放' }).waitFor()
    await a.keyboard.press('m')
    await photo(a, 'night-lit')
    await a.keyboard.press('f')
    await a.locator('#matchHud').filter({ hasText: '灯灭' }).waitFor()
    if (shots) await a.waitForTimeout(600)
    await photo(a, 'night-dark')
    // Advance only the displayed room clock to exercise a personal apparition.
    let advance = 0
    wire.receive = (json) => {
      if (json.match?.night) {
        json.match.elapsed += 46000 + advance
      }
    }
    await a
      .locator('#nightHint')
      .filter({ hasText: /回头客|晚归者|查寝人|模仿者|跟上来了/ })
      .waitFor()
    assert.match(await a.locator('#nightHint').textContent(), /回头客 · .*盯住|晚归者 · .*别跑|查寝人 · .*关灯|模仿者 · .*冲刺/)
    await a.locator('#fieldOpen').click()
    await a
      .locator('#caseGhosts')
      .filter({ hasText: /回头客|晚归者|查寝人|模仿者/ })
      .waitFor()
    await a.keyboard.press('Escape')
    await a.keyboard.press('c')
    await a.locator('#nightHint').filter({ hasText: '底片' }).waitFor()
    await a.keyboard.press('j')
    assert.equal(await a.locator('#adminOpen').isVisible(), false)
    await a.locator('#nickname').fill('administer')
    await a.locator('#adminHint').filter({ hasText: '修改' }).waitFor()
    await a.locator('#saveName').click()
    await a.locator('#adminOpen').waitFor()
    await a.locator('#party').evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    assert.ok(await a.locator('#adminOpen').evaluate((el) => el.getBoundingClientRect().top >= 0))
    await a.locator('#adminOpen').click()
    await a.locator('#skipFirst').click()
    await a.locator('#backToGame').click()
    await a.locator('#matchHud').filter({ hasText: '二阶段' }).waitFor()
    await a.locator('#exitNotice').filter({ hasText: '群影苏醒' }).waitFor()
    assert.equal(await a.isVisible('#nightRelay'), false)
    assert.doesNotMatch(await a.locator('#matchHud').textContent(), /冲刺∞/)
    await a.keyboard.down('Shift')
    await a.keyboard.down('w')
    await a.waitForFunction(() => parseFloat(document.querySelector('#fuel').style.width) < 98)
    await a.keyboard.up('w')
    await a.keyboard.up('Shift')
    advance = 9000
    await a.locator('#matchHud').filter({ hasText: '3只异象' }).waitFor()
    assert.match(await a.locator('#matchHud').textContent(), /C \d+s/)
    await a.keyboard.press('j')
    await a.locator('#adminOpen').click()
    assert.ok(await a.locator('#skipFirst').isDisabled())
    await a.locator('#skipToExit').click()
    await a.locator('#backToGame').click()
    await a.locator('#exitNotice').filter({ hasText: '撤离通道已开放' }).waitFor()
    assert.match(await a.locator('#exitNotice').textContent(), /末班车已到站[\s\S]*不要停止奔跑/)
    await photo(a, 'night-chase')
    await a.locator('#matchHud').filter({ hasText: '冲刺∞' }).waitFor()
    await a.keyboard.down('Shift')
    await a.keyboard.down('w')
    await a.waitForTimeout(450)
    assert.equal(await a.locator('#fuel').evaluate((el) => el.style.width), '100%')
    await a.keyboard.up('w')
    await a.keyboard.up('Shift')
    await a.locator('#matchHud').filter({ hasText: '6只追逐' }).waitFor()
    assert.match(await a.locator('#nightHint').textContent(), /Shift 冲刺 · C 驱散/)
    await a.keyboard.press('j')
    await a.locator('#adminOpen').click()
    assert.equal(await a.locator('#adminFree').getAttribute('aria-pressed'), 'true')
    await a.locator('#adminClose').click()
    await a.locator('#backToGame').click()
    await a.locator('#matchHud').filter({ hasText: '无敌' }).waitFor()
    await a.keyboard.press('m')
    await a.locator('#adminDestinations button').waitFor()
    await a.locator('[data-venue="真草体育场"]').click()
    await a.keyboard.press('v')
    await a.locator('[data-ride="-1"]').click()
    await a.waitForFunction(() => !document.body.classList.contains('walking'))
    await a.keyboard.press('j')
    await a.locator('#adminOpen').click()
    await a.locator('#adminFree').click()
    await a.locator('#adminClose').click()
    await a.locator('#backToGame').click()
    await a.waitForFunction(() => document.body.classList.contains('walking'))
    await a.keyboard.press('v')
    await a.locator('#toast').filter({ hasText: '仅限步行' }).waitFor()
    log('管理者无敌、地图转移、载具及恢复限制通过')
    delete wire.receive
    await a.keyboard.press('p')
    await a.locator('#roomPause').waitFor()
    await a.locator('#resumeMatch').click()
    await a.locator('#roomPause').waitFor({ state: 'hidden' })
    await a.keyboard.press('j')
    await a.locator('#joinMatch').click()
    await a.locator('#backToGame').click()
    await a.locator('#matchHud').waitFor({ state: 'hidden' })
    await a.locator('#fieldGuide').waitFor({ state: 'hidden' })
    assert.equal(await a.locator('#mission').isVisible(), false)
    log('逃亡纸条、手册、任务清单、首次遭遇、手电、暂停与返回校园通过')
    // A scripted guest stands one metre away, facing the browser player.
    const room = new URL(invite).hash.slice(6),
      session = freshToken()
    let sequence = 0
    let guestPose = [0, -91, 0, 0, 0]
    async function guest(op, punch = false, key = session, match) {
      const r = await fetch(origin + '/api/room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          op,
          room,
          session: key,
          match,
          sequence: ++sequence,
          pose: guestPose,
          fight: { hp: 3, punch },
        }),
      })
      assert.equal(r.status, 200)
    }
    // These guests have no browser to send regular pose updates. Keep them
    // present even when a WebGL frame takes longer than usual in CI.
    function keepPresent(keys, signup) {
      const timer = setInterval(() => {
        // An empty pre-game sync would cancel the guest's registration.
        const match = frames.get(a).at(-1)?.match.round ? undefined : signup
        for (const key of keys) guest('sync', false, key, match).catch(() => {})
      }, 2000)
      return timer.unref()
    }
    // Exercise a last-player exit with the real local API, simulating travel
    // between landmarks instead of spending twenty minutes driving in CI.
    for (const duo of [false, true]) {
      await a.keyboard.press('j')
      await a.selectOption('#roomMode', 'night')
      await a.locator('#joinNight').click()
      await a.locator('#startNight:enabled').waitFor()
      if (duo) {
        await guest('join')
        await guest('sync', false, session, { night: true, ready: true })
      }
      const nightHeartbeat = duo && keepPresent([session], { night: true, ready: true })
      await a.locator('#startNight').click()
      await a.locator('#caseNote').waitFor()
      await a.keyboard.press('r')
      await a.locator('#matchHud').filter({ hasText: '0/3' }).waitFor()
      await a.locator('#caseNote').waitFor({ state: 'hidden' })
      const round = frames.get(a).at(-1).match.round
      const itinerary = routeFor(round)
      let index = 1
      wire.send = (packet) => {
        if (index <= 4 && packet.match?.round === round) {
          const point = itinerary[index]
          packet.pose = [point.x, point.z, 0, 0, 0, point.level]
          packet.match.clue = index++
          if (point.game) packet.match.inputs = solve(puzzleFor(round, point))
        }
      }
      await a.locator('#nightEnding[open] h2').filter({ hasText: '上了末班车' }).waitFor()
      delete wire.send
      if (duo) {
        await a.locator('#nightEnding [data-place=watch]').click()
        await a.locator('#matchHud').filter({ hasText: '已逃出' }).waitFor()
        clearInterval(nightHeartbeat)
        await guest('leave')
        await a.locator('#nightEnding[open] [data-place=room]').waitFor()
        await a.locator('#nightEnding [data-place=room]').click()
        await a.locator('#backToGame').click()
        log('提前撤离、选择观战、队友离开后回到房间通过')
        continue
      }
      await a.waitForTimeout(5100)
      await a.locator('#nightEnding [data-place=campus]').click()
      await a.locator('#fieldGuide').waitFor({ state: 'hidden' })
      log('单人通关、过场结束后等待玩家选择、返回校园通过')
    }
    await a.setViewportSize({ width: 480, height: 320 })
    await guest('join')
    const heartbeat = keepPresent([session])
    await active(a, 2)
    await a.keyboard.press('v')
    assert.equal(await a.locator('#pvp').count(), 0, '进房步行默认可以交手')
    const packet = (predicate) =>
      waitPacket(a, (msg) => msg.players && predicate(msg.players.find((u) => u.id === msg.self)))
    await packet((u) => u.fight?.hp === 3)
    const punched = packet((u) => u.strike)
    await a.keyboard.down('f')
    const reply = await punched
    await a.keyboard.up('f')
    // Locking onto a passing NPC can make the browser player lunge. Stand
    // one metre from the resulting position, not the original spawn.
    const [px, pz] = reply.players.find((u) => u.id === reply.self).pose
    guestPose = [px, pz - 1, 0, 0, 0]
    const hurt = a.locator('#heroHP[aria-label="体力 2 / 3"]').waitFor({ state: 'attached' })
    clearInterval(heartbeat)
    // Slow software rendering can miss a single short-lived strike.
    const strikes = setInterval(() => guest('sync', true).catch(() => {}), 500)
    try {
      await hurt
    } finally {
      clearInterval(strikes)
    }
    // Remount to reset health and invulnerability before opening the map.
    await a.keyboard.press('v')
    await a.locator('[data-ride="-1"]').click()
    await packet((u) => !u.fight && u.pose[4] === 1)
    await a.keyboard.press('v')
    await packet((u) => u.fight?.hp === 3)
    await a.keyboard.press('m')
    await packet((u) => !u.fight && !u.pose[4])
    await guest('sync', true)
    await packet((u) => !u.fight && !u.pose[4])
    assert.equal(await a.locator('#heroHP').getAttribute('aria-label'), '体力 3 / 3')
    await a.keyboard.press('m')
    await a.setViewportSize({ width: 1080, height: 720 })
    const third = freshToken()
    await guest('join', false, third)
    await a.keyboard.press('j')
    await a.selectOption('#roomMode', 'battle')
    await a.locator('#joinMatch').click()
    await a.locator('#startMatch').waitFor()
    for (const key of [session, third]) await guest('sync', false, key, { ready: true })
    const matchHeartbeat = keepPresent([session, third], { ready: true })
    await a.selectOption('#battleMode', 'classic')
    await a.locator('#startMatch').click()
    const hud = a.locator('#matchHud')
    await hud.filter({ hasText: '存活 3' }).waitFor()
    assert.match(await hud.textContent(), /第1圈.*秒后缩圈/)
    assert.match(await hud.textContent(), /150\/150/)
    await a.evaluate(() => window.dispatchEvent(new Event('blur')))
    assert.equal(await a.locator('#pause').isVisible(), false)
    await a.keyboard.press('p')
    await a.locator('#roomPause').waitFor()
    await a.locator('#resumeMatch').click()
    await a.locator('#roomPause').waitFor({ state: 'hidden' })
    await a.locator('#pickup').waitFor()
    const picked = waitPacket(a, (r) => r.match?.taken.length > 0)
    await a.keyboard.press('r')
    await picked
    // Walk the server pose to unclaimed drops, then test real slot selection.
    for (const kind of ['glove', 'spark', 'sniper']) {
      const { round, taken } = frames.get(a).at(-1).match
      const item = supplies.find((p) => kindAt(p.id, round) === kind && !taken.includes(p.id))
      wire.send = (body) => {
        if (!body.match) return
        body.match.pick = item.id
        body.pose = [item.x, item.z, 0, 0, 0]
        delete wire.send
      }
      await waitPacket(a, (r) => r.match?.taken.includes(item.id))
      if (kind === 'glove') continue
      await hud.filter({ hasText: kind === 'spark' ? '流光球' : '狙击枪' }).waitFor()
      if (kind === 'spark') {
        const current =
          (await a.locator('#weapons button:first-child').getAttribute('aria-pressed')) === 'true'
            ? 1
            : 2
        await a.keyboard.press(String(3 - current))
        await a.locator('#weapons button:nth-child(' + (3 - current) + ')[aria-pressed=true]').waitFor()
        await a
          .locator('#weapons button')
          .nth(current - 1)
          .click()
        await a.locator('#weapons button:nth-child(' + current + ')[aria-pressed=true]').waitFor()
      }
      if (kind === 'sniper') {
        await a.keyboard.down('z')
        await a.locator('#scope').waitFor()
      }
      await a.locator('#reticle').waitFor()
      const x = kind === 'spark' ? 430 : 640
      await a.mouse.move(x, 310)
      await a.waitForFunction((x) => document.querySelector('#reticle').style.left === x + 'px', x)
      const rect = await a.locator('#reticle').boundingBox()
      assert.equal(rect.y + rect.height / 2, 310)
      const fired = waitPacket(a, (r) => r.fight?.aim, ['command'])
      await a.mouse.click(x, 310)
      const { aim, atPose, age } = (await fired).fight
      assert.ok(aim.every(Number.isFinite))
      assert.ok(atPose.every(Number.isFinite) && !atPose[4])
      assert.ok(Number.isSafeInteger(age) && age >= 0 && age <= 240)
      await a.keyboard.up('z')
    }
    log('双武器切换、流光球准星和狙击枪开镜瞄准通过')
    await a.keyboard.press('m')
    assert.ok(await a.locator('#reset').isDisabled())
    assert.ok(!(await a.locator('#party').isVisible()))
    await a.locator('#close').click()
    await a.keyboard.press('j')
    await a.locator('#joinMatch').click()
    await a.locator('#backToGame').click()
    await hud.filter({ hasText: '幽灵观战' }).waitFor()
    const before = await hud.textContent()
    await hud.click()
    await a.waitForFunction((t) => document.querySelector('#matchHud').textContent !== t, before)
    clearInterval(matchHeartbeat)
    await guest('leave', false, third)
    await hud.waitFor({ state: 'hidden' })
    log('队长报名开局、禁用传送、退出本局转幽灵、切换视角和结算通过')
    await guest('leave')
    await active(a, 1)
    await a.keyboard.press('v')
    await a.locator('[data-ride="-1"]').click()
    await a.setViewportSize({ width: 1080, height: 720 })
    log('同房步行直接出拳、受击及车辆、地图保护通过')
  }
  b = await user(390, 844, true)
  await b.goto(invite, { waitUntil: 'domcontentloaded' })
  await active(b, 2)
  await active(a, 2)
  await play(a)
  const pos = await waitPose(a, (p) => Math.hypot(p[0], p[1] + 90) > 1)
  await a.locator('#names .nametag').first().waitFor()
  await photo(a, 'together')
  await a.locator('#mapBtn').click()
  for (const [key, id] of [
    ['qian', 2],
    ['hai', 3],
    ['qiang', 4],
    ['dong', 5],
    ['xin', 6],
    ['default', 0],
  ]) {
    await a.locator('#looksBtn').click()
    await a.locator('#wardrobe [data-key="' + key + '"]').click()
    await a.locator('#wardrobe .wear').click()
    assert.equal(await a.evaluate(() => localStorage.getItem('east_avatar_v1')), key)
    await waitPose(b, (pose) => (pose[6] ?? 0) === id)
  }
  await a.locator('#close').click()
  log('切换谦、海、强、栋、鑫、恢复默认形象及联机同步通过')
  await play(b)
  await b.locator('#onlineBtn').click()
  assert.equal(await b.locator('#endRoom').isVisible(), false)
  await b.locator('#nickname').fill('小南')
  await b.locator('#saveName').click()
  await b.locator('#memberList').filter({ hasText: '小南' }).waitFor()
  assert.equal(await b.locator('#memberList .member').count(), 2)
  assert.ok(await b.locator('#party').evaluate((e) => e.scrollWidth <= e.clientWidth + 1))
  await photo(b, 'mobile')
  await b.locator('#backToGame').click()
  // A joining client can spawn on foot. Establish the riding state before testing dismount.
  if (await b.locator('body.walking').count()) {
    await b.keyboard.press('v')
    await b.locator('[data-ride="-1"]').click()
  }
  await waitPose(a, (p) => p[4] === 1)
  await b.keyboard.down('w')
  try {
    await waitPose(a, (p) => Math.hypot(p[0] - pos[0], p[1] - pos[1]) > 0.65)
  } finally {
    await b.keyboard.up('w')
  }
  await b.keyboard.press('v')
  await waitPose(a, (p) => p[4] === 0)
  log('两端可见、取名、骑行位移与下车同步通过')
  if (!prod) {
    await play(a)
    await a.keyboard.press('Shift+g')
    await waitPose(b, (p) => p[4] === 2 && p[5] === 0)
    await a.locator('#mapBtn').click()
    await a.locator('#looksBtn').click()
    await a.locator('#wardrobe [data-key="qian"]').click()
    await a.locator('#wardrobe .wear').click()
    await a.locator('#close').click()
    await waitPose(b, (p) => p[4] === 2 && p[6] === 2)
    await play(b)
    await b.locator('#onlineBtn').click()
    await b.locator('#memberList').filter({ hasText: '木棉 GT' }).waitFor()
    await b.locator('#backToGame').click()
    await play(a)
    await a.keyboard.press('n')
    const boosted = await waitPose(b, (p) => p[4] === 2 && p[8] === 2 && p[3] > 0)
    assert.equal(boosted.length, 10)
    await a.keyboard.down('Space')
    await waitPose(b, (p) => p[4] === 2 && p[8] === -1 && p[3] === 0)
    await a.keyboard.up('Space')
    await a.keyboard.press('Shift+g')
    await waitPose(b, (p) => p[4] === 1 && p[6] === 2)
    log('好友视角跑车召唤、换装、氮气、刹车与换回骑行通过')
  }
  await play(a)
  await a.keyboard.press('m')
  await a.locator('#scenery').selectOption({ label: '隧道内' })
  await waitPose(b, (p) => p[1] > 400)
  await play(b)
  await b.locator('#onlineBtn').click()
  await b.locator('#memberList button').first().click()
  await b.locator('#party').waitFor({ state: 'hidden' })
  await b.locator('#place').filter({ hasText: '隧道' }).waitFor({ state: 'attached' })
  await waitPose(a, (p) => p[1] > 400)
  await photo(b, 'meet')
  log('跨区域定位与会合通过')
  if (!prod) {
    // Above the old 10 m cap, a dropped height silently strands the other
    // client on the ground. Check the remote packet and the actual HUD.
    for (const [label, place, height, tolerance = 0.01] of [
      ['筱园 A 座', 'A 座 · 5 楼', 19.82],
      ['图书馆电梯', '图书馆 · 8F', 37.52],
      ['管院 602 会议室', '602 会议室', 24.64],
      // Either direction along the aisle is safe. The visitor is one or two
      // steps above or below their friend, not on the same horizontal slab.
      ['管院 230 阶梯课室', '230 阶梯课室', 9.6, 0.17],
      ['管院 106 讲学厅', '106 讲学厅', 5.34],
      ['公教楼 E501', 'E501 教室', 20.665],
      ['至善园七楼', '7F · 宿舍走廊', 18.58],
      ['明德园四人间', '四人间', 3.58],
    ]) {
      const atHeight = (pose) => !pose[4] && Math.abs(pose[5] - height) < tolerance
      await play(a)
      await a.keyboard.press('m')
      await a.locator('#scenery').selectOption({ label })
      if (label === '图书馆电梯') {
        await a.locator('#liftCall').click()
        await a.locator('#liftFloors button').last().click()
      }
      await waitPose(b, atHeight)
      await play(b)
      await b.locator('#onlineBtn').click()
      await b.locator('#memberList button').first().click()
      await b.locator('#party').waitFor({ state: 'hidden' })
      await b.locator('#place').filter({ hasText: place }).waitFor({ state: 'attached' })
      await waitPose(a, atHeight)
      log(label, '楼层同步与会合通过')
    }
    const click = (p, name) => p.locator('#mj').getByRole('button', { name, exact: true }).click()
    const status = (p, hasText) => p.locator('#mj .status').filter({ hasText }).waitFor()
    for (const [i, p] of [a, b].entries()) {
      await play(p)
      await p.locator('#mapBtn').click()
      await p.locator('[data-venue="麻将房"]').click()
      await p.locator('#mjDoor').click()
      await click(p, '入座')
      await status(p, i + 1 + '/4')
    }
    await click(a, '洗牌开局')
    await Promise.all(
      [a, b].map(async (p) => {
        await status(p, '换三张')
        assert.equal(await p.locator('#mj .rack .tile').count(), 13)
        assert.equal(await p.locator('#mj .side2 .back').count(), 13)
        assert.equal(await p.locator('#mj .side2 .tile').count(), 0)
        assert.match(await p.locator('#mj .side0 .seat b').innerText(), /我/)
        for (let i = 0; i < 3; i++) {
          const suit = p.locator('#mj .rack .s' + i)
          if ((await suit.count()) < 3) continue
          for (let j = 0; j < 3; j++) await suit.nth(j).click()
          break
        }
        await click(p, '换三张')
        await click(p, '缺万')
      }),
    )
    await status(a, '行牌')
    assert.equal(await a.locator('#mj .rack .tile').count(), 14)
    const forced = a.locator('#mj .rack .forced')
    await ((await forced.count()) ? forced : a.locator('#mj .rack .tile')).first().click()
    await click(a, '打出')
    await b.locator('#mj .history').filter({ hasText: '打出' }).waitFor()
    a.once('dialog', (d) => d.accept())
    await click(a, '解散本局')
    await status(b, '候桌')
    for (const p of [b, a]) {
      if (p === a) await status(a, '1/4')
      await click(p, '离桌')
      await p.locator('#mj').waitFor({ state: 'hidden' })
    }
    log('好友川麻换牌、定缺、出牌和离桌通过')
    const poker = (p, action) => p.locator('#poker [data-act=' + action + ']').click()
    for (const p of [a, b]) {
      await p.click('#mapBtn')
      await p.click('[data-venue="德州扑克室"]')
      await p.locator('#mjDoor').filter({ hasText: '德州扑克' }).click()
      await poker(p, 'sit')
      await p.locator('#poker .seat b').filter({ hasText: '我' }).waitFor()
    }
    await poker(a, 'start')
    for (const p of [a, b]) {
      await p.locator('#poker strong').filter({ hasText: '翻牌前' }).waitFor()
      assert.equal(await p.locator('#poker .seat i[class]').count(), 2)
    }
    await poker(a, 'call')
    await poker(b, 'call')
    await a.locator('#poker strong').filter({ hasText: '翻牌 ·' }).waitFor()
    await poker(b, 'all')
    await poker(a, 'call')
    for (const p of [b, a]) {
      await p.locator('#poker strong').filter({ hasText: '本手结束' }).waitFor()
    }
    await poker(b, 'leave')
    await a.locator('#poker strong').filter({ hasText: '1/6' }).waitFor()
    await poker(a, 'leave')
    log('德州入座、底牌隐藏、翻牌、全下和摊牌通过')
    for (const [kind, name] of [
      ['estate', '校园大富翁'],
      ['council', '星湖议会'],
    ]) {
      await a.click('#mapBtn')
      await a.click('[data-venue="' + name + '"]')
      await a.locator('#mjDoor').filter({ hasText: name }).click()
      const dialog = a.locator('#' + kind)
      await dialog.getByText('入座', { exact: true }).click()
      await dialog.getByText('开始游戏', { exact: true }).waitFor()
      await dialog.getByText('离桌', { exact: true }).click()
      await dialog.waitFor({ state: 'hidden' })
    }
    log('校园大富翁和星湖议会地图直达、入座和离桌通过')
  }
  await b.context().setOffline(true)
  await b.locator('#onlineBtn[data-status=retry]').waitFor()
  await b.context().setOffline(false)
  await active(b, 2)
  await b.locator('#onlineBtn').click()
  await b.locator('#leaveRoom').click()
  await active(a, 1)
  assert.ok(!b.url().includes('#room='))
  await b.goto(invite)
  await active(b, 2)
  await play(a)
  await a.locator('#onlineBtn').click()
  if (!prod) {
    await a.selectOption('#roomMode', 'night')
    await a.locator('#joinNight').click()
    await a.locator('#startNight:enabled').waitFor()
    await a.reload({ waitUntil: 'domcontentloaded' })
    await active(a, 2)
    await a.locator('#onlineBtn').click()
    await a.locator('#roomOwner').filter({ hasText: '你是房主' }).waitFor()
    await a.locator('#startNight:enabled').waitFor()
    await b.locator('#onlineBtn').click()
    await b.selectOption('#roomMode', 'night')
    await b.locator('#joinNight').click()
    await b.locator('#nightInfo').filter({ hasText: '等待队长' }).waitFor()
    await a.locator('#leaveRoom').click()
    await b.locator('#startNight:enabled').waitFor()
    await b.locator('#roomOwner').filter({ hasText: '你是房主' }).waitFor()
    await a.goto(invite, { waitUntil: 'domcontentloaded' })
    await active(a, 2)
    await a.locator('#onlineBtn').click()
    assert.equal(await a.locator('#endRoom').isVisible(), false)
    log('刷新保留房主和逃亡报名、等待提示、主动退出交接通过')
  }
  const owner = prod ? a : b
  await owner.locator('#endRoom').click()
  await owner.locator('#endRoom').click()
  await b.locator('#notice').filter({ hasText: '失效' }).waitFor()
  await a.locator('#notice').filter({ hasText: '失效' }).waitFor()
  assert.equal(await a.locator('#names .nametag').count(), 0)
  assert.deepEqual(errors, [])
  log('离线恢复、主动离开、重进、房主解散与失效链接通过')
} catch (e) {
  if (a && !a.isClosed()) await photo(a, 'error-a').catch(() => {})
  if (b && !b.isClosed()) await photo(b, 'error-b').catch(() => {})
  log('前端异常', errors.slice(0, 4))
  for (const p of [a, b].filter(Boolean))
    log(
      '界面',
      await p
        .evaluate(() =>
          ['onlineLabel', 'notice', 'place'].map((id) => document.getElementById(id)?.textContent),
        )
        .catch(() => []),
    )
  throw e
} finally {
  await browser.close()
  if (server) await server.close()
}
