import { renderScores } from './score.mjs'
import { credits } from '../../src/absence/credits.js'
import { readFileSync } from 'node:fs'
// Rebuild the picture without re-encoding the previously mixed soundtrack.
function existingScores() {
  const scores = []
  const html = readFileSync('previews/结局预览.html', 'utf8')
  for (const [,id,data] of html.matchAll(/<script type="audio\/mpeg" id="score-(\d+)">([A-Za-z0-9+/=]+)<\/script>/g)) scores[Number(id)] = data
  for(let i=1;i<=12;i++) if(!scores[i]) throw Error('Missing score '+i)
  return scores
}
const scores = process.argv.includes('--reuse-scores') ? existingScores() : renderScores()
const tracks = (first,last) => scores.map((data,id) => data && id >= first && id <= last ?
  `<script type="audio/mpeg" id="score-${id}">${data}</script>` : '').join('')
import { build } from 'esbuild'
import { writeFileSync } from 'node:fs'
const diaryStyles = readFileSync('previews/diary/ink.css','utf8')
const titles = ['结局预览', '全员逃离', '部分逃离', '全员失败', '隐藏结局']
const js = (
  await build({ entryPoints: ['previews/endings/film.js'], bundle: true, minify: true, write: false })
).outputFiles[0].text.replace(/[ \t]+$/gm, '')
for (const [id, title] of titles.entries()) {
  if (id && process.argv.includes('--game-only')) break
  writeFileSync(
    'previews/' + title + '.html',
    `<!doctype html><html lang="zh"><meta charset=utf-8><meta name=viewport content="width=device-width"><title>凌晨两点 · ${title}</title>
<style>
body{background:#03060b;color:#fff;margin:auto;position:fixed;inset:0;width:min(100vw,210vh);aspect-ratio:2.1;font: min(2vw,4.2vh) serif}
canvas,body:after{width:100%;height:100%;position:absolute;inset:0}body:after{content:"";background:radial-gradient(ellipse,transparent 33%,#01051399);pointer-events:none}
aside,main{position:absolute;text-align:center;bottom:7%;width:100%;z-index:1;letter-spacing:.08em;text-shadow:0 1px 5px black,0 0 12px black}
main{inset:0;background:linear-gradient(145deg,#10242bcd,#05080eef);padding-top:11%}
button{padding:.85em 1.25em;margin:.45em;border:1px solid #e8ddbe66;color:#eee2ce;background:#101d22cc;font:inherit;font-size:.87em;cursor:pointer}
button:hover,button:focus{background:#e8ddbe;color:#101d22}small{font-size:.56em;letter-spacing:.24em;color:#bdd6cd}
h1{font-size:1.8em;font-weight:400;letter-spacing:.2em;margin:.38em 0 .7em}footer{position:absolute;bottom:0;width:100%;height:3px;background:#c9ab77;transform-origin:left;z-index:3}
${diaryStyles}</style><body data-id="${id}"><div id="game" data-film hidden></div><aside></aside><main><small>东校异闻录　 /　凌晨两点</small><h1>${title}</h1>${!id ? '<button data-film="0" data-solo>▶　序章 · 单人群聊</button><button data-film="0">▶　序章 · 多人群聊</button><br>' : ''}${titles.map((t, i) => (i && (!id || id === i) ? '<button data-film="' + i + '">▶　' + t + '</button>' : '')).join('')}<p><small>空格 暂停　·　← → 快进退　·　Esc 返回</small></p>${credits}</main><footer></footer>${tracks(id || 1,id || 12)}${id === 4 ? tracks(12,12) : ""}<script>${js}</script></body></html>`,
  )
}

