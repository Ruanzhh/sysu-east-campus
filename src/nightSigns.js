import { T, paintedTexture, scene } from './engine.js'

// Change only the rendered material. Geometry and the daytime sign cache stay intact.
export function nightSigns() {
  const panels = new Map()
  const materials = new Map()
  function material(mat) {
    const text = mat.userData.roomLabel
    if (!text) return new T.MeshLambertMaterial({ map: mat.map, side: mat.side })
    const { width, height } = mat.map.image
    const map = paintedTexture(width, height, (ctx) => {
      ctx.fillStyle = '#081d1b'
      ctx.fillRect(0, 0, width, height)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = 'bold ' + Math.min(height * .76, width * 1.35 / text.length) + 'px sans-serif'
      ctx.shadowBlur = height * .09
      ctx.shadowColor = '#25fa87'
      ctx.fillStyle = '#acffb2'
      ctx.fillText(text, width / 2, height * .53, width * .91)
    })
    const plate = new T.MeshBasicMaterial({ map, side: mat.side, toneMapped: false })
    plate.userData.roomLabel = text
    return plate
  }
  return {
    begin() {
      if (panels.size) return
      scene.traverse(panel => {
        const mat = panel.material
        if (!mat?.userData?.campusSign) return
        if (!materials.has(mat)) materials.set(mat, material(mat))
        panels.set(panel, mat)
        panel.material = materials.get(mat)
      })
    },
    reset() {
      for (const [panel, mat] of panels) panel.material = mat
      for (const [original, mat] of materials) {
        if (mat.map !== original.map) mat.map.dispose()
        mat.dispose()
      }
      panels.clear()
      materials.clear()
    },
  }
}
