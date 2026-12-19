// Shared by the scene and the race referee. Keep this module DOM-free.
const { min, max } = Math
// Map frame in drawing units, aligned to the March 2024 east-campus plan.
// 165 units = 200 m. All route geometry is shared by the 3D scene and both maps.
export const S = 200 / 165,
  U = (u) => (u - 730) * S,
  W = (w) => (w - 570) * S,
  pt = (u, w) => ({ x: U(u), z: W(w) }),
  mu = (x) => x / S + 730,
  mw = (z) => z / S + 570

// Approximate 5.2 m drop on the library flanks. Ease onto the two level plazas.
export const rise = 5.2
// East-west limits of the shallow terrace around the B wing's river entrance.
export const terrace = [501, 514, 539, 555]
export function grade(z, x = 0) {
  const u = min(84, max(0, z - 4))
  let d = u < 9 ? (u * u) / 18 : u > 75 ? 75 - (84 - u) ** 2 / 18 : u - 4.5
  const y = rise * (1 - d / 75)
  if (y <= 0.32 || x >= U(terrace[3]) || x <= U(terrace[0])) return y
  const [a, b, c, e] = terrace
  const blend = min(1, (mu(x) - a) / (b - a), (e - mu(x)) / (e - c))
  return y + (min(y, 0.32 + max(0, W(620) - z) * 0.18) - y) * blend
}
