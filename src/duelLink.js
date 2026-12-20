import { sportAt } from './venues.js'
import { $ } from './engine.js'
import { prediction } from './duelTimeline.js'

// Invitations travel with regular room snapshots. Only the two players in a
// live match send fast input packets, with at most one request in flight.
export function duelLink({ canPlay, begin, exit, toast }) {
  let room,
    me,
    roster = [],
    offer = null,
    loading = false,
    session = null,
    timer,
    closed = '',
    epoch = 0
  const notice = document.createElement('div')
  notice.id = 'duelOffer'
  notice.hidden = true
  notice.innerHTML = '<span></span><button id="duelYes">应战</button><button id="duelNo">婉拒</button>'
  document.body.append(notice)
  let info,
    games = []
  const lobby = document.createElement('div')
  $('duelChoice').parentElement.after(lobby)
  function renderTeams() {
    lobby.replaceChildren()
    if (!room || session) return
    const button = (text, cmd, data = {}) => {
      const b = document.createElement('button')
      b.textContent = text
      b.disabled = loading
      b.onclick = () => command({ cmd, id: info?.id, ...data })
      lobby.append(b)
    }
    if (info?.phase === 'offer' || info?.phase === 'live') return
    if (!info)
      for (const g of games) {
        if (g.phase === 'live')
          button('观战 · ' + ({ football: '足球', basketball: '篮球' }[g.sport] || '擂台'), 'watch', {
            id: g.id,
          })
      }
    const pose = roster.find((p) => p.id === me)?.pose
    const sport = pose && sportAt(pose)
    const team = info ?? games.find((g) => g.sport === sport && g.phase !== 'result')
    if (team?.phase === 'lineup' && team.ids.includes(me)) button('退出报名', 'withdraw')
    if (!sport || (team && (team.sport !== sport || team.phase !== 'lineup'))) return
    for (const [i, name] of ['蓝队', '红队'].entries()) {
      const names = team?.ids
        .filter((_, k) => team.teams[k] === i)
        .map((id) => roster.find((p) => p.id === id)?.name || '玩家')
      button('报名' + name + ' · ' + (names?.join('、') || '空位'), 'signup', { team: i, sport })
    }
    if (team?.ids[0] === me && new Set(team.teams).size === 2) button('开始比赛', 'kickoff', { sport })
  }
  function showOffer() {
    renderTeams()
    if (!offer || session || !canPlay()) {
      notice.hidden = true
      return
    }
    const home = offer.ids[0] === me
    const target = roster.find((u) => u.id === offer.ids[home ? 1 : 0])
    const party = $('party')
    if (party.open) {
      if (notice.parentNode !== party) party.querySelector('.row').after(notice)
    } else if (notice.parentNode !== document.body) document.body.append(notice)
    const title =
      offer.sport === 'football' ? '足球 3V3' : offer.sport === 'basketball' ? '篮球 2V2' : ''
    notice.firstChild.textContent = home
      ? (title ? title + ' · ' : '') + '等待 ' + (target?.name || '对方') + ' 应战'
      : (target?.name || '好友') + (title ? ' 邀你参加 ' + title : ' 邀你上擂台')
    $('duelYes').hidden = home
    $('duelNo').textContent = home ? '撤回' : '婉拒'
    notice.hidden = false
  }
  $('party').addEventListener('close', showOffer)
  const reasons = {
    settling: '上一场正在结算，请稍后再约战',
    venue: '请双方先前往对应球场',
    busy: '这个项目已有比赛，或对方正在参加其他活动',
    invalid: '无法发起这场约战',
    expired: '房间已断开',
    stale: '这场约战已结束',
    denied: '仅限受邀玩家应战',
  }
  function message(s) {
    if ($('party').open) $('notice').textContent = s
    else toast(s)
  }
  function detach() {
    if (session) closed = session.id
    clearTimeout(timer)
    session = null
    epoch++
    loading = false
    offer = null
    notice.hidden = true
  }
  function lost(s) {
    const playing = !!session
    detach()
    if (playing) exit()
    if (s) message(s)
  }
  function schedule(s, delay) {
    if (s !== session || s.done) return
    clearTimeout(timer)
    timer = setTimeout(() => exchange(s), delay)
  }
  function receive(s, packet) {
    if (s !== session || packet.rev < s.rev) return
    s.rev = packet.rev
    s.seq = Math.max(s.seq, packet.seq || 0)
    s.done = packet.phase === 'result'
    s.since = performance.now()
    s.view = packet.game
    s.started = packet.running
    s.predict.receive(packet, s.since, s.ping)
    s.lag = false
    if (s.done) clearTimeout(timer)
  }
  async function exchange(s) {
    if (s !== session || s.done || s.pending) return
    const sent = performance.now()
    s.pending = true
    // Retry the same numbered input after an uncertain response. A lost reply
    // cannot spend a second power bar or duplicate a short button press.
    const cmd =
      s.slot < 0
        ? { cmd: 'watch', id: s.id }
        : s.retry || { cmd: 'keys', id: s.id, seq: ++s.seq, ...s.predict.take(sent) }
    s.retry = cmd
    try {
      const reply = await room.duel(cmd)
      if (session !== s) return
      if (reply.error === 'retry') throw Error('retry')
      if (reply.error) return lost(reasons[reply.error] || '对战已结束')
      s.ping = performance.now() - sent
      s.retry = null
      receive(s, reply)
    } catch {
      if (session !== s) return
      s.lag = true
      if (performance.now() - s.since > 15500) return lost('联机超时，已返回校园')
    } finally {
      s.pending = false
      if (session === s && !s.done)
        schedule(
          s,
          s.lag
            ? 400
            : s.predict.dirty
              ? 0
              : Math.max(18, (document.hidden ? 750 : 112) - (performance.now() - sent)),
        )
    }
  }
  function start(packet) {
    if (session || !packet.game) return
    if (!canPlay()) {
      if (packet.ids.includes(me)) room.duel({ cmd: 'quit', id: packet.id }).catch(() => {})
      return
    }
    notice.hidden = true
    offer = null
    const s = (session = {
      id: packet.id,
      slot: packet.ids.indexOf(me),
      seq: 0,
      rev: 0,
      predict: prediction(packet.ids.indexOf(me)),
      ping: 0,
    })
    receive(s, packet)
    begin(packet.people, s.slot, packet.sport, packet.game.controllers)
    if (!s.done) schedule(s, 0)
  }
  async function command(cmd) {
    if (!room || loading) return
    const ticket = epoch
    loading = true
    try {
      const reply = await room.duel(cmd)
      if (epoch !== ticket) return
      if (reply.error) {
        if (reply.error === 'stale') offer = null
        message(reasons[reply.error] || '指令未生效，请再试一次')
      } else if (reply.closed) {
        offer = null
      } else if (reply.phase === 'offer') {
        offer = reply
        if (cmd.cmd === 'offer' && $('party').open) $('party').scrollTop = 0
      } else if (reply.game) start(reply)
      room.wake()
    } catch {
      if (ticket === epoch) message('网络不稳定，请重试')
    } finally {
      if (ticket === epoch) {
        loading = false
        showOffer()
      }
    }
  }
  $('duelYes').onclick = () => {
    if (offer && canPlay()) command({ cmd: 'accept', id: offer.id, sport: offer.sport })
  }
  $('duelNo').onclick = () => {
    if (offer) command({ cmd: 'cancel', id: offer.id })
  }
  return {
    showOffer,
    get waiting() {
      return !!offer && offer.ids[0] === me
    },
    challenge(id, sport) {
      if (!canPlay()) return message('请先结束当前玩法或取消报名')
      if (offer) return message('请先处理当前的约战')
      command({ cmd: 'offer', peer: id, sport })
    },
    sync(packet, client) {
      room = client
      me = packet.self
      roster = packet.players
      games = packet.duels ?? (packet.duel ? [packet.duel] : [])
      info = games.find((g) => g.phase !== 'result' && g.ids.includes(me))
      if (loading || session) return
      if (!info?.ids.includes(me)) {
        if (offer) message('约战已结束或对方已婉拒')
        offer = null
      } else if (info.phase === 'offer') offer = info
      else if (info.phase === 'live' && info.id !== closed) command({ cmd: 'state', id: info.id })
      else offer = null
      showOffer()
    },
    disconnect() {
      room = null
      roster = []
      games = []
      info = null
      me = ''
      lost()
    },
    keys(held, pressed) {
      const s = session
      if (!s || s.done || s.slot < 0) return
      s.predict.input(held, pressed, performance.now())
      if (!s.pending) schedule(s, 0)
    },
    view(now) {
      const s = session
      if (!s) return null
      if (!s.done && s.started) s.predict.advance(now)
      return s
    },
    leave() {
      if (session && session.slot >= 0 && !session.done)
        room?.duel({ cmd: 'quit', id: session.id }).catch(() => {})
      detach()
      room?.wake()
    },
  }
}
