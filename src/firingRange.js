import { T, $, combine, clamp } from './engine.js'
import { gun, decay, addKick, impact, spreadAngles, aimedFov } from './arsenal.js'
import { rifleModel, cycleModel } from './gunModel.js'
import { gunSound } from './attackFx.js'

// A self-contained dry run of the battle client's firing model. Reuse the
// armory's WebGL context, even when opened inside a connected room.
function lane(scene) {
  const hall = new T.Group()
  const paint = new Map()
  function box(color, x, y, z, a, b, c) {
    if (!paint.has(color)) paint.set(color, new T.MeshBasicMaterial({ color }))
    const mesh = new T.Mesh(new T.BoxGeometry(a, b, c), paint.get(color))
    mesh.position.set(x, y, z)
    hall.add(mesh)
  }
  const black = 0x152531,
    metal = 0x42596c,
    blue = 0x16878f,
    gold = 0xffc959,
    white = 0xcad8d1
  box(0x273f4b, 0, -0.18, -65, 14, 0.2, 142)
  box(metal, 0, 2.9, -132, 14, 6, 0.2)
  box(black, 0, 5.9, -65, 14, 0.2, 142)
  for (let z = 0; z >= -130; z -= 5) {
    box(black, 0, 5.38, z, 14, 0.67, 0.27)
    box(0xebffff, 0, 5.04, z, 4.8, 0.035, 0.21)
    box(metal, 0, -0.074, z, 13.9, 0.012, 0.042)
    for (const side of [-1, 1]) {
      box(black, side * 6.72, 2.7, z, 0.26, 5.6, 0.27)
      box(z % 10 ? 0x406273 : 0x375665, side * 6.94, 2.75, z - 2.5, 0.13, 6, 5)
      box(blue, side * 6.81, 1.32, z - 2.5, 0.2, 0.32, 5)
      box(z % 10 ? white : gold, side * 1.47, -0.065, z, 0.22, 0.01, 0.088)
    }
  }
  for (const side of [-1, 1]) {
    box(black, side * 2.48, 2, -1.78, 0.25, 4, 2.85)
    box(blue, side * 2.35, 1, -2.92, 0.04, 1.92, 0.49)
    box(black, side * 1.52, -0.041, -64, 0.21, 0.05, 134)
    box(white, side * 1.42, -0.013, -64, 0.037, 0.01, 134)
    box(gold, side * 1.58, -0.013, -64, 0.052, 0.01, 134)
    box(metal, side * 0.24, 4.87, -66, 0.1, 0.17, 132)
    box(gold, side * 6.6, 2.48, -66, 0.08, 0.066, 132)
  }
  combine(hall, new T.MeshBasicMaterial({ vertexColors: true }))
  scene.add(hall)
  // Hanging practice card, scaled to the in-game hit envelope.
  const target = new T.Group()
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 768
  const c = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const face = new T.Mesh(new T.PlaneGeometry(1.04, 2.08), new T.MeshBasicMaterial({ map }))
  face.position.y = 0.94
  target.add(face)
  const clip = new T.Mesh(
    new T.BoxGeometry(0.045, 2.92, 0.05),
    new T.MeshBasicMaterial({ color: metal }),
  )
  clip.position.set(0, 3.42, 0)
  target.add(clip)
  scene.add(target)
  function clear() {
    c.fillStyle = '#cfd8cf'
    c.fillRect(0, 0, 384, 768)
    c.fillStyle = '#233f4d'
    c.fillRect(8, 8, 368, 752)
    c.fillStyle = '#dce8df'
    c.fillRect(15, 15, 354, 738)
    for (const h of [0.67, 1.52]) {
      c.fillStyle = '#34495977'
      c.fillRect(19, Math.round((1.98 - h) * 369), 346, 3)
    }
    for (const [y, size] of [
      [337, 142],
      [93, 62],
      [609, 62],
    ]) {
      for (let i = 5; i > 0; i--) {
        c.beginPath()
        c.arc(192, y, (size * i) / 5, 0, 2 * Math.PI)
        c.fillStyle = i < 2 ? '#ff623d' : i % 2 ? '#17313e' : '#e7f1ed'
        c.fill()
      }
    }
    map.needsUpdate = true
  }
  function dot(x, y) {
    c.beginPath()
    c.arc(192 + x * 369, (1.98 - y) * 369, 11, 0, Math.PI * 2)
    c.fillStyle = '#fff251'
    c.strokeStyle = '#0b1824'
    c.lineWidth = 4
    c.fill()
    c.stroke()
    map.needsUpdate = true
  }
  return { target, clear, dot }
}

