import { T, gl, $, clamp, paintedTexture, pi, tau, cos, sin } from './engine.js'
import { forms } from './egret.js'
import { HELI } from './flight.js'
import { vehicleFor } from './egretModel.js'
import css from './hangar.css' with { type: 'text' }

export function shiftSound(ac, form) {
  if (!ac || ac.state !== 'running') return
  const at = ac.currentTime
  for (const [i, hz] of [106, 225, form === 1 ? 293 : 587].entries()) {
    const o = ac.createOscillator(),
      g = ac.createGain(),
      t = at + i * 0.14
    o.type = i === 2 ? 'sine' : 'triangle'
    o.frequency.setValueAtTime(hz * (form === 1 ? 1.92 : 0.57), t)
    o.frequency.exponentialRampToValueAtTime(hz, t + 0.135)
    g.gain.setValueAtTime(0.001, t)
    g.gain.linearRampToValueAtTime(0.048, t + 0.019)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.286)
    o.connect(g).connect(ac.destination)
    o.start(t)
    o.stop(t + 0.31)
  }
}

// The bay and the campus share a WebGL renderer. Its own scene and camera
// keep preview lights, the plinth and the orbit out of the playable world.
function studio() {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(31, 1, 0.1, 110)
  scene.background = new T.Color(0x0a1e2b)
  scene.fog = new T.Fog(0x102b3e, 12, 36)
  const key = new T.DirectionalLight(0xfff0dc, 2.17)
  key.position.set(4.5, 6, 3)
  const edge = new T.DirectionalLight(0x66e7ff, 2.86)
  edge.position.set(-3, 2, -4)
  scene.add(new T.HemisphereLight(0xdbf6ff, 0x89b1ea, 1.44), key, edge)
  const ground = new T.GridHelper(60, 60, 0x296174, 0x1a4455)
  ground.position.y = -0.23
  scene.add(ground)
  const plinth = new T.Mesh(
    new T.CylinderGeometry(3.43, 3.55, 0.22, 96),
    new T.MeshPhongMaterial({ color: 0x193449, shininess: 26, specular: 0x254d61 }),
  )
  plinth.position.y = -0.12
  scene.add(plinth)
  const dial = paintedTexture(1024, 1024, (c) => {
    c.translate(512, 512)
    const tint = c.createRadialGradient(0, 0, 36, 0, 0, 510)
    tint.addColorStop(0, '#78f8ff36')
    tint.addColorStop(0.77, '#439abd10')
    tint.addColorStop(1, '#05364880')
    c.fillStyle = tint
    c.fillRect(-512, -512, 1024, 1024)
    function arc(r, color, width, from = 0, to = tau) {
      c.beginPath()
      c.strokeStyle = color
      c.lineWidth = width
      c.arc(0, 0, r, from, to)
      c.stroke()
    }
    arc(509, '#60ffeb', 5)
    arc(487, '#2f758a', 2)
    arc(429, '#397586', 2)
    arc(417, '#204961', 2)
    for (let i = 0; i < 180; i++) {
      c.fillStyle = i % 5 ? '#4d8b9d' : '#79e3db'
      c.fillRect(i % 5 ? 471 : 457, 0, i % 5 ? 9 : 23, 2.3)
      c.rotate(tau / 180)
    }
    for (let i = 0; i < 4; i++) {
      arc(496, '#fff1bb', 7, 0.12, 0.45)
      arc(496, '#11a9cb', 7, 0.52, 1.24)
      arc(445, '#5ce4e6', 4, 0.13, 0.37)
      c.rotate(pi / 2)
    }
  })
  const scale = new T.Mesh(
    new T.CircleGeometry(3.43, 128),
    new T.MeshBasicMaterial({ map: dial, transparent: true, depthWrite: false }),
  )
  scale.rotation.x = -pi / 2
  scene.add(scale)
  const halo = paintedTexture(256, 256, (c) => {
    const light = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    light.addColorStop(0, '#30e6fb86')
    light.addColorStop(0.52, '#1b91e655')
    light.addColorStop(1, '#1269e300')
    c.fillStyle = light
    c.fillRect(0, 0, 256, 256)
  })
  const spot = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  spot.scale.set(16, 10, 1)
  spot.position.set(0, 1, -4.5)
  scene.add(spot)
  // Recessed light bars behind the turntable.
  for (let i = -5; i <= 5; i++) {
    const m = new T.Mesh(
      new T.BoxGeometry(0.027, 9, 0.031),
      new T.MeshBasicMaterial({ color: i % 3 ? 0x174361 : 0x317996 }),
    )
    m.position.set(i * 2.25, 3, -5.7)
    m.rotation.z = -0.53
    scene.add(m)
  }
  let model
  function select(n) {
    model = vehicleFor(model, n)
    model.root.scale.setScalar(n === HELI ? 0.565 : 1)
    scene.add(model.root)
    model.root.visible = true
  }
  function draw(time, dt, angle, pitch, zoom) {
    // Fit to the unobstructed area even on a narrow landscape phone.
    const rect = $('bayView').getBoundingClientRect()
    const w = innerWidth,
      h = innerHeight
    const heli = model.form === HELI
    const lift = model.lift ?? 0
    const focal = (0.5 * h) / Math.tan((cam.fov * pi) / 360)
    const span = Math.max(
      (4.2 + lift * 0.72) / Math.max(160, rect.height),
      (6.12 - lift * 0.69) / Math.max(180, rect.width),
    )
    const dist = clamp(span * focal * zoom, 6.3, 32)
    const y = heli ? 0.91 : 0.71 + 0.64 * lift
    cam.setViewOffset(
      w,
      h,
      w / 2 - (rect.left + rect.width * 0.5),
      h / 2 - (rect.top + rect.height * 0.5),
      w,
      h,
    )
    scene.fog.near = dist + 0.52
    scene.fog.far = dist + 17
    cam.position.set(0, y + dist * sin(pitch), dist * cos(pitch))
    cam.lookAt(0, y, 0)
    model.pose(0, 0, 0, angle, 0, 0, 0, 0, 0, false, heli ? 0.051 : 0, time, dt)
    scale.rotation.z = -angle * 0.32
    gl.render(scene, cam)
  }
  return { select, draw }
}

