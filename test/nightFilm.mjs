import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'
import { launchGameBrowser } from './browser.js'

const source = readFileSync('previews/endings/film.js', 'utf8')
const code = (
  await build({
    stdin: {
      contents:
        source.slice(0, source.lastIndexOf('if (live) {')) +
        `
import {tileFaces} from '../opening/room.js'
window.testFilm = (id,t) => {
  draw(id,t)
  return {caption:caption.textContent, camera:cam.position.toArray(), time:led.dataset.time, clock:hands.map(hand=>hand.rotation.z), shadowCard:!!stranger.card||!!walkers[3].card, eyes:[stranger,walkers[3],riders[3]].some(a=>a.eyes || a.eyeInk),
    pass:riders[3].card?.visible, riders:riders.filter(a=>a.p.visible).length,
    order:plays[4].map(([seat])=>seat), people:people.map(a=>a.p.visible),
    chair:chairs[window.screening.cast.length === 1 ? 0 : 3].visible,pos:stranger.p.position.toArray().map(x=>Math.round(x)), faces:tileFaces.filter(a=>a.featured).map(a=>a.dealt.uuid)}
}`,
      resolveDir: 'previews/endings',
    },
    bundle: true,
    write: false,
  })
).outputFiles[0].text
const browser = await launchGameBrowser()
try {
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const page = await browser.newPage({ viewport: { width: 504, height: 240 } })
    page.on('pageerror', (e) => console.error(e.message))
    await page.setContent(
      '<style>body{margin:0}canvas{width:504px}</style><div id="game" hidden></div><main hidden></main><aside></aside><footer></footer>',
    )
    await page.evaluate(
      (n) =>
        (window.screening = {
          cast: Array.from({ length: n }, (_, seat) => ({ seat, name: '玩家' + seat, look: seat % 3 })),
          boarded: [],
          seed: 1003,
          id: n === 4 ? 1 : 4,
        }),
      n,
    )
    await page.addScriptTag({ content: code })
    const invite = await page.evaluate(() => {
      const text = selector => document.querySelector('#treeHole ' + selector).innerText
      window.testFilm(0, 28)
      const old = text('.feed')
      const question = text('.copy')
      const posts = [...document.querySelectorAll('#treeHole .reply')].map(el => el.innerText)
      window.testFilm(0, 33)
      const partial = text('.input span')
      const visible = () => [...document.querySelectorAll('#treeHole .message')].filter(el=>el.offsetHeight)
      window.testFilm(0, 36.5)
      const first = visible().map(el => el.querySelector('.bubble').textContent)
      window.testFilm(0, 43.3)
      const chat = visible().map(el => [el.querySelector('.who').textContent,el.querySelector('.bubble').textContent])
      const history = document.querySelector('#treeHole .history')
      const fits = history.scrollHeight <= history.clientHeight + 1
      window.testFilm(0, 32)
      const reset = visible().length
      window.testFilm(0, 43.3)
      const again = visible().map(el => el.querySelector('.bubble').textContent)
      window.testFilm(0, 44.6)
      if (document.querySelector('#treeHole .title') || document.querySelector('#chapterCard').offsetHeight)
        throw Error('群聊后不应显示片名或章卡')
      window.testFilm(0, 51)
      return {old,question,partial,posts,first,chat,again,reset,fits,line:document.querySelector('aside').textContent}
    })
    assert.match(invite.question, /有人替你出牌/)
    assert.equal(invite.posts.length, 6)
    assert.match(invite.posts.at(-1), /你们下次去的时候，能叫上我吗/)
    assert.match(invite.old,/没有更多回复了/)
    assert.deepEqual(invite.first,['大伙，我发现三饭楼上还真有个麻将房，门都没锁。反正明天就放假了，今晚要不要去搓两把？'])
    assert.ok(invite.partial && invite.first[0].startsWith(invite.partial) && invite.first[0] !== invite.partial)
    assert.equal(invite.chat.length, n)
    assert.equal(invite.reset, 0)
    assert.ok(invite.fits)
    assert.deepEqual(invite.again, invite.chat.map(row=>row[1]))
    assert.equal(new Set(invite.again).size, n)
    invite.chat.slice(1).forEach(([name,answer],i)=>{
      assert.equal(name, '玩家'+(i+1))
      assert.ok(['走啊','1','我也来','几点？','算我一个','好久没打了哈哈哈'].includes(answer))
    })
    assert.match(invite.line,n===1 ? /对面/ : /旁边/)
    if (n === 1) {
      const snap = (id, t) => page.evaluate(([id, t]) => window.testFilm(id, t), [id, t])
      assert.ok((await snap(0, 56)).clock[2] > 0)
      const stopped = (await snap(0, 60)).clock
      assert.deepEqual(stopped, [0, -Math.PI / 3, 0])
      for (const [id, start] of [[0, 60], [2, 12.2], [3, 8.55]]) {
        for (const at of [.62, 1.28, 1.94]) {
          const peak = await snap(id, start + at + .12)
          assert.ok(peak.clock[2] < -.08)
          assert.deepEqual(peak.camera, [.62, 2, -1.36])
          assert.deepEqual((await snap(id, start + at + .43)).clock, stopped)
        }
      }
      assert.equal((await snap(4, 30)).caption, '“差点把你忘了。”')
      assert.equal((await snap(4, 50)).caption, '“该走了，要错过末班车了。”')
      for (const [id, start] of [[1,0],[2,0],[4,73]]) {
        assert.equal((await snap(id, start)).time, '02:00:00')
        assert.equal((await snap(id, start + .85)).time, '02:00:01')
        assert.equal((await snap(id, start + 2)).time, '02:00:02')
        assert.equal((await snap(id, start + 10)).time, '02:00:10')
      }
    }
    if (n > 4) {
      await page.close()
      continue
    }
    if (n === 4) {
      for (const [id, t, title] of [[0,73,'深夜麻将'],[5,26,'暗影随行'],[6,36,'独坐成局'],[7,26,'散场之前']]) {
        const shown = await page.evaluate(([id,t])=>{
          window.testFilm(id,t)
          return document.querySelector('#chapterCard').innerText
        }, [id,t])
        assert.ok(shown.includes(title))
      }
      const bus = await page.evaluate(() => window.testFilm(1, 4))
      assert.equal(bus.riders, n)
      assert.equal(bus.eyes, false)
      assert.equal(bus.pass, undefined)
      await page.close()
      continue
    }
    for (const [id, times] of [
      [0, [47.3, 47.58, 48.12, 48.5, 48.74, 50, 58, 60.8, 68]],
      [2, [19.2, 20.34, 20.95]],
      [3, [9.29, 10.61, 10.98, 14.1, 15.06, 15.66]],
      [4, [3.125, 7.0625, 11, 20.64, 28, 40.08, 40.64, 41.68, 42.29, 45.7, 79, 85, 78]],
    ]) {
      for (const t of times) {
        const v = await page.evaluate(([id, t]) => window.testFilm(id, t), [id, t])
        assert.equal(v.shadowCard, false)
        assert.equal(v.eyes, false)
        if (id === 4 && t >= 78) {
          assert.equal(v.riders, n + 1)
          assert.equal(v.pass, t === 85)
        }
        assert.equal(new Set(v.faces).size, 8)
        assert.ok(v.chair)
        assert.deepEqual(
          v.order,
          [
            [1, 0, 1, 0],
            [1, 3, 0, 1],
            [1, 2, 3, 0],
          ][n - 1],
        )
        if (id === 4 && t < 27) {
          assert.deepEqual(v.people, [false, false, false, true])
          assert.deepEqual(
            v.pos.map((x) => x || 0),
            [
              [0, 0, 1],
              [-1, 0, 0],
              [0, 0, -1],
              [1, 0, 0],
            ][times.indexOf(t)],
          )
        }
        if (id === 4 && t === 28) assert.equal(v.people.filter(Boolean).length, n + 1)
        if (n < 3) await page.screenshot({ path: '/tmp/film-' + n + '-' + id + '-' + t + '.jpg' })
      }
    }
    await page.close()
  }
} finally {
  await browser.close()
}
