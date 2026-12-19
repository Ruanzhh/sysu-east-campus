import { guns, fieldGuns } from './arsenal.js'
// Walkable world coordinates around the outdoor landmarks and race route.
// Fixed rare slots replace only the bonus item in their cluster.
const points = [
  [0, -22.6],
  [-1.4, -19.1],
  [5, -21],
  [-4, -23.6],
  [70.3, -177.8],
  [73.5, -179.7],
  [67.4, -182.2],
  [72.7, -174.5],
  [0, -436.8],
  [1.4, -440.3],
  [-5, -438.4],
  [4, -435.7],
  [-57, -169.3],
  [-57.9, -172.9],
  [-62, -167.6],
  [-53.2, -170.8],
  [3.6, 160.4],
  [2.3, 163.9],
  [8.6, 161.9],
  [-0.4, 159.4],
  [150.4, 143.8],
  [151.2, 147.4],
  [155.5, 142.4],
  [146.5, 145],
  [-123.3, 604.1],
  [-125.2, 607.3],
  [-118.7, 606.5],
  [-127, 602.4],
  [-306, 738.7],
  [-308.4, 741.5],
  [-301.8, 741.9],
  [-309.3, 736.4],
  [-146.4, 1012.6],
  [-148.2, 1015.8],
  [-141.7, 1014.8],
  [-150.2, 1011],
  [52, 966.5],
  [50.8, 970],
  [57.1, 967.8],
  [48, 965.6],
  [-286.6, -189.6],
  [-289.4, -192.1],
  [-289.7, -185.5],
  [-284.3, -193.1],
  [0, -88],
  [1.4, -91.5],
  [-5, -89.6],
  [4, -87],
  [0, -37.2],
  [-1.4, -33.7],
  [5, -35.6],
  [-4, -38.2],
  [-64.1, -23.3],
  [-67.5, -21.7],
  [-61.6, -18.7],
  [-66.2, -26.8],
  [-45.7, 133.8],
  [-47.7, 136.9],
  [-41.1, 136.3],
  [-49.3, 132],
  [-238.7, 173.1],
  [-242, 174.7],
  [-236, 177.6],
  [-240.9, 169.6],
  [-410.7, 306.5],
  [-414.1, 307.9],
  [-408.3, 311.2],
  [-412.7, 302.9],
  [-417.6, 469.1],
  [-422.5, 470],
  [-421.9, 462.2],
  [-420.8, 474.6],
  [-229.8, 769],
  [-232, 772],
  [-225.4, 771.8],
  [-233.4, 766.9],
  [-122.1, 712],
  [-124, 715.2],
  [-117.4, 714.3],
  [-125.9, 710.3],
  [-134, 358.4],
  [-136.3, 361.3],
  [-129.7, 361.3],
  [-137.5, 356.3],
  [-42.2, 251.3],
  [-43.9, 254.6],
  [-37.4, 253.5],
  [-46, 249.8],
  [32.4, 133.8],
  [31.6, 137.4],
  [37.6, 134.6],
  [28.4, 133.3],
  [165.6, 14.7],
  [167.8, 17.7],
  [169.6, 11.3],
  [162.6, 17.5],
  [259, -269.2],
  [262.6, -270],
  [257.4, -274.2],
  [260.4, -265.3],
  [109.4, -319.4],
  [112.2, -322],
  [105.6, -323],
  [112.6, -316.8],
  [27.5, -252.6],
  [29.5, -255.8],
  [22.9, -254.9],
  [31.3, -250.9],
  [59.5, -177.7],
  [62.6, -179.9],
  [56.2, -181.8],
  [62.2, -174.6],
]
export const kinds = ['glove', 'spark', 'kit', 'bike', 'sniper']
export const capacity = { spark: 12, sniper: 5, armor: 50, smoke: 1, frag: 1 }
// Move regular slots inside, keeping the rare and vehicle slots fixed.
const indoor = {
  13: [-16.9, 37.5, 4.2, 1], // 图书馆
  18: [-16.9, 37.5, 10.16, 2], // 图书馆
  14: [99.17, -242.88, 5.36, 1], // 公教楼 A 栋
  22: [99.17, -242.88, 9.265, 2], // 公教楼 A 栋
  25: [99.17, -199.25, 5.36, 1], // 公教楼 B 栋
  26: [99.17, -199.25, 9.265, 2], // 公教楼 B 栋
  30: [99.17, -151.97, 5.36, 1], // 公教楼 C 栋
  34: [99.17, -151.97, 9.265, 2], // 公教楼 C 栋
  37: [99.17, -105.91, 5.36, 1], // 公教楼 D 栋
  42: [99.17, -105.91, 9.265, 2], // 公教楼 D 栋
  38: [99.17, -58.64, 5.36, 1], // 公教楼 E 栋
  46: [99.17, -58.64, 9.265, 2], // 公教楼 E 栋
  49: [-111.33, -221.36, 5.36, 1], // 行政会议中心 A 座
  50: [-111.33, -221.36, 9.49, 2], // 行政会议中心 A 座
  54: [-72.78, -137.32, 5.36, 1], // 行政会议中心 B 座
  58: [-72.78, -137.32, 9.62, 2], // 行政会议中心 B 座
  61: [248.29, -411.9, 5.34, 1], // 超算中心
  66: [248.29, -411.9, 9.3, 2], // 超算中心
  62: [-150.53, -366.03, 5.34, 1], // 管理学院 · 兰园 6 号
  70: [-150.53, -366.03, 9.2, 2], // 管理学院 · 兰园 6 号
  73: [-327.39, 173.51, 0.14, 1], // 传播与设计学院
  74: [-327.39, 173.51, 3.5, 2], // 传播与设计学院
  78: [-435.03, 254.39, 0.14, 1], // 筱园 4 号
  82: [-435.03, 254.39, 3.5, 2], // 筱园 4 号
  85: [-223.42, 560.36, 0.14, 1], // 东校园门诊部
  90: [-223.42, 560.36, 4.14, 2], // 东校园门诊部
  86: [-258.64, 127.64, 0.48, 1], // 心理学系
  94: [-250.64, 127.64, 4.32, 2], // 心理学系
  97: [-210.15, 89.45, 0.48, 1], // 筱园 2 号 · B 座
  98: [-202.15, 89.45, 4.32, 2], // 筱园 2 号 · B 座
  102: [-161.67, 51.27, 4.46, 1], // 法学院
  106: [-153.67, 51.27, 8.3, 2], // 法学院
}
export const supplies = points.map((point, id) => {
  const [x, z, level, floor] = indoor[id] ?? point
  return { id, x, z, level, floor }
})
const rifles = new Set([11, 35, 67])
const cars = new Set([3, 23, 31, 79])
const bonus = supplies
  .filter(
    ({ id }) =>
      id % 4 === 3 &&
      !rifles.has(id) &&
      !cars.has(id) &&
      ![1, 4, 9, 13, 17, 21, 25].includes(Math.floor(id / 4)),
  )
  .map(({ id }) => id)
