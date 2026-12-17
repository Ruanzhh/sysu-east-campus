import { clamp, lerp, pi, sin, cos } from './engine.js'
import { moves } from './duel.js'

const ease = (t) => {
  t = clamp(t, 0, 1)
  return t * t * (3 - 2 * t)
}
const pulse = (t, from, peak, hold, end) =>
  ease((t - from) / (peak - from)) * (1 - ease((t - hold) / (end - hold)))

// Solve a thigh and shin in the sagittal plane. The bend points forward.
// Shuffling, a chambered kick and its extension use the same segment lengths.
function plant(side, height, foot, spread, fold, fall) {
  const { leg, knee, shoe } = side
  const h = height - foot[1],
    d = foot[0],
    length = clamp(Math.hypot(h, d), 0.06, 0.8069)
  let a =
    Math.atan2(-d, h) -
    Math.acos(clamp((0.417 ** 2 + length ** 2 - 0.39 ** 2) / (0.834 * length), -1, 1))
  let b = Math.acos(clamp((length ** 2 - 0.417 ** 2 - 0.39 ** 2) / (0.834 * 0.39), -1, 1))
  a = lerp(lerp(a, -1.76, fold), -0.16, fall)
  b = lerp(lerp(b, 2.4, fold), 0.34, fall)
  leg.rotation.set(a, 0, spread, 'ZXY')
  knee.rotation.set(b, 0, 0)
  shoe.rotation.set(lerp(foot[2] - a - b, 0.25, Math.max(fall, fold)), 0, 0)
}
export function poseDuel(r, p, g, index) {
  r.p.position.set(p.x, p.y, 0)
  r.p.rotation.set(0, p.face * pi * 0.5, 0)
  poseBones(r, p, g, index)
}

// Roaming supplies its own ground height and world heading. Only reuse the
// bone animation, lining up the contact frame with movement and hit checks.
export function poseStreet(r, action, time, contact) {
  const { move, progress } = action
  const m = moves[move]
  const age = !m
    ? 0
    : move === 'roll'
      ? progress * m.total
      : progress < contact
        ? (m.at * progress) / contact
        : m.at + ((m.total - m.at) * (progress - contact)) / (1 - contact)
  r.body.position.y = 0
  poseBones(
    r,
    {
      move,
      age,
      face: 1,
      y: 0,
      walk: 0,
      step: 0,
      rollDir: 1,
      blocking: action.kind === 'block',
      crouch: move === 'sweep',
    },
    { tick: time * 60 },
    0,
  )
}

