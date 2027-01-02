import { grids as columns, occupied } from './teams.js'
import { course } from '../src/skyTrack.js'
import { freshToken, seats } from '../src/room-protocol.js'
import { buttons, gridCar, stepCar, hz, historyTicks, finishWindow, raceLimit } from '../src/skyDrive.js'
import { battleMask, queueBattleKey, startBattle, stepBattle, skipBattle } from '../src/skyItems.js'

// A single room heartbeat carries both campus presence and racing inputs.
// No client supplies speeds, routes, lap events or a claimed finishing time.
const waiting = 4000
const graceTicks = Math.round(0.4 * hz)
const stallTicks = Math.round(1.5 * hz)
function standings(s, now) {
  const elapsed = s.start ? now - s.start : 0
  const finishes = s.drivers.map((d) => d.car.finish).filter(Boolean)
  const limit = Math.min(raceLimit, ...finishes.map((ms) => ms + finishWindow))
  const done = !!s.start && (elapsed >= limit || s.drivers.every((d) => d.out || d.car.finish))
  return { elapsed, limit, done }
}
function pack(s, now, me, error, watch) {
  if (!s) return error ? { error } : undefined
  const { elapsed, limit, done } = standings(s, now)
  const inside = s.drivers.some((d) => d.id === me)
  const visible = (inside || watch === s.id) && s.start
  const predicting = visible && s.battle && !done
  const tick = Math.floor((elapsed * hz) / 1000)
  return {
    id: s.id,
    track: s.track || 'sky',
    mode: s.mode || 'race',
    battle: visible ? s.battle : undefined,
    phase: done ? 'result' : s.start ? 'race' : 'lobby',
    elapsed,
    limit,
    error,
    drivers: s.drivers.map(({ id, name, seat, car, out, egret, through, keys }) => ({
      id,
      name,
      seat,
      egret: !!egret,
      retired: !!out,
      out: out || !!(done && !car.finish),
      car: visible ? car : undefined,
      // The input receipt is independent of the shared simulation tick.
      // Echo accepted inputs waiting for peers, never a rival's future keys.
      through: predicting ? through : undefined,
      keys: predicting && keys.length ? keys.filter(([at]) => id === me || at < tick) : undefined,
    })),
  }
}
function validInput(cmd, elapsed, maxMask) {
  const { through, keys } = cmd
  const allowed = Math.floor((elapsed * hz) / 1000)
  if (
    !Number.isSafeInteger(through) ||
    through < 0 ||
    through > Math.max(0, allowed) + hz ||
    !Array.isArray(keys) ||
    keys.length > 18 ||
    keys.some(
      (v, i) =>
        !Array.isArray(v) ||
        v.length !== 2 ||
        !Number.isSafeInteger(v[0]) ||
        v[0] < 0 ||
        v[0] >= through ||
        (i && v[0] <= keys[i - 1][0]) ||
        !Number.isInteger(v[1]) ||
        v[1] < 0 ||
        v[1] > maxMask,
    )
  )
    return false
  return true
}
function replay(car, cmd, elapsed) {
  if (!validInput(cmd, elapsed, 255)) return 'input'
  const { through, keys } = cmd,
    allowed = Math.floor((elapsed * hz) / 1000)
  const end = Math.min(through, allowed)
  if (end <= car.tick) return
  // After a long suspension, elapsed time counts but no progress is granted
  // for the missing interval. Bound replay work even for a hostile client.
  car.tick = Math.max(car.tick, allowed - historyTicks)
  let k = 0,
    mask = car.mask
  for (; car.tick < end && !car.finish; ) {
    while (k < keys.length && keys[k][0] <= car.tick) mask = keys[k++][1]
    stepCar(car, mask)
  }
}
// Item races share a clock: a trap or a shield must have exactly one outcome
// for all seats. Predict immediately on clients. Commit as soon as all inputs
// arrive, letting a short spike clear before treating a seat as disconnected.
function advanceItems(s, driver, cmd, elapsed, limit) {
  const { battle, drivers } = s
  const now = Math.floor((Math.min(elapsed, limit) * hz) / 1000)
  if (!validInput(cmd, elapsed, 1023)) return { error: 'input' }
  let pressed = false
  if (!driver.out && !driver.car.finish && cmd.through > driver.through) {
    let through = cmd.through
    for (const [at, mask] of cmd.keys) {
      if (at < driver.through) continue
      const last = driver.keys.at(-1)?.[1] ?? driver.car.mask
      if (!queueBattleKey(driver.keys, battle.tick, at, mask, now + hz)) {
        through = at
        break
      }
      if (at < now && mask & ~last & (buttons.item1 | buttons.item2)) pressed = true
    }
    driver.through = through
  }
  const ready = drivers
    .filter((d) => !d.out && !d.car.finish)
    .map((d) => (d.through < battle.tick || now - d.through > stallTicks ? now - graceTicks : d.through))
  const end = elapsed >= limit ? now : Math.min(now, ...ready)
  if (end - battle.tick > historyTicks) skipBattle(battle, drivers, end - historyTicks)
  while (battle.tick < end) {
    const masks = drivers.map((d) =>
      battleMask(d, battle.tick, battle.tick - d.through > hz ? 0 : d.car.mask),
    )
    stepBattle(battle, drivers, masks)
  }
  return { pressed }
}

