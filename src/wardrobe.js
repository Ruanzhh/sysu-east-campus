import { decorate, petModel } from './accessories.js'
import { T, $ } from './engine.js'
import { looks, companionsList, hats, tints, outfitParts, outfitCode, validOutfit } from './looks.js'
import { makePerson } from './people.js'

export function wardrobe(walker, rider) {
  const key = 'east_avatar_v1'
  let chosen = looks[0]
  let worn = 0,
    draft,
    petView
  const extra = 'east_accessories_v1'
  try {
    const value = Number(localStorage.getItem(extra))
    if (validOutfit(value)) worn = value
    const saved = localStorage.getItem(key)
    chosen = looks.find((item) => item.key === saved) ?? chosen
    if (saved && saved !== chosen.key) localStorage.removeItem(key)
  } catch {}
  function apply(item) {
    decorate(walker, worn)
    chosen = item
    walker.setStyle(item.style)
    rider.setStyle(item.style)
  }
  apply(chosen)
  const panel = document.createElement('dialog')
  panel.id = 'wardrobe'
  panel.setAttribute('aria-label', '形象库')
  panel.innerHTML = `<div class="row"><strong>形象库</strong><button aria-label="关闭形象库">×</button></div>
 <div class="portrait"></div><small>左右拖动查看侧面</small><div class="looks"></div><small>头饰</small><div class="hats"></div><div class="tints"></div><small>步行跟随</small><div class="pets"></div><button class="wear"></button>`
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
  const code = () => outfitCode(draft.pet, draft.hat, draft.color)
  for (const [attr, list, cls] of [
    ['hat', hats, '.hats'],
    ['color', tints, '.tints'],
    ['pet', companionsList, '.pets'],
  ]) {
    list.forEach((label, i) => {
      const b = document.createElement('button')
      if (attr === 'color') {
        b.style.background = label
        b.setAttribute('aria-label', ['粉色', '紫色', '蓝色', '绿色', '金色', '黑色'][i])
      } else b.textContent = label
      b.onclick = () => {
        draft[attr] = i
        select(selected)
      }
      find(cls).append(b)
    })
  }
  function select(item) {
    const current = code()
    decorate(model, current)
    for (const [cls, idx] of [
      ['.pets', draft.pet],
      ['.tints', draft.color],
      ['.hats', draft.hat],
    ])
      Array.from(find(cls).children).forEach((b, i) => b.setAttribute('aria-pressed', String(i === idx)))
    find('.tints').hidden = !draft.hat
    petView?.removeFromParent()
    if (draft.pet) {
      petView = petModel(draft.pet)
      petView.scale.setScalar(0.069)
      petView.position.set(0.224, 1.287, 0.44)
      petView.rotation.y = -0.42
      studio.add(petView)
    }
    model.p.position.x = draft.pet ? -0.075 : 0
    camera.position.y = draft.hat === 1 ? 1.54 : 1.465
    camera.zoom = draft.hat === 1 ? 0.83 : 0.96
    camera.updateProjectionMatrix()
    const same = item === chosen && current === worn
    selected = item
    model.setStyle(item.style)
    model.p.rotation.y = 0.08
    render()
    for (const b of find('.looks').children)
      b.setAttribute('aria-pressed', String(b.dataset.key === item.key))
    find('.wear').textContent = same ? '正在使用 · ' + item.name : '使用 ' + item.name
    find('.wear').disabled = same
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
    worn = code()
    apply(selected)
    try {
      localStorage.setItem(extra, String(worn))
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
    draft = outfitParts(worn)
    select(chosen)
  }
  return {
    get outfit() {
      return worn
    },
    get pet() {
      return outfitParts(worn).pet
    },
    get id() {
      return chosen.id
    },
    get open() {
      return panel.open
    },
    close: () => panel.close(),
  }
}
