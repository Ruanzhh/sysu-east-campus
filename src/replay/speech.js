// Each 80 ms frame is independently seekable. Its decoded length identifies
// legacy 8 kHz audio (640 bytes) or full-rate microphone audio (1280 bytes).
export const rate = 16000
export const duration = 0.08
export function validVoice(data) {
  return typeof data === 'string' && /^(?:[A-Za-z0-9+/]{854}==|[A-Za-z0-9+/]{1707}=)$/.test(data)
}
export function encodeVoice(samples) {
  let data = ''
  for (const sample of samples) {
    const v = sample / 32768
    data += String.fromCharCode(
      128 + Math.round((Math.sign(v) * 127 * Math.log1p(255 * Math.abs(v))) / Math.log(256)),
    )
  }
  return btoa(data)
}
const table = Float32Array.from(
  { length: 256 },
  (_, i) => (Math.sign(i - 128) * (256 ** (Math.abs(i - 128) / 127) - 1)) / 255,
)
export function voiceBuffer(ctx, data) {
  const raw = atob(data)
  const buffer = ctx.createBuffer(1, raw.length, raw.length / duration)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = table[raw.charCodeAt(i)]
  return buffer
}
export function attenuation(a, b) {
  if (!a || !b) return 0
  const d = Math.hypot(a[0] - b[0], a[1] - b[1], (a[5] || 0) - (b[5] || 0))
  return Math.max(0, Math.min(1, (30 - d) / 25))
}
