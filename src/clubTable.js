import { campus, price, rent, clubs, minimum, teamSize } from './clubRules.js'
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
    main.replaceChildren()
    const { me, seats, phase, turn } = g,
      n = seats.length,
      p = seats[me],
      waiting = ['lobby', 'end'].includes(phase)
    node(
      main,
      'h3',
      g.result ||
        (waiting
          ? n + ' / 6 人 · 首位入座者开局'
          : phases[phase] +
            ' · ' +
            (estate ? '第 ' + (Math.floor(g.moves / n) + 1) + ' / 12 轮　' : '队长 ') +
            seats[turn].name),
    )
    const board = node(main, 'div', '', estate ? 'campus' : 'councilBoard')
    const roster = node(main, 'div', '', 'roster')
    const commands = node(main, 'footer', '')
    seats.forEach((s, i) => {
      const tile = node(
        roster,
        'div',
        i + 1 + ' ' + s.name + (me === i ? '（你）' : '') + (turn === i && !waiting ? ' ◀' : ''),
      )
      tile.style.color = colors[i]
      if (estate && g.tiles) node(tile, 'div', s.out ? '出局' : '余额 ' + s.cash + ' · 资产 ' + s.assets)
      if (!estate && phase === 'end') node(tile, 'div', s.spy ? '潜伏者' : '守灯人')
    })
    if (estate) {
      campus.forEach((name, i) => {
        const cell = node(board, 'div', name, 'land')
        const t = g.tiles?.[i]
        cell.style.gridColumn = 1 + (i < 5 ? i : i < 9 ? 4 : i < 13 ? 12 - i : 0)
        cell.style.gridRow = 1 + (i < 5 ? 0 : i < 9 ? i - 4 : i < 13 ? 4 : 16 - i)
        node(
          cell,
          'small',
          t
            ? t.owner + 1 + '号 · 租 ' + rent(i, t.level)
            : price(i) || ['出发', '奇遇', '补助', '奇遇'][i / 4],
        )
        if (t) cell.style.borderColor = colors[t.owner]
        const dots = node(cell, 'div', '')
        seats.forEach((s, j) => {
          if (!s.out && s.pos === i) node(dots, 'b', j + 1).style.background = colors[j]
        })
      })
      const center = node(board, 'article', '')
      node(center, 'b', phase === 'lobby' ? '东校环游' : g.result || campus[seats[turn].pos])
      node(center, 'p', g.log[0] || '每人 800 校园币')
      if (!waiting && turn === me) {
        if (phase === 'roll') action(center, '掷骰前进', 'roll')
        else {
          const t = g.tiles[p.pos]
          node(center, 'small', '下次租金 ' + rent(p.pos, (t?.level || 0) + 1))
          action(center, (t ? '升级 ' : '认领 ') + price(p.pos) / (t ? 2 : 1), 'buy')
          action(center, '跳过', 'pass')
        }
      }
    } else {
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
    }
    if (waiting) {
      if (!p && n < 6) action(commands, '入座', 'sit')
      else if (me === 0) action(commands, '开始游戏', 'start').disabled = n < minimum(kind)
      else node(commands, 'b', '等待首位玩家开局')
    }
    node(
      main,
      'p',
      estate
        ? '2–6 人 · 经过北门 +180。认领建筑收租，再次到达可半价升级，最高三级。余额耗尽出局，剩一人或满 12 轮按资产结算。'
        : '4–6 人 · 4 人有 1 名潜伏者，5–6 人有 2 名。队长轮换，提名须过半赞成。队员秘密行动，一票破坏或连续三次否决即失败。先完成三次任务守灯人胜，失败三次潜伏者胜。',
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
