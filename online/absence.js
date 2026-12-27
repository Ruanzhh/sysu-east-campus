import { chasePool, canReceive, reserveEncounter } from '../src/absence/chasePool.js'
import { violates } from '../src/nightRules.js'
import { sharedEntities, encodeEntities } from './entities.js'
import { validPose } from '../src/room-motion.js'
import { durations } from '../src/absence/chapters.js'
import {
  introState, step, setTeamTask,
  changeTask,
  canEncounter,
  canSummon,
  chaseCountdown,
  finalLeadMs,
  sites,
  sideGroups,
  returnReady,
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
  [U(536) + 44, W(640.5), 50, 6, 0],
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
function invite(s, now) {
  if (!s.back || s.side !== 5) return
  const ends = Object.values(s.memories || {}).filter(m => m.id === 11).map(m => m.end)
  s.inviteAt = Math.max(now, ...ends)
}
function collect(s, item, active, owner, now) {
  const { side, id } = item
  if (!pickups(s, side).includes(id)) return
  delete s.until
  delete s.reading
  const nearby = audience(item, active, owner)
  s.pages.push(id)
  if (side && typeof id === 'number') {
    // Freeze the audience at pickup. Other seats remain free to explore.
    for (const p of nearby) remember(s, p.seat, id, now)
    if (!pickups(s, true).length) {
      s.side++
      invite(s, now)
    }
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
    invite(s, now)
    delete s.pendingSide
  }
  if (s.pendingMain) {
    delete s.pendingMain
    step(s, seed, s.stage + 1, seats, now)
    if (s.stage === 4 && s.side < 4) s.countdownAt = now + finalLeadMs
    if (s.stage === 4 && s.side >= 4) {
      s.mode = 'vote'
      s.votes = {}
    }
  }
}
function jumpStage(s, seed, value, seats, now) {
  delete s.protectedUntil
  delete s.pendingSide
  delete s.pendingMain
  s.queue = []
  delete s.reading
  delete s.until
  s.back = false
  delete s.inviteAt
  delete s.memories
  delete s.seenDiaries
  s.pages = []
  s.side = value > 4 ? Math.min(5, value - 4) : 0
  s.back = value === 9 || value === 10
  const n = value >= 9 ? 4 : value > 4 ? 3 : value
  for (let i = 1; i <= n; i++) s.pages.push('ticket' + i)
  s.pages.push(...sideGroups.slice(0, s.side).flat())
  s.introEnd = now
  step(s, seed, n, seats, now)
  if (value === 11) {
    s.mode = 'vote'
    s.votes = {}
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
    if (memory.id === 11 && now < s.inviteAt) invite(s, now)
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
  if (op === 'encounter') {
    if (cmd.stage === s.stage && canEncounter(s, seat, now)) reserveEncounter(s, active, me, cmd, now)
    return
  }
  if (op === 'handoff') {
    const target = active.find(p => p.seat === value?.target)
    if (!target || target === me || cmd.stage !== s.stage || s.stage > 4 ||
        !seats.includes(seat) || !canEncounter(s, seat, now) || !canEncounter(s, target.seat, now)) return
    const { kind, x, z } = value
    const other = target.pose
    if (s.stage === 4) {
      const {slot} = value
      if (!Number.isInteger(slot) || !Number.isFinite(x) || !Number.isFinite(z) ||
          Math.abs((other[5] || 0) - (me.pose[5] || 0)) >= 2 ||
          Math.hypot(other[0]-x,other[1]-z) + 2.5 > Math.hypot(me.pose[0]-x,me.pose[1]-z) ||
          !me.entities?.some(r => r[11] === slot && r[0] === kind && Math.hypot(r[1]/100-x,r[3]/100-z) < 0.1) ||
          chasePool(active,s.chaseTransfers,now,s.back)[slot] !== seat) return
      const event = {seq:cmd.seq,from:seat,target:target.seat,kind,x,z,at:now}
      const transfers = {...s.chaseTransfers,[slot]:event}
      if (chasePool(active,transfers,now,s.back)[slot] === target.seat) s.chaseTransfers = transfers
      return
    }
    if (kind === 0) {
      // Wall visibility is checked by the AI owner. Validate distance again
      // against the most recent server poses before transferring ownership.
      if (Math.hypot(other[0]-x, other[1]-z) + .2 >= Math.hypot(me.pose[0]-x, me.pose[1]-z)) return
    } else if (
        !violates(kind, other[3], other[4], target.nightGear?.[0]) ||
        violates(kind, me.pose[3], me.pose[4], me.nightGear?.[0])) return
    if (!canReceive(s, active, me, target, kind, now) ||
        Math.abs((other[5] || 0) - (me.pose[5] || 0)) >= 2 ||
        !Number.isFinite(x) || !Number.isFinite(z) ||
        Math.hypot(other[0] - x, other[1] - z) > (kind === 0 ? 95 : 20) ||
        !me.entities?.some(row => row[0] === kind &&
          Math.hypot(row[1] / 100 - x, row[3] / 100 - z) < 0.1)) return
    // One short-lived change of ownership, using the same revision and ack as the story action.
    if (now - (s.handoffs?.[seat]?.at ?? -Infinity) < 1000) return
    ;(s.handoffs ??= {})[seat] = { seq: cmd.seq, target: target.seat, kind, x, z, at: now }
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
    jumpStage(s, seed, value, seats, now)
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
    const id = s.pendingMain && s.stage ? 4 + s.stage : 0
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
    if ((s.stage < 4 || s.back) && !s.team?.ready[seat]) remember(s, seat, value, now)
    return
  }
  if (op === 'side' || op === 'take') {
    if (chaseCountdown(s, now)) return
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
      if (!returnReady(s, now)) return
      s.hidden = 1
      s.boarded = s.cast.map((p) => p.seat)
    } else if (!s.boarded.includes(seat)) s.boarded.push(seat)
    s.escaped = s.boarded.length
  }
}

// A spectator is not a participant. Keep them out of task assignments, votes and combat.
async function directStory(batch, sql, id, member, msg, now, expiry) {
  const m = msg.match
  const { round, seq, op, target, value } = m.direct
  if (
    msg.nickname !== 'administer' ||
    !Number.isSafeInteger(round) ||
    round <= 0 ||
    !Number.isSafeInteger(seq) ||
    seq <= 0 ||
    !((m.watch === true && m.view === 'night') || (m.round === round && m.night && !m.shift))
  )
    return
  const allowed = `room=? AND member=? AND nickname='administer' AND updated>? AND sequence<?
    AND ((entered=? AND eliminated<>0) OR (ready=0 AND NOT EXISTS
      (SELECT 1 FROM matches g WHERE g.room=players.room AND g.started=players.entered AND g.finished=0)))`
  const args = [id, member, expiry, msg.sequence, round]
  const { results } = await sql(
    `SELECT r.loot,r.paused_ms FROM matches r WHERE r.room=? AND r.mode=2 AND r.started=?
     AND r.finished=0 AND r.paused_at=0 AND json_extract(r.loot,'$.story')=1
     AND EXISTS(SELECT 1 FROM players WHERE ${allowed})`,
    id,
    round,
    ...args,
  ).all()
  if (!results.length) return
  const s = JSON.parse(results[0].loot)
  const uid = member.slice(0, 16)
  if (seq <= (s.directAck?.[uid] || 0)) return
  const { results: live } = await sql(
    'SELECT seat,substr(member,1,16) AS uid FROM players WHERE room=? AND entered=? AND eliminated=0 AND health>0 AND updated>? ORDER BY seat',
    id,
    round,
    expiry,
  ).all()
  const seats = live.map((p) => p.seat)
  if (!seats.length) return
  const elapsed = now - round - results[0].paused_ms
  const player = live.find((p) => p.uid === target)
  if (op === 'jump') {
    if (s.boarded.length || !Number.isInteger(value) || value < 0 || value > 11) return
    delete s.film
    delete s.skipped
    jumpStage(s, round, value, seats, elapsed)
  } else if (op === 'changeTask') {
    if (
      m.direct.stage !== s.stage ||
      m.direct.taskVersion !== s.taskVersion ||
      s.team?.seats.some((k) => !seats.includes(k))
    )
      return
    changeTask(s, value, elapsed)
  } else {
    if (!player) return
    const controls = (s.supervision ??= {})
    const c = controls[player.seat]?.id === target ? controls[player.seat] : { id: target }
    if (op === 'free' && typeof value === 'boolean') c.free = value
    else if (op === 'spawn' && Number.isInteger(value) && value >= 0 && value <= 3 &&
      m.direct.stage === s.stage && canSummon(s, player.seat, elapsed)) {
      c.spawn = { rev: s.rev + 1, kind: value, at: elapsed, stage: s.stage }
    } else if (
      op === 'move' &&
      Array.isArray(value) &&
      value.length === 5 &&
      value.every(Number.isFinite) &&
      Math.abs(value[4]) <= 1.6 &&
      validPose([value[0], value[1], value[3], 0, 0, value[2]])
    ) {
      c.move = { rev: s.rev + 1, point: value, at: elapsed }
    } else return
    controls[player.seat] = c
  }
  ;(s.directAck ??= {})[uid] = seq
  const rev = s.rev++
  batch.push(
    sql(
      `UPDATE matches SET loot=? WHERE room=? AND mode=2 AND started=? AND finished=0
    AND paused_at=0 AND json_extract(loot,'$.rev')=? AND EXISTS(SELECT 1 FROM players WHERE ${allowed})
    AND EXISTS(SELECT 1 FROM players WHERE room=? AND entered=? AND eliminated=0 AND health>0 AND updated>?
      AND (? IS NULL OR substr(member,1,16)=?))`,
      JSON.stringify(s),
      id,
      round,
      rev,
      ...args,
      id,
      round,
      expiry,
      player?.uid ?? null,
      player?.uid ?? null,
    ),
  )
}

// Captain handover normally excludes eliminated seats. At a wipe, use the
// same signup order among connected casualties, excluding spectators and quits.
export function wipeLeader(s, players) {
  if (!s.story || !s.stage || s.escaped || players.some(p => !p.eliminated)) return
  return players.filter(p => p.eliminated === 1 && p.health === 0)
    .sort((a,b) => a.signup - b.signup || a.seat - b.seat)[0]?.seat
}

function decideWipe(batch, sql, id, member, msg, now, expiry, s, rows, me, leader) {
  const { round, decision, attempt = 0 } = msg.match
  if (me.seat !== leader || attempt !== (s.attempt || 0) ||
      !['retry', 'ending'].includes(decision)) return
  const guard = `room=? AND mode=2 AND started=? AND finished=0 AND paused_at=0
    AND json_extract(loot,'$.rev')=? AND NOT EXISTS(
      SELECT 1 FROM players WHERE room=matches.room AND entered=matches.started AND eliminated=0)
    AND EXISTS(SELECT 1 FROM players WHERE room=? AND member=? AND entered=? AND sequence<? AND updated>?)`
  const args = [id, round, s.rev, id, member, round, msg.sequence, expiry]
  if (decision === 'ending') {
    batch.push(sql(`UPDATE matches SET finished=? WHERE ${guard}`, now, ...args))
    return
  }
  const stage = Math.max(1, s.stage - 1)
  const seats = rows.filter(p => p.eliminated === 1 && !p.health).map(p => p.seat)
  const elapsed = now - round - me.paused_ms
  // Keep shared discoveries and personal equipment. Only main tickets rewind.
  const next = {
    ...introState(), rev: s.rev + 1, attempt: attempt + 1,
    cast: s.cast, cleared: s.cleared, lamps: s.lamps, cameras: s.cameras,
    supervision: s.supervision, directAck: s.directAck, acks: s.acks,
    firstKind: s.firstKind, seenDiaries: s.seenDiaries, side: s.side,
    pages: s.pages.filter(k => !String(k).startsWith('ticket') || Number(k.at(-1)) <= stage),
    checkpoints: { ...s.checkpoints },
    introEnd: elapsed - 25000, protectedUntil: elapsed + 10000,
    taskVersion: (s.taskVersion || 0) + 1,
  }
  step(next, round, stage, seats, elapsed)
  // A party can shrink after completing a cooperative task. Keep it playable solo.
  const kind = s.checkpoints?.[stage]
  if (typeof kind === 'string' && kind !== next.team.kind && (kind !== 'circuit' || seats.length > 1))
    setTeamTask(next, kind, seats, elapsed, round)
  next.restartPoint = next.spots[0]
  batch.push(sql(`UPDATE matches SET loot=? WHERE ${guard}`, JSON.stringify(next), ...args))
  batch.push(sql(`UPDATE players SET eliminated=0,health=100,wounds=0,exposure=0,kits=1,entities=NULL
    WHERE room=? AND entered=? AND updated>? AND eliminated=1 AND health=0 AND changes()=1`,
    id, round, expiry))
}

// Compare against the snapshot in the same transaction as the pose. An action
// stays in the sender's outbox until its sequence is acknowledged.
export async function storyMove(batch, sql, id, member, msg, now, expiry) {
  const m = msg.match
  if (m?.direct) return directStory(batch, sql, id, member, msg, now, expiry)
  if (
    !m?.night ||
    m.shift ||
    !Number.isSafeInteger(m.round) ||
    !m.round ||
    m.out ||
    (!m.storyTick && !m.storyAction && !m.decision)
  )
    return
  const needsActors = ['handoff', 'encounter'].includes(m.storyAction?.op)
  const { results: rows } = await sql(
    `SELECT p.seat,p.signup,p.nickname,p.pose,p.health,p.eliminated,
 ${needsActors ? 'p.entities,p.updated,p.entered,' : ''}p.updated>? AS present,p.member=? AS mine,p.sequence,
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
  if ((m.attempt ?? 0) !== (s.attempt ?? 0)) return
  const present = rows.filter(p => p.present)
  const leader = wipeLeader(s, present)
  if (leader != null) return decideWipe(batch, sql, id, member, msg, now, expiry, s, present, me, leader)
  if (m.decision) return
  const filmStart = s.film?.start
  const cmd = m.storyAction
  const fresh = cmd && Number.isSafeInteger(cmd.seq) && cmd.seq > (s.acks[me.seat] || 0)
  if (fresh && needsActors) {
    for (const p of rows) {
      if (p.mine) {
        p.entities = encodeEntities(msg.entities)
        p.updated = now
      }
      const snapshot = sharedEntities(p, now, m.round, true)
      p.entities = snapshot?.entities
      p.nightGear = snapshot?.nightGear
    }
  }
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
