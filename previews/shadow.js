import * as T from 'three'

// X loses solidity as each memory ends. The comparison renders its own blend.
export const shadowOpacity = document.body.dataset.compare ? 1 : 0.65
export function shadowInk() {
  return new T.MeshBasicMaterial({ color: 0x090911, transparent: true, opacity: shadowOpacity })
}

// Draw depth after the opaque room but before blending the silhouette.
// The copy shares the animated skeleton, without copying its bones.
export function silhouetteDepth(rig) {
  const model = rig.p.children.find((o) => o.isSkinnedMesh)
  const depth = model.clone(false)
  depth.material = new T.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: true })
  depth.castShadow = false
  depth.renderOrder = -1
  rig.p.add(depth)
  return depth
}
