// Both library interiors use the same two flights. Angles are measured from
// the south axis. The four treads in the middle form one level landing.
export const inner = 10.15
export const outer = 13.65
export const start = 0.81
export const end = 2.13
export const count = 40
export const span = (end - start) / count
export const stepAt = (i) => Math.min(i, 18) + Math.max(0, i - 22)
