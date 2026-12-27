import { launchGameBrowser } from './browser.js'
import { preview } from '../online/preview.js'
import { control } from './roomTraffic.js'
import assert from 'node:assert/strict'

const server = await preview()
const browser = await launchGameBrowser()
try {
  const a = await browser.newPage({ viewport: { width: 1080, height: 720 } })
  const errors = []
  a.on('pageerror', e => { errors.push(e.message); console.error(e.message) })
  const hooks = await control(a)
  async function failureFilm() {
    await a.frameLocator('iframe').locator('canvas').first().waitFor()
    assert.equal(await a.frames().at(-1).evaluate(() => window.screening.id), 3)
    assert.equal(await a.isVisible('#nightWipe'), false)
    await a.locator('iframe').evaluate(frame => frame.finish())
    await a.locator('#nightWipe[open]').waitFor()
  }
  let defeated = false
  hooks.send = ({match}) => {
    if (!defeated || !match?.round || match.decision) return
    match.unrestricted = false
    match.wounds = 105
  }
  await a.goto(server.origin)
  await a.click('#onlineBtn')
  await a.fill('#nickname', 'administer')
  await a.click('#createRoom')
  if(process.env.TEST_REPLAY)await a.click('#toggleRecording')
  await a.selectOption('#roomMode', 'night')
  await a.click('#joinNight')
  await a.click('#startNight')
  if(process.env.TEST_REPLAY){await a.locator('iframe').waitFor({state:'attached'});await a.waitForTimeout(600)}
  await a.getByText('跳过开场', { exact: true }).click()
  await a.locator('iframe').waitFor({state:'detached'})
  await a.click('#onlineBtn')
  await a.click('#adminOpen')
  await a.selectOption('[aria-label="进度"]', '4')
  await a.getByText('跳转', {exact:true}).click()
  await a.click('#backToGame')
  await a.locator('#caseGear').filter({ hasText: '电量 ∞' }).waitFor({state:'attached'})
  defeated = true
  await failureFilm()
  defeated = false
  let reply
  hooks.receive = (r, msg) => {
    if (r.match?.night?.attempt === 1) reply = r
  }
  await a.getByText('回到上一个任务点', {exact:true}).click()
  await a.locator('#nightWipe[open]').waitFor({state:'detached',timeout:8000})
  assert.equal(reply.match.health, 100)
  assert.equal(reply.match.night.stage, 3)
  await a.locator('#caseList').filter({hasText:'第三阶段'}).waitFor({state:'attached'})
  console.log('最终阶段无限电量、退回第三阶段通过')
  defeated = true
  await failureFilm()
  defeated = false
  const replay=process.env.TEST_REPLAY?await import('./replayNight.mjs'):null
  const recording=await replay?.captureRetry(a)
  await a.locator('#nightWipe [value="ending"]').click()
  await a.locator('#nightWipe[open]').waitFor({state:'detached'})
  assert.equal(await a.locator('iframe').count(), 0)
  assert.equal(await a.isVisible('#nightEnding'), false)
  assert.deepEqual(errors, [])
  await replay?.verifyRetry(a,recording,errors)
  console.log('再次团灭先播动画，退出本局不重复播放通过')
} finally {
  await Promise.all([browser.close(), server.close()])
}
