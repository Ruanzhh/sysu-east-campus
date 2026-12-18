import atlas from './estateCampus.webp'
import { cards, spots, stops, campus, price, rent, clubs, minimum, teamSize } from './clubRules.js'
import css from './clubTable.css' with { type: 'text' }
const phases = {
  roll: '掷骰',
  buy: '经营',
  propose: '队长提名',
  vote: '全员表决',
  mission: '执行任务',
  end: '结算',
  lobby: '候桌',
}
const colors = ['#ef9677', '#85dcc2', '#c7abff', '#ffd36e', '#7fcdf8', '#ff98cf']
function node(parent, tag, text, cls = '') {
  const el = document.createElement(tag)
  el.textContent = text
  el.className = cls
  parent.append(el)
  return el
}
export function clubTable(kind, team, release) {
  const estate = kind === 'estate'
  if (!document.querySelector('#clubStyle')) node(document.head, 'style', css).id = 'clubStyle'
  const d = node(document.body, 'dialog', '', 'club ' + kind)
  d.id = kind
  const head = node(d, 'header', '')
  node(head, 'b', clubs[kind])
  node(head, 'button', '离桌').onclick = leave
  const main = node(d, 'section', ''),
    error = node(d, 'small', '')
  let g,
    timer,
    epoch = 0,
    busy,
    pending
  function action(box, label, act, amount) {
    const b = node(box, 'button', label)
    b.onclick = () => send(act, amount)
    return b
  }
  function render() {
    head.firstChild.textContent = clubs[kind] + (g.me < 0 && g.phase !== 'lobby' ? ' · 观战中' : '')
    main.replaceChildren()
    if (estate) return estateBoard(main, g, action)
    const { me, seats, phase, turn } = g,
      n = seats.length,
      p = seats[me],
      waiting = ['lobby', 'end'].includes(phase)
    node(
      main,
      'h3',
      g.result ||
        (waiting ? n + ' / 6 人 · 首位入座者开局' : phases[phase] + ' · ' + '队长 ' + seats[turn].name),
    )
    const board = node(main, 'div', '', 'councilBoard')
    const roster = node(main, 'div', '', 'roster')
    const commands = node(main, 'footer', '')
    seats.forEach((s, i) => {
      const tile = node(
        roster,
        'div',
        i + 1 + ' ' + s.name + (me === i ? '（你）' : '') + (turn === i && !waiting ? ' ◀' : ''),
      )
      tile.style.color = colors[i]
      if (phase === 'end') node(tile, 'div', s.spy ? '潜伏者' : '守灯人')
    })
    if (!waiting && p)
      node(
        board,
        'b',
        p.spy
          ? '你的身份 · 潜伏者　同阵营 ' +
              seats.flatMap((s, i) => (s.spy ? [i + 1] : [])).join('、') +
              ' 号'
          : '你的身份 · 守灯人',
      )
    node(
      board,
      'h3',
      Array.from(
        { length: 5 },
        (_, i) => ['○', '✦', '×'][g.results?.[i] === undefined ? 0 : g.results[i] ? 1 : 2],
      ).join('　'),
    )
    if (phase === 'propose') {
      const size = teamSize(n, g.round)
      node(board, 'p', '队长选 ' + size + ' 人出发 · 连续否决 ' + g.reject + '/3')
      if (me === turn) {
        const picks = new Set()
        const choices = node(board, 'div', '')
        const submit = node(commands, 'button', '提交名单')
        submit.disabled = true
        seats.forEach((s, i) => {
          const b = node(choices, 'button', i + 1 + ' ' + s.name)
          b.onclick = () => {
            if (picks.has(i)) picks.delete(i)
            else if (picks.size < size) picks.add(i)
            b.setAttribute('aria-pressed', String(picks.has(i)))
            submit.disabled = picks.size !== size
          }
        })
        submit.onclick = () => send('propose', [...picks])
      }
    } else if (!waiting) {
      const vote = phase === 'vote'
      node(board, 'p', '出发 · ' + g.squad.map((i) => seats[i].name).join('、'))
      node(
        board,
        'p',
        (g.submitted ? '已提交 · ' : '') + g.count + ' / ' + (vote ? n : g.squad.length) + ' 票',
      )
      if (p && !g.submitted && (vote || g.squad.includes(me))) {
        action(commands, vote ? '赞成' : '点亮', phase, true)
        if (vote || p.spy) action(commands, vote ? '反对' : '破坏', phase, false)
      }
    }
    if (waiting) {
      if (!p && n < 6) action(commands, '入座', 'sit')
      else if (me === 0) action(commands, '开始游戏', 'start').disabled = n < minimum(kind)
      else node(commands, 'b', '等待首位玩家开局')
    }
    node(
      main,
      'p',
      '4–6 人 · 4 人有 1 名潜伏者，5–6 人有 2 名。队长轮换，提名须过半赞成。队员秘密行动，一票破坏或连续三次否决即失败。先完成三次任务守灯人胜，失败三次潜伏者胜。',
      'rules',
    )
    for (const line of g.log) node(main, 'div', line, 'log')
  }
  function close() {
    epoch++
    clearTimeout(timer)
    d.close()
  }
  async function send(action, amount) {
    if (busy) {
      if (action) pending = { action, amount, rev: g?.rev }
      return
    }
    clearTimeout(timer)
    busy = true
    const e = epoch
    try {
      const r = await team().club(kind, { action, amount, rev: g?.rev })
      if (e !== epoch) return
      if (r.error === 'expired' || (action === 'leave' && !r.error)) return close()
      if (r.table && g?.rev !== r.table.rev) {
        g = r.table
        render()
      }
      error.textContent = ''
      if (r.error)
        error.textContent =
          {
            illegal: '操作无效，请检查当前阶段',
            venue: '正在同步牌室位置…',
            stale: '牌局已更新，请重新操作',
          }[r.error] || '等待同步…'
    } catch {
      if (e === epoch) error.textContent = '连接中断，正在重试…'
    } finally {
      if (e === epoch) {
        busy = false
        const queued = pending
        pending = null
        if (queued && (queued.rev === g?.rev || queued.action === 'leave'))
          send(queued.action, queued.amount)
        else timer = setTimeout(() => send(), 850)
      }
    }
  }
  function leave() {
    if (!g || g.me < 0) close()
    else if (['lobby', 'end'].includes(g.phase) || confirm('离桌将结束全桌当前对局，确认离开？'))
      send('leave')
  }
  d.oncancel = (e) => {
    e.preventDefault()
    leave()
  }

  return {
    get active() {
      return d.open
    },
    close,
    open() {
      release()
      g = null
      busy = false
      pending = null
      main.replaceChildren()
      error.textContent = '连接中…'
      d.showModal()
      send()
    },
  }
}

