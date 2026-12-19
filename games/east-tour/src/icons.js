// Small UI controls share one stroke style. Card and character art use separate atlases.
const glyphs = {
  play: '<path d="M7 4v16l13-8Z" fill="currentColor"/>',
  book: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  sound: '<path d="M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14"/>',
  mute: '<path d="M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6"/>',
  fast: '<path d="m3 5 9 7-9 7Zm10 0 9 7-9 7Z" fill="currentColor"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  plus: '<path d="M5 12h14m-7-7v14"/>',
  minus: '<path d="M5 12h14"/>',
  focus:
    '<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1.1" fill="currentColor"/>',
  map: '<path d="m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3Zm6-3v15m8-12v15"/>',
  cup: '<path d="M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2q0 8 5 7m11-7h4q0 8-5 7m-5 3v5m-5 1h10"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.4-5.7L3 9m0-5v5h5m4-2v5l3 2"/>',
  back: '<path d="m10 5-7 7 7 7m-7-7h18"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  home: '<path d="M3 10 12 3l9 7v10h-6v-6H9v6H3Z"/>',
  cards: '<rect x="8" y="4" width="12" height="17" rx="2"/><path d="M5 18 2 5l8-2m4 6v6m-3-3h6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  coin: '<circle cx="12" cy="12" r="10" fill="#f7bd34" stroke="#c36e1d"/><circle cx="12" cy="12" r="7.7" stroke="#ffeb8a"/><path d="m12 6 2 4 4 .5-3 3 .7 4.1L12 16l-3.7 1.6.7-4.1-3-3 4-.5Z" fill="#ffef93" stroke="none"/>',
  house: '<path d="m2 10 10-8 10 8m-17 0v10h14V10M9 20v-6h6v6"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>',
  save: '<path d="M4 3h13l4 4v14H4ZM8 3v6h8V3M8 21v-7h9v7"/>',
  full: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6"/>',
  repeat: '<path d="M3 9a9 9 0 1 1 0 6M3 3v6h6"/>',
}
export const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
  glyphs[k] +
  '</svg>'
export const pic = (sheet, id, extra = '') => {
  const [nx, ny] = sheet === 'items' ? [5, 4] : [4, 2]
  return (
    '<i class="pic ' +
    sheet +
    ' ' +
    extra +
    '" style="background-position:' +
    ((id % nx) * 100) / (nx - 1) +
    '% ' +
    (Math.floor(id / nx) * 100) / (ny - 1) +
    '%" aria-hidden="true"></i>'
  )
}
export const face = (id) => pic('students', id)
export const item = (id) => pic('items', id)
export const spirit = (id) => pic('spirits', id)
export function die(n) {
  const pos = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]][n]
  return (
    '<i aria-hidden="true" class="cube ' +
    (n === 1 || n === 4 ? 'coral' : '') +
    '">' +
    pos
      .map((k) => '<b style="grid-area:' + (1 + Math.floor(k / 3)) + '/' + (1 + (k % 3)) + '"></b>')
      .join('') +
    '</i>'
  )
}
