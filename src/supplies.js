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
export const supplies = points.map(([x, z], id) => ({ id, x, z }))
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
export function kindAt(id, round) {
  const group = Math.floor(id / 4)
  if (rifles.has(id)) return 'sniper'
  if (cars.has(id)) return 'car'
  if (id % 4 === 3) {
    const index = bonus.indexOf(id)
    return index < 0 ? 'bike' : ['smoke', 'armor', 'frag'][(index + round) % 3]
  }
  const slot = ((id % 4) + group + round) % 3
  return kinds[slot]
}
export const zonePeriod = 3000,
  zoneDamage = 10,
  heal = 35
export const names = {
  hand: '徒手',
  sniper: '狙击枪',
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
      const [kind, amount] = bag[slot] ?? []
      if (!kind || kind === 'hand' || (!amount && kind !== 'glove')) continue
      items.push({ id: key + slot, x: bag.x, z: bag.z, level: bag.level, kind, amount })
    }
  }
  return items
}
