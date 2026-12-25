import { durations } from '../src/absence/chapters.js'
import {
  step,
  changeTask,
  chaseCountdown,
  finalLeadMs,
  taskProtected,
  sites,
  sideGroups,
  currentMemory,
  pickups,
  clueSpots,
  nearestClue,
  near,
  lampRack,
} from '../src/absence/story.js'
import { playTask, resizeTask } from './investigations.js'
import { roofBounds } from '../src/roofBounds.js'
import { U, W } from '../src/campusGround.js'

// Horizontal footprint only: readers can be upstairs or just outside the entrance.
// The third dining hall and psychology wing are not covered by the roof rectangles.
const buildings = [
  [-102, 871, 53, 36, (-85.35 * Math.PI) / 180],
  [U(496) + 44, W(672) - 9, 51, 16, 0],
  ...roofBounds,
]
function outsideDistance([cx, cz, w, d, yaw], x, z) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const dx = x - cx,
    dz = z - cz
  return Math.hypot(
    Math.max(0, Math.abs(dx * c - dz * s) - w),
    Math.max(0, Math.abs(dx * s + dz * c) - d),
  )
}
function audience(item, active, owner) {
  const building = buildings.find((b) => outsideDistance(b, item.x, item.z) <= 2)
  return active.filter(
    ({ seat, pose: [x, z] }) =>
      seat === owner ||
      (building ? outsideDistance(building, x, z) <= 10 : Math.hypot(x - item.x, z - item.z) <= 25),
  )
}