function poseBones(r, p, g, index) {
  const { move, age, face } = p,
    m = moves[move]
  const beat = g.tick * 0.102 + index * 1.7,
    swing = sin(beat)
  const walking = p.walk ? 1 : 0
  const end = g.stage === 'break' || g.stage === 'end'
  const victory = end && g.winner === index ? ease((103 - g.wait - 15) / 30) : 0
  const grounded = end && g.winner === 1 - index
  const down = p.reaction === 'fall' || grounded
  const fall = down ? (grounded ? ease((103 - g.wait) / 17) : pulse(49 - p.stun, -1, 14, 34, 49)) : 0
  const roll = move === 'roll' ? Math.min(1, age / m.total) : 0
  const fold = sin(roll * pi)
  const air = clamp(p.y * 2.2, 0, 1)
  const squat = p.crouch || (move === 'upper' && age < 5) ? 0.31 : p.reaction === 'land' ? 0.14 : 0
  const hurt = p.reaction === 'hurt' ? Math.min(1, p.stun / 10) : 0
  const broken = p.reaction === 'break' ? Math.min(1, p.stun / 16) : 0
  const guard = p.reaction === 'block' ? 1 : p.blocking ? 0.7 : 0
  const quick = move === 'dash' ? sin((pi * age) / m.total) : 0
  let waist =
    0.79 + 0.016 * swing - squat + 0.018 * walking * cos(2 * p.step) - 0.075 * quick - 0.05 * guard
  let lean =
    0.115 +
    0.018 * swing +
    0.07 * walking * p.walk * face +
    0.36 * quick +
    squat * 0.53 -
    0.41 * hurt -
    0.28 * guard -
    0.18 * broken
  let offset = 0.022 * swing,
    twist = 0.32,
    pitch = 0,
    spin = 0
  const front = [
    0.318 + 0.113 * sin(p.step) * walking,
    0.088 + walking * 0.09 * Math.max(0, cos(p.step)),
    0,
  ]
  const rear = [
    -0.302 - 0.113 * sin(p.step) * walking,
    0.088 + walking * 0.09 * Math.max(0, -cos(p.step)),
    0,
  ]
  const lead = [-1.09 + swing * 0.056, -1.74, -0.21],
    back = [-0.52 + swing * 0.04, -2.16, 0.22]
  const mix = (a, b, f) => {
    for (let j = 0; j < 3; j++) a[j] = lerp(a[j], b[j], f)
  }
  if (air) {
    mix(front, [0.26, 0.63, 0.57], air)
    mix(rear, [-0.23, 0.31, 0.51], air)
    lean -= 0.18 * air
  }
  if (guard) {
    mix(lead, [-1.17, -2.1, -0.09], guard)
    mix(back, [-0.93, -2.26, 0.07], guard)
    twist *= 1 - guard
  }
  if (m?.damage) {
    let at = m.at,
      style = move
    if (move === 'super') {
      const n = age < 16 ? 0 : age < 27 ? 1 : 2
      style = ['jab', 'cross', 'high'][n]
      at = m.hits[n]
    }
    const punch =
      style === 'jab' ||
      style === 'cross' ||
      style === 'heavy' ||
      style === 'rush' ||
      style === 'throw' ||
      style === 'upper' ||
      style === 'airPunch'
    const impact = pulse(
      age,
      at - (m.hard ? 6 : 4),
      at,
      at + (m.active > 6 ? 8 : 3),
      at + (m.active > 6 ? 14 : 10),
    )
    const wind = pulse(age, Math.max(-1, at - 16), at - 4, at - 3, at + 1)
    if (punch) {
      const left = style === 'jab' || style === 'airPunch'
      const arm = left ? lead : back,
        other = left ? back : lead
      mix(arm, [-0.03, -1.65, left ? -0.4 : 0.45], wind)
      if (style === 'upper') {
        mix(arm, [-2.35, -0.57, 0.08], impact)
        waist += impact * 0.072
        lean -= 0.29 * impact
      } else if (style === 'rush') {
        mix(arm, [-1.96, -1.78, 0.02], impact)
        lean += 0.47 * impact
      } else {
        mix(arm, [style === 'airPunch' ? -0.99 : -1.86, -0.1, 0], impact)
        lean += (m.hard ? 0.32 : 0.16) * impact
      }
      mix(other, style === 'throw' ? [-1.66, -0.34, 0.05] : [-0.32, -1.91, -0.16], impact)
      twist = lerp(twist, (left ? 1 : -1) * 0.76, impact)
      twist += (left ? -1 : 1) * 0.47 * wind
      offset += impact * (m.hard ? 0.18 : 0.12) - wind * 0.12
      if (style === 'throw') {
        lean += 0.15 * impact
        twist += 0.86 * impact
      }
      pitch -= impact * 0.12
    } else {
      const isFront = style === 'kick' || style === 'low' || style === 'airKick'
      const leg = isFront ? front : rear
      const sweep = style === 'sweep',
        low = style === 'low'
      const chamber = pulse(age, Math.max(-1, at - 13), at - 5, at - 3, at + 2)
      mix(leg, [0.19, waist - 0.05, 0.7], chamber)
      const dy =
        style === 'airKick' ? -0.45 : low ? -0.19 : sweep ? -0.29 : style === 'kick' ? 0.17 : 0.47
      mix(leg, [Math.sqrt(0.81 ** 2 - dy * dy), waist + dy, 1.08 + dy], impact)
      if (!isFront) {
        mix(front, [0.02, 0.088, 0], Math.max(impact, chamber))
        if (style === 'spin' || (move === 'super' && style === 'high')) {
          spin = pi * 2 * ease((age - at + 12) / 12)
        }
      }
      lean -= impact * (sweep ? 0.95 : 0.67)
      offset += impact * 0.205
      twist -= impact * 0.66
      mix(lead, [-0.24, -1.52, -1.17], impact)
      mix(back, [0.85, -0.93, 1.25], impact)
      pitch += 0.29 * impact
    }
  }
  if (hurt || broken || fall) {
    const k = Math.max(hurt, broken, fall)
    mix(lead, [0.51, -0.68, -0.91], k)
    mix(back, [0.41, -0.78, 0.84], k)
    offset -= 0.128 * k
    pitch = -0.32 * k
  }
  if (victory) {
    mix(lead, [-2.71, -0.28, -0.22], victory)
    mix(back, [0.1, -1.25, 0.52], victory)
    lean -= 0.21 * victory
    twist -= 0.85 * victory
  }
  const turn = (s) => face * s
  const h = lerp(lerp(waist, 0.594, fold), 0.21, fall)
  r.hips.position.set(0, h, offset)
  r.hips.rotation.set(roll * 2 * pi * face * p.rollDir - fall * pi * 0.49, spin, 0, 'YXZ')
  r.body.rotation.set(lerp(lean, 0.78, fold) * (1 - fall), turn(twist), 0, 'YXZ')
  r.head.rotation.set(pitch - lean * 0.41 + fold * 0.24, turn(-twist * 0.8 - 0.12), 0.05 * hurt)
  const near = face > 0 ? 0 : 1
  for (const [j, s] of r.sides.entries()) {
    const first = j === near,
      dir = first ? -1 : 1
    plant(s, waist, first ? front : rear, turn(dir) * 0.095, fold, fall)
    const arm = first ? lead : back
    s.arm.rotation.set(lerp(arm[0], -0.86, fold), turn(first ? -1 : 1) * 0.075, turn(arm[2]), 'YZX')
    s.fore.rotation.set(lerp(arm[1], -2.19, fold), 0, turn(dir) * -0.12)
  }
}
