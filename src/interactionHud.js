import { $, V, cam, clamp, pi, sin } from './engine.js'

const pos = V()
function place(el, x, y, z, pad = 0) {
  pos.set(x, y, z).project(cam)
  el.hidden = pos.z >= 1 || pos.z <= -1 || Math.abs(pos.x) > 1.03 || Math.abs(pos.y) > 1.08
  if (el.hidden) return
  el.style.left = clamp(((1 + pos.x) * innerWidth) / 2, pad, innerWidth - pad) + 'px'
  const minTop = pad > 100 ? 117 : pad ? 61 : 0
  el.style.top = clamp(((1 - pos.y) * innerHeight) / 2, minTop, innerHeight) + 'px'
}
function health(id, hp, limit = 3) {
  const el = $(id)
  el.style.setProperty('--remaining', (hp * 100) / limit + '%')
  el.setAttribute('aria-label', '体力 ' + hp + ' / ' + limit)
}
function actionLabel(hero, target, combo) {
  const { kind, move } = hero.action || {}
  if (kind === 'down') return '稍等，马上起身'
  if (kind === 'hurt') return '受击'
  if (kind === 'dodge') return move === 'roll' ? '前滚' : '闪避'
  if (hero.feedback) return hero.feedback
  if (kind === 'block') return '正面格挡'
  if (move === 'sweep') return '扫堂腿'
  if (move === 'spin') return '旋风腿'
  if (target?.action?.kind === 'warn')
    return matchMedia('(pointer:coarse), (max-width:680px)').matches ? '快闪避！' : '按 C 闪避'
  if (combo) return combo > 1 ? combo + ' 连击' : '命中'
  return kind === 'wave' && !target ? '嗨！' : ''
}
export function showInteraction({ hero, target, impact, combo, clock, greeting, chat }) {
  const label = $('npcInfo'),
    hit = $('impact'),
    status = $('response')
  const engaged = !!(hero.survival || target || hero.hp < 3 || hero.action || hero.feedback)
  $('gauge').classList.toggle('engaged', engaged && !hero.survival)
  $('vitals').hidden = !engaged
  if (chat) target = chat.speaker
  label.hidden = !target
  label.classList.toggle('chatting', !!chat)
  if (target) {
    const a = target.action,
      k = a?.kind
    const prone = k === 'down' && a.progress > 0.18 && a.progress < 0.72
    const spot = target.spot
    place(
      label,
      target.x,
      target.y + (prone ? 0.81 : spot?.seat ? 1.55 : 1.91),
      target.z,
      chat || k === 'wave' ? Math.min(143, innerWidth / 2) : spot ? 84 : 62,
    )
    $('npcDuty').textContent = spot?.role ?? ''
    $('npcName').textContent = target.name
    const line = chat
      ? chat.line
      : k === 'wave'
        ? greeting
        : k === 'down'
          ? a.progress < 0.68
            ? '倒地'
            : '正在起身'
          : k === 'warn'
            ? '要还手了！'
            : k === 'flee'
              ? '先走一步！'
              : ''
    $('remark').textContent = line
    label.classList.toggle('warn', k === 'warn')
    $('npcHP').hidden = target.hp === 3
    health('npcHP', target.hp)
  }
  const kind = hero.action?.kind

  health('heroHP', hero.hp, hero.survival ? hero.maxHp : 3)
  $('heroHP').style.mask = hero.survival ? 'none' : ''
  const warn = target?.action?.kind === 'warn'
  status.textContent = actionLabel(hero, target, combo)
  status.hidden = !status.textContent
  status.classList.toggle('danger', warn || kind === 'hurt')
  $('dodge').classList.toggle('cooling', hero.dodge > 0)
  hit.hidden = !impact
  if (impact) {
    place(hit, impact.x, impact.y, impact.z)
    const p = (clock - impact.time) / 0.27
    hit.style.color = impact.blocked ? '#72edff' : impact.received ? '#ff775e' : '#ffce40'
    hit.style.opacity = String(clamp((1 - p) * 2, 0, 1))
    hit.style.transform =
      'translate(-50%, -50%) scale(' + (0.46 + sin(p * pi * 0.61) * 0.76) + ') rotate(' + p * 26 + 'deg)'
  }
}
