import { T, scene } from '../engine.js'
import { devices, lit } from './tasks.js'

// A single circuit drawing is shared by every switch in the wing.
export function terminals() {
  const group = new T.Group()
  const metal = new T.MeshStandardMaterial({ color: 0x314647 })
  const button = new T.MeshStandardMaterial({ color: 0xa02b24, emissive: 0x661709 })
  const face = document.createElement('canvas')
  face.width = 640
  face.height = 240
  const ctx = face.getContext('2d')
  const map = new T.CanvasTexture(face)
  map.colorSpace = T.SRGBColorSpace
  const display = new T.MeshBasicMaterial({ map })
  const post = new T.BoxGeometry(0.13, 1, 0.13)
  const body = new T.BoxGeometry(1.08, 0.55, 0.2)
  const screen = new T.PlaneGeometry(0.99, 0.37)
  const cap = new T.CylinderGeometry(0.105, 0.105, 0.14, 20)
  let key, last
  return (s, now) => {
    const c = s?.team
    const next = c ? [c.kind, c.seed, c.revealed, c.destination?.room, s.stage].join(':') : ''
    if (key !== next) {
      key = next
      last = ''
      group.clear()
      group.removeFromParent()
      if (!c) return
      for (const p of devices(s)) {
        const unit = new T.Group()
        const add = (shape, material, y, z = 0) => {
          const mesh = new T.Mesh(shape, material)
          mesh.position.set(0, y, z)
          unit.add(mesh)
          return mesh
        }
        add(post, metal, 0.5)
        add(body, metal, 1.25)
        add(screen, display, 1.29, 0.102)
        add(cap, button, 1.04, 0.15).rotation.x = Math.PI / 2
        unit.position.set(p.x, p.level, p.z - 0.45)
        group.add(unit)
      }
      scene.add(group)
    }
    if (!c) return
    const lamps = c.rooms?.map((room) => lit(c, room, now))
    const label = { radio: 'FM  02:00', count: '04   /   闭馆清点', code: 'ACCESS   /   02:00' }[c.kind]
    const tag = lamps ? lamps.join() : label
    if (tag === last) return
    last = tag
    ctx.fillStyle = '#071718'
    ctx.fillRect(0, 0, 640, 240)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#efd39c'
    if (!lamps) {
      ctx.font = 'bold 54px monospace'
      ctx.fillText(label, 320, 139)
      if (c.kind === 'code') {
        ctx.font = '26px monospace'
        ctx.fillText('R', 320, 205)
      }
    } else {
      ctx.fillRect(40, 164, 560, 4)
      ctx.font = 'bold 36px monospace'
      c.rooms.forEach((room, i) => {
        const x = ((i + 0.5) * 640) / c.rooms.length
        ctx.fillStyle = '#efd39c'
        ctx.fillText(room, x, 88)
        ctx.fillRect(x - 2, 105, 4, 60)
        ctx.beginPath()
        ctx.arc(x, 166, 22, 0, Math.PI * 2)
        ctx.fillStyle = lamps[i] ? '#ffce52' : '#425252'
        ctx.fill()
      })
    }
    map.needsUpdate = true
  }
}
