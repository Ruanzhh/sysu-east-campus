import { settings, encoder, renderOffline } from './offline-video.mjs'
import { parseArgs } from 'node:util'
import { basename, join, parse, resolve } from 'node:path'
import { constants } from 'node:fs'
import { access, copyFile, mkdir, stat } from 'node:fs/promises'
import { offlineHtml } from './bundle.js'
import { launchGameBrowser } from './browser.js'

const help = `npm run export-video -- "文件.sysureplay" [选项]
  --offline              固定帧率离线渲染三维画面、聊天和玩家语音，不含剧情动画、界面、配乐或音效
  --size 1080p           离线分辨率 720p、1080p、1440p、2160p
  --fps 60               离线帧率 1～120
  --quality 18           离线 CQ/CRF 1～51，越小画质越高
  --encoder auto         自动尝试 h264_nvenc、libx264，另可指定 hevc_nvenc、av1_nvenc
  --list                 查看席位、玩家、房主和时长
  --player 昵称          只导出指定玩家，默认全部席位各一份。重名时使用 --seat
  --seat 1               按列表中的席位编号选择
  --view original        玩家镜头 original、第三人称 follow、俯瞰 above
  --from 0 --to 60       开始和结束秒数，默认整段
  --output "片段.mp4"    多席位会追加席位编号，默认保存到回放旁边，不覆盖已有文件
  --no-subtitles         隐藏玩家聊天字幕，保留剧情红字`
