import test from 'node:test'
import assert from 'node:assert/strict'
import * as labs from '../src/labs.js'

test('A4-L01 upgraded: busiest IP is Googlebot, not the attacker', () => {
  const sid = labs.start(51, 'mali', 'A4-L01').sessionId
  assert.equal(labs.answer(51, sid, 'q2', '198.51.100.7').ok, false)
  assert.equal(labs.answer(51, sid, 'q6', '192.0.2.200').ok, false)
  assert.equal(labs.answer(51, sid, 'q7', 'ใช่').ok, false)
})
test('A5-L01 upgraded: noisiest failing IP is the internal scanner', () => {
  const sid = labs.start(52, 'mali', 'A5-L01').sessionId
  assert.equal(labs.answer(52, sid, 'q3', '10.0.0.70').ok, false)
  assert.equal(labs.answer(52, sid, 'q8', 'ใช่').ok, false)
  assert.equal(labs.answer(52, sid, 'q6', 'newhire07').ok, false)
})
test('A2-L01 upgraded: clamscan is a decoy, not to be killed', () => {
  const sid = labs.start(53, 'mali', 'A2-L01').sessionId
  assert.equal(labs.answer(53, sid, 'q5', 'ฆ่า').ok, false)
})
test('A3-L01 upgraded: unattended-upgrade connections are not a backdoor', () => {
  const sid = labs.start(54, 'mali', 'A3-L01').sessionId
  assert.equal(labs.answer(54, sid, 'q8', 'ใช่').ok, false)
})
