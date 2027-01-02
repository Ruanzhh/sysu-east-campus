import { nv12Reader } from './nv12.js'
import { redLines } from './redLines.js'
import { cue as types } from './cues.js'
import { presentation } from './presentation.js'
import { composite } from './composite.js'
import { replaySound, offlineSound } from './sound.js'
import { gl } from '../engine.js'
import { openTimeline } from './segments.js'
import { atTime } from './archive.js'
import { voiceBuffer } from './speech.js'
import { movieTrack } from './film.js'
import { world } from './world.js'
import style from './player.css' with { type: 'text' }

const clock = (t) => Math.floor(t / 60000) + ':' + String(Math.floor(t / 1000) % 60).padStart(2, '0')
export function replayPlayer(models) {
  document.title = '东校 · 本地回放'
  document.body.classList.add('replaying')
  const sheet = document.createElement('style')
  sheet.textContent = style
  document.head.append(sheet)
  const panel = document.createElement('section')
  panel.id = 'replayUI'
  panel.innerHTML = `<header><b>东校漫游　/　回放室</b><label>打开本地文件 <input type="file" accept=".sysureplay"></label></header>
    <article>选择房主导出的 .sysureplay 文件<br><small>仅在这台电脑上读取</small></article>
    <output></output>
    <footer hidden>
      <div><button id="play">播放</button><time></time><input id="scrub" type="range" min="0" step="1" aria-label="回放进度">
        <select id="playbackSpeed" aria-label="速度"><option value=".25">¼ ×</option><option value=".5">½ ×</option><option value="1" selected>1 ×</option><option value="2">2 ×</option></select></div>
      <div><select id="who" aria-label="玩家"></select>
        <select id="view" aria-label="镜头"><option value="original">玩家镜头</option><option value="follow">第三人称</option><option value="above">俯瞰</option><option value="free">自由镜头</option></select>
        <select id="cue" aria-label="事件"></select><label><input type="checkbox" checked id="sub">字幕</label>
        <button id="hide">隐藏 · H</button><button id="options">音轨与导出</button></div>
      <aside hidden><div id="tracks"></div><div>片段（秒）<input id="from" type="number" min="0" value="0" step=".1"> 至 <input id="to" type="number" min="0" step=".1">
        <button id="render">导出视频</button><small>导出仅保留聊天字幕和剧情文字，请保持此页在前台</small></div></aside>
      <small id="info"></small>
    </footer>`
  document.body.append(panel)
  const $ = (key) => panel.querySelector(key)
  const scrub = $('#scrub'),
    speed = $('#playbackSpeed'),
    who = $('#who'),
    view = $('#view'),
    cue = $('#cue'),
    caption = $('output')
  const draw = world(models)
  const films = movieTrack(panel)
  const display = presentation(models),
    red = redLines(),
    seats = new Map()
  let audio
  let tab
  let timeline,
    tape,
    ms = 0,
    last = 0,
    end = 0,
    running = false,
    dirty = false,
    ctx,
    dest,
    speech,
    record,
    voice = 0,
    until
  const gains = new Map(),
    sources = new Set(),
    scheduled = new Map()
  function resetSound() {
    audio?.stop()
    for (const s of sources) s.stop()
    sources.clear()
    scheduled.clear()
    if (tape) voice = atTime(tape.voice, ms - 1) + 1
  }
  function schedule() {
    while (voice < tape.voice.length && tape.voice[voice][0] <= ms + 180 * speed.value) {
      const [t, seat, data] = tape.voice[voice++]
      if (!gains.has(seat) || t + 80 < ms || t >= until) continue
      const s = ctx.createBufferSource()
      s.buffer = voiceBuffer(ctx, data)
      s.playbackRate.value = +speed.value
      s.connect(gains.get(seat))
      const at = Math.max(
        scheduled.get(seat) || 0,
        ctx.currentTime + (t - ms) / (1000 * speed.value),
        ctx.currentTime,
      )
      s.start(at)
      sources.add(s)
      s.onended = () => sources.delete(s)
      scheduled.set(seat, at + 0.08 / speed.value)
    }
  }
  function play(on) {
    resetSound()
    if (on) {
      if (ms >= end) ms = 0
      ctx.resume()
      last = performance.now()
      if (!record) until = end
      voice = atTime(tape.voice, ms - 1) + 1
    }
    running = on
    $('#play').textContent = on ? '暂停' : '播放'
    dirty = true
  }
  function seek(t) {
    ms = Math.max(0, Math.min(end, t))
    last = performance.now()
    resetSound()
    dirty = true
  }
  $('input[type=file]').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    play(false)
    $('article').hidden = false
    $('article').textContent = '正在读取…'
    try {
      const data = await openTimeline(
        file,
        (i, n) => ($('article').textContent = '正在读取回放 ' + i + ' / ' + n),
      )
      ctx ??= new AudioContext()
      dest ??= ctx.createMediaStreamDestination()
      speech ??= speechMix(ctx, dest)
      timeline = data
      tape = data.page?.(0) ?? data
      films.load(data)
      red.load(data.events)
      seats.clear()
      for (let i = 0; i < 6; i++) seats.set(i, new Map())
      for (const row of data.cues) {
        const tracks = seats.get(row[1])
        if (!tracks.has(row[2])) tracks.set(row[2], [])
        tracks.get(row[2]).push(row)
      }
      end = Math.max(
        data.end ?? tape.frames.at(-1)[0],
        data.audioEnd ?? 0,
        (tape.voice.at(-1)?.[0] ?? -80) + 80,
        data.events.at(-1)?.[0] || 0,
        100,
      )
      scrub.max = end
      $('#to').value = end / 1000
      $('#from').value = 0
      const names = data.names ?? new Map()
      for (const [, people] of tape.frames) for (const p of people) names.set(p.seat, p.name)
      who.replaceChildren()
      $('#tracks').replaceChildren()
      audio?.dispose()
      audio = replaySound(ctx, dest, $('#tracks'))
      for (const gain of gains.values()) gain.disconnect()
      gains.clear()
      for (const [seat, name] of names) {
        who.add(new Option(name, seat))
        const gain = ctx.createGain()
        gains.set(seat, gain)
        gain.connect(speech)
        const label = document.createElement('label'),
          volume = document.createElement('input')
        volume.type = 'range'
        volume.min = 0
        volume.max = 1
        volume.step = 0.05
        volume.value = 1
        volume.oninput = () => (gain.gain.value = +volume.value)
        label.append(name, volume)
        $('#tracks').append(label)
      }
      who.value = tape.host
      cue.replaceChildren(new Option('跳转到事件', ''))
      for (const [t, text, , d] of data.events)
        cue.add(new Option(clock(t) + '　' + (d?.chat ? d.name + '　' : '') + text, t))
      $('footer').hidden = false
      $('article').hidden = true
      seek(0)
    } catch (err) {
      $('article').textContent = '读取失败，' + err.message
    }
    e.target.value = ''
  }
  $('#play').onclick = () => play(!running)
  scrub.oninput = () => seek(+scrub.value)
  cue.onchange = () => {
    if (cue.value !== '') seek(+cue.value)
    cue.selectedIndex = 0
  }
  speed.onchange = () => seek(ms)
  who.onchange = view.onchange = $('#sub').onchange = () => (dirty = true)
  $('#options').onclick = () => ($('aside').hidden = !$('aside').hidden)
  $('#hide').onclick = () => panel.classList.toggle('clean')
  addEventListener(
    'keydown',
    (e) => {
      if (record && e.code === 'Escape') finish()
      if (!e.target.closest('input,select') && tape && !record) {
        if (e.code === 'Space') {
          e.preventDefault()
          play(!running)
        }
        if (e.code === 'KeyH') $('#hide').click()
      }
      e.stopImmediatePropagation()
    },
    true,
  )
  addEventListener('resize', () => (dirty = true))
  const canvas = document.createElement('canvas')
  canvas.width = 1920
  canvas.height = 1080
  const c = canvas.getContext('2d')
  function capture(source = gl.domElement) {
    c.setTransform(canvas.width / 1920, 0, 0, canvas.height / 1080, 0, 0)
    const scale = Math.min(1920 / source.width, 1080 / source.height)
    const w = source.width * scale,
      h = source.height * scale
    c.shadowBlur = 0
    c.fillStyle = 'black'
    c.fillRect(0, 0, 1920, 1080)
    c.filter = source.style.filter || 'none'
    c.save()
    if (source.style.opacity) c.globalAlpha = +source.style.opacity
    if (source.style.transform) {
      const matrix = new DOMMatrix(source.style.transform)
      c.translate(960, 540)
      c.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f)
      c.translate(-960, -540)
    }
    c.drawImage(source, (1920 - w) / 2, (1080 - h) / 2, w, h)
    c.restore()
    c.filter = 'none'
  }
  function subtitles() {
    c.font = '36px system-ui'
    c.textAlign = 'center'
    c.shadowBlur = 5
    c.shadowColor = '#000'
    c.fillStyle = 'white'
    caption.textContent
      .split('\n')
      .reverse()
      .forEach((s, i) => c.fillText(s, 960, 1012 - i * 50, 1800))
  }
  function finish() {
    play(false)
    if (record.state !== 'inactive') record.stop()
    panel.classList.remove('recording')
    tab = null
    record = null
    for (const el of panel.querySelectorAll('input,button,select')) el.disabled = false
    $('#render').textContent = '导出视频'
  }
  $('#render').onclick = async () => {
    if (record) return finish()
    const start = +$('#from').value * 1000
    until = Math.min(end, +$('#to').value * 1000)
    if (start < 0 || start >= until) return alert('请检查起止时间')
    try {
      const mimeType = [
        'video/mp4;codecs=avc1.42E01F,mp4a.40.2',
        'video/mp4',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ].find((v) => MediaRecorder.isTypeSupported(v))
      if (!mimeType) throw Error('浏览器不支持视频录制')
      play(false)
      const hasFilm =
        view.value === 'original' &&
        (red.intersects(start, until, +who.value) ||
          films.intersects(start, until) ||
          [types.page, types.panel, types.danger, types.jolt].some((k) => {
            const rows = seats.get(+who.value).get(k) || []
            const i = atTime(rows, start)
            const r = rows[i]
            if (
              r &&
              (k === types.danger
                ? r.slice(4).some(Boolean)
                : k === types.jolt
                  ? start - r[0] < 260
                  : r[3])
            )
              return true
            return rows[i + 1]?.[0] < until
          }))
      if (hasFilm || window.sysuTabExport) {
        if (!navigator.mediaDevices?.getDisplayMedia)
          throw Error('包含剧情或界面，请使用支持共享标签页的浏览器或切换第三人称')
        if (
          !confirm(
            '片段包含剧情或界面。请仅选择当前回放标签页，录制期间按 Esc 提前结束。切换第三人称可只导出游戏画面。',
          )
        )
          return
        tab = await navigator.mediaDevices.getDisplayMedia({
          video: window.sysuTabExport ? { frameRate: 30, width: 1920, height: 1080 } : { frameRate: 30 },
          audio: false,
          preferCurrentTab: true,
          monitorTypeSurfaces: 'exclude',
        })
        if (tab.getVideoTracks()[0].getSettings().displaySurface !== 'browser') {
          tab.getTracks().forEach((t) => t.stop())
          tab = null
          throw Error('请选择回放标签页')
        }
      }
      const stream = tab || canvas.captureStream(30)
      stream.addTrack(dest.stream.getAudioTracks()[0])
      const writer = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 16000000,
        audioBitsPerSecond: 192000,
      })
      const parts = []
      writer.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data)
      }
      writer.onstop = () => {
        stream.getVideoTracks()[0].stop()
        if (!parts.length) return alert('未能录制视频，请换用其他浏览器')
        const a = document.createElement('a')
        a.download = '东校片段.' + (mimeType.startsWith('video/mp4') ? 'mp4' : 'webm')
        a.href = URL.createObjectURL(new Blob(parts, { type: mimeType }))
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 60000)
      }
      writer.onerror = () => {
        if (record === writer) finish()
      }
      speed.value = 1
      seek(start)
      // Discard preview captions before the first captured frame.
      caption.textContent = ''
      writer.start(1000)
      record = writer
      if (tab) {
        panel.classList.add('recording')
        tab.getVideoTracks()[0].onended = () => {
          if (record === writer) finish()
        }
      }
      for (const el of panel.querySelectorAll('input,button,select')) el.disabled = el.id !== 'render'
      $('#render').textContent = '提前结束'
      play(true)
    } catch (err) {
      tab?.getVideoTracks().forEach((t) => t.stop())
      tab = null
      alert('无法录制，' + err.message)
    }
  }
  function updateCaption(exporting) {
    const index = atTime(timeline.events, ms)
    const lines = []
    const night = tape.states[atTime(tape.states, ms)]?.[1]?.night
    const chase = night?.stage === 4 || night?.done === 15
    if ($('#sub').checked)
      for (let i = index; i >= 0 && lines.length < 3; i--) {
        const [t, text, , d] = timeline.events[i]
        if (ms - t > 3700) break
        if (exporting && !d?.chat) continue
        if (d?.line || (chase && !d?.chat && /^(回头客|晚归者|查寝人|模仿者) 出现$/.test(text))) continue
        lines.unshift(d?.chat ? d.name + '　' + text : text)
      }
    caption.textContent = lines.join('\n')
  }
  if (window.sysuOffline) {
    gl.setPixelRatio(1)
    gl.setSize(innerWidth, innerHeight)
    canvas.width = innerWidth
    canvas.height = innerHeight
    const gpu = gl.getContext()
    const read = nv12Reader(canvas)
    const overlay = composite()
    window.sysuOffline = {
      renderer: gpu.getParameter(
        gpu.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gpu.RENDERER,
      ),
      sound(from, samples) {
        return offlineSound(
          timeline,
          seats.get(+who.value),
          films,
          +who.value,
          view.value === 'original',
          from,
          samples,
          speechMix,
        )
      },
      async frame(time, dt) {
        ms = time
        if (timeline.pageAsync) tape = await timeline.pageAsync(ms)
        const id = +who.value
        const original = view.value === 'original'
        const film = await films.frame(ms, original, id)
        display(tape, seats.get(id), ms, id, original && !film)
        red.show(ms, id, original && !film)
        if (!film) draw(tape, ms, dt, id, view.value)
        if (gpu.isContextLost()) throw Error('WebGL 上下文丢失')
        updateCaption(true)
        capture(film?.querySelector('body > canvas') ?? gl.domElement)
        if (original) await overlay(c, film)
        subtitles()
        return read()
      },
    }
    return
  }
  function frame(now) {
    requestAnimationFrame(frame)
    if (!tape || (!running && !dirty && view.value !== 'free')) {
      last = now
      return
    }
    const delta = Math.max(0, now - last)
    last = now
    dirty = false
    if (running) {
      ms = Math.min(until, ms + delta * speed.value)
    }
    if (timeline.page) {
      let section
      try {
        section = timeline.page(ms)
      } catch {
        play(false)
        timeline.page = null
        $('article').hidden = false
        $('article').textContent = '分段读取失败'
        return
      }
      if (!section) {
        dirty = true
        if (running) ms = Math.max(0, ms - delta * speed.value)
        return
      }
      if (tape !== section) {
        tape = section
        voice = atTime(tape.voice, ms - 80) + 1
      }
    }
    if (running) schedule()
    const id = +who.value,
      original = view.value === 'original'
    const film = films.show(ms, running, original, id)
    const tracks = seats.get(id)
    display(tape, tracks, ms, id, original && !film)
    red.show(ms, id, original && !film)
    audio.update(tracks, ms, +speed.value, running, films.audio)
    const focus = film
      ? { name: '剧情动画' }
      : draw(tape, ms, Math.max(0.001, Math.min(delta * 0.001, 0.15)), +who.value, view.value)
    updateCaption(!!record)
    scrub.value = ms
    $('time').textContent = clock(ms) + ' / ' + clock(end)
    $('#info').textContent =
      view.value === 'free'
        ? '按住左键转向 · WASD 移动 · Q / E 下降升高'
        : focus.name +
          '　' +
          (focus.escaped ? '已撤离' : focus.ghost ? '已淘汰' : focus.down ? '倒地' : '') +
          '　空格播放或暂停'
    if (record && !tab) {
      capture()
      for (const layer of document.querySelectorAll(
        '.replayFx canvas.recordedHud, .replayFx canvas.recordedPointer',
      ))
        if (!layer.hidden) c.drawImage(layer, 0, 0, 1920, 1080)
      subtitles()
    }
    if (running && ms >= until) record ? finish() : play(false)
  }
  requestAnimationFrame(frame)
}

// Only the microphone tracks pass through this chain. Keep the same mix in the file and preview.
function speechMix(ctx, dest) {
  const lowCut = ctx.createBiquadFilter()
  lowCut.type = 'highpass'
  lowCut.frequency.value = 95
  const presence = ctx.createBiquadFilter()
  presence.type = 'peaking'
  presence.frequency.value = 2350
  presence.Q.value = 0.85
  presence.gain.value = 3
  const boost = ctx.createGain()
  boost.gain.value = 2
  const peaks = ctx.createDynamicsCompressor()
  peaks.threshold.value = -14
  peaks.knee.value = 10
  peaks.ratio.value = 5
  peaks.attack.value = 0.003
  peaks.release.value = 0.16
  lowCut.connect(presence).connect(boost).connect(peaks)
  peaks.connect(ctx.destination)
  if (dest) peaks.connect(dest)
  return lowCut
}
