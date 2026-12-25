import { credits } from './absence/credits.js'
import { relayLine } from './nightPower.js'
import { pursuit } from './nightRules.js'
import { $ } from './engine.js'
import css from './nightGuide.css' with { type: 'text' }

export function nightGuide(rules, release, investigate, send) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const root = document.createElement('div')
  root.id = 'fieldGuide'
  root.hidden = true
  root.innerHTML = `<div id="fieldTools"><button id="fieldOpen" aria-label="查看生存手册"><b>生存手册　Tab</b><span id="caseList"></span></button><button id="bagOpen" hidden>物品　B</button></div>
 <button id="caseNote"><small>三饭 · 麻将桌上的纸条</small><strong>东校夜间生存守则</strong>
 赶上末班车。沿绿灯下楼，按 M 找到三处异象。<br>听见脚步就回头。查寝时，熄灯慢走。<br>如果遇见两个相同的人，举起相机。<br><s>这里没有其他人。</s>
 <b>R　调查麻将桌，拿起手电</b></button>
 <div id="nightRelay" hidden><span id="relayStatus"></span><button data-line="-1">发送回路</button><button data-line="0">一号</button><button data-line="1">二号</button><button data-line="2">三号</button></div>
 <div id="exitNotice"  hidden role="status"></div>
 <dialog id="fieldBook" aria-label="东校夜间生存手册">
 <header><strong>东校夜间生存手册</strong><button>收起　Tab</button></header>
 <small>本局仍在计时 · 队长可按 P 暂停</small>
 <h3>调查记录</h3><div id="caseFull"></div>
 <p>按 M 看地图，沿绿灯下楼。全程步行，按住 Shift 奔跑。到菱形标记附近按 R，按提示完成现场小游戏。依次收集三张车票碎片，按 R 拾取。线索自动展示，按 B 打开独立物品栏回看。多人请分头前往自己的编号，听同伴报出提示。出口开放后每个人都要亲自撤离。</p>
 <h3>队伍</h3><div id="caseTeam"></div>
 <h3>异象图鉴</h3><div id="caseGhosts"></div>
 <p>盯住回头客能让她停步。别靠近。出现扑击警告时，赶紧退开或躲到墙后，光盯着她没用。红边表示即将遭到扑击。拉开距离或躲到墙后可以打断。点名时，只有被点到的人需要在 5 秒内熄灯站稳，再保持静止 4 秒。</p>
 <h3>随身物品</h3><div id="caseGear"></div>
 <p>在麻将桌旁按两次 R，分别拾取手电筒和照相机。F 开关手电，开灯看得更远，关灯回充。雾中偶尔有鬼影闪过，不会伤人。C 拍照驱散当前异象，冷却 55 秒。伪人会装成玩家走近，3.5 米内现形。独处时步行拉开距离，有队友时靠近队友。晚归者面前只能步行，首次被查寝人的光束照到，3 秒内关灯站稳。之后要躲开光束。违反守则时，它们跑得比你快。完成两条线索后，室外普通异象每波增至三只，室内出现频率减半且每波最多一只，仍需遵守相同守则，冲刺照常消耗体力。完成全部线索后，追兵从各方向出现，现身后立即追逐。室外每人周围 40 米内维持六只，室内最多两只。楼梯上不再刷新，已有追兵仍会跟上。拐弯后躲到墙后，别急着探头，前方更容易出现追兵，甩掉一只就补一只，违规不再加速。撤离时按住 Shift 无限冲刺，受击仍扣生命。C 可驱散整群，撤离时冷却缩短至 32 秒。</p>
 <p>队友倒地后，靠近同层队友，20 秒内按 R 使用急救包。撤离过场后自行选择去向。观战时点击观战栏切换视角。</p>
 <p>WASD 移动 · Shift 加速 · 拖动环视 · J 房间</p>
 ${credits}</dialog>`
  document.body.append(root)
  const board = document.createElement('section')
  board.id = 'nightMap'
  board.innerHTML =
    '<div id="adminDestinations" hidden></div><h3>本局调查清单</h3><div id="caseMap"></div><p>沿绿色箭头下楼。金色菱形是调查地点，绿色菱形是出口。按 R 开始挑战或撤离。距离为直线距离。</p>'
  $('aside').querySelector('.row').after(board)
  const book = $('fieldBook'),
    note = $('caseNote'),
    exit = $('exitNotice')
  const box = $('nightRelay')
  const switches = Array.from(box.querySelectorAll('button'))
  let line,
    retryUntil = 0
  for (const button of switches)
    button.onclick = () => {
      const n = Number(button.dataset.line)
      if (n >= 0 && n !== line) {
        retryUntil = performance.now() + 1200
        return
      }
      retryUntil = 0
      send(n)
    }
  const found = new Set()
  let outside = false,
    announced = 0,
    until = 0,
    last = -1
  function toggle() {
    if (book.open) return book.close()
    if (root.hidden || !$('shade').hidden || !$('roomPause').hidden) return
    release()
    book.showModal()
    book.scrollTop = 0
  }
  $('fieldOpen').onclick = book.querySelector('button').onclick = toggle
  note.onclick = () => investigate('KeyR')
  function write(id, value) {
    if ($(id).textContent !== value) $(id).textContent = value
  }
  function refresh(route, done, pose, user, clock, time, gear) {
    const [x, z, , , , level = 0] = pose
    if (done && !level && !user.ghost) outside = true
    note.hidden =
      !!done || user.ghost || user.down || Math.hypot(x - route[0].x, z - route[0].z) > 3.5 || level < 9
    const phase = done === 15 ? 2 : pursuit(done).second ? 1 : 0
    if (phase > announced) {
      exit.classList.toggle('evacuation', phase === 2)
      announced = phase
      until = clock + (phase === 2 ? 6 : 3.5)
      book.close()
    }
    exit.hidden = !announced || clock >= until || user.ghost || user.down
    if (!exit.hidden)
      write(
        'exitNotice',
        phase === 1
          ? '第二阶段 · 群影苏醒\n它们变多了，守则仍然有效。\n还差最后一条线索。'
          : '全校警报 · 末班车已到站\n他们蜂拥而至，不要停止奔跑。\n撤离通道已开放 · ' +
              route[4].name +
              '　·　剩余 ' +
              time +
              '\nShift 无限冲刺 · 每人到达出口后按 R',
      )
    if (last === Math.floor(clock * 4)) return
    last = Math.floor(clock * 4)
    const rows = [(done ? '✓' : '◇') + ' 调查麻将桌', (outside ? '✓' : '◇') + ' 离开活动中心']
    if (done)
      for (const p of route.slice(1, 4)) {
        const checked = done & (1 << p.i)
        rows.push(
          (checked ? '✓ ' : '◇ ') +
            p.name +
            (checked || user.ghost ? '' : '　' + Math.ceil(Math.hypot(x - p.x, z - p.z)) + 'm'),
        )
      }
    rows.push(done === 15 ? (user.escaped ? '✓ ' : '◆ ') + route[4].name : '出口尚未开放')
    write('caseList', rows.join('\n'))
    write(
      'caseFull',
      [...rows, ...(done ? route.slice(1, 4).map((p) => '\n' + p.name + '\n' + p.story) : [])].join(
        '\n',
      ),
    )
    write('caseMap', rows.join('\n'))
    write('caseGear', done ? gear : '先在麻将桌旁按 R 获取装备')
  }
  return {
    toggle,
    refresh,
    get open() {
      return book.open
    },
    begin() {
      $('aside').classList.add('nightMap')
      root.hidden = false
      note.hidden = false
      found.clear()
      last = -1
      outside = false
      announced = 0
      write('caseGhosts', '尚未遇到异象')
    },
    power(state, seconds, players, user, round, busy) {
      box.hidden =
        !seconds ||
        busy ||
        user.down ||
        user.ghost ||
        players.filter((p) => !p.ghost && !p.down).length < 2
      if (box.hidden) return
      line = relayLine(round)
      const waiting = state.caller == null
      const mine = state.caller === user.seat
      const label = '一二三'[line] + '号'
      write(
        'relayStatus',
        '备用电源 ' +
          seconds +
          's · ' +
          (waiting
            ? '双人提前复电'
            : mine
              ? '已发送' + label + '，等待队友'
              : (performance.now() < retryUntil ? '请重试 · ' : '') + '收到' + label + '回路，请合闸'),
      )
      switches[0].hidden = !waiting
      for (let i = 1; i < 4; i++) switches[i].hidden = waiting || mine
    },
    team(players) {
      if (!note.hidden)
        note.querySelector('b').textContent =
          'R　调查麻将桌 · 手电 × ' + players.filter((p) => !p.ghost).length + '，每人一支'
      write(
        'caseTeam',
        players
          .map(
            (p) =>
              p.name +
              ' · ' +
              (p.escaped ? '已撤离' : p.ghost ? '观战' : p.down ? '等待救援' : '行动中'),
          )
          .join('　'),
      )
    },
    discover(kind, interrupt = true) {
      if (found.has(kind)) return false
      if (interrupt && book.open) book.close()
      found.add(kind)
      write('caseGhosts', Array.from(found, (i) => rules[i]).join('\n'))
      return true
    },
    reset() {
      $('aside').classList.remove('nightMap')
      book.close()
      box.hidden = root.hidden = exit.hidden = true
    },
  }
}
