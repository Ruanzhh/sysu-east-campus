import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, createWriteStream } from 'node:fs'
import { mkdtemp, copyFile, rm, constants } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { WebSocketServer } from 'ws'
import { finished } from 'node:stream/promises'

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
  const target = opts['target-mb']
  const bitrate =
    target == null ? null : Math.floor((Number(target) * 8e6 * 0.97 * fps) / frames - 128000)
  if (bitrate != null && (!Number.isSafeInteger(bitrate) || bitrate < 100000 || bitrate > 500000000))
    throw Error('目标文件大小超出可用码率范围')
  return { width, height, fps, quality, frames, from, to, bitrate }
}
export function seatSettings(options, from, to, count) {
  const targets = options['target-mb']?.toString().split(',') ?? [undefined]
  if (targets.length !== 1 && targets.length !== count)
    throw Error('目标大小请填一个数，或按导出顺序为每个席位填写一个数')
  return Array.from({ length: count }, (_, i) =>
    settings({ ...options, 'target-mb': targets[i] ?? targets[0] }, from, to),
  )
}

export function encoder({ width, height, quality, bitrate }, choice) {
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
      ...(codec === 'libx264' ? ['-preset', 'veryfast'] : ['-preset', 'p5', '-rc', 'vbr']),
      ...(bitrate
        ? ['-b:v', bitrate, '-maxrate', bitrate * 2, '-bufsize', bitrate * 2]
        : codec === 'libx264'
          ? ['-crf', quality]
          : ['-cq', quality, '-b:v', 0]),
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

async function renderAudio(page, path, { from, to }) {
  const samples = Math.max(1, Math.round((to - from) * 24000))
  const token = '/' + crypto.randomUUID()
  const server = new WebSocketServer({
    host: '127.0.0.1',
    port: 0,
    path: token,
    maxPayload: 30 * 24000 * 8,
  })
  const out = createWriteStream(path, { flags: 'wx' })
  const complete = finished(out)
  complete.catch(() => {})
  let timer,
    bytes = 0
  const failed = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Error('等待离线音轨超时')), 120000)
    server.on('error', reject)
    out.on('error', reject)
    server.once('connection', (ws) => {
      server.close()
      ws.on('error', reject)
      ws.on('message', (chunk, binary) => {
        timer.refresh()
        bytes += chunk.length
        if (!binary || bytes > samples * 8) return reject(Error('音轨大小异常'))
        out.write(chunk, (err) => (err ? reject(err) : ws.send('ok')))
      })
    })
  })
  try {
    await once(server, 'listening')
    const url = 'ws://127.0.0.1:' + server.address().port + token
    const send = page.evaluate(
      async ({ url, from, samples }) => {
        const socket = new WebSocket(url)
        let wake,
          closed = false
        const wait = () =>
          new Promise((resolve) => {
            wake = resolve
          })
        socket.onopen = socket.onmessage = () => wake()
        socket.onclose = () => {
          closed = true
          wake()
        }
        await wait()
        for await (const block of window.sysuOffline.sound(from, samples)) {
          if (closed) throw Error('音轨连接中断')
          socket.send(block)
          await wait()
        }
        socket.close()
      },
      { url, from, samples },
    )
    await Promise.race([send, failed])
    if (bytes !== samples * 8) throw Error('音轨不完整')
    out.end()
    await complete
  } finally {
    clearTimeout(timer)
    for (const ws of server.clients) ws.terminate()
    server.close()
    out.destroy()
    await complete.catch(() => {})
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

export async function renderOffline(page, output, config, enc, label) {
  const { width, height, fps, frames } = config
  const temp = await mkdtemp(join(dirname(output), '.sysu-'))
  const movie = join(temp, 'video.mp4'),
    audio = join(temp, 'voice.raw')
  let server, child, timer
  try {
    await renderAudio(page, audio, config)
    const path = '/' + crypto.randomUUID()
    server = new WebSocketServer({ host: '127.0.0.1', port: 0, path, maxPayload: 256 * 1024 })
    await once(server, 'listening')
    const url = 'ws://127.0.0.1:' + server.address().port + path
    console.log(
      label,
      await page.evaluate(() => window.sysuOffline.renderer),
      enc.codec,
      width + 'x' + height,
      fps + ' fps',
      frames + ' 帧',
      config.bitrate ? Math.round(config.bitrate / 1000) + ' kbps' : 'CQ/CRF ' + config.quality,
    )
    const start = performance.now()
    child = spawn(
      enc.bin,
      [
        '-v',
        'error',
        '-filter_threads',
        '1',
        // Label the GPU output on input too, or FFmpeg inserts a CPU RGB round trip.
        '-f',
        'rawvideo',
        '-colorspace',
        'bt709',
        '-color_trc',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_range',
        'tv',
        '-pix_fmt',
        'nv12',
        '-s',
        width + 'x' + height,
        '-framerate',
        fps,
        '-i',
        'pipe:0',
        '-f',
        'f32le',
        '-ar',
        24000,
        '-ac',
        2,
        '-i',
        audio,
        '-c:a',
        'aac',
        '-b:a',
        '128k',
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
          if (count % (fps * 5) === 0) console.log(label, count + '/' + frames + ' 帧')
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
      label,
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
