import css from './mahjong.css' with { type: 'text' }
const suits = '万筒条'
const label = (t) => (t % 9) + 1 + suits[Math.floor(t / 9)]
const phases = {
  lobby: '候桌',
  exchange: '换三张',
  choose: '定缺',
  play: '行牌',
  react: '待回应',
  end: '本局结束',
}
const titles = {
  sit: '入座',
  start: '洗牌开局',
  exchange: '换三张',
  discard: '打出',
  self: '自摸',
  hu: '胡',
  pong: '碰',
  kong: '明杠',
  pass: '过',
}
export function mahjong(getTeam, release) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const dialog = document.createElement('dialog')
  dialog.id = 'mj'
  dialog.innerHTML = `<header><h2>竹影牌室</h2><span class="status"></span><button class="exit">离桌</button></header>
 <div class="mat"></div><details class="record"><summary>全部弃牌</summary><div></div></details><div class="banner"></div><div class="history"></div>
 <div class="rack"></div><footer></footer><div class="tools"></div><div class="warn" role="status"></div>
 <details class="muted"><summary>玩法与操作</summary>2～4 位好友，首位入座者开局、坐庄。每人 13 张，换三张传给下家，定缺后优先打缺门。摸牌自动完成。点牌选中，再点打出。可拖动或用左右按钮理牌。可碰、明杠、暗杠、补杠，不吃牌。胡优先，可一炮多响。胡牌后亮牌观战，剩一人或牌墙摸完结束。番数由桌友约定。离桌会中止当前牌局。</details>`
  document.body.append(dialog)
  const find = (s) => dialog.querySelector(s)
  let state,
    hand = [],
    selected = [],
    timer,
    pending,
    busy = false,
    epoch = 0,
    drag = -1
  const warn = (text) => (find('.warn').textContent = text)
  function button(parent, text, fn, primary = false) {
    const b = document.createElement('button')
    b.textContent = text
    b.classList.toggle('gold', primary)
    b.onclick = fn
    parent.append(b)
    return b
  }
  function tile(t, active = false) {
    const el = document.createElement(active ? 'button' : 'span')
    el.className = 'tile s' + Math.floor(t / 9)
    el.setAttribute('aria-label', label(t))
    el.title = label(t)
    if (t < 9) el.innerHTML = '一二三四五六七八九'[t] + '<i>萬</i>'
    else {
      const n = (t % 9) + 1
      const pattern = [
        '',
        '5',
        '28',
        '159',
        '1379',
        '13579',
        '134679',
        '1234679',
        '12345678',
        '123456789',
      ][n]
      const face = document.createElement('span')
      face.className = 'pattern n' + n
      for (const pos of pattern) {
        const mark = document.createElement('i')
        mark.style.gridArea = Math.ceil(pos / 3) + ' / ' + (((pos - 1) % 3) + 1)
        face.append(mark)
      }
      el.append(face)
    }
    return el
  }
  function accept(g) {
    const rest = g.seats[g.me]?.hand?.slice() || []
    if (!state || state.phase !== g.phase || state.turn !== g.turn) selected = []
    hand = hand.filter((t) => {
      const i = rest.indexOf(t)
      if (i < 0) return false
      rest.splice(i, 1)
      return true
    })
    hand.push(...rest)
    state = g
    render()
  }
  function reorder(i, j) {
    if (i < 0 || j < 0 || j >= hand.length) return
    hand.splice(j, 0, hand.splice(i, 1)[0])
    selected = [j]
    render()
  }
  function drawTable(g) {
    const mat = find('.mat')
    const record = find('.record div')
    record.replaceChildren()
    find('.record').hidden = !g.seats.some((s) => s.river.length)
    mat.innerHTML = '<div class="hub"><b></b><span></span></div>'
    const lobby = g.phase === 'lobby'
    find('.hub b').textContent = lobby ? '川麻' : g.remaining
    find('.hub span').textContent = lobby ? '好友桌' : '余牌'
    const count = g.seats.length
    const positions = count === 2 ? [0, 2] : count === 3 ? [0, 1, 3] : [0, 1, 2, 3]
    for (let side = 0; side < 4; side++) {
      const offset = positions.indexOf(side)
      const i = offset < 0 || offset >= count ? -1 : (Math.max(g.me, 0) + offset) % count
      const s = g.seats[i]
      const edge = document.createElement('section')
      edge.className = 'side' + side
      edge.innerHTML =
        '<div class="seat"><b></b><small></small></div><div class="wall"></div><div class="line"></div><div class="river"></div>'
      mat.append(edge)
      const wall = edge.querySelector('.wall')
      // Represent the remaining supply in two-tile stacks around the table.
      for (let k = side; k < (lobby ? 108 : g.remaining) / 2; k += 4) {
        const stack = document.createElement('i')
        if (!lobby && k * 2 + 1 === g.remaining) stack.className = 'single'
        wall.append(stack)
      }
      const title = edge.querySelector('b')
      if (!s) {
        title.textContent = '空位'
        edge.classList.add('empty')
        continue
      }
      const current = g.phase === 'play' && i === g.turn
      edge.classList.toggle('current', current)
      title.textContent = (i === 0 ? '庄 · ' : '') + (i === g.me ? '我' : s.name)
      title.title = s.name
      edge.querySelector('small').textContent =
        s.win ||
        (lobby
          ? '已入座'
          : ((g.phase === 'choose' || g.phase === 'exchange') && s.ready
              ? '已选定'
              : current
                ? '出牌中'
                : s.n + ' 张') + (s.missing != null ? ' 缺' + suits[s.missing] : ''))
      const line = edge.querySelector('.line')
      if (i !== g.me) {
        if (s.hand) for (const t of s.hand) line.append(tile(t))
        else
          for (let j = 0; j < s.n; j++) {
            const back = document.createElement('span')
            back.className = 'back'
            line.append(back)
          }
      }
      for (const group of s.groups) {
        const meld = document.createElement('span')
        meld.className = 'meld'
        for (const t of group) meld.append(tile(t))
        line.append(meld)
      }
      const river = edge.querySelector('.river')
      for (const t of s.river.slice(-32)) river.append(tile(t))
      if (g.last?.from === i) river.lastElementChild?.classList.add('latest')
      if (s.river.length) {
        const row = document.createElement('p')
        row.textContent = s.name + ' · ' + s.river.map(label).join(' ')
        record.append(row)
      }
    }
  }
  function render() {
    const g = state,
      me = g.seats[g.me],
      opts = g.actions
    find('.status').textContent =
      '川麻 · ' +
      phases[g.phase] +
      '　' +
      (g.phase === 'lobby' ? g.seats.length + '/4 人' : '余 ' + g.remaining + ' 张')
    drawTable(g)
    const tip = {
      lobby: me
        ? g.me === 0
          ? '两人即可开局，也可以等满四人'
          : '等待庄家开局'
        : '入座后和好友一起打川麻',
      exchange: '选三张同花色的牌交给下家',
      choose: '选定本局要打缺的花色',
      play: g.seats[g.turn]?.name + ' 的回合',
      react: g.last ? g.seats[g.last.from].name + ' 打出 ' + label(g.last.tile) : '',
      end: '牌局结束 · 请庄家准备下一局',
    }
    find('.banner').textContent =
      !me && g.phase !== 'lobby'
        ? '观战中'
        : me?.win ||
          (opts.includes('discard')
            ? '轮到你出牌' + (me.drawn != null ? ' · 摸到 ' + label(me.drawn) : '')
            : !opts.length && ['exchange', 'choose'].includes(g.phase)
              ? '已选定，等待其他牌友'
              : tip[g.phase])
    find('.history').textContent = g.log.slice(0, 3).join('　/　')
    const rack = find('.rack'),
      actions = find('footer'),
      tools = find('.tools')
    rack.replaceChildren()
    actions.replaceChildren()
    tools.replaceChildren()
    const forced = hand.some((t) => Math.floor(t / 9) === me?.missing)
    hand.forEach((t, i) => {
      const el = tile(t, true)
      el.classList.toggle('up', selected.includes(i))
      el.classList.toggle('forced', Math.floor(t / 9) === me.missing)
      el.classList.toggle('drawn', me.drawn === t && hand.lastIndexOf(t) === i)
      el.onclick = () => {
        warn('')
        if (selected.includes(i)) selected = selected.filter((j) => j !== i)
        else if (opts.includes('exchange')) {
          if (selected.length < 3) selected.push(i)
        } else selected = [i]
        render()
      }
      el.draggable = true
      el.ondragstart = () => {
        drag = i
      }
      el.ondragover = (e) => e.preventDefault()
      el.ondrop = (e) => {
        e.preventDefault()
        reorder(drag, i)
        drag = -1
      }
      rack.append(el)
    })
    for (const action of opts) {
      if (action === 'choose')
        for (let i = 0; i < 3; i++)
          button(actions, '缺' + suits[i], () => send({ action, tile: i }), true)
      else if (action === 'quad')
        for (const t of g.quads) button(actions, '杠 ' + label(t), () => send({ action, tile: t }), true)
      else
        button(
          actions,
          titles[action],
          () => {
            const tiles = selected.map((i) => hand[i])
            if (
              action === 'exchange' &&
              (tiles.length !== 3 || new Set(tiles.map((t) => Math.floor(t / 9))).size !== 1)
            )
              return warn('请选择同一花色的三张牌')
            if (action === 'discard') {
              if (!tiles.length) return warn('请先点选一张手牌')
              if (forced && Math.floor(tiles[0] / 9) !== me.missing) return warn('先打完缺门的牌')
            }
            send({ action, tiles, tile: tiles[0] })
          },
          action !== 'pass',
        )
    }
    if (hand.length) {
      button(tools, '自动理牌', () => {
        hand.sort((a, b) => a - b)
        selected = []
        render()
      })
      for (const d of [-1, 1])
        button(tools, d < 0 ? '左移' : '右移', () => reorder(selected[0], selected[0] + d)).disabled =
          selected.length !== 1
    }
    if (g.me === 0 && g.phase !== 'lobby')
      button(tools, g.phase === 'end' ? '准备下一局' : '解散本局', () => {
        if (g.phase === 'end' || confirm('中止这一局，所有人回到候桌区？')) send({ action: 'reset' })
      })
  }
  async function send(cmd = {}) {
    if (!dialog.open) return
    if (busy) {
      if (cmd.action) pending = { ...cmd, rev: state.rev }
      return
    }
    busy = true
    clearTimeout(timer)
    const e = epoch
    try {
      const result = await getTeam().mahjong({ rev: state?.rev, ...cmd })
      if (e !== epoch) return
      if (result.error === 'expired') {
        dialog.close()
        return
      }
      if (cmd.action && !result.error) selected = []
      if (result.table && state?.rev !== result.table.rev) accept(result.table)
      if (result.error)
        warn(result.error === 'illegal' ? '这步不符合当前牌局规则' : '牌局已更新，请重试')
      else if (cmd.action === 'leave') dialog.close()
      else if (cmd.action) warn('')
    } catch {
      if (e === epoch) warn('网络连接中断，正在重试')
    } finally {
      if (e === epoch) {
        busy = false
        if (pending) {
          const next = pending
          pending = null
          send(next)
        } else if (dialog.open) timer = setTimeout(() => send(), 950)
      }
    }
  }
  function exit() {
    if (!state || state.me < 0) return dialog.close()
    if (['lobby', 'end'].includes(state.phase) || confirm('离桌将中止当前牌局，确认离开？'))
      send({ action: 'leave' })
  }
  find('.exit').onclick = exit
  dialog.oncancel = (e) => {
    e.preventDefault()
    exit()
  }
  dialog.onclose = () => {
    epoch++
    clearTimeout(timer)
    busy = false
    pending = null
    state = null
    hand = []
    selected = []
    for (const s of [
      '.record div',
      '.mat',
      '.rack',
      'footer',
      '.tools',
      '.history',
      '.status',
      '.banner',
      '.warn',
    ])
      find(s).replaceChildren()
  }
  return {
    get active() {
      return dialog.open
    },
    open() {
      if (!dialog.open) {
        release()
        dialog.showModal()
        warn('正在连接牌桌…')
        send().then(() => {
          if (state) warn('')
        })
      }
    },
    close() {
      dialog.close()
    },
  }
}
