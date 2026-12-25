import { shadowInk, shadowOpacity, silhouetteDepth } from '../shadow.js'
import * as T from 'three'
export function styleCast(players, figures) {
  const ink = shadowInk()
  const reveal = { value: 0 }
  const switchers = figures.map((a) => {
    // In the all-escaped ending seat four can belong to a real player.
    if (!a.isShadowX) return () => {}
    const model = a.p.children.find((c) => c.isSkinnedMesh),
      base = model.material
    const depth = silhouetteDepth(a)
    const lit = base.clone()
    lit.transparent = true
    lit.onBeforeCompile = (shader) => {
      shader.uniforms.reveal = reveal
      shader.fragmentShader =
        'uniform float reveal;\n' +
        shader.fragmentShader.replace(
          '#include <colorspace_fragment>',
          '#include <colorspace_fragment>\n gl_FragColor.rgb=mix(vec3(.0353,.0353,.0667),gl_FragColor.rgb,reveal);',
        )
    }
    return (on) => {
      const light = a.card ? reveal.value : 0
      if (a.card) a.card.visible = !on || light >= 1
      depth.visible = on
      depth.geometry = model.geometry
      lit.opacity = shadowOpacity + (1 - shadowOpacity) * reveal.value
      model.material = on ? (a === figures[2] ? lit : ink) : base
    }
  })
  const expressions = players.map((a, i) => {
    if (a.custom || a.isShadowX || a.campus !== undefined) return () => {}
    const details = []
    if (i % 3 !== 1)
      for (const x of [-0.054, 0.054]) {
        const dot = new T.Mesh(
          new T.SphereGeometry(0.0039, 8, 6),
          new T.MeshBasicMaterial({ color: 0xfff7e4 }),
        )
        dot.position.set(x - 0.003, 0.138, 0.152)
        a.head.add(dot)
        details.push(dot)
      }
    return (hidden) => {
      details.forEach((o) => (o.visible = hidden))
      a.head.scale.set(hidden ? 0.965 : 1, hidden ? 1.045 : 1, 1)
    }
  })
  return (on, amount, neutral) => {
    reveal.value = amount
    switchers.forEach((fn) => fn(on))
    expressions.forEach((fn) => fn(on || neutral))
  }
}