if (process.argv.includes('--game-only')) process.exit(0)
// One portable preview. Each shot starts with a fresh scene, like the game iframe.
import { interludes } from '../../src/absence/chapters.js'
const links = interludes.map(([name], i) => `<a href="?film=${5 + i}">${name}</a>`).join('')
writeFileSync(
  'previews/剧情过场.html',
  `<!doctype html><html lang="zh"><meta charset=utf-8>
<meta name="viewport" content="width=device-width"><title>凌晨两点 · 剧情过场</title>
<style>body{margin:0;background:#080c11;color:#efe5cb;font:18px system-ui}canvas{position:absolute;inset:0;margin:auto;width:min(100vw,210vh);aspect-ratio:2.1}
main{position:fixed;inset:0;display:grid;place-content:center;background:#0d1821;overflow:auto}
main[hidden]{display:none}a,button{color:#f2dfb8;text-decoration:none;padding:.6em;background:#20313b;margin:3px;border:0;cursor:pointer;font:inherit}a:hover{background:#814736}footer{height:3px;background:#edd9b4;transform-origin:left}button{position:fixed;top:1%;right:1%;z-index:5;font-size:14px}${diaryStyles}</style>
<body><div id="game" data-film hidden></div><aside></aside><main><h2>凌晨两点 · 剧情过场</h2>${links}<p>空格暂停　左右键快进或回退</p>${credits}</main><footer></footer>${tracks(5,12)}
<script>const filmId=Number(new URLSearchParams(location.search).get('film'));document.body.dataset.id='1'</script>
<script>${js}</script><script>if(filmId>=5&&filmId<=12){const b=document.createElement('button');b.textContent='返回选片';b.onclick=()=>location.href=location.pathname;document.body.append(b);window.playShort(filmId)}</script></body></html>`,
)

// Blend two full renders so the silhouette stays uniform across overlapping limbs.
writeFileSync('previews/X渐隐对照.html',`<!doctype html><html lang="zh"><meta charset=utf-8>
<meta name="viewport" content="width=device-width"><title>凌晨两点 · X 渐隐对照</title>
<style>
body{margin:0;background:#090e16;color:#ede4cc;font:16px system-ui;text-align:center}
canvas:not(figure canvas),main,aside,footer{display:none!important}
section{display:flex;justify-content:center;gap:1vw;margin:5vh auto 2vh}
figure{margin:0;width:48vw}canvas{width:100%;display:block;margin:1em auto}
button{background:#243745;color:inherit;border:1px solid #526374;border-radius:6px;padding:.6em 1em;font:inherit}
input{width:45vw;accent-color:#d6b676;vertical-align:middle}output{display:inline-block;width:6em}
@media(max-aspect-ratio:1/1){section{flex-direction:column;align-items:center}figure{width:88vw}}
</style><body data-id="1" data-compare="1"><div id="game" data-film hidden></div><aside></aside><main></main><footer></footer>
<script>${js}</script>
<section><figure>原版 · 纯黑<canvas width="1512" height="720"></canvas></figure>
<figure>试作 · 逐渐透明<canvas width="1512" height="720"></canvas></figure></section>
<button>暂停</button> <input aria-label="进度" type="range" min="0" max="9" step=".01" value="0"> <output></output>
<script>
const source=window.compareSource,[left,right]=document.querySelectorAll('figure canvas'),a=left.getContext('2d'),b=right.getContext('2d')
const slider=document.querySelector('input'),pause=document.querySelector('button')
let playing=true,prev=performance.now(),time=0
function show(){
  window.preview(7,7+Math.min(8.96,time))
  a.drawImage(source,0,0)
  window.noX()
  b.drawImage(source,0,0)
  const x=Math.min(1,Math.max(0,(time-5.4)/2.9))
  const opacity=1-.72*x*x*(3-2*x)
  b.globalAlpha=opacity;b.drawImage(left,0,0);b.globalAlpha=1
  slider.value=time;document.querySelector('output').value='不透明度 '+Math.round(opacity*100)+'%'
}
function toggle(on){playing=on;pause.textContent=on?'暂停':'播放'}
pause.onclick=()=>toggle(!playing)
slider.oninput=()=>{toggle(false);time=+slider.value;show()}
window.onkeydown=e=>{if(e.code==='Space'){e.preventDefault();toggle(!playing)}}
function tick(now){if(playing){time=(time+(now-prev)/1000)%9;show()}prev=now;requestAnimationFrame(tick)}
requestAnimationFrame(tick)
</script></body></html>`)