const icons = [
  'M2 15l2-5 4-1 3-4h6l3 5 2 2v4h-3m-5 0H9M3 13h3m12 0h3M9 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm10 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  'M4 3l3 5v7l5 5 5-5V8l3-5-8 4-8-4Zm3 7 5 2 5-2m-5 2v4M4 9v5m16-5v5',
  'M2 5l10 4 10-4-3 6-7 5-7-5-3-6Zm3 10 7 5 7-5M2 5l10 8 10-8',
  'M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4',
]
const icon = (path) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="' +
  path +
  '"/></svg>'
export function createHangar({ sound, enter, check, leave }) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const panel = document.createElement('dialog')
  panel.id = 'hangar'
  panel.tabIndex = -1
  panel.setAttribute('aria-labelledby', 'bayTitle')
  panel.innerHTML = `
    <header><span>${icon(icons[2])} 东校车库</span>
      <button aria-label="关闭车库" id="bayClose">×</button>
    </header>
    <div id="bayView" aria-label="3D 座驾预览，拖动旋转"></div>
    <div id="bayOrbit">
      <button id="bayLeft" aria-label="左转预览">左转</button>
      <button id="bayAuto"></button>
      <button id="bayRight" aria-label="右转预览">右转</button>
    </div>
    <section>
      <div id="bayModels" role="group" aria-label="选择座驾">
        <button id="bayX1">白鹭 X1</button><button id="bayGT">木棉 GT</button><button id="bayHeli">直升机</button>
      </div>
      <div id="bayInfo"><small id="bayKind"></small>
      <h2 id="bayTitle"></h2></div>
      <div id="bayModes" role="group" aria-label="变形预览">
        ${forms
          .slice(1)
          .map(
            ({ title }, i) =>
              '<button><span>' + (i + 1) + '</span>' + icon(icons[i]) + title + '</button>',
          )
          .join('')}
      </div>
      <p id="bayDesc" aria-live="polite"></p>
      <button id="bayDeploy"><span></span>${icon(icons[2])}</button>
      <div id="bayHint">方向键旋转　·　1 – 4 变形　·　回车召唤</div>
    </section>`
  document.body.append(panel)
  const view = $('bayView')
  const modes = [...$('bayModes').children]
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let state,
    form,
    stage,
    angle,
    pitch,
    zoom,
    last = 2,
    drag,
    auto
  function spin(on) {
    auto = on
    $('bayAuto').textContent = on ? '暂停旋转' : '自动旋转'
    $('bayAuto').setAttribute('aria-pressed', String(on))
  }
  function select(n, quiet = false) {
    const heli = n === HELI
    if (n && !heli) last = n
    form = n
    stage.select(form)
    $('bayX1').setAttribute('aria-pressed', String(!!form && !heli))
    $('bayGT').setAttribute('aria-pressed', String(!form))
    $('bayHeli').setAttribute('aria-pressed', String(heli))
    $('bayModes').hidden = !form || heli
    $('bayHint').textContent = heli
      ? '方向键旋转　·　回车召唤　·　Shift + H 快捷登机'
      : '方向键旋转　·　1 – 4 变形　·　回车召唤'
    modes.forEach((b, i) => b.setAttribute('aria-pressed', String(form === i + 1)))
    $('bayKind').textContent = heli
      ? '观光直升机   /   双人座舱'
      : form
        ? '变形机甲   /   双人座舱'
        : '公路跑车   /   双人座舱'
    $('bayTitle').innerHTML = heli ? '云雀 <em>H2</em>' : form ? '白鹭 <em>X1</em>' : '木棉 <em>GT</em>'
    $('bayDesc').textContent = heli
      ? matchMedia('(pointer: coarse)').matches
        ? '按住上升起飞，松手悬停。找一片空地，轻点降落。'
        : '空格上升，X 下降，松手悬停。W / S 前后飞，A / D 转向，L 自动降落，空中按 V 跳机。'
      : forms[n].desc
    $('bayDesc').classList.remove('error')
    $('bayDeploy').firstElementChild.textContent = heli
      ? '召唤云雀 H2'
      : form
        ? '召唤白鹭 · ' + forms[n].title
        : '召唤木棉 GT'
    if (!quiet) shiftSound(sound(), form)
  }
  function show(preview) {
    if (panel.open) return
    state = enter()
    if (!state) return
    stage ??= studio()
    angle = preview === HELI || state.form === HELI ? 1.07 : 0.585
    pitch = 0.226
    zoom = 1
    spin(!reduce.matches)
    select(preview === HELI ? HELI : state.form, true)
    document.body.classList.add('inHangar')
    panel.showModal()
    panel.focus()
  }
  function close(deploy = false) {
    if (!panel.open) return
    if (deploy) {
      const reason = check(form)
      if (reason) {
        $('bayDesc').textContent = reason
        $('bayDesc').classList.add('error')
        return
      }
      sound()
    }
    drag = null
    panel.close()
    document.body.classList.remove('inHangar')
    leave(!deploy && state.back, deploy ? form : undefined)
  }
  function rotate(change) {
    spin(false)
    angle += change
  }
  view.onpointerdown = (e) => {
    spin(false)
    view.setPointerCapture(e.pointerId)
    drag = e
  }
  view.onpointermove = (e) => {
    if (e.pointerId !== drag?.pointerId) return
    angle += (e.clientX - drag.clientX) * 0.01
    pitch = clamp(pitch + (e.clientY - drag.clientY) * 0.006, -0.036, 0.9)
    drag = e
  }
  view.onlostpointercapture = () => {
    drag = null
  }
  view.onwheel = (e) => {
    e.preventDefault()
    zoom = clamp(zoom + e.deltaY * 0.001, 0.7, 1.24)
  }
  modes.forEach((b, i) => (b.onclick = () => select(i + 1)))
  $('bayX1').onclick = () => select(last)
  $('bayGT').onclick = () => select(0)
  $('bayHeli').onclick = () => {
    if (form !== HELI) angle = 1.07
    select(HELI)
  }
  $('bayLeft').onclick = () => rotate(-pi * 0.25)
  $('bayRight').onclick = () => rotate(pi * 0.25)
  $('bayAuto').onclick = () => spin(!auto)
  $('bayDeploy').onclick = () => close(true)
  $('bayClose').onclick = () => close()
  panel.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  function key(e) {
    const k = e.code
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (k === 'Tab' || k === 'Space') return
    if (k === 'Enter' && e.target.tagName === 'BUTTON' && e.target !== $('bayDeploy')) return
    e.preventDefault()
    if (e.repeat && !k.startsWith('Arrow')) return
    if (k === 'KeyH' && e.shiftKey) {
      if (form !== HELI) select(HELI)
      return close(true)
    }
    if (k === 'Escape' || k === 'KeyU') close()
    if (k === 'Enter') close(true)
    if (k === 'ArrowLeft' || k === 'ArrowRight') rotate(k === 'ArrowLeft' ? -0.15 : 0.15)
    if (/^(Digit|Numpad)[1-4]$/.test(k)) select(Number(k.at(-1)))
    if (k === 'Digit5' || k === 'Numpad5') $('bayHeli').click()
  }
  function draw(now, dt) {
    if (auto) angle = (angle + dt * 0.184) % tau
    stage.draw(now / 1000, dt, angle, pitch, zoom)
  }
  return {
    show,
    get open() {
      return panel.open
    },
    draw,
    key,
  }
}