function apply(s, rows, self, cmd, now) {
  const me = self.uid
  let dirty = false
  // A slow final reply must still return the completed classification,
  // even when the winner has already opened the next grid. Keep one round.
  if (cmd?.cmd === 'drive' && s?.last && s.last.id === cmd.id && s.last.drivers.some((d) => d.id === me))
    return { s: s.last, dirty: false }
  if (s && !standings(s, now).done) {
    for (const rider of s.drivers) {
      if (rider.out || rider.car.finish) continue
      const p = rows.find((v) => v.uid === rider.id)
      if (!p || p.ready || p.round) {
        rider.out = dirty = true
      }
    }
    if (!s.start) s.drivers = s.drivers.filter((p) => !p.out)
    if (!s.drivers.length) s = s.last || null
  }
  const result = (error, one) => ({ s, dirty, error, one })
  if (!cmd || cmd.cmd === 'watch') return result()
  const old = s?.drivers.find((d) => d.id === me)
  if (cmd.cmd === 'join') {
    if (self.ready || self.round || self.inDuel) return result('busy')
    if (s?.start && !standings(s, now).done) return result(old && !old.out ? undefined : 'running')
    if (!s || s.start) {
      const last = s
        ? {
            id: s.id,
            start: s.start,
            track: s.track,
            mode: s.mode,
            battle: s.battle,
            drivers: s.drivers,
          }
        : undefined
      // The first registration locks the whole grid to a single course.
      // Input packets carry no geometry or scoring state.
      const track = course(cmd.track).id
      s = {
        id: freshToken().slice(0, 16),
        start: 0,
        track,
        mode: cmd.mode === 'items' ? 'items' : 'race',
        drivers: [],
        last,
      }
    }
    if (!s.drivers.some((d) => d.id === me)) {
      if (s.drivers.length >= seats.length) return result('full')
      s.drivers.push({
        id: me,
        seat: self.seat,
        name: self.nickname || seats[self.seat],
        // Lock cosmetics at registration, separate from the simulated gearbox.
        egret: cmd.egret === true,
        car: gridCar(0, s.track),
        out: false,
      })
      dirty = true
    }
    return result()
  }
  if (!s || s.id !== cmd.id || !old) return result('stale')
  if (cmd.cmd === 'quit') {
    if (!s.start) {
      s.drivers = s.drivers.filter((p) => p.id !== me)
      if (!s.drivers.length) s = s.last || null
      dirty = true
    } else if (!old.out && !old.car.finish && !standings(s, now).done) {
      old.out = dirty = true
    }
    return result()
  }
  if (cmd.cmd === 'start') {
    if (s.drivers[0] !== old) return result('leader')
    if (s.start) return result()
    if (s.drivers.length < 2) return result('alone')
    s.start = now + waiting
    s.drivers.forEach((d, i) => (d.car = gridCar(i, s.track)))
    if (s.mode === 'items') {
      s.battle = startBattle(s.drivers, parseInt(s.id.slice(0, 8), 16))
      for (const d of s.drivers) {
        d.through = 0
        d.keys = []
      }
    }
    dirty = true
    return result()
  }
  if (cmd.cmd !== 'drive') return result('input')
  const { elapsed, done, limit } = standings(s, now)
  if (!s.start || elapsed <= 0 || old.out) return result()
  if (s.battle) {
    // A driver who crossed the line still clocks the chase. Resolve the
    // last buffered frames once on timeout, then freeze the classification.
    if (
      done &&
      (s.battle.tick >= Math.floor((limit * hz) / 1000) || s.drivers.every((d) => d.out || d.car.finish))
    )
      return result()
    const tick = s.battle.tick,
      through = old.through
    const { error, pressed } = advanceItems(s, old, cmd, elapsed, limit)
    if (!error && (tick !== s.battle.tick || old.through !== through)) dirty = true
    return { ...result(error), pressed }
  }
  if (old.car.finish || done) return result()
  const before = old.car.tick
  const error = replay(old.car, cmd, elapsed)
  if (error || before === old.car.tick) return result(error)
  const one = dirty ? null : { index: s.drivers.indexOf(old), before, car: old.car }
  dirty = true
  return result(null, one)
}

