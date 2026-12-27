import { createTask, taskKind, taskPoint, titles } from './tasks.js'
import { northGate, routeFor } from '../nightRules.js'
import { S, U, W } from '../campusGround.js'
import { durations } from './chapters.js'
export const openingMs = durations[0] * 1000
export const finalLeadMs = 3500
export const protectionMs = 10000
export const taskProtected = (s, now) => now < (s.protectedUntil ?? 0)
// The room clock freezes during a host pause. A route vote resets since.
export function chaseCountdown(state, elapsed) {
  if (state.stage !== 4 || state.mode !== 'task') return 0
  return Math.ceil(
    Math.max(0, Math.min(protectionMs, (state.countdownAt ?? state.since) + protectionMs - elapsed)) / 1000,
  )
}
const point = (name, x, z, level) => ({ name, x, z, level })
function hall(name, x, z, level = 9.45) {
  const a = (-85.35 * Math.PI) / 180
  return point(
    name,
    U(671.65) + x * Math.cos(a) + z * Math.sin(a),
    W(1249.65) + z * Math.cos(a) - x * Math.sin(a),
    level,
  )
}
function dorm(floor, n = 0, desk = false, aisleZ = 7.3) {
  const start = (-50 * S) / 2 + 2
  const spacing = (50 * S - 4) / 14
  // Match the left loft in dormRooms.bedroom. Keep the clue near the
  // aisle edge of the writing surface, clear of the ladder and chair.
  const x = start + spacing * n + (desk ? 0.65 + 0.12 : spacing / 2)
  const z = desk ? 7.55 : aisleZ
  const spot = point(
    '至善园 4 号 · ' + floor + '楼 ' + (floor * 100 + 18 + n),
    U(731) + x * Math.cos(0.092) + z * Math.sin(0.092),
    W(1290) + z * Math.cos(0.092) - x * Math.sin(0.092),
    3.58 + 3 * (floor - 2),
  )
  // Stand in the aisle facing the notebook, not on the desk under the loft.
  if (desk) spot.approach = { dx: Math.cos(0.092), dz: -Math.sin(0.092) }
  return spot
}
// Just outside the 4.72 m partition, centred on the open doorway.
export const dormDoor718 = dorm(7, 0, false, 3.78)
export const lampRack = hall('麻将桌 · 手电筒', 67.5, 22.3)
export const door = hall('三饭三楼 · 麻将房门口', 67.5, 18)
export const sideGroups = [['water'], [1, 'library'], [2, 'card'], [3, 'meal'], [5, 'tile']]
export function currentMemory(s, seat, now) {
  const clip = s.memories?.[seat]
  return clip && now < clip.end ? clip : null
}
export function canSummon(s, seat, now) {
  return s?.mode === 'task' && canEncounter(s, seat, now)
}
export function canEncounter(s, seat, now) {
  return !!s?.story && (s.mode === 'task' || s.mode === 'loot') && !s.film &&
    !(s.queue?.length && (!s.back || s.reading?.audience.includes(seat))) &&
    !currentMemory(s, seat, now) && !taskProtected(s, now) && !chaseCountdown(s, now) &&
    !s.team?.ready[seat] && !s.boarded.includes(seat)
}
// Keep the card hidden behind the pot. Approach from the open aisle in front.
const waterCard = hall('热水卡', 70.8, 25.22)
const aisle = hall('', 70.2, 24.42)
waterCard.approach = { dx: aisle.x - waterCard.x, dz: aisle.z - waterCard.z, radius: 1.4 }
export function sidePoint(round, n) {
  return [
    waterCard,
    dorm(7, 0, true),
    point('校园卡', round % 2 ? 8.5 : -8.5, 37.2, 14.72),
    // D301, middle of the first workstation room in Xiaoyuan 2's B wing.
    { ...point('筱园 2 号 · 实验室日记', U(536) + 14.1, W(640.5) - 2, 8.16),
      approach: { dx: 0, dz: -1 } },
    { ...hall('小炒旁的日记', 47.4, 23.56, 4.95), approach: { dx: 1, dz: 0 } },
    door,
  ][n]
}
export function introState() {
  return {
    night: 1,
    story: 1,
    rev: 0,
    done: 0,
    escaped: 0,
    stage: 0,
    side: 0,
    pages: [],
    mode: 'intro',
    until: openingMs,
    boarded: [],
    acks: {},
  }
}
export function taskOptions(s) {
  if (!s?.team || s.mode !== 'task' || s.film || s.queue?.length) return []
  return Object.entries(titles).filter(([key]) => key !== 'circuit' || s.team.seats.length > 1)
}
export function setTeamTask(s, kind, seats, now, seed) {
  if (s.stage === 1) s.firstKind = kind
  s.checkpoints ??= {}
  s.checkpoints[s.stage] = kind
  s.team = createTask(kind, seats, seed, now)
  s.spots = [{ ...taskPoint(kind, seed, s.stage), i: s.stage }]
}
export function changeTask(s, id, now) {
  if (!taskOptions(s).some(([key]) => key === id)) return
  setTeamTask(s, id, s.team.seats, now, s.team.seed)
  s.taskVersion = (s.taskVersion || 0) + 1
}
export function storyRoute(seed, size = 1) {
  const r = routeFor(seed)
  r[4] = { ...northGate, i: 4 }
  r[0] = { ...r[0], name: '麻将房 · 车票 1/4' }
  for (let i = 1; i <= 3; i++) r[i] = { ...taskPoint(taskKind(seed, i, size), seed, i), i }
  return r
}
export function sites(s, seed) {
  if (s.stage === 4) {
    const target = s.side === 4 ? { ...sidePoint(seed, 4), name: '三饭二楼 · 小炒窗口' } : door
    return [{ ...(s.back ? target : storyRoute(seed)[4]), i: 4 }]
  }
  if (s.spots) return s.spots
  const r = storyRoute(seed, s.cast?.length)
  return [r[s.stage]]
}
export function near(p, pose, radius = 3.35) {
  return (
    !!p &&
    !pose[4] &&
    Math.abs((pose[5] || 0) - p.level) < 0.95 &&
    Math.hypot(p.x - pose[0], p.z - pose[1]) < radius
  )
}
export function step(s, seed, n, seats, now) {
  delete s.encounters
  delete s.handoffs
  delete s.chaseTransfers
  s.stage = n
  s.done = [0, 1, 3, 7, 15][n]
  s.mode = 'task'
  s.since = now
  delete s.countdownAt
  delete s.team
  delete s.spots
  delete s.votes
  delete s.until
  if (n <= 1) delete s.firstKind
  if (n >= 1 && n <= 3) setTeamTask(s, taskKind(seed, n, seats.length, s.firstKind), seats, now, seed)
}
export const phaseName = ['麻将房', '第一阶段', '第二阶段', '第三阶段', '最终追逐']

