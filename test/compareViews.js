// node test/compareViews.js originalHD daylight
// Bundle the selected matched camera pairs. Works from disk, with no service or CDN.
import assert from 'node:assert/strict'
import { rooms } from './roomViews.js'
import { livingViews } from './livingViews.js'
import { readFile, writeFile } from 'node:fs/promises'

const inside = process.argv.includes('--inside')
const living = process.argv.includes('--living')
assert.ok(!(inside && living), '室内和生活区需要分组比较')
const [before = 'before', after = 'after'] = process.argv
  .slice(2)
  .filter((a) => !['--inside', '--living'].includes(a))
for (const label of [before, after]) assert.match(label, /^[a-z0-9_-]+$/i)
const folder = (label) => 'dist/views/' + label + '/'
const stats = await Promise.all(
  [before, after].map(async (label) => JSON.parse(await readFile(folder(label) + 'stats.json', 'utf8'))),
)
assert.equal(stats[0].width, stats[1].width, '两组画面需要使用相同的渲染宽度')
if (living) assert.equal(stats[0].enhanced, stats[1].enhanced, '生活区对比需使用相同的光影设置')
if (inside) {
  for (const [i, label] of [before, after].entries()) {
    const people = JSON.parse(await readFile(folder(label) + 'people.json', 'utf8'))
    assert.equal(people.width, stats[i].width, '人物和室内机位宽度需要相同')
    Object.assign(stats[i], people)
  }
}
const scenes = inside
  ? [
      ['lineup', '学生全身', '草坪互动'],
      ['face', '面部近景', '草坪互动'],
      ['motion', '步行与跑步', '草坪互动'],
      ['rider', '电动车', '逸仙道'],
      ['custom', '形象库', '草坪互动'],
      ['sport', '运动服', '草坪互动'],
      ['reading', '阅览区'],
      ['books', '图书馆书库'],
      ['atrium', '图书馆中庭'],
      ['studio', '公教 A103'],
      ['balcony', '明德园宿舍'],
      ['senate', '会议室'],
      ['lecture', '阶梯教室'],
      ['theatre', '讲学厅'],
      ['stacks', '信管文库'],
      ['dining', '三饭主厅'],
      ['booth', '食堂卡座', '三饭主厅'],
      ['twin', '格致园客房'],
      ['seminar', '筱园 C202'],
      ['mockcourt', '模拟法庭'],
    ]
  : [
      ['arch', '逸仙道', '逸仙道'],
      ['library', '图书馆北门', '图书馆北门正面'],
      ['avenue', '林荫道', '公教楼林荫道'],
      ['court', '公教楼', '公教楼西入口'],
      ['east', '教学区东侧', '公教楼东侧'],
      ['lake', '湖边弯道', '湖边弯道'],
      ['flank', '东侧下坡', '东侧下坡'],
      ['dorm', '至善园', '至善园'],
      ['south', '图书馆南门', '南门全景'],
    ]
const pairs = []
for (const [key, name, link] of living ? livingViews : scenes) {
  if (!stats.every((s) => s[key])) continue
  const images = await Promise.all(
    [before, after].map(
      async (label) =>
        'data:image/jpeg;base64,' + (await readFile(folder(label) + key + '.jpg')).toString('base64'),
    ),
  )
  const caption = inside
    ? rooms[key]
      ? '固定机位实机取景。进入漫游可前往' + (link ?? rooms[key]) + '。'
      : '游戏原模型与新模型在相同灯光下的对比。进入漫游后可在地图中打开形象库。'
    : '拖动分界线查看同一机位的变化。画面取自游戏，已隐藏人物和界面。'
  pairs.push({ name, link: link ?? rooms[key], images, caption })
}
assert.ok(pairs.length, '没有相同机位')
const title = living ? '生活区道路对比' : inside ? '室内与人物对比' : '校园日景对比'
const html = (await readFile('test/compareViews.html', 'utf8')).replaceAll('校园日景对比', title)
const output = 'dist/' + title + '.html'
await writeFile(
  output,
  html.replace('/*__PAIRS__*/ []', () => JSON.stringify(pairs)),
)
console.log(output, pairs.length + ' 组画面')