function remember(s, seat, diary, now) {
  const chapter = sideGroups.findIndex((group) => group[0] === diary)
  if (chapter < 1 || !s.pages.includes(diary) || currentMemory(s, seat, now)) return
  const seen = ((s.seenDiaries ??= {})[seat] ??= [])
  if (seen.includes(diary)) return
  seen.push(diary)
  const id = 7 + chapter
  s.memories ??= {}
  s.memories[seat] = { id, start: now, end: now + durations[id] * 1000 }
}
function collect(s, item, active, owner, now) {
  const { side, id } = item
  if (!pickups(s, side).includes(id)) return
  delete s.call
  delete s.until
  delete s.reading
  const nearby = audience(item, active, owner)
  s.pages.push(id)
  if (side && typeof id === 'number') {
    // Freeze the audience at pickup. Other seats remain free to explore.
    for (const p of nearby) remember(s, p.seat, id, now)
    if (!pickups(s, true).length) s.side++
    return
  }
  s.readAt = now
  s.reading = { owner, id, audience: nearby.map((p) => p.seat) }
  s.queue = [id]
  if (!pickups(s, side).length) s[side ? 'pendingSide' : 'pendingMain'] = true
}
function afterReading(s, seed, seats, now) {
  if (s.pendingSide) {
    s.side++
    delete s.pendingSide
  }
  if (s.pendingMain) {
    delete s.pendingMain
    step(s, seed, s.stage + 1, seats, now)
    if (s.stage === 4 && s.side !== 6) s.countdownAt = now + finalLeadMs
    if (s.stage === 4 && s.side === 6) {
      s.mode = 'vote'
      s.votes = {}
    }
  }
}
export function advance(s, seed, rows, me, now, cmd = {}) {
  const active = rows.filter((p) => !p.eliminated && p.health > 0 && p.present)
  const seats = active.map((p) => p.seat)
  if (!seats.length) return
  const seat = me.seat
  const { op, value } = cmd
  if (s.film) {
    if (op === 'skip' && value === s.film.start && seats.includes(seat)) {
      s.skipped ??= []
      if (!s.skipped.includes(seat)) s.skipped.push(seat)
    }
    if (now < s.until && !seats.every((k) => s.skipped?.includes(k))) return
    delete s.skipped
    delete s.film
    delete s.until
    afterReading(s, seed, seats, now)
    return
  }
  const memory = currentMemory(s, seat, now)
  if (memory && op === 'skip' && value === memory.start) {
    delete s.memories[seat]
    return
  }
  if (memory && op && op !== 'jump') return
  if (op === 'lamp' || op === 'camera') {
    if (
      s.mode !== 'intro' &&
      s.mode !== 'vote' &&
      seats.includes(seat) &&
      cmd.stage === s.stage &&
      near(lampRack, me.pose, 3.1)
    ) {
      const owners = (s[op === 'lamp' ? 'lamps' : 'cameras'] ??= [])
      if (!owners.includes(seat)) owners.push(seat)
    }
    return
  }
  if (
    s.call &&
    (!seats.includes(s.call.seat) ||
      s.queue?.length ||
      now >= s.call.at + 9000 ||
      s.team?.ready[s.call.seat])
  )
    delete s.call
  if (
    op === 'inspect' &&
    !taskProtected(s, now) &&
    cmd.stage === s.stage &&
    seats.includes(seat) &&
    s.stage >= 2 &&
    s.stage < 4 &&
    !s.queue?.length &&
    !s.team?.ready[seat] &&
    now >= (s.cooldown || 0)
  ) {
    s.call = { at: now, seat }
    s.cooldown = now + 60000
    return
  }
  if (op === 'break' && s.call?.seat === seat) {
    delete s.call
    return
  }
  if (
    op === 'jump' &&
    !s.boarded.length &&
    me.nickname === 'administer' &&
    seats.includes(seat) &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 11
  ) {
    delete s.call
    delete s.cooldown
    delete s.protectedUntil
    delete s.pendingSide
    delete s.pendingMain
    s.queue = []
    delete s.reading
    delete s.until
    s.back = false
    delete s.memories
    delete s.seenDiaries
    s.pages = []
    s.side = value > 4 ? Math.min(6, value - 4) : 0
    const n = value === 11 ? 4 : value > 4 ? 3 : value
    if (n) s.pages.push('rumor1')
    for (let i = 1; i < n; i++) s.pages.push('ticket' + i, 'rumor' + (i + 1))
    s.pages.push(...sideGroups.slice(0, s.side).flat())
    s.introEnd = now
    step(s, seed, n, seats, now)
    if (value === 11) {
      s.mode = 'vote'
      s.votes = {}
    }
    return
  }
  if (s.mode === 'intro') {
    if (op === 'skip' && seats.includes(seat)) {
      s.skipped ??= []
      if (!s.skipped.includes(seat)) s.skipped.push(seat)
    }
    if (now < s.until && !seats.every((k) => s.skipped?.includes(k))) return
    delete s.skipped
    s.introEnd = Math.min(now, s.until)
    step(s, seed, 0, seats, now)
  }
  if (s.queue?.length) {
    const owner = s.reading?.owner
    const closed = op === 'read' && seat === owner && value === s.readAt && cmd.item === s.queue[0]
    if (!s.until && seats.includes(owner) && !closed) return
    // Play each rumor once, independently of which object was picked up first.
    const id = s.stage && s.queue[0] === 'rumor' + (s.stage + 1) ? 4 + s.stage : 0
    s.until ??= now + (!id && (s.pendingMain || s.pendingSide) ? 1000 : 0)
    if (now < s.until) return
    // Nearby readers may finish the first page until the next pickup replaces it.
    if (id || s.pendingMain || s.pendingSide || !seats.includes(owner)) delete s.reading
    s.queue = []
    delete s.until
    if (id) {
      s.film = { id, start: now }
      s.until = now + durations[id] * 1000
      return
    }
    afterReading(s, seed, seats, now)
    return
  }
  if (s.mode === 'vote') {
    if (seats.includes(seat) && now >= s.since + finalLeadMs && op === 'vote' && [0, 1].includes(value))
      s.votes[seat] = value
    if (seats.every((k) => s.votes[k] != null && s.votes[k] === s.votes[seats[0]])) {
      s.back = !!s.votes[seats[0]]
      s.mode = 'task'
      s.since = now
    }
    return
  }
  if (op === 'changeTask') {
    if (
      me.nickname === 'administer' &&
      seats.includes(seat) &&
      cmd.stage === s.stage &&
      cmd.taskVersion === s.taskVersion &&
      !s.team?.seats.some((k) => !seats.includes(k))
    )
      changeTask(s, value, now)
    return
  }
  if (s.team) resizeTask(s, seats, now)
  if (!seats.includes(seat) || (cmd.stage != null && cmd.stage !== s.stage)) return
  if (op === 'remember') {
    if (s.stage < 4 && !s.team?.ready[seat]) remember(s, seat, value, now)
    return
  }
  if (op === 'side' || op === 'take') {
    const item = nearestClue(clueSpots(s, seed), me.pose)
    if (!item || item.side !== (op === 'side') || (cmd.item != null && item.id !== cmd.item)) return
    if (item.side ? value !== s.side : cmd.stage !== s.stage) return
    collect(s, item, active, seat, now)
    return
  }
  if (op && cmd.taskVersion !== s.taskVersion) return
  const points = sites(s, seed)
  const at = points.find((p) => near(p, me.pose, p.i === 4 ? 5 : 3.5))
  if (s.team) return playTask(s, active, me, now, cmd)
  if (!at || cmd.stage !== s.stage) return
  if (s.stage === 4 && op === 'exit') {
    if (chaseCountdown(s, now)) return
    if (s.back) {
      s.hidden = 1
      s.boarded = s.cast.map((p) => p.seat)
    } else if (!s.boarded.includes(seat)) s.boarded.push(seat)
    s.escaped = s.boarded.length
  }
}