export function pickups(s, side) {
  const ids = side ? sideGroups[s.side] || [] : ['ticket' + (s.stage + 1)]
  return ids.filter((id) => !s.pages?.includes(id))
}

// The last two rooms only open on the return journey.
export function sideAvailable(s) {
  if (!s || s.pendingSide || s.mode === 'intro') return false
  return s.stage < 4 ? s.side < 4 : s.mode === 'task' && s.back && s.side === 4
}
export const invitationMs = 5500
export function returnReady(s, now) {
  return s.back && s.side >= 5 && (s.inviteAt == null || now >= s.inviteAt + invitationMs) &&
    !Object.values(s.memories || {}).some(m => m.id === 11 && now < m.end)
}

// Keep each object's world position stable when someone takes its neighbour.
export function clueSpots(s, seed) {
  const out = []
  if (s.mode === 'intro') return out
  if (sideAvailable(s)) {
    const n = s.side
    const origin = sidePoint(seed, n)
    for (const id of pickups(s, true)) {
      const ids = sideGroups[n]
      const i = ids.indexOf(id)
      const along = i - (ids.length - 1) / 2
      const angle = n === 4 ? -1.49 : n === 1 ? 0.092 : 0
      const dx = n === 1 ? 0 : along * (n === 3 ? 1.42 : 0.92)
      const dz = n === 1 ? -0.27 - along * 0.96 : n === 3 ? 0.1 : 0
      out.push({
        id,
        side: true,
        level: origin.level,
        x: origin.x + dx * Math.cos(angle) + dz * Math.sin(angle),
        z: origin.z + dz * Math.cos(angle) - dx * Math.sin(angle),
        height: n === 1 ? 0.791 : n >= 2 && n <= 4 ? 0.81 : 0.05,
        angle: angle + along * 0.09,
        radius: n === 0 ? waterCard.approach.radius : n === 1 ? 2.15 : 1.85,
      })
    }
  }
  if (!s.pendingMain && (!s.stage || s.mode === 'loot')) {
    for (const p of sites(s, seed))
      for (const id of pickups(s, false)) {
        out.push({
          id,
          side: false,
          x: p.x - (s.stage ? 0.82 : 0),
          z: p.z,
          level: p.level,
          angle: -0.17,
          height: 0.05,
          radius: s.stage ? 2 : 2.35,
        })
      }
  }
  return out
}

export function nearestClue(spots, pose) {
  let best,
    distance = Infinity
  for (const item of spots) {
    if (!near(item, pose, item.radius)) continue
    const d = Math.hypot(item.x - pose[0], item.z - pose[1])
    if (d < distance - 1e-6) {
      best = item
      distance = d
    }
  }
  return best
}
