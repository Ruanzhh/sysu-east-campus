import shell from '../games/east-tour/src/frame.html' with { type: 'text' }
import style from '../games/east-tour/src/style.css' with { type: 'text' }
import { mountTour } from '../games/east-tour/src/main.js'
import { button, esc } from '../games/east-tour/src/screens.js'
import { face } from '../games/east-tour/src/icons.js'
import lobbyStyle from './estateTable.css' with { type: 'text' }

export function estateTable(team, release) {
  const d = document.createElement('dialog')
  d.id = 'estate'
  d.setAttribute('aria-label', '三饭三楼活动中心 · 东校环游')
  const frame = document.createElement('div')
  frame.tabIndex = -1
  d.append(frame)
  document.body.append(d)
  const root = frame.attachShadow({ mode: 'open' })
  let tour, loading, table, timer, pending
  let epoch = 0,
    busy = false,
    joining = false,
    online = false,
    days = 12
  const entry = () => root.querySelector('.entry')
  function close() {
    epoch++
    clearTimeout(timer)
    tour?.close()
    d.close()
    if (document.activeElement === frame) frame.blur()
    table = pending = null
    busy = online = false
  }
  function leave() {
    if (table?.me >= 0 || (busy && joining)) send('leave')
    else close()
  }
  function solo(el) {
    el.classList.remove('lobby')
    root.querySelector('.edition').textContent = '三饭三楼活动中心　·　单人自动存档'
    if (team()) {
      el.insertAdjacentHTML(
        'beforeend',
        button('friends', team().connected ? '好友同桌' : '邀请好友', 'altBtn'),
      )
    }
  }
  function lobby(el) {
    el.classList.add('lobby')
    root.querySelector('.edition').textContent = '三饭三楼活动中心　·　好友同桌'
    if (!table) {
      el.textContent = '正在连接牌桌…'
      return
    }
    const { seats, me, log } = table
    const roster = Array.from({ length: 6 }, (_, i) => {
      const label = seats[i] ? esc(seats[i].name) : '空座'
      return `<div class="chair ${me === i ? 'mine' : ''}">${seats[i] ? face(i) : '<i>＋</i>'}<b>${label}</b><small>${i === me ? '我' : i + 1}</small></div>`
    }).join('')
    const choose = (n, name) =>
      button('length:' + n, n + ' 天' + name, 'option', false, `aria-pressed="${days === n}"`)
    const controls =
      me === 0
        ? '<div class="options">' +
          choose(12, '快局') +
          choose(30, '经典') +
          '</div>' +
          button('start', '开始游戏', 'primary wide', seats.length < 2)
        : me < 0
          ? button(
              'sit',
              seats.length === 6 ? '座位已满 · 等待观战' : '入座',
              'primary wide',
              seats.length === 6,
            )
          : '<b>等 ' + esc(seats[0].name) + ' 开局</b>'
    el.innerHTML = `<div class="tableHeading"><strong>好友同桌</strong><b>${seats.length} / 6</b></div>
      <div class="chairs">${roster}</div>
      <small>${esc(log[0] || '2 人即可开始，首位入座的同学开局')}</small>
      ${controls}
      ${me < 0 ? button('solo', '单人游戏', 'minor wide') : ''}`
  }
  function changeMode(room) {
    epoch++
    clearTimeout(timer)
    online = room
    busy = false
    table = pending = null
    tour.home()
    if (online) send()
  }
  function action(key, n) {
    switch (key) {
      case 'friends':
        if (team().connected) changeMode(true)
        else {
          close()
          team().open()
        }
        break
      case 'solo':
        if (!busy && table?.me < 0) changeMode(false)
        break
      case 'length':
        days = n
        lobby(entry())
        break
      case 'sit':
        send('sit')
        break
      case 'rematch':
        send('start', table.game.days)
        break
      case 'start':
        send('start', days)
        break
      default:
        return false
    }
    return true
  }
  async function send(action, amount) {
    if (!online || !d.open) return
    if (busy) {
      if (action && (!pending || action === 'leave')) pending = { action, amount, rev: table?.rev }
      return
    }
    clearTimeout(timer)
    busy = true
    joining = action === 'sit'
    const e = epoch
    try {
      const r = await team().club('estate', { action, amount, rev: table?.rev })
      if (e !== epoch) return
      if (r.error === 'expired' || (action === 'leave' && (!r.error || r.table?.me < 0))) return close()
      if (r.table && r.table.rev !== table?.rev) {
        const previous = table
        table = r.table
        tour.update(table, previous).catch((err) => {
          console.error(err)
          if (epoch === e) tour.recover('棋盘已更新，请检查当前行动。')
        })
      }
      if (r.error === 'stale' && action === 'leave') pending = { action }
      else if (r.error) {
        tour.recover(
          {
            stale: '其他玩家已行动，请按新局面操作',
            illegal: '这一步未生效，请检查当前回合',
            venue: '正在同步活动中心位置…',
          }[r.error] || '牌桌忙，请稍后再试。',
        )
      }
    } catch {
      if (e === epoch) tour.recover('暂时连不上牌桌，正在重试…')
    } finally {
      if (e === epoch) {
        busy = false
        const cmd = pending
        pending = null
        if (cmd && (cmd.rev === table?.rev || cmd.action === 'leave')) send(cmd.action, cmd.amount)
        else timer = setTimeout(() => send(), document.hidden ? 3500 : 850)
      }
    }
  }
  const host = {
    get active() {
      return d.open
    },
    get online() {
      return online
    },
    solo,
    lobby,
    action,
    send,
    leave,
  }
  d.oncancel = (event) => {
    event.preventDefault()
    if (tour) tour.cancel()
    else close()
  }
  return {
    get active() {
      return d.open
    },
    get online() {
      return online
    },
    close,
    async open() {
      if (d.open) return
      release()
      online = !!team()?.connected
      const e = ++epoch
      if (!loading) {
        // Keep the game's own keyboard controls, layout and IDs inside this table.
        root.innerHTML =
          '<style>' + style + lobbyStyle + '</style>' + shell.split('<body>')[1].split('<noscript>')[0]
        root.querySelector('.edition').textContent = '三饭三楼活动中心'
        entry().textContent = '正在展开棋盘…'
        loading = mountTour(root, host)
      }
      d.showModal()
      try {
        tour = await loading
        if (e === epoch) changeMode(online)
      } catch {
        loading = null
        if (e === epoch) {
          entry().innerHTML = '棋盘素材加载失败，请重试。' + button('leave', '离桌', 'altBtn')
          entry().querySelector('button').onclick = close
        }
      }
    },
  }
}
