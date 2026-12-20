import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { launchGameBrowser } from './browser.js'
import { offlineHtml } from '../scripts/bundle.js'
import {
  layout,
  lastFloor,
  spawn,
  route,
  point,
  hub,
  lab,
  gym,
  canal,
  district,
  field,
  locations,
} from '../src/shift/layout.js'
import { running, walking } from '../src/shift/rules.js'

import { signCode } from '../src/shift/wings.js'
import { tour, fullRoute } from './shiftRoute.js'

const round = 13572
const browser = await launchGameBrowser()
const shots = process.env.GAME_SHOTS
const p = await browser.newPage({ viewport: { width: 860, height: 540 }, locale: 'zh-CN' })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
const key = (code) => p.keyboard.press(code)
const text = (id) => p.locator('#' + id).textContent()
const click = (id) => p.locator('#' + id).evaluate((el) => el.click())
async function photo(name) {
  if (!shots) return
  await mkdir(shots, { recursive: true })
  await p.screenshot({ path: shots + '/shift-' + name + '.jpg', quality: 93 })
}
const advance = (steps = []) => p.evaluate((list) => window.visit(list), steps)
const status = () => p.evaluate(() => JSON.parse(localStorage.getItem('sysu.east.night.shift.1')))
try {
  const html = await offlineHtml({})
  await p.route('http://localhost/', (r) =>
    r.fulfill({ body: html, contentType: 'text/html; charset=utf-8' }),
  )
  // Drive time deterministically. The only starting state is a normal saved seed.
  await p.addInitScript((round) => {
    if (!localStorage.getItem('sysu.east.night.shift.1'))
      localStorage.setItem(
        'sysu.east.night.shift.1',
        JSON.stringify({ unlocked: 0, save: { round, level: 0, elapsed: 0, archive: 0 } }),
      )
    let callbacks = [],
      now
    window.requestAnimationFrame = (cb) => callbacks.push(cb)
    const dispatch = (type, code) =>
      document.body.dispatchEvent(new KeyboardEvent(type, { bubbles: true, code, cancelable: true }))
    const tap = (key) => {
      dispatch('keydown', key)
      dispatch('keyup', key)
    }
    let nextDrink = 0,
      nextBell = 0
    const tick = (dt) => {
      now ??= performance.now() + 100
      now += dt * 1000
      const batch = callbacks
      callbacks = []
      batch.forEach((cb) => cb(now))
      const warning = document.getElementById('shiftWarning')
      const hp = Number(document.getElementById('sVal0')?.textContent)
      if (hp > 0 && hp < 78 && now > nextDrink) {
        tap('Digit1')
        nextDrink = now + 3600
      }
      if (!warning.hidden && ['threat', 'eye'].includes(warning.dataset.signal) && now > nextBell) {
        tap('KeyC')
        nextBell = now + 1300
      }
    }
    window.visit = (steps) => {
      for (const [code, duration, run] of steps) {
        if (run) dispatch('keydown', 'ShiftLeft')
        if (code) dispatch('keydown', code)
        const count = Math.ceil(duration / 0.115)
        for (let j = 0; j < count; j++) tick(duration / count)
        if (code) dispatch('keyup', code)
        if (run) dispatch('keyup', 'ShiftLeft')
      }
      tick(0.025)
    }
  }, round)
  await p.goto('http://localhost/')
  await p.locator('#game canvas').waitFor({ state: 'attached' })
  await key('Shift')
  await key('n')
  await advance()
  const entry = (await status()).save
  await click('shiftPace')
  await click('shiftStart')
  await advance()
  await key('Escape')
  await p.locator('[data-shift="home"]').evaluate((e) => e.click())
  assert.deepEqual((await status()).save, entry)
  await click('shiftPace')
  await click('shiftPace')
  await click('shiftContinue')
  await advance()
  await key('p')
  const frozen = await text('shiftTime')
  await advance([['KeyW', 1.4]])
  assert.equal(await text('shiftTime'), frozen)
  await key('Escape')
  await advance()
  // The first view should not announce the solution. Details are opt-in.
  assert.ok(await p.locator('#shiftTime').isHidden())
  assert.ok(await p.locator('#shiftWarning').isHidden())
  assert.equal(await text('shiftHint'), '')
  assert.doesNotMatch(await p.locator('#shiftPlay').innerText(), /02:17|听写员|按 X/)
  await key('Tab')
  await advance()
  assert.ok(await p.locator('#shiftTask').isHidden())
  await p
    .locator('#shiftLayer details summary')
    .first()
    .evaluate((e) => e.click())
  assert.match(await text('shiftTask'), /02:17/)
  await key('Tab')
  await advance()
  let interchange,
    checkedChart = false
  async function play(itinerary) {
    for (const [step, level] of itinerary.entries()) {
      const destination = itinerary[step + 1]
      if (level === hub && destination === lastFloor) {
        interchange = (await status()).save
        assert.equal(interchange.stamps, 7)
        assert.equal(interchange.pass, true)
      }
      const m = layout(round, level)
      const run = level === lastFloor
      assert.equal((await status()).save.level, level)
      assert.ok((await text('shiftStage')).includes(locations[level].title))
      if (level === 2) {
        const saved = (await status()).save
        assert.equal(saved.archive, 3)
        await p.reload()
        await p.locator('#game canvas').waitFor({ state: 'attached' })
        await key('Shift')
        await key('n')
        await advance()
        await click('shiftContinue')
        await advance()
        assert.equal(Number(await text('sVal0')), saved.hp)
        assert.equal((await status()).save.bells, saved.bells)
        assert.equal((await status()).save.elapsed, saved.elapsed)
        console.log('错层 · 刷新后继续，保留入口的生命、补给、时间和线索')
        await key('Tab')
        await photo('files')
        await key('Tab')
      }
      if (level < 3) {
        await key('r')
        if (level !== 1) await key('f')
        await key('1')
      }
      await advance()
      await photo('walk' + level)
      if (level === hub && !checkedChart) {
        checkedChart = true
        await key('Tab')
        await advance()
        assert.match(await text('shiftClues'), /站牌直达/)
        await click('sOverview')
        await advance()
        assert.equal(await text('sOverview'), '附近')
        // Click the 公教 stop in the north-up campus chart, then clear it.
        const tap = (u, v) =>
          p.locator('#shiftChart').evaluate(
            (el, [u, v]) => {
              const r = el.getBoundingClientRect()
              el.dispatchEvent(
                new MouseEvent('click', {
                  bubbles: true,
                  clientX: r.left + u * r.width,
                  clientY: r.top + v * r.height,
                }),
              )
            },
            [u, v],
          )
        await tap(0.785, 0.26)
        await advance()
        assert.match(await text('shiftClues'), /步行至分光实验室/)
        await photo('campus')
        await key('Tab')
        await advance()
        const metres = (await text('shiftWarning')).match(/(\d+)m/)
        const target = m.nodes.find((n) => n.local && n.to === lab)
        const start = spawn(m, 0)
        assert.ok(
          Number(metres?.[1]) > Math.hypot(target.x - start.x, target.z - start.z),
          '导航应显示沿路步行距离',
        )
        await key('Tab')
        await advance()
        await click('sOverview')
        await advance()
        await tap(0.125, 0.12)
        await advance()
        assert.doesNotMatch(await text('shiftClues'), /步行至/)
        await key('Tab')
        await advance()
      }
      if (level === canal) {
        await key('Tab')
        await advance()
        assert.match(await text('sReadings'), /氧气/)
        await key('Tab')
        await advance()
      }
      let current = m.start,
        pos = spawn(m, 0)
      const switches = { turns: [0, 0], done: 0 }
      for (const n of tour(round, m, destination)) {
        const steps = []
        const path = route(field(m, switches), current, n.i)
        assert.equal(path.at(-1), n.i, '通道关闭 ' + level + ' / ' + n.type)
        for (const i of path) {
          const next = point(m, i),
            dx = next.x - pos.x,
            dz = next.z - pos.z
          const speed = run ? running : walking
          if (dx) steps.push([dx > 0 ? 'KeyD' : 'KeyA', Math.abs(dx) / speed, run])
          if (dz) steps.push([dz > 0 ? 'KeyS' : 'KeyW', Math.abs(dz) / speed, run])
          pos = next
        }
        if (level === gym) {
          const green = async () => {
            for (let i = 0; i < 21; i++) {
              const w = p.locator('#shiftWarning')
              if ((await w.isHidden()) || (await w.getAttribute('aria-label')) !== '准备停步') return
              await advance([['', 0.25]])
            }
            throw Error('体育馆红灯未熄灭')
          }
          for (const move of steps) {
            await green()
            await advance([move])
          }
          await green()
        } else await advance(steps)
        if (n.hidden || n.type === 'scope') {
          await key('v')
          await advance()
          await photo('scan-' + n.type + (n.to ?? ''))
        }
        if (n.type === 'bus') {
          for (let i = 0; i < 30 && !(await text('shiftUse')).includes('上车'); i++)
            await advance([['', 0.5]])
          await photo('bus')
        }
        const prompt = await text('shiftUse')
        assert.ok(
          await p.locator('#shiftUse').isVisible(),
          n.type + ' · ' + (await text('shiftStage')) + ' / ' + (await text('shiftLayer')),
        )
        if (n.type === 'clock') {
          assert.match(prompt, /点名条/)
          assert.doesNotMatch(prompt, /02:/)
        }
        if (n.type === 'seam') assert.match(prompt, /微光/)
        if (n.type === 'valve') assert.match(prompt, /水阀/)
        if (n.type === 'file') assert.match(prompt, /档案/)
        if (n.type === 'gate') assert.match(prompt, /末班车|电梯|输入档案/)
        if (n.type === 'station') assert.ok(prompt.includes(n.name))
        if (n.type === 'choice') assert.match(prompt, /前行|回头/)
        if (n.type === 'scope') assert.match(prompt, /接通光谱台/)
        if (n.type === 'receiver') assert.match(prompt, /接收器/)
        if (n.type === 'room') assert.ok(prompt.includes(String(301 + n.index)))
        if (n.type === 'crank') {
          assert.match(prompt, /移动书架/)
          switches.turns[n.index]++
        }
        if (n.type === 'drum') assert.ok(prompt.includes(signCode([n.index])))
        if (n.type === 'sluice') switches.done |= 1 << n.index
        if (n.type === 'bus') assert.match(prompt, /上车/)
        if (n.type === 'raft') assert.match(prompt, /登艇/)
        await key('r')
        if (n.type === 'receiver') {
          await advance()
          assert.match(await text('sBand'), /连通/)
          await key('m')
          await advance()
          assert.equal(await text('sBand'), signCode(m.spectrum))
          assert.equal(await p.locator('.sCircuit svg g').count(), 3)
          for (const [width, height] of [
            [360, 740],
            [710, 340],
            [860, 540],
          ]) {
            await p.setViewportSize({ width, height })
            await advance()
            const offset = await p.locator('.sCircuit').evaluate((board) => {
              const input = Array.from(board.querySelectorAll('#sBand span'))
              const sockets = Array.from(board.querySelectorAll('g circle:first-of-type'))
                .map((n) => n.getBoundingClientRect())
                .sort((a, b) => a.x - b.x)
              return Math.max(
                ...input.map((n, i) => {
                  const range = document.createRange()
                  range.selectNodeContents(n)
                  const { x, width } = range.getBoundingClientRect()
                  const socket = sockets[i]
                  return Math.abs(x + width / 2 - socket.x - socket.width / 2)
                }),
              )
            })
            assert.ok(offset < 2.5, '光谱图与输入孔错位 ' + width + ' / ' + offset)
            await photo(width === 860 ? 'receiver' : 'receiver-' + width)
          }
          for (const source of m.leads) await key(String(m.spectrum[source] + 1))
          await key('Enter')
        }
        if (n.type === 'valve') {
          await photo('valve')
          for (let j = 0; j < 3; j++)
            for (let k = 0; k < 3; k++) {
              const dial = p.locator('#sDial' + j)
              if (!(await dial.count()) || (await dial.getAttribute('aria-label')).endsWith('指向上'))
                break
              await key(String(j + 1))
            }
          assert.equal(await p.locator('#shiftDial').count(), 0)
        }
        if (n.type === 'gate' && level === 2) {
          await photo('lock')
          assert.ok(await p.locator('#sSlip').isHidden())
          await key('m')
          assert.ok(await p.locator('#sSlip').isVisible())
          await photo('slip')
          await click('sRecall')
          assert.ok(await p.locator('#sSlip').isHidden())
          for (const d of m.code) await key(d)
          await key('Enter')
        }
        await advance()
        if (n.type === 'choice' || n.type === 'room') {
          current = m.start
          pos = spawn(m, 0)
        } else {
          current = n.other ?? n.i
          pos = point(m, current)
        }
        if (m.tasks && n.type !== 'gate' && Number(await text('sVal0')) < 78) await key('1')
      }
      console.log('已走通 ' + locations[level].title + ' · ' + (await text('shiftTime')))
    }
  }
  await play(fullRoute)
  await photo('escape')
  assert.match(await text('shiftLayer'), /多出的一张票/)
  assert.equal((await status()).unlocked, 10)
  assert.equal((await status()).endings, 2)
  // Replay the real station checkpoint, without changing any inventory or flags.
  for (const [to, ending, title] of [
    [canal, 6, '逆流'],
    [district, 14, '下一站，校外'],
  ]) {
    const stored = await status()
    assert.equal(stored.save, undefined)
    await p.evaluate((data) => localStorage.setItem('sysu.east.night.shift.1', JSON.stringify(data)), {
      ...stored,
      save: interchange,
    })
    await p.reload()
    await p.locator('#game canvas').waitFor({ state: 'attached' })
    await key('Shift')
    await key('n')
    await advance()
    await click('shiftContinue')
    await advance()
    await play([hub, to])
    await photo('end' + to)
    assert.ok((await text('shiftLayer')).includes(title))
    assert.equal((await status()).endings, ending)
  }
  assert.equal((await status()).cleared, 4095)
  assert.equal((await status()).unlocked, 12)
  assert.equal((await status()).save, undefined)
  await key('Escape')
  await click('shiftPractice')
  assert.equal(await p.locator('[data-shift^="practice"]').count(), 12)
  await p.locator('[data-shift="practice3"]').evaluate((e) => e.click())
  await advance([['', 21]])
  assert.ok(await p.locator('#shiftRetry').isVisible())
  await click('shiftRetry')
  await advance()
  assert.equal(await text('sVal0'), '100')
  assert.equal((await status()).save, undefined)
  await key('Escape')
  await p.locator('[data-shift="home"]').evaluate((e) => e.click())
  await click('shiftBack')
  assert.ok(!(await p.locator('#shift').isVisible()))
  assert.deepEqual(errors, [])
  console.log('错层 · 单人走通 12 区、三条线和三个出口，解锁全部练习后返回校园')
} catch (e) {
  await photo('walk-error').catch(() => {})
  if (errors.length) console.error(errors.slice(0, 3))
  throw e
} finally {
  await browser.close()
}
