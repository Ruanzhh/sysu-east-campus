import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { options } from '../scripts/bundle.js'
import { launchGameBrowser } from './browser.js'
import { walkSlide } from '../src/walkClearance.js'

for (const angle of [0.092, -0.8, 0]) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const [x, z] = walkSlide(
    0,
    0,
    0.7 * c + 0.71 * s,
    -0.7 * s + 0.71 * c,
    (u, v) => u * s + v * c < 0.000001,
    () => [{ x: 0, z: 0, c, s, a: angle, h: 3, w: 8, d: 1 }],
  )
  assert.ok(x * c - z * s > 0.69 && x * s + z * c < 0.000001)
}
const result = await build({
  ...options,
  stdin: {
    contents:
      readFileSync('src/main.js', 'utf8') +
      `
import {worldPoint as toWorld} from './indoorPlan.js'
window.openChart=()=>showMap(true)
window.landing=()=>[interiorAt(x,z,indoorY)?.p.name,indoorY,collision(x,z)]
window.probeCamera=()=>{
 const p=blocks.find(o=>o.name==='至善园 4 号'&&o.floors)
 const stair=p.stairs[0]
 const failures=[]
 const render=gl.render
 gl.render=()=>{}
 let tests=0
 for(const side of [-1,1,-1.78,1.78])for(const depth of [.1,1,2,3.8,4.37]){
 ;[x,z]=toWorld(p,stair.x+side,stair.z-depth)
 indoorY=indoorHeight(x,z,3.58+(side>0?3:0))
 walker.p.position.set(x,indoorY,z)
 for(const direction of [0,Math.PI/2,Math.PI,-Math.PI/2,Math.PI/4,-Math.PI/4]){
 yaw=view=direction+p.a
 tilt=.12;stairCamera=null;cameraReach=undefined
 draw()
 const center=new T.Vector3(x,indoorY+1.35,z).project(cam)
 const b=cam.position
 const hit=Array.from({length:12},(_,i)=>(i+1)/12).some(t=>collision(x+(b.x-x)*t,z+(b.z-z)*t,indoorY+1.35+(b.y-indoorY-1.35)*t,-.52))
 tests++
 if(!walker.p.visible||hit||Math.abs(center.y)>1||Math.abs(center.x)>1)failures.push([side,depth,direction,walker.p.visible,hit,center.y.toFixed(2),b.y.toFixed(2),indoorY])
 }
 }
 ;[x,z]=toWorld(p,stair.x-1,stair.z+.45)
 indoorY=3.58
 keys={KeyW:true}
 let frames=0
 for(const [lateral,depth,height] of [[-1,3.7,5.08],[1,3.7,5.08],[1,-.45,6.58],[1,3.7,5.08],[-1,3.7,5.08],[-1,-.45,3.58]]){
 const [tx,tz]=toWorld(p,stair.x+lateral,stair.z-depth)
 for(let i=0;i<130&&Math.hypot(tx-x,tz-z)>.06;i++){
 yaw=view=Math.atan2(tx-x,tz-z)
 simulate(1/60)
 draw()
 frames++
 const q=new T.Vector3(x,indoorY+1.35,z).project(cam)
 if(!walker.p.visible||Math.abs(q.y)>1||Math.abs(q.x)>1)failures.push([frames,indoorY,q.y])
 }
 if(Math.abs(indoorY-height)>.01||Math.hypot(tx-x,tz-z)>.06)failures.push(['landing',height,indoorY,x-tx,z-tz])
 }
 keys={}
 gl.render=render
 return {tests,frames,failures}
}
`,
    resolveDir: 'src',
  },
  write: false,
})
const browser = await launchGameBrowser()
try {
  const p = await browser.newPage()
  p.on('pageerror', (e) => console.error(e.message))
  await p.goto(new URL('../src/index.html', import.meta.url).href)
  await p.setContent(
    readFileSync('src/index.html', 'utf8').replace('<script src="game.js"></script>', ''),
  )
  await p.addScriptTag({ content: result.outputFiles[0].text })
  await p.evaluate(() => window.openChart())
  await p.fill('#visitQuery', '计算机学院')
  await p.locator('#visitResults button').click({ timeout: 4000 })
  const landing = await p.evaluate(() => window.landing())
  console.log(landing)
  assert.equal(landing[0], '超算中心')
  assert.ok(Math.abs(landing[1] - 13.26) < 0.05 && !landing[2])
  const report = await p.evaluate(() => window.probeCamera())
  console.log(report)
  assert.equal(report.failures.length, 0)
} finally {
  await browser.close()
}
