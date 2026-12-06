import test from 'node:test'
import assert from 'node:assert/strict'
import * as labs from '../src/labs.js'

test('B7-L01 solves end-to-end with the intended commands', () => {
  const v = labs.start(1, 'somchai', 'B7-L01'); const sid = v.sessionId ?? v.id ?? v.sid
  const out = (l) => labs.run(1, sid, l).out
  const F = 'evidence/dc01-security.csv'
  assert.match(out(`head -n 5 ${F}`), /EventID/)
  const nfail = out(`awk -F, '$2==4625' ${F} | wc -l`).trim()
  assert.match(out(`awk -F, '$2==4625 {print $4}' ${F} | sort | uniq -c | sort -rn | head -n 3`), /10\.0\.0\.77/)
  assert.equal(out(`awk -F, '$2==4625 && $4=="192.0.2.99" {print $3}' ${F} | sort -u | wc -l`).trim(), '28')
  assert.match(out(`awk -F, '$2==4624 && $4=="192.0.2.99"' ${F}`), /05:28:29,4624,hr-temp/)
  assert.equal(out(`grep "enc=0x17" ${F} | grep hr-temp | wc -l`).trim(), '30')
  assert.equal(out(`grep "enc=0x17" ${F} | grep hr-temp | awk -F, '{print $6}' | sort -u | wc -l`).trim(), '8')
  assert.match(out(`grep -- "-enc" ${F}`), /Parent=sqlservr\.exe/)
  assert.match(out(`awk -F, '$2==4728' ${F}`), /Domain Admins/)
  assert.match(out(`awk -F, '$2==1102' ${F}`), /06:31:40/)
  for (const [q, a] of [['q1', nfail], ['q2', '10.0.0.77'], ['q3', '192.0.2.99'], ['q4', '28'], ['q5', 'hr-temp'], ['q6', '05:28:29'], ['q7', '30'], ['q8', '8'], ['q9', 'svc-sql'], ['q10', 'sqlservr.exe'], ['q11', 'helpdesk2'], ['q12', 'Domain Admins'], ['q13', '06:31:40'], ['q14', 'ไม่ใช่'], ['q15', 'ไม่ใช่']]) labs.answer(1, sid, q, a)
  for (const t of ['05:28:29', '05:52:00', '06:20:14', '06:24:03', '06:24:20', '06:31:40']) out(`echo ${t} >> timeline.txt`)
  for (const i of ['192.0.2.99', 'hr-temp', 'svc-sql', 'helpdesk2']) out(`echo ${i} >> ioc.txt`)
  const view = labs.peek(1, sid)
  assert.deepEqual(view.goals.filter((x) => !x.done).map((x) => x.id), [])
  assert.ok(view.complete && view.debrief)
})
test('B7-L01 decoys: scanner/newhire answers are not the attacker', () => {
  const v = labs.start(1, 'somchai', 'B7-L01'); const sid = v.sessionId ?? v.id ?? v.sid
  labs.answer(1, sid, 'q3', '10.0.0.77'); labs.answer(1, sid, 'q14', 'ใช่')
  const g = labs.peek(1, sid).goals
  assert.equal(g.find((x) => x.id === 'q3').done, false)
  assert.equal(g.find((x) => x.id === 'q14').done, false)
})
