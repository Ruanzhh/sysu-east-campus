import { notes, sources } from './text.js'
const glyphs = {
  close: 'm5 5 14 14M5 19 19 5',
  menu: 'M3 6h18M3 12h18M3 18h18',
  book: 'M2 5q6-2 10 1 4-3 10-1v15q-6-2-10 0-4-2-10 0ZM12 6v15',
  lamp: 'M8 17c0-4-3-4-3-8a7 7 0 1 1 14 0c0 4-3 4-3 8ZM9 21h6m-3-4v-6l-3-2m3 2 3-2',
  muted: 'M3 9v6h4l5 4V5L7 9ZM16 9l6 6m0-6-6 6',
  audio: 'M3 9v6h4l5 4V5L7 9ZM16 8q4 4 0 8m3-11q7 7 0 14',
  turn: 'M20 10a8 8 0 1 0-2 8m2-14v6h-6',
  key: 'M9 13a5 5 0 1 0 2 3L21 6l-3-3-2 2 2 2-2 2-2-2Z',
  home: 'M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9',
  door: 'M2 21h20M5 21V3h14v18M9 6h6v6H9ZM15 16h1',
  shutter: 'M3 3h18v18H3ZM4 7h16M4 12h16M4 17h16M12 3v18',
  bed: 'M2 20V5m0 10h20v5M3 9h5a2 2 0 0 1 2 2v4m0-3h11v3',
  plate: 'M12 2a7 7 0 1 0 0 14 7 7 0 0 0 0-14M3 9a9 9 0 0 0 18 0M12 18v3M7 22h10M9 10l4-5',
  stone: 'M3 6h16l2 2v3H3ZM6 11v9m12-9v9M4 20h4m8 0h4',
  sound: 'M8 13 4 4l17-2-7 10zm0 0v4m7-9q6 6 0 9M3 17h17v4H3Z',
  press: 'M3 21h18M5 21V6h14v15M12 3v9m-5-9h10M8 12h8v3H8ZM5 18h14',
  tick: 'm4 12 5 5L20 6',
}
export const icon = (name) =>
  `<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="${glyphs[name]}"/></svg>`
export const btn = (id, label, cls = '', attrs = '') =>
  `<button type="button" data-y="${id}" class="${cls}" ${attrs}>${label}</button>`
export const tool = (id, glyph, title, compact = true) =>
  btn(
    id,
    icon(glyph) + (compact ? '' : `<span>${title}</span>`),
    'tool',
    `aria-label="${title}" title="${title}"`,
  )
export const ornament = `<svg class="ornament" aria-hidden="true" viewBox="0 0 150 19" fill="none" stroke="currentColor">
<path d="M0 9h46q16-18 18-2Q62 12 56 7Q64 6 69 13M150 9h-46Q88-9 86 7Q88 12 94 7Q86 6 81 13"/>
<path d="M68 9 75 1 82 9 75 17Z"/><path fill="currentColor" d="m72 9 3-4 3 4-3 4Z"/></svg>`
export function headline(kicker, label) {
  return `<div class="rubric">${kicker}</div><h2>${label}</h2>`
}
function byline(id) {
  const source = sources[id]
  if (!source)
    return ['field', 'cylinder', 'corrected'].includes(id)
      ? '<div class="byline">夜展复原记录　·　改编</div>'
      : ''
  const [chapter, description, original] = source
  return (
    (original ? '<blockquote lang="fr">' + original + '</blockquote>' : '') +
    '<div class="byline">第 ' +
    chapter +
    ' 章 · ' +
    description +
    ' · 节译</div>'
  )
}
export const note = (id, full = true) =>
  `<section class="leaf ${id}">${full ? `<h3>${notes[id][0]}</h3>` : ''}${notes[id]
    .slice(1)
    .map((line) => `<p>${line}</p>`)
    .join('')}${byline(id)}</section>`
export const row = (...items) => `<div class="row">${items.join('')}</div>`
