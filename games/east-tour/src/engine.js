import {
  board,
  students,
  groups,
  cards,
  deck,
  spirits,
  stocks,
  questions,
  walk,
  ahead,
  islands,
  N,
  priceMod,
  buildCost,
  rent,
  rentParts,
  asset,
  current,
  rank,
  owned,
} from './catalog.js'

export const VERSION = 1
export const startingCash = 4200
export const giftEvery = 3
export const passStart = 450
export const bail = 260
const allKeys = deck.map((c) => c.key)
const initial = allKeys.filter((x) => !['pick', 'cone', 'rocket'].includes(x))

// 只让规则层使用局内随机数。重载和动画快进都不会改变下一次掷骰。
export function random(s, n) {
  let x = s.rng
  x ^= x << 13
  x ^= x >>> 17
  x ^= x << 5
  s.rng = x >>> 0
  return Math.floor((s.rng / 4294967296) * n)
}
export function shuffled(s, items) {
  const copy = items.slice()
  for (let i = copy.length - 1; i > 0; i--) {
    const j = random(s, i + 1)
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
const one = (s, arr) => arr[random(s, arr.length)]
export class InvalidAction extends Error {}
const ensure = (ok) => {
  if (!ok) throw new InvalidAction('这一步不能执行，请检查当前行动。')
}
export const nextDraw = (s) => Math.min(s.days, Math.ceil(s.day / 4) * 4)
export const hasHouse = (s, i) => board[i].kind === 'land' && s.tiles[i].owner >= 0
export const streetOf = (i) => Math.floor(i / 10)
export const streetHomes = (s, p) =>
  board.filter((b) => streetOf(b.i) === streetOf(p.pos) && hasHouse(s, b.i) && s.tiles[b.i].level < 4)
export const nearestIsland = (i) =>
  islands.reduce((a, b) => {
    const dist = (k) => Math.min(Math.abs(i - k), N - Math.abs(i - k))
    return dist(b) < dist(a) ? b : a
  })
export const offer = (s, p = current(s), floors = 1) => {
  const i = p.pos,
    plot = s.tiles[i]
  if (!board[i].price || p.god === 4 || p.out) return null
  if (plot.owner !== -1 && (plot.owner !== p.id || plot.level >= 4 || board[i].kind === 'island')) return null
  const island = board[i].kind === 'island',
    free = p.god === 1 && !island ? 1 : 0
  if (floors !== 1 && (floors !== 2 || island || plot.level + free + floors > 4)) return null
  const cost = buildCost(s, i) + (floors - 1) * Math.round(board[i].price * 0.6 * (1 + priceMod(s, i) * 0.5))
  return {
    i,
    cost,
    floors,
    upgrade: plot.owner !== -1,
    ok: p.cash > cost,
    level: Math.min(4, plot.level + free + floors),
  }
}
export function options(s, key, p = current(s)) {
  const c = cards[key],
    live = s.players.filter((a) => !a.out)
  if (!c || s.phase !== 'roll' || s.used || !p.hand.includes(key) || p.id !== current(s).id) return []
  if (c.target === 'group')
    return groups.filter((b) => s.mods[b.i]?.sign !== (key === 'up' ? 1 : -1)).map((b) => b.i)
  if (c.target === 'trap') return ahead(p).filter((i) => !s.tiles[i].trap)
  if (c.target === 'blast')
    return board
      .filter((b) => hasHouse(s, b.i) || live.some((a) => a.pos === b.i && a.id !== p.id))
      .map((b) => b.i)
  if (c.target === 'die') return p.slow ? [] : [1, 2, 3, 4, 5, 6]
  if (c.target === 'player' || c.target === 'rival')
    return live
      .filter((a) => {
        if (a.id === p.id && c.target === 'rival') return false
        if (key === 'free') return a.god !== null
        if (key === 'ice') return !a.ice && !a.rest && !a.jail
        if (key === 'steal') return a.hand.length > 0
        if (key === 'slow') return !a.slow
        return true
      })
      .map((a) => a.id)
  if (
    (key === 'car' && p.slow) ||
    (key === 'star' && p.star) ||
    (key === 'rise' && !streetHomes(s, p).length) ||
    (key === 'break' && !ahead(p).some((i) => hasHouse(s, i))) ||
    (key === 'bot' && !ahead(p).some((i) => s.tiles[i].trap || s.tiles[i].god !== null))
  )
    return []
  return [null]
}
export function unavailable(s, key) {
  if (s.used) return '本回合已经用过一张牌'
  return (
    {
      bot: '前方 8 格没有道具或神仙',
      break: '前方 8 格没有房屋',
      rise: '本街没有能加盖的房屋',
      star: '保护星仍在生效',
      free: '现在没有角色被附身',
      pick: '慢行期间只能走 1 步',
      car: '慢行期间不能开车',
      steal: '对手都没有手牌',
      ice: '没有可以冰冻的对手',
    }[key] || '当前没有合适的目标'
  )
}
export function fresh({
  names,
  count = names?.length ?? 4,
  days = 30,
  avatar = 0,
  name = '',
  level = 1,
  seed,
} = {}) {
  ensure(
    Number.isInteger(count) &&
      count >= 2 &&
      count <= 8 &&
      [12, 30].includes(days) &&
      Number.isInteger(avatar) &&
      students[avatar] &&
      [0, 1, 2].includes(level)
  )
  const s = {
    version: VERSION,
    rng: Number(seed) >>> 0 || 0xf04723,
    days,
    day: 1,
    level,
    cursor: 0,
    phase: 'roll',
    used: null,
    turns: 0,
    players: [],
    order: [],
    log: [],
    mods: groups.map(() => null),
    prompt: null,
    drawPile: [],
    tiles: board.map(() => ({ level: 0, owner: -1, god: null, trap: null })),
    market: [100, 160, 220],
    previous: [100, 160, 220],
    pot: 1388,
    tickets: [],
    lastDraw: null,
    champions: [],
  }
  s.seed = s.rng
  const avatars = [
    avatar,
    ...shuffled(
      s,
      students.filter((a) => a.id !== avatar).map((a) => a.id)
    ),
  ].slice(0, count)
  s.players = avatars.map((face, id) => ({
    id,
    face: names ? id : face,
    name:
      names?.[id] ?? ((!id && Array.from(String(name).trim()).slice(0, 8).join('')) || students[face].name),
    cash: startingCash,
    pos: 0,
    dir: 1,
    hand: shuffled(s, initial).slice(0, 3),
    star: 0,
    slow: 0,
    ice: 0,
    jail: 0,
    rest: 0,
    bomb: 0,
    god: null,
    grace: 0,
    out: false,
    shares: [0, 0, 0],
    stats: { rent: 0, paid: 0, bought: 0, cards: 0, laps: 0, steps: 0, won: 0 },
  }))
  s.order = shuffled(
    s,
    s.players.map((a) => a.id)
  )
  const g = new Game(s)
  for (const god of shuffled(s, [0, 1, 2, 3, 4, 5, 6, 7]).slice(0, 5)) g.spawn(god)
  s.log.push({
    day: 1,
    text: current(s).name + ' 先出发，大家各领 ' + startingCash + ' 校园币。',
    id: current(s).id,
  })
  return s
}

export class Game {
  constructor(s, notify) {
    this.s = s
    this.notify = notify
  }
  get p() {
    return current(this.s)
  }
  event(type, text = '', data = {}) {
    const s = this.s,
      id = data.id ?? this.p.id
    if (text) {
      const line = { day: s.day, text, id }
      if (type === 'draw') line.private = true
      if (type === 'rent' && data.parts) {
        line.other = data.other
        line.bill = data.parts.map(([k, n], i) => board[k].name + (i ? ' 半租 ' : ' ') + n).join(' ＋ ')
        if (-data.amount < data.parts.reduce((n, a) => n + a[1], 0))
          line.bill += '（余额不足，按剩余现金扣款）'
      }
      s.log.unshift(line)
      s.log.length = Math.min(120, s.log.length)
    }
    if (this.notify) this.notify({ type, text, id, ...data }, s)
  }
  prompt(phase, data = null) {
    this.s.phase = phase
    this.s.prompt = data
  }
  spawn(god = random(this.s, 8)) {
    const s = this.s
    const avail = board
      .filter(
        (b) =>
          b.i !== 0 &&
          s.tiles[b.i].god === null &&
          !s.tiles[b.i].trap &&
          !s.players.some((p) => !p.out && p.pos === b.i)
      )
      .map((b) => b.i)
    if (avail.length) s.tiles[one(s, avail)].god = god
  }
  draw(p, amount = 1, why = '抽卡') {
    if (p.out) return
    const s = this.s
    for (let k = 0; k < amount; k++) {
      if (p.hand.length >= 6) {
        this.money(p, 100, '手牌已满，折现')
        continue
      }
      const key = one(s, allKeys)
      p.hand.push(key)
      this.event('draw', p.name + ' · ' + why + '，获得' + cards[key].name, { id: p.id, key })
    }
  }
  money(p, amount, why, other = null, parts = null) {
    const s = this.s
    if (p.out || amount === 0) return
    const due = Math.max(-p.cash, Math.round(amount))
    p.cash += due
    if (other) {
      other.cash -= due
      other.stats.rent -= due
      p.stats.paid -= due
    }
    const text = other
      ? p.name + ' 向' + other.name + '支付 ' + -due + ' · ' + why
      : p.name + ' · ' + why + ' ' + (due > 0 ? '+' : '') + due
    this.event(other ? 'rent' : 'cash', text, { id: p.id, amount: due, other: other?.id, parts, why })
    if (!p.cash) {
      p.final = asset(s, p)
      p.out = true
      p.eliminated = s.turns
      for (const i of owned(s, p.id)) {
        s.tiles[i].owner = -1
        s.tiles[i].level = 0
      }
      s.tickets = s.tickets.filter((t) => t.id !== p.id)
      this.event('out', p.name + ' 现金耗尽，名下地产重新开放。', { id: p.id })
    }
  }
  level(i, change, owner = null) {
    const t = this.s.tiles[i]
    const before = t.level
    t.level = Math.min(4, Math.max(0, t.level + change))
    if (t.level === before) return
    if (owner !== null) t.owner = owner
    const id = t.owner
    if (!t.level) t.owner = -1
    const name = board[i].name
    const text =
      t.level === 0
        ? name + ' 被拆除'
        : board[i].kind === 'island'
          ? this.s.players[id].name + ' 拿下了' + name
          : this.s.players[id].name +
            '的' +
            name +
            (!before ? ' 建成 ' : change > 0 ? ' 升至 ' : ' 降至 ') +
            t.level +
            ' 层'
    this.event(change > 0 ? 'build' : 'demolish', text, { i, id, before, level: t.level })
  }
  rest(p, days, why, protectedNow = false) {
    if (p.star || protectedNow) {
      this.event('shield', p.name + ' 用保护星挡下了' + why, { id: p.id })
      return false
    }
    const from = p.pos
    p.pos = nearestIsland(from)
    p.rest = Math.max(p.rest, days)
    p.jail = 0
    this.event('travel', p.name + ' 遭遇' + why + '，前往' + board[p.pos].name + '疗养 ' + days + ' 天。', {
      id: p.id,
      from,
      i: p.pos,
    })
    return true
  }
  attach(p, id, protectedNow) {
    const s = this.s
    this.event('spirit', p.name + ' 遇见了' + spirits[id].name, { id: p.id, god: id })
    if (id === 5) return this.rest(p, 1, '恶犬', protectedNow)
    p.god = id
    p.grace = 3
    if (id === 0) this.money(p, 888, '财神送福')
    if (id === 1) this.draw(p, 1, '喜神送礼')
    if (id === 4 && p.hand.length) {
      p.hand.splice(random(s, p.hand.length), 1)
      this.event('notice', p.name + ' 丢失了一张道具卡')
    }
    return false
  }
  useCard(key, target = null) {
    const s = this.s,
      p = this.p
    ensure(options(s, key).includes(target))
    p.hand.splice(p.hand.indexOf(key), 1)
    s.used = key
    p.stats.cards++
    const c = cards[key],
      who = s.players[target],
      g = groups[target]
    const dest =
      c.target === 'group'
        ? g.name
        : ['trap', 'blast'].includes(c.target)
          ? board[target].name
          : ['player', 'rival'].includes(c.target)
            ? who.name
            : key === 'die'
              ? target + ' 点'
              : ''
    this.event('card', p.name + ' 使用' + c.name + (dest ? ' · ' + dest : ''), { key, target, dest })
    if (key === 'pick') return this.roll(1, target)
    if (key === 'car') return this.roll(3)
    if (c.target === 'trap') {
      s.tiles[target].trap = key
      this.event('place', '', { i: target, key })
      return
    }
    if (key === 'bot') {
      const track = ahead(p)
      for (const i of track) {
        s.tiles[i].trap = null
        s.tiles[i].god = null
      }
      this.event('clean', '前方 8 格已清空', { track })
    } else if (key === 'rocket') {
      this.event('blast', board[target].name + ' 落下火箭弹', { i: target })
      if (hasHouse(s, target)) this.level(target, -1)
      for (const a of s.players.filter((a) => !a.out && a.pos === target)) {
        const moved = this.rest(a, 1, '火箭弹')
        if (moved && a === p) p.skipMove = true
      }
      if (p.skipMove) {
        delete p.skipMove
        return this.finish()
      }
    } else if (key === 'slow') who.slow = 3
    else if (key === 'back') who.dir *= -1
    else if (key === 'rise') for (const b of streetHomes(s, p)) this.level(b.i, 1)
    else if (key === 'break')
      this.level(
        one(
          s,
          ahead(p).filter((i) => hasHouse(s, i))
        ),
        -4
      )
    else if (key === 'steal') {
      const n = Math.min(who.hand.length, 6 - p.hand.length, 1 + random(s, 2))
      for (let i = 0; i < n; i++) {
        const card = who.hand.splice(random(s, who.hand.length), 1)[0]
        p.hand.push(card)
        this.event('draw', p.name + ' 偷到了' + cards[card].name, { key: card })
      }
    } else if (key === 'ice') who.ice = 1
    else if (key === 'free') {
      who.god = null
      who.grace = 0
    } else if (key === 'star') p.star = 24
    else if (c.target === 'group') {
      const sign = key === 'up' ? 1 : -1
      s.mods[target] = s.mods[target] ? null : { sign, until: s.day + 2 }
      this.event(
        'notice',
        g.name + (s.mods[target] ? (sign === 1 ? ' 涨价 50%' : ' 降价 50%') + '，持续 3 天' : ' 恢复原价')
      )
    }
  }

  roll(count, fixed = 0) {
    const p = this.p,
      s = this.s
    const dice = fixed ? [fixed] : p.slow ? [1] : Array.from({ length: count }, () => 1 + random(s, 6))
    const distance = dice.reduce((v, n) => v + n, 0)
    if (p.slow) p.slow--
    this.event('dice', p.name + ' 掷出 ' + distance + ' 点', { dice, total: distance })
    for (let k = 1; k <= distance; k++) {
      const from = p.pos,
        guard = p.star > 0
      p.pos = walk(p, 1)
      p.stats.steps++
      if (guard) p.star--
      this.event('step', '', { from, i: p.pos, left: distance - k, car: s.used === 'car' })
      if (this.enter(k === distance, guard, true)) return
    }
  }
  // 逐格处理。传送不消耗步数，路障改写落点，最后一步仍享有保护。
  enter(last, guard, walking) {
    const s = this.s,
      p = this.p,
      i = p.pos,
      t = s.tiles[i]
    const trap = t.trap,
      wasDemon = p.god === 6
    if (i === 0) {
      const full = last || trap === 'cone' || (trap === 'mine' && !guard)
      if (walking) p.stats.laps++
      this.money(
        p,
        passStart * (full ? 2 : 1) + (p.god === 7 ? 200 : 0),
        full ? '停在北门 · 双倍奖励' : '经过北门'
      )
    }
    if (wasDemon && hasHouse(s, i)) this.level(i, -1)
    if (walking && p.bomb) {
      p.bomb--
      if (!p.bomb) {
        this.event('blast', '倒计时结束，炸弹引爆！', { i })
        if (this.rest(p, 2, '定时炸弹', guard)) {
          this.finish()
          return true
        }
      } else {
        const other = s.players.find((a) => a !== p && !a.out && a.pos === i && !a.bomb)
        if (other) {
          other.bomb = p.bomb
          p.bomb = 0
          this.event('notice', '炸弹传给了' + other.name + '，还剩 ' + other.bomb + ' 步。')
        }
      }
    }
    if (trap) {
      t.trap = null
      if (trap === 'mine') {
        this.event('blast', p.name + ' 踩到地雷', { i })
        if (this.rest(p, 2, '地雷', guard)) {
          this.finish()
          return true
        }
      } else if (trap === 'cone') {
        last = true
        this.event('notice', '交通锥拦停在' + board[i].name, { i })
      } else {
        p.bomb = p.bomb || 20
        this.event('notice', p.name + ' 捡到炸弹，剩 ' + p.bomb + ' 步。')
      }
    }
    if (!last) return false
    if (t.god !== null) {
      const id = t.god
      t.god = null
      if (this.attach(p, id, guard)) {
        this.finish()
        return true
      }
      if (id === 6 && !wasDemon && hasHouse(s, i)) this.level(i, -1)
    }
    this.land(guard)
    return true
  }
  land(guard) {
    const s = this.s,
      p = this.p,
      i = p.pos,
      t = s.tiles[i],
      b = board[i]
    this.event('land', p.name + ' 抵达' + b.name, { i })
    if (b.price) {
      if (p.god === 3 && hasHouse(s, i)) this.level(i, 1)
      if (t.owner >= 0 && t.owner !== p.id) {
        if (p.god === 2 && b.kind !== 'island') {
          t.owner = p.id
          this.event('build', '土地公公相助，免费取得' + b.name, { i, id: p.id, level: t.level })
        } else if (guard || p.god === 0) {
          this.event('shield', (guard ? '保护星' : '财神爷') + ' 免去 ' + rent(s, i) + ' 通行费。')
        } else {
          const parts = rentParts(s, i)
          this.money(
            p,
            -rent(s, i),
            b.name + (parts.length > 1 ? ' · ' + parts.length + ' 栋连锁' : ''),
            s.players[t.owner],
            parts
          )
        }
      } else {
        const item = offer(s)
        if (item?.ok) return this.prompt('buy')
        if (item) this.event('notice', '需要 ' + item.cost + ' 并保留现金，暂无法建设。')
        else if (p.god === 4) this.event('notice', '被瘟鬼附身，不能建设。')
      }
    } else
      switch (b.kind) {
        case 'bank':
          this.money(p, Math.max(80, Math.min(900, Math.floor(p.cash * 0.15))), '银行利息')
          break
        case 'draw':
          this.draw(p, p.god === 7 ? 2 : 1)
          break
        case 'jail':
          if (guard) this.event('shield', '保护星生效，免于关押。')
          else {
            p.jail = 2
            this.event('notice', p.name + ' 进了监狱，下次可掷双骰或付费出狱。')
          }
          break
        case 'shop':
          if (p.hand.length < 6 && p.cash > 120) return this.prompt('shop', shuffled(s, allKeys).slice(0, 4))
          this.event('notice', p.hand.length >= 6 ? '手牌已满，略过道具店。' : '余额不足，略过道具店。')
          break
        case 'market':
          return this.prompt('market')
        case 'lotto':
          if (p.cash > 88 && s.tickets.filter((t) => t.id === p.id).length < 9) return this.prompt('lotto')
          this.event('notice', '彩站已关闭本次选号。')
          break
        case 'fly':
          return this.prompt('fly')
        case 'oracle':
          return this.prompt(
            'oracle',
            one(
              s,
              s.players.filter((x) => !x.out)
            ).id
          )
        case 'arcade':
          return this.prompt('arcade', random(s, 2) ? 'duck' : 'coin')
        case 'quiz': {
          if (!s.drawPile.length)
            s.drawPile = shuffled(
              s,
              questions.map((_, i) => i)
            )
          return this.prompt('quiz', { index: s.drawPile.pop(), order: shuffled(s, [1, 2, 3]) })
        }
        case 'news': {
          const n = one(s, [
            ['获评校园创意奖', 300],
            ['校园马拉松夺冠', 520],
            ['错过还书日', -120],
            ['校车轮胎漏气，分摊维修费', -200],
            ['全校发放清凉补贴', 168, true],
            ['单车乱停，缴纳保管费', -160],
          ])
          this.event('news', n[0], { why: n[0], amount: n[1], all: !!n[2] })
          for (const a of n[2] ? s.players : [p]) if (!a.out) this.money(a, n[1], n[0])
          break
        }
        case 'chance': {
          const roll = random(s, 8)
          if (roll === 0) this.draw(p, 2, '社团招新')
          if (roll === 1) this.money(p, 420, '实习津贴到账')
          if (roll === 2) {
            p.star = 24
            this.event('shield', '捡到一枚保护星，未来 24 步受保护。')
          }
          if (roll === 3) {
            const selection = owned(s, p.id).filter((k) => board[k].kind === 'land' && s.tiles[k].level < 4)
            if (selection.length) this.level(one(s, selection), 1)
            else this.money(p, 280, '志愿服务奖')
          }
          if (roll === 4) this.money(p, -280, '忘带伞，叫车返校')
          if (roll === 5) {
            p.dir *= -1
            this.event('notice', '遇到临时施工，掉头前进。')
          }
          if (roll === 6) this.money(p, -220, '宿舍空调补缴电费')
          if (roll === 7) {
            if (guard) this.event('shield', '保护星挡下了意外关押。')
            else {
              const from = p.pos
              p.pos = 10
              p.jail = 2
              this.event('travel', '夜探禁区，被送进监狱。', { from, i: 10 })
            }
          }
          break
        }
      }
    this.finish()
  }
  drawLotto() {
    const s = this.s,
      num = 1 + random(s, 9)
    const winners = s.tickets.filter((t) => t.n === num && !s.players[t.id].out).map((t) => s.players[t.id])
    const prize = winners.length ? Math.floor(s.pot / winners.length) : 0
    s.lastDraw = { num, day: s.day, prize, winners: winners.map((p) => p.id) }
    const reason = prize
      ? winners.map((a) => a.name).join('、') + ' 每人得 ' + prize
      : s.day === s.days
        ? '本期无人中签'
        : '无人中签，下期加奖 200'
    s.pot = prize ? 1388 : s.pot + 200
    s.tickets = []
    this.event('lotto', '开奖 ' + num + ' 号 · ' + reason, { num, reason })
    for (const w of winners) {
      w.stats.won += prize
      this.money(w, prize, '彩票中奖')
    }
  }
  end() {
    const s = this.s
    this.prompt('end')
    const list = rank(s),
      first = list[0]
    s.champions = list.filter((a) => !a.out && asset(s, a) === asset(s, first)).map((a) => a.id)
    this.event('end', '本局结束 · ' + s.champions.map((id) => s.players[id].name).join('、') + ' 胜出')
  }
  finish() {
    const s = this.s
    // 跳过出局的席位，到日历回绕才推进天数。停留计时只扣本人的行动。
    while (true) {
      const old = this.p
      if (old.grace && --old.grace === 0) old.god = null
      s.used = null
      s.turns++
      if (s.players.filter((a) => !a.out).length <= 1) return this.end()
      s.cursor++
      if (s.cursor === s.players.length) {
        s.cursor = 0
        if (s.day % 4 === 0 || s.day === s.days) this.drawLotto()
        if (s.day >= s.days) return this.end()
        s.day++
        s.mods = s.mods.map((x) => (x && x.until >= s.day ? x : null))
        s.previous = s.market.slice()
        s.market = s.market.map((x, k) =>
          Math.max(40, Math.min(450, Math.round(x * (1 + (random(s, 25 + 8 * k) - 11 - 4 * k) * 0.01))))
        )
        if (s.tiles.filter((t) => t.god !== null).length < 6) this.spawn()
        this.event('day', '第 ' + s.day + ' 天', { day: s.day })
        if ((s.day - 1) % giftEvery === 0) for (const a of s.players) if (!a.out) this.draw(a, 1, '补给')
      }
      const next = this.p
      if (next.out) continue
      if (next.rest || next.ice) {
        const key = next.rest ? 'rest' : 'ice'
        next[key]--
        this.event('skip', next.name + (key === 'rest' ? ' 正在疗养' : ' 被冰冻') + '，停留一天。')
        continue
      }
      this.prompt(next.jail ? 'jail' : 'roll')
      return
    }
  }
  run(action) {
    const s = this.s,
      p = this.p
    const { type, key, target = null, n } = action
    ensure(s.phase !== 'end' && !p.out)
    if (s.phase === 'roll') {
      if (type === 'card') return this.useCard(key, target)
      ensure(type === 'roll' && (n === 1 || n === 2))
      return this.roll(n)
    }
    if (s.phase === 'jail') {
      if (type === 'bail') {
        ensure(p.cash > bail)
        this.money(p, -bail, '支付保释金')
        p.jail = 0
      } else {
        ensure(type === 'pair')
        const a = 1 + random(s, 6),
          b = 1 + random(s, 6)
        this.event('dice', p.name + ' 出狱掷骰 ' + a + '、' + b, { dice: [a, b], pair: true, total: a + b })
        if (a !== b) {
          p.jail--
          this.event('notice', p.jail ? '点数不同，仍需等候。' : '关押期满，下次正常行动。')
          return this.finish()
        }
        p.jail = 0
        this.event('notice', '双骰同点，立即出狱！')
      }
      return this.prompt('roll')
    }
    if (type === 'pass') {
      ensure(['buy', 'shop', 'market', 'lotto', 'fly'].includes(s.phase))
      return this.finish()
    }
    ensure(type === s.phase)
    switch (type) {
      case 'buy': {
        const item = offer(s, p, n ?? 1)
        ensure(item?.ok)
        this.money(p, -item.cost, item.upgrade ? '加盖' : '认领地块')
        p.stats.bought++
        this.level(item.i, item.level - s.tiles[item.i].level, p.id)
        break
      }
      case 'shop': {
        ensure(s.prompt.includes(key) && p.hand.length < 6 && p.cash > cards[key].price)
        this.money(p, -cards[key].price, '道具店购物')
        p.hand.push(key)
        this.event('draw', p.name + ' 入手' + cards[key].name, { key })
        break
      }
      case 'fly': {
        ensure(Number.isInteger(n) && board[n] && board[n].kind !== 'fly')
        const from = p.pos
        p.pos = n
        this.event('travel', p.name + ' 飞往' + board[n].name, { from, i: n })
        return this.enter(true, p.star > 0, false)
      }
      case 'lotto': {
        const numbers = action.numbers
        ensure(
          Array.isArray(numbers) &&
            numbers.length > 0 &&
            numbers.length <= 9 &&
            p.cash > numbers.length * 88 &&
            new Set(numbers).size === numbers.length &&
            numbers.every(
              (a) =>
                Number.isInteger(a) && a >= 1 && a <= 9 && !s.tickets.some((t) => t.id === p.id && t.n === a)
            )
        )
        this.money(p, -numbers.length * 88, '购买 ' + numbers.length + ' 注')
        s.pot += numbers.length * 88
        for (const a of numbers) s.tickets.push({ id: p.id, n: a })
        break
      }
      case 'market': {
        ensure(
          Number.isInteger(target) &&
            stocks[target] &&
            Number.isInteger(n) &&
            n !== 0 &&
            p.shares[target] + n >= 0 &&
            p.shares[target] + n <= 10 &&
            p.cash > s.market[target] * n
        )
        p.shares[target] += n
        this.money(
          p,
          -n * s.market[target],
          (n > 0 ? '买入' : '卖出') + stocks[target] + ' ' + Math.abs(n) + ' 份'
        )
        break
      }
      case 'quiz': {
        ensure([1, 2, 3].includes(n))
        const answer = questions[s.prompt.index][1]
        this.money(p, n === 1 ? 360 : 80, n === 1 ? '答对了' : '答案是「' + answer + '」· 参与奖')
        break
      }
      case 'arcade':
        ensure(Number.isInteger(n) && n >= 0 && n <= 12)
        this.money(p, 60 + n * 45, (s.prompt === 'duck' ? '抓到黄鸭' : '拾到金币') + ' × ' + n)
        break
      case 'oracle': {
        ensure(n === 1 || n === -1)
        this.money(s.players[s.prompt], n === 1 ? 300 : -240, n === 1 ? '占卜 · 心愿实现' : '占卜 · 乌云压顶')
        break
      }
      default:
        throw Error('未知阶段')
    }
    this.finish()
  }
}

// 只保存一条完整指令结束后的局面。校验所有用于界面插值、查表和轮转的字段，
// 防止旧存档、损坏数据或来自同源页面的内容让离线版无法启动。
export function resumable(s) {
  const int = (x, lo = 0, hi = 1e9) => Number.isSafeInteger(x) && x >= lo && x <= hi
  const list = (v, n, f) => Array.isArray(v) && v.length === n && v.every(f)
  const spirit = (id) => id === null || int(id, 0, spirits.length - 1)
  const card = (k) => typeof k === 'string' && allKeys.includes(k)
  if (
    !s ||
    s.version !== VERSION ||
    ![12, 30].includes(s.days) ||
    !int(s.day, 1, s.days) ||
    !int(s.rng, 1, 0xffffffff) ||
    !int(s.level, 0, 2) ||
    !int(s.turns, 0, 240) ||
    (s.used !== null && !card(s.used))
  )
    return false
  if (!Array.isArray(s.players) || !int(s.players.length, 2, 8)) return false
  const count = s.players.length,
    id = (n) => int(n, 0, count - 1)
  if (!id(s.cursor) || !list(s.order, count, id) || new Set(s.order).size !== count) return false
  if (
    !s.players.every(
      (p, k) =>
        p &&
        p.id === k &&
        int(p.face, 0, 7) &&
        typeof p.name === 'string' &&
        p.name.length <= 16 &&
        int(p.pos, 0, N - 1) &&
        [1, -1].includes(p.dir) &&
        Array.isArray(p.hand) &&
        p.hand.length <= 6 &&
        p.hand.every(card) &&
        int(p.cash) &&
        p.out === (p.cash === 0) &&
        (!p.out || (int(p.final) && int(p.eliminated))) &&
        spirit(p.god) &&
        ['star', 'slow', 'jail', 'ice', 'rest', 'bomb', 'grace'].every((key) => int(p[key], 0, 24)) &&
        ['rent', 'paid', 'bought', 'cards', 'laps', 'steps', 'won'].every((key) => int(p.stats?.[key])) &&
        list(p.shares, 3, (x) => int(x, 0, 10))
    )
  )
    return false
  if (current(s).out || s.players.filter((p) => !p.out).length < 2) return false
  if (
    !list(
      s.tiles,
      N,
      (t, i) =>
        t &&
        spirit(t.god) &&
        [null, 'cone', 'c4', 'mine'].includes(t.trap) &&
        (t.owner === -1
          ? t.level === 0
          : id(t.owner) &&
            !s.players[t.owner].out &&
            board[i].price &&
            int(t.level, 1, board[i].kind === 'island' ? 1 : 4))
    )
  )
    return false
  if (
    !list(
      s.mods,
      groups.length,
      (x) => x === null || (x && [1, -1].includes(x.sign) && int(x.until, s.day, s.day + 2))
    )
  )
    return false
  if (
    !Array.isArray(s.log) ||
    s.log.length > 120 ||
    !s.log.every(
      (l) =>
        l &&
        int(l.day, 1, s.day) &&
        typeof l.text === 'string' &&
        (l.bill === undefined || typeof l.bill === 'string')
    )
  )
    return false
  if (!list(s.market, 3, (x) => int(x, 40, 450)) || !list(s.previous, 3, (x) => int(x, 40, 450))) return false
  if (
    !int(s.pot) ||
    (s.lastDraw !== null && !int(s.lastDraw?.num, 1, 9)) ||
    !Array.isArray(s.tickets) ||
    !s.tickets.every((t) => t && id(t.id) && int(t.n, 1, 9))
  )
    return false
  if (!Array.isArray(s.drawPile) || !s.drawPile.every((x) => int(x, 0, questions.length - 1))) return false
  const v = s.prompt
  switch (s.phase) {
    case 'roll':
      return true
    case 'jail':
      return current(s).jail > 0
    case 'buy':
      return !!offer(s)?.ok
    case 'shop':
      return list(v, 4, card)
    case 'arcade':
      return ['coin', 'duck'].includes(v)
    case 'quiz':
      return (
        int(v?.index, 0, questions.length - 1) &&
        list(v.order, 3, (n) => int(n, 1, 3)) &&
        new Set(v.order).size === 3
      )
    case 'oracle':
      return id(v) && !s.players[v].out
    case 'fly':
    case 'market':
    case 'lotto':
      return true
    default:
      return false
  }
}
