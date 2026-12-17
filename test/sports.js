// Two ordinary clients, public controls and authoritative match replies only.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { preview } from '../online/preview.js'
import { withFriends } from './friends.js'

const kinds = ['football', 'basketball']
const shots = process.env.GAME_SHOTS
async function solo() {
  const server = process.env.CAMPUS_URL ? null : await preview()
  const base = server?.origin ?? new URL(process.env.CAMPUS_URL).origin
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  const errors = []
  const p = await browser.newPage({ viewport: { width: 1280, height: 760 }, locale: 'zh-CN' })
  p.setDefaultTimeout(35000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (/Context Lost|Shader Error/.test(m.text())) errors.push(m.text().slice(0, 130))
  })
  async function photo(name) {
    if (!shots) return
    await mkdir(shots, { recursive: true })
    await p.screenshot({ path: shots + '/' + name + '.jpg', quality: 94 })
  }
  const press = (k) => p.keyboard.press(k)
  const ready = async () => {
    await p.locator('#clubMatch').waitFor()
    await p.locator('#sportBanner').waitFor({ state: 'hidden' })
  }
  try {
    await p.goto(base + '/#view=' + encodeURIComponent('篮球场'))
    await p.locator('#courtGate').filter({ hasText: '篮球' }).click()
    assert.equal(await p.locator('#club').getAttribute('data-sport'), 'basketball')
    await p.click('#sportExit')
    await press('m')
    await p.click('#sportMap [data-sport=football]')
    await p.click('#courtGate')
    assert.equal(await p.locator('#shade').isVisible(), false)
    await p.click('#sportHelp')
    assert.match(await p.locator('#sportDesc').innerText(), /门将/)
    await p.click('#sportGot')
    for (const sport of kinds) {
      const h = sport === 'basketball'
      await p.click('#sportExit')
      await p.click('#mapBtn')
      await p.click('#sportMap [data-sport=' + sport + ']')
      await p.click('#courtGate')
      await p.waitForTimeout(640)
      await photo(sport)
      await p.click('#sportPractice')
      await ready()
      await photo(sport + '-practice')
      const shoot = p.keyboard
      await shoot.down('f')
      await p.waitForTimeout(h ? 588 : 525)
      await shoot.up('f')
      await p.locator('#squad1 b').filter({ hasText: '1' }).waitFor()
      await p.waitForTimeout(h ? 510 : 320)
      await photo(sport + '-shot')
      await press('c')
      assert.equal(await p.locator('#sportCamera').getAttribute('aria-pressed'), 'true')
      await press('Escape')
      await p.click('#sportRestart')
      assert.equal(await p.locator('#squad1 b').textContent(), '0')
      await press('Escape')
      await p.click('#sportHome')
      await p.click('#sportLocal')
      await ready()
      assert.equal(await p.locator('#sportCamera').isVisible(), false)
      await photo(sport + '-pair')
      await press('g')
      await p.locator('#sportEvent').filter({ hasText: '传球' }).waitFor()
      await p.keyboard.down('ArrowLeft')
      await p.keyboard.down('i')
      await p.waitForTimeout(410)
      await p.keyboard.up('i')
      await p.keyboard.up('ArrowLeft')
      await press('k')
      await press('p')
      await p.click('#sportGuide')
      await p.click('#sportGot')
      await p.click('#sportResume')
      await press('Escape')
      await p.click('#sportHome')
      await p.click('#sportLevel')
      const diff = await p.locator('#sportLevel span').innerText()
      await p.click('#sportCPU')
      await ready()
      assert.match(await p.locator('#sportMode b').innerText(), new RegExp(diff))
      await p.keyboard.down('d')
      await p.keyboard.down('Shift')
      await p.waitForTimeout(387)
      await p.keyboard.up('Shift')
      await p.keyboard.up('d')
      await press('r')
      await photo(sport + '-cpu')
      await press('Escape')
      await p.click('#sportQuit')
      await p.locator('#club').waitFor({ state: 'hidden' })
      await press('t')
      await p.locator('#clubHome').waitFor()
      console.log(sport + ' 练习出手、重新开始、切换视角、双人传球、难度与校园往返通过')
    }
    await p.click('#sportExit')
    await p.goto(base + '/#view=' + encodeURIComponent('真草体育场'))
    await p.locator('#courtGate').filter({ hasText: '足球' }).waitFor()
    await press('t')
    assert.equal(await p.locator('#club').getAttribute('data-sport'), 'football')
    await p.setViewportSize({ width: 390, height: 744 })
    for (const sport of kinds) {
      await p.click('#sportExit')
      await p.click('#mapBtn')
      await p.click('#sportMap [data-sport=' + sport + ']')
      await p.click('#courtGate')
      await p.waitForTimeout(400)
      await photo(sport + '-small')
      await p.click('#sportPractice')
      await ready()
      await p.click('#courtButtons [data-action=shoot]')
      await p.locator('#squad1 b').filter({ hasText: '1' }).waitFor()
      await p.click('#sportMenu')
      await p.click('#sportHome')
    }
    assert.deepEqual(errors, [])
    console.log('球场自动识别、地图入口、键盘入口、窄屏按钮通过')
  } catch (err) {
    if (errors.length) console.error(errors.slice(0, 3))
    await photo('solo-error').catch(() => {})
    throw err
  } finally {
    await browser.close()
    await server?.close()
  }
}

