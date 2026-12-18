// One coordinate system for the table, shot preview, CPU player and Worker.
// Ball indices are their numbers (0 = cue); a pocketed ball is null.
export const length = 1000,
  width = 500,
  radius = 11.25,
  hz = 320
const D = 2 * radius,
  R = radius,
  L = length,
  W = width
export const pockets = [
  [0, 0],
  [L / 2, 0],
  [L, 0],
  [0, W],
  [L / 2, W],
  [L, W],
]
const palette = ['#ffbb18', '#1c57d4', '#e52e31', '#8441bd', '#f47817', '#158445', '#961e37']
export const colors = ['#fffdf3', ...palette, '#101621', ...palette]
const { sqrt, cos, sin, abs, min, max, hypot } = Math

export function rack(turn = 0) {
  const balls = [{ x: 250, y: 250 }]
  const order = [1, 10, 3, 6, 8, 13, 15, 4, 11, 2, 7, 9, 5, 14, 12]
  const gap = D + 0.28
  for (let row = 0; row < 5; row++)
    for (let i = 0; i <= row; i++)
      balls[order.shift()] = { x: 750 + (row * gap * sqrt(3)) / 2, y: 250 + (i - row / 2) * gap }
  return {
    balls,
    turn,
    shots: 0,
    solids: -1,
    hand: false,
    winner: -1,
    note: '开球 · 暂不分色',
    sunk: [],
  }
}

export function targets(g, seat = g.turn) {
  const open = g.solids < 0
  const group = []
  for (let n = 1; n <= 15; n++) {
    if (n === 8 || !g.balls[n]) continue
    if (open || (seat === g.solids ? n < 8 : n > 8)) group.push(n)
  }
  return group.length ? group : [8]
}

// The jaw is wider at corners. Test the point at the cushion before
// reflecting, so a slow ball along the rail can drop into a side pocket too.
export function mouth(x, y) {
  const a = min(x, L - x),
    b = min(y, W - y)
  return (min(a, b) <= R + 0.01 && max(a, b) < 28) || (b <= R + 0.01 && abs(x - L / 2) < 21.5)
}
export function canPlace(balls, p) {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return false
  const { x, y } = p
  return (
    x >= R &&
    x <= L - R &&
    y >= R &&
    y <= W - R &&
    !mouth(x, y) &&
    balls.every((b, n) => !n || !b || (b.x - x) ** 2 + (b.y - y) ** 2 >= D * D - 1e-6)
  )
}
function spot(balls, x) {
  for (let i = 0; i < 32; i++) {
    const p = { x: (x + i * (D + 1)) % 960, y: 250 }
    if (canPlace(balls, p) && (!balls[0] || hypot(balls[0].x - p.x, balls[0].y - p.y) > D)) return p
  }
}

// Validate before running physics or changing a seat. A free ball may be
// repositioned until the stroke; there is no authoritative "move ball" packet.
export function strike(g, input) {
  if (!input || g.winner !== -1) return
  const { angle, power, spin, cue } = input
  if (
    ![angle, power, spin].every(Number.isFinite) ||
    abs(angle) > 2 * Math.PI ||
    power < 0.08 ||
    power > 1 ||
    abs(spin) > 1 ||
    (g.hand ? !canPlace(g.balls, cue) : cue != null)
  )
    return
  const balls = g.balls.map((b) => b && { x: b.x, y: b.y, vx: 0, vy: 0 })
  const start = g.hand ? cue : g.balls[0]
  // Only the break uses a power stroke; regular shots keep finer control.
  const speed = power * (g.shots ? 1500 : 3000)
  balls[0] = { x: start.x, y: start.y, vx: cos(angle) * speed, vy: sin(angle) * speed }
  return { balls, spin, steps: 0, first: 0, rail: false, sunk: [], done: false }
}

