export const fields = [
  [900, 728],
  [460, 885],
]
const courtRows = [
  // west edge, north edge, columns, rows, width, length, sport
  [626, 696, 4, 1, 14.96, 26, 'basketball'],
  [611, 722, 5, 1, 14.96, 26, 'basketball'],
  [611, 748, 4, 1, 14.96, 26, 'basketball'],
  [595, 785, 5, 2, 15, 25.8, 'basketball'],
  [595, 836.6, 1, 1, 15, 25.8, 'basketball'],
  [520, 785, 5, 2, 13.25, 22.1, 'volleyball'],
  [520, 836, 4, 1, 16.4, 22.7, 'volleyball'],
  [520, 870, 2, 1, 16.4, 22.7, 'volleyball'],
]
export const outdoor = []
for (const [u, w, cols, rows, dx, dz, type] of courtRows)
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) outdoor.push([u + (i + 0.5) * dx, w + (j + 0.5) * dz, dx, dz, type])

export function nearCourt(u, w) {
  if (fields.some(([x, z]) => Math.abs(u - x) < 46 && Math.abs(w - z) < 69)) return 'football'
  if (
    u >= 592 &&
    u <= 690 &&
    w >= 692 &&
    w < 866 &&
    outdoor.some(
      ([x, z, dx, dz, type]) =>
        type === 'basketball' && Math.abs(u - x) <= dx / 2 + 3 && Math.abs(w - z) <= dz / 2 + 3,
    )
  )
    return 'basketball'
}

export function sportAt([x, z, , , ride, h]) {
  if (!h && ride !== 2) return nearCourt((x * 165) / 200 + 730, (z * 165) / 200 + 570)
}
// Ground-level lawn on the C side of the B–C courtyard. Same anchor for
// the model, map, local prompt and server-side proximity check.
export const poolSpot = { u: 547, w: 660.5 }
export function tableAt([x, z, , , ride, h = 0]) {
  if (
    !ride &&
    !h &&
    Math.hypot(x - ((poolSpot.u - 730) * 200) / 165, z - ((poolSpot.w - 570) * 200) / 165) < 4.1
  )
    return 'pool'
  if (ride || Math.abs(h - 9.45) > 0.1) return
  const angle = (-85.35 * Math.PI) / 180
  const dx = x - ((671.65 - 730) * 200) / 165,
    dz = z - ((1249.65 - 570) * 200) / 165
  const u = dx * Math.cos(angle) - dz * Math.sin(angle),
    w = dx * Math.sin(angle) + dz * Math.cos(angle)
  if (Math.abs(w - 6.29) < 3.45) {
    if (Math.abs(u - 63.39) < 3.2) return 'estate'
    if (Math.abs(u - 74.21) < 3.2) return 'council'
  }
  if (Math.abs(w - 22.3) > 3.45) return
  if (Math.abs(u - 67.5) < 3.5) return 'mahjong'
  if (Math.abs(u - 75.5) < 3.5) return 'poker'
}
