// Seconds on the shared room clock. IDs 0–4 belong to the opening and endings.
export const forumSeconds = 45
export const sceneSeconds = [forumSeconds + 26, 21, 24, 22, 92, 24, 34, 24, 22.5, 25, 24, 24, 27]
export const chapterCards = {
  0: ['第一章', '深夜麻将'],
  5: ['第二章', '暗影随行'],
  6: ['第三章', '独坐成局'],
  7: ['终章', '散场之前'],
}
export const cardSeconds = 4
export const durations = sceneSeconds.map((length, id) => length + (chapterCards[id] ? cardSeconds : 0))
export const replaySeconds = durations[0] + 4
export const interludes = [
  ['主线一 · 留一局', '0 空座', '4 等待', '8 校道', '12 腐化', '17 身后', '21 远去'],
  [
    '主线二 · 一人麻将',
    '0 独坐',
    '5 换座',
    '10 第三席',
    '17 第四席',
    '21 落牌',
    '24 长廊',
    '26 起雾',
    '29 近影',
    '32 四影',
  ],
  [
    '主线三 · 末班车',
    '0 拼票',
    '4 车灯',
    '7 麻将房',
    '8 围桌',
    '10 空座',
    '11 再聚',
    '13 一瞬',
    '14 收手',
    '16 群影',
    '18 惊慌',
    '21 逃跑',
  ],
  ['支线 · 718', '0 出门', '4 招手', '7 迟疑', '12 回应', '15 拉远', '19 空床'],
  ['支线 · 图书馆', '0 自习', '8 翻页', '10 渐隐', '14 空座', '16 回望', '21 阅览室远景'],
  ['支线 · 筱园 2 号', '0 邻座', '5 邀请', '9 迟疑', '12 熄灯', '16 空工位', '21 实验室远景'],
  ['支线 · 三饭', '0 晚餐', '6 对座', '12 末席', '16 通话记录', '20 打烊'],
]

// Cuts to the occupied table in the bus chapter.
export const reunionWindows = [
  [7.9, 10],
  [10.95, 12.4],
  [13.12, 13.98],
]
