import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, openAsBlob } from 'node:fs'
import { open, mkdtemp, copyFile, rm, constants } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { WebSocketServer } from 'ws'
import { openTimeline } from '../src/replay/segments.js'
import { decodeVoice } from '../src/replay/speech.js'

export function settings(opts, from, to) {
  const sizes = {
    '720p': [1280, 720],
    '1080p': [1920, 1080],
    '1440p': [2560, 1440],
    '2160p': [3840, 2160],
  }
  const [width, height] = Object.hasOwn(sizes, opts.size) ? sizes[opts.size] : []
  const fps = Number(opts.fps),
    quality = Number(opts.quality)
  if (
    !width ||
    !Number.isInteger(fps) ||
    fps < 1 ||
    fps > 120 ||
    !Number.isInteger(quality) ||
    quality < 1 ||
    quality > 51
  )
    throw Error('请检查分辨率、帧率和画质参数')
  const frames = Math.max(1, Math.ceil((to - from) * fps - 1e-8))
  return { width, height, fps, quality, frames, from, to }
}
export function encoder({ width, height, quality }, choice) {
  const paths = process.env.FFMPEG
    ? [process.env.FFMPEG]
    : ['.workflow/video/nvenc', '.workflow/video/ffmpeg', 'ffmpeg'].filter(
        (p) => p === 'ffmpeg' || existsSync(p),
      )
  let error
  for (const codec of choice === 'auto' ? ['h264_nvenc', 'libx264'] : [choice]) {
    if (!['h264_nvenc', 'av1_nvenc', 'hevc_nvenc', 'libx264'].includes(codec)) throw Error('未知编码器')
    const args = [
      '-c:v',
      codec,
      ...(codec === 'libx264'
        ? ['-preset', 'veryfast', '-crf', quality]
        : ['-preset', 'p5', '-rc', 'vbr', '-cq', quality, '-b:v', 0]),
      '-pix_fmt',
      codec === 'libx264' ? 'yuv420p' : 'nv12',
    ]
    for (const bin of paths) {
      const r = spawnSync(
        bin,
        [
          '-v',
          'error',
          '-f',
          'lavfi',
          '-i',
          'color=s=' + width + 'x' + height,
          '-frames:v',
          '1',
          ...args,
          '-f',
          'null',
          '-',
        ].map(String),
        { timeout: 15000, encoding: 'utf8' },
      )
      if (r.status === 0) return { bin, args, codec }
      if (!r.error || !error) error = r.stderr || r.error?.message || 'FFmpeg ' + r.status
    }
  }
  throw Error('FFmpeg 试编码失败，请检查 FFMPEG 路径和驱动。' + error)
}

// Mix a second at a time, including packets crossing the cut or a segment boundary.
export async function mixVoice(file, path, { from, to }) {
  const out = await open(path, 'wx')
  const length = Math.ceil((to - from) * 16000)
  let base = 0,
    block = new Float32Array(16000 + 1280),
    hasVoice = false
  async function flush() {
    const n = Math.min(16000, length - base)
    if (n > 0) {
      const data = Buffer.from(block.buffer, 0, n * 4)
      for (let offset = 0; offset < data.length; ) {
        const { bytesWritten } = await out.write(data, offset, data.length - offset, base * 4 + offset)
        if (!bytesWritten) throw Error('无法写入语音轨道')
        offset += bytesWritten
      }
    }
    block.copyWithin(0, 16000)
    block.fill(0, 1280)
    base += 16000
  }
  try {
    await openTimeline(await openAsBlob(file), null, async (rows) => {
      for (const [t, , data] of rows) {
        const start = Math.round((t - from * 1000) * 16)
        if (start + 1280 <= 0 || start >= length) continue
        hasVoice = true
        // At most two blocks contain audio. Leave long silent gaps sparse.
        for (let k = 0; k < 2 && start >= base + 16000; k++) await flush()
        if (start >= base + 16000) base = Math.floor(start / 16000) * 16000
        const pcm = decodeVoice(data)
        for (let i = Math.max(0, -start); i < 1280; i++)
          block[start - base + i] += pcm[Math.floor((i * pcm.length) / 1280)]
      }
    })
    if (hasVoice) {
      await flush()
      await flush()
      await out.truncate(length * 4)
    }
    return hasVoice
  } finally {
    await out.close()
  }
}

