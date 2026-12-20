import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { launchGameBrowser } from './browser.js'
import { preview } from '../online/preview.js'

const dir = await mkdtemp(join(tmpdir(), 'campus-feedback-'))
const file = join(dir, 'feedback.sqlite')
const browser = await launchGameBrowser()
try {
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [740, 360],
  ]) {
    const app = await preview(0, undefined, file)
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 800 })
    try {
      page.setDefaultTimeout(10000)
      await page.goto(app.origin)
      const open = page.locator('#feedbackBtn')
      await open.waitFor()
      const above = await page.locator('#bulletinBtn').boundingBox()
      const rect = await open.boundingBox()
      assert.ok(rect.y > above.y + above.height && rect.y + rect.height < height)
      await open.click()
      const panel = page.locator('#feedbackPanel')
      assert.ok(await panel.evaluate((d) => d.scrollWidth <= d.clientWidth))
      const input = panel.locator('textarea')
      const send = panel.locator('#feedbackSend')
      await input.fill('  ')
      assert.ok(await send.isDisabled())
      await input.fill('地图建议')
      await input.pressSequentially(' wjm')
      if (width === 1280) {
        // Lose the acknowledgement after the write, then retry.
        await page.route(
          '**/api/feedback',
          async (route) => {
            await route.fetch()
            await route.abort()
          },
          { times: 1 },
        )
        await send.click()
        await panel.getByText(/内容已保留/).waitFor()
        assert.equal(await input.inputValue(), '地图建议 wjm')
      }
      await send.click()
      await panel.getByText(/反馈已保存/).waitFor()
      assert.equal(await input.inputValue(), '')
      await panel.getByRole('button', { name: '关闭反馈栏' }).click()
      console.log(width, '反馈成功')
    } finally {
      await page.close()
      await app.close()
    }
  }
  const sql = new DatabaseSync(file, { readOnly: true })
  try {
    const rows = sql.prepare('SELECT message FROM feedback').all()
    assert.deepEqual(
      rows.map((row) => row.message),
      Array(3).fill('地图建议 wjm'),
    )
  } finally {
    sql.close()
  }
} finally {
  await browser.close()
  await rm(dir, { recursive: true, force: true })
}
