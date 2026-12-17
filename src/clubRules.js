export const clubs = { estate: '校园大富翁', council: '阿瓦隆 · 星湖议会' }
export const campus = [
  '北门',
  '图书馆',
  '公共教学楼',
  '行政楼',
  '校报',
  '体育馆',
  '真草体育场',
  '第一食堂',
  '奖学金',
  '明德园',
  '格致园',
  '第三食堂',
  '校报',
  '慎思园',
  '至善园',
  '信息管理学院',
]
export const price = (i) => (i % 4 === 0 ? 0 : 120 + 20 * (i % 5))
export const rent = (i, level) => Math.floor(price(i) * level * 0.45)
export const minimum = (kind) => (kind === 'estate' ? 2 : 4)
export const teamSize = (n, round) => Math.min(n - 1, Math.floor(n / 2) + (round % 2))
