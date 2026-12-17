// World coordinates, in metres. The first clue is upstairs in the tile room.
export const deadline = 20 * 60 * 1000
const clues = [
  ['图书馆 · 借书证', 0, -22.6],
  ['公教楼 · 合上电闸', 70.3, -177.8],
  ['一饭 · 切断广播', -195.4, 761.4],
  ['隧道 · 遗失的钥匙', -376.1, 590.7],
  ['体育馆 · 修复电台', 3.6, 160.4],
]
const gates = [
  ['北门 · 刷卡离校', 0, -436.8],
  ['格致园 · 接驳车', -306, 738.7],
  ['真草体育场 · 救援点', 150.4, 143.8],
]
export function routeFor(round) {
  let seed = round >>> 0
  function pick(list) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return list.splice(Math.floor((seed / 4294967296) * list.length), 1)[0]
  }
  const pool = clues.slice()
  return [
    ['麻将桌 · 拿手电和纸条', -85.3, 891, 9.45],
    pick(pool),
    pick(pool),
    pick(pool),
    pick(gates.slice()),
  ].map(([name, x, z, level = 0], i) => ({ name, x, z, level, i }))
}
export function objectives(route, done) {
  return route.filter((p) =>
    !done ? p.i === 0 : done === 15 ? p.i === 4 : p.i > 0 && p.i < 4 && !(done & (1 << p.i)),
  )
}
export function inReach(p, [x, z, , , ride, h = 0]) {
  return !ride && Math.abs(p.level - h) < 1 && Math.hypot(x - p.x, z - p.z) < (p.i ? 6 : 3.5)
}
