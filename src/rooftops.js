import { blocks } from './engine.js'
import { spatialIndex } from './indoorPlan.js'
import { locateSchool, pitchY, storeys } from './xiaoyuanPlan.js'

import { diningHeight, storey } from './diningPlan.js'
let nearby
// Query only the top slab. Inside a stair opening the treads supply the height.
export function rooftop(x, z, near = Infinity, margin = 0) {
  if (near < 3) return 0
  if (
    z > 710 &&
    diningHeight(x, z, 0, storey(3)) === storey(3) &&
    (near === Infinity || Math.abs(near - storey(3)) < 0.235)
  )
    return storey(3)
  const school = locateSchool(x, z, 100, -margin)
  if (school?.w && !school.lecture && !school.link && !school.door) {
    const y = school.w.base + pitchY * storeys
    if (school.well) return 0
    if (near === Infinity || Math.abs(y - near) < 0.235) return y
  }
  nearby ??= spatialIndex(
    blocks
      .map((b) => b.customRoof || b)
      .filter((b) => !b.wallOnly && b.h >= 4 && b.w >= 3 && b.d >= 3 && !b.name?.includes('看台')),
  )
  let top = 0
  for (const p of nearby(x, z)) {
    if (p.h <= top || (near !== Infinity && Math.abs(p.h - near) > 0.235)) continue
    const u = (x - p.x) * p.c - (z - p.z) * p.s,
      v = (x - p.x) * p.s + (z - p.z) * p.c
    if (
      Math.abs(u) > p.w - margin ||
      Math.abs(v) > p.d - margin ||
      (p.contains && !p.contains(u, v, -margin))
    )
      continue
    if (
      p.stairs?.some(
        (s) =>
          Math.abs(u - s.x) <= s.half + margin &&
          (v - s.z) * s.dir >= -margin &&
          (v - s.z) * s.dir <= s.depth + margin,
      )
    )
      continue
    top = p.h
  }
  return top
}
