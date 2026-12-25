import * as T from 'three'
const tau = Math.PI * 2
const smooth = T.MathUtils.smoothstep
export function walkingPhase(distance, index) {
  return distance / [1.12, 1.17, 1.14, 1.16][index % 4] + index * 0.21
}
export function dormDistance(t, j) {
  return j === 2
    ? 1.32 * smooth(t, 0, 3.7) + 1.9 * smooth(t, 7.85, 10.9)
    : (2.8 + j * 0.47) * smooth(t, j * 0.65, 4.8 + j)
}
export const retreatDistance = (t) => 2.45 * smooth(t, 30.1, 33.8)
export const escapeDistance = (seconds) => 3.35 * seconds * smooth(seconds, 0, 0.85)
export const runPhase = (distance, index) => distance * 3.15 + index
// Advance by measured travel. During stance, ankle displacement cancels
// root motion. A cubic swing joins both planted segments at matching speed.
export function stroll(a, distance, index) {
  const stride = [1.12, 1.17, 1.14, 1.16][index % 4]
  const phase = walkingPhase(distance, index)
  const hip = 0.848 - 0.023 * Math.cos(phase * 2 * tau)
  a.hips.position.y = hip
  a.body.rotation.set(0.018, 0.06 * Math.cos(tau * phase), 0.022 * Math.sin(tau * phase))
  a.sides.forEach(({ leg, knee, shoe, arm, fore }, side) => {
    const f = (phase + side * 0.5) % 1
    const u = Math.max(0, (f - 0.53) / 0.47)
    const z = stride * (0.265 - f + u * u * (3 - 2 * u))
    const h = hip - 0.086 - 0.087 * Math.sin(Math.PI * u) ** 2
    const l1 = -knee.position.y,
      l2 = -shoe.position.y
    const bend = Math.acos(T.MathUtils.clamp((h * h + z * z - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1))
    const angle = -Math.atan2(z, h) - Math.atan2(l2 * Math.sin(bend), l1 + l2 * Math.cos(bend))
    leg.rotation.x = angle
    knee.rotation.x = bend
    shoe.rotation.x = -angle - bend + 0.26 * Math.sin(tau * u)
    arm.rotation.set(0.1 + 0.23 * Math.cos(tau * f), 0, side ? 0.085 : -0.085)
    fore.rotation.x = -0.21 + 0.045 * Math.cos(tau * f)
  })
}
export function lanterns(scene, walkers) {
  const group = new T.Group()
  scene.add(group)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d'),
    fade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [r, a] of [
    [0, 1],
    [0.2, 0.63],
    [0.53, 0.17],
    [1, 0],
  ])
    fade.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  g.fillStyle = fade
  g.fillRect(0, 0, 128, 128)
  const map = new T.CanvasTexture(canvas)
  function pool(x, z, size, color, opacity, y) {
    const o = new T.Mesh(
      new T.PlaneGeometry(size, size),
      new T.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, opacity }),
    )
    o.rotation.x = -Math.PI / 2
    o.position.set(x, y, z)
    group.add(o)
    return o
  }
  for (let z = 10; z >= -62; z -= 8)
    for (const s of [-1, 1]) {
      const halo = new T.Sprite(
        new T.SpriteMaterial({
          map,
          color: 0xffab42,
          transparent: true,
          opacity: 0.68,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
      halo.position.set(3.57 * s, 4, z + 0.21)
      halo.scale.setScalar(3.1)
      group.add(halo)
      pool(3.15 * s, z, 10, 0xff9c3f, 0.42, 0.01)
      if (z >= -14 && z <= 2) {
        const l = new T.PointLight(0xffad54, 29, 8)
        l.position.set(3.19 * s, 3.78, z)
        group.add(l)
      }
    }
  const shadows = walkers.map(() => pool(0, 0, 1.35, 0x02010a, 0.86, 0.014))
  return (warm, walk) => {
    group.visible = warm
    shadows.forEach((o, i) => {
      o.visible = walk
      o.position.z = walkers[i].p.position.z
      o.position.x = walkers[i].p.position.x
      o.scale.z = 0.66
    })
  }
}
