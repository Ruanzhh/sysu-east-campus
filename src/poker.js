import css from './poker.css' with { type: 'text' }
const streets = {
  lobby: '候桌',
  pre: '翻牌前',
  flop: '翻牌',
  turn: '转牌',
  river: '河牌',
  end: '本手结束',
}
function card(c) {
  if (c == null) return '<i></i>'
  return (
    '<i class="' +
    (c % 4 < 2 ? 'red' : 'black') +
    '">' +
    '23456789TJQKA'[Math.floor(c / 4)].replace('T', '10') +
    '♥♦♣♠'[c % 4] +
    '</i>'
  )
}
export function poker(team, release) {
  const sheet = document.createElement('style')
  sheet.textContent = css
  document.head.append(sheet)
  const d = document.createElement('dialog')
  d.id = 'poker'
  d.innerHTML = `<header><b>星河牌室　/　德州扑克</b><button data-act="leave">离桌</button></header>
 <section><div class="felt"><strong></strong><div class="board"></div><span></span></div><div class="seats"></div></section>
 <div class="history"></div><footer></footer><small role="status"></small>`
  document.body.append(d)
  const el = (q) => d.querySelector(q)
  let state,
    timer,
    busy,
    pending,
    epoch = 0
  function render(g) {
    const mine = g.seats[g.me],
      waiting = ['end', 'lobby'].includes(g.phase)
    el('strong').textContent =
      streets[g.phase] +
      ' · ' +
      (g.phase === 'lobby'
        ? g.seats.length + '/6 人'
        : '底池 ' + g.seats.reduce((n, p) => n + (p.total || 0), 0))
    el('.board').innerHTML = Array.from({ length: 5 }, (_, i) => card(g.board[i])).join('')
    el('.felt span').textContent = waiting
      ? '盲注 10 / 20 · 仅限虚拟筹码'
      : g.turn === g.me
        ? '轮到你了'
        : '等待 ' + g.seats[g.turn].name
    el('.seats').replaceChildren()
    g.seats.forEach((s, i) => {
      const box = document.createElement('div')
      box.className = 'seat' + (g.turn === i ? ' turn' : '') + (s.fold ? ' folded' : '')
      box.dataset.pos = Math.round(
        (6 * ((i - Math.max(0, g.me) + g.seats.length) % g.seats.length)) / g.seats.length,
      )
      box.innerHTML =
        '<b></b><span></span><div>' +
        (!s.fold && g.phase !== 'lobby' ? card(s.cards?.[0]) + card(s.cards?.[1]) : '') +
        '</div><em></em>'
      box.querySelector('b').textContent =
        (i === g.button ? 'Ⓓ ' : '') + s.name + (g.me === i ? ' · 我' : '')
      box.querySelector('span').textContent = '● ' + s.stack
      box.querySelector('em').textContent = s.fold
        ? '已弃牌'
        : s.rank
          ? s.rank + (s.won ? ' +' + s.won : '')
          : s.bet
            ? '下注 ' + s.bet
            : !s.stack
              ? '全下'
              : ''
      el('.seats').append(box)
    })
    el('.history').textContent = g.log.slice(-2).join('　/　')
    const bar = el('footer')
    bar.replaceChildren()
    function button(action, label) {
      const b = document.createElement('button')
      b.dataset.act = action
      b.textContent = label
      bar.append(b)
    }
    if (waiting) {
      if (!mine) button('sit', '入座')
      else if (g.me === 0 && g.seats.length >= 2)
        button('start', g.phase === 'end' ? '再来一手' : '洗牌开局')
      else bar.textContent = g.seats.length < 2 ? '等待好友入座' : '等待首位玩家开局'
    } else if (g.me === g.turn) {
      const call = Math.min(mine.stack, g.price - mine.bet)
      button('fold', '弃牌')
      button('call', call ? (call === mine.stack ? '全下跟注 ' + call : '跟注 ' + call) : '过牌')
      const max = mine.stack + mine.bet,
        min = g.price + g.raise
      if (g.canRaise && max > g.price) {
        if (max >= min) {
          const n = document.createElement('input')
          n.type = 'number'
          n.min = min
          n.max = max
          n.value = min
          n.setAttribute('aria-label', '本轮下注总额')
          bar.append(n)
          button('raise', '加至')
        }
        button('all', '全下 ' + max)
      }
    } else bar.textContent = mine ? '等待其他玩家行动' : '观战中，下手开始前可入座'
    el('small').textContent = waiting
      ? '2–6 人 · 每人初始 1000，输光后下手补足。中途离桌将取消本手并退回下注。'
      : '加注输入本轮总额 · 离桌将取消本手'
  }
  function close() {
    epoch++
    clearTimeout(timer)
    d.close()
  }
  async function send(action, amount) {
    if (busy) {
      if (action) pending = { action, amount, rev: state?.rev }
      return
    }
    clearTimeout(timer)
    busy = true
    const e = epoch
    try {
      const r = await team().poker({ action, amount, rev: state?.rev })
      if (e !== epoch) return
      if (r.error === 'expired' || (action === 'leave' && !r.error)) return close()
      if (r.table && state?.rev !== r.table.rev) {
        state = r.table
        render(state)
      }
      if (r.error)
        el('small').textContent =
          {
            illegal: '操作无效，请核对加注额',
            venue: '正在同步牌室位置…',
            stale: '牌局已更新，请重新操作',
          }[r.error] || '等待同步…'
    } catch {
      if (e === epoch) el('small').textContent = '连接中断，正在重试…'
    } finally {
      if (e === epoch) {
        busy = false
        const queued = pending
        pending = null
        if (queued && (queued.rev === state?.rev || queued.action === 'leave'))
          send(queued.action, queued.amount)
        else timer = setTimeout(() => send(), 850)
      }
    }
  }
  function leave() {
    if (!state || state.me < 0) close()
    else if (['lobby', 'end'].includes(state.phase) || confirm('离桌将取消本手并退回下注，确认离开？'))
      send('leave')
  }
  d.oncancel = (e) => {
    e.preventDefault()
    leave()
  }
  d.onclick = (e) => {
    const a = e.target.dataset.act
    if (!a) return
    if (a === 'leave') return leave()
    if (a === 'all') {
      const p = state.seats[state.me]
      return send('raise', p.stack + p.bet)
    }
    if (a === 'raise' && !el('input').reportValidity()) return
    send(a, a === 'raise' ? Number(el('input').value) : undefined)
  }
  return {
    get active() {
      return d.open
    },
    close,
    open() {
      release()
      busy = false
      pending = null
      state = null
      el('.seats').replaceChildren()
      el('.board').replaceChildren()
      for (const q of ['strong', '.felt span', '.history', 'footer', 'small']) el(q).textContent = ''
      d.showModal()
      send()
    },
  }
}
