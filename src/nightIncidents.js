import { equipmentModels } from './nightGear.js'
import { scene, T } from './engine.js'
import { thirdFrame, storey } from './diningPlan.js'

// Same local table centre and height as tileRoom in thirdRooms.js.
export function tableLights() {
  const rack = new T.Group()
  const { x, z, a } = thirdFrame({ x: 67.5, z: 22.3, a: 0 })
  rack.position.set(x, storey(2) + 0.91, z)
  rack.rotation.y = a
  const {lamp,camera} = equipmentModels()
  let previous
  return {
    show(count, cameras = 0) {
      if (!count && !cameras) {
        rack.removeFromParent()
        return
      }
      const key = count + ':' + cameras
      if (rack.parent && previous === key) return
      previous = key
      rack.clear()
      for (const [model, total, sign] of [[lamp, count, -1], [camera, cameras, 1]]) {
        for (let i = 0; i < total; i++) {
          const item = model.clone()
          const row = Math.floor(i / 4)
          item.position.set(
            ((i % 4) - (Math.min(total - 4 * row, 4) - 1) / 2) * .28,
            .045,
            sign * (.16 + (row % 2) * .24),
          )
          item.position.y += Math.floor(row / 2) * .33
          rack.add(item)
        }
      }
      scene.add(rack)
    },
  }
}

const cues = {
  card: [
    '借阅机接连吐出空白卡。最后一张，印着你的名字。',
    '书架深处传来翻页声。有人读到了你下一步要去的地方。',
  ],
  panel: ['配电箱里响起三下敲击。箱门上的封条还在。', '继电器接连跳开。最后一声从墙的另一侧传来。'],
  key: ['后面的脚步追上来了。你停下，它又走了两步。', '钥匙在锁孔里转动。另一头有人握着它。'],
}
// Never consume the encounter RNG. Crossing a trigger queues the cue even
// during a chase. Retire it only after it can be presented safely.
export function incidents(sound) {
  const seen = new Set(),
    pending = []
  let next = 0,
    round
  return {
    begin(seed) {
      round = seed
      next = 0
      pending.length = 0
      seen.clear()
    },
    frame(clock, targets, x, z, h, allowed) {
      function queue(id, kind, text) {
        if (seen.has(id)) return
        seen.add(id)
        pending.push({ kind, text })
      }
      if (h < 1 || clock >= 20) queue(0, 'echo', '三饭窗口响起取餐铃。')
      for (const p of targets) {
        if (!cues[p.game] || Math.hypot(p.x - x, p.z - z) > 42) continue
        const texts = cues[p.game]
        queue(p.i, p.game, texts[(round >>> p.i) & 1])
      }
      if (!allowed || clock < next || !pending.length) return
      const event = pending.shift()
      sound.incident(event.kind)
      next = clock + 9
      return event.text
    },
  }
}
