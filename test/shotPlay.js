import assert from 'node:assert/strict'
import { withFriends } from './friends.js'
import { control, waitPacket } from './roomTraffic.js'
import { supplies, kindAt } from '../src/supplies.js'

// Keep the fixture (fixed spawn, one pickup and a repeated delivery) local.
if (!process.env.CAMPUS_URL)
  await withFriends(
    'v',
    async ({ host, guest }) => {
      const a = await control(host),
        b = await control(guest)
      for (const p of [host, guest]) {
        const wire = await control(p)
        wire.receive = (reply) => {
          if (reply.match?.round) {
            reply.match.spawn = 3
            delete wire.receive
          }
        }
        await p.locator('#onlineBtn').click()
        await p.selectOption('#roomMode', 'battle')
        await p.locator('#joinMatch').click()
        if (p === guest) await p.locator('#backToGame').click()
      }
      await host.selectOption('#battleMode', 'classic')
      await host.locator('#startMatch').click()
      for (const p of [host, guest]) await p.locator('#matchHud').filter({ hasText: '存活 2' }).waitFor()
      const state = await waitPacket(guest, (r) => r.match?.round && r.players.every((u) => u.fight))
      const from = state.players.find((u) => u.id === state.self).pose
      const item = supplies.find((p) => kindAt(p.id, state.match.round) === 'sniper')
      a.send = (body) => {
        if (!body.match) return
        body.match.pick = item.id
        body.pose = [item.x, item.z, 0, 0, 0]
        delete a.send
      }
      await host.locator('#matchHud').filter({ hasText: '狙击枪' }).waitFor()
      const ahead = waitPacket(
        guest,
        (r) => r.pose && Math.hypot(r.pose[0] - from[0], r.pose[1] - from[1]) >= 6,
        ['command'],
      )
      await guest.keyboard.down('w')
      await ahead
      await guest.keyboard.up('w')
      const { pose: center } = await waitPacket(guest, (r) => r.pose?.[3] === 0, ['command'])
      // Turn the target sideways without moving out of the crosshair.
      const sideways = waitPacket(
        guest,
        (r) => r.pose && Math.abs(Math.sin(r.pose[2] - center[2])) > 0.87,
        ['command'],
      )
      await guest.keyboard.down('d')
      await sideways
      await guest.keyboard.up('d')
      await host.keyboard.down('z')
      await host.locator('#scope').waitFor()
      await host.locator('#names .nametag').waitFor()
      // Suppress both fallback copies until the hit and its confirmation arrive.
      // Only the accepted event can drive damage or display the hit marker.
      b.receive = (body) => {
        for (const p of body.players || []) if (p.host) p.strike = null
      }
      a.receive = (body) => {
        for (const p of body.players || []) if (!p.host && p.fight) delete p.fight.receipt
      }
      let replay, confirm
      // Hold only the shot. Simulate time spent committing it on the server
      // while the target actually runs across the original ray in the browser.
      b.combat = (event, repeat) => {
        if (!event.hit) return
        replay = repeat
        const began = performance.now()
        guest.keyboard.down('w').then(() => {
          setTimeout(() => {
            event.sent += Math.round(performance.now() - began)
            repeat()
          }, 270)
        })
        return false
      }
      a.combat = ({ ack }, repeat) => {
        if (ack) confirm = repeat
      }
      const shot = waitPacket(guest, (r) => r.hit?.gear === 'sniper', ['combat'])
      const ack = waitPacket(host, (r) => r.ack?.result === 'hit', ['combat'])
      const marker = host.waitForFunction(
        () => document.querySelector('#hitMark').getAnimations().length > 0,
      )
      const impact = waitPacket(guest, (r) => r.fight?.receipt, ['command'])
      await host.mouse.click(440, 274)
      const [event, reply, { pose: after }] = await Promise.all([shot, ack, impact, marker])
      await guest.keyboard.up('w')
      const offset = Math.abs(
        (after[0] - center[0]) * Math.cos(event.hit.aim[0]) -
          (after[1] - center[1]) * Math.sin(event.hit.aim[0]),
      )
      console.log('开火到送达期间横移', offset.toFixed(2), '米')
      assert.ok(offset > 0.62)
      assert.equal(event.round, state.match.round)
      assert.equal(reply.ack.at, event.hit.at)
      assert.equal(reply.ack.to, event.from)
      assert.equal(reply.ack.loss, 65)
      assert.equal(await host.locator('#shotDamage').textContent(), '65')
      assert.ok(event.hit.age >= 0 && event.hit.age <= 240)
      delete a.receive
      delete b.receive
      const hp = await waitPacket(guest, (r) => r.match?.health === 85)
      assert.equal(hp.match.wounds, 65)
      console.log('开镜实射，独立推送命中与回执，准星显示确认，生命值 150 → 85')
      await guest.waitForTimeout(1100)
      replay()
      confirm()
      for (let i = 0; i < 2; i++) {
        const r = await waitPacket(guest, (r) => r.match?.round)
        assert.equal(r.match.wounds, 65)
        assert.equal(r.match.health, 85)
      }
      assert.equal(await host.locator('#hitMark').evaluate((el) => el.getAnimations().length), 0)
      await host.keyboard.up('z')
      console.log('延迟快照与重复推送没有二次伤害或重复提示')
    },
    { intercept: true },
  )
