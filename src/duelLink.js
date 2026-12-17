import { $ } from './engine.js'
import { fightStep } from './duel.js'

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
  function showOffer() {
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
    notice.firstChild.textContent = home
      ? '等待 ' + (target?.name || '对方') + ' 应战'
      : (target?.name || '好友') + ' 邀你上擂台'
    $('duelYes').hidden = home
    $('duelNo').textContent = home ? '撤回' : '婉拒'
    notice.hidden = false
  }
  $('party').addEventListener('close', showOffer)
  const reasons = {
    settling: '上一场正在结算，请稍后再约战',
    busy: '擂台有人约战或对手已报名其他比赛',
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
    s.at = s.view.tick
    s.started = packet.running
    s.buttons = packet.held.slice()
    s.taps = packet.edges.slice()
    s.predict |= s.press
    s.lag = false
    if (s.done) clearTimeout(timer)
  }
  async function exchange(s) {
    if (s !== session || s.done || s.pending) return
    const sent = performance.now()
    const pressed = s.press
    s.press = 0
    s.pending = true
    // Retry the same numbered input after an uncertain response. A lost reply
    // cannot spend a second power bar or duplicate a short button press.
    const cmd = s.retry || { cmd: 'keys', id: s.id, seq: ++s.seq, held: s.held, press: pressed }
    if (s.retry) s.press |= pressed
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
            : s.retry
              ? 45
              : s.press || cmd.held !== s.held
                ? 0
                : Math.max(18, (document.hidden ? 750 : 112) - (performance.now() - sent)),
        )
    }
  }
  function start(packet) {
    if (session || !packet.game) return
    if (!canPlay()) {
      room.duel({ cmd: 'quit', id: packet.id }).catch(() => {})
      return
    }
    notice.hidden = true
    offer = null
    const s = (session = {
      id: packet.id,
      slot: packet.ids.indexOf(me),
      seq: 0,
      rev: 0,
      held: 0,
      press: 0,
      predict: 0,
      ping: 0,
    })
    receive(s, packet)
    begin(packet.people, s.slot)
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
    if (offer && canPlay()) command({ cmd: 'accept', id: offer.id })
  }
  $('duelNo').onclick = () => {
    if (offer) command({ cmd: 'cancel', id: offer.id })
  }
  return {
    showOffer,
    get waiting() {
      return !!offer && offer.ids[0] === me
    },
    challenge(id) {
      if (!canPlay()) return message('请先结束当前玩法或取消报名')
      if (offer) return message('请先处理当前的约战')
      command({ cmd: 'offer', peer: id })
    },
    sync(packet, client) {
      room = client
      me = packet.self
      roster = packet.players
      const info = packet.duel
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
      me = ''
      lost()
    },
    keys(held, pressed) {
      const s = session
      if (!s || s.done) return
      s.press |= pressed
      s.predict |= pressed
      s.held = held
      if (!s.pending) schedule(s, 0)
    },
    view(now) {
      const s = session
      if (!s) return null
      // Between acknowledgements, predict at most 14 ticks. Each packet
      // replaces the preview. The room alone decides the result.
      if (!s.done && s.started) {
        const frames = Math.max(
          0,
          Math.min(14, Math.floor((now - s.since + Math.min(95, s.ping * 0.5)) * 0.06)),
        )
        while (s.view.tick < s.at + frames && s.view.stage !== 'end') {
          s.buttons[s.slot] = s.held
          s.taps[s.slot] |= s.predict
          s.predict = 0
          fightStep(s.view, s.buttons, s.taps)
          s.taps[0] = s.taps[1] = 0
        }
      }
      return s
    },
    leave() {
      if (session && !session.done) room?.duel({ cmd: 'quit', id: session.id }).catch(() => {})
      detach()
      room?.wake()
    },
  }
}
