const opening = ['她在看你……', '听……有脚步声……', '嘘……它来了……', '你认错人了……']
const action = ['盯住她……别靠近……', '别跑……慢慢走远一点……', '关掉手电……站着别动……', '快跑……甩开它……']
const repeat = [
  [['她也在看你……','又是她……'], ['她盯上你了……','她又回来了……']],
  [['嘘……又是这样的脚步声……','听……它跟上来了……'], ['它又跟来了……','脚步声……又响了……']],
  [['又来查寝了……','那道光……又亮了……'], ['它照到你了……','嘘……红光又亮了……']],
  [['你认错了……','又一个……长得真像……'], ['它现形了……','它追上来了……']],
]
const lines = (a,b) => '“' + a + '”\n“' + b + '”'

// Per listener, never consume random numbers from the shared spawn sequence.
export function warnings() {
  const heard = new Set(), last = new Map()
  let cameraShown = false
  return {
    usedCamera() { cameraShown = true },
    frame(wave, time, stage, camera, together, lamp) {
      if (stage >= 4) return
      let arrival, urgent
      for (const m of wave) {
        if (m.sending || m.disguise != null || m.searchOver) continue
        if (m.kind === 0 && m.windup > 0) return lines('太近了……','它不喜欢你离得太近……往后退……')
        if (m.inspection === 'chase') urgent = lines('它过来了……', lamp ? action[2] : '站着别动……')
        if (m.kind === 1 && m.violating && !m.warnedRun) {
          m.runningWarning = true
          m.warnedRun = true
        }
        if (!m.violating) m.runningWarning = false
        if (m.runningWarning) urgent = lines('它听见了……','慢下来……用走的……')
        if (time < m.teachUntil && (!arrival || m.teachUntil < arrival.teachUntil)) arrival = m
      }
      if (urgent || !arrival) return urgent
      const m = arrival, k = m.kind
      if (!m.notice) {
        const group = k === 0 && together
        const key = k + ':' + stage
        let first = group ? '她在看你们……' : opening[k]
        if (heard.has(k)) {
          const index = last.has(key) ? 1 - last.get(key) : Math.floor(Math.random() * 2)
          last.set(key,index)
          first = repeat[k][stage === 3 ? 1 : 0][index]
        }
        heard.add(k)
        m.notice = {first, second: group ? '留一个人盯住她……别靠近……' : action[k], at:time, camera:camera && !cameraShown}
      }
      const n = m.notice
      if (n.camera && !cameraShown && camera && time - n.at >= 1.5) {
        n.first = '或者……用你的相机……'
        cameraShown = true
      }
      return lines(n.first, n.second)
    },
  }
}
