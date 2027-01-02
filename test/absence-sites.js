import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { readFileSync } from 'node:fs'
import { launchGameBrowser } from './browser.js'
import { options } from '../scripts/bundle.js'
import { sidePoint, step } from '../src/absence/story.js'
import {inventory, switches, taskPoint, codeTerminals} from '../src/absence/tasks.js'
const pts = Array.from({ length: 6 }, (_, i) => sidePoint(1, i))
pts.push(sidePoint(2, 2))
for (let seed = 0; seed < 6; seed++) {
  const s = {}
  step(s, seed, seed < 4 ? 2 : 3, [0, 1, 2, 3, 4, 5], 1)
  pts.push(...s.spots)
  if (s.team.destination) pts.push(s.team.destination)
}
const stations = new Map()
for (let seed = 1; seed <= 100; seed++)
  for (const p of codeTerminals(seed)) stations.set(p.name,p)
assert.equal(stations.size,12)
pts.push(...stations.values())
const radios = new Map()
for (let seed = 1; seed <= 100; seed++) {
  const point = taskPoint('radio', seed)
  radios.set(point.name, point)
}
assert.equal(radios.size, 4)
const radioSites = [...radios.values(), taskPoint('radio', 1, 2)]
pts.push(...switches, ...radioSites, taskPoint('count',0))
const result = await build({
  ...options,
  stdin: {
    contents:
      readFileSync('src/main.js', 'utf8') +
      `
import {signs as plates} from './engine.js'
import {memoryRoom as showClues} from './absence/room.js'
import {artifact as clueCanvas} from './absence/evidence.js'
import {endingScene as inspectEnding} from './nightEnding.js'
import { hallExits, protectedPassage } from './nightPath.js'
import { onNightStairs } from './nightRules.js'
import { dormDoor718 } from './absence/story.js'
import { mistGlimpse, guideSpot } from './nightMist.js'
window.checkDoorway=()=>{
 const d=dormDoor718
 const hit=interiorAt(d.x,d.z,d.level)
 if(hit?.p.name!=='至善园 4 号'||hit.f.i!==6||collision(d.x,d.z,0,0,d.level))return false
 const glimpse=mistGlimpse({floorAt,collision},[])
 const x=d.x+12*Math.cos(.092),z=d.z-12*Math.sin(.092)
 cam.position.set(x,d.level+1.6,z)
 cam.lookAt(d.x,d.level+1.3,d.z)
 cam.updateMatrixWorld()
 glimpse.reset()
 const tick=(t,a=x,b=z,door=d)=>glimpse.frame(t,true,a,b,d.level,0,null,false,door)
 tick(0)
 tick(.4)
 tick(1)
 const ghost=scene.getObjectByName('X · 雾中剪影')
 if(!ghost?.visible||ghost.position.x!==d.x||ghost.position.z!==d.z)return false
 tick(3.8)
 if(!ghost.visible||ghost.position.z<d.z+3)return false
 tick(4.5)
 if(ghost.visible)return false
 tick(6)
 tick(7)
 if(!ghost.visible)return false
 tick(7.1,d.x+1,d.z)
 if(ghost.visible)return false
 tick(12)
 tick(13)
 if(ghost.visible)return false
 tick(13.1,x,z,null)
 if(ghost.visible)return false
 for(const [side,seed] of [[2,0],[2,1],[3,1]]) {
   const site=guideSpot(side,seed)
   const show=showClues({floorAt})
   show(seed,{side,stage:2,mode:'task',pages:[]})
   const {x:a,z:b,level}=site
   const eyeX=side===2?a-4:a+9, eyeZ=side===2?b-6:b
   if(collision(a,b,0,0,level)||Math.abs(floorAt(a,b,level)-level)>.1||
      !nightZone(a,b,level)||nightZone(a,b,level)!==nightZone(eyeX,eyeZ,level))
      throw Error('鬼影位置或楼层异常 '+JSON.stringify(site))
   cam.position.set(eyeX,level+1.6,eyeZ)
   cam.lookAt(a,level+1.3,b)
   cam.updateMatrixWorld()
   for(const t of [14,14.5,15.2])glimpse.frame(t,true,eyeX,eyeZ,level,0,null,false,site)
   if(!ghost.visible)throw Error('鬼影起点不可见 '+JSON.stringify(site))
   const start=ghost.position.clone()
   glimpse.frame(18.2,true,eyeX,eyeZ,level,0,null,false,site)
   show()
   if(!ghost.visible||start.distanceTo(ghost.position)<3||
      (side===2?Math.abs(ghost.position.x-a)>.01:ghost.position.z>b-3))throw Error('鬼影不可见 '+JSON.stringify(site))
 }
 glimpse.reset()
 return true
}
window.checkEndings=()=>{
 const view=inspectEnding(()=>{})
 const dialog=document.querySelectorAll('#nightEnding')
 const panel=dialog[dialog.length-1]
 const results=[2,1,0,2].map((escaped,i)=>{
   view.show(escaped>0,escaped,false,{story:true,hidden:i===3,cast:[{},{}],escaped})
   const label=panel.querySelector('small').textContent
   const count=panel.querySelector('.passengers strong').textContent
   if (Number(count)!==escaped+Number(i===3)) throw Error('上车人数错误')
   view.close()
   return label
 })
 panel.remove()
 return results
}
window.checkTicket=()=>{
 const wrap=document.createElement('div')
 wrap.style.cssText='position:fixed;inset:0;z-index:99999;display:flex;background:#10252a;justify-content:center;align-items:center;gap:24px'
 const parts=document.createElement('div')
 const full=clueCanvas('ticketFull',1003)
 full.style.width='400px'
 for(const key of ['ticket1','ticket2','ticket3','ticket4']){
   const c=clueCanvas(key,1003)
   if(c.textContent.includes('02:00')!==(key==='ticket1'))throw Error(key)
   if(c.textContent.includes('上车地点：')!==(key==='ticket3')||c.height>=c.width)throw Error(key)
   if(c.textContent.includes(full.textContent.split('上车地点：').at(-1))!==(key==='ticket4'))throw Error(key)
   c.style.cssText='display:block;width:400px'
   parts.append(c)
 }
 wrap.append(parts,full)
 wrap.id='ticketTest'
 document.body.append(wrap)
 return full.width===full.height
}
import {tiles3d as labTiles} from './engine.js'
window.checkStock=({point,seeds})=>{
 const {x,z,level}=point
 const spawn=showClues({floorAt})
 const {f}=interiorAt(x,z,level)
 function count(){
   updateTiles(x,z,false,190,false,level+1.4)
   const tags=new Set(labTiles.filter(o=>o.mesh.visible&&typeof o.chapter==='string').map(o=>o.chapter))
   return [
     ['0:', '1:', 'plant:'].map(key=>[...tags].filter(t=>t.startsWith(key)).length),
     [0.37,1.1,0.34].map(d=>f.walls.filter(w=>w.d===d&&(w.w===2.7||w.w===.55)).length),
     tags.has('overflow')
   ]
 }
 const baseline=count()
 const rows=seeds.map(seed=>{
   spawn(seed,{side:0,stage:1,mode:'task',team:{kind:'count',seed},spots:[point]})
   return count()
 })
 spawn()
 return {baseline,rows,reset:count()}
}
window.labTest=(point)=>{
 const {x,z,level}=point
 const hit=locateSchool(x,z,level)
 if(hit?.w.id!=='B'||hit.floor!==2)throw Error("实验室楼层错误")
 const spawn=showClues({floorAt})
 function count(){
   updateTiles(x,z,false,190,false,level+1.4)
   const tops=[]
   for(const {mesh,room} of labTiles){
     if(!mesh.visible || Math.abs(room-level)>.01) continue
     const a=mesh.instanceMatrix.array
     for(let i=0;i<mesh.count*16;i+=16){
       if(Math.abs(a[i+5]-.088)>.001||Math.abs(a[i+14]-z)>4)continue
       tops.push(Math.abs(a[i+12]-x)<6.3)
     }
   }
   const walls=blocks.filter(w=>w.base===level&&w.w>0&&Math.abs(w.z-z)<4)
   const lab=scene.getObjectByName('memoryDesk3')
   return {
     tables:tops.filter(Boolean).length,
     barriers:walls.filter(w=>Math.abs(w.x-x)<6.3&&w.d===.94).length,
     workstation:!!lab&&lab.visible&&Math.hypot(lab.position.x-x,lab.position.z-z)<.1,
     otherTables:tops.filter(v=>!v).length,
     otherBarriers:walls.filter(w=>Math.abs(w.x-x)>=6.3).length
   }
 }
 const before=count()
 spawn(1,{side:3,stage:2,mode:'task',pages:[]})
 const during=count()
 spawn(1,{side:5,stage:4,back:true,mode:'task',pages:[]})
 const after=count()
 spawn()
 return {before,during,after,reset:count()}
}
window.checkWater=(spot)=>{
 const land=nightLanding(spot)
 if(!land || Math.hypot(land.x-spot.x,land.z-spot.z)>=1.4)return false
 for(let i=0;i<=10;i++){
   const x=land.x-Math.sin(land.heading)*i*.1
   const z=land.z-Math.cos(land.heading)*i*.1
   if(collision(x,z,0,0,spot.level)||Math.abs(indoorHeight(x,z,spot.level)-spot.level)>.1)return false
 }
 return true
}
window.checkDesk=(spot)=>{
 const {x,z,level}=spot
 const spawn=showClues({floorAt})
 const before=new Set(scene.children)
 spawn(1,{side:1,stage:1,mode:'task'})
 const papers=scene.children.find(o=>!before.has(o)&&o.children.length===2)
 const hit=interiorAt(x,z,level)
 const deskX=-hit.p.w+2+.65
 const fits=papers?.children.every(({position:v})=>{
 const point=interiorAt(v.x,v.z,level)
 return Math.abs(point.x-deskX)<.2 && Math.abs(point.z-7.28)<.6 && v.y>level+.784 && v.y<level+.81
 })
 const land=nightLanding(spot)
 const reachable=land && Math.hypot(land.x-x,land.z-z)<1.75 &&
   Math.abs(indoorHeight(land.x,land.z,level)-level)<.1 &&
   [0,.1,.2,.3].every(d=>!collision(land.x-hit.p.s*d,land.z-hit.p.c*d,0,0,level))
 spawn(1,{side:1,stage:1,mode:'task',pages:[1]})
 const single=papers.children.length===1
 const desks=()=>scene.children.filter(o=>o.name?.startsWith('memoryDesk')).length
 spawn(1,{side:3,stage:2,mode:'task',pages:[1,'library',2,'card']})
 const two=desks()===2
 spawn(1,{side:5,stage:4,back:true,mode:'task',pages:[]})
 const chase=desks()===3
 spawn()
 return !!fits&&reachable&&single&&two&&chase&&desks()===0
}
window.checkMap=()=>{
 showMap(true)
 const ctx=$('chart').getContext('2d'), labels=[]
 const original=ctx.fillText
 ctx.fillText=function(label,...args){
 labels.push(String(label).replaceAll(' ',''))
 return original.call(this,label,...args)
 }
 try{chart(true)}finally{ctx.fillText=original}
 for(const hall of ['明德园','至善园','慎思园']){
 if(!labels.includes(hall)||labels.some(v=>v.startsWith(hall)&&v!==hall))throw Error('宿舍标注错误 '+hall)
 }
 if(labels.some(v=>['8','行政会议中心A座','公教楼A栋','公教楼A–B','过街灯杆'].includes(v)))throw Error('地图仍有多余标注')
 const building=blocks.find(b=>b.name==='至善园 4 号')
 const c=$('chart'),box=c.getBoundingClientRect()
 const s=Math.min(box.width/chartFrame.width,box.height/chartFrame.height)
 c.dispatchEvent(new PointerEvent('pointermove',{clientX:box.left+box.width/2+(building.x-chartFrame.x)*s,clientY:box.top+box.height/2+(building.z-chartFrame.z)*s}))
 return [plates.filter(m=>m.userData.doorNumber===718).length,$('buildingHint').textContent]
}
import { stairs3 as lightStairs, frame as stairFrame } from './diningPlan.js'
window.checkShading=()=>{
 for(const flight of lightStairs){
   const pos=stairFrame(flight,-6,1.5)
   const [u,w]=thirdPoint(pos.x,pos.z)
   if(!protectedPassage(U(u), W(w), storey(1)))return false
 }
 for(const flight of lightStairs)for(const lane of [1.5,4.5])for(const d of [.1,2.5,4.6,6.1]){
   const pos=stairFrame(flight,d,lane)
   const [u,w]=thirdPoint(pos.x,pos.z)
   if(!inRoom(U(u),W(w),storey(1),true)||inRoom(U(u),W(w),storey(1)))return false
   if(!onNightStairs(inRoom,U(u),W(w),storey(1)))return false
 }
 const [u,w]=thirdPoint(56,-3.53)
 return !inRoom(U(u),W(w),0,true)
}
window.checkReturn=spot=>{
 const spawn=showClues({floorAt})
 spawn(1,{side:4,stage:4,back:true,mode:'task',pages:[]})
 const land=nightLanding(spot)
 spawn()
 return land && nightZone(land.x,land.z,spot.level)===101 &&
   hallExits.length===7 && hallExits.every(d=>{
     const zone=k=>nightZone(d.x+Math.sin(d.a)*k,d.z+Math.cos(d.a)*k,.45)
     return zone(-1)===0 && zone(.35)===100
   })
}
window.checkStations=stations=>stations.every(({x,z,level})=>
    [-.82,0,.82].every(dx=>!collision(x+dx,z,0,0,level)&&Math.abs(indoorHeight(x+dx,z,level)-level)<.01)
  )
window.nightLabels=()=>{
 const previous=team
 const c=$('chart').getContext('2d'), labels=[]
 const original=c.fillText
 c.fillText=function(name,...args){
   labels.push(name)
   return original.call(this,name,...args)
 }
 try{
   team={car:{},match:{active:true,night:true,horror:{storyTargets:[{name:'筱园 4 号东楼 1F',x:-430,z:250}]},field:{frame:()=>null}},mark(){}}
   renderChart(true,-221,83,0,0,false)
 }finally{team=previous;c.fillText=original}
 return labels
}
window.check=pts=>pts.map(({x,z,level,name})=>{
const hit=interiorAt(x,z,level)
let valid=false
for(let i=-2;i<=2;i+=.5)for(let j=-2;j<=2;j+=.5){
 if(Math.hypot(i,j)>(name==="热水卡"?1.2:name.endsWith("718")?1.6:2.5))continue
 if(Math.abs(floorAt(x+i,z+j,level)-level)<.95&&!collision(x+i,z+j,0,0,level))valid=true
}
return [name,hit?.p.name||locateSchool(x,z,level)?.id,hit?.f.i, floorAt(x,z,level),valid]
})`,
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
  assert.deepEqual(await p.evaluate(() => window.checkEndings()), [
    '结局 1　/　全员逃离',
    '结局 2　/　部分逃离',
    '结局 3　/　全员失败',
    '结局 4　/　隐藏结局',
  ])
  assert.ok(await p.evaluate(()=>window.checkTicket()))
  await p.screenshot({path:'/tmp/square-ticket.jpg'})
  await p.evaluate(()=>document.querySelector('#ticketTest').remove())
  const seeds=[7,61,8712,50091]
  const stock=await p.evaluate(args=>window.checkStock(args),{point:pts.at(-1),seeds})
  console.log(JSON.stringify(stock))
  assert.deepEqual(stock.rows,seeds.map(seed=>[inventory(seed),inventory(seed),false]))
  assert.deepEqual(stock.reset,stock.baseline)
  const lab = await p.evaluate((pt) => window.labTest(pt), pts[3])
  console.log('筱园 2 号 D301', lab)
  assert.ok(lab.before.tables > 0 && lab.before.barriers > 0 && !lab.before.workstation)
  assert.deepEqual(lab.during, { ...lab.before, tables: 0, barriers: 0, workstation: true })
  assert.deepEqual(lab.after, lab.during)
  assert.deepEqual(lab.reset, lab.before)
  assert.ok(await p.evaluate(()=>window.checkShading()), "三饭楼梯与折返平台保持室内光照，门外恢复室外光照")
  assert.ok(await p.evaluate(pt=>window.checkReturn(pt),pts[4]), '小炒桌旁落脚点和七个出入口')
  const indoorStations=[...stations.values(), ...radioSites]
  for (const station of indoorStations)
    assert.ok(await p.evaluate(args=>window.checkStations(args),[station]),station.name+' 装置和主线纸条均可到达')
  const rows = await p.evaluate((pts) => window.check(pts), pts)
  console.table(rows)
  assert.ok(await p.evaluate(pt=>window.checkWater(pt),pts[0]), '热水卡传送点可拾取并能向过道后退一米')
  if (!(await p.evaluate((pt) => window.checkDesk(pt), pts[1])))
    throw Error('718 日记未贴合桌面或无法从过道拾取')
  assert.ok(await p.evaluate(()=>window.checkDoorway()),'718 门前鬼影可重复出现，靠近或离开七楼后消失')
  const [doors, hover] = await p.evaluate(() => window.checkMap())
  console.log(doors, hover)
  await p.screenshot({ path: '/tmp/nightBuildings.jpg' })
  if (!doors || hover !== '至善园 4 号') throw Error('门牌或悬浮标注异常')
  const labels=await p.evaluate(()=>window.nightLabels())
  console.log(labels)
  assert.equal(labels.filter(v=>v==='筱园2号').length,1)
  assert.ok(!labels.some(v=>/D301|日记|实验室|施工绕行/.test(v)))
  assert.ok(!labels.includes('体育场看台'))
  if (rows.some((r) => !r.at(-1))) process.exitCode = 1
} finally {
  await browser.close()
}
