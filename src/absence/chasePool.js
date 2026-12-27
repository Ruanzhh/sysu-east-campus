// The scene supplies the building/floor key alongside the equipment snapshot.
// Zero is outdoors. Connecting chains of players form one outdoor group.
export const zoneOf = (player) => player.nightGear?.[2] || 0
export const inThirdHall = zone => zone >= 100 && zone <= 102
const groupRadius = 40
export const nearbyCooldown = (stage) => (stage === 2 ? 4000 : 2500)
export const personalLimit = (stage, indoors) =>
  stage === 4 ? (indoors ? 2 : 6) : stage === 3 && !indoors ? 2 : stage >= 2 ? 1 : 0

export function regionLimit(stage, indoors, n) {
  if (stage === 2 && indoors) return Math.ceil(n / 2)
  if (stage === 4 && !indoors) return Math.min(12, n * 6)
  return personalLimit(stage, indoors) * n
}

export function regions(players) {
  const remaining = [...players].sort((a, b) => a.seat - b.seat)
  const groups = []
  while (remaining.length) {
    const group = [remaining.shift()]
    const zone = zoneOf(group[0])
    for (const { pose } of group) {
      for (let i = remaining.length - 1; i >= 0; i--) {
        const other = remaining[i]
        if (zoneOf(other) !== zone) continue
        if (zone || Math.hypot(other.pose[0] - pose[0], other.pose[1] - pose[1]) <= groupRadius)
          group.push(...remaining.splice(i, 1))
      }
    }
    groups.push(group.sort((a, b) => a.seat - b.seat))
  }
  return groups
}

// Each seat owns a stable block of six ids. Allocate only the local budget,
// round-robin, so unrelated groups never consume one another's slots.
export function chasePool(players, transfers, now, back = false) {
  if (back) players = players.filter(p => !inThirdHall(zoneOf(p)))
  const owners = {}
  for (const group of regions(players)) {
    const zone = zoneOf(group[0])
    const limit = personalLimit(4, zone)
    const budget = regionLimit(4, zone, group.length)
    const ids = []
    for (let i = 0; i < budget; i++) {
      const { seat } = group[i % group.length]
      const id = seat * 6 + Math.floor(i / group.length)
      owners[id] = seat
      ids.push(id)
    }
    // Reserve the transfer until the receiving client publishes the actor.
    for (const id of ids) {
      const event = transfers?.[id]
      if (!event || event.target === owners[id]) continue
      const recipient = group.find((p) => p.seat === event.target)
      if (!recipient || (now - event.at > 2500 && !recipient.entities?.some((r) => r[11] === id)))
        continue
      const assigned = ids.filter((key) => owners[key] === event.target)
      if (assigned.length >= limit) {
        // A full quota may still have an empty slot during a flash or respawn.
        const empty = assigned.find(
          (key) =>
            !recipient.entities?.some((r) => r[11] === key) && !(now - transfers?.[key]?.at <= 2500),
        )
        if (empty == null) continue
        owners[empty] = owners[id]
      }
      owners[id] = event.target
    }
  }
  return owners
}

export function chaseTarget(m, players, seat, floor, distance, now, reachable) {
  let best,
    range = distance - 3
  for (const p of players) {
    if (p.seat === seat || p.down || p.ghost || Math.abs((p.pose[5] || 0) - floor) >= 2) continue
    const d = Math.hypot(p.pose[0] - m.x, p.pose[1] - m.z)
    if (d <= range && reachable(p)) {
      best = p.seat
      range = d
    }
  }
  if (m.candidate !== best) {
    m.candidate = best
    m.since = now
  }
  return now - m.since >= 1 ? best : undefined
}

// Count grants still in flight before a client's first actor snapshot arrives.
function loadAt(s, p, now) {
  const grant = s.encounters?.[p.seat]
  const arriving = Object.values(s.handoffs || {}).some((e) => e.target === p.seat && now - e.at < 1000)
  return Math.max(p.entities?.length || 0, now - grant?.at < 2500 ? grant.count : 0, Number(arriving))
}

export function canReceive(s, active, from, target, kind, now) {
  const zone = zoneOf(target)
  if (target.entities?.some((r) => r[0] !== kind)) return false
  if (loadAt(s, target, now) >= personalLimit(Math.max(2, s.stage), zone)) return false
  if (Object.values(s.handoffs || {}).some((e) => e.target === target.seat && now - e.at < 1000))
    return false
  const grant = s.encounters?.[target.seat]
  if (now - grant?.at < 2500 && grant.kind !== kind) return false
  if (!zone || zoneOf(from) === zone) return true
  const floor = active.filter((p) => zoneOf(p) === zone)
  return (
    floor.reduce((n, p) => n + loadAt(s, p, now), 0) <
    regionLimit(Math.max(2, s.stage), true, floor.length)
  )
}

export function reserveEncounter(s, active, me, cmd, now) {
  const { kind, count } = cmd.value || {}
  const zone = zoneOf(me)
  if (
    ![2, 3].includes(s.stage) ||
    !Number.isInteger(kind) ||
    kind < 0 ||
    kind > 3 ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > personalLimit(s.stage, zone) ||
    loadAt(s, me, now)
  )
    return
  const cooldown = nearbyCooldown(s.stage)
  const group = regions(active).find((g) => g.includes(me))
  if (!group || group.some((p) => now - s.encounters?.[p.seat]?.at < cooldown)) return
  if (
    group.reduce((n, p) => n + loadAt(s, p, now), 0) + count >
    regionLimit(s.stage, zone, group.length)
  )
    return
  ;(s.encounters ??= {})[me.seat] = { seq: cmd.seq, at: now, kind, count, zone }
}
