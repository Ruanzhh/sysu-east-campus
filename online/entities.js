// Positions are in centimetres. These snapshots never carry combat or inventory commands.
export function encodeEntities(value) {
  if (!Array.isArray(value) || !value.length || value.length > 5) return null
  if (
    !value.every(
      (row) => Array.isArray(row) && row.every((n) => Number.isSafeInteger(n) && Math.abs(n) <= 200000),
    )
  )
    return null
  if (value[0][0] === 4) {
    if (value.length !== 1 || value[0].length !== 12) return null
  } else if (
    !value.every(
      (row) =>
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
  if (data[0][0] === 4) return row.host && !round ? data : undefined
  if (night && round && row.entered === round && !row.eliminated && row.health > 0) return data
}
