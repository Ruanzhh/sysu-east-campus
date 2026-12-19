import {
  board,
  cards,
  spirits,
  current,
  rent,
  buildCost,
  asset,
  owned,
  walk,
  ahead,
  priceMod,
  islands,
} from './catalog.js'
import { random, shuffled, options, streetHomes, hasHouse, bail, offer } from './engine.js'

const best = (arr, score) => arr.map((item) => ({ item, v: score(item) })).sort((a, b) => b.v - a.v)[0]
const feeSide = (s, p, i) => (s.tiles[i].owner === p.id ? 1 : s.tiles[i].owner === -1 ? 0 : -1)
const evalLand = (s, p, i, protection = false) => {
  const t = s.tiles[i],
    b = board[i]
  let v = 0
  if (t.god !== null) v += [650, 250, 720, 80, -360, -460, -75, 200][t.god]
  if (t.trap === 'mine' && !protection) return -760
  if (t.trap === 'c4' && !protection) v -= 280
  if (b.price) {
    if (t.owner !== -1 && t.owner !== p.id) {
      if (p.god === 2 && b.kind === 'land') v += 600
      else if (!protection && p.god !== 0) v -= rent(s, i) + 80
    } else if (p.god !== 4 && p.cash > buildCost(s, i)) {
      const count = owned(s, p.id).filter((k) =>
        b.kind === 'land' ? board[k].group === b.group : islands.includes(k)
      ).length
      if (t.owner === -1) v += 135 + count * 245 + b.price * 0.1
      else if (t.level < 4 && b.kind === 'land') v += 200 + count * 85
    }
  } else {
    v +=
      {
        start: 920,
        bank: Math.min(900, p.cash * 0.15),
        draw: 160,
        arcade: 330,
        fly: 540,
        quiz: 220,
        news: 40,
        lotto: 60,
        market: 35,
        shop: 105,
        chance: 50,
        oracle: 85,
        jail: protection ? 0 : -420,
      }[b.kind] || 0
  }
  return v
}
function landingValues(s, p) {
  let extra = 0,
    stop = null,
    tileValue = 0
  const values = [0]
  for (let n = 1; n <= 12; n++) {
    const i = walk(p, n),
      t = s.tiles[i],
      guard = p.star >= n
    if (stop === null) {
      if (i === 0) extra += 450
      if (p.god === 6 && hasHouse(s, i)) extra -= feeSide(s, p, i) * 150
      tileValue = extra + evalLand(s, p, i, guard) - (i === 0 ? 450 : 0)
      if (t.trap === 'cone' || (t.trap === 'mine' && !guard)) stop = n
      if (t.trap === 'c4' && !guard) extra -= 180
    }
    values.push(tileValue)
  }
  return values
}
const expected = (v, count) => {
  let sum = 0
  for (let i = 1; i <= 6; i++) for (let j = 1; j <= 6; j++) sum += v[count === 1 ? i : i + j]
  return sum / 36
}
function chooseCard(s, p, v) {
  const other = s.players.filter((a) => a !== p && !a.out)
  const rivalBias = (a) => Math.min(160, Math.max(-40, (asset(s, a) - asset(s, p)) / 30))
  const may = best([1, 2], (n) => expected(v, n)).v
  const choices = []
  for (const key of new Set(p.hand)) {
    for (const target of options(s, key)) {
      const near = s.players[target],
        tile = s.tiles[target]
      let score = 0
      switch (key) {
        case 'pick':
          score = v[target] - may
          break
        case 'bot':
          score = ahead(p).reduce(
            (a, i) =>
              a +
              (s.tiles[i].trap && s.tiles[i].trap !== 'cone'
                ? 200
                : s.tiles[i].god === 5 || s.tiles[i].god === 4
                  ? 130
                  : s.tiles[i].god !== null
                    ? -65
                    : 0),
            0
          )
          break
        case 'star':
          score = 120 + Math.max(0, -Math.min(...v.slice(1))) * 0.7 + (p.bomb ? 180 : 0)
          break
        case 'mine':
        case 'c4':
        case 'cone': {
          const d = ahead(p).indexOf(target) + 1
          if (key === 'cone') score = v[d] - may - 20
          else
            score =
              (d > 5 ? 75 : -105) +
              other.filter((a) => ahead(a, 6).includes(target)).length * 65 -
              (d <= 6 ? 85 : 0)
          break
        }
        case 'car':
          score = 90 - may * 0.45
          break
        case 'rocket':
          score =
            -feeSide(s, p, target) * tile.level * 80 +
            other.filter((a) => a.pos === target && !a.star).length * 130 -
            (p.pos === target ? 500 : 0)
          break
        case 'slow':
          score = near === p ? Math.min(v[1], v[2], v[3]) - 120 : 90 + rivalBias(near)
          break
        case 'back':
          score =
            near === p
              ? expected(landingValues(s, { ...p, dir: -p.dir }), 1) - may - 20
              : 50 + rivalBias(near) * 0.3
          break
        case 'rise':
          score = streetHomes(s, p).reduce((val, b) => val + (s.tiles[b.i].owner === p.id ? 280 : -95), 0)
          break
        case 'break':
          score = ahead(p).reduce(
            (val, i) => val + (hasHouse(s, i) ? -feeSide(s, p, i) * s.tiles[i].level * 110 : 0),
            0
          )
          break
        case 'ice':
          score = 110 + rivalBias(near)
          break
        case 'steal':
          score = 65 + near.hand.length * 14 + (p.hand.length >= 5 ? -30 : 35) + rivalBias(near) * 0.5
          break
        case 'free':
          score = (near === p ? -1 : 1) * { lucky: 160, bad: -220, both: 0 }[spirits[near.god].mood]
          break
        case 'up':
        case 'down': {
          const sign = key === 'up' ? 1 : -1
          score = board
            .filter((b) => b.group === target)
            .reduce((a, b) => a + feeSide(s, p, b.i) * sign * (60 + rent(s, b.i) * 0.23), 0)
          break
        }
      }
      choices.push({ type: 'card', key, target, score: score + random(s, 30) })
    }
  }
  const c = best(choices, (c) => c.score)
  return c && c.v > (p.hand.length >= 5 ? 35 : 78) ? c.item : null
}
// 电脑只使用公开棋盘、自己的手牌和对手的牌数；与人类走同一条操作入口。
export function decide(s) {
  const p = current(s),
    skill = s.level,
    loose = random(s, 100) < [68, 20, 3][skill]
  const pass = { type: 'pass' }
  switch (s.phase) {
    case 'roll': {
      if (!s.used && p.hand.length && (!loose || random(s, 3) === 0)) {
        const c = chooseCard(s, p, landingValues(s, p))
        if (c) return c
      }
      if (p.slow || loose) return { type: 'roll', n: p.slow ? 1 : random(s, 2) + 1 }
      const v = landingValues(s, p)
      return { type: 'roll', n: expected(v, 2) + 15 > expected(v, 1) ? 2 : 1 }
    }
    case 'jail':
      return { type: p.cash > bail + 640 && !loose && s.day < s.days ? 'bail' : 'pair' }
    case 'buy': {
      const reserve = s.day === s.days ? 15 : skill === 0 ? 280 : Math.max(210, Math.min(740, s.day * 32))
      if (
        (p.cash - buildCost(s, p.pos) < reserve && priceMod(s, p.pos) >= 0) ||
        (loose && random(s, 10) < 2) ||
        (priceMod(s, p.pos) > 0 && s.day > s.days - 3)
      )
        return pass
      const two = offer(s, p, 2)
      return { type: 'buy', n: two?.ok && p.cash - two.cost > reserve + 280 && !loose ? 2 : 1 }
    }
    case 'fly': {
      const list = board.filter((b) => b.kind !== 'fly')
      const chosen = loose
        ? list[random(s, list.length)]
        : best(
            list,
            (b) =>
              evalLand(s, p, b.i, p.star > 0) +
              random(s, 80) +
              (b.i === 0 ? -410 : 0) +
              (b.kind === 'bank' ? -160 : 0)
          ).item
      return { type: 'fly', n: chosen.i }
    }
    case 'shop': {
      const options = s.prompt.filter((k) => p.cash > cards[k].price + 600)
      const key = best(
        options,
        (k) => (({ star: 8, pick: 8, rocket: 6, ice: 4, back: 4, steal: 5, bot: 4 })[k] || 2) + random(s, 4)
      )?.item
      return key && !loose ? { type: 'shop', key } : pass
    }
    case 'market': {
      if (p.cash < 1200) {
        const j = p.shares.findIndex((x) => x > 0)
        if (j >= 0) return { type: 'market', target: j, n: -p.shares[j] }
      }
      const i = random(s, 3)
      const n = Math.min(10 - p.shares[i], Math.floor((p.cash - 1600) / s.market[i]), 2)
      return n > 0 && s.day < s.days ? { type: 'market', target: i, n } : pass
    }
    case 'lotto': {
      const mine = s.tickets.filter((t) => t.id === p.id)
      const nums = shuffled(s, [1, 2, 3, 4, 5, 6, 7, 8, 9]).filter((n) => !mine.some((t) => t.n === n))
      return p.cash > 880 && nums.length
        ? { type: 'lotto', numbers: nums.slice(0, p.cash > 2600 ? 2 : 1) }
        : pass
    }
    case 'oracle':
      return { type: 'oracle', n: s.prompt === p.id || (skill === 0 && loose) ? 1 : -1 }
    case 'quiz':
      return { type: 'quiz', n: random(s, 100) < [45, 72, 91][skill] ? 1 : 2 + random(s, 2) }
    case 'arcade':
      return { type: 'arcade', n: 3 + random(s, 5) + skill }
    default:
      throw Error('没有待处理的行动 ' + s.phase)
  }
}
