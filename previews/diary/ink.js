import { pages as diary } from '../../src/absence/pages.js'

const lab = diary[3].split('\n')
// Seconds on the original soundtrack. The second line trails the first.
export const pages = {
  8: [
    [0.7, 6.05, '和昨天一样，\n婉拒了舍友吃饭的邀请……'],
    [6.55, 10.65, '就像伪人，\n不敢靠得太近……'],
  ],
  9: [
    [0.45, 5.55, '安静的图书馆里，\n偶尔传来的聊天声让人感到害怕。'],
    [5.65, 9.65, '仿佛会吵醒黑暗中的怪物。'],
    [15.7, 19.85, '图书馆三楼原来只有一个座位吗？'],
  ],
  10: [
    [0.85, 5.2, lab[0]],
    [5.55, 11, lab[1].replace('，', '，\n')],
    [16.75, 20.42, lab[2]],
  ],
  11: [
    [0.65, 4.9, diary[5].split('\n')[0]],
    [5.35, 9.55, '话说……\n我有舍友吗？'],
    [9.95, 15.1, '连上一次和别人对视是什么时候，\n我都忘了。'],
    [15.28, 19.65, '甚至……\n上次打电话，\n是什么时候来着？', 'phone'],
  ],
  12: [
    [0.65, 6.9, '好奇怪，这几天都过了打烊的点了，\n也没人来赶我走。'],
    [7.15, 12.65, '倒也不是坏事，\n至少今晚没人会打扰我。'],
    [13.1, 15.9, '两点了。'],
    [16.35, 20.15, '再不走，就赶不上末班车了……'],
  ],
}
const frame = document.createElement('div')
frame.id = 'diary-frame'
const ink = document.createElement('div')
ink.id = 'ink'
frame.append(ink)
document.body.append(frame)
let active
const fade = (x) => {
  x = Math.min(1, Math.max(0, x))
  return x * x * (3 - 2 * x)
}
export function writeDiary(id, t) {
  const cue = pages[id]?.find(([a, b]) => t >= a && t < b)
  if (active !== cue) {
    active = cue
    ink.replaceChildren()
    if (cue) {
      ink.className = cue[3] || ''
      for (const line of cue[2].split('\n')) {
        const span = document.createElement('span')
        span.textContent = line
        ink.append(span)
      }
    }
  }
  if (!cue) return
  const elapsed = t - cue[0]
  ink.style.opacity = fade(elapsed / 0.55) * fade((cue[1] - t) / 0.68)
  for (let i = 0; i < ink.children.length; i++) {
    const span = ink.children[i]
    const reveal = fade((elapsed - i * (ink.children.length === 3 ? 0.61 : 1.24)) / 0.75)
    span.style.opacity = reveal
    span.style.transform = 'translateY(' + (1 - reveal) * 0.22 + 'em)'
  }
}
