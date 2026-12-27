import { titles, categories, broadcast, broadcastFrame, groupSize, password, lit } from './tasks.js'

function element(tag, parent, text = '', cls = '') {
  const el = document.createElement(tag)
  el.textContent = text
  el.className = cls
  parent.append(el)
  return el
}
function button(parent, text, action) {
  const b = element('button', parent, text)
  b.type = 'button'
  b.onclick = action
  return b
}
// Keep native selection and keyboard entry alongside the physical controls.
function counter(parent, name, index, click) {
  const paths = [
    'M4 27V5h24v22H4M4 16h24M9 9v7m4-8v8m5-7 3 7M9 20v7m5-7v7m9-8v8',
    'M3 11h26v5H3zM6 16v10m20-10v10M6 20h20',
    'M10 19h12l-2 9h-8zM16 19V9m0 7Q6 17 5 7q10 0 11 9Zm0-4Q17 3 27 4q-1 9-11 8Z',
  ]
  const cell = element('div', parent)
  const label = element('label', cell, name)
  const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  icon.setAttribute('viewBox', '0 0 32 32')
  icon.setAttribute('aria-hidden', 'true')
  const path = document.createElementNS(icon.namespaceURI, 'path')
  path.setAttribute('d', paths[index])
  icon.append(path)
  label.prepend(icon)
  const select = element('select', label)
  select.add(new Option('—', ''))
  for (let i = 1; i <= 10; i++) select.add(new Option(i, i))
  select.onchange = click
  const step = element('div', cell, '', 'stepper')
  for (const d of [-1, 1]) {
    button(step, d < 0 ? '−' : '+', () => {
      select.selectedIndex = Math.min(10, Math.max(0, select.selectedIndex + d))
      click()
    }).setAttribute('aria-label', name + (d < 0 ? '减少' : '增加'))
  }
  return select
}
function progress(parent, n) {
  const line = element('div', parent, '', 'radioGroups')
  const circles = []
  let group
  for (let i = 0; i < n; i++) {
    if (i % groupSize === 0) group = element('span', line)
    circles.push(element('i', group))
  }
  return (amount) => circles.forEach((el, i) => el.classList.toggle('filled', i < amount))
}
function radioSeats(parent, cast, seat) {
  const label = element('div', parent, '', 'radioStatus')
  const slots = element('div', parent, '', 'radioSeats')
  let previous
  return (team) => {
    const order = team.order || Object.keys(team.ready).map(Number)
    const key = order.join(',')
    if (key === previous) return
    previous = key
    label.textContent = '在电报机旁按 R 加入　·　已准备 ' + order.length + '/' + team.seats.length
    slots.replaceChildren()
    team.seats.forEach((_, i) => {
      const id = order[i]
      const slot = element('div', slots)
      if (id == null) {
        slot.textContent = '空位'
        return
      }
      slot.className = id === team.host ? 'controller' : 'ready'
      const name = id === seat ? '你' : cast.find((p) => p.seat === id)?.name || '同学'
      element('small', slot, id === team.host ? '主控' : '就绪')
      element('span', slot, name)
    })
  }
}

