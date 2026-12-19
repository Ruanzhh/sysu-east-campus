// Mono 16 kHz PCM in 20 ms datagrams, a small fraction of the unreliable
// RTC lane's queue. One sequence and one clock per speaker, no recorded clips.
export const hz = 16000
export const samples = 320
export const head = 16
export const bytes = head + samples * 2
// Served on its own same-origin path for AudioWorklet, without enabling blob scripts.
export const captureScript = `
class ShiftInput extends AudioWorkletProcessor {
  constructor(){
    super()
    this.phase=0
    this.sum=0
    this.n=0
    this.frame=new Int16Array(${samples})
    this.offset=0
  }
  process(inputs){
    const mono=inputs[0][0]
    if(!mono)return true
    for(const v of mono){
      this.sum+=v
      this.n++
      this.phase+=${hz}
      if(this.phase<sampleRate)continue
      this.phase-=sampleRate
      this.frame[this.offset++]=Math.max(-32767,Math.min(32767,this.sum/this.n*32767))
      this.sum=this.n=0
      if(this.offset===this.frame.length){
        this.port.postMessage(this.frame)
        this.offset=0
      }
    }
    return true
  }
}
registerProcessor('shift-input',ShiftInput)
`
