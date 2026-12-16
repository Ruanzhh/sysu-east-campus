import { abs, min, max, hypot, S, U, W, mu, mw, trees, blocks } from './engine.js'
import { onBridge } from './bridge.js'
import { tunnelLocal } from './tunnel.js'
import { poi } from './destinations.js'
import { terrain, mwid, mhei } from './terrain.js'

export function createNavigator() {
  // One shared walkability mask. Cost strongly favors roads over terrain.
  const stride = 2,
    cols = mwid / stride,
    rows = mhei / stride,
    N = cols * rows,
    grid = new Uint8Array(N),
    crossing = new Int8Array(N),
    parent = new Int32Array(N),
    cost = new Int32Array(N)
  const gx = (i) => U((i % cols) * stride),
    gz = (i) => W(Math.floor(i / cols) * stride),
    cell = (X, Z) => Math.round(mu(X) / stride) + cols * Math.round(mw(Z) / stride)
  for (let i = 0; i < N; i++) {
    let a = terrain((i % cols) * stride, Math.floor(i / cols) * stride)
    grid[i] = a < 46 ? 0 : a >= 248 ? 1 : a > 160 ? 2 : 8
    if (!grid[i]) continue
    const u = (i % cols) * stride,
      w = Math.floor(i / cols) * stride
    if (w > 870 && w < 904 && u > 610 && u < 676) crossing[i] = 2
    if (onBridge(gx(i), gz(i), 1.73)) crossing[i] = 3
    if (w > 899 && w < 1178 && u > 372 && u < 510) {
      const [s, q] = tunnelLocal(gx(i), gz(i))
      if (s > -178 && s < 154 && abs(q) < 8.6) {
        crossing[i] = q < 0 ? -1 : 1
        if (abs(q) > 5.2) grid[i] = 3
      }
    }
  }
  function stamp(x, z, r, test) {
    let center = cell(x, z),
      R = Math.ceil(r / (S * stride)) + 1
    for (let j = -R; j <= R; j++)
      for (let k = -R; k <= R; k++) {
        let i = center + j * cols + k
        if (grid[i] && test(gx(i) - x, gz(i) - z)) grid[i] = 0
      }
  }
  for (let o of blocks)
    stamp(
      o.x,
      o.z,
      hypot(o.w, o.d) + 2,
      (x, z) => abs(x * o.c - z * o.s) < o.w + 1.65 && abs(x * o.s + z * o.c) < o.d + 1.65,
    )
  for (let o of trees) stamp(o.x, o.z, 2, (x, z) => x * x + z * z < 3.9)
  let cached = null,
    lastUnderpass = false,
    lastRiding = false,
    prevPath = [],
    oldX,
    oldZ
  // A bike must stay off the stepped footbridge, even when cutting
  // corners in the route simplifier. Walkers can use both crossings.
  const open = (i) => grid[i] && !(lastRiding && crossing[i] === 3)
  function closeCell(p, ready) {
    let i = cell(p.x, p.z),
      best = 1e7,
      ans
    for (let r = 0; r < 12; r++) {
      for (let j = -r; j <= r; j++)
        for (let k = -r; k <= r; k++) {
          if (max(abs(j), abs(k)) !== r) continue
          let a = i + j * cols + k
          if (!open(a) || (ready && parent[a] === -1)) continue
          let D = (gx(a) - p.x) ** 2 + (gz(a) - p.z) ** 2
          if (D < best) {
            best = D
            ans = a
          }
        }
      if (ans !== undefined) return ans
    }
  }
  function solve(aim, underpass, riding) {
    lastRiding = riding
    lastUnderpass = underpass
    cached = aim
    const end = closeCell(aim, false)
    parent.fill(-1)
    cost.fill(1e8)
    parent[end] = end
    cost[end] = 0
    const buckets = Array.from({ length: 128 }, () => [])
    buckets[0].push(end)
    let active = 1,
      d = 0
    const dirs = [1, -1, cols, -cols, 1 + cols, 1 - cols, -1 + cols, -1 - cols]
    while (active) {
      let q = buckets[d % 128]
      if (!q.length) {
        d++
        continue
      }
      let i = q.pop()
      active--
      if (cost[i] !== d) continue
      for (let m = 0; m < 8; m++) {
        let k = i + dirs[m]
        if (!open(k)) continue
        // This search works backwards. Prefer the right-hand bore in each
        // direction. A delivery rider should follow the tunnel signs instead
        // of the shortcut over the footbridge.
        const side = crossing[k]
        let move = grid[k]
        if (side === 2 && underpass) move = 16
        else if ((side === 1 && k < i) || (side === -1 && k > i)) move += 3
        const D = d + move * (m >= 4 ? 7 : 5)
        if (D >= cost[k]) continue
        if (m >= 4 && (!open(i + (m < 6 ? 1 : -1)) || !open(i + (m % 2 ? -cols : cols)))) continue
        parent[k] = i
        cost[k] = D
        buckets[D % 128].push(k)
        active++
      }
    }
  }
  function pathToGoal(x, z, aim, underpass = false, riding = true) {
    if (aim === poi[0] && abs(x) < 25 && z < -23 && z > -162) return [aim]
    if (!aim) return []
    if (
      cached === aim &&
      lastRiding === riding &&
      lastUnderpass === underpass &&
      hypot(x - oldX, z - oldZ) < 1.12
    )
      return prevPath
    if (cached !== aim || lastRiding !== riding || lastUnderpass !== underpass)
      solve(aim, underpass, riding)
    oldX = x
    oldZ = z
    let curr = closeCell({ x, z }, true),
      out = []
    while (curr !== undefined && parent[curr] !== curr && out.length < 3000) {
      curr = parent[curr]
      out.push({ x: gx(curr), z: gz(curr) })
    }
    out.push(aim)
    let way = [],
      a = { x, z },
      start = 0
    while (start < out.length) {
      let k = min(start + 35, out.length - 1)
      for (; k > start; k--) {
        let b = out[k],
          dx = b.x - a.x,
          dz = b.z - a.z,
          n = Math.ceil(hypot(dx, dz) / 0.82),
          ok = true
        for (let i = 1; i < n; i++) {
          let p = cell(a.x + (dx * i) / n, a.z + (dz * i) / n)
          if (!open(p) || (grid[p] > 2 && k > start + 2)) {
            ok = false
            break
          }
        }
        if (ok) break
      }
      a = out[k]
      way.push(a)
      start = k + 1
    }
    return (prevPath = way)
  }
  return pathToGoal
}
