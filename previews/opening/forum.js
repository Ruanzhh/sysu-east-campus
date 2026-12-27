// The whole phone is driven by room time, including swipes and notifications.
const replies = [
  ['匿名', '17:42', '这个好像是真的，好多人都说深夜经过三饭的时候，偶尔能听见楼上传来打麻将的声音。'],
  ['匿名', '17:48', '瞎扯吧，在东校待了三年，第一次听说三饭还有麻将房。'],
  ['匿名', '17:56', '还真有，就在三楼学生活动中心里面。以前有个麻将社，后来解散了，桌子一直没搬走，偶尔办活动的时候还会开放。'],
  ['匿名', '18:03', '这帖子怎么又被翻出来了哈哈哈，每年快放假的时候都能刷到。'],
  ['匿名', '18:12', '估计就是有人偷偷进去打牌吧，那扇门经常没锁，我们上星期还进去玩过。'],
  ['匿名', '02:00', '你们下次去的时候，能叫上我吗？'],
]
export const invitationAt = 36
const invitation = '大伙，我发现三饭楼上还真有个麻将房，门都没锁。反正明天就放假了，今晚要不要去搓两把？'
const answers = ['走啊', '1', '我也来', '几点？', '算我一个', '好久没打了哈哈哈']

// The same round and playback time always produce the same chat on seek.
export function chatLines(cast, seed) {
  const pool = [...answers]
  let state = seed >>> 0
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  let at = invitationAt
  return cast.map((player, i) => {
    if (!i) return { player, at, text: invitation }
    at += .95 + random() * .32
    return { player, at, text: pool.splice(Math.floor(random() * pool.length), 1)[0] }
  })
}

