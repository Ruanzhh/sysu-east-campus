import { launchGameBrowser } from './browser.js'
import { build } from 'esbuild'
import assert from 'node:assert/strict'
const browser = await launchGameBrowser()
try {
  const page = await browser.newPage()
  await page.setContent('<body><div id="game"></div></body>')
  const gameplay = await build({
    entryPoints: ['src/nightMusic.js'], globalName: 'gameplay', bundle: true,
    loader: { '.mp3': 'dataurl' }, write: false,
  })
  await page.addScriptTag({ content: gameplay.outputFiles[0].text })
  await page.evaluate(async () => {
    const ctx = new AudioContext()
    await ctx.resume()
    const music = gameplay.nightMusic(() => ctx)
    const playing = new Set()
    const gains = []
    const makeGain = ctx.createGain.bind(ctx)
    ctx.createGain = () => {
      const node = makeGain()
      gains.push(node.gain)
      return node
    }
    const create = ctx.createBufferSource.bind(ctx)
    ctx.createBufferSource = () => {
      const source = create()
      playing.add(source)
      source.onended = () => playing.delete(source)
      return source
    }
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
    async function check(count) {
      for (let n = 0; n < 100 && playing.size !== count; n++) await wait(30)
      if (playing.size !== count) throw Error('Unexpected number of gameplay tracks: ' + playing.size)
    }
    music.update(2, false, 0, false)
    await check(1)
    const bed = [...playing][0]
    await wait(950)
    const normal = gains[0].value
    music.update(2, false, 0, true)
    await wait(850)
    if (!(gains[0].value < normal * .6)) throw Error('Call did not duck exploration music: ' + [normal, gains[0].value, ctx.currentTime,ctx.state])
    music.update(2, true, 0, false)
    await check(2)
    music.update(2, false, 0, true)
    await wait(3200)
    music.update(2, false, 0, false)
    await wait(3100)
    music.update(2, false, 0, false)
    await check(1)
    if (!playing.has(bed) || gains[0].value < normal) throw Error('Exploration track interrupted')
    music.stop()
    await check(0)
    const tracks = new Set()
    for (const stage of [1, 2, 3, 4]) {
      music.update(stage, false, 0, false)
      await check(1)
      const source = [...playing][0]
      if (!source.loop) throw Error('Missing music loop at stage ' + stage)
      tracks.add(source.buffer.getChannelData(0).slice(0, 48000).reduce((sum, v) => sum + v * v, 0))
      music.stop()
      await check(0)
    }
    if (tracks.size !== 4) throw Error('Stages reused the same music')
    await ctx.close()
  })
  const code = (
    await build({
      stdin: {
        contents: `import {foley} from './previews/endings/foley.js';import {durations} from './src/absence/chapters.js';window.render=async(id,offset)=>{
 const ctx=new OfflineAudioContext(2,16000*(durations[id]-offset),16000)
 foley(id,offset,ctx)
 const data=(await ctx.startRendering()).getChannelData(0)
 const rms=(a,b)=>Math.sqrt(data.subarray(a*16000,b*16000).reduce((sum,v)=>sum+v*v,0)/((b-a)*16000))
 const changes={7:[[8,9.8,10.2,10.85],[11,12.3,12.55,13.05],[13.15,13.9,14.1,14.7]],8:[[0,5,14,19]],9:[[0,7,12,20]],10:[[0,7,13,19]],11:[[0,8,17,22]]}
 if(!offset)for(const [a,b,c,d] of changes[id]||[]){
   if(!(rms(a,b)>2*rms(c,d)))throw Error('Missing contrast in scene '+id+' at '+a)
 }
 return data.reduce((peak,v)=>Math.max(peak,Math.abs(v)),0)
 }`,
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
    })
  ).outputFiles[0].text
  await page.addScriptTag({ content: code })
  for (let id = 5; id <= 12; id++) {
    const levels = await page.evaluate(
      async (id) => [await window.render(id, 0), await window.render(id, 11)],
      id,
    )
    console.log(id, levels)
    assert(levels.every((v) => v > 0.005 && v < 1))
  }
  const url = new URL('../previews/剧情过场.html?film=6', import.meta.url).href
  await page.addInitScript(() => {
    window.AudioContext = class extends AudioContext {
      async decodeAudioData(data) {
        const buffer = await super.decodeAudioData(data)
        this.scoreDuration = buffer.duration
        return buffer
      }
      constructor() {
        super()
        window.ctx = this
      }
    }
  })
  await page.goto(url)
  // Chrome may unlock automatically between observing the button and clicking it.
  await page.evaluate(() => {
    if (window.ctx.state === 'suspended')
      document.querySelector('button[style*="translateX"]')?.click()
  })
  await page.waitForFunction(() => window.ctx.state === 'running')
  await page.keyboard.press('Space')
  await page.waitForFunction(() => window.ctx.state === 'suspended')
  await page.keyboard.press('Space')
  await page.waitForFunction(() => window.ctx.state === 'running')
  await page.keyboard.press('ArrowRight')
  await page.waitForFunction(() => window.ctx.state === 'running' && Math.abs(window.ctx.scoreDuration - 34) < .1)
  const endings = new URL('../previews/结局预览.html', import.meta.url).href
  await page.goto(endings)
  await page.locator('[data-film="4"]').click()
  await page.waitForFunction(() => Math.abs(window.ctx.scoreDuration - 78) < .1)
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => window.ctx.state === 'closed')
  await page.addInitScript(() => {
    window.screening = { id: 6, cast: [{ seat: 0, look: 0 }], offset: 1, boarded: [], muted: true }
  })
  await page.goto(new URL('../previews/结局预览.html', import.meta.url).href)
  assert.equal(await page.evaluate(() => !!window.ctx), false)
} finally {
  await browser.close()
}