function estateBoard(main, g, action) {
  const { seats, me, turn, phase } = g,
    p = seats[me],
    active = seats[turn],
    waiting = ['lobby', 'end'].includes(phase)
  const board = node(main, 'div', '', 'route'),
    center = node(board, 'div', '', 'green'),
    side = node(main, 'div', '', 'ledger')
  const info = node(center, 'div', '', 'inspect')
  function describe(i) {
    const t = g.tiles?.[i]
    info.textContent =
      campus[i] +
      ' · ' +
      (spots[i]?.[1] ??
        (t
          ? seats[t.owner].name + ' · ' + t.level + '级 · 租金 ' + rent(i, t.level)
          : '地价 ' + price(i) + ' · 租金 ' + [1, 2, 3].map((l) => rent(i, l)).join('/')))
  }
  let k = 0
  campus.forEach((name, i) => {
    const cell = node(board, 'button', '', spots[i] ? 'plot special' : 'plot'),
      t = g.tiles?.[i]
    cell.style.gridColumn = 1 + Math.max(0, Math.min(i, 6, 18 - i))
    cell.style.gridRow = 1 + Math.max(0, Math.min(i - 6, 6, 24 - i))
    cell.onclick = () => describe(i)
    cell.title = name
    if (spots[i]) node(cell, 'i', spots[i][0])
    else {
      const pic = node(cell, 'i', '')
      pic.style.backgroundPosition = ((k % 4) * 100) / 3 + '% ' + (Math.floor(k / 4) * 100) / 3 + '%'
      k++
    }
    node(cell, 'span', { 16: '信管学院', 22: '传设学院', 23: '活动中心' }[i] || name)
    if (!spots[i]) node(cell, 'small', t ? t.owner + 1 + '号 · ' + t.level + '级' : '¥ ' + price(i))
    if (t) cell.style.boxShadow = 'inset 0 -5px ' + colors[t.owner]
    const tokens = node(cell, 'div', '', 'tokens')
    seats.forEach((s, j) => {
      if (!s.out && s.pos === i) node(tokens, 'b', j + 1).style.background = colors[j]
    })
    if (!waiting && active.pos === i) cell.classList.add('here')
  })
  board.style.setProperty('--atlas', 'url("' + atlas + '")')
  node(
    center,
    'small',
    waiting
      ? '东 校 环 游   /   ' + seats.length + ' 人入座'
      : '第 ' +
          (1 + Math.floor(g.moves / seats.length)) +
          ' / 12 轮 · ' +
          (turn === me ? '你的回合' : active.name + ' 行动中'),
  )
  node(center, 'strong', g.result || (waiting ? '校园大富翁' : campus[active.pos]))
  if (waiting) {
    node(center, 'div', '2–6 人 · 起始资金 800 · 首位玩家开局')
    if (!p && seats.length < 6) action(center, '入座', 'sit')
    else if (me === 0) action(center, '开始游戏', 'start').disabled = seats.length < 2
  } else {
    describe(active.pos)
    node(center, 'div', g.log[0])
    if (turn === me) {
      const controls = node(center, 'div', '', 'controls')
      if (phase === 'roll') {
        if (g.used === 'pick') {
          node(controls, 'div', '选择前进步数')
          for (let i = 1; i <= 6; i++) action(controls, i, 'roll', i)
        } else action(controls, g.used === 'boost' ? '投双骰' : '掷骰前进', 'roll')
      } else {
        if (phase === 'buy') {
          const t = g.tiles[p.pos]
          node(controls, 'div', '建成后租金 ' + rent(p.pos, (t?.level || 0) + 1))
          action(controls, (t ? '升级 ' : '认领 ') + price(p.pos) / (t ? 2 : 1), 'buy')
        } else if (phase === 'shop') {
          for (const [key, [name, desc, cost]] of Object.entries(cards))
            if (cost) {
              const b = action(controls, name + ' ' + cost, 'shop', key)
              b.title = desc
              b.disabled = p.hand.length >= 4 || p.cash <= cost
            }
        } else if (phase === 'bus')
          for (const j of stops) action(controls, campus[j] + ' −40', 'bus', j).disabled = p.cash <= 40
        action(controls, '跳过', 'pass').className = 'skip'
      }
    }
  }
  if (waiting) info.textContent = '点击沿途格子查看详情'
  if (p?.hand && !waiting) {
    const deck = node(side, 'div', '', 'deck')
    node(deck, 'b', '我的手牌 ' + p.hand.length + '/4 · 掷骰前限用一张')
    p.hand.forEach((key) => {
      const [name, desc] = cards[key],
        b = action(deck, name, 'card', key)
      node(b, 'small', desc)
      b.disabled = turn !== me || phase !== 'roll' || !!g.used || (key === 'shield' && p.shield)
    })
  }
  node(side, 'b', '玩家账本')
  seats.forEach((s, i) => {
    const row = node(side, 'div', '', 'balance')
    row.style.borderColor = colors[i]
    node(
      row,
      'b',
      (turn === i && !waiting ? '▶ ' : '') +
        (i + 1) +
        ' ' +
        s.name +
        (i === me ? '（你）' : '') +
        (s.shield ? ' · 免租' : ''),
    )
    if (g.tiles)
      node(
        row,
        'div',
        s.out ? '已出局' : '余额 ' + s.cash + ' · 资产 ' + s.assets + ' · ' + s.handSize + ' 张',
      )
  })
  const rules = node(side, 'details', '')
  node(rules, 'summary', '玩法与卡片说明')
  node(
    rules,
    'p',
    '顺时针前进，经过北门 +180。购买建筑向访客收租，重访可半价升级，最高三级。现金耗尽出局并释放建筑。剩一人或完成 12 轮时按现金与建筑投入总额排名。点击格子查看详情。',
  )
  for (const [name, desc] of Object.values(cards)) node(rules, 'div', name + ' · ' + desc)
  node(side, 'b', '行程记录')
  for (const line of g.log) node(side, 'div', line, 'log')
}
