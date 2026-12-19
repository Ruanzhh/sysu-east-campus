// 东校环游。本地独立棋盘，不依赖校园联机服务。
export const students = [
  ['阿榕', '#049d69', '金融系', '深绿棒球帽'],
  ['小棉', '#ec4055', '中文系', '红蝴蝶结'],
  ['阿澈', '#367aed', '计算机系', '蓝耳机'],
  ['嘉禾', '#e79f09', '心理学系', '鹅黄贝雷帽'],
  ['子墨', '#9354e0', '艺术系', '紫色卷发'],
  ['海盐', '#00a9b5', '海洋学院', '双丸子头'],
  ['阿炀', '#f26e24', '体育部', '橙色发带'],
  ['樱桃', '#d93797', '传播学院', '粉色短发'],
].map(([name, color, major, look], id) => ({ id, name, color, major, look }))
export const groups = [
  ['书香里', '#cb624a'],
  ['运动场', '#4c9e57'],
  ['筱园', '#9b68c9'],
  ['创新街', '#458fd9'],
  ['食街', '#e39632'],
  ['明德里', '#da4d7b'],
  ['生活区', '#248a82'],
  ['南学院楼', '#6270cf'],
].map(([name, color], i) => ({ name, color, i }))
const home = (name, group, price) => ({ name, group, price, kind: 'land' })
const place = (name, kind, info) => ({ name, kind, info })
const island = (name) => ({
  name,
  kind: 'island',
  price: 460,
  info: '拥有 1 / 2 / 3 座岛，每次收 160 / 360 / 720。',
})
const draw = () => place('幸运卡', 'draw', '随机抽一张。手牌满 6 张时，每张新卡换成 100 校园币。')
export const board = [
  place('北门', 'start', '路过领 450，正好停在这里领 900。'),
  home('图书馆', 0, 560),
  home('公共教学楼', 0, 400),
  home('行政楼', 0, 440),
  draw(),
  home('体育馆', 1, 440),
  home('游泳馆', 1, 320),
  home('田径场', 1, 360),
  island('木棉岛'),
  place('校园快讯', 'news', '校广播台的新闻会影响现金，偶尔全校一起领补贴。'),
  place('监狱', 'jail', '停留至多两次行动。可掷双骰碰运气，或支付 260 立即出狱。'),
  home('筱园', 2, 400),
  home('心理学系', 2, 480),
  home('管理学院', 2, 520),
  place('随堂测验', 'quiz', '答对奖励 360，答错仍有 80 参与奖。'),
  home('超算中心', 3, 600),
  home('工学院', 3, 480),
  home('实验中心', 3, 400),
  place('幸运彩站', 'lotto', '每注 88，选 1 至 9，每四天开奖，最后一天加开。奖金由中奖者平分。'),
  island('荷花岛'),
  place('游戏城', 'arcade', '随机进入金币屋或抓黄鸭，在限时内点击目标赚取奖金。'),
  home('第二食堂', 4, 360),
  place('道具店', 'shop', '从四张卡里挑一张买下。每次光顾会刷新货架。'),
  home('第一食堂', 4, 520),
  draw(),
  home('明德园', 5, 320),
  home('格致园', 5, 400),
  home('第三食堂', 5, 480),
  place('校园银行', 'bank', '按现金余额的 15% 计息，最低 80，最高 900。'),
  place('命运', 'chance', '实习、借书、社团、突然旅行……好运与意外各占一半。'),
  place('热气球', 'fly', '飞往除热气球外的任意一格，只结算目的地。'),
  home('慎思园', 6, 360),
  home('至善园', 6, 400),
  home('兰园', 6, 440),
  place('星湖占卜', 'oracle', '随机抽中一人，你决定送去祝福还是恶作剧。'),
  island('风铃岛'),
  home('传设学院', 7, 400),
  home('信管学院', 7, 440),
  home('南学院楼', 7, 560),
  place('交易所', 'market', '买卖校园社团份额。价格每日波动，持有市值计入总资产。'),
].map((b, i) => ({ ...b, i }))
export const N = board.length
export const islands = board.filter((b) => b.kind === 'island').map((b) => b.i)
export const streets = ['北门大道', '筱园路', '明德路', '南学院路']
export const stocks = ['谷河轻舟', '木棉文创', '超算工坊']
export const deck = [
  ['pick', '魔术骰子', '选 1 至 6 点代替正常掷骰，立即出发。', 'die', 240],
  ['bot', '智能机器', '清除前方 8 格的所有道具和路上的神仙。', 'self', 140],
  ['mine', '松发地雷', '埋在前方 8 格内，第一位经过的人去最近海岛疗养 2 天。', 'trap', 150],
  ['cone', '交通锥', '放在前方 8 格内，下一位经过的人会停下并结算该格，自己也会被拦。', 'trap', 180],
  ['car', '飞驰', '坐上小汽车，本次掷 3 枚骰子并立即出发。', 'self', 140],
  ['rocket', '火箭弹', '瞄准一格。当地房屋降 1 层，格上的角色去海岛疗养 1 天。', 'blast', 260],
  [
    'c4',
    'C4 炸弹',
    '放在前方 8 格内。捡到者再走 20 步后疗养 2 天，途中碰到其他玩家会传给对方。',
    'trap',
    160,
  ],
  ['slow', '慢吞吞', '指定一名角色，下 3 次正常行动只能走 1 步，可用来精确停靠。', 'player', 170],
  ['back', '逆向通行', '指定一名角色调转方向，直到再次被反转。', 'player', 130],
  ['rise', '神仙光顾', '你所在的这条街上，所有人的房屋都加盖 1 层，最高 4 层。', 'self', 220],
  ['break', '破坏', '从前方 8 格现有的房屋中随机拆掉整栋，也可能拆到自己的楼。', 'self', 240],
  ['steal', '神偷', '从指定对手手中随机拿走 1 至 2 张牌。', 'rival', 180],
  ['ice', '冰冻', '让指定对手原地停留 1 天。', 'rival', 210],
  ['free', '送神', '送走指定角色当前的神仙，可对自己使用。', 'player', 120],
  ['up', '涨价', '指定街区的租金和建设费用增加 50%，含今天共 3 天。估值不变，抵消降价。', 'group', 180],
  ['star', '保护星', '接下来 24 步不付通行费、不进监狱或疗养，仍会被路障拦下。', 'self', 250],
  ['down', '降价', '指定街区的租金和建设费用降低 50%，含今天共 3 天。估值不变，抵消涨价。', 'group', 180],
].map(([key, name, info, target, price], icon) => ({ key, name, info, target, price, icon }))
export const cards = Object.fromEntries(deck.map((c) => [c.key, c]))
export const spirits = [
  ['财神爷', '立即获得 888，附身期间免交租金。', 'lucky'],
  ['喜神', '立即抽一张卡，每次建楼后免费再加一层。', 'lucky'],
  ['土地公公', '走到别人房屋上，免费获得这栋楼。', 'lucky'],
  ['观音', '落在有房屋的格子上，给屋主加盖一层。', 'both'],
  ['瘟鬼', '立刻丢掉一张牌，附身期间不能建楼。', 'bad'],
  ['恶犬', '立刻被送到最近的海岛，疗养 1 天。', 'bad'],
  ['魔王', '每经过一座房屋就拆掉一层，不分敌我。', 'both'],
  ['白鹭学长', '抽卡格一次得两张卡，经北门额外获得 200。', 'lucky'],
].map(([name, info, mood], id) => ({ name, info, mood, id }))
export const questions = [
  ['这局游戏里，同时最多能拿几张手牌？', '6 张', '4 张', '8 张'],
  ['手里没有卡，正常行动最多能掷几枚骰子？', '2 枚', '1 枚', '3 枚'],
  ['明德园租金 80，格致园租金 100，两栋同主。踩到格致园应付多少？', '140', '180', '90'],
  ['三座岛全在一位玩家手中，过路费是多少？', '720', '360', '480'],
  ['对手把你困在监狱，怎样能免费提前出狱？', '掷出相同点数', '掷出 7 点', '扔掉两张卡'],
  ['使用保护星后，什么还能让你停下来？', '交通锥', '监狱', '地雷'],
  ['热气球可以飞到哪里？', '除本格外的任意地点', '只能飞到三座岛', '只能飞回北门'],
  ['哪张卡能让你自由选择 1 到 6 步？', '魔术骰子', '飞驰', '逆向通行'],
  ['从道具店正向走 4 格，会到哪一站？', '格致园', '明德园', '第三食堂'],
  ['涨价生效时，哪一项保持原值？', '建筑估值', '通行费', '加盖费用'],
  ['哪位神仙会将别人的楼送给你？', '土地公公', '财神爷', '喜神'],
  ['三枚标准骰子的点数之和最大是多少？', '18', '15', '21'],
  ['用两枚均匀的六面骰子，点数之和最容易是哪一个？', '7', '12', '3'],
  ['一枚公平骰子掷出偶数的概率是多少？', '1/2', '1/3', '2/3'],
  ['你有 2,000 校园币，走到银行，利息是多少？', '300', '200', '150'],
  ['从 1 到 9 里任抽 1 个号，抽中质数的概率是多少？', '4/9', '5/9', '1/3'],
  ['一圈 40 格，连续向前走 6、8、10 步，还差多少格回到出发地？', '16', '14', '18'],
  ['倒着走 3 步，再正着走 5 步，相对原位前进了多少？', '2 步', '8 步', '3 步'],
  ['买 1 张奖券，奖池会增加多少？', '88', '100', '200'],
  ['有 600 现金和 1,000 建筑，没有持股，你的总资产是？', '1,600', '1,000', '600'],
  ['哪一张卡会让前方 8 格的神仙离开？', '智能机器', '破坏', '冰冻'],
  ['游戏开始时，每位同学随机获得几张牌？', '3 张', '2 张', '6 张'],
  ['要清除自己头上的瘟鬼，应该打出哪一张？', '送神', '智能机器', '保护星'],
  ['在同一街区重复使用涨价卡，会怎么样？', '不能同向叠加', '变成双倍涨价', '立刻变回原价'],
]
export const wrap = (i) => ((i % N) + N) % N
export const walk = (p, n) => wrap(p.pos + p.dir * n)
export const ahead = (p, n = 8) => Array.from({ length: n }, (_, k) => walk(p, k + 1))
export const priceMod = (s, i) => s.mods[board[i].group]?.sign || 0
export const buildCost = (s, i) =>
  Math.round(board[i].price * (s.tiles[i].level ? 0.6 : 1) * (1 + priceMod(s, i) * 0.5))
