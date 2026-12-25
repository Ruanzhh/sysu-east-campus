// Coordinates are centres on a 60 × 84 face, in reading order.
const corners = [
  [15, 21],
  [45, 21],
  [15, 63],
  [45, 63],
]
const five = [...corners, [30, 42]]
const grid = (xs, ys) => ys.flatMap((y) => xs.map((x) => [x, y]))
const nine = grid([11, 30, 49], [16, 42, 68])
const dots = [
  [[30, 42]],
  [
    [30, 21],
    [30, 63],
  ],
  [
    [12, 19],
    [30, 42],
    [48, 65],
  ],
  corners,
  five,
  grid([16, 44], [16, 42, 68]),
  [[11, 10], [30, 21], [49, 32], ...grid([16, 44], [52, 73])],
  grid([16, 44], [11, 32, 53, 74]),
  nine,
]
const bamboo = [
  null,
  dots[1],
  [
    [30, 20],
    [15, 63],
    [45, 63],
  ],
  corners,
  five,
  grid([11, 30, 49], [21, 63]),
  [[30, 15], ...grid([11, 30, 49], [42, 69])],
  [
    [6, 21],
    [22, 21, 24],
    [38, 21, -24],
    [54, 21],
    [6, 63],
    [22, 63, -24],
    [38, 63, 24],
    [54, 63],
  ],
  nine,
]
const colors = { r: '#ba2721', g: '#006943', b: '#173f86' }
const dotColors = ['r', 'gb', 'gbr', 'gbbg', 'bbbbr', 'ggrrrr', 'rrrgggg', 'bbbbbbbb', 'gggrrrbbb']
const bambooColors = ['', 'gg', 'ggg', 'gggg', 'ggggr', 'gggggg', 'rgggggg', 'gggggggg', 'grggrggrg']
export const birdPaths = [
  ['#006943', 'M9 74 21 45Q9 18 34 23C31 1 57 5 50 22L43 29Q47 55 28 57L20 76 21 60Z'],
  ['#173f86', 'M10 29Q34 24 34 42L10 57 18 42Z'],
  ['#ba2721', 'M49 14 60 20 48 21ZM27 60H43V64H27Z'],
]
const bird = birdPaths.map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('') +
  '<circle cx="43" cy="15" r="3" fill="white"/>'
export function face(t) {
  const n = t % 9
  const isDot = t < 18
  const points = (isDot ? dots : bamboo)[n]
  const palette = (isDot ? dotColors : bambooColors)[n]
  const r = [24, 15, 10, 13, 11, 11, 9, 9, 9][n]
  const length = [0, 34, 32, 32, 29, 32, 23, 29, 23][n]
  const art = points
    ? points
        .map(([x, y, angle = 0], i) => {
          const shape = isDot
            ? `<circle r="${r}"/><circle r="${r * 0.56}" fill="none" stroke="#fff9df" stroke-width="2"/>`
            : `<g transform="scale(1 ${length / 24})"><rect x="-4" y="-12" width="8" height="24" rx="3"/><path d="M-5 -10H5M-5 0H5M-5 10H5" stroke="currentColor" stroke-width="3"/><path d="M-1 -8V-2M-1 2V8" stroke="#fff9df" stroke-width="1.4"/></g>`
          return `<g color="${colors[palette[i]]}" fill="currentColor" transform="translate(${x} ${y}) rotate(${angle})">${shape}</g>`
        })
        .join('')
    : bird
  return `<svg aria-hidden="true" viewBox="0 0 60 84">${art}</svg>`
}
