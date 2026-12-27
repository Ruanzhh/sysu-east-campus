export const releases = [2.5, 5.65, 8.8, 11.95]
export const turns = [0.4, 2, 3.5, 5.15]
// Timing is shared with the soundtrack. Seat zero belongs to X.
export const plays = {
  2: [
    [2, 17.35],
    [0, 19.66],
  ],
  3: [
    [1, 11.43],
    [2, 12.47],
    [0, 14.38],
  ],
  4: turns.map((start, i) => [i, 25 + start]),
}
