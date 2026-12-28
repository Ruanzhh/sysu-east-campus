// No letters are rasterized. The same 25 × 10 field covers every speaker label.
// A CSS background survives the replay exporter's DOM cloning and leaves textContent intact.
const reduced = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const noise = n => {
  const v = Math.sin(107.13 * n + 1.2) * 43758.54
  return v - Math.floor(v)
}
const cells = Array.from({length:250}, (_, i) => {
  const x = i % 25, y = Math.floor(i / 25)
  const u = (x + .5) * 38 / 25 - .5, v = (y + .5) * 1.5 - .5
  const r = noise(i), phase = noise(i + 620)
  const rim = Math.min(u - 2, 35 - u, 4.9 - Math.abs(v - 7 + .04 * (u - 18))) + 2.8 * (phase - .5)
  return {x, y, r, phase, rim, red:115 + 86 * noise(i + 1250)}
})
let canvas
export function sign(line, ms, side = 0) {
  let mark = line.firstElementChild
  if (!mark?.classList.contains('redInk')) {
    mark = document.createElement('i')
    mark.className = 'redInk'
    mark.setAttribute('aria-hidden', 'true')
    line.prepend(mark)
  }
  const strength = reduced() ? 0 : side >= 4 ? .19 : side >= 2 ? .55 : 1
  const frame = strength ? Math.floor(ms / 85) : 0
  if (mark.frame === frame && mark.strength === strength) return
  mark.frame = frame
  mark.strength = strength
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.width = 25
    canvas.height = 10
  }
  const g = canvas.getContext('2d'), t = frame * .085
  const slip = strength > .3 && t % 5.7 > 3.24 && t % 5.7 < 3.4
  g.clearRect(0, 0, 25, 10)
  for (const {x,y,r,phase,rim,red} of cells) {
    const wave = strength * Math.sin(t * (1.7 + phase * 2.9) + r * 19)
    const grain = rim + .9 * wave
    if (grain < 0 && (grain < -2.1 || r < .8)) continue
    g.fillStyle = 'rgba(' + Math.round(red + 18 * wave) + ',39,42,' + (grain < 0 ? .58 : .65 + .28 * r) + ')'
    g.fillRect(x + (slip && (y === 4 || y === 5) ? 1 : 0), y, 1, 1)
  }
  mark.style.setProperty('--ink-mask', 'url(' + canvas.toDataURL() + ')')
}

export function showLine(node, text, kind, age, duration, ms, side) {
  const alert = kind === 'alert'
  if (node.dataset.kind !== kind || node.textContent !== text) {
    node.dataset.kind = kind
    const body = document.createElement('span')
    body.textContent = text
    node.replaceChildren(body)
    if (alert) {
      const [first, ...rest] = text.split('\n')
      body.textContent = first
      const action = document.createElement('span')
      for (const word of rest.join(' ').split(/(关掉手电|站着别动|别跑|盯住她|快跑|往后退|慢下来)/)) {
        if (!word) continue
        const part = document.createElement(word.includes('…') || word.includes('“') || word.includes('”') ? 'span' : 'b')
        part.textContent = word
        action.append(part)
      }
      node.append('\n', action)
    }
  }
  sign(node, ms, side)
  node.hidden = false
  node.style.opacity = alert ? 1 : Math.min(1, (duration - age) / 900, age / 550)
  if (!alert) node.lastElementChild.style.opacity = reduced() ? 1 : Math.max(0, Math.min(1, (age - 200) / 360))
}
