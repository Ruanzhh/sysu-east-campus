import { $ } from './engine.js'
import { gates, laps, lapLength, routes, section, clamp, deck } from './skyTrack.js'
import { position, order } from './skyDrive.js'
import { raceMap } from './skyMap.js'
import { liveries } from './skyView.js'
import css from './skyRace.css' with { type: 'text' }

const pad = (n) => String(n).padStart(2, '0')
export function duration(ms) {
  ms = Math.max(0, Math.round(ms))
  return (
    pad(Math.floor(ms / 60000)) +
    ':' +
    pad(Math.floor(ms / 1000) % 60) +
    '.' +
    String(ms % 1000).padStart(3, '0')
  )
}
const set = (id, value) => {
  const el = $(id)
  if (el.textContent !== String(value)) el.textContent = value
}
const carColor = (el, d) => el.style.setProperty('--car', liveries[d.seat])
const keyboard =
  '<span><b>W A S D</b> 驾驶</span><span><b>Shift</b> 漂移</span><span><b>N</b> 氮气</span><span><b>X</b> 小喷</span><span><b>R</b> 复位</span><span><b>M</b> 路线</span>'

export function skyHud() {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const ui = document.createElement('section')
  ui.id = 'circuit'
  ui.hidden = true
  ui.setAttribute('aria-label', '东校飞车')
  ui.innerHTML = `
    <div id="skyTrails"></div><div id="skyTags"></div>
    <section id="skyMenu" class="sky-card">
      <div class="sky-brand"><em></em> EAST CAMPUS　/　SKY GP</div>
      <h1>云上东环</h1>
      <div class="sky-sub">东校飞车 <span>空中环形赛道</span></div>
      <div class="sky-spec"><span><strong>${(lapLength / 1000).toFixed(2)}</strong> km / 圈</span>
        <span><strong>${laps}</strong> 圈</span><span><strong>${gates.length}</strong> 分段</span></div>
      <div id="skyChoice">
        <p>从中央草坪起步，飞越图书馆。走左侧粉色窄桥抄近道，落地按小喷抢回速度。</p>
        <div class="sky-actions" id="skyCars" role="group" aria-label="参赛座驾">
          <button id="skyGT"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 15 2-6 4-1 4-4h5l3 5 2 2v5h-2M3 13h3m12 0h3M9 16h6"/><circle cx="6.5" cy="16" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>木棉 GT</button>
          <button id="skyX1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 4 6v6l5 5 5-5V9l4-6-9 4-9-4Zm4 7 5 2 5-2m-5 2v4M4 10v5m16-5v5"/></svg>白鹭 X1</button>
        </div>
        <button id="skySolo" class="sky-hot">单人练习 <small>对战 3 辆电脑车</small></button>
        <button id="skyFriends">好友竞速 <small id="skyFriendLabel">2 – 6 人</small></button>
      </div>
      <div id="skyLobby" hidden>
        <div id="skyReady"></div><div id="skyRoster"></div>
        <button id="skyStart" class="sky-hot">开始比赛</button>
        <div class="sky-actions"><button id="skyInvite">复制邀请链接</button><button id="skyLeave">取消报名</button></div>
      </div>
      <div id="skyNote" role="status"></div>
      <div class="sky-actions sky-back"><button id="skyShowMap">全程路线</button><button id="skyBack">返回校园</button></div>
    </section>
    <div id="skyKeys">${keyboard}</div>
    <section id="skyDash" hidden>
      <div id="skyBoard" class="sky-card">
        <div id="skyTiming">
          <div id="skyPlace"><strong id="skyRank">1</strong><span id="skyCount"> / 4</span></div>
          <div><div id="skyLap"></div><time id="skyTime"></time></div>
        </div>
        <div id="skyLive"></div>
      </div>
      <div id="skyProgress">
        <span id="skyStage"></span><span id="skyTarget"></span>
        <div><i id="skyBar"></i></div>
      </div>
      <div id="skyTop"><button id="skyPause" aria-label="比赛菜单">Ⅱ</button><button id="skySmall" aria-label="放大路线"><canvas id="skyRadar"></canvas></button></div>
      <div id="skyGuide"></div><div id="skyFlag" role="status"></div>
      <div id="skyLimit"></div>
      <div id="skySpeedo">
        <div id="skyState"></div>
        <div id="skyVel"><strong id="skySpeed">000</strong> <b>km/h</b></div>
        <div class="sky-charge"><small>N₂O</small><em><i id="skyTank1"></i></em><em><i id="skyTank2"></i></em></div>
      </div>
      <div id="skyControls">
        <div class="sky-steer"><button data-drive="left" aria-label="向左">◀</button><button data-drive="right" aria-label="向右">▶</button></div>
        <div class="sky-pedals">
          <button data-drive="recover">复位</button><button data-drive="spray">小喷</button><button data-drive="nitro">氮气</button>
          <button data-drive="brake">刹车</button><button data-drive="drift">漂移</button><button data-drive="gas">油门</button>
        </div>
      </div>
      <div id="skyPrompt" class="sky-card" hidden>
        <h2 id="skyPauseTitle"></h2>
        <p id="skyRule"></p>
        <button id="skyResume" class="sky-hot">继续比赛</button>
        <button id="skyRestart">重新发车</button>
        <button id="skyRetire">退出比赛</button>
      </div>
    </section>
    <button id="skyAtlas" class="sky-card" aria-label="全程路线，点击收起">
      <div class="sky-brand"><em></em> 全程路线 <small>COURSE MAP</small></div>
      <canvas id="skyChart"></canvas>
      <div id="skyLegend"><span>● 加速</span><span>▲ 飞跃</span><span>━ 捷径</span></div>
      <div id="skyCollapse">点击收起</div>
    </button>
    <section id="skyResults" class="sky-card" hidden>
      <div class="sky-brand"><em></em> 云上东环　/　FINAL RESULTS</div>
      <h2 id="skyTitle"></h2><div id="skyBest"></div>
      <div id="skyTable"></div>
      <div id="skySummary"></div>
      <div class="sky-actions"><button id="skyExit">返回校园</button><button id="skyAgain" class="sky-hot">再来一局</button></div>
      <div role="status" id="skyRetry"></div>
    </section>
  `
  document.body.append(ui)
  let full,
    radar,
    lastMap = 0,
    listing,
    gridKey,
    phase
  const live = []
  for (let i = 0; i < 6; i++) {
    const row = document.createElement('div')
    row.innerHTML = '<b></b><span></span><small></small>'
    $('skyLive').append(row)
    live.push(row)
  }
  function show(screen) {
    phase = screen
    ui.hidden = !phase
    document.body.classList.toggle('sky-mode', !!phase)
    if (!phase) return
    ui.dataset.phase = phase
    $('skyMenu').hidden = phase !== 'menu' && phase !== 'lobby'
    $('skyChoice').hidden = phase !== 'menu'
    $('skyLobby').hidden = phase !== 'lobby'
    $('skyBack').hidden = phase === 'lobby'
    $('skyDash').hidden = phase !== 'race'
    $('skyKeys').hidden = phase === 'result' || phase === 'lobby'
    $('skyResults').hidden = phase !== 'result'
    $('skyPrompt').hidden = true
    ui.classList.remove('boost', 'paused', 'big-map', 'flying', 'x1-finish')
    $('skyAtlas').hidden = $('skyMenu').hidden
    set('skyNote', '')
    set('skyRetry', '')
    listing = gridKey = ''
    if (!full) {
      full = raceMap($('skyChart'))
      radar = raceMap($('skyRadar'), true)
    } else if (!$('skyMenu').hidden) full()
  }
  function map(enable) {
    ui.classList.toggle('big-map', enable)
    $('skyAtlas').hidden = $('skyMenu').hidden && !enable
    lastMap = 0
  }
  function room(s, id, connected, pending) {
    const waiting = s?.phase === 'lobby'
    const busy = s?.phase === 'race'
    const member = s?.drivers?.some((d) => d.id === id && !d.out)
    set(
      'flightParty',
      waiting
        ? '东校飞车 · ' + s.drivers.length + ' 人待发车'
        : busy
          ? '东校飞车 · 竞速中'
          : '东校飞车 · 好友竞速',
    )
    if (phase !== 'menu' && phase !== 'lobby' && phase !== 'result') return
    set(
      'skyFriendLabel',
      !__ROOMS__
        ? '前往联机版'
        : !connected
          ? '创建邀请房间'
          : waiting
            ? s.drivers.length + ' 人已报名'
            : busy
              ? member
                ? '返回比赛'
                : '比赛进行中'
              : '2 – 6 人  /  报名',
    )
    $('skyGT').disabled = $('skyX1').disabled = !!pending
    $('skySolo').disabled = !!pending
    $('skyFriends').disabled = !!pending || !!(busy && !member)
    $('skyAgain').disabled = !!pending
    if (phase !== 'lobby' || !waiting) return
    const lead = s.drivers[0].id === id
    const count = s.drivers.length
    set('skyReady', '已报名　' + count + ' / 6　·　' + (lead ? '你负责发车' : '等待发起人发车'))
    $('skyStart').disabled = !!pending || !lead || count < 2
    $('skyLeave').disabled = !!pending
    set('skyStart', count < 2 ? '等待好友报名' : !lead ? '等待发车' : pending ? '正在准备…' : '开始比赛')
    const key = JSON.stringify(s.drivers)
    if (key === gridKey) return
    gridKey = key
    $('skyRoster').replaceChildren()
    for (const [i, d] of s.drivers.entries()) {
      const el = document.createElement('div')
      carColor(el, d)
      const car = document.createElement('small')
      car.textContent = d.egret ? 'X1' : 'GT'
      const name = document.createElement('span')
      name.textContent = i + 1 + '  ' + d.name + (d.id === id ? ' · 我' : '')
      el.append(name, car)
      $('skyRoster').append(el)
    }
  }
  function prompt(open, online, finished) {
    ui.classList.toggle('paused', open)
    $('skyPrompt').hidden = !open
    set('skyPauseTitle', online ? '好友竞速' : '已暂停')
    set(
      'skyRule',
      online
        ? finished
          ? '你已冲线，可以继续观看其他车手。'
          : '联机比赛仍在计时，退出将记为退赛。'
        : '按住油门和方向键，入弯按 Shift 漂移，松开后按 X 小喷。落地也可小喷。',
    )
    $('skyRestart').hidden = online
    set('skyResume', finished ? '继续观赛' : '继续比赛')
    set('skyRetire', online && !finished ? '确认退赛' : '返回赛道大厅')
  }
  function guide(c, elapsed, egret) {
    if (c.recovery) return '正在复位　' + c.recovery.toFixed(1) + ' s'
    if (c.hit > 0.21) return '擦碰护栏　回正方向'
    if (c.air) return (egret ? '掠翼飞行　' : '飞跃　') + c.air.toFixed(2) + ' s'
    if (c.land || c.gear.sprays) return c.land ? '落地小喷  ·  X' : '小喷 × ' + c.gear.sprays + '  ·  X'
    const { road, s, d } = position(c)
    const fork = !road.id && routes.find((r) => r.id && r.entry > s && r.entry - s < 138)
    if (fork) return '↖ 左侧捷径　' + Math.ceil(fork.entry - s) + ' m'
    const jump = road.jumps.find((j) => j.s > d && j.s - d < 90)
    if (jump) return '▲ 断桥　' + Math.ceil(jump.s - d) + ' m　保持加速'
    if (c.times.length === 1 && elapsed - c.times[0] < 2260) return '最后一圈　' + duration(c.times[0])
    const bend = deck(road, d + Math.max(12, c.speed * 1.12)).curve
    if (Math.abs(c.lane) > 9.5) return c.lane > 0 ? '左侧蹭墙　向右回正' : '右侧蹭墙　向左回正'
    if (Math.abs(bend) > 0.01) return bend > 0 ? '↰　前方左弯' : '前方右弯　↱'
    return ''
  }
  function update(run, elapsed, focus, now) {
    const me = run.mine.car
    const c = focus.car
    const { s, road } = position(c)
    const g = c.gear
    const sorted = run.drivers.slice().sort(order)
    const rank = sorted.indexOf(run.mine) + 1
    set('skyRank', rank)
    set('skyCount', ' / ' + sorted.length)
    set('skyLap', 'LAP　' + Math.min(me.times.length + 1, laps) + ' / ' + laps)
    set('skyTime', duration(me.finish || Math.min(run.limit, elapsed)))
    set('skySpeed', String(Math.round(c.speed * 3.6)).padStart(3, '0'))
    const split = section(s)
    const next = gates[(split + 1) % gates.length]
    set('skyStage', road.id ? road.name : pad(split + 1) + '　' + gates[split].name)
    set('skyTarget', '▸　' + (next.s ? next.name : !c.times.length ? '下一圈' : '终点'))
    $('skyBar').style.width = (c.finish ? 100 : clamp((s / lapLength) * 100, 0, 100)) + '%'
    set(
      'skyGuide',
      me.finish
        ? focus === run.mine
          ? '已冲线 · 等待结算'
          : '已冲线 · 观赛 ' + focus.name
        : elapsed < 0
          ? (focus.egret ? '白鹭 X1' : '木棉 GT') + ' · 按住油门准备发车'
          : guide(c, elapsed, focus.egret),
    )
    set('skyFlag', elapsed < 0 ? Math.min(3, Math.ceil(-elapsed / 1000)) : elapsed < 850 ? 'GO!' : '')
    const left = Math.max(0, Math.ceil((run.limit - elapsed) / 1000))
    set('skyLimit', left <= 35 ? (left ? '剩余 ' + left + ' 秒' : '正在结算…') : '')
    for (let i = 0; i < 2; i++)
      $('skyTank' + (1 + i)).style.width = clamp((g.charge - i) * 100, 0, 100) + '%'
    const power = !!(g.nitro || g.boost || c.rush)
    ui.classList.toggle('boost', power)
    ui.classList.toggle('flying', !!c.air)
    set(
      'skyState',
      g.nitro
        ? '氮气 ' + g.nitro.toFixed(1) + ' s'
        : c.rush
          ? '加速带'
          : g.boost
            ? '小喷推进'
            : g.drift
              ? '漂移集气'
              : g.charge >= 1
                ? '氮气就绪'
                : '',
    )
    const key = sorted.map((d) => d.id + '.' + d.out).join(',')
    for (let i = 0; i < live.length; i++) {
      const row = live[i],
        d = sorted[i]
      if (listing !== key) {
        row.hidden = !d
        if (!d) continue
        carColor(row, d)
        row.classList.toggle('mine', d === run.mine)
        row.firstChild.textContent = i + 1
        row.children[1].textContent = d.name
      }
      if (!d) continue
      const delta = Math.round(d.car.distance - me.distance)
      const note = d.car.finish
        ? '冲线'
        : d.out
          ? '退赛'
          : d === run.mine
            ? '我'
            : (delta > 0 ? '+' : '') + delta + ' m'
      if (row.lastChild.textContent !== note) row.lastChild.textContent = note
    }
    listing = key
    if (now - lastMap > 50) {
      radar(run.drivers, focus.id)
      if (!$('skyAtlas').hidden) full(run.drivers, focus.id)
      lastMap = now
    }
  }
  function results(run) {
    const me = run.mine.car
    ui.classList.toggle('x1-finish', !!run.mine.egret && !!me.finish)
    const sorted = run.drivers.slice().sort(order)
    const winner = sorted[0]
    const rank = sorted.indexOf(run.mine) + 1
    set('skyTitle', !me.finish ? '未完赛' : rank === 1 ? '冠军！' : '第 ' + rank + ' 名')
    let best = 0
    if (me.finish)
      try {
        const key = 'east_sky_circuit_01'
        best = Number(localStorage.getItem(key)) || 0
        if (!best || best > me.finish) localStorage.setItem(key, String(me.finish))
      } catch {}
    set(
      'skyBest',
      me.finish
        ? best && best <= me.finish
          ? '个人最佳　' + duration(best)
          : '个人新纪录　' + duration(me.finish)
        : winner.car.finish
          ? '冠军　' + winner.name + '　' + duration(winner.car.finish)
          : '本场没有车手冲线',
    )
    $('skyTable').replaceChildren()
    const row = (fields, d) => {
      const el = document.createElement('div')
      if (d) {
        carColor(el, d)
        el.classList.toggle('mine', d === run.mine)
      }
      for (const text of fields) {
        const cell = document.createElement('span')
        cell.textContent = text
        el.append(cell)
      }
      $('skyTable').append(el)
    }
    row(['名次', '车手', '首圈', '次圈', '成绩'])
    sorted.forEach((d, i) => {
      const c = d.car
      const times = [0, 1].map((n) => (c.times[n] ? duration(c.times[n]) : '—'))
      row(
        [
          c.finish ? pad(i + 1) : '—',
          d.name + (d === run.mine && run.id ? ' · 我' : '') + (d.egret ? ' · X1' : ''),
          ...times,
          c.finish ? duration(c.finish) : d.retired ? '退赛' : '超时',
        ],
        d,
      )
    })
    set(
      'skySummary',
      '飞跃 ' +
        me.launches +
        ' 次　·　捷径 ' +
        me.cuts +
        ' 次　·　加速带 ' +
        me.pads +
        ' 次　·　复位 ' +
        me.resets +
        ' 次',
    )
  }
  return { ui, show, map, room, prompt, update, results }
}
