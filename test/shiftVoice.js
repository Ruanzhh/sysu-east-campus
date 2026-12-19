// Only synthesized audio is used. No access to an OS microphone.
export async function prepareVoice(page, touch) {
  if (touch)
    await page.addInitScript(() =>
      localStorage.setItem('east_routes_v3', JSON.stringify({ sound: false })),
    )
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 180))
  })
  await page.addInitScript(() => {
    const counts = (window.voiceProbe = { requests: 0, stops: 0, sent: 0, played: 0 })
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async (constraints) => {
        counts.requests++
        if (constraints.video || !constraints.audio) throw Error('unexpected capture')
        if (counts.deny) throw new DOMException('not allowed', 'NotAllowedError')
        if (counts.defer)
          await new Promise((resolve) => {
            window.finishPermission = resolve
          })
        const ctx = new AudioContext()
        const tone = ctx.createOscillator()
        const dest = ctx.createMediaStreamDestination()
        tone.frequency.value = 364
        if (!counts.silent) tone.connect(dest)
        tone.start()
        const track = dest.stream.getAudioTracks()[0]
        const stop = track.stop.bind(track)
        track.stop = () => {
          if (track.readyState === 'live') counts.stops++
          stop()
          ctx.close()
        }
        return dest.stream
      },
    })
    const send = RTCDataChannel.prototype.send
    RTCDataChannel.prototype.send = function (data) {
      if (data instanceof ArrayBuffer) {
        counts.sent++
        counts.length = data.byteLength
      }
      return send.apply(this, arguments)
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function () {
      if (
        this.buffer?.sampleRate === 16000 &&
        this.buffer.length === 320 &&
        this.buffer.getChannelData(0).some((v) => v > 0.03)
      )
        counts.played++
      return start.apply(this, arguments)
    }
  })
}
export const probe = (p) => p.evaluate(() => window.voiceProbe)