export function taskPanel(box, send, tone, release, replay=false) {
  const remote = element('div', replay?box.parentElement:document.body, '', 'radioMonitor')
  remote.hidden = true
  const click = () => tone(186, 0.045, 0.045)
  let restore,key,
    update,
    held = false,
    renewed = 0,
    playback
  function reset() {
    key = update = restore = null
    if(replay)box.removeAttribute('open')
    held = false
    remote.hidden = true
  }
  function stopHold() {
    if (!held) return
    held = false
    send('release')
  }
  window.addEventListener('blur', stopHold)
  box.addEventListener('close', stopHold)
  function show(s, seat, now, paused, hidden, values=[]) {
    const c = s.team,
      station = c?.ready[seat]
    if (c?.kind !== 'radio') playback = null
    const relay = c?.kind === 'radio' && c.start && !station && !hidden
    if (!c || hidden || (!station && !relay)) {
      if (key && s.mode === 'loot') tone(680, 0.24, 0.07)
      reset()
      return
    }
    const id = [s.taskVersion, s.stage, c.seed, c.kind, station, c.host, c.start, c.attempt].join(':')
    if (id !== key) {
      reset()
      key = id
      const root = relay ? remote : box
      root.replaceChildren()
      root.hidden = false
      if (!relay) {
        box.classList.remove('departureChoice')
        box.setAttribute('aria-labelledby', 'nightQuestion')
        if (!box.open) {
          release()
          if(replay)box.setAttribute('open','')
          else box.showModal()
        }
      }
      element('header', root, relay ? '02:00　/　广播' : '02:00　/　' + titles[c.kind])
      const heading = element('h2', root, station && station !== 'desk' ? station : titles[c.kind])
      if (!relay) heading.id = 'nightQuestion'
      const note = element('p', root)
      const content = element('div', root, '', 'taskConsole')
      content.dataset.device = c.kind
      if (c.error) {
        note.className = 'deviceError'
        tone(108, 0.18, 0.065)
      }
      if (c.kind === 'radio') {
        const host = c.host === seat
        const digits = broadcast(c)
        const lamps = progress(content, digits.length)
        const row = element('section', content)
        let input = ''
        restore=v=>{input=v.join('')}
        const buttons = [1, 2, 3, 4, 5].map((n) =>
          button(row, String(n), () => {
            if (input.length >= digits.length) return
            click()
            input += n
            content.dataset.digits=input
            lamps(input.length)
            if (input.length === digits.length) send('answer', input)
            else send('progress', input.length)
          }),
        )
        const seats = !relay && c.seats.length > 1 ? radioSeats(content, s.cast, seat) : null
        if (!c.start && host) button(content, '开始报数', () => send('start'))
        // A room snapshot may lag the interpolated frame. Never replay a flash or
        // its tone, even if a listener opens the console during the broadcast.
        const run = [c.seed, c.start, c.attempt, s.taskVersion].join(':')
        if (playback?.run !== run) playback = { run, time: -Infinity, cue: 0 }
        update = (team, t) => {
          playback.time = replay?t:Math.max(playback.time, t)
          const { count, flash, gap, done } = broadcastFrame(team, playback.time)
          const digit = flash ? Number(digits[count - 1]) : 0
          if (digit && playback.cue < count) {
            playback.cue = count
            tone(310 + digit * 68, 0.16)
          }
          heading.textContent = digit
            ? String(digit)
            : done
              ? '回传'
              : gap
                ? '下一组'
                : count
                  ? '· · ·'
                  : team.start
                    ? '准备接收'
                    : titles.radio
          note.textContent =
            team.error ||
            (done
              ? host
                ? '按顺序回传'
                : '主控正在回传'
              : team.start
                ? '每五位一组'
                : host
                  ? '你是主控，可以开始报数'
                  : '等待主控开始报数')
          seats?.(team)
          row.dataset.active = String(!!(host && done))
          lamps(done ? (host ? input.length : team.progress || 0) : count)
          buttons.forEach((b, i) => {
            b.disabled = !host || !done || input.length === digits.length
            b.classList.toggle('lit', digit === i + 1)
          })
        }
      } else if (c.kind === 'count') {
        const row = element('div', content, '', 'countFields')
        const fields = categories.map((name, i) => counter(row, name, i, click))
        restore=v=>fields.forEach((f,i)=>f.selectedIndex=v[i]||0)
        note.textContent = c.error || '四楼 · 闭馆清单'
        button(content, '核对', () => {
          if (fields.some((f) => !f.value)) {
            note.textContent = '还有未填写的数量'
            return
          }
          send(
            'answer',
            fields.map((f) => +f.value),
          )
        })
      } else if (c.kind === 'code') {
        if (station === c.destination.room) {
          note.textContent = c.error || '输入密钥'
          const field = element('input', content)
          restore=v=>{field.value=v.join('')}
          field.inputMode = 'numeric'
          field.placeholder = '· · · · · ·'
          field.maxLength = 6
          field.setAttribute('aria-label', '六位密钥')
          field.oninput = () => (field.value = field.value.replace(/\D/g, ''))
          const pad = element('div', content, '', 'keyPad')
          for (const digit of '123456789清0退') {
            button(pad, digit, () => {
              click()
              if (digit === '退') field.value = field.value.slice(0, -1)
              else if (digit === '清') field.value = ''
              else if (field.value.length < 6) field.value += digit
            })
          }
          const submit = button(content, '确认', () => {
            if (field.value.length !== 6) note.textContent = '请输入六位密钥'
            if (field.value.length === 6) send('answer', field.value)
          })
          field.onkeydown = (e) => {
            if (e.key === 'Enter') submit.click()
          }
        } else {
          note.textContent = '输入端　' + c.destination.name
          const screen = element('strong', content)
          const time = element('p', content)
          const bar = element('div', content, '', 'keyLife')
          bar.hidden = c.seats.length === 1
          update = (team, t) => {
            screen.textContent = password(team, t)
            if (!bar.hidden)
              bar.style.setProperty('--remaining', 100 - ((t - team.at) % 30000) / 300 + '%')
            time.textContent =
              team.seats.length === 1
                ? ''
                : '有效期　' + Math.ceil((30000 - ((t - team.at) % 30000)) / 1000) + ' s'
          }
        }
      } else {
        note.textContent = '当前房间 · ' + station
        const board = element('div', content, '', 'relayBoard')
        const lamps = c.rooms.map((room) => element('span', board, room))
        lamps.forEach((lamp, i) => lamp.classList.toggle('here', c.rooms[i] === station))
        const b = button(content, '按住开关')
        restore=v=>{held=!!v[0]}
        b.style.touchAction = 'none'
        b.style.userSelect = 'none'
        function start() {
          if (held) return
          click()
          held = true
          renewed = performance.now()
          send('hold')
        }
        b.onpointerdown = (e) => {
          if (e.button === 0) {
            b.setPointerCapture(e.pointerId)
            start()
          }
        }
        b.onlostpointercapture = b.onpointerup = b.onpointercancel = stopHold
        b.onkeydown = (e) => {
          if (e.code === 'Space' || e.code === 'Enter') {
            e.preventDefault()
            start()
          }
        }
        b.onkeyup = stopHold
        b.onblur = stopHold
        update = (team, t) => {
          if (!replay && held && performance.now() - renewed > 500) {
            renewed = performance.now()
            send('hold')
          }
          b.setAttribute('aria-pressed', String(held))
          b.classList.toggle('lit', lit(team, station, t))
          lamps.forEach((el, i) => {
            const room = team.rooms[i]
            el.classList.toggle('lit', lit(team, room, t))
            const remaining = (team.lights[room]?.until || 0) - t
            el.style.setProperty('--lamp', Math.max(0.35, Math.min(1, remaining / 2000)))
          })
        }
      }
      if (!relay) {
        const leave = button(root, '×　离开', () => send('leave'))
        leave.dataset.op = 'leave'
        leave.title = '离开（Esc）'
      }
    }
    if(replay)restore?.(values)
    if (!paused) update?.(c, now)
  }
  return { show, reset }
}
