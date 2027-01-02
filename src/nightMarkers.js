const distance = (p, x, z) => Math.hypot(p.x - x, p.z - z)
export function markNight(c, s, full, targets, x, z) {
  c.save()
  for (const p of targets) {
    const k = full ? 1 : Math.min(1, 104 / Math.max(1, distance(p, x, z)))
    const a = x + k * (p.x - x),
      b = z + k * (p.z - z)
    c.fillStyle = p.i === 4 ? '#85ffba' : '#ffd085'
    c.strokeStyle = '#211221'
    c.lineWidth = 3 / s
    // Anchor the diamond itself to the device, regardless of label width.
    const r = 11 / s
    c.beginPath()
    c.moveTo(a, b - r)
    c.lineTo(a + r, b)
    c.lineTo(a, b + r)
    c.lineTo(a - r, b)
    c.closePath()
    c.fill()
    c.stroke()
    if (full) {
      c.font = 'bold ' + 24 / s + 'px sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.strokeText(p.name, a, b - 30 / s)
      c.fillText(p.name, a, b - 30 / s)
    }
  }
  c.restore()
}

export function moveSignal(signal, ground, p, x, z, clock, back, green) {
  signal.position.set(p.x, ground.floorAt(p.x, p.z, p.level) + 1.5 + 0.18 * Math.sin(clock * 3), p.z)
  const boarding = p.i === 4 ? Math.max(0, 1 - distance(p, x, z) / 14) : 0
  signal.scale.setScalar(1 - boarding * 0.76)
  const busStop = p.i === 4 && !back
  signal.position.y += busStop ? 2.55 : boarding * 1.15
  signal.rotation.y = clock * 2
  signal.material.color.setHex(green ? 0x8dffdd : 0xffc276)
}
