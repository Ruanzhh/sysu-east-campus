import { withFriends } from './friends.js'
import assert from 'node:assert/strict'
await withFriends('v', async ({ host, guest }) => {
  const observer = await host.context().browser().newPage()
  const errors = []
  observer.on('pageerror', (e) => errors.push(e.message))
  try {
    for (const p of [host, guest]) {
      await p.click('#mapBtn')
      await p.click('#sportMap [data-sport=football]')
      await p.locator('#courtGate').waitFor()
      await p.click('#onlineBtn')
    }
    await host.getByRole('button', { name: /报名蓝队/ }).click()
    await guest.getByRole('button', { name: /报名红队/ }).click()
    await host.getByRole('button', { name: '开始比赛', exact: true }).click()
    for (const p of [host, guest]) await p.locator('#clubMatch').waitFor()
    console.log('两端选队开赛成功')
    await observer.goto(host.url())
    await observer.locator('#onlineLabel').filter({ hasText: '同游 3 人' }).waitFor()
    await observer.click('#onlineBtn')
    await observer.getByRole('button', { name: /观战 · 足球/ }).click()
    await observer.locator('#clubMatch').waitFor()
    await observer.click('#sportMenu')
    await observer.click('#sportQuit')
    assert.ok(await host.isVisible('#clubMatch'))
    assert.deepEqual(errors, [])
    console.log('中途入房观战和退出通过')
    await host.click('#sportMenu')
    await host.click('#sportQuit')
  } finally {
    await observer.close()
  }
})
