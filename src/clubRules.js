export const clubs = { estate: '校园大富翁', council: '阿瓦隆 · 星湖议会' }
export const campus = [
  '北门',
  '图书馆',
  '公共教学楼',
  '行政楼',
  '校报',
  '体育馆',
  '道具店',
  '第一食堂',
  '幸运卡',
  '明德园',
  '格致园',
  '第三食堂',
  '校园银行',
  '慎思园',
  '至善园',
  '校车站',
  '信息管理学院',
  '超算中心',
  '奖学金',
  '兰园',
  '幸运卡',
  '樱园',
  '传播与设计学院',
  '明德园活动服务中心',
]
export const spots = {
  0: ['➜', '经过 +180，停留再领 60'],
  4: ['✉', '随机获得 80、120 或扣除 60、100'],
  6: ['♜', '任选一张效果卡购买'],
  8: ['✦', '随机抽一张卡，满手折现 50'],
  12: ['▥', '领取余额的 15% 利息，最低 40'],
  15: ['➟', '花 40 乘车至超算中心或樱园'],
  18: ['★', '领取奖学金 160'],
  20: ['✦', '随机抽一张卡，满手折现 50'],
}
export const cards = {
  pick: ['遥控骰', '指定 1～6 步', 100],
  shield: ['免租卡', '抵消下一笔租金', 80],
  boost: ['双骰卡', '本次投两枚骰子', 50],
  grant: ['助学卡', '立即领取 120', null],
}
export const stops = [17, 21]
export const price = (i) => (spots[i] ? 0 : 120 + 20 * (i % 5))
export const rent = (i, level) => Math.floor(price(i) * level * 0.45)
export const minimum = (kind) => (kind === 'estate' ? 2 : 4)
export const teamSize = (n, round) => Math.min(n - 1, Math.floor(n / 2) + (round % 2))