// The clustered outdoor pads are graph-coloured so every route offers
// three distinct ranges. The armaments rotate together each round.
const padGroup = new Map(
  [
    [8, 104, 40, 88, 60, 28, 72],
    [100, 44, 12, 20, 56, 76, 32],
    [4, 0, 52, 92, 24, 36],
  ].flatMap((ids, group) => ids.map((id) => [id, group])),
)
export function kindAt(id, round, tactical = false) {
  const group = Math.floor(id / 4)
  if (rifles.has(id)) return 'sniper'
  if (cars.has(id)) return 'car'
  if (id % 4 === 3) {
    const index = bonus.indexOf(id)
    return index < 0 ? 'bike' : ['smoke', 'armor', 'frag'][(index + round) % 3]
  }
  const slot = ((id % 4) + group + round) % 3
  if (tactical) {
    if (id % 4 === 0) return fieldGuns[(round + (padGroup.get(id) ?? group)) % fieldGuns.length]
    // Upstairs rooms offer a way back into the fight after losing a drop.
    if (supplies[id]?.floor >= 2 && id % 4 === 2) return fieldGuns[(group + round) % fieldGuns.length]
    if (id % 4 === 1) return 'kit'
    return slot === 0 ? 'glove' : 'spark'
  }
  return kinds[slot]
}
export const zonePeriod = 3000,
  zoneDamage = 10,
  heal = 35
export const names = {
  hand: '徒手',
  ...Object.fromEntries(Object.entries(guns).map(([k, w]) => [k, w.name])),
  cargo: '战术空投',
  glove: '星能拳套',
  spark: '流光球',
  kit: '医疗包',
  smoke: '烟雾弹',
  frag: '手雷',
  armor: '防弹衣',
  bike: '小电驴',
  car: '木棉 GT',
}

export const tank = { car: 45000, bike: 60000 }
export const speedLimit = { car: 18, bike: 11 }
export const dropSlots = 'abkvsmgp'
export function droppedItems(loot) {
  const items = []
  for (const [key, bag] of Object.entries(loot)) {
    if (!/^d[0-5]$/.test(key)) continue
    for (const slot of dropSlots) {
      const [kind, amount, reserve = 0] = bag[slot] ?? []
      if (!kind || kind === 'hand' || (!amount && !reserve && kind !== 'glove')) continue
      items.push({
        id: key + slot,
        x: bag.x,
        z: bag.z,
        level: bag.level,
        kind,
        amount,
        ...(reserve ? { reserve } : {}),
      })
    }
  }
  return items
}
