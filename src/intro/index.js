import css from './style.css' with { type: 'text' }
import race from './race.webp'
import night from './night.webp'
import drop from './drop.webp'
import tour from './tour.webp'
import library from './library.webp'

const games = [
  ['race', '东校飞车', '竞速', '沿谷河漂移，和朋友来一场道具战。', '单人 / 联机', race],
  [
    'night',
    '校园异闻录',
    '惊悚',
    '凌晨两点，从麻将房出发，查齐三条线索后逃离校园。',
    '联机房 · 可独自开局',
    night,
  ],
  ['battle', '校园大逃杀', '生存', '选好落点，空降搜集装备，争夺最后的安全区。', '好友联机', drop],
  [
    '校园大富翁',
    '校园大富翁 · 东校环游',
    '桌游',
    '把校园搬上棋盘。到三饭三楼，按 R 入座。',
    '单人 / 联机',
    tour,
  ],
  [
    'afterHours',
    '图书馆 · 闭馆后',
    '惊悚',
    '从二楼回廊沿弧梯下楼，或带上手电，去楼上的研讨室和书库。按 M 查看五层导览。',
    '单人场景体验',
    library,
  ],
  ['shift', '异闻录 · 错层', '惊悚', '走进错位的校园，寻找换乘路线和隐藏出口。', '单人 / 联机'],
  ['heli', '直升机航拍', '探索', '进入车库选择直升机，飞越校园，在天台降落。', '单人 / 联机'],
  ['car', '座驾车库', '探索', '试驾跑车和机甲。漫游时按 V 可以换车。', '单人 / 联机'],
  ['library', '图书馆', '探索', '沿着北门台阶走进中庭，按 M 寻找下一站。', '自由探索'],
  ['items', '飞车道具战', '竞速', '拾取道具，锁定前车，抢在对手前冲线。', '单人 / 联机'],
  ['practice', '武器靶场', '生存', '练习移动射击、开镜和换肩。', '单人练习'],
  ['麻将房', '四川麻将', '桌游', '换三张，定缺。到竹影牌室按 R 入座。', '好友联机'],
  ['德州扑克室', '德州扑克', '桌游', '在三饭三楼按 R 入座，和朋友切磋牌技。', '好友联机'],
  ['星湖议会', '星湖议会 · 阿瓦隆', '桌游', '按 R 入座，组队、投票，找出隐藏身份。', '好友联机'],
  ['真草体育场', '足球', '运动', '前往真草体育场，加入红队或蓝队。', '球场体验 / 联机'],
  ['篮球场', '篮球', '运动', '运球突破，和朋友在球场分队对抗。', '球场体验 / 联机'],
  ['筱园桌球', '中式八球', '运动', '到筱园球桌旁按 R，瞄准后击球。', '单人 / 联机'],
  ['ring', '东校擂台', '运动', '练习格挡和闪避，挑战陪练或朋友。', '单人 / 联机'],
  ['seventh', '不存在的第七排', '解谜', '传送到三饭三楼礼堂，按 R 报名，翻开旧戏票。', '剧情调查'],
  ['yellow', '黄屋奇案', '解谜', '勘验现场，收集旁证，重建案发经过。', '推理解谜'],
]
export function setupIntro(launch) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const page = document.createElement('dialog')
  page.id = 'gameIntro'
  page.setAttribute('aria-labelledby', 'introTitle')
  page.innerHTML = `
    <header><strong id="introTitle">玩法介绍</strong><button aria-label="关闭" autofocus>×</button></header>
    <p>点击玩法前往场地或打开模式面板。<br>${__ROOMS__ ? '和朋友一起玩？先点右上角「同游」创建或加入房间。' : '当前为离线版，好友玩法需使用联机版。'}</p>
    <nav></nav><div class="gameList"></div>`
  document.body.append(page)
  const get = (selector) => page.querySelector(selector)
  const onlineOnly = __ROOMS__ ? [] : ['night', 'battle', '麻将房', '德州扑克室', '星湖议会']
  const offline = (id) => onlineOnly.includes(id)
  function list(group = '全部') {
    const list = get('.gameList')
    list.innerHTML = games
      .filter((g) => group === '全部' || g[2] === group)
      .map(
        ([id, title, type, tip, mode, img]) =>
          `<button data-go="${id}" ${offline(id) ? 'disabled' : ''}>${img ? `<div class="preview"><img src="${img}" alt=""></div>` : ''}<small>${type}　/　${offline(id) ? '需要联机版' : mode}</small><b>${title}</b><span>${tip}</span></button>`,
      )
      .join('')
    list.scrollTop = 0
    for (const el of page.querySelectorAll('[data-group]'))
      el.setAttribute('aria-pressed', el.dataset.group === group)
  }
  get('nav').innerHTML = ['全部', ...new Set(games.map((g) => g[2]))]
    .map((k) => `<button data-group="${k}">${k}</button>`)
    .join('')

  page.onclick = (e) => {
    const button = e.target.closest('button')
    if (!button || button.disabled) return
    const { go, group } = button.dataset
    if (group) return list(group)
    page.close()
    if (go) launch(go)
  }
  page.onkeydown = page.onkeyup = (e) => e.stopPropagation()
  return () => {
    list()
    page.showModal()
  }
}
