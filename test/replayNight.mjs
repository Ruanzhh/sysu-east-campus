import { readFile } from 'node:fs/promises'
import { decodeTape, encodeTape } from '../src/replay/archive.js'
import { offlineHtml } from '../scripts/bundle.js'
import assert from 'node:assert/strict'
export async function captureRetry(a) {
  const pending = a.waitForEvent('download')
  await a.click('#nightWipe .saveReplay')
  const file = await (await pending).path()
  const tape = await decodeTape(new Blob([await readFile(file)]))
  assert.ok(tape.states.some((r) => r[1].night?.attempt === 1))
  assert.ok(tape.events.some((r) => r[3]?.film === 0))
  assert.ok(tape.cues.some((r) => r[2] === 7 && r[3] === 0))
  return { file, tape }
}
export async function verifyRetry(a, { file, tape }, errors) {
  const html = await offlineHtml({ replay: true })
  await a.route('http://localhost:5190/', (route) =>
    route.fulfill({ contentType: 'text/html;charset=utf-8', body: html }),
  )
  await a.addInitScript(() => {
    window.sounds = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.context instanceof AudioContext) window.sounds.push([this.loop, this.buffer.duration])
      return start.apply(this, args)
    }
  })
  await a.goto('http://localhost:5190/')
  await a.setInputFiles('#replayUI input[type=file]', file)
  await a.locator('#play').waitFor()
  const opening = tape.events.find((r) => r[3]?.film === 0)
  await a.selectOption('#cue', String(opening[0]))
  await a.frameLocator('#replayUI iframe').locator('canvas').first().waitFor()
  await a.click('#play')
  await a.waitForFunction(() => window.sounds.some(([loop, d]) => !loop && d > 70), null, {
    timeout: 6000,
  })
  if ((await a.textContent('#play')) === '暂停') await a.click('#play')
  await a.selectOption('#view', 'above')
  await a.selectOption('#playbackSpeed', '2')
  await a.click('#play')
  await a.waitForTimeout(tape.frames.at(-1)[0] / 2 + 300)
  const state = tape.states.find((r) => r[1].night?.story)[1]
  state.night.spots = [{ x: 1, z: 1, level: 0, name: '图书馆' }]
  state.night.team = { kind: 'count', seats: [tape.host], ready: { [tape.host]: 'desk' }, seed: 15 }
  tape.states = [[0, state, 0]]
  const device = (at, kind, room, extra) => {
    const snapshot = structuredClone(state)
    snapshot.night.team = {
      kind,
      seed: 2,
      attempt: 0,
      host: tape.host,
      seats: [tape.host],
      ready: { [tape.host]: room },
      ...extra,
    }
    tape.states.push([at, snapshot, at])
  }
  device(2400, 'radio', 'desk', { start: 1 })
  device(2800, 'code', '101', { destination: { room: '101' } })
  device(3200, 'circuit', '101', { rooms: ['101'], lights: { 101: { until: 5500 } } })
  for (const [, players, views] of tape.frames) {
    players[0].nightGear = [1, 0, 0, 0]
    const v = views[tape.host]
    if (v?.length === 9) v.push(v[0] + 4, v[1] - 1, v[2], 0, 0.5)
  }
  tape.events = []
  tape.cues = [
    [0, tape.host, 2, 0, 320, 1],
    [0, tape.host, 6, 2, 1, 7, 3],
    [1000, tape.host, 6, 0],
    [1000, tape.host, 5, 1],
    [2000, tape.host, 5, 0],
    [2000, tape.host, 3, 1, 80, 0, 0, 0, 0, 0],
    [2000, tape.host, 4, 2],
    [2400, tape.host, 6, 1],
    [2800, tape.host, 6, 3, 0, 2, 7],
    [3200, tape.host, 6, 4, 1],
  ]
  await a.selectOption('#view', 'original')
  await a.setInputFiles('#replayUI input[type=file]', {
    name: 'samples.sysureplay',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(await (await encodeTape(tape)).arrayBuffer()),
  })
  const inputs = a.locator('.replayFx .taskConsole select')
  await inputs.first().waitFor({ timeout: 5000 })
  assert.deepEqual(await inputs.evaluateAll((list) => list.map((e) => e.value)), ['1', '7', '3'])
  const seek = (t) =>
    a.locator('#scrub').evaluate((el, v) => {
      el.value = v
      el.dispatchEvent(new Event('input'))
    }, t)
  await seek(1200)
  await a.locator('.replayFx #nightPage canvas').waitFor({ timeout: 5000 })
  await seek(2240)
  await a.waitForFunction(
    () => document.querySelector('.replayFx .left').style.opacity === '0.8',
    null,
    { timeout: 5000 },
  )
  await seek(2500)
  await a.locator('.replayFx [data-device=radio]').waitFor({ timeout: 5000 })
  await seek(2900)
  assert.equal(
    await a.locator('.replayFx [data-device=code] input').inputValue({ timeout: 5000 }),
    '027',
  )
  await seek(3300)
  await a.locator('.replayFx [aria-pressed=true]').waitFor({ timeout: 5000 })
  await seek(0)
  await inputs.first().waitFor({ timeout: 5000 })
  await a.click('#play')
  await a.waitForFunction(() => window.sounds.some(([loop]) => loop), null, { timeout: 5000 })
  assert.deepEqual(errors, [])
  console.log('团灭重试回放通过')
}
