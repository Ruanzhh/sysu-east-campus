export const clubs = { estate: '校园大富翁', council: '阿瓦隆 · 星湖议会' }
export const minimum = (kind) => (kind === 'estate' ? 2 : 4)
export const teamSize = (n, round) => Math.min(n - 1, Math.floor(n / 2) + (round % 2))
