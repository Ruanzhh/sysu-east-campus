// Campus metres in the same frame as campusGround.js. The scene is never
// rotated or moved. Only the small set of nocturnal props has a local frame.
// A hint selects an existing storey. Zero follows roads, ramps and entrances.
const east = Math.PI / 2
function site(name, x, z, yaw, w, h, fx, fz, hint = 0) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  return {
    name,
    x,
    z,
    yaw,
    w,
    h,
    hint,
    c,
    s,
    start: fz * w + fx,
    left: x - ((w - 1) * c - (h - 1) * s) / 2,
    top: z - ((w - 1) * s + (h - 1) * c) / 2,
  }
}
export const sites = [
  site('公教楼西门 · B/C 栋', 86, -179.4, east, 71, 87, 35, 73),
  site('谷河桥', -138, -27, -2.07, 21, 75, 8, 64),
  site('筱园 C 座 · 一层', -235.77, 128, 0, 81, 47, 41, 39),
  site('教学区 → 生活区', -376.12, 590.67, (3 * Math.PI) / 4, 45, 191, 9, 151),
  site('公教楼 D 栋 · 五层', 129, -106.5, east, 17, 61, 8, 41, 20.665),
  site('中央草坪 · 图书馆北门', 0, -46, Math.PI, 91, 101, 45, 72),
  site('公教楼 C 栋 · 三层', 129, -156.3, 0, 49, 19, 9, 13, 13.065),
  site('至善园 2 号 · 三层', -4.85, 813.34, east - 0.092, 29, 77, 17, 62, 6.58),
  site('图书馆 · 四层阅览区', 0, 20, 0, 85, 47, 42, 40, 19.28),
  site('体育馆 · 主场地', 1.31, 222.68, 0, 53, 77, 26, 62, 2.1),
  site('谷河 · 桥北水面', -135, -76, 0.095, 41, 81, 17, 68),
  site('北门牌坊', 0, -414, 0, 89, 71, 44, 60),
]
export const campusPoint = (s, x, z) => ({ x: s.left + x * s.c - z * s.s, z: s.top + x * s.s + z * s.c })
export const localPoint = (s, x, z) => ({
  x: (x - s.left) * s.c + (z - s.top) * s.s,
  z: (z - s.top) * s.c - (x - s.left) * s.s,
})
