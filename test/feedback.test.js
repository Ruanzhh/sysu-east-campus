import { test } from 'node:test'
import assert from 'node:assert/strict'
import { memoryDB } from '../online/preview.js'
import { gameApp } from '../online/app.js'

test('反馈 · 匿名免入房、重试去重、中文长度与访问限制', async (t) => {
  const DB = await memoryDB()
  t.after(() => DB.close())
  const app = gameApp('')
  const origin = 'https://campus.test'
  const url = origin + '/api/feedback'
  const item = { id: crypto.randomUUID(), category: '建议', nickname: '', message: '建'.repeat(1000) }
  const post = (fields, src = origin) =>
    app.fetch(
      new Request(url, {
        method: 'POST',
        headers: { Origin: src, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...item, ...fields }),
      }),
      { DB },
    )
  assert.equal((await app.fetch(new Request(url), { DB })).status, 405)
  assert.equal((await post({}, 'https://other.test')).status, 403)
  for (const fields of [
    { message: '  ' },
    { message: '字'.repeat(1001) },
    { category: 'bad' },
    { nickname: 'a'.repeat(21) },
    { message: 'x'.repeat(9000) },
    { id: null },
  ])
    assert.equal((await post(fields)).status, 400)
  for (let i = 0; i < 2; i++) assert.equal((await post({})).status, 200)
  assert.equal(
    (await post({ id: crypto.randomUUID(), category: '问题', nickname: ' 阿榕 ', message: "  '测试' " }))
      .status,
    200,
  )
  const { results } = await DB.prepare('SELECT * FROM feedback ORDER BY rowid').bind().all()
  assert.equal(results.length, 2)
  assert.equal(results[0].nickname, null)
  assert.equal(results[0].message, item.message)
  assert.ok(results[0].created_at > 0)
  assert.equal(results[1].nickname, '阿榕')
  assert.equal(results[1].message, "'测试'")
  for (let i = 0; i < 7; i++) await post({})
  assert.equal((await post({})).status, 429)
})
