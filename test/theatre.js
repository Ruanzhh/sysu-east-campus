// Two independent browsers, a fresh invitation and the real SQLite adapter.
// No scenario globals, player pose injection, or access to a hosted room.
import { launchGameBrowser } from './browser.js'
import assert from 'node:assert/strict'
import { preview } from '../online/preview.js'
const server = await preview()
const browser = await launchGameBrowser()
const errors = []
async function visit(url, mobile) {
  const p = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 975, height: 623 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 100)))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 95))
  })
  await p.goto(url, { waitUntil: 'domcontentloaded' })
  return p
}
async function press(p, keys) {
  await p.evaluate((keys) => {
    for (const k of keys.split(' ')) {
      const targets = [...document.querySelectorAll('[data-act="' + k + '"]')].filter(
        (b) => b.getClientRects().length && !b.disabled,
      )
      const el = targets.find((b) => b.closest('.act-bottom')) || targets[0]
      if (!el) {
        if (k === 'skip') continue
        throw Error('缺少操作 ' + k + ' / ' + document.querySelector('#seventh').innerText.slice(-146))
      }
      el.click()
    }
  }, keys)
}
const ready = (p, label) => p.locator('.act-bottom').filter({ hasText: label }).waitFor()
const begin = async (p) => {
  await p.bringToFront()
  if (await p.locator('#unpause').isVisible()) await p.click('#unpause')
  if (p === b) {
    assert.equal(await p.isVisible('#gameIntro'), false)
    assert.equal(await p.isVisible('#nightTicket'), false)
    await p.keyboard.press('h')
    assert.equal(await p.isVisible('.act-ticket'), false)
    await p.click('#introBtn')
    await p.click('[data-group="解谜"]')
    await p.click('[data-go="seventh"]')
  } else {
    await p.click('#mapBtn')
    await p.click('[data-venue="三楼礼堂"]')
  }
  await p.click('#nightTicket')
  const back = await p.locator('.act-ticket.reverse').count()
  await press(p, (back ? '' : 'flip ') + 'enter')
}
const verifyTicket =
  'use-gate skip more more more more more rotate rotate stamp-月 stamp-伞 stamp-铃 verify'
const readSave = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('east_seventh_v1')))
let a, b
try {
  // Give the host an actual solo run first. A fresh room must still start
  // from an unmarked ticket, and leaving must recover the existing run.
  a = await visit(server.origin + '/#view=第七排', false)
  await a.waitForSelector('#nightTicket')
  await a.keyboard.press('r')
  await a.locator('.act-ticket').waitFor()
  await press(a, 'flip enter ' + verifyTicket + ' menu leave')
  assert.equal((await readSave(a)).done, 1)
  await a.reload()
  await a.click('#nightTicket')
  await a.locator('.act-ticket.reverse').waitFor()
  await press(a, 'leave')
  await a.click('#onlineBtn')
  await a.click('#createRoom')
  await a.locator('#onlineLabel').filter({ hasText: '同游 1 人' }).waitFor()
  const invite = await a.inputValue('#invite')
  await a.click('#backToGame')
  b = await visit(invite, true)
  await b.locator('#onlineLabel').filter({ hasText: '同游 2 人' }).waitFor()
  await begin(a)
  await begin(b)
  await Promise.all([ready(a, '去舞台右侧验票'), ready(b, '去舞台右侧验票')])
  await press(
    a,
    verifyTicket +
      ' cross skip use-desk skip spot-line nextLine nextLine nextLine nextLine hang spot-bird spot-lamp toDesk back',
  )
  await ready(a, '追光机')
  // Progress is shared but locations are personal. The second player was
  // already in the hall during the unlock, and must cross the door.
  await ready(b, '回排演室')
  await press(b, 'cross skip')
  await ready(b, '开盘机')
  console.log('组队入场和分机桌进度同步')
  await press(a, 'use-lens skip mirror-0 mirror-2 mirror-3 mirror-6 develop flipFilm keepPhoto')
  await press(b, 'use-tape skip cut-2 addCut cut-4 addCut cut-0 addCut cut-3 addCut splice back')
  await Promise.all([ready(a, '留夜灯'), ready(b, '留夜灯')])
  // A received milestone must also display the event, not just update its flag.
  await a.locator('.act-msg').filter({ hasText: '同伴接好了录音' }).waitFor({ timeout: 7000 })
  console.log('光、声两路分头完成，双方都获得道具')
  await press(
    a,
    'use-shade skip item-glass leftSocket item-spool rightSocket prevPole-0 prevPole-0 nextPole-1 nextPole-1 prevPole-2 prevPole-2 perform lookBack skip',
  )
  await ready(b, '第七排')
  await press(
    b,
    'use-seats skip tag-舟 tag-铃 tag-月 tag-鸟 tag-伞 seat back cross skip use-desk skip item-key spot-box page-1 page-2 page-3 closeBox',
  )
  await ready(a, '排演室')
  await press(a, 'cross skip')
  await ready(a, '音控台')
  await press(
    a,
    'use-mix skip later later later line-1 toStage skip standby waitCue push waitCue curtain',
  )
  await Promise.all([a, b].map((p) => p.locator('.act-ending').waitFor()))
  for (const p of [a, b]) {
    await press(p, 'nextEnd nextEnd nextEnd nextEnd base')
    await ready(p, '沙发')
    await press(p, 'menu leave')
    const saved = await readSave(p)
    assert.equal(saved.done, p === a ? 1 : 0, '组队进度不能覆盖个人剧本')
    assert.equal(saved.unlocked, true)
  }
  await a.bringToFront()
  if (await a.locator('#unpause').isVisible()) await a.click('#unpause')
  await a.click('#onlineBtn')
  await a.click('#leaveRoom')
  await begin(a)
  await ready(a, '看分机桌')
  await press(a, 'menu returnBase')
  await ready(a, '沙发')
  await press(a, 'menu leave')
  assert.equal((await readSave(a)).done, 1)
  assert.deepEqual(errors, [])
  console.log('交换道具、跨场解锁、谢幕传递、双人排练室和个人存档隔离通过')
} finally {
  if (errors.length) console.error(errors.slice(0, 5))
  await browser.close()
  await server.close()
}
