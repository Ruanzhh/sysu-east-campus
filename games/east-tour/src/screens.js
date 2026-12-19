import {
  students,
  deck,
  groups,
  cards,
  board,
  spirits,
  flags,
  asset,
  format,
  owned,
  rank,
  stocks,
  questions,
  current,
  seat,
  streets,
  buildCost,
  rent,
  basicRent,
  rentParts,
  value,
  walk,
  priceMod,
} from './catalog.js'
import { icon, face, item, spirit, die } from './icons.js'
import { offer, nextDraw, options, unavailable, bail, streetOf } from './engine.js'
export const esc = (str) =>
  String(str).replace(
    /[&<>"']/g,
    (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]
  )
export const who = (a) => esc(a.name)
export const button = (action, label, style = '', disabled = false, extra = '') =>
  `<button type="button" data-act="${action}" class="${style}" ${disabled ? 'disabled' : ''} ${extra}>${label}</button>`
export const tool = (action, key, title, label = '') =>
  button(action, icon(key) + label, 'tool', false, `aria-label="${title}" title="${title}"`)
const checked = (x) => `aria-pressed="${!!x}"`
const option = (action, label, selected) => button(action, label, 'option', false, checked(selected))
const color = (p) => students[p.face].color
const badge = (p) => `<span class="person" style="--p:${color(p)}">${face(p.face)}<b>${who(p)}</b></span>`
const label = (name, sub = '') => `<div class="rowtitle"><b>${name}</b><span>${sub}</span></div>`
const stat = (title, n) => `<div class="stat"><small>${title}</small><strong>${n}</strong></div>`
const tags = (p) =>
  flags(p)
    .map((f) => `<span class="tag">${f}</span>`)
    .join('')
const tip = (str) => `<p class="tip">${str}</p>`
export function setup(c, hasSave) {
  return `<div class="setup">
  <div class="selection">${face(c.avatar)}<label>你的名字<input autocomplete="off" maxlength="8" id="playerName" aria-label="你的名字" placeholder="${students[c.avatar].name}" value="${esc(c.name)}"></label>
  <section><strong>${students[c.avatar].major}</strong><small>角色只影响外观</small></section></div>
  <div class="faces">${students.map((a, i) => button('face:' + i, face(i) + `<span>${a.name}</span>`, 'facebtn', false, checked(c.avatar === i))).join('')}</div>
  ${label('同桌人数', '你和 ' + (c.count - 1) + ' 位电脑同学')}
  <div class="options counts">${[2, 3, 4, 5, 6, 7, 8].map((n) => option('count:' + n, n + '人', c.count === n)).join('')}</div>
  <div class="choiceRow"><section>${label('赛程')}<div class="options">${option('days:12', '12 天快局', c.days === 12)}${option('days:30', '30 天经典', c.days === 30)}</div></section>
  <section>${label('电脑难度')}<div class="options">${['轻松', '标准', '高手'].map((l, i) => option('level:' + i, l, c.level === i)).join('')}</div></section></div>
  ${hasSave ? tip('新局开始后，会替换这台设备上原来的存档。') : ''}
  ${button('launch', icon('play') + ' 出发', 'primary wide')}</div>`
}
export function scores(s) {
  const p = current(s)
  return (
    button('rank', icon('cup') + '<b>资产榜</b><span>总资产</span><span>现金</span>', 'scorehead') +
    rank(s)
      .map((a, i) => {
        return button(
          'profile:' + a.id,
          `<em>${i + 1}</em>${face(a.face)}<span class="playerName">${who(a)}${a.id === seat(s) ? '<i>我</i>' : ''}</span><strong>${format(asset(s, a))}</strong><small>${a.out ? '破产' : format(a.cash)}</small>`,
          'score' + (p === a && !a.out && s.phase !== 'end' ? ' active' : '') + (a.out ? ' out' : ''),
          false,
          `style="--p:${color(a)}" aria-label="第${i + 1}名 ${who(a)}，资产 ${asset(s, a)}，现金 ${a.cash}"`
        )
      })
      .join('')
  )
}
export function turnLabel(s) {
  const p = current(s)
  const nxt = s.order
    .slice(s.cursor + 1)
    .concat(s.order.slice(0, s.cursor))
    .map((k) => s.players[k])
    .find((a) => !a.out)
  return s.phase === 'end'
    ? '本局已结束'
    : `${face(p.face)}<div><b>${p.id !== seat(s) ? who(p) + ' 行动' : '轮到你了'}</b><small>${nxt ? '下一位　' + (nxt.id !== seat(s) ? who(nxt) : '你') : board[p.pos].name}</small></div>`
}
export function hand(s, { count, busy, auto, target }) {
  if (seat(s) < 0)
    return `<div class="spectator"><b>观战中</b>${button('rank', '资产排名', 'minor')}${button('leave', '离开观战', 'primary')}</div>`
  const p = s.players[seat(s)],
    can = !busy && !target && current(s) === p && !p.out && s.phase === 'roll' && !auto
  const ce = flags(p)
  const cash = button(
    'profile:' + p.id,
    `${face(p.face)}<div><strong>${icon('coin')}${format(p.cash)}</strong><small>${p.out ? '已破产' : board[p.pos].name + '　' + (p.dir === 1 ? '正向' : '逆向')}</small></div>`,
    'wallet'
  )
  const choices = Array.from({ length: 6 }, (_, i) => {
    const k = p.hand[i],
      c = cards[k]
    return !c
      ? `<span class="empty" aria-hidden="true">${icon('cards')}</span>`
      : button(
          'card:' + k,
          item(c.icon) + '<b>' + c.name + '</b>',
          'cardbtn' + (can && options(s, k).length ? ' hot' : ''),
          false,
          `aria-label="查看${c.name}"`
        )
  }).join('')
  const action =
    s.phase === 'end'
      ? button('result', '查看结算', 'primary')
      : s.me != null && (busy || p.out || current(s) !== p)
        ? button('log', icon('history') + (p.out ? '旁观中' : busy ? '行动中' : '等待对方'), 'wait')
        : auto
          ? button('take', '停止托管', 'primary')
          : p.out
            ? button('fastend', '直接结算', 'primary')
            : busy || current(s) !== p
              ? button('fast', icon('fast') + '跳到我', 'wait')
              : target
                ? button('cancelTarget', '取消选择', 'minor')
                : s.phase !== 'roll'
                  ? button('decide', '继续选择', 'primary')
                  : `<div class="counts">${p.slow ? '<b>慢行 1 步</b>' : [1, 2].map((k) => button('n:' + k, die(1) + (k === 2 ? die(5) : ''), 'dicebtn', false, checked(count === k) + ` aria-label="${k} 枚骰子"`)).join('')}</div>
    ${button('roll', '<strong>GO</strong><span>掷骰</span>', 'go', false, 'aria-label="掷骰出发"')}`
  return `<div class="tray">${cash}
  <div class="cardrack">
  <div class="statusLine">${p.god !== null ? spirit(p.god) : ''}<b>${ce.length ? ce.join(' · ') : can ? (s.used ? '已用卡 · 可以掷骰' : '掷骰前可用一张牌') : '我的手牌'}</b><span>${p.hand.length} / 6</span></div>
  <div class="handcards">${choices}</div></div><div class="command">${action}</div></div>`
}

function economics(s, i) {
  const b = board[i],
    t = s.tiles[i]
  if (!b.price) return tip(b.info)
  const m = priceMod(s, i),
    whoOwn = t.owner >= 0 ? s.players[t.owner] : null
  const parts = rentParts(s, i)
  const text =
    parts.length > 1
      ? tip(parts.map(([j, v], k) => board[j].name + (k ? ' 半租 ' : ' ') + v).join(' ＋ '))
      : ''
  const levels =
    b.kind === 'island'
      ? tip(b.info)
      : `<div class="rentbar">${[1, 2, 3, 4].map((n) => `<div class="${n === t.level ? 'now' : ''}"><small>${n} 层</small><b>${basicRent(s, i, n)}</b></div>`).join('')}</div>`
  return `<div class="stats">${stat('业主', whoOwn ? who(whoOwn) : '空地')}${stat(whoOwn ? '建筑估值' : '购买价格', whoOwn ? value(s, i) : buildCost(s, i))}${stat(whoOwn ? '到访应付' : '首层租金', whoOwn ? rent(s, i) : basicRent(s, i, 1))}</div>
 ${text}${levels}${m ? tip((m > 0 ? '涨价 50%' : '降价 50%') + ' · 至第 ' + s.mods[b.group].until + ' 天，估值不变') : ''}`
}
export function detail(s, i) {
  const b = board[i],
    t = s.tiles[i],
    vis = s.players.filter((p) => !p.out && p.pos === i)
  return (
    label(streets[streetOf(i)], groups[b.group]?.name || '功能地块') +
    economics(s, i) +
    (t.god !== null
      ? `<div class="detailrow">${spirit(t.god)}<div><b>${spirits[t.god].name}</b><p>${spirits[t.god].info}</p></div></div>`
      : '') +
    (t.trap
      ? `<div class="detailrow">${item(cards[t.trap].icon)}<div><b>${cards[t.trap].name}</b><p>${cards[t.trap].info}</p></div></div>`
      : '') +
    (vis.length
      ? label('停留在此', vis.length + ' 人') + '<div class="people">' + vis.map(badge).join('') + '</div>'
      : '')
  )
}
export function profile(s, p) {
  const stockValue = p.shares.reduce((a, num, k) => a + num * s.market[k], 0),
    total = asset(s, p),
    list = owned(s, p.id)
  return `<div class="profile">${face(p.face)}<div><h3>${who(p)} ${p.id !== seat(s) ? '' : '· 我'}</h3><small>${board[p.pos].name}　${p.hand.length} 张手牌　${p.dir < 0 ? '逆向' : '正向'}</small></div></div>
 <div class="tags">${tags(p)}</div>
 <div class="stats">${stat('总资产', format(total))}${stat('现金', format(p.cash))}${stat('持股市值', stockValue)}</div>
 <div class="stats">${stat('已收租金', format(p.stats.rent))}${stat('已付租金', format(p.stats.paid))}${stat('走过步数', p.stats.steps)}</div>
 ${label('名下地产', list.length + ' 处')}
 <div class="details">${list.map((i) => `<div><b>${board[i].name} · ${s.tiles[i].level} 级</b><small>估值 ${value(s, i)}　租金 ${rent(s, i)}</small></div>`).join('') || tip('还没有持有地块。')}</div>
 ${p.god !== null ? tip(spirits[p.god].info) : ''}
 ${
   s.tickets.some((t) => t.id === p.id)
     ? tip(
         '本期号码　' +
           s.tickets
             .filter((t) => t.id === p.id)
             .map((t) => t.n)
             .join('、')
       )
     : ''
 }`
}
const ranking = (s) =>
  `<div class="rankrows"><div><b>排名</b><b>同学</b><b>总资产</b><b>现金</b></div>${rank(s)
    .map(
      (a, i) =>
        `<div class="${a.id === seat(s) ? 'mine' : ''}"><b>${s.phase === 'end' && s.champions.includes(a.id) ? 1 : i + 1}</b>${badge(a)}<strong>${format(asset(s, a))}</strong><small>${a.out ? '破产' : format(a.cash)}</small></div>`
    )
    .join('')}</div>`
export function result(s) {
  const winner = rank(s)[0],
    p = s.players[seat(s)],
    win = s.champions.includes(seat(s))
  return `<div class="podium">${icon('cup')}${face(winner.face)}<div><h3>${win ? (s.champions.length === 1 ? '你赢了！' : '并列冠军！') : who(winner) + ' 夺冠'}</h3>
 <p>第 ${s.day} 天${p ? `　·　你获得第 ${win ? 1 : rank(s).indexOf(p) + 1} 名` : '　·　观战'}</p></div></div>
 ${ranking(s)}
 ${p ? `<div class="stats">${stat('我的收租', format(p.stats.rent))}${stat('支付租金', format(p.stats.paid))}${stat('使用道具', p.stats.cards + ' 次')}</div>` : ''}
 ${button('log:2', '查看租金明细', 'minor wide')}
 <div class="actions">${
   s.me == null
     ? button('home', '返回首页', 'minor') + button('new', icon('repeat') + ' 再来一局', 'primary')
     : button('leave', '离桌', 'minor') +
       (s.me === 0
         ? button('rematch', '再来一局', 'primary')
         : s.me < 0 && s.players.length < 6
           ? button('sit', '入座', 'primary')
           : tip('等首位玩家开局'))
 }</div>`
}
export function standings(s) {
  return (
    ranking(s) +
    label('当前行动顺序') +
    `<div class="people">${s.order
      .map((id) => s.players[id])
      .filter((a) => !a.out)
      .map(badge)
      .join('')}</div>` +
    tip('总资产包含现金、建筑估值和持股市值。破产者按出局先后排序，越晚出局名次越高。')
  )
}
export function history(s, k = 0) {
  const lines = s.log.filter(
    (x) => !k || (k === 1 && (x.id === seat(s) || x.other === seat(s))) || (k === 2 && x.bill)
  )
  return (
    `<div class="tabs">${['全部', '与我有关', '租金'].map((label, i) => (i === 1 && seat(s) < 0 ? '' : option('log:' + i, label, k === i))).join('')}</div>
 <div class="logrows">${lines.map((x) => `<div><small>第 ${x.day} 天</small><span>${esc(x.text)}${x.bill ? '<em>' + esc(x.bill) + '</em>' : ''}</span></div>`).join('') || tip('还没有这类记录。')}</div>` +
    (s.phase === 'end' ? button('result', '返回成绩', 'minor wide') : '') +
    tip('最多保留最近 120 条记录。')
  )
}
export const guide = (page = 0, online = false) =>
  `<div class="tabs">${['玩法', '卡牌', '神仙', '地点'].map((x, k) => option('guide:' + k, x, page === k)).join('')}</div>` +
  [
    `<div class="guideText">
 <h3>先占地，再把街区连起来</h3>
 <p>从北门出发，每人领 4,200 校园币和 3 张随机卡，座次随机。每个游戏日每人行动一次。赛程结束时按总资产排名，若只剩一人则提前结束。现金归零即破产，名下地产重新开放。</p>
 <h3>每次行动</h3>
 <p>掷骰前最多用一张牌。选一枚或两枚骰子，点 GO 或按空格出发。途中会触发道具，神仙在你停下时附身。经过北门领 450，正好停在北门领 900。每过 3 天发一次补给。</p>
 <h3>路上的彩条</h3>
 <p>同色短线表示一个街区。持有其中两栋以上，别人停在你的楼上会额外付同组其余每栋一半租金。比如踩中格致园收 100，同组明德园和三饭再收 40 和 60。一共 200。</p>
 <p>楼房最高 4 层。首次建设付地价，加盖每层付原价的 60%。红绿箭头表示临时涨跌价，基础估值不变。岛屿单独计费。</p>
 <h3>看清下一步</h3>
 <p>点地块看费用和道具，点头像看持有情况。拖动看地图，双指、滚轮或加减号缩放，准星键回到跟随。卡牌在下排，不能用的牌仍可点开查原因。</p>
 <p>${online ? '好友同桌由首位入座者开局，后来的人可以观战。每人只能看到自己的手牌。离桌会结束全桌本局。' : '每次行动后自动存到本机。打开菜单可以调速、托管、看账本或回首页。托管时可随时接手。'}</p></div>`,
    `<div class="catalog">${deck.map((c) => `<div class="detailrow">${item(c.icon)}<div><b>${c.name}</b><p>${c.info}</p></div></div>`).join('')}</div>`,
    tip('在神仙所在格停下时触发，会替换原来附身的神仙。除恶犬外，持续本次和接下来两次行动。') +
      `<div class="catalog">${spirits.map((c) => `<div class="detailrow">${spirit(c.id)}<div><b>${c.name}</b><p>${c.info}</p></div></div>`).join('')}</div>`,
    `<div class="guideText">${board
      .filter((b, i) => b.info && board.findIndex((a) => a.kind === b.kind) === i)
      .map((b) => `<h3>${b.kind === 'island' ? '三座海岛' : b.name}</h3><p>${b.info}</p>`)
      .join('')}</div>`,
  ][page]

export const titleByPhase = {
  buy: '地块建设',
  market: '社团交易所',
  fly: '热气球旅行',
  lotto: '幸运彩站',
  oracle: '星湖占卜',
  arcade: '游戏城',
  shop: '道具店',
  quiz: '随堂测验',
  jail: '监狱',
}
const passButton = button('pass', '暂时跳过', 'minor wide')
export const sideInfo = (s, i) => {
  const b = board[i],
    t = s.tiles[i]
  let text =
    t.owner >= 0
      ? t.owner === 0
        ? '我的地块'
        : who(s.players[t.owner]) + ' · ' + rent(s, i)
      : b.price
        ? '空地 ' + buildCost(s, i)
        : '功能格'
  if (t.trap) text += ' · ' + cards[t.trap].name
  if (t.god !== null) text += ' · ' + spirits[t.god].name
  return text
}
function targetOptions(s, key, list) {
  const type = key === 'fly' ? 'fly' : cards[key].target
  const p = s.players[seat(s)]
  const mapButton = button('aim:' + key, icon('focus') + ' 从棋盘选择', 'minor wide')
  const act = (x) => (key === 'fly' ? 'fly:' + x : 'use:' + key + ':' + x)
  if (['player', 'rival'].includes(type)) {
    return (
      '<div class="vlist">' +
      list
        .map((i) => {
          const a = s.players[i]
          return button(
            act(i),
            badge(a) +
              `<small>${board[a.pos].name} · ${a.hand.length} 张卡 · ${format(a.cash)} 币${a.god !== null ? ' · ' + spirits[a.god].name : ''}</small>`,
            'selectrow'
          )
        })
        .join('') +
      '</div>'
    )
  }
  if (type === 'die')
    return (
      '<div class="grid2">' +
      list
        .map((n) => {
          const i = walk(p, n)
          return button(
            act(n),
            die(n) + `<div><b>${board[i].name}</b><small>${sideInfo(s, i)}</small></div>`,
            'pickdie'
          )
        })
        .join('') +
      '</div>' +
      tip('途中遇到路障或地雷仍可能提前停下。')
    )
  if (type === 'group')
    return (
      mapButton +
      '<div class="grid2">' +
      list
        .map((n) => {
          const area = board.filter((b) => b.group === n)
          return button(
            act(n),
            `<b style="border-left:5px solid ${groups[n].color}">${groups[n].name}${s.mods[n] ? ' · 抵消' : ''}</b><small>${area.map((b) => b.name).join('、')}</small>`,
            'tilecard'
          )
        })
        .join('') +
      '</div>'
    )
  if (type === 'self')
    return button('use:' + key, ['car'].includes(key) ? '上车出发' : '使用这张牌', 'primary wide')
  const near = type === 'trap'
  return (
    mapButton +
    '<div class="grid2">' +
    list
      .map((n) => {
        const a = s.players.filter((p) => !p.out && p.pos === n).map(who)
        return button(
          act(n),
          `<b>${near ? '+' + (((n - p.pos) * p.dir + 40) % 40) + '　' : ''}${board[n].name}</b><small>${sideInfo(s, n)}${a.length ? ' · ' + a.join('、') : ''}</small>`,
          'tilecard'
        )
      })
      .join('') +
    '</div>'
  )
}
export function cardDialog(s, key, playable) {
  const c = cards[key],
    opts = options(s, key, s.players[seat(s)])
  return (
    `<div class="cardinfo">${item(c.icon)}<div><strong>${c.name}</strong><p>${c.info}</p></div></div>` +
    (!playable
      ? tip('等到自己的行动日，掷骰前可以使用。')
      : !opts.length
        ? tip(unavailable(s, key))
        : targetOptions(s, key, opts))
  )
}
export function buyPage(s) {
  const p = current(s),
    i = p.pos,
    b = board[i],
    t = s.tiles[i],
    island = b.kind === 'island'
  const options = [offer(s), offer(s, p, 2)].filter(Boolean)
  const group = board.filter((x) => (island ? x.kind === 'island' : x.group === b.group))
  return (
    label(
      b.name,
      island ? '海岛经营' : groups[b.group].name + ' · ' + (t.level ? '当前 ' + t.level + ' 层' : '无人持有')
    ) +
    `<div class="district">${group
      .map((x) => {
        const a = s.players[s.tiles[x.i].owner]
        return `<span class="${x.i === i ? 'here' : ''}">${a ? face(a.face) : icon('house')}${x.name}<small>${a ? who(a) : '空地'}</small></span>`
      })
      .join('')}</div>` +
    label('建设方案', '现金 ' + format(p.cash)) +
    `<div class="vlist">${options
      .map((o) => {
        const copy = { ...s, tiles: s.tiles.slice() }
        copy.tiles[i] = { ...t, level: o.level, owner: p.id }
        const parts = rentParts(copy, i),
          next = rent(copy, i)
        const what = island
          ? '认领海岛'
          : (o.upgrade ? '加盖' : '新建') +
            o.floors +
            ' 层' +
            (p.god === 1 && o.level > o.floors + t.level ? ' · 喜神赠 1 层' : '')
        return button(
          'buy:' + o.floors,
          `<div><b>${what}</b><small>${parts.length > 1 ? parts.length + ' 栋连锁 · ' : ''}到访收 ${next}　${o.ok ? '余 ' + format(p.cash - o.cost) : '余额不足'}</small></div><strong>${icon('coin')}${format(o.cost)}</strong>`,
          'buildOption',
          !o.ok
        )
      })
      .join('')}</div>` +
    (priceMod(s, i)
      ? tip('街区费用临时' + (priceMod(s, i) > 0 ? '上涨' : '下降') + ' 50%，资产估值保持原价。')
      : '') +
    passButton
  )
}
export function promptPage(s, nums = []) {
  const p = current(s)
  switch (s.phase) {
    case 'jail':
      return (
        `<h3>剩余 ${p.jail} 次行动</h3>` +
        tip('掷出两个相同的点数即可获释并继续本次行动。点数不同就等到下一天。') +
        button('pair', die(3) + die(3) + ' 免费试一次', 'primary wide') +
        button('bail', '支付 ' + bail + ' 立即出狱', 'minor wide', p.cash <= bail)
      )
    case 'buy':
      return buyPage(s)
    case 'fly':
      return (
        tip('选择目的地，立即处理落点上的事件。') +
        targetOptions(
          s,
          'fly',
          board.filter((b) => b.kind !== 'fly').map((b) => b.i)
        ) +
        passButton
      )
    case 'shop':
      return (
        label('挑选一张卡', '现金 ' + format(p.cash)) +
        '<div class="vlist">' +
        s.prompt
          .map((key) => {
            const c = cards[key]
            return button(
              'shop:' + key,
              item(c.icon) +
                `<div><b>${c.name}</b><small>${c.info}</small></div><strong>${icon('coin')}${c.price}</strong>`,
              'merch',
              p.cash <= c.price
            )
          })
          .join('') +
        '</div>' +
        passButton
      )
    case 'oracle':
      return (
        `<div class="profile">${face(s.players[s.prompt].face)}<div><h3>水晶球选中了${p.id === s.prompt ? '你' : who(s.players[s.prompt])}</h3><p>决定这位同学今天的运气。</p></div></div>` +
        button('oracle:1', '送祝福　+300', 'primary wide') +
        button('oracle:-1', '恶作剧　−240', 'minor wide')
      )
    case 'quiz': {
      const { index, order } = s.prompt,
        q = questions[index]
      return (
        `<h3>${q[0]}</h3>` +
        tip('答对得 360，答错得 80。') +
        '<div class="vlist">' +
        order
          .map((n, i) => button('quiz:' + (s.me == null ? n : i), 'ABC'[i] + '　' + q[n], 'minor wide'))
          .join('') +
        '</div>'
      )
    }
    case 'lotto': {
      const owned = s.tickets.filter((t) => p.id === t.id).map((t) => t.n)
      return (
        `<div class="profile">${item(19)}<div><small>第 ${nextDraw(s)} 天开奖</small><h3>奖池 ${format(s.pot)} 校园币</h3></div></div>` +
        tip('每注 88。每人每个号码限选一次，中奖者平分奖池。没开出的奖金滚入下期，另加 200。') +
        `<div class="numbers">${Array.from({ length: 9 }, (_, i) => i + 1)
          .map((n) =>
            button(
              'number:' + n,
              n + (owned.includes(n) ? ' 已选' : ''),
              'option',
              owned.includes(n) || (!nums.includes(n) && p.cash <= (nums.length + 1) * 88),
              checked(nums.includes(n))
            )
          )
          .join('')}</div>` +
        label('已选 ' + nums.length + ' 注', '现金 ' + format(p.cash)) +
        button('tickets', '购入　' + nums.length * 88, 'primary wide', !nums.length) +
        passButton
      )
    }
    case 'market':
      return (
        label('收盘前可交易一次', '现金 ' + format(p.cash)) +
        tip('每种最多持有 10 份，价格随游戏日变化。可买一份或卖出全部持仓。') +
        '<div class="vlist">' +
        stocks
          .map((name, k) => {
            const d = s.market[k] - s.previous[k]
            return `<div class="stock"><div><b>${name}　${s.market[k]}</b><small>变动 ${d >= 0 ? '+' : ''}${d}　持有 ${p.shares[k]} 份</small></div>${button('buyStock:' + k, '买 1 份', 'option', p.shares[k] >= 10 || p.cash <= s.market[k])}${button('sellStock:' + k, '卖出', 'option', !p.shares[k])}</div>`
          })
          .join('') +
        '</div>' +
        passButton
      )
    case 'arcade':
      return (
        `<div class="profile">${item(s.prompt === 'coin' ? 17 : 18)}<div><h3>${s.prompt === 'duck' ? '抓黄鸭' : '金币屋'}</h3><p>${s.prompt === 'duck' ? '找出九宫格里冒头的黄鸭，点它或按数字 1 至 9。' : '点选或滑动切换三条跑道，用篮子接住下落的金币。也可用左右键或数字 1 至 3。'}</p></div></div>` +
        tip('限时 8 秒，保底 60，每次成功再加 45，最多得 600。') +
        button('play', '开始挑战', 'primary wide') +
        (s.targets ? tip('本次挑战已开始，可重新挑战。') : button('arcade:4', '轻松领取 240', 'minor wide'))
      )
  }
  return ''
}
export const menu = (s, prefs, auto, persisted) => `
 ${label('行动速度', '可随时切换')}
 <div class="options">${[1, 2, 4, 8].map((k) => option('speed:' + k, k + '×', prefs.speed === k)).join('')}</div>
 <div class="options">${option('sound', '音效 ' + (prefs.sound ? '开' : '关'), prefs.sound)}${option('music', '音乐 ' + (prefs.music ? '开' : '关'), prefs.music)}</div>
 <div class="grid2">
 ${button('guide:0', icon('book') + ' 游戏手册', 'minor')}
 ${button('log', icon('history') + ' 对局账本', 'minor')}
 ${button('rank', icon('cup') + ' 资产排名', 'minor')}
 ${button('index', icon('map') + ' 地图一览', 'minor')}</div>
 ${s.phase === 'end' ? button('result', '查看结算', 'primary wide') : s.me != null ? '' : s.players[seat(s)].out ? button('fastend', '直接结算', 'primary wide') : button('auto', icon('fast') + (auto ? ' 接手操作' : ' 开启托管'), 'primary wide')}
 ${s.me != null ? button('leave', s.me < 0 ? '离开观战' : '离桌', 'minor wide') : button('home', icon('home') + ' 返回首页', 'minor wide')}
 ${s.me != null ? tip(s.me < 0 ? '正在旁观好友对局。' : '好友同桌 · 退出本局将结束整桌对局。') : tip(persisted ? '已保存到当前浏览器，返回首页后可继续。' : '当前浏览器无法持久保存，关闭网页将丢失进度。')}`
export const indexPage = (s) =>
  streets
    .map(
      (name, j) =>
        label(name) +
        '<div class="grid2">' +
        board
          .slice(j * 10, j * 10 + 10)
          .map((b) =>
            button(
              'inspect:' + b.i,
              `<b>${String(b.i).padStart(2, '0')}　${b.name}</b><small>${sideInfo(s, b.i)}</small>`,
              'tilecard'
            )
          )
          .join('') +
        '</div>'
    )
    .join('')
