import { T, $ } from './engine.js'
import { guns, damageAt, impact, hitEstimate, battleHealth } from './arsenal.js'
import { capacity } from './supplies.js'
import { rifleModel } from './gunModel.js'
import { firingRange } from './firingRange.js'
import skin from './armory.css' with { type: 'text' }

export function armory(audio) {
  const style = document.createElement('style')
  style.textContent = skin
  document.head.append(style)
  const dialog = document.createElement('dialog')
  dialog.id = 'armory'
  dialog.setAttribute('aria-label', '东校武器库')
  dialog.innerHTML = `
    <header><div><small>东校漫游 &nbsp;/&nbsp; 战术装备</small><h2>武器库</h2></div><button id="rangeOpen" aria-pressed="false">进入靶场</button><button aria-label="退出武器库" id="armClose">×</button></header>
    <nav aria-label="切换武器"></nav>
    <div class="armLayout">
      <section id="bench">
        <div id="specTag"></div>
        <div id="turntable"></div>
        <div id="rangeInfo"><span id="rangeStatus"></span><b id="rangeResult"></b></div>
        <span id="rangeCursor"></span>
        <div class="armTools" id="rangeTools"><span>F 开火　Z 瞄准　T 换弹</span><button id="rangeAim" aria-pressed="false">开镜</button><button id="rangeReload">换弹</button><button id="rangeReset">清靶</button></div>
        <div class="armTools" id="inspectTools"><span>拖动旋转</span><button aria-label="缩小模型" id="armMinus">−</button><button aria-label="放大模型" id="armPlus">＋</button><button id="armReset">复位</button></div>
      </section>
      <section id="gunDetails">
        <h3 id="gunName"></h3><p id="gunNote"></p>
        <div id="gunStats"></div>
        <label for="rangeTest">距离伤害 <output id="damageTest"></output></label>
        <input id="rangeTest" type="range" min="1" max="120" value="10" />
        <small id="gunFalloff"></small>
        <div id="estimate"><button aria-pressed="false" id="testArmor">无甲 ${battleHealth}</button><output id="gunPace"></output></div>
      </section>
    </div>`
  document.body.append(dialog)
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 10)
  const pivot = new T.Group()
  scene.add(pivot, new T.HemisphereLight(0xe1f1ff, 0x74809c, 1.92))
  for (const [x, y, z, color, intensity] of [
    [1, 3, 3, 0xffecce, 2.25],
    [-1, 2, -2, 0x8cddff, 3.2],
  ]) {
    const l = new T.DirectionalLight(color, intensity)
    l.position.set(x, y, z)
    scene.add(l)
  }
  cam.position.z = 3
  const host = $('turntable')
  const slider = $('rangeTest')
  let range
  const mode = $('rangeOpen')
  let renderer,
    kind = 'rifle',
    model,
    zoom = 1,
    drag,
    mouseAim = false,
    width
  function draw() {
    if (!dialog.open) return
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    if (range?.active) return range.request()
    const size = Math.max(width * 0.62, (0.29 * w) / h) / zoom
    Object.assign(cam, { left: -size, right: size, top: (size * h) / w, bottom: (-size * h) / w })
    cam.updateProjectionMatrix()
    renderer.render(scene, cam)
  }
  const reset = () => {
    pivot.rotation.set(0.23, 1.265, -0.05, 'ZXY')
    zoom = 1
    draw()
  }
  const armor = $('testArmor')
  armor.onclick = () => {
    const on = armor.getAttribute('aria-pressed') !== 'true'
    armor.setAttribute('aria-pressed', String(on))
    armor.textContent = on ? '满甲 ' + (battleHealth + capacity.armor) : '无甲 ' + battleHealth
    sample()
  }
  function sample() {
    const d = Number(slider.value)
    const value = damageAt(kind, d)
    $('damageTest').textContent = d + ' 米　' + (value ? value + ' 点' : '射程外')
    const estimate = hitEstimate(
      kind,
      d,
      armor.getAttribute('aria-pressed') === 'true' ? capacity.armor : 0,
    )
    const w = guns[kind]
    const falloff = w.damage === w.low ? '射程内无衰减' : w.fade + ' m 后衰减至 ' + w.low
    $('gunFalloff').textContent = !value
      ? '目标在有效射程外。'
      : w.pellets
        ? '全中上限 ' + value + ' · 正中躯干 ' + estimate.damage + '。' + falloff + '。'
        : '上部 ' +
          impact(kind, d, 0, 1.65) +
          ' · 躯干 ' +
          value +
          ' · 下肢 ' +
          impact(kind, d, 0, 0.45) +
          '。' +
          falloff +
          '。'
    $('gunPace').textContent = estimate
      ? estimate.ms == null
        ? '携弹不足'
        : '正中躯干 ' + estimate.shots + ' 发 · ' + (estimate.ms / 1000).toFixed(2) + ' 秒'
      : '超过有效射程'
    $('gunPace').title = '按最快射速，从首发计时。含必要换弹，忽略随机散布与后坐，霰弹计入弹丸散开。'
  }
  slider.oninput = () => {
    sample()
    if (range?.active) range.distance()
  }
  function choose(k) {
    kind = k
    const w = guns[k]
    for (const b of dialog.querySelectorAll('nav button'))
      b.setAttribute('aria-pressed', b.dataset.gun === k)
    dialog.style.setProperty('--ink', '#' + w.tint.toString(16).padStart(6, '0'))
    $('gunName').textContent = w.name
    $('gunNote').textContent = w.note
    $('specTag').innerHTML =
      '<b>' + w.tag + '</b><span>' + (w.auto ? '自动' : '单发') + '　' + w.zoom + '× 瞄具</span>'
    $('gunStats').innerHTML = [
      ['近距伤害', w.pellets ? w.pellets + ' × ' + w.damage / w.pellets : w.damage, w.damage / 80],
      ['有效射程', w.reach + ' m', w.reach / 120],
      ['射击间隔', w.interval + ' ms', 146 / w.interval],
      ['弹匣 / 备弹', w.mag + ' / ' + w.reserve, w.mag / 24],
      ['换弹', (w.reload / 1000).toFixed(2) + ' s', 1380 / w.reload],
      ['单发上扬', w.kick + '°', w.kick / 2.2],
      ['腰射散布', w.hip + '°', w.hip / 8.31],
      ['开镜散布', w.aim + '°', w.aim / 0.5],
    ]
      .map(
        ([name, value, b]) =>
          '<div>' + name + '<b>' + value + '</b><i style="--r:' + 100 * b + '%"></i></div>',
      )
      .join('')
    sample()
    if (dialog.classList.contains('training')) {
      range.start(k)
      draw()
      return
    }
    model = rifleModel(k)
    const { rear, muzzle } = model.userData
    width = muzzle - rear
    model.position.z = -(rear + muzzle) / 2
    pivot.clear()
    pivot.add(model)
    reset()
  }
  for (const [k, w] of Object.entries(guns)) {
    const b = document.createElement('button')
    b.dataset.gun = k
    b.innerHTML = w.family + '<small>' + w.tag + '</small>'
    b.onclick = () => choose(k)
    dialog.querySelector('nav').append(b)
  }
  function scale(by) {
    zoom = Math.max(0.76, Math.min(2.5, zoom * by))
    draw()
  }
  function training(on) {
    mouseAim = false
    mode.setAttribute('aria-pressed', String(on))
    mode.textContent = on ? '查看模型' : '进入靶场'
    dialog.classList.toggle('training', on)
    if (on) range ??= firingRange(renderer, audio)
    else range?.stop()
  }
  mode.onclick = () => {
    training(!range?.active)
    choose(kind)
  }
  host.oncontextmenu = (e) => e.preventDefault()
  host.onpointerdown = (e) => {
    if (!e.isPrimary) return
    drag = e
    host.setPointerCapture(e.pointerId)
    if (range?.active && e.pointerType !== 'mouse' && e.button === 0) {
      range.move(e)
      range.press()
    }
  }
  // A mouse has one pointer even when both buttons are down. Listen for each
  // button independently so releasing fire while aiming leaves the scope up.
  host.onmousedown = (e) => {
    if (!range?.active || drag?.pointerType !== 'mouse') return
    if (e.button === 2) {
      mouseAim = true
      range.zoom(true)
    } else if (e.button === 0) {
      range.move(e)
      range.press()
    }
  }
  function releaseMouse(e) {
    if (!range?.active) return
    if (!e || e.button === 0) range.release()
    if (mouseAim && (!e || e.button === 2)) {
      mouseAim = false
      range.zoom(false)
    }
  }
  host.onmouseup = releaseMouse
  host.onpointermove = (e) => {
    if (range?.active) {
      if (e.isPrimary) range.move(e)
      return
    }
    if (!drag || drag.pointerId !== e.pointerId) return
    pivot.rotation.y += (e.clientX - drag.clientX) * 0.011
    pivot.rotation.x = Math.max(
      -1.55,
      Math.min(1.55, pivot.rotation.x + (e.clientY - drag.clientY) * 0.009),
    )
    drag = e
    draw()
  }
  host.onlostpointercapture = () => {
    releaseMouse()
    drag = null
  }
  dialog.addEventListener('keydown', (e) => {
    if (!range?.active || !['KeyF', 'KeyZ', 'KeyT'].includes(e.code)) return
    e.preventDefault()
    if (e.repeat) return
    if (e.code === 'KeyF') range.press()
    else if (e.code === 'KeyZ') range.zoom(true)
    else range.load()
  })
  dialog.addEventListener('keyup', (e) => {
    if (!range?.active) return
    if (e.code === 'KeyF') range.release()
    if (e.code === 'KeyZ') range.zoom(false)
  })
  window.addEventListener('blur', () => releaseMouse())
  dialog.addEventListener('close', () => training(false))
  host.onwheel = (e) => {
    if (range?.active) return
    e.preventDefault()
    scale(Math.exp(-e.deltaY * 0.0015))
  }
  $('armPlus').onclick = () => scale(1.2)
  $('armMinus').onclick = () => scale(1 / 1.2)
  $('armReset').onclick = reset
  $('armClose').onclick = () => dialog.close()
  new ResizeObserver(draw).observe(host)
  function open(practice = false) {
    if (!renderer) {
      renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
      renderer.setPixelRatio(Math.min(2, devicePixelRatio))
      host.append(renderer.domElement)
    }
    dialog.showModal()
    training(practice)
    choose(kind)
    $('armClose').focus({ preventScroll: true })
  }
  $('armoryMap').onclick = $('armoryRoom').onclick = () => open()
  return {
    open,
    get showing() {
      return dialog.open
    },
    close: () => dialog.close(),
  }
}
