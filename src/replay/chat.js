import { $ } from '../engine.js'
import { recorder } from './record.js'
import { attenuation, duration, encodeVoice, rate, voiceBuffer } from './speech.js'

export function roomChat(connection, sample, hero, release, toast, monsters) {
  const send = (message) => connection()?.talk(message)
  const tape = recorder(sample, hero, send, toast, connection, monsters)
  const chat = document.createElement('dialog')
  chat.id = 'roomChat'
  chat.innerHTML = `<header><strong>房间对话</strong><button aria-label="关闭对话">×</button></header>
    <small>全房可见 · 仅录制时保存文字与语音，服务器备份可供房主下载 24 小时。</small>
    <div role="log"></div><form><input placeholder="说点什么…" maxlength="160" autocomplete="off" aria-label="消息"><button>发送</button></form>
    <div id="quickSay"><button>在这里集合</button><button>等我一下</button><button>需要帮助</button></div>
    <div><button id="voiceSettings">操作设置</button><button id="listen">静音队友</button>
    <select id="talkRange" aria-label="语音范围"><option>全房语音</option><option>附近语音 · 30 米</option></select></div>
    <small id="chatState"></small>
    <section id="peerVolumes" hidden><strong>队友音量</strong>
    <small>仅影响自己收听，不改变录音</small><div></div></section>`
  const dock = document.createElement('div')
  dock.id = 'chatDock'
  dock.hidden = true
  dock.innerHTML =
    '<div></div><button>对话</button><button id="holdMic">按住 I 讲话</button><small>房主可保存</small>'
  const tools = document.createElement('div')
  tools.id = 'roomRecord'
  tools.innerHTML = '<button>房间对话</button><small></small><button hidden>清空缓存</button>'
  $('roomInfo').insertBefore(tools, $('roomTiming').nextSibling)
  document.body.append(chat, dock)
  const [openChat, clear] = tools.querySelectorAll('button')
  const toggle = document.createElement('button')
  toggle.id = 'toggleRecording'
  toggle.hidden = true
  tools.prepend(toggle)
  const options = document.createElement('div')
  options.id = 'recordOptions'
  options.hidden = true
  options.innerHTML =
    '<select aria-label="录制位置"><option value="local">仅本地</option><option value="cloud">本地 + 服务器备份</option></select><input type="password" autocomplete="off" placeholder="房主授权码" aria-label="房主授权码" maxlength="64"><button>验证</button><span role="status"></span>'
  tools.prepend(options)
  const [mode, code, verify, hint] = options.children
  let authorized = false,
    checking = false,
    epoch = 0
  function updateOptions() {
    options.hidden = !me?.host || tape.recording
    const need = mode.value === 'cloud' && !authorized
    verify.hidden = code.hidden = !need
    toggle.disabled = need && !tape.recording
    mode.disabled = verify.disabled = checking
    if (!need) hint.textContent = mode.value === 'cloud' ? '本房间已授权' : ''
  }
  function resetOptions() {
    epoch++
    checking = authorized = false
    code.value = ''
    mode.value = 'local'
    updateOptions()
  }
  mode.onchange = () => {
    code.value = ''
    updateOptions()
  }
  code.onkeydown = (e) => {
    e.stopPropagation()
    if (e.key === 'Enter') {
      e.preventDefault()
      verify.click()
    }
  }
  verify.onclick = async () => {
    if (!me?.host || checking || !code.value) return
    const current = epoch
    checking = true
    hint.textContent = '验证中…'
    updateOptions()
    try {
      const request = connection().authorizeReplay(code.value)
      code.value = ''
      const res = await request
      if (current !== epoch) return
      authorized = res.status === 204
      hint.textContent =
        res.status === 429
          ? '尝试过多，请稍后再试'
          : res.status === 401
            ? '授权码有误'
            : '备份不可用，请选仅本地'
    } catch {
      if (current === epoch) hint.textContent = '连接失败，请重试'
    } finally {
      if (current === epoch) {
        checking = false
        code.value = ''
        updateOptions()
      }
    }
  }
  toggle.onclick = () => {
    tape.toggle(me, authorized && mode.value === 'cloud')
    status()
  }
  tape.mount(tools)
  tape.mount($('nightEnding').querySelector('footer'))
  tape.mount($('nightWipe'))
  const log = chat.querySelector('[role=log]'),
    input = chat.querySelector('input'),
    range = $('talkRange')
  let me,
    players = [],
    ctx,
    stream,
    work,
    source,
    module,
    held = false,
    live = false,
    away = false,
    connecting = false,
    muted = false,
    serial = 0,
    timer,
    shifted = false
  const queue = new Map()
  const channels = new Map()
  const mixer = $('peerVolumes')
  function applyVolume(channel) {
    const percent = channel.slider.valueAsNumber
    channel.value.textContent = percent + '%'
    channel.slider.setAttribute('aria-valuetext', percent + '%')
    if (channel.gain) channel.gain.gain.value = muted ? 0 : percent / 100
  }
  function syncVolumes() {
    for (const [id, channel] of channels) {
      if (players.some((p) => p.id === id && id !== me?.id)) continue
      channel.gain?.disconnect()
      channel.row.remove()
      channels.delete(id)
      queue.delete(id)
    }
    for (const p of players) {
      if (p.id === me.id) continue
      let channel = channels.get(p.id)
      if (!channel) {
        const row = document.createElement('label')
        row.innerHTML = '<span></span><input type="range" min="0" max="200" value="100"><b></b>'
        const [name, slider, value] = row.children
        channel = { row, name, slider, value }
        slider.oninput = () => applyVolume(channel)
        applyVolume(channel)
        channels.set(p.id, channel)
        mixer.querySelector('div').append(row)
      }
      const label = p.seat + 1 + ' · ' + p.name
      if (channel.name.textContent !== label) {
        channel.name.textContent = label
        channel.name.title = label
        channel.slider.setAttribute('aria-label', label + ' 音量')
      }
    }
    mixer.hidden = !channels.size || shifted
  }
  const speaking = document.createElement('div')
  dock.append(speaking)
  let speakingTimer
  function audio() {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    return ctx
  }
  function status() {
    $('voiceControls').hidden = !me || shifted
    $('liveMic').checked = live
    $('liveMic').disabled = held || (!live && !connection()?.talkReady)
    $('micHint').textContent = !connection()?.talkReady
      ? '等待房间语音连接…'
      : (live
          ? stream
            ? '自由麦已开启，关闭设置后仍会讲话。'
            : away
              ? '已暂停，返回游戏后恢复自由麦。'
              : '正在连接麦克风…'
          : '关闭时可按住 I 讲话。') + '房主可保存语音。'
    $('holdMic').textContent = stream
      ? '● 讲话中'
      : connecting
        ? '连接麦克风…'
        : live
          ? '自由麦已暂停'
          : '按住 I 讲话'
    dock.classList.toggle('speaking', !!stream)
    $('listen').textContent = muted ? '收听队友' : '静音队友'
    $('chatState').textContent = shifted
      ? '错层中请使用原有对讲机'
      : !connection()?.talkReady
        ? '等待房间 WebSocket 连接…'
        : (stream ? '● 麦克风已开启' : '按住 I 讲话，松开停止') + ' · 房主设置语音范围'
    updateOptions()
    toggle.hidden = !me?.host
    toggle.textContent = tape.recording ? '停止录制' : '开始录制'
    toggle.setAttribute('aria-pressed', String(tape.recording))
    clear.hidden = !me?.host || !tape.available
    const label = tape.recording ? '● 正在录制回放与语音' : '未录制'
    dock.querySelector('small').textContent = tape.full ? '回放缓存已满 · 已停录' : label
    tools.querySelector('small').textContent = me?.host ? tape.status() : label
  }
  function stop() {
    live = false
    pauseMic()
  }
  function pauseMic() {
    serial++
    held = connecting = false
    if (work) {
      work.port.onmessage = null
      work.port.close()
      work.disconnect()
    }
    source?.disconnect()
    stream?.getTracks().forEach((t) => t.stop())
    stream = source = work = null
    status()
  }
  function note(text) {
    dock.firstChild.textContent = text
    clearTimeout(timer)
    timer = setTimeout(() => (dock.firstChild.textContent = ''), 4200)
  }
  function syncMic() {
    if (away || shifted || !connection()?.talkReady) {
      if (stream || connecting) pauseMic()
    } else if (live && !stream && !connecting) speak(true)
  }
  async function speak(free) {
    if (!me || stream || connecting || (live && !free) || shifted || away) return
    if (!connection()?.talkReady) return toast('语音需要房间 WebSocket 连接')
    const request = ++serial
    live = free
    held = !free
    connecting = true
    status()
    try {
      const out = audio()
      module ??= out.audioWorklet.addModule('/shift-input.js')
      await module
      if (request !== serial) return
      const mic = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      })
      if (request !== serial) {
        mic.getTracks().forEach((t) => t.stop())
        return
      }
      stream = mic
      connecting = false
      source = out.createMediaStreamSource(mic)
      work = new AudioWorkletNode(out, 'shift-input', {
        numberOfInputs: 1,
        numberOfOutputs: 0,
        channelCount: 1,
      })
      const block = new Int16Array(rate * duration)
      let pos = 0,
        tail = 0
      work.port.onmessage = ({ data }) => {
        if (request !== serial) return
        block.set(data, pos)
        pos += data.length
        if (pos < block.length) return
        pos = 0
        if (block.some((v) => Math.abs(v) > 230)) tail = 5
        if (tail <= 0) return
        tail--
        const data64 = encodeVoice(block)
        if (send(['mic', data64]) && me.host) tape.voice(me.seat, data64)
      }
      source.connect(work)
      mic.getAudioTracks()[0].onended = () => {
        if (request === serial) stop()
      }
      status()
    } catch {
      if (request === serial) {
        stop()
        toast('麦克风不可用，请检查浏览器权限并使用 HTTPS 或 localhost')
      }
    }
  }
  function receive(id, [type, data]) {
    const p = players.find((p) => p.id === id)
    if (!p) return
    if (type === 'record') {
      if (!me.host && p.host) {
        tape.follow(data)
        status()
      }
      return
    }
    if (type === 'range') {
      range.selectedIndex = Number(data)
      return
    }
    if (type === 'effects') {
      if (me.host) tape.effects(p.seat, data)
      return
    }
    if (type === 'view') {
      if (me.host) tape.view(p.seat, data)
      return
    }
    if (type === 'text') {
      const row = document.createElement('p')
      row.textContent = p.name + '　' + data
      log.append(row)
      if (log.childElementCount > 100) log.firstChild.remove()
      log.scrollTop = log.scrollHeight
      if (!chat.open) note(row.textContent)
      if (me.host) tape.event(data, p.seat, { chat: true, name: p.name })
      return
    }
    if (type !== 'mic' || shifted) return
    if (me.host) tape.voice(p.seat, data)
    const channel = channels.get(id)
    if (!channel || !channel.slider.valueAsNumber) return
    const volume = range.selectedIndex ? attenuation(me.pose, p.pose) : 1
    if (!volume || muted || !ctx || ctx.state !== 'running') return
    speaking.textContent = '◉ ' + p.name + ' 正在讲话'
    clearTimeout(speakingTimer)
    speakingTimer = setTimeout(() => (speaking.textContent = ''), 400)
    const node = ctx.createBufferSource(),
      gain = ctx.createGain()
    gain.gain.value = volume
    node.buffer = voiceBuffer(ctx, data)
    if (!channel.gain) {
      channel.gain = ctx.createGain()
      channel.gain.connect(ctx.destination)
      applyVolume(channel)
    }
    node.connect(gain).connect(channel.gain)
    const time = Math.max(ctx.currentTime + 0.008, queue.get(id) || 0)
    if (time > ctx.currentTime + 0.45) return
    node.start(time)
    queue.set(id, time + node.buffer.duration)
  }
  function open() {
    if (!me) return
    release()
    document.exitPointerLock?.()
    // A modal restores focus to its opener. Keep Enter available for gameplay.
    if (dock.contains(document.activeElement)) document.activeElement.blur()
    chat.showModal()
    input.focus()
    log.scrollTop = log.scrollHeight
    status()
  }
  function submit(text) {
    if (!text.trim() || text.length > 160) return
    if (!send(['text', text.trim()])) return toast('对话连接尚未就绪')
    input.value = ''
    input.focus()
  }
  openChat.onclick = dock.querySelector('button').onclick = open
  chat.querySelector('header button').onclick = () => chat.close()
  chat.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    submit(input.value)
  }
  for (const b of $('quickSay').children) b.onclick = () => submit(b.textContent)
  clear.onclick = () => {
    if (confirm('停止录制并清空本机临时记录？已上传的片段仍可在 24 小时内下载。')) {
      tape.clear()
      log.replaceChildren()
      status()
    }
  }
  range.onchange = () => {
    if (!send(['range', !!range.selectedIndex])) toast('语音范围未同步')
  }
  $('voiceSettings').onclick = () => {
    chat.close()
    $('controlsBtn').click()
  }
  $('liveMic').oninput = (e) => e.stopPropagation()
  $('liveMic').onchange = () => {
    if ($('liveMic').checked) speak(true)
    else stop()
    status()
  }
  $('resetControls').addEventListener('click', stop)
  $('listen').onclick = () => {
    muted = !muted
    for (const channel of channels.values()) applyVolume(channel)
    status()
  }
  $('holdMic').onpointerdown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    speak(false)
  }
  const drop = () => {
    if (held) stop()
  }
  $('holdMic').onlostpointercapture = drop
  addEventListener('blur', () => {
    away = true
    syncMic()
  })
  addEventListener('focus', () => {
    away = false
    syncMic()
  })
  addEventListener('pagehide', stop)
  addEventListener(
    'pointerdown',
    () => {
      if ((me || $('party').open) && window.AudioContext) audio()
    },
    { capture: true },
  )
  addEventListener(
    'keydown',
    (e) => {
      if (!me) return
      if (!ctx && window.AudioContext) audio()
      if (chat.open) {
        e.stopImmediatePropagation()
        return
      }
      if (
        e.target.closest?.('input,select,textarea,[contenteditable],dialog') ||
        document.querySelector('dialog[open]') ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.isComposing
      )
        return
      if (e.code !== 'KeyI') return
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.repeat) return
      speak(false)
    },
    true,
  )
  addEventListener(
    'keyup',
    (e) => {
      if (e.code === 'KeyI') drop()
    },
    true,
  )
  let last = -1000
  return {
    receive,
    sync(reply, self) {
      if (!me) note('回放默认关闭 · 操作设置可开启自由麦')
      players = reply.players
      if (me?.host && !self.host) resetOptions()
      me = self
      shifted = !!reply.match.night?.shift
      syncVolumes()
      dock.hidden = shifted
      syncMic()
      range.disabled = !me.host
      range.selectedIndex = Number(!!reply.talkRange)
      const changed = toggle.hidden === !!me.host || tape.recording !== reply.recording
      tape.sync(reply, me)
      if (changed || $('voiceControls').hidden !== shifted || performance.now() - last > 1000) {
        last = performance.now()
        status()
      }
    },
    frame: tape.frame,
    checkpoint: tape.checkpoint,
    close() {
      stop()
      ctx?.close().catch(() => {})
      ctx = module = me = null
      resetOptions()
      shifted = false
      $('voiceControls').hidden = true
      players = []
      syncVolumes()
      queue.clear()
      clearTimeout(speakingTimer)
      speaking.textContent = ''
      dock.firstChild.textContent = ''
      tape.stop()
      dock.hidden = true
      chat.close()
      log.replaceChildren()
      input.value = ''
    },
  }
}
