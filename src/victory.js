import { T } from './engine.js'
import { makePerson } from './people.js'
import { lookFor } from './looks.js'

let stop
export function celebrate(winner) {
  stop?.()
  const banner = document.createElement('div')
  banner.style.cssText =
    'position:fixed;inset:12% 0 auto;z-index:1000;text-align:center;pointer-events:none;color:#ffe699;font:bold 25px system-ui;text-shadow:0 2px 8px black; background:radial-gradient(ellipse closest-side,#112b42de,transparent)'
  const title = document.createElement('div')
  title.textContent = '★ 本局冠军 · ' + winner.name + ' ★'
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1.6, 1.6, 2.72, -0.1, 0.1, 20)
  camera.position.z = 6
  const rig = makePerson(lookFor(winner.pose[6]).style)
  const light = new T.DirectionalLight(0xffedca, 2)
  light.position.set(2, 4, 5)
  scene.add(rig.p, new T.HemisphereLight(0xffffff, 0xd7c7fc, 2), light)
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
  renderer.setSize(640, 564)
  renderer.domElement.style.width = 'min(380px,80vw,50vh)'
  banner.append(title, renderer.domElement)
  document.body.append(banner)
  const geo = new T.BoxGeometry(0.04, 0.09, 0.01)
  const colors = [0xffcb49, 0xff635c, 0x83edfa].map((color) => new T.MeshBasicMaterial({ color }))
  const confetti = Array.from({ length: 72 }, (_, i) => {
    const m = new T.Mesh(geo, colors[i % 3])
    scene.add(m)
    return m
  })
  let id
  stop = () => {
    cancelAnimationFrame(id)
    banner.remove()
    geo.dispose()
    colors.forEach((m) => m.dispose())
    rig.skeleton.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
  const start = performance.now()
  function draw(now) {
    const t = (now - start) / 1000
    if (t >= 4) return stop()
    const f = (t * 1.45) % 1
    rig.p.position.y = 1.65 * f * (1 - f)
    rig.p.rotation.y = Math.sin(t * 4) * 0.42
    rig.sides.forEach(({ arm, fore, knee }, i) => {
      arm.rotation.z = (i ? 1 : -1) * (2.34 + 0.29 * Math.sin(t * 9))
      fore.rotation.x = -0.32
      knee.rotation.x = 0.9 * f * (1 - f)
    })
    confetti.forEach((m, i) => {
      m.position.set(
        Math.sin(i * 121) * 1.42 + 0.1 * Math.sin(i + t * 4),
        3 - ((i * 0.37 + t * (0.9 + (i % 4) * 0.2)) % 3.2),
        0.4,
      )
      m.rotation.set(i + t * 4, t + i, i - t * 2)
    })
    banner.style.opacity = String(Math.min(1, (4 - t) * 2))
    renderer.render(scene, camera)
    id = requestAnimationFrame(draw)
  }
  draw(start)
}
