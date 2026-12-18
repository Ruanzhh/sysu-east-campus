// The chassis keeps two seats and the same collision footprint while folding.
// Mode 0 is the original GT. Values 1..4 are also the on-wire morph targets.
export const forms = [
  { title: '木棉 GT', desc: '双座公路跑车，适合在长弯连续漂移。' },
  { title: '竞速', desc: '车轮落地，压低重心。入弯漂移集气，出弯接小喷。' },
  { title: '机甲', desc: '前轮收上肩膀，双腿展开。低速踏步、原地转向，加速后滑行。' },
  { title: '掠翼', desc: '双翼展开，轮毂转为升力风扇。贴地巡航，草坪上也能保持速度。' },
  { title: '律动', desc: '停稳后起舞。起步或转向时，自动切回机甲驾驶。' },
]
export const isForm = (n) => Number.isInteger(n) && n >= 1 && n < forms.length
export const standing = (n) => n === 2 || n === 4
export const dancing = (n, speed, steer, keys, car) =>
  n === 4 &&
  Math.abs(speed) < 0.15 &&
  !steer &&
  !(
    keys.KeyW ||
    keys.KeyS ||
    keys.ArrowUp ||
    keys.ArrowDown ||
    keys.TouchDrift ||
    car.nitro ||
    car.boost
  )

export function joints(form = 1) {
  return { rise: standing(form) ? 1 : 0, wing: form === 3 ? 1 : 0, dance: form === 4 ? 1 : 0 }
}
// Rate-limited servos also work if the pilot changes targets mid-fold.
// The hips must close before the front wheels can turn into lift fans.
export function fold(j, form, dt) {
  const move = (v, to, duration) => Math.max(v - dt / duration, Math.min(v + dt / duration, to))
  j.rise = move(j.rise, standing(form) && j.wing < 0.18 ? 1 : 0, 1.05)
  j.wing = move(j.wing, form === 3 && j.rise < 0.18 ? 1 : 0, 0.72)
  j.dance = move(j.dance, form === 4 && j.rise > 0.9 ? 1 : 0, 0.45)
}
export const smooth = (u) => u * u * (3 - 2 * u)
export const liftOf = (j) => smooth(j.rise) * 1.65 + smooth(j.wing) * 0.48
