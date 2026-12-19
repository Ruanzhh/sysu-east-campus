import assert from 'node:assert/strict'
import { withFriends } from './friends.js'
import { waitPacket } from './roomTraffic.js'
import { layout, point, route, itinerary, landing, lastFloor, locations } from '../src/shift/layout.js'
import { pump } from '../src/shift/rules.js'
import { tour } from './shiftRoute.js'
import { prepareVoice, probe } from './shiftVoice.js'

// A slower integration check that follows the public room snapshot at
// normal speed. Observe each client's own position, then drive keyboard
// controls. No position overrides, state injection or real audio devices.

const prepare = async (page) => {
  await prepareVoice(page)
  await page.addInitScript(() => {
    const send = WebSocket.prototype.send
    WebSocket.prototype.send = function (raw) {
      if (typeof raw === 'string') {
        const frame = JSON.parse(raw)
        const p = frame[0] === 'move' ? frame[1] : frame[1]?.pose
        if (p) window.walkPose = p.slice(0, 6)
      }
      return send.apply(this, arguments)
    }
    const deliver = RTCDataChannel.prototype.send
    RTCDataChannel.prototype.send = function (raw) {
      if (typeof raw === 'string') {
        const b = JSON.parse(raw)
        if (b[0] === 'move' && b[4]?.length) window.walkPose = b[4].slice(0, 6)
      }
      return deliver.apply(this, arguments)
    }
    const $ = (id) => document.getElementById(id)
    window.follow = async ({ targets, run, level }) =>
      new Promise((resolve, reject) => {
        const keys = new Set()
        const tap = (code, on) =>
          document.body.dispatchEvent(
            new KeyboardEvent(on ? 'keydown' : 'keyup', { code, cancelable: true, bubbles: true }),
          )
        const steer = (next) => {
          for (const k of keys)
            if (!next.includes(k)) {
              tap(k, false)
              keys.delete(k)
            }
          for (const k of next)
            if (!keys.has(k)) {
              tap(k, true)
              keys.add(k)
            }
        }
        let moved = performance.now(),
          lastCare = 0
        function frame() {
          const now = performance.now(),
            p = window.walkPose
          if (now - moved > 7900 || $('nightEnding')?.open) {
            steer([])
            return reject(
              new Error(
                '行走停滞 ' +
                  JSON.stringify([
                    p,
                    targets[0],
                    $('shiftStage').textContent,
                    $('shiftWarning').textContent,
                    $('shiftHint').textContent,
                  ]),
              ),
            )
          }
          if (p?.[5] === level + 1) {
            const [x, z] = p
            while (
              targets.length &&
              Math.abs(targets[0].x - x) < 0.57 &&
              Math.abs(targets[0].z - z) < 0.57
            ) {
              targets.shift()
              moved = now
            }
            if (!targets.length) {
              steer([])
              return resolve([x, z])
            }
            const d = targets[0],
              next = []
            if (Math.abs(d.x - x) > 0.45) next.push(d.x > x ? 'KeyD' : 'KeyA')
            if (Math.abs(d.z - z) > 0.45) next.push(d.z > z ? 'KeyS' : 'KeyW')
            if (run) next.push('ShiftLeft')
            steer(next)
            if (!run && now - lastCare > 1900) {
              const hp = Number($('sVal0').textContent)
              if (hp < 78 && hp > 0) {
                tap('Digit1', true)
                tap('Digit1', false)
                lastCare = now
              } else if (
                !$('shiftWarning').hidden &&
                ['threat', 'eye'].includes($('shiftWarning').dataset.signal)
              ) {
                tap('KeyC', true)
                tap('KeyC', false)
                lastCare = now
              }
            }
          }
          requestAnimationFrame(frame)
        }
        frame()
      })
  })
}
const see = (p, level) =>
  p.locator('#shiftStage').filter({ hasText: locations[level].title }).waitFor({ timeout: 14000 })
