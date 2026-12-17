import { $, pi, clamp, cos, sin } from './engine.js'
import { moves } from './duel.js'

const palette = ['#63ffe3', '#ff775e']
const { min, max } = Math
function impacts(audio) {
  let noise
  return (kind, strong = false) => {
    const ac = audio()
    if (!ac || ac.state !== 'running') return
    const t = ac.currentTime
    function note(start, end, length, level, delay = 0, type = 'sine') {
      const o = ac.createOscillator(),
        gain = ac.createGain(),
        a = t + delay
      o.type = type
      o.frequency.setValueAtTime(start, a)
      o.frequency.exponentialRampToValueAtTime(end, a + length)
      gain.gain.setValueAtTime(0.0001, a)
      gain.gain.linearRampToValueAtTime(level, a + 0.006)
      gain.gain.exponentialRampToValueAtTime(0.0001, a + length)
      o.connect(gain)
      gain.connect(ac.destination)
      o.start(a)
      o.stop(a + length + 0.01)
    }
    if (kind === 'bell' || kind === 'win' || kind === 'super') {
      const notes =
        kind === 'win' ? [392, 494, 587, 784] : kind === 'super' ? [180, 365, 735] : [780, 1170]
      notes.forEach((hz, j) =>
        note(hz, hz * 0.994, 0.47, 0.071, j * (kind === 'win' ? 0.112 : 0.039), 'triangle'),
      )
      return
    }
    if (!noise) {
      noise = ac.createBuffer(1, Math.ceil(ac.sampleRate * 0.27), ac.sampleRate)
      const data = noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    const block = kind === 'block',
      air = kind === 'swing'
    const src = ac.createBufferSource(),
      filter = ac.createBiquadFilter(),
      gain = ac.createGain()
    src.buffer = noise
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(air ? 460 : block ? 3500 : 1670, t)
    filter.frequency.exponentialRampToValueAtTime(air ? 1540 : 290, t + 0.115)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(air ? 0.055 : strong ? 0.41 : 0.28, t + (air ? 0.054 : 0.006))
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.21)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(ac.destination)
    src.start(t)
    src.stop(t + 0.24)
    if (!air) note(block ? 720 : strong ? 175 : 238, block ? 640 : 39, 0.18, block ? 0.055 : 0.23)
  }
}
export function effects(audio) {
  const screen = $('ringEffects'),
    ctx = screen.getContext('2d')
  const noise = impacts(audio)
  const quiet = matchMedia('(prefers-reduced-motion: reduce)')
  const points = [[], []]
  let latest = 0,
    shock = 0,
    lastRound = 0,
    flashes = []
  function reset() {
    latest = lastRound = shock = 0
    flashes = []
    points[0] = []
    points[1] = []
    ctx.clearRect(0, 0, screen.width, screen.height)
  }
  function update(g, dt) {
    shock *= Math.exp(-dt * 22)
    if (g.stage === 'intro') lastRound = 0
    if (g.stage === 'fight' && g.round !== lastRound) {
      lastRound = g.round
      noise('bell')
    }
    for (const e of g.events) {
      if (e.id <= latest) continue
      latest = e.id
      if (g.tick - e.t > 24) continue
      const strong = moves[e.move]?.hard
      noise(e.kind, strong)
      if (!['win', 'swing'].includes(e.kind)) flashes.push({ ...e, age: 0 })
      if (!['win', 'swing', 'super'].includes(e.kind)) shock = strong ? 0.042 : 0.019
    }
    return quiet.matches ? 0 : shock
  }
  function star(x, y, r, fill, alpha) {
    ctx.fillStyle = fill
    ctx.globalAlpha = alpha
    ctx.beginPath()
    for (let j = 0; j < 24; j++) {
      const angle = (j * pi) / 12,
        k = j % 2 ? 0.22 : 0.76 + 0.24 * sin(j * 16)
      ctx.lineTo(x + k * r * cos(angle), y + k * r * sin(angle))
    }
    ctx.closePath()
    ctx.fill()
  }
  function paint(stage, g, dt) {
    const w = innerWidth,
      h = innerHeight,
      dpr = min(devicePixelRatio, 1.6),
      size = min(w / 890, h / 580)
    if (screen.width !== Math.round(w * dpr) || screen.height !== Math.round(h * dpr)) {
      screen.width = Math.round(w * dpr)
      screen.height = Math.round(h * dpr)
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    for (const [i, p] of g.players.entries()) {
      const m = moves[p.move],
        power = p.move === 'super'
      let trace = points[i]
      if (!m?.damage || p.age > m.at + (power ? 34 : 9) || quiet.matches) {
        points[i] = []
        continue
      }
      const leg =
        ['high', 'low', 'sweep', 'kick', 'airKick', 'spin'].includes(p.move) || (power && p.age > 26)
      const first =
        ['jab', 'kick', 'low', 'airKick', 'airPunch'].includes(p.move) || (power && p.age < 16)
      if (trace.at(-1)?.name !== p.move || trace.at(-1)?.age > p.age) trace = points[i] = []
      if (trace.at(-1)?.age !== p.age)
        trace.push({ pos: stage.tip(i, leg, first), age: p.age, name: p.move })
      if (trace.length > 7) trace.shift()
      ctx.save()
      ctx.lineCap = 'round'
      ctx.globalCompositeOperation = 'lighter'
      for (let j = 1; j < trace.length; j++) {
        const a = trace[j - 1].pos,
          b = trace[j].pos
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) > h * 0.33) continue
        ctx.beginPath()
        ctx.moveTo(...a)
        ctx.lineTo(...b)
        ctx.globalAlpha = 0.12 + (j / trace.length) * 0.36
        ctx.lineWidth = ((power ? 30 : 18) * size * j) / trace.length
        ctx.strokeStyle = power ? '#ffc749' : palette[i]
        ctx.stroke()
        ctx.lineWidth = 3 * size
        ctx.strokeStyle = '#fff9bd'
        ctx.stroke()
      }
      ctx.restore()
    }
    flashes = flashes.filter((e) => e.age < 0.76)
    for (const e of flashes) {
      const t = e.age
      e.age += min(0.1, dt)
      const color = palette[e.i]
      ctx.save()
      if (e.kind === 'super') {
        if (!quiet.matches) {
          ctx.globalAlpha = 0.29 * max(0, 1 - t / 0.32)
          ctx.fillStyle = '#1c1237'
          ctx.fillRect(0, 0, w, h)
          const p = g.players[e.i],
            [x, y] = stage.spot(p.x, 1.26)
          ctx.strokeStyle = '#ffde8a'
          ctx.lineWidth = 4
          ctx.beginPath()
          ctx.arc(x, y, 320 * t * size, 0, 2 * pi)
          ctx.stroke()
        }
      } else if (t < 0.37) {
        const [x, y] = stage.spot(e.x, e.y),
          r = (moves[e.move].hard ? 94 : 64) * size
        ctx.translate(x, y)
        ctx.globalCompositeOperation = 'lighter'
        const v = t / 0.37,
          alpha = 1 - v
        if (e.kind === 'block') {
          ctx.lineWidth = 7 * size
          ctx.strokeStyle = '#80dfff'
          ctx.globalAlpha = alpha
          ctx.scale(0.54, 1)
          ctx.beginPath()
          ctx.arc(0, 0, r * (0.5 + v), 0, 2 * pi)
          ctx.stroke()
        } else if (!quiet.matches) {
          star(0, 0, r * (1 + v), color, alpha * 0.83)
          star(0, 0, r * 0.63, '#ffe4a7', alpha)
          for (let j = 0; j < 14; j++) {
            const a = (pi * j) / 7 + e.id,
              dist = r * (0.31 + v * (0.84 + 0.31 * cos(j * 84)))
            ctx.globalAlpha = alpha
            ctx.beginPath()
            ctx.moveTo(dist * cos(a), dist * sin(a))
            ctx.lineTo((dist + r * 0.37) * cos(a), (dist + r * 0.37) * sin(a))
            ctx.strokeStyle = j % 2 ? '#ffd990' : color
            ctx.lineWidth = 3 * size
            ctx.stroke()
          }
        } else star(0, 0, r * 0.52, '#ffe4a7', alpha)
      }
      ctx.restore()
    }
    for (let i = 0; i < 2; i++) {
      const e = flashes.findLast((o) => o.i === i)
      if (!e) continue
      const msg =
        e.kind === 'crack'
          ? '破防'
          : e.kind === 'super'
            ? '赤霞三叠'
            : e.kind === 'counter'
              ? '破招'
              : e.kind === 'throw'
                ? '近身摔'
                : e.kind === 'block'
                  ? '格挡'
                  : e.combo > 1
                    ? e.combo + ' 连击'
                    : moves[e.move]?.name
      const scale = max(0.57, size)
      ctx.save()
      ctx.textAlign = i === 0 ? 'left' : 'right'
      ctx.globalAlpha = clamp((0.76 - e.age) * 6, 0, 1)
      ctx.translate(i === 0 ? w * 0.051 : w * 0.949, h * (w < h ? 0.32 : 0.309))
      ctx.transform(1, 0, -0.14, 1, 0, 0)
      ctx.font = '1000 ' + (e.combo > 1 ? 39 : 29) * scale + 'px sans-serif'
      ctx.lineWidth = 7 * scale
      ctx.strokeStyle = '#141c32'
      ctx.lineJoin = 'round'
      ctx.strokeText(msg, 0, 0)
      ctx.fillStyle = e.combo > 1 ? '#ffda71' : palette[i]
      ctx.fillText(msg, 0, 0)
      if (e.damage) {
        ctx.font = '900 ' + 17 * scale + 'px sans-serif'
        ctx.strokeText('−' + e.damage + ' HP', 0, 24 * scale)
        ctx.fillStyle = '#fff2d4'
        ctx.fillText('−' + e.damage + ' HP', 0, 24 * scale)
      }
      ctx.restore()
    }
  }
  return { reset, update, paint }
}
