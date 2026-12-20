import { pursuit } from './nightRules.js'
import { $ } from './engine.js'
import css from './nightGuide.css' with { type: 'text' }

export function nightGuide(rules, release, investigate) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const root = document.createElement('div')
  root.id = 'fieldGuide'
  root.hidden = true
  root.innerHTML = `<button id="fieldOpen" aria-label="查看生存手册"><b>生存手册　Tab</b><span id="caseList"></span></button>
 <button id="caseNote"><small>三饭 · 麻将桌上的纸条</small><strong>东校夜间生存守则</strong>
 四点前离校。沿绿灯下楼，按 M 找到三处异象。<br>听见脚步就回头。查寝时，熄灯慢走。<br>如果遇见两个相同的人，举起相机。<br><s>这里没有其他人。</s>
 <b>R　调查麻将桌，拿起手电</b></button>
 <div id="exitNotice" hidden role="status"></div>
 <dialog id="fieldBook" aria-label="东校夜间生存手册">
 <header><strong>东校夜间生存手册</strong><button>收起　Tab</button></header>
 <small>本局仍在计时 · 队长可按 P 暂停</small>
 <h3>调查记录</h3><div id="caseFull"></div>
 <p>按 M 看地图，沿绿灯下楼。全程步行，按住 Shift 奔跑。到菱形标记附近按 R，按提示完成现场小游戏。三处调查可分头完成，出口开放后每个人都要亲自撤离。</p>
 <h3>队伍</h3><div id="caseTeam"></div>
 <h3>异象图鉴</h3><div id="caseGhosts"></div>
 <p>红边表示即将遭到扑击。拉开距离或躲到墙后可以打断。不要相信每一条广播。</p>
 <h3>随身物品</h3><div id="caseGear"></div>
 <p>F 开关手电，开灯看得更远，关灯回充。雾中偶尔有鬼影闪过，不会伤人。C 拍照驱散当前异象，冷却 55 秒。伪人会装成玩家走近，6 米内现形。独处时步行拉开距离，有队友时靠近队友。晚归者面前只能步行，查寝人出现还要熄灯。它们仍会靠近，别站在原地。违反守则时，它们跑得比你快。完成两条线索后，普通异象每波增至三只，仍需遵守相同守则，冲刺照常消耗体力。完成全部线索后，追兵从各方向出现，现身后立即追逐。每人周围 40 米内维持六只，前方更容易出现追兵，甩掉一只就补一只，违规不再加速。撤离时按住 Shift 无限冲刺，受击仍扣生命。C 可驱散整群，撤离时冷却缩短至 32 秒。调查可补满电量并获得一枚护符，抵挡一次袭击，不能叠加。</p>
 <p>队友倒地后，靠近同层队友，20 秒内按 R 或 B 使用急救包。撤离过场后自行选择去向。观战时点击观战栏切换视角。</p>
 <p>WASD 移动 · Shift 加速 · 拖动环视 · J 房间</p>
 </dialog>`
  document.body.append(root)
  const board = document.createElement('section')
  board.id = 'nightMap'
  board.innerHTML =
    '<div id="adminDestinations" hidden></div><h3>本局调查清单</h3><div id="caseMap"></div><p>沿绿色箭头下楼。金色菱形是调查地点，绿色菱形是出口。按 R 开始挑战或撤离。距离为直线距离。</p>'
  $('aside').querySelector('.row').after(board)
  const book = $('fieldBook'),
    note = $('caseNote'),
    exit = $('exitNotice')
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
          : '他们蜂拥而至，不要停止奔跑。\n撤离通道已开放 · ' +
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
    team(players) {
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
      if (interrupt && book.open) book.close()
      if (found.has(kind)) return false
      found.add(kind)
      write('caseGhosts', Array.from(found, (i) => rules[i]).join('\n'))
      return true
    },
    reset() {
      $('aside').classList.remove('nightMap')
      book.close()
      root.hidden = exit.hidden = true
    },
  }
}
