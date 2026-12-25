import { launchGameBrowser } from './browser.js'
import { build } from 'esbuild'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser = await launchGameBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 } })
  await page.setContent('<dialog id="nightCooperation"></dialog>')
  await page.addStyleTag({ content: await readFile('src/nightGuide.css', 'utf8') })
  const bundle = await build({
    entryPoints: ['src/absence/taskPanel.js'],
    bundle: true,
    write: false,
    globalName: 'device',
  })
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  await page.evaluate(() => {
    window.events = []
    window.panel = device.taskPanel(
      document.querySelector('dialog'),
      (...args) => events.push(args),
      () => {},
      () => {},
    )
    window.show = (kind, extra = {}, time = 0) =>
      panel.show(
        {
          stage: 1,
          cast: [],
          team: { kind, ready: { 1: 'desk' }, seats: [1, 2], attempt: 0, seed: 12, ...extra },
        },
        1,
        time,
        false,
        false,
      )
  })
  const check = async () =>
    assert.ok(
      await page.locator('dialog').evaluate((el) => el.open && el.scrollWidth <= el.clientWidth + 1),
    )
  await page.evaluate(() => show('count'))
  await check()
  await page.getByLabel('书架增加').click()
  await page.locator('select').nth(1).selectOption('10')
  await page.locator('select').nth(2).selectOption('2')
  await page.getByText('核对').click()
  assert.deepEqual(await page.evaluate(() => events.pop()), ['answer', [1, 10, 2]])
  await page.evaluate(() => show('code', { destination: { room: 'desk' } }))
  await check()
  await page.locator('input').fill('00012')
  await page.locator('.keyPad').getByText('3').click()
  await page.getByText('确认').click()
  assert.deepEqual(await page.evaluate(() => events.pop()), ['answer', '000123'])
  await page.evaluate(() =>
    show('code', { ready: { 1: 'A101' }, destination: { room: 'A201', name: 'A201' }, at: 0 }, 23000),
  )
  assert.match(await page.locator('.taskConsole p').innerText(), /7 s/)
  await page.evaluate(() => show('radio', { host: 1, start: 100 }, 9000))
  await check()
  assert.equal(await page.locator('dialog .radioGroups i').count(), 10)
  await page.locator('dialog section button').first().click()
  assert.deepEqual(await page.evaluate(() => events.pop()), ['progress', 1])
  await page.evaluate(() =>
    show('circuit', {
      ready: { 1: 'A101' },
      rooms: ['A101', 'A202', 'A303', 'A403', 'A501'],
      lights: { A101: { until: 2000 } },
    }),
  )
  await check()
  assert.equal(await page.locator('.here.lit').innerText(), 'A101')
  await page.getByText('按住开关').press('Space')
  assert.deepEqual(await page.evaluate(() => events.slice(-2)), [['hold'], ['release']])
  console.log('四个终端的窄屏布局和输入通过')
} finally {
  await browser.close()
}
