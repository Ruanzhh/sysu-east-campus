import { blankCase, verified, pagesFor, roomState } from '../src/yellow/dossier.js'
import { allowed, typeNames } from '../src/yellow/rules.js'
import { seats } from '../src/room-protocol.js'

function validDraft(data) {
  if (!Array.isArray(data) || data.length !== 3) return false
  const [lines, breaks, clips] = data
  return (
    Array.isArray(lines) &&
    lines.length === 6 &&
    new Set(lines).size === 6 &&
    lines.every((k) => typeof k === 'string' && Object.hasOwn(typeNames, k)) &&
    Array.isArray(breaks) &&
    breaks.length === 6 &&
    breaks[0] >= 0 &&
    breaks.every((n) => Number.isInteger(n) && n >= -1 && n <= 3) &&
    Array.isArray(clips) &&
    clips.length === 2 &&
    clips[0] !== clips[1] &&
    clips.every((k) => lines.includes(k))
  )
}

function amend(board, action, group, me) {
  const { op, part, data } = action
  const { id, name, at } = me
  const solved = board.answers
  if (op === 'note') {
    if (
      !pagesFor(Object.keys(solved)).includes(part) ||
      typeof data !== 'string' ||
      data.length > 56 ||
      /[<>\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(data)
    )
      return 'invalid'
    board.notes = board.notes.filter((n) => n.id !== id || n.part !== part)
    if (data.trim()) board.notes.push({ id, name, part, text: data.trim() })
    board.notes = board.notes.slice(-24)
    return
  }
  if (solved.press) return 'finished'
  if (op === 'record') {
    if (typeof part !== 'string' || part === 'press' || part === 'exit') return 'invalid'
    if (Object.hasOwn(solved, part)) return 'already'
    if (!verified(board, part, data)) return 'invalid'
    solved[part] = data
    board.authors[part] = name
    return
  }
  if (op === 'listen' || op === 'chorus') {
    if (!allowed(roomState(board), 'sound') || !/^ear[012]$/.test(at)) return 'invalid'
    const listeners = op === 'chorus' ? group : [me]
    const heard = {}
    for (const person of listeners)
      if (/^ear[012]$/.test(person.at)) {
        const ear = +person.at.at(-1)
        board.heard |= 1 << ear
        heard[person.id] = ear
      }
    if (op === 'chorus') board.broadcast = { rev: board.rev + 1, name, heard }
    return
  }
  if (!allowed(roomState(board), 'press')) return 'invalid'
  if (action.draft !== (board.draft?.id ?? 0)) return 'changed'
  if (op === 'draft') {
    if (!validDraft(data)) return 'invalid'
    board.draft = { id: board.rev + 1, data, author: name, votes: [id] }
  } else if ((op === 'sign' || op === 'withdraw') && board.draft && !board.draft.returned) {
    const draft = board.draft
    draft.votes = draft.votes.filter((v) => v !== id && group.some((p) => p.id === v))
    if (op === 'sign') draft.votes.push(id)
  } else return 'invalid'
  const draft = board.draft
  if (group.every((p) => draft.votes.includes(p.id))) {
    draft.signers = group.map((p) => p.name)
    if (!verified(board, 'press', draft.data)) draft.returned = true
    else {
      solved.press = draft.data
      board.authors.press = draft.author
    }
  }
}

// Called only for opt-in users. A regular heartbeat does no extra reads or
// writes. A conflicting submission is retried against the next snapshot.
export async function yellowSync(sql, id, member, self, rows, packet, newCommand, now, cutoff) {
  if (!self.reading || !packet) return
  const group = rows
    .filter((p) => p.reading && !p.ready && !(p.entered > 0 && p.entered === p.started && !p.finished))
    .map((p) => ({ id: p.uid, name: p.nickname || seats[p.seat], at: p.reading }))
  const me = group.find((p) => p.id === self.uid)
  if (!me) return
  const old = self.yellow
  const current = old ? JSON.parse(old) : blankCase()
  const reply = (board, ack) => ({ group, board: packet.rev === board.rev ? undefined : board, ack })
  const action = packet.action
  if (!action) return reply(current)
  if (typeof action.key !== 'string' || !/^[a-z0-9]{1,16}$/.test(action.key))
    return reply(current, 'invalid')
  // A WebSocket can close between commit and acknowledgement. The HTTP
  // retry carries the very same sequence. Acknowledge it without a new write.
  if (current.last?.[me.id] === action.key) return reply(current, 'ok')
  if (!newCommand) return reply(current, 'invalid')
  const changed = structuredClone(current)
  const error = amend(changed, action, group, me)
  if (error) return reply(current, error)
  changed.rev++
  changed.last = Object.fromEntries(
    group.map((p) => [p.id, p.id === me.id ? action.key : current.last?.[p.id]]),
  )
  // Votes are about a particular manuscript and a live set of investigators.
  // Ensure no investigator entered or switched listening position since SELECT.
  const active = rows.filter((p) => p.reading)
  const roster = active
    .map((p) => p.uid + ':' + p.reading)
    .sort()
    .join(',')
  const update = await sql(
    `UPDATE rooms SET yellow=? WHERE id=? AND expires>? AND yellow IS ?
      AND EXISTS (SELECT 1 FROM players WHERE room=? AND member=? AND sequence=? AND updated>?)
      AND (SELECT coalesce(group_concat(spot,','),'') FROM
        (SELECT substr(member,1,16)||':'||reading AS spot FROM players
        WHERE room=? AND reading IS NOT NULL AND updated>? ORDER BY spot))=?`,
    JSON.stringify(changed),
    id,
    now,
    old,
    id,
    member,
    self.sequence,
    cutoff,
    id,
    cutoff,
    roster,
  ).run()
  return update.meta.changes ? reply(changed, 'ok') : reply(current, 'retry')
}