export async function circuitSync(sql, room, rows, self, cmd, now, cutoff) {
  if (!self.circuit && !self.item_race && !cmd) return {}
  const grids = columns.map((key) => self[key] && JSON.parse(self[key]))
  const live = (s) => s && !standings(s, now).done
  const member = (s) => live(s) && s.drivers.some((d) => d.id === self.uid && !d.out)
  // Registration selects a mode. Inputs, spectating and late results
  // follow the game id even when the other grid has already restarted.
  const join = cmd?.cmd === 'join'
  let index = grids.findIndex(member)
  if (join && cmd.mode) index = cmd.mode === 'items' ? 1 : 0
  else if (cmd?.id) index = grids.findIndex((s) => s && (s.id === cmd.id || s.last?.id === cmd.id))
  if (index < 0) index = grids.findIndex(live)
  if (index < 0) index = grids[0] || !grids[1] ? 0 : 1
  const column = columns[index]
  const available = join ? `? NOT IN (${occupied(column)})` : ''
  const check = join ? [self.uid, room, now] : []
  // Only public roster data from the second grid goes to the client.
  const otherCircuit = pack(grids[1 - index], now, null)
  const result = (circuit) => ({ circuit, otherCircuit })
  if (join && member(grids[1 - index])) return result({ error: 'busy' })
  if (join) cmd = { ...cmd, mode: index ? 'items' : 'race' }
  let raw = self[column],
    grid = grids[index]
  for (let attempt = 0; attempt < seats.length + 1; attempt++) {
    const { s, dirty, error, one, pressed } = apply(grid, rows, self, cmd, now)
    if (!dirty) return result(pack(s, now, self.uid, error, cmd?.cmd === 'watch' ? cmd.id : null))
    // Classic races can patch a single car. Item races atomically compare
    // and replace the full revision below, including all shared effects.
    const path = one && '$.drivers[' + one.index + ']'
    const update = one
      ? sql(
          `UPDATE rooms SET circuit=json_set(circuit,?,json(?))
       WHERE id=? AND expires>? AND json_extract(circuit,'$.id')=?
       AND json_extract(circuit,?)=? AND json_extract(circuit,?)=0
       RETURNING circuit`,
          path + '.car',
          JSON.stringify(one.car),
          room,
          now,
          s.id,
          path + '.car.tick',
          one.before,
          path + '.out',
        )
      : sql(
          `UPDATE rooms SET ${column}=? WHERE id=? AND expires>? AND ${column} IS ?
           ${join ? 'AND ' + available : ''} RETURNING ${column} AS circuit`,
          s ? JSON.stringify(s) : null,
          room,
          now,
          raw,
          ...check,
        )
    const changed = (await update.all()).results[0]
    if (changed) {
      const circuit = pack(
        changed.circuit ? JSON.parse(changed.circuit) : null,
        now,
        self.uid,
        error,
        cmd?.cmd === 'watch' ? cmd.id : null,
      )
      // Only signal a newly accepted press after the conditional write wins.
      if (pressed && circuit?.phase === 'race') circuit.itemPress = true
      return result(circuit)
    }
    rows = (
      await sql(
        `SELECT r.circuit,r.item_race,m.started AS round,p.ready,
        substr(p.member,1,16) AS uid FROM rooms r JOIN players p ON p.room=r.id
        LEFT JOIN matches m ON m.room=r.id AND m.started=p.entered AND m.finished=0
        WHERE r.id=? AND r.expires>? AND p.updated>?`,
        room,
        now,
        cutoff,
      ).all()
    ).results
    const fresh = rows.find((p) => p.uid === self.uid)
    if (!fresh) return {}
    if (join && !(await sql(`SELECT 1 WHERE ${available}`, ...check).all()).results.length)
      return result({ error: 'busy' })
    self = { ...self, ...fresh }
    raw = self[column]
    grid = raw && JSON.parse(raw)
  }
  return result(pack(grid, now, self.uid, 'retry'))
}
