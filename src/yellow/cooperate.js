import { blankCase, mergeCase, pagesFor } from './dossier.js'
import { files, names } from './rules.js'
import { positions } from './audio.js'
import { proofLines, rejection } from './press.js'
import { btn, headline, row } from './ui.js'
import { notes } from './text.js'

const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
function label(id) {
  return (
    files[id]?.[1] ??
    names[id] ??
    { home: '环视', table: '复原床头几', ear0: '床边听音', ear1: '门外听音', ear2: '园中听音' }[id]
  )
}

export function createDesk(wake) {
  const desk = {
    group: [],
    me: '',
    board: blankCase(),
    pending: [],
    offline: false,
    lag: false,
    unread: false,
    page: 'intro',
    text: '',
  }
  function where(s) {
    return s.station === 'sound' && s.needle ? 'ear' + s.ear : s.station
  }
  function send(s, cmd) {
    if (desk.offline) return
    const action = { ...cmd, key: Math.random().toString(36).slice(2, 14) }
    desk.pending.push({ action, at: where(s) })
    wake()
  }
  function selectPage(id) {
    desk.page = id
    desk.text = desk.board.notes.find((n) => n.id === desk.me && n.part === id)?.text ?? ''
  }
  function message(s) {
    if (desk.offline) return
    return { at: where(s), rev: desk.me ? desk.board.rev : -1, ...desk.pending[0] }
  }
  function receive(s, reply, packet) {
    const { board, group, ack } = reply.yellow
    const initial = !desk.me,
      previous = desk.board
    const rosterChanged = JSON.stringify(group) !== JSON.stringify(desk.group)
    const refresh = initial || desk.lag || rosterChanged || !!packet.action || !!board
    const active = packet.action && desk.pending[0]?.action === packet.action
    if (active && ack !== 'retry') desk.pending.shift()
    desk.me = reply.self
    desk.group = group
    desk.lag = false
    if (board && board.rev >= previous.rev) desk.board = board
    const added = mergeCase(s, desk.board)
    const draftChanged = previous.draft?.id !== desk.board.draft?.id
    const newNotes = JSON.stringify(previous.notes) !== JSON.stringify(desk.board.notes)
    const pulse = desk.board.broadcast
    const hear =
      !initial &&
      pulse &&
      pulse.rev > previous.rev &&
      pulse.heard[desk.me] === s.ear &&
      s.station === 'sound' &&
      s.needle
    let notice = ''
    if (!initial) {
      if (newNotes) notice = '证物板上有新的批注。'
      if (added.length) notice = added.map((k) => desk.board.authors[k] + '查了' + label(k)).join(' · ')
      if (draftChanged) notice = '新清样到了，请到合查簿核稿。'
      if (added.includes('press')) notice = '同伴都已落款。清样下压着一把钥匙。'
      if (newNotes || added.length || draftChanged) desk.unread = true
    }
    if (active) {
      if (ack === 'ok' && packet.action.op === 'note') {
        if (desk.page === packet.action.part && desk.text.trim() === packet.action.data) desk.text = ''
        notice = packet.action.data ? '旁批已夹进卷宗。' : '旁批已收回。'
      }
      if (ack === 'invalid') notice = '这张纸没有入卷。请核对已收录的材料。'
      if (ack === 'changed') notice = '同伴已换过清样。请重新核对再署名。'
      if (ack === 'finished') notice = '这一卷已经付印。'
      if (desk.pending.length && ack !== 'retry') wake()
    }
    return {
      refresh,
      added,
      hear,
      notice,
      invalid: active && ack === 'invalid' && ['record', 'listen'].includes(packet.action.op),
    }
  }
  return Object.assign(desk, { send, receive, message, selectPage })
}
export function liveLabel(desk) {
  if (desk.offline) return '离线续查'
  if (desk.lag) return '重连中'
  if (!desk.me) return '接卷中'
  return '合查 ' + desk.group.length + (desk.unread ? ' · 新' : '')
}