function collide(s, i, j, sound) {
  const a = s.balls[i],
    b = s.balls[j]
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d2 = dx * dx + dy * dy
  if (d2 > D * D || !d2) return
  // Recover the normal at impact, before the tick's overlap. Using the
  // penetrated centres here would change thin cuts with shot strength.
  const u = a.vx - b.vx,
    v = a.vy - b.vy,
    speed2 = u * u + v * v,
    closing = u * dx + v * dy
  const back =
    closing > 0 ? min(1 / hz, (sqrt(closing * closing + speed2 * (D * D - d2)) - closing) / speed2) : 0
  const hx = dx + u * back,
    hy = dy + v * back
  const d = sqrt(d2),
    len = sqrt(hx * hx + hy * hy),
    nx = hx / len,
    ny = hy / len
  const overlap = (D - d) * 0.5
  a.x -= nx * overlap
  a.y -= ny * overlap
  b.x += nx * overlap
  b.y += ny * overlap
  const impulse = ((a.vx - b.vx) * nx + (a.vy - b.vy) * ny) * 0.983
  if (impulse <= 0) return
  b.vx += impulse * nx
  b.vy += impulse * ny
  a.vx -= impulse * nx
  a.vy -= impulse * ny
  if (i === 0 && !s.first) {
    s.first = j
    // Residual top/back roll affects only the cue's first impact.
    const roll = s.spin * impulse * 0.34 * max(0, 1 - s.steps / (1.8 * hz))
    a.vx += nx * roll
    a.vy += ny * roll
  }
  if (impulse > 42) sound?.('ball', impulse)
}

function cushion(s, i, b, sound) {
  if (mouth(b.x, b.y)) {
    s.sunk.push(i)
    s.balls[i] = null
    sound?.('pocket', 420, i, b)
    return
  }
  const wallX = (b.x <= R && b.vx < 0) || (b.x >= L - R && b.vx > 0)
  const wallY = (b.y <= R && b.vy < 0) || (b.y >= W - R && b.vy > 0)
  b.x = max(R, min(L - R, b.x))
  b.y = max(R, min(W - R, b.y))
  if (!wallX && !wallY) return
  if (s.first) s.rail = true
  sound?.('rail', abs(wallX ? b.vx : b.vy))
  if (wallX) b.vx *= -0.79
  if (wallY) b.vy *= -0.79
}

// At maximum speed the cue travels < 1 radius per tick. Both the animation
// and the authoritative settlement use these same steps, never wall-clock dt.
export function tick(s, sound) {
  if (s.done) return
  const bs = s.balls
  let moving = false
  for (let i = 0; i < bs.length; i++) {
    const b = bs[i]
    if (!b || (!b.vx && !b.vy)) continue
    b.x += b.vx / hz
    b.y += b.vy / hz
    const v = sqrt(b.vx * b.vx + b.vy * b.vy)
    const drag = max(0, 1 - (183 / v + 0.23) / hz)
    b.vx *= drag
    b.vy *= drag
    if (drag) moving = true
  }
  for (let i = 0; i < bs.length; i++) {
    const a = bs[i]
    if (!a) continue
    for (let j = i + 1; j < bs.length; j++) {
      const b = bs[j]
      if (b && abs(a.x - b.x) <= D && abs(a.y - b.y) <= D) collide(s, i, j, sound)
    }
    if (a.x <= R + 0.01 || a.x >= L - R - 0.01 || a.y <= R + 0.01 || a.y >= W - R - 0.01)
      cushion(s, i, a, sound)
  }
  s.steps++
  s.done = !moving || s.steps >= hz * 8
}

// Casual eight-ball: the break leaves the table open. No called pockets.
// Judge against the pre-shot group, so sinking one's last ball and the
// eight on the same stroke cannot be mistaken for a legal finish.
export function settle(g, s) {
  const balls = s.balls.map((b) => b && { x: b.x, y: b.y })
  const { first, sunk, rail } = s
  const next = { ...g, balls, sunk, shots: g.shots + 1 }
  const goal = targets(g)
  const foul = !balls[0]
    ? '白球落袋'
    : !first
      ? '未碰到球'
      : !goal.includes(first)
        ? '先碰错球'
        : !rail && !sunk.length
          ? '碰球后未碰库'
          : ''
  const black = !balls[8]
  if (black && g.shots > 0) {
    const win = !foul && goal[0] === 8
    next.winner = win ? g.turn : 1 - g.turn
    next.note = win ? '黑八落袋' : foul ? foul + ' · 黑八落袋' : '提前打进黑八'
    next.hand = false
    return next
  }
  if (black) balls[8] = spot(balls, 750)
  if (!balls[0]) balls[0] = spot(balls, 250)
  const object = sunk.find((n) => n !== 0 && n !== 8)
  if (!foul && object && g.shots && g.solids === -1) next.solids = object < 8 ? g.turn : 1 - g.turn
  const keep = !foul && (sunk.some((n) => goal.includes(n)) || black)
  next.turn = keep ? g.turn : 1 - g.turn
  next.hand = !!foul
  next.note =
    (black ? '开球黑八重置 · ' : '') +
    (foul
      ? foul + ' · 自由球'
      : keep
        ? g.solids !== next.solids
          ? '已分色 · 继续击球'
          : '继续击球'
        : '换手')
  return next
}
