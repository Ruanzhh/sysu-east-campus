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
 <div class="mat"></div><div class="banner"></div><div class="history"></div>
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
    el.innerHTML =
      (t < 9 ? '一二三四五六七八九'[t] : (t % 9) + 1) + '<i>' + suits[Math.floor(t / 9)] + '</i>'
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
  function render() {
    const g = state,
      me = g.seats[g.me],
      opts = g.actions
    find('.status').textContent =
      '川麻 · ' +
      phases[g.phase] +
      '　' +
      (g.phase === 'lobby' ? g.seats.length + '/4 人' : '余 ' + g.remaining + ' 张')
    const mat = find('.mat')
    mat.replaceChildren()
    for (let i = 0; i < 4; i++) {
      const s = g.seats[i],
        box = document.createElement('section')
      mat.append(box)
      if (!s) {
        box.classList.add('muted')
        box.textContent = '空位 · 等待好友'
        continue
      }
      box.classList.toggle('current', g.phase === 'play' && i === g.turn)
      const title = document.createElement('b')
      title.textContent =
        (i === 0 ? '庄 · ' : '') +
        s.name +
        (i === g.me ? '（我）' : '') +
        (s.missing != null ? ' · 缺' + suits[s.missing] : '')
      box.append(title)
      const note = document.createElement('div')
      note.className = 'muted'
      note.textContent =
        s.win ||
        ((g.phase === 'choose' || g.phase === 'exchange') && s.ready
          ? '已选定'
          : s.n + ' 张' + (g.phase === 'play' && i === g.turn ? ' · 出牌中' : ''))
      box.append(note)
      const sets = document.createElement('div')
      sets.className = 'rowTiles'
      for (const group of s.groups) {
        const meld = document.createElement('span')
        meld.className = 'meld'
        for (const t of group) meld.append(tile(t))
        sets.append(meld)
      }
      if (s.hand && i !== g.me) for (const t of s.hand) sets.append(tile(t))
      if (sets.children.length) box.append(sets)
      const river = document.createElement('div')
      river.className = 'rowTiles'
      if (s.river.length) river.append('弃 ')
      for (const t of s.river) river.append(tile(t))
      box.append(river)
    }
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
    for (const s of ['.mat', '.rack', 'footer', '.tools', '.history', '.status', '.banner', '.warn'])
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
