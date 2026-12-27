import { atTime } from './archive.js'
// Legacy tapes repeated the last network snapshot over several camera frames.
// Index only short runs of duplicates. A missing frame, a respawn or a floor
// change must never pull a pursuer across the map.
function each(frames, visit) {
  for (const [time, people] of frames) {
    for (const p of people)
      for (const row of p.entities || []) {
        if (row[0] < 0 || row[0] > 3 || row.length < 9) continue
        visit(time, p.seat + ':' + row[0] + ':' + (row[11] ?? -1), row)
      }
  }
}
export function monsterMotion() {
  const tracks = new Map()
  let lastFrame
  const runs = new Map()
  return {
    scan(tape) {
      if (tape.liveMonsters) return
      for (const frame of tape.frames) {
        each([frame], (time, key, row) => {
          const old = tracks.get(key)
          const gap = old && time - old.start
          if (old && old.last === lastFrame && time - lastFrame < 600 && gap <= 2200) {
            const distance = Math.hypot(row[1] - old.x, row[3] - old.z)
            if (!distance && old.y === row[2] && old.rot === row[4] && old.gait === row[6]) {
              old.last = time
              return
            }
            if (
              old.gait &&
              old.last > old.start &&
              distance > 0 &&
              distance <= gap * 1.1 + 30 &&
              Math.abs(old.y - row[2]) < 250 &&
              row[5] === old.copy
            ) {
              const turn = (row[4] - old.rot) / 100
              if (!runs.has(key)) runs.set(key, [])
              runs
                .get(key)
                .push([
                  old.start,
                  time,
                  row[1] - old.x,
                  row[2] - old.y,
                  row[3] - old.z,
                  100 * Math.atan2(Math.sin(turn), Math.cos(turn)),
                ])
            }
          }
          tracks.set(key, {
            start: time,
            last: time,
            x: row[1],
            y: row[2],
            z: row[3],
            rot: row[4],
            copy: row[5],
            gait: row[6],
          })
        })
        lastFrame = frame[0]
      }
    },
    apply(tape) {
      if (tape.liveMonsters) return tape
      each(tape.frames, (time, key, row) => {
        const list = runs.get(key)
        if (!list) return
        const run = list[atTime(list, time)]
        if (!run || time >= run[1]) return
        const f = (time - run[0]) / (run[1] - run[0])
        for (let j = 1; j <= 4; j++) row[j] += run[j + 1] * f
      })
      return tape
    },
  }
}
