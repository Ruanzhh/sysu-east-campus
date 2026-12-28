import test from 'node:test'
import assert from 'node:assert/strict'
import { warnings } from '../src/absence/warnings.js'

test('怪物出场立即给两行提示，伪人现形前与最终追逐不提示', () => {
  const alerts = warnings()
  for (const kind of [0,1,2,3]) {
    const m = {kind, teachUntil:4, disguise:kind === 3 ? 0 : null}
    if (kind === 3) assert.equal(alerts.frame([m],0,2), undefined)
    m.disguise = null
    const text = alerts.frame([m],0,2)
    assert.match(text,/^“.+”\n“.+”$/)
    assert.doesNotMatch(text,/查寝人|回头客|模仿者|晚归者|\d/)
    assert.equal(alerts.frame([m],1,2),text)
    assert.equal(alerts.frame([m],1,4),undefined)
    assert.equal(alerts.frame([m],4,2),undefined)
  }
})

test('相机只提示一次，保留第二行动作，紧急警告优先', () => {
  const alerts = warnings(), m = {kind:2,teachUntil:4,inspection:'warning'}
  const initial = alerts.frame([m],0,2,true)
  assert.equal(alerts.frame([m],1.49,2,true),initial)
  const camera = alerts.frame([m],1.5,2,true)
  assert.match(camera,/相机/)
  assert.equal(camera.split('\n')[1],initial.split('\n')[1])
  m.inspection='chase'
  assert.match(alerts.frame([m],5,2,true,false,true),/过来了/)
  const next = {kind:1, teachUntil:10}
  alerts.frame([next],6,3,true)
  assert.doesNotMatch(alerts.frame([next],8,3,true),/相机/)
  next.sending = 1
  assert.equal(alerts.frame([next],8,3,true),undefined)
})