// Compare against the snapshot in the same transaction as the pose. An action
// stays in the sender's outbox until its sequence is acknowledged.
export async function storyMove(batch, sql, id, member, msg, now, expiry) {
  const m = msg.match
  if (
    !m?.night ||
    m.shift ||
    !Number.isSafeInteger(m.round) ||
    !m.round ||
    m.out ||
    (!m.storyTick && !m.storyAction)
  )
    return
  const { results: rows } = await sql(
    `SELECT p.seat,p.nickname,p.pose,p.health,p.eliminated,p.updated>? AS present,p.member=? AS mine,p.sequence,
 CASE WHEN p.member=? THEN r.loot END AS state,r.paused_ms FROM matches r JOIN players p ON p.room=r.room AND p.entered=r.started
 WHERE r.room=? AND r.mode=2 AND r.started=? AND r.finished=0 AND r.paused_at=0 AND json_extract(r.loot,'$.story')=1 ORDER BY p.seat`,
    expiry,
    member,
    member,
    id,
    m.round,
  ).all()
  const me = rows.find((p) => p.mine)
  if (!me || !me.present || me.sequence >= msg.sequence) return
  for (const p of rows) p.pose = p.mine ? msg.pose : JSON.parse(p.pose)
  const s = JSON.parse(me.state),
    rev = s.rev
  const filmStart = s.film?.start
  const cmd = m.storyAction
  const fresh = cmd && Number.isSafeInteger(cmd.seq) && cmd.seq > (s.acks[me.seat] || 0)
  if (fresh) s.acks[me.seat] = cmd.seq
  advance(s, m.round, rows, me, now - m.round - me.paused_ms, fresh ? cmd : undefined)
  if (!fresh && JSON.stringify(s) === me.state) return
  s.rev++
  batch.push(
    sql(
      `UPDATE matches SET loot=? WHERE room=? AND mode=2 AND started=? AND finished=0 AND paused_at=0 AND json_extract(loot,'$.rev')=? AND EXISTS(SELECT 1 FROM players WHERE room=? AND member=? AND sequence<? AND entered=?)`,
      JSON.stringify(s),
      id,
      m.round,
      rev,
      id,
      member,
      msg.sequence,
      m.round,
    ),
  )
  if (filmStart != null && !s.film) {
    // Only the winning revision may add the viewing time to downed players' rescue windows.
    batch.push(
      sql(
        'UPDATE players SET exposure=exposure+? WHERE room=? AND entered=? AND health=0 AND eliminated=0 AND exposure>0 AND changes()=1',
        Math.max(0, now - m.round - me.paused_ms - filmStart),
        id,
        m.round,
      ),
    )
  }
  if (s.boarded.includes(me.seat))
    batch.push(
      sql(
        `UPDATE players SET eliminated=2,health=100 WHERE room=? AND entered=? AND (seat=? OR ?=1) AND changes()=1`,
        id,
        m.round,
        me.seat,
        s.hidden || 0,
      ),
    )
}
