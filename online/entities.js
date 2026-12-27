import { validOutfit, looks } from '../src/looks.js'

// Preserve old 5/6-field snapshots during rolling updates. Animation values
// only affect rendering, never damage, detection or movement.
function animated([kind, , , , , seat, gait, attack, morph, look, outfit]) {
  return (
    kind >= 0 &&
    kind <= 3 &&
    (seat === -1 || (kind === 3 && seat >= 0 && seat < 6)) &&
    gait >= 0 &&
    gait <= 2 &&
    attack >= 0 &&
    attack <= 100 &&
    morph >= 0 &&
    morph <= 100 &&
    looks.some((item) => item.id === look) &&
    validOutfit(outfit)
  )
}

// Positions are in centimetres. These snapshots never carry combat or inventory commands.
export function encodeEntities(value) {
  if (!Array.isArray(value) || !value.length || value.length > 7) return null
  if (
    !value.every(
      (row) =>
        Array.isArray(row) &&
        row.every((n) => Number.isSafeInteger(n) && Math.abs(n) <= (row[0] === 5 ? 86400000 : 200000)),
    )
  )
    return null
  // A single equipment row can accompany the full group of six pursuers.
  const gear = value.at(-1)
  const held = gear[0] === 5
  if (held && (![3, 4, 5].includes(gear.length) || Math.abs(gear[4] ?? 0) > 314 || gear[3] < 0 || ![0, 1].includes(gear[1]) || gear[2] < 0))
    return null
  const actors = held ? value.slice(0, -1) : value
  if (actors.length > 6) return null
  const slots = actors.filter((r) => r[0] !== 4 && r.length === 12).map((r) => r[11])
  if (slots.some((id) => id < 0 || id >= 36) || new Set(slots).size !== slots.length) return null
  if (value[0][0] === 4) {
    if (value.length !== 1 || value[0].length !== 12) return null
  } else if (
    !actors.every(
      (row) =>
        ((row.length === 11 || row.length === 12) && animated(row)) ||
        (row.length === 5 && row[0] >= 0 && row[0] < 4) ||
        (row.length === 6 && row[0] === 3 && row[5] >= 0 && row[5] < 6),
    )
  )
    return null
  return JSON.stringify(value)
}
export function sharedEntities(row, now, round, night) {
  if (!row.entities || now - row.updated > 3500) return
  const data = JSON.parse(row.entities)
  if (data[0][0] === 4) return row.host && !round ? { entities: data } : undefined
  if (night && round && row.entered === round && !row.eliminated && row.health > 0) {
    const nightGear = data.at(-1)[0] === 5 ? data.pop().slice(1) : undefined
    return { entities: data.length ? data : undefined, nightGear }
  }
}
