import { rooftop } from './rooftops.js'
import { T, tiles3d, blocks, roofs, U, W, canvas, S, mu, mw, grade } from './engine.js'
import { terrain, mwid, mhei } from './terrain.js'
import { tunnelCeiling } from './tunnel.js'

// Lazily project static exterior geometry to one height per map pixel (dm).
// Use the full tile data, not the currently visible meshes. A distant roof,
// a tree canopy or the far side of the tunnel must not disappear with LOD.
function heightMap() {
  const tops = new Uint16Array(mwid * mhei)
  function stamp(x, z, w, d, top, c = 1, s = 0) {
    if (top < grade(z, x) + 0.48 || !Number.isFinite(top)) return
    const u = mu(x),
      r = mw(z)
    const ex = (Math.abs(c) * w + Math.abs(s) * d) / S
    const ez = (Math.abs(s) * w + Math.abs(c) * d) / S
    const value = Math.ceil(top * 10)
    for (let j = Math.max(0, Math.floor(r - ez)); j <= Math.min(mhei - 1, r + ez); j++) {
      for (let i = Math.max(0, Math.floor(u - ex)); i <= Math.min(mwid - 1, u + ex); i++) {
        const a = (i + 0.5 - u) * S,
          b = (j + 0.5 - r) * S
        if (Math.abs(a * c - b * s) > w + 0.86 || Math.abs(a * s + b * c) > d + 0.86) continue
        const index = j * mwid + i
        if (tops[index] < value) tops[index] = value
      }
    }
  }
  const size = new T.Vector3(),
    center = new T.Vector3()
  const m = new T.Matrix4(),
    bounds = new T.Box3()
  for (const { mesh, near, room, coarse } of tiles3d) {
    if (room !== null || !coarse) continue
    if (!near.boundingBox) near.computeBoundingBox()
    near.boundingBox.getSize(size).multiplyScalar(0.5)
    for (let i = 0; i < coarse; i++) {
      mesh.getMatrixAt(i, m)
      const a = m.elements
      if (Math.abs(a[1]) + Math.abs(a[9]) < 0.0001) {
        const k = Math.hypot(a[0], a[2])
        if (!k) continue
        near.boundingBox.getCenter(center).applyMatrix4(m)
        stamp(
          center.x,
          center.z,
          k * size.x,
          Math.hypot(a[8], a[10]) * size.z,
          center.y + Math.abs(a[5]) * size.y,
          a[0] / k,
          -a[2] / k,
        )
      } else {
        bounds.copy(near.boundingBox).applyMatrix4(m)
        bounds.getCenter(center)
        stamp(center.x, center.z, bounds.max.x - center.x, bounds.max.z - center.z, bounds.max.y)
      }
    }
  }
  for (const b of blocks) stamp(b.x, b.z, b.w, b.d, b.h, b.c, b.s)
  for (const r of roofs) stamp(r.x, r.z, r.w, r.d, r.y + 1.1, r.c, r.s)
  return tops
}

export function airspace(roadHeight, isEntry, collision, traffic) {
  let tops
  function surface(x, z, radius = 0) {
    tops ??= heightMap()
    const u = mu(x),
      w = mw(z),
      n = radius / S
    let hit = 0
    for (let j = Math.floor(w - n); j <= w + n; j++) {
      for (let i = Math.floor(u - n); i <= u + n; i++) {
        if (radius && (i + 0.5 - u) ** 2 + (j + 0.5 - w) ** 2 > (n + 0.71) ** 2) continue
        hit = Math.max(hit, tops[j * mwid + i] || 0)
      }
    }
    return hit / 10
  }
  function probe(x, z) {
    const u = mu(x),
      w = mw(z)
    if (u < 12 || u > mwid - 12 || w < 12 || w > mhei - 12) return null
    const ground = roadHeight(x, z, true)
    const top = surface(x, z, 5.8)
    const roof = rooftop(x, z, Infinity, 2)
    if (
      roof &&
      top <= roof + 2.95 &&
      [-1, 1].every((i) => [-1, 1].every((j) => rooftop(x + i * 1.5, z + j * 1.5, roof)))
    )
      return { ground: roof, pad: true, floor: roof, roof: true }
    // The full rotor and tail must clear the surroundings,
    // and all four corners of the skids need level, walkable ground.
    let pad =
      top <= ground + 0.5 &&
      terrain(u, w) >= 46 &&
      !isEntry(x, z, 1.5) &&
      !Number.isFinite(tunnelCeiling(x, z)) &&
      !collision(x, z, 0, 1.05, 0)
    if (pad)
      for (const dx of [-1.5, 1.5])
        for (const dz of [-1.5, 1.5]) {
          if (
            terrain(mu(x + dx), mw(z + dz)) < 46 ||
            Math.abs(roadHeight(x + dx, z + dz, true) - ground) > 0.18
          )
            pad = false
        }
    return { ground, pad, floor: pad ? ground : Math.max(ground + 1.3, top + 1.05) }
  }
  // Land clear of other rotors. Keep transient traffic out of the static map.
  function busy(x, z) {
    return traffic()?.some((c) => c.heli && Math.hypot(c.x - x, c.z - z) < 11)
  }
  function approach(x, z) {
    const p = probe(x, z)
    if (p?.pad && busy(x, z)) {
      p.pad = false
      p.floor = p.ground + 4
    }
    return p
  }
  // A summon can use a nearby clear pad even when landing at the player's
  // exact position would hit an obstacle. Never cross a roof edge or wall.
  function parking(spot, roof = 0) {
    for (const radius of [0, 1.5, 3, 5, 7, 9, 12, 15, 18]) {
      const samples = radius ? Math.max(12, Math.ceil(radius * 3)) : 1
      for (let i = 0; i < samples; i++) {
        const a = spot.h + (i * Math.PI * 2) / samples
        const dx = Math.sin(a),
          dz = Math.cos(a)
        const x = spot.x + radius * dx,
          z = spot.z + radius * dz
        const pad = approach(x, z)
        if (!pad?.pad || !!roof !== !!pad.roof || (roof && Math.abs(roof - pad.ground) > 0.01)) continue
        let clear = true
        for (let r = 0.5; r < radius; r += 0.5) {
          const u = spot.x + r * dx,
            w = spot.z + r * dz
          if (roof ? !rooftop(u, w, roof) : collision(u, w, 0, 0, 0)) {
            clear = false
            break
          }
        }
        if (clear) return { x, z, h: spot.h, y: roof || undefined }
      }
    }
  }

  // Five map units per sample. Turquoise is guidance only. At touchdown we
  // re-check the full skid footprint and the other aircraft in this room.
  let overlay
  function markPads(c) {
    if (!overlay) {
      overlay = canvas(mwid / 5, mhei / 5)
      const paint = overlay.getContext('2d')
      paint.fillStyle = '#00bba3bf'
      for (let j = 0; j < overlay.height; j++)
        for (let i = 0; i < overlay.width; i++) {
          if (probe(U(i * 5 + 2.5), W(j * 5 + 2.5))?.pad) paint.fillRect(i, j, 1, 1)
        }
    }
    c.drawImage(overlay, U(0), W(0), mwid * S, mhei * S)
  }
  return { probe, surface, approach, parking, markPads }
}
