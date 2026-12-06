import test from 'node:test'
import assert from 'node:assert/strict'
import * as labs from '../src/labs.js'

const open = () => { const v = labs.start(1, 'somchai', 'B9-L01'); return v.sessionId ?? v.id ?? v.sid }
test('B9-L01 solves end-to-end; decoys are not the attacker', () => {
  const sid = open(); const out = (l) => labs.run(1, sid, l).out
  const F = 'cloud-audit.log'
  assert.match(out(`head -n 3 ${F}`), /\|/)
  assert.match(out(`awk -F'|' '{print $2}' ${F} | sort | uniq -c | sort -rn | head -n 1`), /sec-audit/)
  assert.match(out(`grep dev-tom ${F} | awk -F'|' '{print $4}' | sort | uniq -c`), /198\.51\.100\.77/)
  assert.match(out(`grep 198.51.100.77 ${F} | head -n 1`), /04:12:09/)
  const denied = out(`grep 198.51.100.77 ${F} | grep dev-tom | grep -c AccessDenied`).trim()
  assert.match(out(`grep CreateUser ${F}`), /backup-svc2/)
  assert.match(out(`grep -i logging ${F}`), /StopLogging/)
  assert.equal(out(`grep -c p3.8xlarge ${F}`).trim(), '40')
  assert.equal(out(`grep p3.8xlarge ${F} | awk -F'|' '{print $7}' | sort -u | wc -l`).trim(), '4')
  for (const [q, a] of [['q1', 'role/sec-audit'], ['q2', '198.51.100.77'], ['q3', '04:12:09'], ['q4', denied], ['q5', 'backup-svc2'], ['q6', 'StopLogging'], ['q7', '40'], ['q8', '4'], ['q9', 'db-dump-2026-12-04.sql.gz'], ['q10', 'ไม่ใช่']]) labs.answer(1, sid, q, a)
  out(`echo '{"Statement":[{"Effect":"Allow","Action":["ec2:RunInstances"],"Resource":"arn:aws:ec2:ap-southeast-1:*:instance/*"}]}' > iam/ci-policy.json`)
  for (const l of ['1 deactivate AKIAJ5EXAMPLEKEYTOM', '2 delete user backup-svc2', '3 terminate p3.8xlarge in 4 regions', '4 StartLogging main-trail']) out(`echo "${l}" >> actions.txt`)
  const v = labs.peek(1, sid)
  assert.deepEqual(v.goals.filter((x) => !x.done).map((x) => x.id), [])
})
test('B9-L01 original wildcard policy fails t1/t2; sec-audit is not the attacker', () => {
  const sid = open(); labs.answer(1, sid, 'q2', '203.0.113.10')
  const g = labs.peek(1, sid).goals
  for (const id of ['t1', 't2', 'q2']) assert.equal(g.find((x) => x.id === id).done, false, id)
})
