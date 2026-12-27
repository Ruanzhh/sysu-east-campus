import { departure } from './shift/departure.js'
import { ending } from './shift/operations.js'
import css from './nightScenes.css' with { type: 'text' }

const endings = [
  null,
  ['全员逃离', '末班车'],
  ['部分逃离', '被遗忘的人'],
  ['全员失败', '凌晨两点'],
  ['隐藏结局', '这次，谁也没落下'],
]
export function storyEndingId(night) {
  return night.hidden ? 4 : !night.escaped ? 3 : night.escaped === night.cast.length ? 1 : 2
}

// View through the rain-streaked rear window of the last campus shuttle.
export function endingScene(choose) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const dialog = document.createElement('dialog')
  dialog.id = 'nightEnding'
  dialog.innerHTML = `<canvas width="1120" height="540"></canvas><section>
 <div class="stub"><div><small>东校异闻录　/　末班车</small><h2 id="nightEndTitle" tabindex="-1"></h2><p></p></div>
 <div class="passengers" hidden>上车人数<strong></strong><span>末班校车</span></div></div>
 <footer><button data-place="watch">观战队友</button><button data-place="campus">返回校园</button><button data-place="room">回到联机房间</button></footer></section>`
  dialog.setAttribute('aria-labelledby', 'nightEndTitle')
  document.body.append(dialog)
  const c = dialog.querySelector('canvas').getContext('2d')
  let frame, start, success, route
  function paint(now) {
    const t = Math.min(1, (now - start) / 4900)
    if (route) {
      departure(c, route, t)
      if (t < 1) frame = requestAnimationFrame(paint)
      return
    }
    const sky = c.createLinearGradient(0, 0, 0, 540)
    sky.addColorStop(0, '#080b13')
    sky.addColorStop(0.55, success ? '#784442' : '#851c20')
    sky.addColorStop(1, '#090d13')
    c.fillStyle = sky
    c.fillRect(0, 0, 1120, 540)
    c.save()
    c.translate(560, 296 + Math.sin(t * 47) * 1.1)
    const scale = success ? 1 / (0.68 + 2.7 * t) : 0.52 + t * 0.9
    c.scale(scale, scale)
    for (let i = -12; i <= 12; i++) {
      const h = 87 + Math.cos(i * 23) * 54
      c.fillStyle = '#161421'
      c.fillRect(i * 95, -h, 94, h)
      c.fillStyle = '#bb594755'
      for (let j = 0; j < 5; j++) c.fillRect(i * 95 + j * 16 + 4, -h + 14, 7, 9)
    }
    c.fillStyle = '#0c1016'
    c.fillRect(-360, -99, 720, 44)
    for (const side of [-1, 1]) {
      c.fillRect(side * 265 - 26, -80, 52, 119)
      c.fillRect(side * 332 - 11, -80, 22, 119)
    }
    c.textAlign = 'center'
    c.fillStyle = '#e3b18c'
    c.font = 'bold 24px serif'
    c.fillText('东　校　园', 0, -69)
    c.restore()
    for (let i = 0; i < 14; i++) {
      const d = (i + 1 + (success ? t : -t) * 4 + 14) % 14
      const k = 1 / (0.8 + d)
      for (const s of [-1, 1]) {
        const x = 560 + s * 670 * k,
          y = 296 - 233 * k
        c.fillStyle = '#080d11'
        c.fillRect(x, y, 8 * k, 510 * k)
        const light = c.createRadialGradient(x, y, 0, x, y, 110 * k)
        light.addColorStop(0, '#ffe7af')
        light.addColorStop(0.11, '#eb8037ba')
        light.addColorStop(1, '#e4400900')
        c.fillStyle = light
        c.fillRect(x - 110 * k, y - 110 * k, 220 * k, 220 * k)
        c.fillStyle = '#fb8b462a'
        c.fillRect(x - 14 * k, 296 + 260 * k, 32 * k, 190 * k)
      }
    }
    c.fillStyle = '#090812'
    c.beginPath()
    c.arc(567, 273, 5, 0, 7)
    c.fill()
    c.fillRect(561, 278, 12, 25)
    c.strokeStyle = '#ccdce738'
    c.lineWidth = 1
    c.beginPath()
    for (let i = 0; i < 260; i++) {
      const x = (i * 173.3) % 1120,
        y = (i * 51.8 + t * (320 + (i % 7) * 92)) % 540
      c.moveTo(x, y)
      c.lineTo(x - 4, y + 14)
    }
    c.stroke()
    if (t < 1) frame = requestAnimationFrame(paint)
  }
  function close() {
    cancelAnimationFrame(frame)
    dialog.close()
  }
  dialog.oncancel = (e) => e.preventDefault()
  for (const b of dialog.querySelectorAll('button'))
    b.onclick = () => {
      close()
      choose(b.dataset.place)
    }
  return {
    get open() {
      return dialog.open
    },
    close,
    show(escaped, count, active, night) {
      const opening = !dialog.open
      if (opening) {
        success = escaped
        route = success && night?.shift ? ending(night).id : 0
        dialog.querySelector('small').textContent =
          '东校异闻录　/　' +
          (night?.shift ? (route === 4 ? '谷河' : route === 8 ? '北站' : '错层') : '末班车')
        dialog.querySelector('canvas').style.display=night?.story?'none':'block'

        dialog.showModal()
        start = performance.now()
        if(!night?.story)paint(start + (matchMedia('(prefers-reduced-motion: reduce)').matches ? 4900 : 0))
      }
      let title = escaped ? '你上了末班车' : count ? '有人走出了校园' : '麻将桌又坐满了'
      let note = active ? '仍有人留在校内' : '本局结束'
      const ticket = night?.story && !active
      dialog.classList.toggle('ticket', !!ticket)
      const stub = dialog.querySelector('.passengers')
      stub.hidden = !ticket
      if (ticket) {
        const id = storyEndingId(night)
        const [name, caption] = endings[id]
        dialog.querySelector('small').textContent = '结局 ' + id + '　/　' + name
        title = caption
        dialog.dataset.ending = id
        stub.querySelector('strong').textContent = String(count + (id === 4 ? 1 : 0)).padStart(2, '0')
        note = ['','人数没错。可我还是又数了一遍。','车开了。远处还有人打牌。','墙上的钟，还是凌晨两点。','这一次，他坐在我们中间。'][id]
      }
      if (night?.shift) {
        const end = ending(night)
        title = escaped ? end.title : '还在下一层'
        note = escaped ? end.copy : '电梯显示屏又跳回了 02:17。'
      }
      dialog.querySelector('h2').textContent = title
      if (ticket && dialog.dataset.ending === '4') {
        const tail = document.createElement('span')
        tail.textContent = title.slice(3)
        dialog.querySelector('h2').replaceChildren(title.slice(0, 3), tail)
      }
      if (ticket && opening) dialog.querySelector('h2').focus()
      dialog.querySelector('p').textContent = ticket ? note : note + '　·　已撤离 ' + count + ' 人'
      dialog.querySelector('[data-place=watch]').hidden = !active
      dialog.querySelector('[data-place=room]').hidden = active
    },
  }
}
