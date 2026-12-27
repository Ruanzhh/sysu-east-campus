import { terminals } from './terminals.js'
import { inventory } from './tasks.js'
import { T, emptyRoom, scene } from '../engine.js'
import { artifact } from './evidence.js'
import { sideAvailable, sidePoint, clueSpots, sites } from './story.js'
export function memoryRoom(ground) {
  const terminalsFrame = terminals()
  const desk = new T.Group()
  const cube = new T.BoxGeometry()
  function part(x, y, z, w, h, d, color) {
    const obj = new T.Mesh(cube, new T.MeshStandardMaterial({ color }))
    obj.scale.set(w, h, d)
    obj.position.set(x, y, z)
    desk.add(obj)
    return obj
  }
  const wood = 0xb07948,
    iron = 0x464344
  part(0, 0.76, 0, 2.42, 0.08, 0.92, wood)
  for (const x of [-1.06, 1.06]) part(x, 0.36, 0, 0.07, 0.72, 0.73, iron)
  part(0, 0.46, 0.73, 0.49, 0.08, 0.43, wood)
  part(0, 0.23, 0.73, 0.31, 0.45, 0.31, iron)
  part(0, 0.68, 0.93, 0.49, 0.53, 0.06, wood)
  const screen = [
    part(0, 1, -0.21, 0.08, 0.39, 0.1, iron),
    part(0, 1.26, -0.21, 0.88, 0.52, 0.09, 0x121318),
    part(0, 1.26, -0.16, 0.8, 0.45, 0.01, 0x304959),
  ]
  const furniture = [2, 3, 4].map((chapter) => {
    const model = desk.clone()
    model.name = 'memoryDesk' + chapter
    for (const part of screen) model.children[desk.children.indexOf(part)].visible = chapter === 3
    return model
  })
  const items = new T.Group()
  let phase
  function drop(k, round, x, y, z, angle) {
    const image = artifact(k, round, true)
    const map = new T.CanvasTexture(image)
    map.colorSpace = T.SRGBColorSpace
    const face = new T.MeshBasicMaterial({
      map,
      color: k === 'water' ? 0x827d70 : 0xffffff,
      transparent: true,
      side: T.DoubleSide,
    })
    const obj = new T.Mesh(new T.PlaneGeometry(1, 1), face)
    const w = k === 'water' ? 0.135 : k === 'tile' ? 0.14 : k === 'card' || k === 'library' ? 0.26 : 0.38
    obj.scale.set(w, (w * image.height) / image.width, 1)
    obj.rotation.order = 'YXZ'
    obj.rotation.set(-Math.PI / 2, angle, 0)
    obj.position.set(x, y, z)
    items.add(obj)
  }
  return (round, state, now) => {
    terminalsFrame(state, now)
    const n = sideAvailable(state) ? state.side : -1
    const main = state && !state.pendingMain && (state.mode === 'loot' || state.stage === 0)
    const key = JSON.stringify([
      round,
      n,
      main ? sites(state, round) : null,
      state?.stage,
      state?.side,
      state?.pages,
      state?.mode,
      state?.team?.kind,
    ])
    if (key === phase) return
    phase = key
    for (const o of items.children) {
      o.material.map.dispose()
      o.material.dispose()
      o.geometry.dispose()
    }
    items.clear()
    items.removeFromParent()
    if (state) scene.add(items)
    if (state)
      for (const item of clueSpots(state, round)) {
        const { id, x, z, level, height, angle } = item
        drop(id, round, x, ground.floorAt(x, z, level) + height, z, angle)
      }
    // The clue disappears when taken, but its room stays changed through the chase.
    const chapter = Math.min(state?.back ? 4 : 3, state?.side || 0)
    emptyRoom(chapter, state?.team?.kind === 'count' ? inventory(state.team.seed) : undefined)
    furniture.forEach((model, i) => {
      if (chapter < i + 2) return model.removeFromParent()
      const spot = sidePoint(round, i + 2)
      model.position.set(spot.x, ground.floorAt(spot.x, spot.z, spot.level), spot.z)
      model.rotation.y = i === 2 ? -1.49 : 0
      if (!model.parent) scene.add(model)
    })
  }
}
