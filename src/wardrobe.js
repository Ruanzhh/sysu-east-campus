import { T, $ } from './engine.js'
import { looks } from './looks.js'
import { makePerson } from './people.js'

export function wardrobe(walker, rider) {
  const key = 'east_avatar_v1'
  let chosen = looks[0]
  try {
    const saved = localStorage.getItem(key)
    chosen = looks.find((item) => item.key === saved) ?? chosen
    if (saved && saved !== chosen.key) localStorage.removeItem(key)
  } catch {}
  function apply(item) {
    chosen = item
    walker.setStyle(item.style)
    rider.setStyle(item.style)
  }
  apply(chosen)
  const panel = document.createElement('dialog')
  panel.id = 'wardrobe'
  panel.setAttribute('aria-label', '形象库')
  panel.innerHTML = `<div class="row"><strong>形象库</strong><button aria-label="关闭形象库">×</button></div>
 <div class="portrait"></div><small>左右拖动查看侧面</small><div class="looks"></div><button class="wear"></button>`
  document.body.append(panel)
  const find = (s) => panel.querySelector(s)
  let renderer, model, selected
  const studio = new T.Scene()
  const camera = new T.OrthographicCamera(-0.34, 0.34, 0.34, -0.34, 0.01, 6)
  camera.position.set(0, 1.445, 2)
  const light = new T.DirectionalLight(0xfff1db, 1.95)
  light.position.set(-2, 3, 4)
  studio.add(light, new T.HemisphereLight(0xffffff, 0xc0d6ee, 1.95))
  const render = () => renderer.render(studio, camera)
  function select(item) {
    selected = item
    model.setStyle(item.style)
    model.p.rotation.y = 0.08
    render()
    for (const b of find('.looks').children)
      b.setAttribute('aria-pressed', String(b.dataset.key === item.key))
    find('.wear').textContent = item === chosen ? '正在使用 · ' + item.name : '使用 ' + item.name
    find('.wear').disabled = item === chosen
  }
  for (const item of looks) {
    const b = document.createElement('button')
    b.dataset.key = item.key
    b.textContent = item.name
    b.onclick = () => select(item)
    find('.looks').append(b)
  }
  find('button').onclick = () => panel.close()
  find('.wear').onclick = () => {
    apply(selected)
    try {
      localStorage.setItem(key, chosen.key)
    } catch {}
    panel.close()
  }
  $('looksBtn').onclick = () => {
    if (!renderer) {
      renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
      renderer.setSize(640, 640, false)
      const canvas = renderer.domElement
      find('.portrait').append(canvas)
      model = makePerson()
      studio.add(model.p)
      let start, angle
      canvas.onpointerdown = (e) => {
        canvas.setPointerCapture(e.pointerId)
        start = e.clientX
        angle = model.p.rotation.y
      }
      canvas.onpointermove = (e) => {
        if (canvas.hasPointerCapture(e.pointerId)) {
          model.p.rotation.y = angle + (e.clientX - start) * 0.018
          render()
        }
      }
    }
    panel.showModal()
    select(chosen)
  }
  return {
    get id() {
      return chosen.id
    },
    get open() {
      return panel.open
    },
    close: () => panel.close(),
  }
}
