import { durations, interludes, replaySeconds } from './chapters.js'
import html from '../../previews/结局预览.html' with { type: 'text' }
// Keep the standalone selector out of live frames, even before JS loads.
// Split the embedded recordings once; each iframe parses just its own cue.
const scores = new Map()
const player = html
  .replace(/<main>[\s\S]*?<\/main>/, '<main hidden></main>')
  .replace(/<script type="audio\/mpeg" id="score-(\d+)"[^>]*>[\s\S]*?<\/script>/g, (tag, id) => {
    scores.set(Number(id), tag)
    return ''
  })
export function movieScore(id){
  const tag=scores.get(id)
  return tag?.slice(tag.indexOf('>')+1,tag.lastIndexOf('</script>'))
}
const chapters = [
  ['开场', '0 校道', '3 树洞旧帖', '14 讨论', '26 留言', '30 群聊', '36 发送邀约', '42 等待回复', '45 牌桌', '47.5 黑手出牌', '49.8 空座', '56.3 时钟', '60 停针', '65 车票', '70.5 重玩·花盆旁'],
  ['全员逃离', '0 电子钟', '2.8 车厢', '6.1 清点', '11 落下的人', '18 远景'],
  ['部分逃离', '0 电子钟', '2.8 车厢', '12 挂钟', '14.9 牌桌', '16.6 出牌', '21.2 黑影'],
  ['全员失败', '0 空站', '8 两点', '11.1 出牌', '16 黑影'],
  [
    '隐藏结局',
    '0 门缝', '6 换座', '13 等待', '20 最后一张', '23 回头',
    '27 重逢', '33 入座', '39 出牌', '47 邀请', '59 路灯',
    '73 电子钟', '75.8 校车', '80 对视', '87 远景',
  ],
  ...interludes,
]
export function cinema(admin, getPlayers, jump, release, audio, capture) {
  const panel = document.createElement('div')
  panel.innerHTML =
    '<p>动画试映 · 仅自己可见</p><select aria-label="剧情"></select> <select aria-label="分镜"></select> <button>试映</button><p>切换本局进度 · 影响全队</p><select aria-label="进度"></select> <button>跳转</button>'
  admin.querySelector('#adminClose').before(panel)
  const [scene, cut, stage] = panel.querySelectorAll('select')
  const [preview, go] = panel.querySelectorAll('button')
  chapters.forEach(([title], i) => scene.add(new Option(title, i)))
  scene.onchange = () =>
    cut.replaceChildren(
      ...chapters[scene.value].slice(1).map((v) => new Option(v.split(' ')[1], parseFloat(v))),
    )
  scene.onchange()
  ;[
    '麻将桌',
    '第一阶段',
    '第二阶段',
    '第三阶段',
    '最终追逐',
    '支线 · 宿舍',
    '支线 · 图书馆',
    '支线 · 实验室',
    '支线 · 三饭',
    '支线 · 门口',
    '支线齐全 · 第三阶段',
    '最终选择',
  ].forEach((v, i) => stage.add(new Option(v, i)))
  go.onclick = () => {
    admin.close()
    jump(+stage.value)
  }
  let screen, timer
  let awaitingFrame = false
  function close() {
    awaitingFrame = false
    clearTimeout(timer)
    screen?.remove()
    screen = null
  }
  function play(id, cast, boarded, offset, end, test = false, skip, seed = 1003, replay = false) {
    close()
    release()
    const wrap = (screen = document.createElement('dialog'))
    wrap.style.cssText =
      'position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:none;overflow:hidden;background:black'
    const iframe = document.createElement('iframe')
    iframe.dataset.scene = id
    iframe.cue = {cast,boarded,offset,seed,replay}
    iframe.style.cssText =
      'width:100%;height:100%;border:none;pointer-events:none;background:black;visibility:hidden'
    iframe.firstFrame = () => {
      iframe.style.visibility = 'visible'
    }
    iframe.finish = () => {
      if (screen === wrap) {
        // Live opening ends on the room clock. Keep the cover until the server advances.
        if (skip) {
          iframe.hidden = true
          return
        }
        close()
        end()
      }
    }
    if (id >= 5) iframe.capture = capture
    const muted = !audio()
    iframe.srcdoc = filmDocument({id,...iframe.cue,muted})
    wrap.append(iframe)
    if (test || skip) {
      const b = document.createElement('button')
      b.style.cssText = 'position:absolute;right:2%;top:3%'
      if (skip || test)
        b.style.cssText +=
          ';color:white;background:#080e19da;border:2px solid white;border-radius:12px;font:bold clamp(18px,2vw,26px)/1.4 system-ui;padding:12px 22px;max-width:94vw;box-shadow:0 4px 24px #0009;cursor:pointer;touch-action:manipulation'
      const shared = id < 8 && cast.length > 1
      const label = id === 0 ? '跳过开场' : '跳过动画'
      b.textContent = test ? '结束试映' : label + (shared ? ' · 全员同意后跳过' : '')
      b.onclick = test
        ? iframe.finish
        : () => {
            b.disabled = true
            b.textContent = shared ? '等待其他玩家…' : '正在跳过…'
            skip()
          }
      wrap.append(b)
    }
    document.body.append(wrap)
    wrap.oncancel = (e) => e.preventDefault()
    wrap.showModal()
    if (!skip)
      timer = setTimeout(iframe.finish, ((replay ? replaySeconds : durations[id]) + 3 - offset) * 1000)
  }
  preview.onclick = () => {
    const cast = getPlayers().map((p) => ({ seat: p.seat, name: p.name, look: p.pose[6], outfit: p.pose[7] }))
    if (+scene.value === 2 && cast.length < 2) cast.push({ seat: -1, look: 3 })
    admin.close()
    play(
      +scene.value,
      cast,
      cast.slice(0, -1).map((p) => p.seat),
      +cut.value,
      () => admin.showModal(),
      true,
      undefined,
      1003,
      +scene.value === 0 && +cut.value === 57.5,
    )
  }
  return {
    play,
    close,
    sync(seconds, paused = false) {
      const iframe = screen?.querySelector('iframe')
      if (!iframe) return
      const received = performance.now()
      iframe.roomPaused = paused
      iframe.roomTime = () => seconds + (paused ? 0 : (performance.now() - received) / 1000)
    },
    resumeRoom() {
      if (!screen) return
      clearTimeout(timer)
      screen.replaceChildren()
      awaitingFrame = true
    },
    roomRendered() {
      if (awaitingFrame) close()
    },
    get open() {
      return !!screen && !awaitingFrame
    },
    enable(v) {
      go.disabled = !v
    },
  }
}

export function filmDocument({id,cast,boarded,offset,seed,muted,replay}) {
  return player
      .replace('</footer>', () => '</footer>' + (muted ? '' : (scores.get(id) || '') + (id === 4 ? scores.get(12) : '')))
      .replace(
        '<body',
        () =>
          '<style>html,body{background:#000}main{display:none!important}</style><script>window.screening=' +
          JSON.stringify({ id, cast, boarded, offset, seed, muted, replay }).replaceAll('<', '\\u003c') +
          '</script><body',
      )
}
export function filmTitle(id){ return chapters[id]?.[0] }