await withFriends(
  'Shift',
  async ({ host, guest, wait, photo }) => {
    await host.keyboard.press('n')
    await host.selectOption('#shiftDifficulty', '0')
    await host.locator('#joinNight').click()
    await wait(guest, (_, owner) => owner.shiftReady)
    await guest.keyboard.press('j')
    await guest.locator('#joinNight').tap()
    await wait(host, (a, b) => a.shiftReady && b.shiftReady)
    await host.locator('#startNight').click()
    await see(host, 0)
    await see(guest, 0)
    const snapshot = await waitPacket(host, (r) => r.match?.night?.shift)
    const round = snapshot.match.round
    const party = [host, guest],
      both = (fn) => Promise.all(party.map(fn))
    const bothKeys = (key) => both((p) => p.keyboard.press(key))
    const monitor = async (label) => {
      const state = await waitPacket(host, (r) => r.match?.night?.shift)
      if (state.players.some((p) => p.down)) throw Error('倒地 ' + label)
      const hp = await both((p) => p.locator('#sVal0').textContent())
      console.log(
        label,
        Math.round(state.match.night.at) + ' 秒',
        hp,
        '线索标记',
        state.match.night.archive,
      )
      return state.match.night
    }
    for (const level of itinerary) {
      const m = layout(round, level)
      await both((p) => see(p, level))
      await wait(host, (a, b) => a.pose[5] === level + 1 && b.pose[5] === level + 1)
      await photo(guest, 'party-stage' + level)
      if (m.tasks) {
        await bothKeys('r')
        await waitPacket(
          host,
          (r) => r?.match?.night?.people[0]?.taken && r.match.night.people[1]?.taken,
        )
        if (level !== 1) {
          await host.keyboard.press('f')
          await waitPacket(host, (r) => r?.match?.night?.people[0]?.lamp)
        }
      }
      if (level === landing) {
        // Walk to the opposite ends of the quiet corridor during a single
        // press. Losing the last listener must end capture, even on return.
        const nearby = (n) =>
          both((p) =>
            p
              .locator('#shiftSay')
              .filter({ hasText: n + ' 人' })
              .waitFor({ timeout: 8000 }),
          )
        const walkTo = (p, target) =>
          p.evaluate((arg) => window.follow(arg), { targets: [target], run: false, level })
        await both(async (p) => {
          await p.locator('#shiftVoice').click()
          await p.locator('#shiftConsent').click()
        })
        await nearby(1)
        await both((p) =>
          waitPacket(p, (r) => {
            const s = r.match?.night
            return s?.level === level && [0, 1].every((i) => s.people[i].voice > s.at)
          }),
        )
        await host.keyboard.down('t')
        await host.locator('#shiftSay').filter({ hasText: '正在讲话' }).waitFor({ timeout: 6500 })
        await guest.waitForFunction(() => window.voiceProbe.played >= 3, null, { timeout: 7500 })
        const positions = await both((p, i) => walkTo(p, { x: m.nodes[i].x, z: m.nodes[i].z }))
        assert.ok(Math.abs(positions[0][1] - positions[1][1]) > 18)
        await nearby(0)
        const outside = await probe(host)
        assert.equal(outside.stops, 1)
        await both((p) => walkTo(p, point(m, m.start)))
        await nearby(1)
        const back = await probe(host)
        assert.equal(back.requests, 1)
        assert.equal(back.sent, outside.sent)
        await host.keyboard.up('t')
        await both((p) => p.locator('#shiftVoice').click())
        console.log('错层 · 走出近讲范围自动停麦，未松键折返也不会重新采集')
      }
      let current = m.start
      for (const n of tour(round, m)) {
        const targets = route(m, current, n.i).map((i) => point(m, i))
        await both((p) =>
          p.evaluate((arg) => window.follow(arg), { targets, run: level === lastFloor, level }),
        )
        await host.waitForTimeout(300)
        const player = n.index % 2 === 1 ? guest : host
        const action = await player.locator('#shiftUse').textContent()
        const state = await monitor(locations[level].title + ' · ' + n.type + ' ' + action)
        const ready = () =>
          waitPacket(
            host,
            (r) => r?.match?.night?.level !== level || r?.match?.night?.done !== state.done,
          )
        if (n.type === 'gate') {
          const button = level === lastFloor ? '登上末班车' : level === 2 ? '输入档案尾号' : '进入电梯'
          await both((p) =>
            p.locator('#shiftUse').filter({ hasText: button }).waitFor({ timeout: 4500 }),
          )
          if (level === 2) {
            await guest.keyboard.press('r')
            await guest.locator('#sOrder').waitFor({ timeout: 3500 })
          }
          await host.keyboard.press('r')
          if (level === 2) {
            await host.locator('#sOrder').waitFor()
            for (const d of m.code) await host.keyboard.press(d)
            await host.keyboard.press('Enter')
          }
          if (level === lastFloor) {
            await host.locator('#nightEnding').waitFor({ timeout: 6000 })
            await photo(host, 'party-first')
          } else {
            await waitPacket(host, (r) => r?.match?.night?.people[0]?.waiting)
            if (level === 2) {
              await guest.locator('#sOrder').waitFor({ state: 'hidden', timeout: 3800 })
              await guest.locator('#shiftUse').filter({ hasText: '进入电梯' }).waitFor({ timeout: 3800 })
              console.log('另一端的门锁面板已自动收起并出现进梯提示')
            }
            await photo(host, 'party-wait' + level)
          }
          const before = await waitPacket(guest, (r) => r.match?.night?.level === level)
          const old = before.match.night.people[1].ack
          await guest.keyboard.press('r')
          const verify = await waitPacket(
            guest,
            (r) =>
              r.match?.night?.level !== level || r.match?.night?.people[1]?.ack > old || !r.match?.round,
          )
          const bag = verify.match?.night?.people[1]
          assert.ok(!verify.match.round || verify.match.night.level !== level, bag?.note)
          if (level === lastFloor) {
            await both((p) =>
              p.locator('#nightEnding p').filter({ hasText: '已撤离 2 人' }).waitFor({ timeout: 9000 }),
            )
            await guest.waitForTimeout(3000)
            await photo(guest, 'party-end')
            assert.match(await host.locator('#nightEnding h2').textContent(), /多出的一张票/)
            await both((p) => p.locator('#nightEnding [data-place="campus"]').click())
            await both((p) => p.locator('#shift').waitFor({ state: 'hidden' }))
          }
          break
        } else if (n.type === 'seam') {
          await bothKeys('r')
          const target = point(m, n.other)
          await wait(host, (a, b) =>
            [a, b].every((p) => Math.hypot(p.pose[0] - target.x, p.pose[1] - target.z) < 0.8),
          )
        } else {
          await player.keyboard.press('r')
          if (n.type === 'valve') {
            await player.locator('#shiftDial').waitFor({ timeout: 5300 })
            let digits = ''
            for (let j = 0; j < 3; j++) while (pump(round, n.index, digits)[j]) digits += j
            for (const k of digits) await player.keyboard.press(String(+k + 1))
          }
          await ready()
          if (n.type === 'choice' && !state.done) {
            // A passage resets both positions and clears held keys. Wait for
            // both clients to acknowledge it before walking in the new hall.
            const start = point(m, m.start)
            await both((p) =>
              waitPacket(
                p,
                (r) =>
                  r.match?.night?.lap > state.lap &&
                  r.players.every((a) => Math.hypot(a.pose[0] - start.x, a.pose[1] - start.z) < 1),
              ),
            )
          }
        }
        current = n.type === 'choice' ? m.start : (n.other ?? n.i)
      }
    }
    console.log('错层 · 双端实时步行，合作取证、机关、同乘与分别撤离通过')
  },
  { prepare },
)
