// Independent 80 ms frames. Logarithmic 8-bit samples at 8 kHz keep a frame
// under the room's 1 KiB limit, with no decoder history across pauses or seeks.
export const rate = 8000
export const duration = 0.08
export function encodeVoice(samples) {
  let data = ''
  for (let i = 0; i < 1280; i += 2) {
    const v = (samples[i] + samples[i + 1]) / 65536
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
  const buffer = ctx.createBuffer(1, rate * duration, rate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = table[raw.charCodeAt(i)]
  return buffer
}
export function attenuation(a, b) {
  if (!a || !b) return 0
  const d = Math.hypot(a[0] - b[0], a[1] - b[1], (a[5] || 0) - (b[5] || 0))
  return Math.max(0, Math.min(1, (30 - d) / 25))
}
