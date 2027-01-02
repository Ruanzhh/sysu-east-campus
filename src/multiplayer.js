import { roomChat } from './replay/chat.js'
import chatCSS from './replay/chat.css' with {type:'text'}
import { isHeli, airborne } from './flight.js'
import { sportAt } from './venues.js'
import { attackFx } from './attackFx.js'
import { survival } from './survival.js'
import { $ } from './engine.js'
import { applyMotion, colors, validName, inviteFormat, jumpHeight } from './room-protocol.js'
import { connectRoom } from './room-client.js'
import { companions } from './companions.js'
import { streetStrike, streetWindow } from './streetMoves.js'
import { passengerSeat } from './passenger.js'
import { maxShotAge, rewindDelay, shotHistory, shotWindow } from './shotHistory.js'

export function multiplayer({
  flight,
  transport,
  duels,
  nightScene,
  spectral,
  enter,
  land,
  leave,
  canEnter,
  models,
  ground,
  sample,
  hero,
  current,
  canFight,
  receive,
  confirmed,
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
  if (matchMedia('(pointer:coarse), (max-width:680px)').matches)
    $('streetGuide').textContent =
      '同房间下车就能交手。按住「出拳」连击，按住「格挡」防正面。减速 + 踢腿可低扫，前进 + 闪避可前滚。也可在成员列表选择项目约战。'
  button.hidden = false
  let client,
    room = '',
    roster = [],
    myId = '',
    retrying = false,
    ending = false,
    revision = ''
  let pending,
    receipt,
    armed = false,
    nearby = [],
    updated = 0
  const sent = new Set()
  const trail = shotHistory()
  const car = passengerSeat(transport, sample, () => client?.wake(true), toast)
  const match = survival({
    openRoom: open,
    refreshMap,
    nightScene,
    bike: models.bike,
    ground,
    hero,
    sample,
    spectral,
    enter,
    land,
    leave,
    canEnter,
    toast,
    wake: (immediate) => client?.wake(immediate),
  })
  const style = document.createElement('style')
  style.textContent = chatCSS
  document.head.append(style)
  const chat = roomChat(() => client, sample, hero, release, toast, () => match.horror.replayEntities())
  const available = () =>
    !car.busy &&
    !match.night &&
    !match.field.airborne &&
    !match.paused &&
    !match.ghost &&
    canFight() &&
    (!dialog.open || match.active)
  function suspendCombat() {
    pending = receipt = null
    trail.clear()
    sent.clear()
    nearby = []
    armed = false
  }
  dialog.addEventListener('close', () => client?.wake())
  let nickname = ''
  try {
    nickname = localStorage.getItem('east_nickname') || ''
  } catch {}
  if (!validName(nickname)) nickname = ''
  name.value = nickname
  let confirmedAdmin = false
  function adminHint() {
    const hint = $('adminHint')
    hint.hidden = confirmedAdmin || name.value.trim() !== 'administer'
    if (!hint.hidden)
      hint.textContent = myId
        ? '点击「修改」保存昵称，同步后顶部会显示「系统管理」。'
        : '创建或加入房间后，顶部会显示「系统管理」。'
  }
  name.addEventListener('input', adminHint)
  function notice(str = '') {
    $('notice').textContent = str
  }
  function open(sport) {
    const choice = $('duelChoice')
    const local = sportAt(sample())
    for (const option of choice.options)
      if (option.value) option.disabled = option.hidden = option.value !== local
    choice.hidden = !local
    choice.value = sport && sport === local ? sport : ''
    match.throws.cancel()
    release()
    if (!match.active) suspendCombat()
    if (!dialog.open) dialog.showModal()
    adminHint()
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
  function updateLinks() {
    if (!client || !dialog.open) return
    const rows = $('memberList').children
    for (const [i, u] of roster.entries()) {
      const node = rows[i]?.querySelector('.memberLink')
      if (!node) continue
      const { mode, rtt } = u.id === myId ? { mode: 'local' } : client.connection(u.id)
      const latency = rtt == null ? '测量中' : rtt + ' ms'
      const label =
        mode === 'local'
          ? '本机'
          : mode === 'rtc'
            ? 'RTC 直连 · ' + latency
            : mode === 'ws'
              ? 'WebSocket · ' + latency
              : mode === 'legacy'
                ? 'WebSocket · 暂无测量'
                : 'HTTP 回退 · 暂无测量'
      if (node.dataset.link !== mode) node.dataset.link = mode
      if (node.textContent !== label) node.textContent = label
    }
  }
  let listedAt = 0
  function updateList() {
    listedAt = performance.now()
    const me = sample()
    const list = $('memberList')
    $('rideGuide').hidden = !roster.some((p) => p.trip)
    const key = roster
      .map((u) => [u.id, u.name, u.pose[4], u.host, u.game, u.contest, match.active, car.busy].join('/'))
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
        const note = document.createElement('small'),
          link = document.createElement('small')
        link.className = 'memberLink'
        link.title = u.id === myId ? '当前设备' : '你与这位好友之间的移动通道和往返延迟'
        title.append(note, link)
        row.append(title)
        if (u.id !== myId && !match.active && !u.game && !u.contest && !car.busy) {
          const b = document.createElement('button')
          b.textContent = '去会合'
          b.onclick = () => {
            const p = roster.find((p) => p.id === u.id)
            if (!p || p.game || p.contest || match.active) return notice('比赛期间不能会合')
            if (airborne(p.pose) || airborne(sample())) return notice('请等直升机降落后再会合')
            if (arrive(p, roster, true)) {
              dialog.close()
              client?.wake()
              toast('已到 ' + p.name + ' 身边')
            } else notice('附近没有安全落脚点，或你正在计时赛中。')
          }
          const fight = document.createElement('button')
          fight.className = 'duelChallenge'
          fight.textContent = '约战'
          fight.setAttribute('aria-label', '约战 ' + u.name)
          fight.onclick = () => {
            const sport = $('duelChoice').value
            if (
              sport &&
              (sportAt(sample()) !== sport ||
                sportAt(roster.find((p) => p.id === u.id)?.pose || []) !== sport)
            )
              return notice('双方需先到对应球场，可在地图中快速前往')
            duels.challenge(u.id, sport || undefined)
          }
          row.append(b, fight)
        }
        list.append(row)
      }
    }
    $('rosterCount').textContent = '房间成员 · ' + roster.length + ' / 6'
    for (const [i, u] of roster.entries()) {
      const d = Math.round(Math.hypot(u.pose[0] - me[0], u.pose[1] - me[1]))
      const detail =
        (u.host ? '房主 · ' : '') +
        (u.captain ? '队长 · ' : '') +
        (u.game
          ? { battle: '大逃杀', night: '校园异闻录', shift: '错层' }[u.game] +
            (u.playing ? (u.down ? '倒地' : u.ghost ? '观战' : '进行中') : '候场') +
            ' · '
          : '') +
        (u.contest ? u.contest + ' · ' : '') +
        (u.fight
          ? '体力 ' + u.fight.hp + '/' + (u.fight.maxHp ?? 3)
          : u.driver
            ? '副驾 · ' + roster.find((p) => p.id === u.driver)?.name
            : u.pose[4] === 2
              ? (isHeli(u.pose)
                  ? airborne(u.pose)
                    ? '云雀 H2 · 飞行中'
                    : '云雀 H2'
                  : u.pose[11]
                    ? '白鹭 X1'
                    : '木棉 GT') + (u.passenger ? ' · 满座' : '')
              : u.pose[4]
                ? '骑行'
                : '步行') +
        (u.id === myId || u.playing || u.contest || match.active ? '' : ' · ' + d + ' m')
      const node = list.children[i].querySelector('small')
      if (node.textContent !== detail) node.textContent = detail
    }
    updateLinks()
  }
  function start(key) {
    if (client) client.stop()
    room = key || ''
    settings(false, true)
    notice('正在连接同游房间…')
    let attackWindow = 450
    let lastRound = 0
    let hop = 0
    const seen = new Map()
    // Both a server push and a later sync can contain the same strike.
    // Keep one watermark per attacker even across a brief pause or reconnect.
    function resolve(u, hit, ack, serverNow, active) {
      if (active && ack?.to === myId && sent.delete(ack.at)) {
        if (match.active) {
          $('hitMark').animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], 260)
          if (ack.loss) {
            const mark = $('shotDamage')
            mark.textContent = ack.armor
              ? '护甲 ' + ack.armor + (ack.loss > ack.armor ? '  生命 ' + (ack.loss - ack.armor) : '')
              : String(ack.loss)
            mark.classList.toggle('shield', !!ack.armor)
            for (const anim of mark.getAnimations()) anim.cancel()
            mark.animate(
              [
                { opacity: 1, transform: 'translateY(4px)' },
                { opacity: 1, offset: 0.58 },
                { opacity: 0, transform: 'translateY(-16px)' },
              ],
              590,
            )
          }
        } else confirmed(u.id, ack.result)
      }
      if (!hit || hit.at <= (seen.get(u.id) ?? 0)) return
      seen.set(u.id, hit.at)
      if (!active || serverNow - hit.at > (match.active ? shotWindow : streetWindow)) return
      if (match.active) match.field.report(hit)
      const [x, z, , , , level = 0] = hit.pose
      if (!peers.previewed(u, hit)) {
        const move = streetStrike(hit.form)
        if (hit.seq) peers.swing(u.id, hit.seq, hit.form)
        attackFx(hit.pose, ground.floorAt(x, z, level), hit.gear, move?.side, move?.move, hit.aim)
      }
      if (hit.target && hit.target !== myId) return
      const now = performance.now()
      const delay = match.active && rewindDelay(hit, serverNow, hop)
      if (delay) trail.record(now, current(), hero.guard > 0)
      const hp = hero.hp,
        armor = hero.armor || 0
      const result = receive(
        hit.pose,
        hit.gear,
        hit.form,
        hit.aim,
        delay ? trail.pose(now, delay) : undefined,
      )
      if (!result) return
      if (match.active) match.field.report(hit, true)
      if (match.active) toast(u.name + ' 击中你 · 体力 ' + hero.hp + '/' + hero.maxHp)
      if (!match.active || hit.aim)
        receipt = {
          until: now + (match.active ? shotWindow : streetWindow),
          value: {
            to: u.id,
            at: hit.at,
            result,
            ...(match.active
              ? {
                  loss: hp - hero.hp + armor - (hero.armor || 0),
                  armor: armor - (hero.armor || 0),
                }
              : {}),
          },
        }
      client.wake(true)
    }
    $('roomTiming').textContent = '正在测量同步延迟…'
    status('连接中')
    client = connectRoom({
      voice: nightScene.shift.receive,
      talk: chat.receive,
      room,
      name: nickname,
      sample,
      entities: () =>
        match.night
          ? match.horror.entities()
          : !match.active && roster.find((p) => p.id === myId)?.host
            ? nightScene.superfish.snapshot()
            : undefined,
      travel: car.message,
      circuit: flight.message,
      items: flight.items,
      match: () => match.message(),
      fighting() {
        if (!available()) {
          suspendCombat()
          return null
        }
        const now = performance.now()
        const age = pending && now - pending.time
        const hit =
          pending && pending.match === match.active && age < (match.active ? attackWindow : streetWindow)
            ? pending
            : null
        pending = null
        return {
          hp: hero.hp,
          action: hero.action?.move === 'roll' ? 'roll' : hero.action?.kind,
          punch: !!hit,
          form: hit?.form ?? hero.form,
          atPose: hit?.pose,
          target: hit?.target,
          aim: hit?.angles,
          age: hit?.angles ? Math.min(maxShotAge, Math.round(now - hit.aimedAt + hop)) : undefined,
          receipt: receipt?.until > now ? receipt.value : undefined,
        }
      },
      theatre,
      linksChanged: updateLinks,
      combat({ from, round, hit, ack, sent: serverNow }, ping) {
        if (!armed || retrying || !available() || from === myId) return
        const u = roster.find((p) => p.id === from)
        if (!u || u.playing !== match.active || round !== (match.active ? lastRound : 0)) return
        if (ping != null) hop = Math.min(180, ping / 2)
        resolve(u, hit, ack, serverNow, true)
      },
      visual(id, seq, form, aim) {
        if (!armed || retrying || !available()) return
        const u = roster.find((p) => p.id === id)
        if (!u?.fight?.hp || seq <= u.seq || !peers.swing(id, seq, form)) return
        const [x, z, , , , level = 0] = u.pose
        const move = streetStrike(form)
        attackFx(u.pose, ground.floorAt(x, z, level), u.fight.gear, move?.side, move?.move, aim)
      },
      motion(id, tick, pose, ping, seq, stamp) {
        if (id === myId || match.paused || retrying) return
        const u = roster.find((p) => p.id === id)
        if (!applyMotion(roster, u, tick, pose, seq)) return
        const oneWay = Math.min(180, (ping ?? 0) / 2)
        peers.motion(u, oneWay, stamp)
        if (u.trip)
          car.motion(
            roster,
            roster.find((p) => p.id === myId),
            u,
            oneWay,
            stamp,
          )
        if (dialog.open && performance.now() - listedAt > 150) updateList()
        const target = nearby.find((p) => p.remote === id)
        if (target) {
          const [x, z, , , , level = 0] = pose
          Object.assign(target, { x, z, level, y: jumpHeight(pose) ?? ground.floorAt(x, z, level) })
        }
      },
      ready(reply, secret, initial, sentRide, timing, sentRace) {
        const received = performance.now()
        if (timing) {
          attackWindow = timing.attackWindow
          hop = timing.ping == null ? timing.oneWay : Math.min(180, timing.ping / 2)
          const transport =
            timing.transport === 'WebSocket'
              ? '服务器 WebSocket' + (timing.ping == null ? '' : ' 往返 ' + timing.ping + ' ms')
              : 'HTTP 回退'
          $('roomTiming').textContent =
            `${transport} · 同步往返 ${timing.rtt} ms · 近期平均 ${timing.mean} ms · 最高 ${timing.peak} ms · 服务端处理 ${reply.serverMs ?? '—'} ms`
        }
        const changed = reply.players.length !== roster.length
        const previous = roster
        roster = reply.players
        myId = reply.self
        for (const u of roster) {
          const grid = [reply.circuit, reply.otherCircuit].find(
            (s) => s?.phase !== 'result' && s?.drivers?.some((d) => !d.out && d.id === u.id),
          )
          const game = reply.duels?.find((d) => d.phase !== 'result' && d.ids.includes(u.id))
          if (grid)
            u.contest =
              (grid.mode === 'items' ? '飞车道具战' : '飞车竞速') +
              (grid.phase === 'lobby' ? '候场' : '进行中')
          else if (game)
            u.contest =
              ({ football: '足球', basketball: '篮球' }[game.sport] || '擂台') +
              (game.phase === 'live' ? '进行中' : '候场')
        }
        const others = roster.filter((u) => u.id !== myId)
        for (const id of seen.keys()) if (!others.some((p) => p.id === id)) seen.delete(id)
        if (
          !reply.match.paused &&
          lastRound === reply.match.round &&
          timing?.transport === 'WebSocket'
        ) {
          for (const u of others) {
            const recent = previous.find((p) => p.id === u.id)
            if (
              (recent?.motionAt || recent?.motionSeq) &&
              recent.trip === u.trip &&
              recent.round === u.round
            )
              applyMotion(roster, u, recent.motionAt, recent.pose, recent.motionSeq)
          }
        }
        if (lastRound !== reply.match.round) trail.clear()
        lastRound = reply.match.round
        const paused = match.paused,
          playing = match.active
        match.update(reply, initial, timing?.oneWay)
        const self = roster.find((u) => u.id === myId)
        chat.sync(reply, self)
        const isAdmin = self.name === 'administer'
        if (initial || confirmedAdmin !== isAdmin) {
          confirmedAdmin = isAdmin
          $('adminOpen').hidden = !isAdmin
          if (!isAdmin) $('adminPanel').close()
          adminHint()
          if (isAdmin) toast('系统管理已启用 · 按 J 查看顶部金色按钮')
        }
        if (playing !== match.active) suspendCombat()
        if (paused !== match.paused) {
          suspendCombat()
          release()
        }
        car.sync(roster, self, sentRide, timing?.oneWay)
        const present = available()
        const active = present && !!self?.fight
        updated = performance.now()
        if (!present) suspendCombat()
        else if (active && !match.active) {
          nearby = others
            .filter((u) => !u.playing && !u.pose[4] && u.fight)
            .map((u) => {
              const [x, z, , , , level = 0] = u.pose
              return {
                remote: u.id,
                x,
                z,
                level,
                hp: u.fight.hp,
                y: jumpHeight(u.pose) ?? ground.floorAt(x, z, level),
              }
            })
        }
        if (
          active &&
          self.strike &&
          (!match.active || self.strike.aim) &&
          previous.find((u) => u.id === myId)?.strike?.at !== self.strike.at
        ) {
          sent.add(self.strike.at)
          if (sent.size > 6) sent.delete(sent.values().next().value)
        }
        for (const u of others)
          resolve(
            u,
            u.strike,
            u.fight?.receipt,
            self.tick + (reply.serverMs ?? 0),
            active && armed && !initial,
          )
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
            const available = others.filter((p) => !p.playing && !p.contest)
            if (available.length && !theatre?.active && !me.playing)
              arrive(available.find((p) => p.host) || available[0], roster)
            if (dialog.open) dialog.close()
            toast(reply.theatre ? '已加入房间 · 地图 → 旧戏票 → 到场按 R 报名' : '已加入房间 · 你是 ' + me.name)
          } else open()
        } else if (changed && !dialog.open) {
          toast('房间内有 ' + roster.length + ' 人 · 按 J 查看')
        }
        const owner = roster.find((p) => p.host)
        const mine = owner?.id === myId
        $('endRoom').hidden = !mine
        $('roomOwner').textContent = mine
          ? '你是房主 · 各组队长独立开局'
          : owner
            ? '房主 · ' + owner.name
            : '正在交接房主'
        if (!initial && mine && !previous.some((p) => p.id === myId && p.host))
          toast('你已接任房主 · 按 J 管理房间')
        if (retrying) notice()
        retrying = false
        status('同游 ' + roster.length + ' 人', 'online')
        peers.update(
          others.filter(
            (u) => !u.ghost && !u.driver && (match.active ? u.round === lastRound : !u.playing),
          ),
          performance.now(),
          roster,
          myId,
          match.paused ? 0 : timing?.oneWay,
          reply.match,
        )
        if (dialog.open) updateList()
        // Race elapsed time is stamped at server ingress, before database work.
        // The motion extrapolation cap would skew the countdown on slow links.
        const rtt = timing?.rtt ?? 0
        const processing = Math.min(reply.serverMs ?? 0, rtt)
        const age = processing + Math.min(500, (rtt - processing) / 2) + (performance.now() - received)
        flight.sync(reply, age, sentRace)
        if (!flight.active) duels.sync(reply, client)
        refreshMap()
      },
      status(attempt) {
        flight.retrying()
        suspendCombat()
        retrying = true
        $('roomTiming').textContent = '同步中断，正在重连…'
        status('重连中', 'retry')
        notice('网络不稳定，正在重连 · ' + attempt)
        if (attempt >= 3) peers.update([], 0)
        if (!myId) {
          $('createRoom').disabled = false
          $('createRoom').textContent = '取消连接'
        }
      },
      stopped(reason) {
        chat.close()
        flight.disconnect()
        car.reset()
        duels.disconnect()
        theatre?.disconnect()
        confirmedAdmin = false
        $('adminOpen').hidden = true
        match.reset()
        client = null
        suspendCombat()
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
        // A second modal would block touch and keyboard input in the exhibit.
        if (theatre?.yellow?.active) theatre.yellow.disconnect(reason)
        else if (reason) open()
      },
    })
  }
  function setName() {
    const v = name.value.trim()
    if (!validName(v)) {
      notice('昵称限 10 个字，可用汉字、字母、数字、短横线和下划线。')
      return false
    }
    if (v !== 'administer') match.setFree(false)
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
  async function savedBeforeLeaving(){
    const current=client
    const saved=await chat.checkpoint()
    return current===client&&(saved||confirm('最新片段尚未备份。继续退出会丢失未下载的内容，仍要退出吗？'))
  }
  $('leaveRoom').onclick = async () => {
    if(!await savedBeforeLeaving())return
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
      if(!await savedBeforeLeaving())return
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
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !match.active) suspendCombat()
    client?.wake()
  })
  followInvite()
  return {
    open(sport) {
      open(sport)
      if (myId) updateList()
    },
    match,
    car,
    get fishOwner() {
      if (!myId) return
      const owner = roster.find((p) => p.host)
      if (owner?.id !== myId) return { state: owner?.entities, hide: match.active }
    },
    get connected() {
      return !!myId
    },
    direct(id) {
      return client?.connection(id).mode === 'rtc'
    },
    voice(id, frame) {
      client?.voice(id, frame)
    },
    syncPosition() {
      client?.wake(true)
    },
    club(kind, cmd) {
      return client.club(kind, cmd)
    },
    poker(cmd) {
      return client.poker(cmd)
    },
    mahjong(cmd) {
      return client.mahjong(cmd)
    },
    bodies: peers.bodies,
    targets() {
      return peers.bodies().filter((p) => !match.throws.obscured(p))
    },
    opponents() {
      return armed && updated + streetWindow > performance.now() && available() && !match.active
        ? nearby
        : []
    },
    get readyToFire() {
      return !!myId && !retrying && available() && !pending
    },
    punch(target, angles, click) {
      if (myId && !retrying && available()) {
        const now = performance.now()
        pending = {
          time: now,
          aimedAt: click?.time ?? now,
          angles,
          match: match.active,
          pose: click?.pose ?? (match.active && !angles ? undefined : sample()),
          form: hero.form,
          target,
        }
        client?.swing(hero.form, angles)
        client?.wake(true)
      }
    },
    mark(c, s, full) {
      match.mark(c, s, full)
      if (myId && !match.active) peers.mark(c, s, full, sample())
    },
    step(now) {
      if (myId) { car.step(now); chat.frame(now) }
      if ((pending || armed) && !available()) suspendCombat()
      if (armed && match.active && hero.hp > 0)
        trail.record(performance.now(), current(), hero.guard > 0)
      client?.step(now)
    },
    draw(now, dt) {
      match.loot.draw(now)
      match.throws.draw(now)
      if (myId) peers.draw(now, dt, sample(), car, match.throws, match.field)
    },
    get showing() {
      return dialog.open
    },
  }
}
