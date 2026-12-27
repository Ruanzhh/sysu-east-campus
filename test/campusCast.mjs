import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { launchGameBrowser } from './browser.js'

const code = (
  await build({
    stdin: {
      resolveDir: 'src',
      contents: `
    import { gl, scene, cam } from './engine.js'
    import { inDiningRoom, frame, west, third } from './diningPlan.js'
    const inside = (plan,x,z) => {
      const pos=frame(plan,x,z)
      return inDiningRoom(pos.x,pos.z)
    }
    const dining = [inside(west, 10, 10),inside(west, 15, 45),inside(third, 50, 10),
      inside(third, 20, -8),inside(third, 56, 1)]
    import { makeNPC,makeX } from './people.js'
    import { cast } from './campusCast.js'
    import { mistGlimpse } from './nightMist.js'
    const model = a => a.p.children.find(o => o.isSkinnedMesh)
    const actors = cast.map((_,i)=>makeNPC(i))
    const same = makeNPC(0)
    const normal = makeX('normal')
    const mist = mistGlimpse({floorAt:()=>0,collision:()=>false},[])
    cam.position.set(0,1.4,0)
    cam.lookAt(0,1.4,10)
    cam.updateMatrixWorld()
    scene.fog.density = 0.034
    const sprites=()=>scene.children.filter(o=>o.isSprite).length
    const before=sprites()
    mist.reset()
    mist.frame(12,true,0,0,0,0)
    mist.frame(12.7,true,0,0,0,0)
    gl.render(scene,cam)
    const shadow = scene.getObjectByName('X · 雾中剪影')
    const extraSprites=sprites()-before
    const distance = Math.hypot(shadow.position.x,shadow.position.z)
    const opacity = model({p:shadow}).material.opacity
    mist.frame(13.25,true,0,0,0,0)
    gl.render(scene,cam)
    const gaze = shadow.children.find(o=>o.isSkinnedMesh).skeleton.bones[2].rotation.z
    mist.frame(13.4,true,shadow.position.x,shadow.position.z,0,0)
    const hidden = !shadow.visible
    mist.reset()
    mist.frame(20,true,0,0,0,0)
    mist.frame(23,true,0,0,0,0)
    const lingering=shadow.visible && model({p:shadow}).material.opacity > .8
    mist.frame(24,true,0,0,0,0)
    const expired=!shadow.visible
    mist.frame(28.1,true,0,0,0,Math.PI)
    mist.frame(28.8,true,0,0,0,Math.PI)
    window.result = {
      distance, gaze, hidden, expired, lingering, dining, extraSprites, returned:shadow.visible,
      count:new Set(actors.map(a=>model(a).geometry)).size,
      shared:model(same).geometry===model(actors[0]).geometry,
      independent:same.skeleton!==actors[0].skeleton,
      badge:normal.card.visible,
      shadow:!shadow.getObjectByName('card'),
      opaque:opacity
    }
  `,
    },
    bundle: true,
    write: false,
  })
).outputFiles[0].text
const browser = await launchGameBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.setContent('<div id="game"></div>')
  await page.addScriptTag({ content: code })
  const result = await page.evaluate(() => window.result)
  assert.deepEqual(errors, [])
  const { opaque, distance, gaze, hidden, expired, lingering, dining, extraSprites, returned, ...data } = result
  assert.deepEqual(dining, [true, false, true, false, false])
  assert.equal(extraSprites, 0)
  assert.ok(returned)
  assert.ok(distance >= 26 && distance <= 32)
  assert.ok(Math.abs(gaze) > 0.3)
  assert.ok(hidden && lingering && expired)
  assert.ok(opaque > 0.8 && opaque < 0.9)
  assert.deepEqual(data, { count: 12, shared: true, independent: true, badge: true, shadow: true })
  console.log('12 个 NPC 独立外形、模型复用、骨骼隔离及雾中 X 无挂卡检查通过')
} finally {
  await browser.close()
}