export function forum(messages, portrait) {
  const root = document.createElement('section')
  root.id = 'treeHole'
  root.innerHTML = `<style>
#treeHole{color-scheme:dark;--screen:#101417;--panel:#191f23;--bar:#20262b;--line:#333b40;--muted:#a1adb2;--accent:#80d7b7;position:absolute;inset:0;overflow:hidden;z-index:2;pointer-events:none;font: min(1vw,2.1vh)/1.52 system-ui,sans-serif;text-align:left}
#treeHole *{box-sizing:border-box}
#treeHole article{position:absolute;left:50%;top:50%;width:24em;height:43.6em;border-radius:2.3em;border:.44em solid #070a0c;box-shadow:0 0 0 .12em #697273,0 2em 6em #17100ebb;overflow:hidden;background:var(--screen);color:#dce3e6}
#treeHole header{height:2.45em;padding:.58em 1.8em;background:var(--bar);font-weight:650}
#treeHole header:after{content:'';position:absolute;left:38%;width:24%;height:1.25em;border-radius:2em;background:#030506}
#treeHole header span{float:right}
#treeHole nav{background:var(--bar);font-weight:650;text-align:center;padding:.52em 1em;border-bottom:1px solid var(--line);font-size:1.23em}
#treeHole nav:before{content:'‹';float:left}#treeHole nav:after{content:'···';float:right}
#treeHole .viewport{height:35em;overflow:hidden}
#treeHole .post{padding:1.25em;background:var(--panel);margin-bottom:.48em}
#treeHole .tag{color:var(--accent);font-size:1em;letter-spacing:.08em}
#treeHole h2{color:#f1f4f4;font-size:1.55em;margin:.65em 0;line-height:1.36}
#treeHole .muted{color:var(--muted);font-size:.97em}
#treeHole .copy{font-size:1.22em;margin:.8em 0 0}
#treeHole .thread{background:var(--panel);padding:1em 1.25em}
#treeHole .reply{border-bottom:1px solid var(--line);padding:.68em 0}
#treeHole .reply div+div{font-size:1.15em;margin-top:.18em}
#treeHole .thread p{color:var(--muted);text-align:center}
#treeHole .chat{position:absolute;inset:2.45em 0 0;background:var(--screen);display:flex;flex-direction:column}
#treeHole .history{flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;padding:0 1em .7em}
#treeHole .time{color:var(--muted);text-align:center;margin-bottom:.65em}
#treeHole .message{display:flex;gap:.62em;align-items:flex-start;margin:.26em 0}
#treeHole .message.mine{flex-direction:row-reverse}
#treeHole .avatar{width:2.85em;height:2.85em;border-radius:.58em}
#treeHole .who{font-size:.9em;color:var(--muted);max-width:16em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#treeHole .bubble{background:#2b343b;padding:.48em .74em;border-radius:.1em .7em .7em .7em;font-size:1.16em;line-height:1.4;max-width:14.2em}
#treeHole .history.crowded .message{margin:.12em 0}
#treeHole .history.crowded .bubble{padding:.36em .7em}
#treeHole .mine .bubble{background:#205e4c;color:#ebfbf3;border-radius:.7em .1em .7em .7em}
#treeHole .compose{display:flex;align-items:center;gap:.6em;padding:.8em .85em 1.7em;background:var(--bar)}
#treeHole .input{flex:1;padding:.55em .65em;color:#e3ece9;background:#30383e;border-radius:.55em;font-size:1.2em}
#treeHole .caret{display:inline-block;vertical-align:-.13em;width:.1em;height:1.1em;background:var(--accent)}
#treeHole .send{padding:.58em .9em;border-radius:.5em;background:#276f59;color:#effaf5}
#treeHole .screenOff{position:absolute;inset:0;background:#090c0e}
#treeHole .home{position:absolute;bottom:.55em;left:33%;width:34%;height:.32em;background:#c0c8cb;border-radius:.4em}
</style><article>
<header>18:42<span>▂▄▆　86%</span></header><nav>东校树洞</nav>
<div class="viewport"><div class="feed"><div class="post">
<div class="tag">校园杂谈　 /　旧帖</div><h2>你们听说过「一人麻将」这种招灵仪式吗？</h2>
<div class="muted">匿名用户　 ·　 2021 年 7 月 9 日　17:35</div>
<div class="copy">据说，在凌晨两点，一个人坐在麻将桌前，每打出一张牌，就换到下一个座位。<br><br>打着打着，就会有人替你出牌。<br><br>听说我们学校以前有个学生，在放假前的最后一天试过。<br><br>他成功招来了「它们」。<br>可他自己，也永远留在了学校里。</div></div>
<div class="thread"><strong>全部回复　<span>${replies.length}</span></strong>
${replies.map(([who, at, text], i) => `<div class="reply"><div class="muted">#${i + 1}　${who}　 ·　 ${at}</div><div>${text}</div></div>`).join('')}
<p>没有更多回复了</p>
</div></div></div>
<section class="chat"><nav>群聊</nav>
<div class="history"><div class="time">今天　18:42</div></div>
<div class="compose"><div class="input"><span></span><i class="caret"></i></div><div class="send">发送</div></div>
</section>
<div class="home"></div><div class="screenOff"></div></article>`
  document.body.append(root)
  const find = (name) => root.querySelector(name)
  const phone = find('article'),
    feed = find('.feed')
  const chat = find('.chat')
  const history = find('.history')
  history.classList.toggle('crowded', messages.length >= 6)
  const rows = messages.map(({ player, text }, index) => {
    const row = document.createElement('div')
    row.className = index ? 'message' : 'message mine'
    row.innerHTML = '<img class="avatar" alt=""><div><div class="who"></div><div class="bubble"></div></div>'
    row.querySelector('img').src = portrait(player, index)
    row.querySelector('.who').textContent = index ? player.name || '同学' : ''
    row.querySelector('.bubble').textContent = text
    history.append(row)
    return row
  })
  const input = find('.input span')
  const caret = find('.caret')
  const off = find('.screenOff')
  function draw(t) {
    root.hidden = t == null
    if (root.hidden) return
    const move = (a, b) => {
      const p = Math.min(1, Math.max(0, (t - a) / (b - a)))
      return p * p * (3 - 2 * p)
    }
    const lift = move(1.7, 3)
    phone.style.transform = `translate(-50%,${75 - 125 * lift + 8 * move(43.5, 44.4)}%) rotate(${(1 - lift) * 8 + 0.38 * Math.sin(t * 0.7)}deg)`
    phone.style.opacity = 1 - move(43.5, 44.4)
    chat.style.transform = 'translateX(' + (1 - move(30, 30.5)) * 100 + '%)'
    const typed = Math.floor(invitation.length * Math.max(0, Math.min(1, (t - 30.72) / 4.58)))
    input.textContent = t < invitationAt ? invitation.slice(0, typed) : ''
    caret.style.opacity = t < invitationAt && t >= 30.5 ? 1 : 0
    rows.forEach((row, i) => {
      const at = messages[i].at
      row.style.display = t >= at ? 'flex' : 'none'
      const appear = move(at, at + .18)
      row.style.opacity = appear
      row.style.transform = 'translateY(' + (1 - appear) * .55 + 'em)'
    })
    off.style.opacity = move(43.55, 43.7)
    const progress = 0.48 * move(13, 14.3) + 0.32 * move(19, 20.2) + 0.20 * move(25, 26.2)
    feed.style.transform =
      'translateY(' + Math.min(0, feed.parentElement.clientHeight - feed.offsetHeight) * progress + 'px)'
  }
  draw(null)
  return draw
}