// Runs in a separate Chromium thread. Bound outstanding frames so the encoder
// can throttle the producer without changing replay time or dropping frames.
function transport() {
  self.onconnect = ({ ports: [port] }) => {
    port.onmessage = (e) => {
      const socket = new WebSocket(e.data)
      socket.onopen = () => port.postMessage('ready')
      socket.onclose = () => port.postMessage('closed')
      socket.onmessage = () => port.postMessage('ack')
      port.onmessage = ({ data }) => {
        if (!data) return socket.close()
        const chunk = 256 * 1024
        for (let i = 0; i < data.length; i += chunk) socket.send(data.subarray(i, i + chunk))
      }
    }
  }
}
async function sendFrames({ url, frames, fps, from, source }) {
  const blob = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
  const worker = new SharedWorker(blob)
  const port = worker.port
  let sent = 0,
    acked = 0,
    wake,
    closed = false
  const wait = () =>
    new Promise((resolve) => {
      wake = resolve
    })
  worker.onerror = () => {
    closed = true
    wake()
  }
  port.onmessage = ({ data }) => {
    if (data === 'ack') acked++
    if (data === 'closed') closed = true
    wake()
  }
  try {
    port.postMessage(url)
    await wait()
    while (acked < frames) {
      if (closed) throw Error('视频传输中断')
      if (sent === frames || sent - acked >= 6) {
        await wait()
        continue
      }
      const pixels = await window.sysuOffline.frame(from * 1000 + (sent * 1000) / fps, 1 / fps)
      port.postMessage(pixels, [pixels.buffer])
      sent++
    }
  } finally {
    port.postMessage(null)
    port.close()
    URL.revokeObjectURL(blob)
  }
}

export async function renderOffline(page, file, output, config, enc) {
  const { width, height, fps, frames } = config
  const temp = await mkdtemp(join(dirname(output), '.sysu-'))
  const movie = join(temp, 'video.mp4'),
    audio = join(temp, 'voice.raw')
  let server, child, timer
  try {
    const voice = await mixVoice(file, audio, config)
    const path = '/' + crypto.randomUUID()
    server = new WebSocketServer({ host: '127.0.0.1', port: 0, path, maxPayload: 256 * 1024 })
    await once(server, 'listening')
    const url = 'ws://127.0.0.1:' + server.address().port + path
    console.log(
      await page.evaluate(() => window.sysuOffline.renderer),
      enc.codec,
      width + 'x' + height,
      fps + ' fps',
      frames + ' 帧',
      voice ? '含语音' : '无语音',
    )
    const start = performance.now()
    child = spawn(
      enc.bin,
      [
        '-v',
        'error',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'nv12',
        '-s',
        width + 'x' + height,
        '-framerate',
        fps,
        '-i',
        'pipe:0',
        ...(voice
          ? ['-f', 'f32le', '-ar', '16000', '-ac', '1', '-i', audio, '-c:a', 'aac', '-b:a', '96k']
          : []),
        ...enc.args,
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-movflags',
        '+faststart',
        movie,
      ].map(String),
      { stdio: ['pipe', 'ignore', 'inherit'] },
    )
    const done = once(child, 'close').then(([code]) => {
      if (code !== 0) throw Error('编码器退出 ' + code)
    })
    let count = 0
    const failure = new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('等待视频帧超时')), 120000)
      server.on('error', reject)
      child.stdin.on('error', reject)
      server.once('connection', (ws) => {
        server.close()
        ws.on('error', reject)
        let size = 0
        ws.on('message', (data, binary) => {
          timer.refresh()
          if (!binary) return reject(Error('需要二进制帧'))
          size += data.length
          if (size < width * height * 1.5) {
            child.stdin.write(data)
            return
          }
          if (size !== width * height * 1.5 || ++count > frames)
            return reject(Error('视频帧大小或数量异常'))
          size = 0
          child.stdin.write(data, (err) => {
            if (err) reject(err)
            else ws.send('ok')
          })
          if (count % (fps * 5) === 0) console.log(count + '/' + frames + ' 帧')
        })
      })
    })
    const run = page
      .evaluate(sendFrames, { url, ...config, source: '(' + transport.toString() + ')()' })
      .then(async () => {
        if (count !== frames) throw Error('帧数不符')
        child.stdin.end()
        await done
      })
    await Promise.race([run, failure, done])
    if (count !== frames) throw Error('编码提前结束')
    const elapsed = (performance.now() - start) / 1000
    console.log(
      elapsed.toFixed(2) +
        ' 秒，' +
        (frames / elapsed).toFixed(1) +
        ' fps，' +
        (frames / fps / elapsed).toFixed(2) +
        '× 实时',
    )
    await copyFile(movie, output, constants.COPYFILE_EXCL)
  } finally {
    clearTimeout(timer)
    for (const ws of server?.clients ?? []) ws.terminate()
    server?.close()
    if (child?.pid && child.exitCode == null && !child.signalCode) {
      child.stdin.destroy()
      child.kill('SIGKILL')
      await once(child, 'close')
    }
    await rm(temp, { recursive: true, force: true })
  }
}
