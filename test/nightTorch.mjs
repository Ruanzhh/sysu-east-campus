import { build } from 'esbuild'
import assert from 'node:assert/strict'
import { launchGameBrowser } from './browser.js'

const bundle = await build({
  stdin: {
    resolveDir: 'src',
    contents: `
      import { T, gl } from './engine.js'
      import { aimTorch, holdGear } from './nightGear.js'
      import { makePerson, animatePerson } from './people.js'
      import { sideView } from './sideView.js'
      const rig = makePerson()
      rig.p.rotation.y = 1.7
      const torch = new T.SpotLight()
      for (const key of ['KeyQ','KeyE']) {
        let offset = 0
        for (let i=0; i<90; i++) {
          offset = sideView({[key]: i < 50}, offset, 1/60)
          const aim = rig.p.rotation.y + offset
          animatePerson(rig, i/5, 8.5)
          holdGear(rig, true, Infinity, torch.position, offset)
          aimTorch(torch,{collision:()=>false},0,0,0,aim,0,true,false,false)
          const lamp = rig.nightGear.lamp
          const axis = new T.Vector3(0,1,0).transformDirection(lamp.matrixWorld)
          const direction = torch.target.position.clone().sub(torch.position).normalize()
          if (!(axis.dot(direction) > .995)) throw Error('lens diverged from beam')
          if (i===49 && Math.abs(offset)!==Math.PI) throw Error('did not turn back')
        }
        if (offset!==0 || rig.p.rotation.y!==1.7) throw Error('did not restore forward direction')
      }
      const room = new T.Scene()
      const beam = new T.SpotLight(0xffedc3, 0, 42, .52, .55, 1.4)
      const wall = new T.Mesh(new T.PlaneGeometry(50,50),new T.MeshLambertMaterial({color:0xfbfafa}))
      wall.rotation.y = Math.PI
      room.add(wall,beam,beam.target,new T.HemisphereLight(0xffffff,0xffffff,.045))
      const eye = new T.PerspectiveCamera(50,1,.01,80)
      gl.setPixelRatio(1)
      gl.setSize(65,65)
      const ctx = gl.getContext()
      const pixel = new Uint8Array(4)
      window.openPath = [0, 0.5, 1].map(indoor => {
        aimTorch(beam,{collision:()=>false},0,0,0,0,indoor,true,false,false)
        return beam.intensity
      })
      window.beamWidth = beam.angle
      window.samples = []
      for (const indoor of [0,1]) for (const lit of [true,false]) {
        const samples = []
        for(const distance of [.55,1,2,4,6]){
          wall.position.z=distance
          beam.position.set(0,1.3,.67)
          const ground={collision:(x,z,y,pad)=>z+.53+pad>=distance}
          aimTorch(beam,ground,0,0,0,0,indoor,lit,false,false)
          if(lit && beam.position.z>=distance) throw Error('light behind wall')
          eye.position.set(0,1.3,0)
          eye.lookAt(0,1.3,1)
          gl.render(room,eye)
          ctx.readPixels(32,32,1,1,ctx.RGBA,ctx.UNSIGNED_BYTE,pixel)
          samples.push(pixel[0])
        }
        window.samples.push({indoor,lit,samples})
      }
    `,
  },
  bundle: true,
  write: false,
})
const browser = await launchGameBrowser()
try {
  const page = await browser.newPage()
  await page.setContent('<div id="game"></div>')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const results = await page.evaluate(() => window.samples)
  const [outdoor, doorway, indoor] = await page.evaluate(() => window.openPath)
  assert.ok(outdoor > 5.6 && outdoor > doorway && doorway > indoor && indoor > 2.72)
  assert.ok(await page.evaluate(() => window.beamWidth > .52 && window.beamWidth < .65))
  console.table(results)
  assert.equal(results.length, 4)
  for (const { lit, samples } of results) {
    assert.ok(Math.max(...samples) - Math.min(...samples) < 12)
    assert.ok(samples.every((value) => (lit ? value > 100 && value < 245 : value < 80)))
  }
} finally {
  await browser.close()
}
