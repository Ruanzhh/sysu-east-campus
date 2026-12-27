import { foley } from './foley.js'
import { plays } from './timing.js'
import { forumSeconds, chapterCards, cardSeconds, durations } from '../../src/absence/chapters.js'
const reunionDelay = durations[12] - 13
export function soundtrack(id, offset, messages, ctx = new AudioContext()) {
  function tone(t, f, d, g, type = 'sine') {
    if (id === 4) {
      if (t < 13) return
      t += reunionDelay
    }
    if (!id) t += forumSeconds
    if (t < offset) return
    const start = ctx.currentTime + t - offset,
      o = ctx.createOscillator(),
      a = ctx.createGain()
    o.type = type
    o.frequency.value = f
    o.connect(a).connect(ctx.destination)
    a.gain.setValueAtTime(0.00001, start)
    a.gain.linearRampToValueAtTime(g, start + Math.min(0.06, d * 0.08))
    a.gain.exponentialRampToValueAtTime(0.00001, start + d)
    o.start(start)
    o.stop(start + d)
  }
  const clack = (t) => {
    tone(t, 818, 0.093, 0.084, 'triangle')
    tone(t + 0.008, 386, 0.124, 0.129)
    tone(t + 0.045, 1345, 0.07, 0.031)
  }
  if (!id) {
    for (const [at, hz] of [
      [0, 330],
      [2, 392],
      [4, 494],
      [6, 440],
      [9, 330],
      [12, 294],
      [15, 247],
    ]) {
      tone(at - forumSeconds, hz, 3, 0.024)
      tone(at - forumSeconds, hz / 2, 4, 0.029)
    }
    for (const [i, { at }] of (messages ?? []).entries()) {
      tone(at - forumSeconds, i ? 784 : 430, 0.12, 0.032)
      tone(at + 0.07 - forumSeconds, i ? 659 : 640, 0.17, 0.025)
    }
    for (let j = 0; j < 16; j++) clack(-0.95 + j * 0.052)
  }
  for (
    let i = 0;
    i < durations[id] - (id ? 0 : forumSeconds) - (chapterCards[id] ? cardSeconds : 0);
    i++
  ) {
    const engine = id === 1 || (id === 2 && i < 12) || (id === 3 && i < 7) || (id === 4 && i >= 59)
    if (!id && i >= 13 && i < 17) continue
    tone(i, engine ? 51 : 73, 2.4, id === 4 ? 0.014 : 0.055)
    tone(i + 0.5, engine ? 52 : 74, 2.4, id === 4 ? 0.012 : 0.038)
    if (id === 4 && i >= 45 && i < 59)
      for (let j = 0; j < 4; j++) tone(i + j * 0.25, 107 + j * 7, 0.18, 0.08, 'triangle')
  }
  if (id === 0) {
    for (let j = 0; j < 42; j++) tone(0.045 * j, 570 + ((j * 179) % 490), 0.068, 0.043, 'triangle')
    clack(1.96)
    for (let second = 11; second <= 15; second++) {
      tone(second, 1550, 0.026, 0.08)
      tone(second + 0.014, 870, 0.037, 0.055)
    }
  }
  if (id === 3)
    for (let i = 0; i < 38; i++) tone(8 + i * 0.046, 435 + ((i * 291) % 652), 0.08, 0.047, 'triangle')
  for (const [, at] of plays[id] || []) clack(at + 0.68)
  if (id === 1) clack(20.52)
  if (id === 4) {
    if (offset < durations[12]) foley(12, offset, ctx, messages?.length || 3)

    for (const at of [18.2, 18.75, 19.6]) {
      tone(at, 118, 0.43, 0.034, 'triangle')
      tone(at + 0.1, 147, 0.34, 0.024, 'triangle')
    }
    for (const pitch of [349, 440]) tone(33.7, pitch, 1.35, 0.036, 'triangle')
  }
  if (id !== 0) return ctx
  const melody = [293, 220, 277, 196, 185, 220, 147]
  melody.forEach((f, i) => {
    let t = 0.4 + i * 2.16
    if (t < 13) {
      tone(t, f, 3, 0.049)
      tone(t, f / 2, 4, 0.052)
      tone(t + 0.03, f * 2, 1.6, 0.01)
    }
  })
  return ctx
}
