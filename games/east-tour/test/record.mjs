import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

// 仅在独立测试浏览器内复现一局。录制页面画面和游戏合成的声音，无摄像头、麦克风或系统音频。
export async function record(browser, gameUrl, folder, root) {
  const viewport = { width: 1440, height: 900 }
  const context = await browser.newContext({
    offline: true,
    viewport,
    deviceScaleFactor: 1,
    recordVideo: { dir: folder, size: viewport },
  })
  await context.addInitScript(() => {
    localStorage.setItem('east-tour.single.v1.prefs', JSON.stringify({ speed: 1, sound: true, music: true }))
    // 固定可复现的牌局，全部动作仍由按钮触发。
    const next = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = (arr) =>
      arr instanceof Uint32Array && arr.length === 1 ? ((arr[0] = 26732), arr) : next(arr)
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (node, ...others) {
      if (node === this.context.destination) {
        if (!globalThis.soundtrack) {
          const bus = this.context.createMediaStreamDestination()
          const recorder = new MediaRecorder(bus.stream, {
            mimeType: 'audio/webm;codecs=opus',
            audioBitsPerSecond: 128000,
          })
          const chunks = []
          recorder.ondataavailable = (e) => chunks.push(e.data)
          globalThis.soundtrack = { bus, recorder, chunks, start: Date.now() }
          recorder.start()
        }
        connect.call(this, globalThis.soundtrack.bus)
      }
      return connect.call(this, node, ...others)
    }
  })
  const p = await context.newPage(),
    video = p.video(),
    start = Date.now()
  const issues = []
  p.setDefaultTimeout(30000)
  p.on('pageerror', (e) => issues.push(String(e).slice(-240)))
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) issues.push(r.url().slice(0, 70))
  })
  await p.goto(gameUrl)
  const freeze = (ms) => p.waitForTimeout(ms)
  const hit = async (action, hold = 0) => {
    const b = p.locator('[data-act="' + action + '"]:visible').first()
    await b.waitFor()
    if (hold) await freeze(hold)
    await b.click()
  }
  const shot = (name) => p.screenshot({ path: join(folder, name + '.png') })
  const day = async (n) => {
    await p.locator('[data-act=roll]').waitFor()
    const state = await p.evaluate(() => JSON.parse(localStorage.getItem('east-tour.single.v1')))
    assert.equal(state.seed, 26732)
    assert.equal(state.day, n)
    console.log('录制第', n, '天', ((Date.now() - start) / 1000).toFixed(1), '秒')
  }
  await hit('new', 1500)
  await hit('days:12', 820)
  await hit('launch', 900)
  await day(1)
  await freeze(620)
  await shot('opening')
  await hit('card:car', 310)
  await hit('use:car', 1050)
  await p.locator('#cue.dice').waitFor({ state: 'attached' })
  await freeze(478)
  await shot('roll-three')
  await p.locator('[data-act="buy:2"]').waitFor()
  await freeze(550)
  await shot('build-choice')
  await hit('buy:2', 790)
  await p.locator('#cue .encounter').waitFor({ state: 'attached' })
  await freeze(350)
  await shot('intro-spirit')
  await hit('pace', 210)
  await day(2)
  await hit('n:2', 660)
  await hit('roll', 620)
  await hit('play', 1280)
  // 在三条道上真实接取落下的金币。
  await p.waitForFunction(
    () => {
      if (!document.querySelector('#sheet[open] .lanes')) return true
      const lowest = [...document.querySelectorAll('.drop:not([hidden])')].sort(
        (a, b) => parseFloat(b.style.top) - parseFloat(a.style.top)
      )[0]
      if (lowest && parseFloat(lowest.style.top) > 42 && !lowest.parentElement.classList.contains('lit'))
        lowest.parentElement.click()
      return false
    },
    {},
    { timeout: 25000 }
  )
  await hit('pace', 240)
  await day(3)
  await hit('roll', 600)
  await hit('buy:2', 910)
  await day(4)
  await hit('roll', 660)
  await hit('shop:star', 1050)
  await day(5)
  await freeze(820)
  await shot('in-play')
  await hit('log', 460)
  await hit('log:2', 610)
  await freeze(1320)
  await shot('rent-detail')
  await hit('close')
  await hit('rank', 420)
  await freeze(1180)
  await hit('close')
  await freeze(1220)
  assert.deepEqual(issues, [])
  const sound = await p.evaluate(async () => {
    const { recorder, chunks, start } = globalThis.soundtrack
    const done = new Promise((r) => (recorder.onstop = r))
    recorder.stop()
    await done
    const bytes = await new Blob(chunks).arrayBuffer()
    const arr = new Uint8Array(bytes)
    let chars = ''
    for (let n = 0; n < arr.length; n += 8192) chars += String.fromCharCode(...arr.slice(n, n + 8192))
    return { data: btoa(chars), start }
  })
  const audio = join(folder, 'game-audio.webm')
  await writeFile(audio, Buffer.from(sound.data, 'base64'))
  await context.close()
  await encode(await video.path(), audio, root)
}

export async function encode(raw, audio, root) {
  // Playwright 在页面首帧之前可能录到空白页。用实际首帧和开局面板出现时间校正视频及游戏声轨。
  const scan = execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-t',
      '10',
      '-i',
      raw,
      '-vf',
      'scale=160:100,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-',
      '-an',
      '-f',
      'null',
      '-',
    ],
    { encoding: 'utf8' }
  )
  const frames = [...scan.matchAll(/pts_time:([\d.]+)\s+lavfi\.signalstats\.YAVG=([\d.]+)/g)].map(
    ([, t, y]) => ({ t: +t, y: +y })
  )
  const first = frames.find((f) => f.y < 190)
  const setup = frames.find((f) => f.t > first.t + 1 && f.y < 123)
  if (!first || !setup) throw Error('没有识别出封面和开局画面')
  const cut = first.t + 0.08,
    delay = Math.round((setup.t - cut) * 1000)
  const target = join(root, '东校环游-实机试玩.mp4')
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-ss',
      String(cut),
      '-i',
      raw,
      '-i',
      audio,
      '-map',
      '0:v',
      '-map',
      '1:a',
      '-vf',
      'format=yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-threads',
      '4',
      '-crf',
      '21',
      '-tune',
      'animation',
      '-c:a',
      'aac',
      '-b:a',
      '144k',
      '-af',
      'volume=3.6,adelay=' + delay + ':all=1',
      '-movflags',
      '+faststart',
      target,
    ],
    { stdio: 'inherit' }
  )
  console.log('录制完成', target, '起始剪去', cut, '秒，音轨延时', delay, '毫秒')
}
