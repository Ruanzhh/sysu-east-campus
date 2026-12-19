import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { launchGameBrowser } from './browser.js'
import { offlineHtml } from '../scripts/bundle.js'
import { layout, lastFloor, spawn, route, point, itinerary, locations } from '../src/shift/layout.js'
import { running, walking } from '../src/shift/rules.js'

import { tour } from './shiftRoute.js'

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
  for (const level of itinerary) {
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
    if (m.tasks) {
      await key('r')
      if (level !== 1) await key('f')
      await key('1')
    }
    await advance()
    await photo('walk' + level)
    let current = m.start,
      pos = spawn(m, 0)
    for (const n of tour(round, m)) {
      const steps = []
      for (const i of route(m, current, n.i)) {
        const next = point(m, i),
          dx = next.x - pos.x,
          dz = next.z - pos.z
        const speed = run ? running : walking
        if (dx) steps.push([dx > 0 ? 'KeyD' : 'KeyA', Math.abs(dx) / speed, run])
        if (dz) steps.push([dz > 0 ? 'KeyS' : 'KeyW', Math.abs(dz) / speed, run])
        pos = next
      }
      await advance(steps)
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
      if (n.type === 'choice') assert.match(prompt, /前行|回头/)
      await key('r')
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
      if (n.type === 'choice') {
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
  await photo('escape')
  assert.match(await text('shiftLayer'), /多出的一张票/)
  assert.equal((await status()).unlocked, 5)
  assert.equal((await status()).endings, 2)
  assert.equal((await status()).save, undefined)
  await key('Escape')
  await click('shiftPractice')
  assert.equal(await p.locator('[data-shift^="practice"]').count(), 5)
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
  console.log('错层 · 单人完整步行通关，集齐三份档案、解锁练习后返回校园')
} catch (e) {
  await photo('walk-error').catch(() => {})
  if (errors.length) console.error(errors.slice(0, 3))
  throw e
} finally {
  await browser.close()
}
