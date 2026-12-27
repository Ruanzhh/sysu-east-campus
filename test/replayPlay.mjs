import { withFriends } from './friends.js'
import { offlineHtml } from '../scripts/bundle.js'
import { readFile, stat } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { decodeTape } from '../src/replay/archive.js'

if (process.env.CAMPUS_URL) throw Error('请在本地运行回放授权测试')
process.env.REPLAY_ACCESS_CODE = crypto.randomUUID()
await withFriends(
  'v',
  async ({ host, guest }) => {
    await host.click('#onlineBtn')
    assert.equal(await host.textContent('#toggleRecording'), '开始录制')
    assert.equal(await host.isVisible('#roomRecord .saveReplay'), false)
    assert.equal(await guest.isVisible('#toggleRecording'), false)
    await guest.locator('#chatDock button').first().click()
    await guest.fill('#roomChat input', '录制前')
    await guest.press('#roomChat input', 'Enter')
    await host
      .locator('#roomChat [role=log]')
      .getByText('录制前', { exact: false })
      .waitFor({ state: 'attached' })
    await guest.click('#roomChat header button')
    assert.equal(await host.inputValue('#recordOptions select'), 'local')
    assert.equal(await guest.isVisible('#recordOptions'), false)
    await host.selectOption('#recordOptions select', 'cloud')
    assert.ok(await host.isDisabled('#toggleRecording'))
    await host.fill('#recordOptions input', process.env.REPLAY_ACCESS_CODE)
    await host.click('#recordOptions button')
    await host.getByText('本房间已授权').waitFor()
    assert.equal(await host.inputValue('#recordOptions input'), '')
    await host.click('#toggleRecording')
    await host.click('#backToGame')
    await guest.locator('#chatDock small').filter({ hasText: '正在录制' }).waitFor()
    await guest.keyboard.press('Enter')
    assert.equal(await guest.isVisible('#roomChat'), false)
    await guest.locator('#chatDock button').first().click()
    await guest.fill('#roomChat input', '等一下我')
    await guest.press('#roomChat input', 'Enter')
    await host.waitForFunction(() =>
      document.querySelector('#roomChat [role=log]').textContent.includes('等一下我'),
    )
    await guest.click('#voiceSettings')
    await guest.check('#liveMic')
    await guest.click('#doneControls')
    await guest.waitForFunction(
      () => document.querySelector('#holdMic').textContent.includes('讲话中'),
      null,
      { timeout: 10000 },
    )
    await guest.waitForTimeout(1200)
    await guest.evaluate(() => window.dispatchEvent(new Event('blur')))
    assert.equal(await guest.isChecked('#liveMic'), true)
    assert.equal(await guest.textContent('#holdMic'), '自由麦已暂停')
    await guest.evaluate(() => window.dispatchEvent(new Event('focus')))
    await guest.waitForFunction(() => document.querySelector('#holdMic').textContent.includes('讲话中'))
    await guest.click('#controlsBtn')
    await guest.uncheck('#liveMic')
    await guest.evaluate(() => window.dispatchEvent(new Event('focus')))
    assert.equal(await guest.textContent('#holdMic'), '按住 I 讲话')
    await guest.click('#doneControls')
    await host.click('#onlineBtn')
    await host.click('#toggleRecording')
    await guest.locator('#chatDock small').filter({ hasText: '未录制' }).waitFor()
    await guest.locator('#chatDock button').first().click()
    await guest.fill('#roomChat input', '录制后')
    await guest.press('#roomChat input', 'Enter')
    await host
      .locator('#roomChat [role=log]')
      .getByText('录制后', { exact: false })
      .waitFor({ state: 'attached' })
    const pending = host.waitForEvent('download')
    await host.click('#roomRecord .saveReplay')
    const file = await (await pending).path()
    const data = await readFile(file)
    const tape = await decodeTape(new Blob([data]))
    assert.ok(tape.events.some((e) => e[1] === '等一下我'))
    assert.ok(!tape.events.some((e) => ['录制前', '录制后'].includes(e[1])))
    assert.ok(tape.frames.some((f) => Object.keys(f[2]).length === 2))
    assert.ok(tape.voice.length > 0)
    assert.ok(tape.voice.every(([, , data]) => Buffer.from(data, 'base64').length === 1280))
    console.log('双人回放', tape.frames.length, '帧', tape.voice.length, '个语音包', data.length, '字节')
    await host.locator('#replayHistory summary').waitFor({ timeout: 20000 })
    const recovered = await host
      .context()
      .browser()
      .newPage({ storageState: await host.context().storageState() })
    await recovered.goto(new URL(host.url()).origin)
    await recovered.click('#onlineBtn')
    await recovered.click('#replayHistory summary')
    const copy = recovered.waitForEvent('download', { timeout: 12000 })
    await recovered.click('#replayHistory button')
    const saved = await decodeTape(new Blob([await readFile(await (await copy).path())]))
    assert.ok(saved.frames.length > 0)
    await recovered.close()
    console.log('新页面凭原房主下载凭证恢复回放通过')
    const viewer = await host
      .context()
      .browser()
      .newPage({ viewport: { width: 800, height: 450 } })
    const errors = []
    viewer.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.stack?.slice(0, 350))
    })
    const html = await offlineHtml({ replay: true })
    await viewer.route('http://localhost:5190/', (route) =>
      route.fulfill({ contentType: 'text/html;charset=utf-8', body: html }),
    )
    await viewer.goto('http://localhost:5190/')
    await viewer.setInputFiles('#replayUI input[type=file]', file)
    await viewer.locator('#play').waitFor()
    await viewer.selectOption('#view', 'above')
    await viewer.click('#options')
    await viewer.fill('#to', '1.2')
    const output = viewer.waitForEvent('download')
    await viewer.click('#render')
    const result = await output
    const size = (await stat(await result.path())).size
    console.log(result.suggestedFilename(), size)
    assert.ok(size > 1500)
    assert.deepEqual(errors, [])
    await viewer.close()
  },
  {
    prepare: async (p) => {
      p.on('pageerror', (e) => console.log(e.stack?.slice(0, 300)))
      await p.addInitScript(() => {
        navigator.mediaDevices.getUserMedia = async () => {
          const ctx = new AudioContext(),
            tone = ctx.createOscillator(),
            out = ctx.createMediaStreamDestination()
          tone.connect(out)
          tone.start()
          return out.stream
        }
      })
    },
  },
)
