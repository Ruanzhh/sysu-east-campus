// node test/streetscape.js before [library court ...]
// Render the actual static game scene with fixed lenses, including its moving ground patch.
// No HUD, passers-by or follow-camera lag between versions. No hooks in the shipping game.
import { launchGameBrowser } from './browser.js'
import { rooms } from './roomViews.js'
import { livingViews } from './livingViews.js'
import { build } from 'esbuild'
import { options } from '../scripts/bundle.js'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Map coordinates, height above grade (m), yaw from south, upward pitch and vertical FOV (deg).
const indoors = process.argv.includes('--inside')
const living = process.argv.includes('--living')
assert.ok(!(indoors && living), '室内和生活区需要分组取景')
const standard = indoors
  ? rooms
  : {
      library: [730, 496, 3.1, 0, 6.1, 44],
      steps: [742, 544, 1.8, -14, 18, 57],
      flank: [786, 575, 2.3, -20, 4, 55],
      south: [730, 682, 2.25, 180, 13.4, 56],
      court: [781, 422, 2.4, 90, 12, 56],
      facade: [822, 417, 1.95, 134, 12, 57],
      avenue: [779, 490, 2.1, 171, 0, 53],
      east: [911, 455, 2.3, -30, 1, 54],
      ring: [725, 682, 1.75, 89, 0, 53],
      college: [492, 479, 2, 161, 11, 54],
      dorm: [765, 1281, 2, 32, 8, 56],
      lake: [771, 299, 2, 72, -2, 53],
      walk: [752, 465, 1.75, 1, 1, 52],
      arch: [710, 263, 2.5, 176, 2, 52],
      gym: [716, 681, 2, 21, 11, 57],
      plaza: [745, 538, 1.8, -22, 6, 52],
      libraryAir: [668, 462, 68, 27, -23, 52],
    }
const views = living
  ? Object.fromEntries(livingViews.map(([key, , , camera]) => [key, camera]))
  : standard
const [label = 'latest', ...requested] = process.argv
  .slice(2)
  .filter((a) => !['--inside', '--living'].includes(a))
assert.match(label, /^[a-z0-9_-]+$/i)
const dir = 'dist/views/' + label
await mkdir(dir, { recursive: true })
// VIEW_ROOT can point at an unpacked copy of a different revision.
const src = (process.env.VIEW_ROOT || '.') + '/src'
const entry = await readFile(src + '/main.js', 'utf8')
const original = entry.includes('const clouds = group()')
const enhanced = !original && process.env.VIEW_LIGHT !== '1'
const stop = entry.indexOf('\nbake()')
assert.ok(stop > 0)
const camera = indoors
  ? `
  const dining = {'食堂卡座':[18.88,17.92,32,-.094],'窗口近景':[60.09,29.65,-81.5,.185],'三饭主厅':[21.01,20.7,-4,0.21],'三饭打饭窗口':[55.9,27.58,-144,0.191],'二楼四饭':[33.63,21.34,-57,0.154,2]}
  const schoolView = schoolViews.find(v=>v[0]===view)
  const [u,w,heading,angle,storeyIndex=1] = schoolView?.slice(1) || dining[view] || []
  const [a,b] = schoolView ? [u,w] : thirdPoint(u||0,w||0)
  const [,x,z,yaw,tilt,,floor,level] = interiorViews.find(v=>v[0]===view) ||
    [view,U(a),W(b),heading*pi/180,angle,false,storeyIndex,diningHeight(U(a),W(b),0,storey(storeyIndex-1))]
  const inside = interiorAt(x,z,level)
  const school = schoolView && locateSchool(x,z)
  const y=inside?.y??(school ? school.y+(floor-1)*pitchY : level)
  if(!isFinite(y+yaw)) throw new Error('Unknown room '+view)
  const dx=sin(yaw),dz=cos(yaw)
  cam.position.set(x,y+1.58,z)
  cam.lookAt(x+dx,y+1.58+Math.tan(tilt-0.18),z+dz)
  cam.fov=58
  ${
    entry.includes("from './roomLight.js'")
      ? 'illuminate(roomLight,occupiedFloor(inside,x,y,z),x,y,z,false)'
      : `
  roomLight.intensity=inside?min(9,inside.f.height*1.35):0
  roomLight.position.set(x+dx*1.35,y+min(2.65,inside?inside.f.height-1.48:2.65),z+dz*1.35)
`
  }
`
  : `
  const [u,w,h,yaw,pitch,fov]=view
  const x=U(u), z=W(w), a=yaw*pi/180
  cam.position.set(x, grade(z, x)+h, z)
  cam.lookAt(x+sin(a),cam.position.y+Math.tan(pitch*pi/180),z+cos(a))
  cam.fov=fov
`
const capture = `
bake()
const preview=${enhanced ? 'daylightPass(gl)' : 'gl.render.bind(gl)'}
const passes=${enhanced ? 2 : 0}
let counts
scene.onAfterRender=()=>{
  const {calls,triangles}=gl.info.render
  counts={calls,triangles}
}
window.sceneSize = {objects:scene.children.length, instances:scene.children.reduce((s,m)=>s+(m.isInstancedMesh?m.count:0),0), trees:trees.length, blocks:blocks.length}
window.renderView = (view) => {
  ${camera}
  cam.updateProjectionMatrix()
  ${original ? 'sun.position.set(x-46,65,z-34);sun.target.position.set(x,0,z);clouds.position.copy(cam.position)' : 'placeSun(x,z)'}
  sky.position.copy(cam.position)
  sharpen(x,z)
  updateTiles(x,z)
  preview(scene,cam)
  // The two full-screen passes draw one quad each.
  return {calls:counts.calls+passes,triangles:counts.triangles+passes*2,tex:gl.info.memory.textures,pixels:gl.domElement.toDataURL('image/jpeg',0.96)}
}`
const { outputFiles } = await build({
  ...options,
  stdin: { contents: entry.slice(0, stop) + capture, resolveDir: src },
  write: false,
})
const browser = await launchGameBrowser()
try {
  const width = Number(process.env.VIEW_WIDTH || 1152)
  const page = await browser.newPage({ viewport: { width, height: Math.round(width * 0.625) } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const shell = await readFile(src + '/index.html', 'utf8')
  await page.setContent(shell.replace('<script src="game.js"></script>', ''))
  await page.addScriptTag({ content: outputFiles[0].text })
  assert.deepEqual(errors, [])
  const stats = { width, enhanced, size: await page.evaluate(() => window.sceneSize) }
  console.log(stats.size)
  for (const key of requested.length ? requested : Object.keys(views)) {
    assert.ok(Object.hasOwn(views, key))
    const { pixels, ...counts } = await page.evaluate((v) => window.renderView(v), views[key])
    assert.deepEqual(errors, [])
    assert.ok(counts.triangles > 500 && pixels.length > width * 10)
    await writeFile(dir + '/' + key + '.jpg', Buffer.from(pixels.split(',')[1], 'base64'))
    stats[key] = counts
    console.log(key, counts.calls, counts.triangles)
  }
  await writeFile(dir + '/stats.json', JSON.stringify(stats, null, 2))
} finally {
  await browser.close()
}
