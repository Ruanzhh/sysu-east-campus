import { attackFx } from './attackFx.js'
import { survival } from './survival.js'
import { $ } from './engine.js'
import { colors, validName, inviteFormat } from './room-protocol.js'
import { connectRoom } from './room-client.js'
import { companions } from './companions.js'

export function multiplayer({
  duels,
  nightScene,
  spectral,
  enter,
  leave,
  canEnter,
  models,
  ground,
  sample,
  hero,
  canFight,
  receive,
  theatre,
  arrive,
  release,
  toast,
  refreshMap,
}) {
  const dialog = $('party'),
    button = $('onlineBtn'),
    name = $('nickname')
  const peers = companions(models, ground)
  button.hidden = false
  let client,
    room = '',
    roster = [],
    myId = '',
    retrying = false,
    ending = false,
    revision = ''
  const toggle = $('pvp')
  let enabled = false,
    pending = 0,
    armed = false
  const match = survival({
    openRoom: open,
    nightScene,
    bike: models.bike,
    ground,
    hero,
    sample,
    spectral,
    enter,
    leave,
    canEnter,
    toast,
    enabled: () => enabled,
    enable: () => setFight(true),
    wake: () => client?.wake(),
  })
  const available = () =>
    !match.night &&
    !match.paused &&
    enabled &&
    !match.ghost &&
    canFight() &&
    (!dialog.open || match.active)
  function setFight(on) {
    if (!on) match.withdraw()
    enabled = on
    pending = 0
    armed = false
    toggle.setAttribute('aria-pressed', String(on))
    toggle.classList.toggle('primary', on)
    toggle.textContent = on ? '玩家对战 · 已开启' : '玩家对战 · 已关闭'
    client?.wake()
  }
  toggle.onclick = () => setFight(!enabled)
  dialog.addEventListener('close', () => client?.wake())
  let nickname = ''
  try {
    nickname = localStorage.getItem('east_nickname') || ''
  } catch {}
  if (!validName(nickname)) nickname = ''
  name.value = nickname
  function notice(str = '') {
    $('notice').textContent = str
  }
  function open() {
    release()
    if (!dialog.open) dialog.showModal()
    duels.showOffer()
    $('partyClose').focus()
  }
  function status(text, mode = 'idle') {
    if ($('onlineLabel').textContent !== text) $('onlineLabel').textContent = text
    if (button.dataset.status !== mode) button.dataset.status = mode
  }
  function address(key) {
    const hash = key ? '#room=' + key : ''
    if (location.hash !== hash) history.replaceState(null, '', location.pathname + hash)
  }
  function settings(on, loading = false) {
    for (const id of ['partyStart', 'createBox']) $(id).hidden = on
    for (const id of ['roomInfo', 'roomPlayers', 'saveName']) $(id).hidden = !on
    $('createRoom').disabled = loading
    $('createRoom').textContent = loading ? '正在连接…' : '创建房间'
    name.disabled = loading
    $('partyTitle').textContent = on ? '同游房间' : '好友联机'
    $('endRoom').textContent = '结束房间'
    ending = false
  }
  function updateList() {
    const me = sample()
    const list = $('memberList')
    const key = roster
      .map((u) => [u.id, u.name, u.pose[4], u.host, u.playing, match.active].join('/'))
      .join('|')
    if (revision !== key) {
      revision = key
      list.replaceChildren()
      for (const u of roster) {
        const row = document.createElement('div'),
          title = document.createElement('span')
        row.className = 'member'
        title.className = 'playerName'
        title.style.setProperty('--player', colors[u.seat])
        title.textContent = u.name + (u.id === myId ? ' · 我' : '')
        const note = document.createElement('small')
        title.append(note)
        row.append(title)
        if (u.id !== myId && !match.active && !u.playing) {
          const b = document.createElement('button')
          b.textContent = '去会合'
          b.onclick = () => {
            const p = roster.find((p) => p.id === u.id)
            if (!p || p.playing || match.active) return notice('比赛期间不能会合')
            if (arrive(p, roster)) {
              dialog.close()
              client?.wake()
              toast('已到 ' + p.name + ' 身边')
            } else notice('附近没有安全落脚点，或你正在计时赛中。')
          }
          const fight = document.createElement('button')
          fight.className = 'duelChallenge'
          fight.textContent = '约战'
          fight.setAttribute('aria-label', '约战 ' + u.name)
          fight.onclick = () => duels.challenge(u.id)
          row.append(b, fight)
        }
        list.append(row)
      }
    }
    $('rosterCount').textContent = '房间成员 · ' + roster.length + ' / 6'
    for (const [i, u] of roster.entries()) {
      const d = Math.round(Math.hypot(u.pose[0] - me[0], u.pose[1] - me[1]))
      const detail =
        (u.down
          ? '倒地 · '
          : u.ghost
            ? '幽灵 · '
            : u.playing
              ? '参赛 · '
              : u.nightReady
                ? '逃亡 · '
                : u.ready
                  ? '已报名 · '
                  : '') +
        (u.host ? '房主 · ' : '') +
        (u.fight
          ? '对战 · ' + u.fight.hp + (u.playing ? '/100' : '/3')
          : u.pose[4] === 2
            ? '木棉 GT'
            : u.pose[4]
              ? '骑行'
              : '步行') +
        (u.id === myId || u.playing || match.active || (enabled && u.fight) ? '' : ' · ' + d + ' m')
      const node = list.children[i].querySelector('small')
      if (node.textContent !== detail) node.textContent = detail
    }
  }
  function start(key) {
    if (client) client.stop()
    room = key || ''
    settings(false, true)
    notice('正在连接同游房间…')
    status('连接中')
    client = connectRoom({
      room,
      name: nickname,
      sample,
      match: () => match.message(),
      fighting() {
        const punch = performance.now() < pending
        pending = 0
        if (!available()) {
          armed = false
          return null
        }
        return { hp: hero.hp, action: hero.action?.kind, punch, form: hero.form }
      },
      theatre,
      ready(reply, secret, initial) {
        const changed = reply.players.length !== roster.length
        const previous = roster
        roster = reply.players
        myId = reply.self
        const others = roster.filter((u) => u.id !== myId)
        const paused = match.paused
        match.update(reply, initial)
        if (paused !== match.paused) {
          pending = 0
          armed = false
          release()
        }
        for (const u of others) {
          if (!u.strike || previous.find((p) => p.id === u.id)?.strike?.at === u.strike.at) continue
          const [x, z, , , , level = 0] = u.strike.pose
          attackFx(u.strike.pose, ground.floorAt(x, z, level), u.strike.gear)
        }
        const active = available() && !!roster.find((u) => u.id === myId)?.fight
        if (active && armed && !initial)
          for (const u of others) {
            if (
              u.strike &&
              previous.find((p) => p.id === u.id)?.strike?.at !== u.strike.at &&
              receive(u.strike.pose, u.strike.gear)
            )
              toast(u.name + ' 击中你 · 体力 ' + hero.hp + (match.active ? '/100' : '/3'))
          }
        armed = active
        if (initial) {
          room = secret
          address(room)
          const link = location.origin + location.pathname + '#room=' + room
          $('invite').value = link
          $('shareInvite').hidden = !navigator.share
          const me = roster.find((u) => u.id === myId)
          name.placeholder = me.name
          settings(true)
          notice()
          if (key) {
            if (others.length && !theatre?.active)
              arrive(others.find((p) => p.host) || others[0], roster)
            if (dialog.open) dialog.close()
            toast(reply.theatre ? '已加入房间 · 点旧戏票加入调查' : '已加入房间 · 你是 ' + me.name)
          } else open()
        } else if (changed && !dialog.open) {
          toast('房间内有 ' + roster.length + ' 人 · 按 J 查看')
        }
        const owner = roster.find((p) => p.host)
        const mine = owner?.id === myId
        $('endRoom').hidden = !mine
        $('roomOwner').textContent = mine
          ? '你是房主，可报名并开局'
          : owner
            ? '房主 · ' + owner.name
            : '正在交接房主'
        if (!initial && mine && !previous.some((p) => p.id === myId && p.host))
          toast('你已接任房主 · 按 J 开局')
        if (retrying) notice()
        retrying = false
        status('同游 ' + roster.length + ' 人', 'online')
        peers.update(
          others.filter((u) => !u.ghost && (!match.active || u.playing)),
          performance.now(),
        )
        if (dialog.open) updateList()
        duels.sync(reply, client)
        refreshMap()
      },
      status(attempt) {
        retrying = true
        status('重连中', 'retry')
        notice('网络不稳定，正在重连 · ' + attempt)
        if (attempt >= 3) peers.update([], 0)
        if (!myId) {
          $('createRoom').disabled = false
          $('createRoom').textContent = '取消连接'
        }
      },
      stopped(reason) {
        duels.disconnect()
        theatre?.disconnect()
        match.reset()
        client = null
        setFight(false)
        room = myId = revision = ''
        roster = []
        peers.update([], 0)
        refreshMap()
        retrying = false
        settings(false)
        status('好友联机')
        address('')
        name.placeholder = '留空会自动取名'
        $('invite').value = ''
        $('memberList').replaceChildren()
        notice(reason)
        if (reason) open()
      },
    })
  }
  function setName() {
    const v = name.value.trim()
    if (!validName(v)) {
      notice('昵称限 8 个字，可用汉字、字母、数字、短横线和下划线。')
      return false
    }
    nickname = v
    try {
      localStorage.setItem('east_nickname', v)
    } catch {}
    return true
  }
  button.onclick = (e) => {
    e.preventDefault()
    open()
    if (myId) updateList()
  }
  $('pausedParty').onclick = open
  button.title = '好友联机 (J)'
  $('partyClose').onclick = $('backToGame').onclick = () => dialog.close()
  $('createRoom').onclick = () => {
    if (client) {
      client.stop()
      return
    }
    if (setName()) start('')
  }
  $('saveName').onclick = () => {
    if (!setName()) return
    client?.rename(nickname)
    notice('昵称已更新')
  }
  name.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) $(myId ? 'saveName' : 'createRoom').click()
  }
  $('leaveRoom').onclick = () => {
    client?.stop()
    dialog.close()
    toast('已退出房间，继续单人漫游')
  }
  $('endRoom').onclick = async () => {
    if (!ending) {
      ending = true
      $('endRoom').textContent = '确认结束'
      notice('结束后所有人都会退出，原链接不能再次使用。')
      return
    }
    try {
      await client?.close()
    } catch {
      notice('暂时无法结束房间，请重试。')
    }
  }
  $('copyInvite').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('invite').value)
      notice('已复制邀请链接，发给朋友即可加入。')
    } catch {
      $('invite').focus()
      $('invite').select()
      notice('已选中链接，请复制后发给朋友。')
    }
  }
  $('shareInvite').onclick = async () => {
    try {
      await navigator.share({ title: '东校漫游', url: $('invite').value })
    } catch (e) {
      if (e.name !== 'AbortError') notice('分享未成功，可以复制链接。')
    }
  }
  dialog.onclose = () => {
    ending = false
    $('endRoom').textContent = '结束房间'
    notice()
    button.blur()
  }
  function followInvite() {
    if (location.hash === '#play') {
      if (!client) address('')
      open()
      return
    }
    const key = new URLSearchParams(location.hash.slice(1)).get('room')
    if (key === null || (key === room && client)) return
    if (!inviteFormat.test(key)) {
      notice('邀请链接不完整，请让朋友重新发送。')
      open()
      return
    }
    start(key)
  }
  addEventListener('hashchange', followInvite)
  addEventListener('pagehide', () => {
    if (client) {
      const saved = room
      client.suspend()
      if (saved) address(saved)
    }
  })
  addEventListener('pageshow', (e) => {
    if (e.persisted) followInvite()
  })
  document.addEventListener('visibilitychange', () => client?.wake())
  followInvite()
  return {
    open() {
      open()
      if (myId) updateList()
    },
    match,
    get connected() {
      return !!myId
    },
    mahjong(cmd) {
      return client.mahjong(cmd)
    },
    punch() {
      if (available()) {
        pending = performance.now() + 300
        client?.wake()
      }
    },
    mark(c, s, full) {
      match.mark(c, s, full)
      if (myId && !match.active) peers.mark(c, s, full, sample(), enabled)
    },
    step(now) {
      client?.step(now)
    },
    draw(now, dt) {
      match.loot.draw(now)
      if (myId) peers.draw(now, dt, sample())
    },
    get showing() {
      return dialog.open
    },
  }
}
