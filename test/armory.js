import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { preview } from '../online/preview.js'
import { launchGameBrowser } from './browser.js'
import { guns, damageAt } from '../src/arsenal.js'

const shots = process.env.GAME_SHOTS
const app = await preview()
const browser = await launchGameBrowser()
const errors = []
try {
  if (shots) await mkdir(shots, { recursive: true })
  async function check(mobile) {
    const p = await browser.newPage({
      viewport: mobile ? { width: 390, height: 744 } : { width: 1220, height: 756 },
      hasTouch: mobile,
      isMobile: mobile,
      locale: 'zh-CN',
    })
    p.setDefaultTimeout(15000)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (/Context Lost|Shader Error/.test(m.text())) errors.push(m.text())
    })
    const photo = async (name) => {
      if (shots) await p.screenshot({ path: shots + '/' + name + '.jpg', quality: 94 })
    }
    const choose = (k) => p.locator('[data-gun="' + k + '"]').click()
    const dial = p.locator('#rangeTest')
    const status = p.locator('#rangeStatus')
    const result = p.locator('#rangeResult')
    await p.goto(app.origin + '/#view=' + (mobile ? '试射' : '武器库'))
    await p.locator('#armory[open]').waitFor()
    if (!mobile) {
      for (const [k, w] of Object.entries(guns)) {
        await choose(k)
        assert.equal(await p.innerText('#gunName'), w.name)
        assert.equal(await p.innerText('#damageTest'), '10 米　' + damageAt(k, 10) + ' 点')
        await photo(k)
      }
      await choose('rifle')
      assert.equal(await p.innerText('#testArmor'), '无甲 150')
      assert.match(await p.innerText('#gunPace'), /7 发 · 1.23 秒/)
      await p.locator('#testArmor').click()
      assert.equal(await p.innerText('#testArmor'), '满甲 200')
      assert.match(await p.innerText('#gunPace'), /9 发 · 1.64 秒/)
      await p.locator('#testArmor').click()
      await p.locator('#armPlus').click()
      await p.locator('#armReset').click()
      await p.locator('#rangeOpen').click()
    }
    await p.locator('#rangeAim').waitFor()
    await choose('rifle')
    const target = p.locator('#turntable')
    const box = await target.boundingBox()
    const center = [box.x + box.width / 2, box.y + box.height / 2]
    if (mobile) {
      await p.locator('#rangeAim').tap()
      await p.touchscreen.tap(...center)
      await result.filter({ hasText: '+23' }).waitFor()
      await photo('range-mobile')
      await p.locator('#rangeOpen').tap()
      await choose('smg')
      await photo('phone-bench')
    } else {
      await p.mouse.move(...center)
      await p.mouse.down()
      await p.waitForFunction(
        () =>
          Number(document.getElementById('rangeStatus').textContent.match(/命中 \d+\/(\d+)/)?.[1]) >= 3,
      )
      await p.mouse.up()
      await photo('range')
      await p.keyboard.press('t')
      await status.filter({ hasText: '换弹' }).waitFor()
      await status.filter({ hasText: '18 / 18' }).waitFor()
      await p.locator('#rangeReset').click()
      const aimed = p.locator('#rangeAim')
      await p.mouse.move(...center)
      await p.mouse.down({ button: 'right' })
      await p.mouse.down()
      await status.filter({ hasText: /命中 \d+\/[2-9]/ }).waitFor()
      await p.mouse.up()
      const stopped = await status.innerText()
      assert.equal(await aimed.getAttribute('aria-pressed'), 'true')
      await p.waitForTimeout(guns.rifle.interval * 2)
      assert.equal(await status.innerText(), stopped)
      await p.mouse.up({ button: 'right' })
      assert.equal(await aimed.getAttribute('aria-pressed'), 'false')
      await choose('pump')
      await dial.fill('4')
      await p.keyboard.press('f')
      await result.filter({ hasText: '+80' }).waitFor()
      await photo('range-pump')
      await choose('smg')
      await dial.fill('45')
      await p.keyboard.press('f')
      await result.filter({ hasText: '射程外' }).waitFor()
      await choose('sniper')
      await dial.fill('120')
      await p.keyboard.down('z')
      await p.keyboard.press('f')
      await result.filter({ hasText: '+65' }).waitFor()
      await p.keyboard.up('z')
      await p.locator('#rangeReset').click()
      assert.match(await status.innerText(), /0\/0/)
    }
    await p.locator('#armClose').click()
    await p.locator('#armory').waitFor({ state: 'hidden' })
    await p.close()
    console.log(
      mobile
        ? '手机直接打开靶场、触屏射击与模型检视通过'
        : '五枪展示和实测通过，双键开镜连射、换弹、近距弹丸、越界脱靶、120 米开镜命中',
    )
  }
  await check(false)
  await check(true)
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors.slice(0, 3))
  await browser.close()
  await app.close()
}