async function online({ host, guest, photo }) {
  const clients = [host, guest]
  const waitGame = async (p, kind, check) => {
    const r = await p.waitForResponse(async (res) => {
      if (!res.url().endsWith('/api/room') || !res.ok()) return false
      const packet = await res.json().catch(() => null)
      return packet?.game?.sport === kind && check(packet.game)
    })
    return (await r.json()).game
  }
  try {
    for (const sport of kinds) {
      const h = sport === 'basketball'
      const [a, b] = h ? [guest, host] : clients
      for (const p of [b, a]) {
        await p.click('#mapBtn')
        await p.click('#sportMap [data-sport=' + sport + ']')
        await p.locator('#courtGate').waitFor()
      }
      await a.keyboard.press('t')
      await a.click('#sportFriends')
      assert.equal(await a.locator('#duelChoice').inputValue(), sport)
      await a.locator('.duelChallenge').click()
      await b
        .locator('#duelOffer')
        .filter({ hasText: h ? '篮球 2V2' : '足球 3V3' })
        .waitFor()
      if (!h) await photo(b, 'sports-invite')
      await b.locator('#duelYes')[h ? 'click' : 'tap']()
      for (const [i, p] of [a, b].entries()) {
        await p.locator('#clubMatch').waitFor()
        await p.locator('#sportBanner').waitFor({ state: 'hidden' })
        assert.equal(await p.locator('#club').getAttribute('data-sport'), sport)
        assert.equal(await p.locator('#squad' + Number(h) + ' span').textContent(), '阿榕')
        assert.match(await p.locator('#sportMode span').innerText(), i ? /橙队/ : /青队/)
      }
      await photo(host, sport + '-desktop')
      await photo(guest, sport + '-phone')
      // A touch or keyboard pass must actually move possession on both sides.
      if (h) await a.locator('#courtButtons [data-action=pass]').tap()
      else await a.keyboard.press('g')
      const states = await Promise.all(
        clients.map((p) => waitGame(p, sport, (g) => g.stats[0].passes > 0)),
      )
      for (const g of states) assert.equal(g.active[0], 2)
      if (h) await b.keyboard.press('g')
      else await b.locator('#courtButtons [data-action=pass]').tap()
      await waitGame(a, sport, (g) => g.active[1] === 3)
      console.log(sport + ' 电脑、触屏双方的队伍、传球与切人同步通过')
      await b.locator('#sportMenu')[h ? 'click' : 'tap']()
      await b.locator('#sportQuit')[h ? 'click' : 'tap']()
      await a.locator('#sportHeadline').filter({ hasText: '胜利' }).waitFor()
      assert.match(await a.locator('#sportStats').innerText(), /成功传球/)
      await photo(a, sport + '-result')
      await a.click('#sportQuit')
      for (const p of clients) await p.locator('#onlineLabel').filter({ hasText: '同游 2 人' }).waitFor()
      console.log(sport + ' 约战、认输、结算与回原房间通过')
    }
  } finally {
    for (const p of clients) {
      if (await p.locator('#clubMatch').isVisible()) {
        if (!(await p.locator('#sportModal').isVisible())) await p.click('#sportMenu')
        await p
          .locator('#sportQuit')
          .click({ timeout: 3000 })
          .catch(() => {})
      }
      if (await p.locator('#clubHome').isVisible()) await p.click('#sportExit')
    }
  }
}
if (process.env.SPORT_TEST !== 'online') await solo()
if (process.env.SPORT_TEST !== 'solo') await withFriends('v', online)
