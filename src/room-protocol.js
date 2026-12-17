export const seats = ['木棉', '榕树', '紫荆', '凤凰木', '玉兰', '风铃木']
export const colors = ['#54e0c6', '#7abaff', '#ee9bde', '#ff9662', '#d1b4ff', '#f3da62']
// Metres, metres per second, and time without a room heartbeat.
export const boardingRadius = 3.8
export const boardingSpeed = 1.5
export const rideTimeout = 8000
export const inviteFormat = /^[0-9a-f]{32}$/
export const validName = (s) => typeof s === 'string' && /^[\p{L}\p{N}_-]{0,8}$/u.test(s)
export const freshToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