export function firingRange(renderer, audio) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x7698a0)
  scene.fog = new T.FogExp2(0x698795, 0.014)
  const cam = new T.PerspectiveCamera(65, 1, 0.037, 180)
  cam.position.y = 1.05
  const lamp = new T.DirectionalLight(0xffeed8, 2.55)
  lamp.position.set(-2, 3, 2)
  scene.add(cam, lamp, new T.HemisphereLight(0xe1faff, 0x91a9aa, 1.74))
  const board = lane(scene)
  const flash = new T.Mesh(new T.OctahedronGeometry(0.044), new T.MeshBasicMaterial({ color: 0xffdf88 }))
  const aim = $('rangeCursor'),
    result = $('rangeResult'),
    status = $('rangeStatus'),
    aimButton = $('rangeAim')
  const dial = $('rangeTest')
  let kind,
    w,
    model,
    ctx,
    active = false,
    ads = false,
    holding = false,
    frame = 0
  let fired, hits, total, mag, heat, stamp, next, reload
  let x = 0,
    y = 0
  const kick = (now) => decay(w, heat, now - stamp)
  function center(px = 0, py = 0) {
    x = px
    y = py
    aim.style.left = (x + 1) * 50 + '%'
    aim.style.top = (1 - y) * 50 + '%'
  }
  function tally(now) {
    const stock = reload
      ? '换弹 ' + (Math.max(0, reload - now) / 1000).toFixed(1) + ' s'
      : mag + ' / ' + w.mag
    status.textContent = stock + '　命中 ' + hits + '/' + fired + '　伤害 ' + total
  }
  function load() {
    if (!active || mag === w.mag || reload) return
    reload = performance.now() + w.reload
    request()
  }
  function shoot(now) {
    if (now < next || reload || !mag) return
    const d = +dial.value
    const scale = Math.tan((cam.fov * Math.PI) / 360)
    const [h, p] = spreadAngles(
      [Math.atan2(x * scale * cam.aspect, 1), Math.atan2(cam.position.y - 1.21 + y * d * scale, d)],
      w,
      ads,
      0,
      kick(now),
    )
    const height = 1.21 + d * Math.tan(p)
    const loss = impact(kind, d, h, height, board.dot)
    next = now + w.interval
    heat = addKick(w, kick(now))
    stamp = now
    mag--
    fired++
    if (loss) hits++
    total += loss
    result.textContent =
      d > w.reach
        ? '射程外'
        : !loss
          ? '脱靶'
          : (height >= 1.52 && !w.pellets && kind !== 'sniper' ? '上部命中' : '命中') + '  +' + loss
    result.dataset.hit = String(!!loss)
    gunSound(ctx, kind)
    if (!mag) load()
    tally(now)
    request()
  }
  function request() {
    if (active && !frame) frame = requestAnimationFrame(draw)
  }
  function draw() {
    frame = 0
    if (!active) return
    const now = performance.now()
    if (reload) {
      if (now >= reload) {
        reload = 0
        mag = w.mag
      }
      tally(now)
    }
    if (holding && w.auto) shoot(now)
    const el = renderer.domElement
    if (!el.clientWidth || !el.clientHeight) return
    cam.aspect = el.clientWidth / el.clientHeight
    cam.fov = ads ? aimedFov(w) : 65
    cam.updateProjectionMatrix()
    board.target.position.z = -Number(dial.value)
    const k = kick(now)
    const dip = cycleModel(model, k, reload ? 1 - (reload - now) / w.reload : 0)
    const lift = ads ? 1 / w.zoom : 1
    const ratio = Math.min(cam.aspect / 1.4, 1)
    model.position.set(
      0.245 * ratio * lift,
      -0.204 * lift - (ads ? 0.057 : 0) - 0.14 * dip,
      -0.4 + k * 0.013,
    )
    model.rotation.set(
      -0.085 * lift - k * 0.026 + 0.36 * dip,
      Math.PI + 0.2 * ratio * lift,
      -0.074 - 0.58 * dip,
      'YXZ',
    )
    model.visible = !ads || !!reload
    flash.visible = now - stamp < 67
    flash.scale.set(1, 1, 2.5)
    renderer.render(scene, cam)
    if ((holding && w.auto) || reload || k > 0.005) request()
  }
  function zoom(on) {
    ads = on
    cam.fov = ads ? aimedFov(w) : 65
    aimButton.setAttribute('aria-pressed', String(on))
    aimButton.textContent = on ? '腰射' : '开镜'
    aim.classList.toggle('focused', on)
    center()
    request()
  }
  function reset() {
    holding = false
    stamp = -1e5
    heat = next = reload = fired = hits = total = 0
    mag = w.mag
    result.textContent = '点击靶纸试射'
    result.dataset.hit = 'false'
    board.clear()
    tally(performance.now())
    request()
  }
  $('rangeReset').onclick = reset
  $('rangeReload').onclick = load
  aimButton.onclick = () => zoom(!ads)
  return {
    get active() {
      return active
    },
    start(k) {
      active = true
      kind = k
      w = gun(kind)
      if (model) cam.remove(model)
      model = rifleModel(k)
      model.add(flash)
      flash.position.set(0, 0, model.userData.muzzle + 0.063)
      cam.add(model)
      zoom(false)
      reset()
    },
    stop() {
      active = holding = false
      cancelAnimationFrame(frame)
      frame = 0
    },
    request,
    release() {
      holding = false
    },
    move(e) {
      const box = renderer.domElement.getBoundingClientRect()
      center(
        clamp(((e.clientX - box.left) / box.width) * 2 - 1, -1, 1),
        clamp(1 - ((e.clientY - box.top) / box.height) * 2, -1, 1),
      )
    },
    press() {
      if (!active || holding) return
      ctx = audio()
      holding = true
      shoot(performance.now())
      request()
    },
    load,
    zoom,
    distance() {
      board.clear()
      request()
    },
  }
}
