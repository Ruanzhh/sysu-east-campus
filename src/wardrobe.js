import { decorate, petModel } from './accessories.js'
import { T, $ } from './engine.js'
import {
  looks,
  shirts,
  dyes,
  companionsList,
  hats,
  tints,
  outfitParts,
  outfitCode,
  validOutfit,
} from './looks.js'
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
    walker.setStyle(item.style, worn)
    rider.setStyle(item.style, worn)
  }
  apply(chosen)
  const panel = document.createElement('dialog')
  panel.id = 'wardrobe'
  panel.setAttribute('aria-label', '形象库')
  panel.innerHTML = `<div class="row"><strong>形象库</strong><button aria-label="关闭形象库">×</button></div>
 <div class="fitting">
 <section class="mirror"><div class="portrait"></div><small>左右拖动旋转</small><button class="wear"></button></section>
 <section class="choices">
 <small>角色</small><div class="looks"></div>
 <small>性别 <span class="locked">· 角色固定</span></small><div class="gender"><button>男</button><button>女</button></div>
 <small>上衣</small><div class="shirts"></div><div class="dyes" aria-label="上衣颜色"></div>
 <small>头饰</small><div class="hats"></div><div class="tints" aria-label="头饰颜色"></div>
 <small>步行跟随</small><div class="pets"></div></section></div>`
  document.body.append(panel)
  const find = (s) => panel.querySelector(s)
  const defaults = looks.filter((item) => item.female !== undefined)
  let renderer, model, selected, preferred
  const studio = new T.Scene()
  const camera = new T.OrthographicCamera(-0.34, 0.34, 0.34, -0.34, 0.01, 6)
  camera.position.set(0, 1.445, 2)
  const light = new T.DirectionalLight(0xfff1db, 1.95)
  light.position.set(-2, 3, 4)
  const rim = new T.DirectionalLight(0xc8ddfa, 1.85)
  rim.position.set(1, 2, -2)
  studio.add(rim, light, new T.HemisphereLight(0xf2f8ff, 0xe6d2bd, 1.61))
  const render = () => renderer.render(studio, camera)
  const code = () => outfitCode(draft.pet, draft.hat, draft.color, draft.shirt, draft.dye)
  for (const [attr, list, cls] of [
    ['shirt', shirts, '.shirts'],
    ['dye', dyes, '.dyes'],
    ['hat', hats, '.hats'],
    ['color', tints, '.tints'],
    ['pet', companionsList, '.pets'],
  ]) {
    list.forEach((label, i) => {
      const b = document.createElement('button')
      if (attr === 'dye') {
        b.title = label[0]
        b.setAttribute('aria-label', '上衣' + label[0])
        if (i) b.style.background = '#' + label[1].toString(16).padStart(6, '0')
        else b.textContent = label[0]
      } else if (attr === 'color') {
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
      ['.shirts', draft.shirt],
      ['.dyes', draft.dye],
      ['.pets', draft.pet],
      ['.tints', draft.color],
      ['.hats', draft.hat],
    ])
      Array.from(find(cls).children).forEach((b, i) => b.setAttribute('aria-pressed', String(i === idx)))
    const fixed = !defaults.includes(item)
    find('.locked').hidden = !fixed
    Array.from(find('.gender').children).forEach((b, i) => {
      b.disabled = fixed
      b.setAttribute('aria-pressed', String(i === Number(!!item.female)))
    })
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
    camera.position.y = draft.hat === 1 ? 1.558 : 1.505
    camera.zoom = draft.hat === 1 ? 0.97 : draft.pet ? 1.02 : 1.14
    camera.updateProjectionMatrix()
    const same = item === chosen && current === worn
    selected = item
    model.setStyle(item.style, current)
    model.p.rotation.y = 0.21
    render()
    for (const b of find('.looks').children)
      b.setAttribute('aria-pressed', String(b.dataset.key === (fixed ? item.key : defaults[0].key)))
    find('.wear').textContent = same ? '正在使用 · ' + item.name : '使用 ' + item.name
    find('.wear').disabled = same
  }
  Array.from(find('.gender').children).forEach((b, i) => {
    b.onclick = () => {
      preferred = defaults[i]
      select(preferred)
    }
  })
  for (const item of looks) {
    if (item.female) continue
    const b = document.createElement('button')
    b.dataset.key = item.key
    b.textContent = item.name
    b.onclick = () => select(item === defaults[0] ? preferred : item)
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
    preferred = defaults.includes(chosen) ? chosen : defaults[0]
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