export function unroll(draft) {
  const [lines, breaks, clips] = draft.data
  return { lines: lines.slice(), breaks: breaks.slice(), clips: clips.slice(), clip: -1 }
}
function voting(desk, s) {
  const draft = desk.board.draft
  if (!draft) return ''
  const signed = draft.votes.includes(desk.me)
  const waiting = desk.group.filter((p) => !draft.votes.includes(p.id))
  const sent = s.done.includes('press')
  const page = unroll(draft)
  const signers =
    draft.signers ?? desk.group.filter((p) => draft.votes.includes(p.id)).map((p) => p.name)
  const signedBy = signers.map(escape).join('、')
  return `<section class="review-draft"><h3>${escape(draft.author)} 送来的清样</h3>
  ${proofLines(page)}
  <small>双手　·　小姐双手无血。金发　·　大理石角上粘着一根沾血的金发。</small>
  <p>落款　${signedBy || '尚无人署名'}</p>
  ${
    draft.returned
      ? `<p class="pencil">退稿　${rejection(page)}</p>`
      : sent
        ? '<p class="pencil">准印</p>'
        : `<p class="annotation">${waiting.length ? '等 ' + waiting.map((p) => escape(p.name)).join('、') + ' 核稿。' : '在场的人已签齐，可再按一次确认。'} 改稿后需重新署名。</p>`
  }
  ${
    sent
      ? row(btn('visit-press', '去看付印稿', 'primary'))
      : row(
          btn('adopt', '照此改排'),
          !draft.returned && signed ? btn('withdraw', '撤回署名') : '',
          !draft.returned && (!signed || !waiting.length)
            ? btn('sign', signed ? '确认付印' : '核对并署名', 'primary')
            : '',
        )
  }</section>`
}
function margin(n, link) {
  const source = link ? btn('read-' + n.part, notes[n.part][0] + '　↗', 'read-leaf') : ''
  return `<div class="case-note"><small>${escape(n.name)}${source}</small><p>${escape(n.text)}</p></div>`
}
export function marginalia(desk, id) {
  if (!desk || desk.offline || !pagesFor(Object.keys(desk.board.answers)).includes(id)) return ''
  const list = desk.board.notes.filter((n) => n.part === id)
  return (
    list.map((n) => margin(n, false)).join('') +
    row(btn('discuss-' + id, list.some((n) => n.id === desk.me) ? '修改我的旁批' : '给这页夹旁批'))
  )
}
export function teamPanel(desk, s) {
  if (desk.offline)
    return (
      headline('合查簿', '同游已断开') +
      '<p>仍可接着单人调查。本页余下的操作既不送到房间，也不覆盖本机单人存档。</p>' +
      row(btn('leave', '返回校园'), btn('back', '继续调查', 'primary'))
    )
  const board = desk.board
  if (!desk.me)
    return (
      headline('合查簿', '正在取卷…') +
      '<p>只和同游房间里也选择了合查的朋友共用这份卷宗。</p>' +
      row(btn('leave', '返回校园'))
    )
  const pages = pagesFor(Object.keys(board.answers))
  const hasNote = board.notes.some((n) => n.id === desk.me && n.part === desk.page)
  const records = Object.entries(board.authors)
  const busy = desk.pending.length
  return (
    headline('同游房间　／　' + desk.group.length + ' 人', '合查簿') +
    `<div class="case-members">${desk.group.map((p) => `<span><b>${escape(p.name)}${p.id === desk.me ? '（我）' : ''}</b>${label(p.at)}</span>`).join('')}</div>
  <p class="annotation">${desk.lag ? '联络中断，正在重试。' : busy ? '有 ' + busy + ' 份记录待送。' : '可分头调查。已核实的纸页和听音记录会合并，试排留在自己手里。'}</p>` +
    voting(desk, s) +
    `<div class="case-editor"><h3>证物板</h3>
  <div class="case-notes">${board.notes
    .slice()
    .reverse()
    .map((n) => margin(n, true))
    .join('')}</div>
  <label>夹在<select data-leaf aria-label="旁批所在的纸页">${pages
    .slice()
    .reverse()
    .map(
      (key) => `<option value="${key}" ${key === desk.page ? 'selected' : ''}>${notes[key][0]}</option>`,
    )
    .join('')}</select></label>
  <input type="text" maxlength="56" aria-label="我的旁批" placeholder="写下你怀疑的地方…" value="${escape(desk.text)}">
  <p class="annotation">仅本房合查者可见，每人每页一条，保留最近 24 条。不要填写个人信息。</p>
  ${row(hasNote ? btn('erase-note', '收回旁批') : '', btn('pin-note', hasNote ? '改写旁批' : '夹上旁批', 'primary'))}
  </div>
  <details class="excerpt-note"><summary>入卷记录　·　${records.length}</summary>
   ${records.map(([part, name]) => `<p>${escape(name)}　·　${label(part)}</p>`).join('')}
   ${positions.map((pos, i) => (board.heard & (1 << i) ? `<p>${pos}　·　已听</p>` : '')).join('')}
  </details>` +
    row(btn('book', '翻阅手记'), btn('back', '继续调查'))
  )
}