export function value(s, i) {
  const l = s.tiles[i].level
  return l ? Math.round(board[i].price * (1 + (l - 1) * 0.6)) : 0
}
export const owned = (s, id) => s.tiles.flatMap((t, i) => (t.owner === id ? [i] : []))
export const asset = (s, p) =>
  p.out
    ? p.final
    : p.cash +
      p.shares.reduce((v, a, k) => v + a * s.market[k], 0) +
      owned(s, p.id).reduce((v, i) => v + value(s, i), 0)
// Single-player saves predate room seats. A spectator has seat -1.
export const seat = (s) => s.me ?? 0
export const current = (s) => s.players[s.order[s.cursor]]
export function rank(s) {
  return [...s.players].sort(
    (a, b) =>
      Number(a.out) - Number(b.out) ||
      (a.out ? b.eliminated - a.eliminated : 0) ||
      asset(s, b) - asset(s, a) ||
      s.order.indexOf(a.id) - s.order.indexOf(b.id)
  )
}
export function basicRent(s, i, level = s.tiles[i].level) {
  const b = board[i]
  if (b.kind === 'island') {
    const id = s.tiles[i].owner
    return id < 0 ? 160 : [0, 160, 360, 720][islands.filter((k) => s.tiles[k].owner === id).length]
  }
  return Math.round(b.price * [0, 0.25, 0.8, 1.6, 2.6][level] * (1 + priceMod(s, i) * 0.5))
}
export function rentParts(s, i) {
  const t = s.tiles[i]
  if (t.owner < 0) return []
  const other =
    board[i].kind === 'land'
      ? board.filter((b) => b.i !== i && b.group === board[i].group && s.tiles[b.i].owner === t.owner)
      : []
  return [[i, basicRent(s, i)], ...other.map((b) => [b.i, Math.floor(basicRent(s, b.i) / 2)])]
}
export const rent = (s, i) => rentParts(s, i).reduce((a, b) => a + b[1], 0)
export const format = (x) => Number(x).toLocaleString('en-US')
export function flags(p) {
  const f = []
  if (p.out) return ['已破产']
  if (p.god !== null) f.push(spirits[p.god].name + ' ' + p.grace + ' 回合')
  if (p.star) f.push('保护 ' + p.star + ' 步')
  if (p.bomb) f.push('炸弹 ' + p.bomb + ' 步')
  if (p.jail) f.push('关押 ' + p.jail + ' 天')
  if (p.rest) f.push('疗养 ' + p.rest + ' 天')
  if (p.ice) f.push('冰冻 ' + p.ice + ' 天')
  if (p.slow) f.push('慢行 ' + p.slow + ' 次')
  if (p.dir < 0) f.push('逆行')
  return f
}