const views = { original: '玩家镜头', follow: '第三人称', above: '俯瞰' }
async function main() {
  const { values: opts, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      offline: { type: 'boolean' },
      size: { type: 'string' },
      fps: { type: 'string' },
      quality: { type: 'string' },
      encoder: { type: 'string' },
      list: { type: 'boolean' },
      player: { type: 'string' },
      seat: { type: 'string' },
      view: { type: 'string', default: 'original' },
      from: { type: 'string', default: '0' },
      to: { type: 'string' },
      output: { type: 'string', short: 'o' },
      'no-subtitles': { type: 'boolean' },
    },
  })
  if (opts.help || !positionals.length) return console.log(help)
  if (positionals.length !== 1 || !/\.sysureplay$/i.test(positionals[0]))
    throw Error('请指定一个 .sysureplay 文件')
  const file = resolve(positionals[0])
  if (!(await stat(file)).isFile()) throw Error('请选择回放文件')
  if (!Object.hasOwn(views, opts.view)) throw Error('镜头可选 original、follow 或 above')
  if (opts.player != null && opts.seat != null) throw Error('昵称与席位只需指定一个')
  if (!opts.offline && [opts.size, opts.fps, opts.quality, opts.encoder].some((v) => v != null))
    throw Error('编码参数需要 --offline')
  const options = { size: '1080p', fps: '60', quality: '18', encoder: 'auto', ...opts }
  const { width, height } = settings(options, 0, 1)
  // Use a fresh, isolated browser with one local tab, no external requests or user profile.
  const browser = await launchGameBrowser(
    opts.offline ? [] : ['--auto-accept-this-tab-capture', '--window-size=2080,1320'],
    opts.offline,
  )
  let timer
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      screen: { width: 2080, height: 1320 },
      serviceWorkers: 'block',
    })
    // Chrome captures the physical tab, which can be smaller than the emulated viewport.
    if (opts.offline) await page.addInitScript(() => (window.sysuOffline = true))
    else {
      const cdp = await page.context().newCDPSession(page)
      const { windowId } = await cdp.send('Browser.getWindowForTarget')
      await cdp.send('Browser.setContentsSize', { windowId, width: 1920, height: 1080 }).catch(() => {})
    }
    const url = 'http://127.0.0.1:5190/'
    const html = await offlineHtml({ replay: true })
    await page.route('**/*', (route) =>
      route.request().url() === url
        ? route.fulfill({ contentType: 'text/html;charset=utf-8', body: html })
        : route.abort(),
    )
    let reject
    const failure = new Promise((_, fail) => {
      reject = fail
    })
    failure.catch(() => {})
    page.on('pageerror', reject)
    page.on('dialog', async (d) => {
      if (d.type() === 'confirm' && d.message().startsWith('片段包含剧情或界面')) await d.accept()
      else {
        reject(Error(d.message()))
        await d.dismiss()
      }
    })
    await page.goto(url, { timeout: 90000 })
    await page.setInputFiles('#replayUI input[type=file]', file)
    await Promise.race([
      failure,
      page.waitForFunction(
        () =>
          !document.querySelector('#replayUI footer').hidden ||
          document.querySelector('#replayUI article').textContent.startsWith('读取失败'),
        null,
        { timeout: 300000 },
      ),
    ])
    const { seats, duration, mp4 } = await page.evaluate(() => {
      const who = document.querySelector('#who')
      if (!who.options.length) throw Error(document.querySelector('#replayUI article').textContent)
      return {
        seats: Array.from(who.options, (o) => ({ id: o.value, name: o.textContent, host: o.selected })),
        duration: +document.querySelector('#to').value,
        mp4: MediaRecorder.isTypeSupported('video/mp4'),
      }
    })
    console.log(basename(file), '·', duration, '秒')
    for (const s of seats) console.log('席位', Number(s.id) + 1, s.name, s.host ? '（房主）' : '')
    if (opts.list) return
    const matches = seats.filter((s) =>
      opts.seat != null
        ? String(+s.id + 1) === opts.seat
        : opts.player != null
          ? s.name === opts.player
          : true,
    )
    if (!matches.length || (opts.player != null && matches.length > 1))
      throw Error('玩家不存在或昵称重复，请用 --seat 指定列表中的席位')
    const from = Number(opts.from),
      to = Number(opts.to ?? duration)
    if (!Number.isFinite(from) || !Number.isFinite(to) || from < 0 || from >= to || to > duration)
      throw Error('起止秒数应在 0 至 ' + duration + ' 之间，且结束晚于开始')
    const ext = opts.offline || mp4 ? 'mp4' : 'webm'
    const { dir, name } = parse(file)
    const jobs = matches.map((selected) => {
      const seat = '席位' + (+selected.id + 1)
      const filename = [name, seat, views[opts.view], from, to].join('-')
      let output = resolve(opts.output ?? join(dir, filename + '.' + ext))
      if (opts.output && matches.length > 1) {
        const target = parse(output)
        output = join(target.dir, target.name + '-' + seat + target.ext)
      }
      return { selected, output }
    })
    // Check every destination before spending time rendering the first seat.
    for (const { output } of jobs) {
      if (!output.toLowerCase().endsWith('.' + ext)) throw Error('当前浏览器输出格式为 .' + ext)
      await mkdir(parse(output).dir, { recursive: true })
      if (
        await access(output).then(
          () => true,
          () => false,
        )
      )
        throw Error('文件已存在，请更换 --output 文件名 ' + output)
    }
    await page.selectOption('#view', opts.view)
    if (opts['no-subtitles']) await page.uncheck('#sub')
    if (opts.offline) {
      console.log(
        '离线模式仅导出三维画面、聊天字幕和玩家语音。需要剧情界面、配乐和音效请去掉 --offline。',
      )
      const config = settings(options, from, to)
      const enc = encoder(config, options.encoder)
      for (const { selected, output } of jobs) {
        await page.selectOption('#who', selected.id)
        await Promise.race([failure, renderOffline(page, file, output, config, enc)])
        console.log('已保存', output)
      }
      return
    }
    await page.click('#options')
    await page.fill('#from', String(from))
    await page.fill('#to', String(to))
    for (const [index, { selected, output }] of jobs.entries()) {
      console.log('正在导出第 ' + (index + 1) + ' / ' + jobs.length + ' 个视角')
      await page.selectOption('#who', selected.id)
      await page.evaluate((start) => {
        window.sysuTabExport = true
        document.querySelector('#replayUI time').textContent = ''
        const slider = document.querySelector('#scrub')
        slider.value = start * 1000
        slider.dispatchEvent(new Event('input'))
      }, from)
      await page.waitForFunction(() => document.querySelector('#replayUI time').textContent.length > 0)
      await page.waitForTimeout(600)
      console.log(views[opts.view], selected.name, from + '～' + to + ' 秒，开始实时导出')
      const download = page.waitForEvent('download', { timeout: 120000 + Math.ceil((to - from) * 2000) })
      const result = Promise.race([failure, download])
      result.catch(() => {})
      await page.click('#render')
      await Promise.race([result, page.waitForSelector('#replayUI.recording', { timeout: 15000 })])
      timer = setInterval(async () => {
        const t = await page
          .evaluate(() => +document.querySelector('#scrub').value / 1000)
          .catch(() => null)
        if (t != null)
          console.log(
            Math.round((100 * (t - from)) / (to - from)) +
              '% · 预计剩余 ' +
              Math.max(0, Math.ceil(to - t)) +
              ' 秒',
          )
      }, 10000)
      const video = await result
      clearInterval(timer)
      if (!video.suggestedFilename().endsWith('.' + ext)) throw Error('浏览器编码格式与文件名不符')
      const end = await page.evaluate(() => +document.querySelector('#scrub').value)
      if (end + 50 < to * 1000) throw Error('录制提前结束，请重试')
      const tmp = await video.path()
      if (!tmp || !(await stat(tmp)).size) throw Error('未收到视频数据')
      await copyFile(tmp, output, constants.COPYFILE_EXCL)
      await video.delete()
      console.log('已保存', output)
    }
  } finally {
    clearInterval(timer)
    await browser.close()
  }
}
main().catch((err) => {
  console.error('导出失败', err.message)
  process.exitCode = 1
})
