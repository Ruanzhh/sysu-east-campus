import { pt } from './engine.js'
import { diningPoint } from './diningPlan.js'
import { tunnelPoint } from './tunnel.js'
import { bridgePoint } from './bridge.js'
const poi = [
  ['图书馆', 730, 553],
  ['公共教学楼', 789, 422],
  ['第一食堂', ...diningPoint(0, -10.14)],
  ['北门', 730, 208],
  ['行政楼', 682, 429],
  ['体育馆', 733, 704],
  ['真草体育场', 855, 690],
  ['明德园', 628, 1070],
  ['格致园', 477, 1181],
  ['慎思园', 609, 1407],
  ['至善园', 773, 1369],
  ['信息管理学院', 492, 413],
].map(([name, u, w], id) => ({ name, ...pt(u, w), id }))
const route = [
  [730, 541],
  [676, 552],
  [692, 682],
  [532, 714],
  [390, 824],
  tunnelPoint(-134, -3),
  [540, 1206],
  [629, 1159],
  bridgePoint(1, -11),
  [695, 779],
  [757, 682],
  [868, 583],
  [945, 347],
  [821, 305],
  [753, 360],
  [780, 422],
  [730, 541],
].map(([u, w]) => ({ ...pt(u, w), name: '赛道' }))
export { poi, route }
