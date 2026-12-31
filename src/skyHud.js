import { $ } from './engine.js'
import { doubleSpraySkid } from './gtDrive.js'
import { course, nextCourse, upcoming, laps, section, clamp, deck } from './skyTrack.js'
import { position, order, hz } from './skyDrive.js'
import { items, shieldTime, incoming, targetOf, nextBox, hazardAhead } from './skyItems.js'
import { drawIcon } from './skyItemView.js'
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
  '<span><b>W A S D</b> 驾驶</span><span><b>Shift</b> 漂移</span><span><b>N</b> 氮气</span><span><b>X</b> 小喷</span><span><b>M</b> 路线</span>'
const musicButton = `<button class="sky-music-open" aria-haspopup="dialog" aria-controls="skyMusic">
  <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 7v5m4-9v12m4-10v8m4-6v4"/></svg>音乐</button>`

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
      <div class="sky-brand"><em></em> EAST CAMPUS / RACE ${musicButton}</div>
      <div class="sky-heading">
        <h1 id="skyTrackName"></h1>
        <button id="skySwitch">换赛道 ⇄<strong id="skyOther"></strong></button>
      </div>
      <div class="sky-sub">东校飞车 <span id="skyType"></span></div>
      <div class="sky-spec"><span><strong id="skyLength"></strong> km / 圈</span>
        <span><strong>${laps}</strong> 圈</span><span><strong id="skySplits"></strong> 分段</span></div>
      <div id="skyChoice">
        <div id="skyModes" class="sky-actions" role="group" aria-label="比赛模式">
          <button id="skyModeRace"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 21V3h16v12H4m0-8h16m0 4H4m4-8v12m4-12v12m4-12v12"/><path fill="currentColor" d="M4 3h4v4H4zm8 0h4v4h-4zM8 7h4v4H8zm8 0h4v4h-4zM4 11h4v4H4zm8 0h4v4h-4z"/></svg>竞速赛</button>
          <button id="skyModeItems"><canvas width="96" height="96"></canvas>道具战</button>
        </div>
        <p id="skyTips"></p>
        <div class="sky-actions" id="skyCars" role="group" aria-label="参赛座驾">
          <button id="skyGT"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2 15 2-6 4-1 4-4h5l3 5 2 2v5h-2M3 13h3m12 0h3M9 16h6"/><circle cx="6.5" cy="16" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>木棉 GT</button>
          <button id="skyX1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 4 6v6l5 5 5-5V9l4-6-9 4-9-4Zm4 7 5 2 5-2m-5 2v4M4 10v5m16-5v5"/></svg>白鹭 X1</button>
        </div>
        <button id="skySolo" class="sky-hot">单人练习 <small>对战 3 辆电脑车</small></button>
        <button id="skyFriends"><span id="skyFriendType">好友竞速</span> <small id="skyFriendLabel">2 – 6 人</small></button>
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
        <div id="skyImpact"></div>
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
      <div id="skyItems" hidden>
        <div id="skyItemNote"></div>
        <div class="sky-belt">
          ${['Q', 'E']
            .map(
              (key, i) => `<button id="skySlot${i}" data-drive="item${i + 1}">
            <kbd>${key}</kbd><canvas width="128" height="128"></canvas><span></span>
          </button>`,
            )
            .join('')}
        </div>
      </div>
      <div id="skyControls">
        <div class="sky-steer"><button data-drive="left" aria-label="向左">◀</button><button data-drive="right" aria-label="向右">▶</button></div>
        <div class="sky-pedals">
          <button data-drive="spray">小喷</button><button data-drive="nitro">氮气</button>
          <button data-drive="brake">刹车</button><button data-drive="drift">漂移</button><button data-drive="gas">油门</button>
        </div>
      </div>
      <div id="skyPrompt" class="sky-card" hidden>
        <div class="sky-audio-heading"><h2 id="skyPauseTitle"></h2>${musicButton}</div>
        <p id="skyRule"></p>
        <div id="skyHandbook" hidden></div>
        <button id="skyResume" class="sky-hot">继续比赛</button>
        <button id="skyRestart">重新发车</button>
        <button id="skyRetire">退出比赛</button>
      </div>
    </section>
    <button id="skyAtlas" class="sky-card" aria-label="全程路线，点击收起">
      <div class="sky-brand"><em></em> 全程路线 <small>COURSE MAP</small></div>
      <canvas id="skyChart"></canvas>
      <div id="skyLegend"><span>● 加速</span><span>▲ 飞跃</span><span id="skyLegendTurn">━ 捷径</span><span id="skyLegendCut">━ 近道</span></div>
      <div id="skyCollapse">点击收起</div>
    </button>
    <section id="skyResults" class="sky-card" hidden>
      <div class="sky-brand"><em></em> <span id="skyRaceName"></span>　/　FINAL RESULTS ${musicButton}</div>
      <h2 id="skyTitle"></h2><div id="skyBest"></div>
      <div id="skyTable"></div>
      <div id="skySummary"></div><div id="skyStats"></div>
      <div class="sky-actions"><button id="skyExit">返回校园</button><button id="skyAgain" class="sky-hot">再来一局</button></div>
      <div role="status" id="skyRetry"></div>
    </section>
    <dialog id="skyMusic" class="sky-card" aria-labelledby="skyMusicTitle">
      <div class="sky-audio-heading"><h2 id="skyMusicTitle">飞车音乐</h2>
        <button id="skyMusicClose" aria-label="关闭音乐设置" autofocus>×</button></div>
      <div class="sky-actions" role="group" aria-label="选择要试听或换歌的场景">
        <button id="skyMenuSong">选车大厅</button><button id="skyRaceSong">比赛途中</button>
      </div>
      <div class="sky-now-playing">
        <span class="sky-record" aria-hidden="true"></span>
        <div><small id="skyTrackSource"></small><strong id="skySongName" dir="auto"></strong></div>
        <button id="skySongNext" hidden>下一首</button>
      </div>
      <div class="sky-volume">
        <button id="skyMusicMute">静音</button>
        <input type="range" id="skyVolume" aria-label="音乐音量" min="0" max="100" step="1">
        <output for="skyVolume" id="skyVolumeLevel"></output>
      </div>
      <div class="sky-actions">
        <button id="skyChooseSong" class="sky-hot">本地选歌</button>
        <button id="skyResetSong">恢复默认</button>
      </div>
      <input type="file" id="skySongFiles" hidden multiple accept="audio/*,.mp3,.flac,.wav,.ogg,.m4a">
      <p id="skyMusicNote" role="status"></p>
      <audio id="skyPlayer" preload="none"></audio>
    </dialog>
  `
  document.body.append(ui)
  drawIcon($('skyModeItems').firstElementChild, 'missile')
  const tips = {
    peel: '在车后放下陷阱',
    missile: '追踪前一名并击飞',
    shield: '2.5 秒内挡一次攻击',
    magnet: '减速前车，借力加速',
    turbo: '额外加速约 2 秒',
    pulse: '震晕近车，扫清香蕉皮',
  }
  for (const [kind, title] of Object.entries(items)) {
    const row = document.createElement('div')
    const icon = document.createElement('canvas')
    icon.width = icon.height = 96
    drawIcon(icon, kind)
    const name = document.createElement('strong')
    name.textContent = title
    row.append(icon, name, tips[kind])
    $('skyHandbook').append(row)
  }
  const touch = matchMedia('(pointer: coarse)')
  let selected,
    full,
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
  let itemMode = false
  function select(track, battle) {
    if (selected?.id === track && itemMode === battle) return
    itemMode = battle
    ui.dataset.mode = battle ? 'items' : 'race'
    $('skyModeRace').setAttribute('aria-pressed', String(!battle))
    $('skyModeItems').setAttribute('aria-pressed', String(battle))
    $('skyHandbook').hidden = !battle
    selected = course(track)
    const campus = selected.id === 'campus'
    const river = selected.id === 'river'
    const wind = selected.id === 'wind'
    ui.dataset.track = selected.id
    set('skyTrackName', selected.name)
    set('skyRaceName', selected.name + (battle ? ' · 道具战' : ''))
    set('skyOther', course(nextCourse(track)).name)
    set(
      'skyType',
      battle
        ? '道具战 · 六种道具 · 双槽'
        : wind
          ? '西岸下山 · 34 组弯 · 5 次飞跃'
          : campus
            ? '校园公路 · ' + selected.routes[0].bends.length + ' 弯 · 谷河飞跃'
            : river
              ? '技术赛道 · ' + selected.routes[0].bends.length + ' 弯 · 双层回旋'
              : '空中环形赛道',
    )
    set('skyLength', (selected.lapLength / 1000).toFixed(2))
    set('skySplits', selected.gates.length)
    set(
      'skyTips',
      battle
        ? '首排左侧香蕉皮，中间导弹，右侧护盾。之后随机补给。' +
            (touch.matches ? '点道具使用。' : '按 Q / E 使用。')
        : wind
          ? '过红桥靠左进叶影飞廊，或向右爬上风轮高地。码头左侧的浮排需要氮气，南门靠右可穿叠泉。'
          : campus
            ? '图书馆前先右漂，再沿蓝箭头左切。体育馆后可走泳池南路，穿过行政楼后靠右进湖心弯。'
            : river
              ? touch.matches
                ? '橙线起漂，自带油门。急弯按住方向，宽弯松方向，青色箭头处收漂双喷。进粉色近道要留氮气。'
                : '橙线起漂，贴金线过弯，青色箭头处收漂双喷。飞桥后留氮气走左侧近道，或走右侧三连弯。'
              : '从中央草坪起步，飞越图书馆。走左侧粉色窄桥抄近道，落地按小喷抢回速度。',
    )
    set('skyLegendTurn', campus || wind ? '━ 漂移' : river ? '━ 发卡' : '━ 捷径')
    $('skyLegendCut').hidden = !(river || campus || wind)
    full = raceMap($('skyChart'), selected)
    radar = raceMap($('skyRadar'), selected, true)
    lastMap = 0
  }
  function show(screen) {
    phase = screen
    ui.hidden = !phase
    document.body.classList.toggle('sky-mode', !!phase)
    if (!phase) return
    ui.dataset.phase = phase
    $('skyMenu').hidden = phase !== 'menu' && phase !== 'lobby'
    $('skySwitch').hidden = $('skyChoice').hidden = phase !== 'menu'
    $('skyLobby').hidden = phase !== 'lobby'
    $('skyBack').hidden = phase === 'lobby'
    $('skyDash').hidden = phase !== 'race'
    $('skyItems').hidden = true
    set('skyImpact', '')
    $('skyKeys').hidden = phase === 'result' || phase === 'lobby'
    $('skyResults').hidden = phase !== 'result'
    $('skyPrompt').hidden = true
    ui.classList.remove('boost', 'paused', 'big-map', 'flying', 'x1-finish')
    $('skyAtlas').hidden = $('skyMenu').hidden
    set('skyNote', '')
    set('skyRetry', '')
    listing = gridKey = ''
    if (!$('skyMenu').hidden) full()
  }
  function map(enable) {
    ui.classList.toggle('big-map', enable)
    $('skyAtlas').hidden = $('skyMenu').hidden && !enable
    lastMap = 0
  }
  function room(s, id, connected, pending, grids) {
    const waiting = s?.phase === 'lobby'
    const busy = s?.phase === 'race'
    const mode = s?.mode === 'items' ? '道具战' : '竞速'
    const member = s?.drivers?.some((d) => d.id === id && !d.out)
    for (const [key, type, name] of [
      ['flightParty', 'race', '飞车竞速'],
      ['itemParty', 'items', '飞车道具战'],
    ]) {
      const g = grids.find((v) => v.mode === type)
      const detail =
        g?.phase === 'lobby'
          ? course(g.track).name + ' · ' + g.drivers.length + ' 人'
          : g?.phase === 'race'
            ? g.drivers.some((d) => d.id === id && !d.out)
              ? '返回比赛'
              : '比赛中 · 观战'
            : '2～6 人 · 报名'
      set(key, name + '\n' + detail)
    }
    if (phase !== 'menu' && phase !== 'lobby' && phase !== 'result') return
    set('skyFriendType', '好友' + (waiting || busy ? mode : itemMode ? '道具战' : '竞速'))
    set(
      'skyFriendLabel',
      !__ROOMS__
        ? itemMode
          ? '需同版本联机'
          : '前往联机版'
        : !connected
          ? '创建邀请房间'
          : waiting
            ? course(s.track).name + ' · ' + s.drivers.length + ' 人'
            : busy
              ? member
                ? '返回比赛'
                : '点击观战'
              : '2 – 6 人  /  报名',
    )
    $('skySwitch').disabled = $('skyGT').disabled = $('skyX1').disabled = !!pending
    $('skyModeRace').disabled = $('skyModeItems').disabled = $('skySolo').disabled = !!pending
    $('skyFriends').disabled = !!pending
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
  function prompt(open, online, finished, watching) {
    ui.classList.toggle('paused', open)
    $('skyPrompt').hidden = !open
    set(
      'skyPauseTitle',
      watching ? '正在观战' : online ? (itemMode ? '好友道具战' : '好友竞速') : '已暂停',
    )
    set(
      'skyRule',
      watching
        ? '正在观看好友比赛，离开观战不会影响比赛。'
        : online
          ? finished
            ? '你已冲线，可以继续观看其他车手。'
            : '联机比赛仍在计时，退出将记为退赛。'
          : itemMode
            ? (touch.matches ? '点任一道具槽' : '按 Q / E') +
              '使用道具。腾空可躲导弹，受击后有 2 秒保护。'
            : selected.id === 'wind'
              ? '橙线起漂，青色箭头处松开漂移并小喷。飞跃前对直落点。A、B、C 捷径靠左，D 靠右。进 C 后提前开氮气飞过浮排，坠落后会自动回到岔路前。'
              : selected.id === 'campus'
                ? '图书馆前左弯可贴蓝箭头切入西坡。体育馆后靠左开氮气飞过泳池南路，或靠右走北路。穿过行政楼连廊，靠右切入湖心弯或走逸仙道。'
                : selected.id === 'river'
                  ? '急弯按住方向和漂移，宽弯起漂后松方向。贴金线过弯心，青色箭头处松漂移，连按两次小喷。螺旋弯先紧后松，下一处回头弯先松后紧。'
                  : '按住油门和方向键，入弯按 Shift 漂移，松开后按 X 小喷。落地也可小喷。',
    )
    $('skyRestart').hidden = online
    set('skyResume', finished || watching ? '继续观赛' : '继续比赛')
    set('skyRetire', online && !watching && !finished ? '确认退赛' : '返回赛道大厅')
  }
  function cornerGuide(c, b, d) {
    const g = c.gear
    const left = b.sign > 0
    const name =
      (left ? '左' : '右') +
      (Math.abs(b.degrees) === 270
        ? '螺旋'
        : Math.abs(b.degrees) === 180
          ? '回头弯'
          : b.radius < 30
            ? '急弯'
            : '弯')
    const gap = b.start - d
    if (d < b.turnIn) return name + '　' + Math.ceil(gap) + ' m'
    if (g.drift !== b.sign) {
      if (d > b.apex) return ''
      const key = touch.matches ? (left ? '◀' : '▶') + ' + 漂移' : (left ? 'A' : 'D') + ' + Shift'
      return name + '　' + key
    }
    if (d >= b.release) return releaseHint(c)
    if (b.radius !== b.exitRadius && d >= b.apex - 6) {
      return b.radius < b.exitRadius ? '弯道变宽 · 松方向' : '弯道收紧 · 按住方向'
    }
    return b.radius < 30 ? '按住方向 · 贴金线' : '松方向 · 保持漂移'
  }
  function releaseHint(c) {
    if (!c.line.clip || c.gear.skid < doubleSpraySkid || c.speed < 14)
      return touch.matches ? '松漂移 · 回正车头' : '松 Shift · 回正车头'
    return touch.matches ? '松漂移 · 连点小喷' : '松 Shift · 连按两次 X'
  }
  function guide(c, elapsed, egret, road, d, s, b, fork) {
    if (c.recovery) return '正在复位　' + c.recovery.toFixed(1) + ' s'
    if (c.hit > 0.21) return '擦碰护栏　回正方向'
    if (road.wind && c.air) {
      const j = road.jumps.findLast((j) => j.s <= d)
      return (j?.name || '飞跃') + '　' + c.air.toFixed(2) + ' s'
    }
    if (c.air && c.line && road.id)
      return road.street ? '泳池南路 · 落地小喷' : '凌波桥 · 瞄准蓝色加速带'
    if (c.air && road.street && !road.id) {
      const crossing = d >= road.jumps[1].s ? '筱园飞渡' : '谷河桥'
      return crossing + '　' + c.air.toFixed(2) + ' s'
    }
    if (c.air) return (egret ? '掠翼飞行　' : '飞跃　') + c.air.toFixed(2) + ' s'
    const key = touch.matches ? '' : '  ·  X'
    if (c.land) return '落地小喷' + key
    if (c.line?.clip && (!b || d < b.start)) return releaseHint(c)
    if (b && d >= b.turnIn && (d < b.apex || c.gear.drift)) return cornerGuide(c, b, d)
    if (road.wind && road.id === 3 && d < road.jumps[0].s)
      return c.gear.nitro
        ? '对准浮排 · 保持方向'
        : touch.matches
          ? '轻点氮气 · 飞越水面'
          : '按 N 开氮气 · 飞越水面'
    if (road.street && road.id && d < road.jumps[0]?.s)
      return c.gear.nitro
        ? '保持方向 · 瞄准落点'
        : touch.matches
          ? '轻点氮气 · 飞过南路'
          : '按 N 开氮气 · 飞过南路'
    if (road.banked && !b) return d < road.pads[0].s ? '靠左压蓝带' : '回正车头 · 并入逸仙道'
    if (c.gear.sprays) return '小喷 × ' + c.gear.sprays + key
    if (c.line?.flash && c.line.twin && (!b || d < b.start))
      return c.gear.nitro ? '氮气双喷' : '双喷成功'
    const gate = road.chutes?.find((g) => d > g.s - 68 && d < g.s + 4)
    if (gate) return gate.side > 0 ? '◀  靠左穿门' : '靠右穿门  ▶'
    if (fork && !(road.street && b && b.start < fork.entry)) {
      if (road.wind) {
        if (fork.id === c.retryFork) return (fork.side > 0 ? '靠右' : '靠左') + '回主路 · 重新集气'
        if (b && b.start < fork.entry && d < b.end) return cornerGuide(c, b, d)
        if (fork.id === 3 && c.gear.charge < 1 && !c.gear.nitro) return '氮气不足 · 靠右走码头'
        return (fork.side > 0 ? '↖ 靠左进' : '靠右进 ↗ ') + fork.name
      }
      if (fork.banked) return '湖心弯 ↗ 靠右入弯 · 准备漂移'
      if (road.street)
        return c.gear.charge >= 1 || c.gear.nitro ? '↖ 泳池南路 · 进左道开氮气' : '氮气不足 · 靠右走北路'
      if (c.line) return c.gear.charge >= 1 ? '↖ 左桥用氮气 · 右路三连弯' : '氮气不足 · 走右侧主路'
      return '↖ 左侧捷径　' + Math.ceil(fork.entry - s) + ' m'
    }
    if (!road.wind && c.line && road.id && d < road.jumps[0]?.s) {
      if (d < 25) return '凌波桥 · 对准粉色箭头'
      if (!c.gear.nitro) return touch.matches ? '开氮气 · 飞越断口' : '按 N 开氮气 · 飞越断口'
      return '起跳目标 130 km/h'
    }
    if (b && b.start - d < 95) return cornerGuide(c, b, d)
    const jump = road.jumps.find((j) => j.s > d && j.s - d < 90)
    if (jump && road.wind) return '▲ ' + jump.name + ' · ' + (road.id ? '出弯小喷' : '回正加速')
    if (jump && road.street)
      return jump === road.jumps[0] ? '▲ 谷河桥 · 保持加速' : '▲ 筱园飞渡 · 落地接左弯'
    if (jump && c.line) return '▲ 飞桥 · 左侧近道需留氮气'
    if (jump) return '▲ 断桥　' + Math.ceil(jump.s - d) + ' m　保持加速'
    if (c.times.length === 1 && elapsed - c.times[0] < 2260) return '最后一圈　' + duration(c.times[0])
    const bend = deck(road, d + Math.max(12, c.speed * 1.12)).curve
    if (Math.abs(c.lane) > 9.5) return c.lane > 0 ? '左侧蹭墙　向右回正' : '右侧蹭墙　向左回正'
    if (Math.abs(bend) > 0.01) return bend > 0 ? '↰　前方左弯' : '前方右弯　↱'
    return ''
  }
  function inventory({ battle, drivers, watching, mine }, focus) {
    const belt = $('skyItems')
    belt.hidden = !!(watching || mine !== focus || focus.car.finish)
    if (belt.hidden) return
    const c = focus.car,
      k = c.kit,
      t = battle.tick
    const key = (i) => (touch.matches ? '点' + (i ? '右' : '左') + '槽' : i ? 'E' : 'Q')
    const alert = incoming(battle, focus.seat)
    const trap = hazardAhead(battle, focus)
    const guard = k.slots.indexOf('shield')
    const danger =
      (alert && k.shield <= alert.end && k.safe <= alert.end) || (trap && k.shield <= t && k.safe <= t)
    for (let i = 0; i < 2; i++) {
      const el = $('skySlot' + i)
      const kind = k.slots[i] || ''
      if (el.dataset.item !== kind) {
        el.dataset.item = kind
        drawIcon(el.querySelector('canvas'), kind)
        el.lastElementChild.textContent = items[kind] || '空槽'
        el.setAttribute('aria-label', key(i) + ' ' + (items[kind] || '空槽'))
        el.title = tips[kind] || '穿过道具箱补给'
      }
      el.classList.toggle('defend', !!danger && i === guard)
    }
    const seconds = (end) => ((end - t) / hz).toFixed(1) + ' s'
    const notice = $('skyItemNote')
    const hint = (line, type = '') => {
      if (notice.className !== type) notice.className = type
      set('skyItemNote', line)
    }
    const e = k.event
    const other = e?.other != null ? drivers.find((d) => d.seat === e.other)?.name : ''
    if (c.recovery) return hint('复位中')
    if (k.stun > t)
      return hint(
        { missile: '导弹击飞', peel: '踩中香蕉皮', pulse: '脉冲失控' }[k.impact] +
          ' · ' +
          seconds(k.stun),
        'danger',
      )
    if (alert && k.safe <= alert.end) {
      const covered = k.shield > alert.end
      const reply = covered
        ? '护盾已开启'
        : guard < 0
          ? '来袭'
          : alert.end - t >= shieldTime
            ? '准备开盾'
            : key(guard) + ' 开盾'
      return hint('导弹 ' + seconds(alert.end) + ' · ' + reply, covered ? 'good' : 'danger')
    }
    if (trap && danger)
      return hint(
        '香蕉皮 ' +
          Math.ceil((trap.at - c.distance) * course(c.track).routes[c.road].scale) +
          ' m · ' +
          (guard >= 0 ? key(guard) + ' 开盾' : '变道躲避'),
        'warn',
      )
    if (e && t - e.at < 74) {
      const msg = {
        blocked: '格挡成功',
        deflected: other + ' 的护盾挡住了攻击',
        struck: '遭到 ' + other + ' 攻击',
        hit: '命中 ' + other,
        noRoad: '落地后再放香蕉皮',
        drop: '已在身后放下香蕉皮',
        wave: '脉冲释放',
        noTarget: '已领先 · 保留道具',
        locked: '导弹追踪 ' + other,
        protected: '前车受保护 · 保留道具',
        evaded: other + ' 躲过了导弹',
      }[e.kind]
      if (msg) return hint(msg, e.kind === 'struck' ? 'danger' : 'good')
    }
    if (k.shield > t) return hint('护盾 · ' + seconds(k.shield), 'good')
    if (k.boost > t) return hint('涡轮加速 · ' + seconds(k.boost), 'good')
    if (k.pull > t) return hint('磁力牵引 · ' + seconds(k.pull), 'good')
    if (k.drag > t) return hint('被磁铁减速 · ' + seconds(k.drag), 'warn')
    const aim = k.slots.findIndex((v) => v === 'missile' || v === 'magnet')
    if (aim >= 0) {
      const d = targetOf(drivers, focus)
      if (d) return hint(key(aim) + ' 瞄准 · ' + d.name + (d.car.kit.shield > t ? ' 有盾' : ''), 'aim')
    }
    if (e && items[e.kind] && t - e.at < 92) return hint(tips[e.kind], 'good')
    if (!k.slots.includes(null)) return hint('道具已满 · 先使用一件', 'warn')
    const box = nextBox(c)
    if (!k.picked && t < 230) return hint('左 香蕉皮　中 导弹　右 护盾')
    if (box)
      return hint(
        '下排补给　' + Math.ceil((box.at - c.distance) * course(c.track).routes[c.road].scale) + ' m',
      )
    return hint(k.slots.some(Boolean) ? '把握时机使用道具' : '')
  }
  function update(run, elapsed, focus, now) {
    const me = run.mine.car
    const c = focus.car
    const { s, road, d } = position(c)
    const b = upcoming(road, d)
    const g = c.gear
    const sorted = run.drivers.slice().sort(order)
    const rank = sorted.indexOf(run.mine) + 1
    set('skyRank', rank)
    set('skyCount', ' / ' + sorted.length)
    set('skyLap', 'LAP　' + Math.min(me.times.length + 1, laps) + ' / ' + laps)
    set('skyTime', duration(me.finish || Math.min(run.limit, elapsed)))
    set('skySpeed', String(Math.round(c.speed * 3.6)).padStart(3, '0'))
    const { gates, lapLength } = selected
    // Keep the turn cue in the centre while the top strip previews the fork.
    const fork = road.branches?.find((r) => r.entry > s && r.entry - s < 138)
    const bypassRaft = road.wind && fork?.id === 3 && c.gear.charge < 1 && !c.gear.nitro
    const split = section(s, gates)
    const next = gates[(split + 1) % gates.length]
    set('skyStage', road.id ? road.name : pad(split + 1) + '　' + gates[split].name)
    set(
      'skyTarget',
      b && b === road.apron
        ? '↖ 内切压蓝带'
        : bypassRaft
          ? '↗ 缺氮走码头'
          : fork && road.wind
            ? (fork.side > 0 ? '↖ ' : '↗ ') + fork.name
            : fork && road.street
              ? fork.banked
                ? '湖心弯 ↗'
                : '↖ 泳池南路'
              : b && b.start - d < 90
                ? '弯　' + pad(b.index + 1) + ' / ' + road.bends.length
                : '▸　' + (next.s ? next.name : !c.times.length ? '下一圈' : '终点'),
    )
    $('skyBar').style.width = (c.finish ? 100 : clamp((s / lapLength) * 100, 0, 100)) + '%'
    const prompt = $('skyGuide')
    // Show the handoff before the current bend ends. The shortest gap
    // between two drift entries gives less than half a second to react.
    const follow = b && (d < b.turnIn && (g.sprays || g.drift) ? b : road.bends[b.index + 1])
    const preview =
      follow &&
      !me.finish &&
      !c.recovery &&
      !c.hit &&
      (follow === b ? b.start - d < 52 : d >= b.turnIn && follow.start - b.end <= 64)
    const cue = preview ? (follow.sign > 0 ? '接左' : '接右') + ' ' + Math.abs(follow.degrees) + '°' : ''
    if (prompt.dataset.next !== cue) prompt.dataset.next = cue
    const leaving = !!(c.line?.clip && (!b || d < b.start))
    const sliding = !me.finish && !c.hit && (leaving || !!(b && d >= b.turnIn && b.sign === g.drift))
    prompt.classList.toggle('sliding', sliding)
    prompt.classList.toggle('release', sliding && (leaving || d >= b.release))
    if (sliding)
      prompt.style.setProperty(
        '--slide',
        leaving ? 1 : clamp((d - b.turnIn) / (b.release - b.turnIn), 0, 1),
      )
    ui.classList.toggle('spray-ready', !!g.sprays)
    set(
      'skyGuide',
      me.finish
        ? focus === run.mine
          ? '已冲线 · 等待结算'
          : '已冲线 · 观赛 ' + focus.name
        : elapsed < 0
          ? (focus.egret ? '白鹭 X1' : '木棉 GT') + ' · 按住油门准备发车'
          : guide(c, elapsed, focus.egret, road, d, s, b, fork),
    )
    set('skyFlag', elapsed < 0 ? Math.min(3, Math.ceil(-elapsed / 1000)) : elapsed < 850 ? 'GO!' : '')
    const left = Math.max(0, Math.ceil((run.limit - elapsed) / 1000))
    set('skyLimit', left <= 35 ? (left ? '剩余 ' + left + ' 秒' : '正在结算…') : '')
    for (let i = 0; i < 2; i++)
      $('skyTank' + (1 + i)).style.width = clamp((g.charge - i) * 100, 0, 100) + '%'
    if (run.battle) {
      set('skyImpact', '命中 ' + c.kit.hits + '　·　格挡 ' + c.kit.blocks)
      inventory(run, focus)
    }
    const power = !!(g.nitro || g.boost || c.rush || c.kit?.boost > c.tick || c.kit?.pull > c.tick)
    ui.classList.toggle('boost', power)
    ui.classList.toggle('flying', !!c.air)
    set(
      'skyState',
      c.line?.flash
        ? (c.line.tight ? '贴弯' : '收漂') + (c.line.chain > 1 ? ' · ' + c.line.chain + ' 连漂' : '成功')
        : c.line?.clip === 2
          ? '贴弯集气'
          : g.nitro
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
        row.classList.toggle('mine', !run.watching && d === run.mine)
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
            ? run.watching
              ? '观战'
              : '我'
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
    set('skyAgain', run.watching ? '报名下一场' : '再来一局')
    const rank = sorted.indexOf(run.mine) + 1
    set(
      'skyTitle',
      run.watching ? '比赛结束' : !me.finish ? '未完赛' : rank === 1 ? '冠军！' : '第 ' + rank + ' 名',
    )
    let best = 0
    if (me.finish && !run.watching)
      try {
        const key =
          (me.track === 'wind'
            ? 'east_sky_wind_01'
            : me.track === 'campus'
              ? 'east_sky_campus_01'
              : me.track === 'river'
                ? 'east_sky_river_02'
                : 'east_sky_circuit_02') + (run.battle ? '_items' : '')
        best = Number(localStorage.getItem(key)) || 0
        if (!best || best > me.finish) localStorage.setItem(key, String(me.finish))
      } catch {}
    set(
      'skyBest',
      me.finish && !run.watching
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
        el.classList.toggle('mine', !run.watching && d === run.mine)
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
          d.name + (d === run.mine && run.id && !run.watching ? ' · 我' : '') + (d.egret ? ' · X1' : ''),
          ...times,
          c.finish ? duration(c.finish) : d.retired ? '退赛' : '超时',
        ],
        d,
      )
    })
    const k = me.kit
    set(
      'skyStats',
      k && !run.watching
        ? '拾取 ' + k.picked + '　·　使用 ' + k.used + '　·　命中 ' + k.hits + '　·　格挡 ' + k.blocks
        : me.line && !run.watching
          ? '飞跃 ' + me.launches + ' 次　·　加速带 ' + me.pads + ' 次　·　复位 ' + me.resets + ' 次'
          : '',
    )
    $('skySummary').hidden = !!run.watching
    set(
      'skySummary',
      me.line
        ? '有效漂移 ' +
            me.line.clean +
            '　·　贴弯 ' +
            me.line.perfect +
            '　·　双喷 ' +
            me.line.twins +
            '　·　最长连漂 ' +
            me.line.longest +
            ' 弯　·　近道 ' +
            me.cuts
        : '飞跃 ' +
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
  return { ui, select, show, map, room, prompt, update, results }
}
