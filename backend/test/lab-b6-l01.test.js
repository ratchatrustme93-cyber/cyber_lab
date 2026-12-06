import test from 'node:test'
import assert from 'node:assert/strict'
import * as labs from '../src/labs.js'

const open = () => { const v = labs.start(1, 'somchai', 'B6-L01'); return v.sessionId ?? v.id ?? v.sid }
test('B6-L01 solves end-to-end; naive top-fail IP is the decoy', () => {
  const sid = open(); const out = (l) => labs.run(1, sid, l).out
  out('head -n 5 auth.log')
  const nf = out('grep -c FAIL auth.log').trim()
  const agg = out(`grep FAIL auth.log | awk -F'|' '{c[$2]++} END{for(k in c) print c[k],k}' | sort -rn | head -n 4`)
  assert.match(agg.split('\n')[0], /10\.0\.0\.60/)
  assert.match(out('grep admin auth.log | grep OK'), /198\.51\.100\.50/)
  const hr = out(`grep FAIL auth.log | awk -F'|' '{h=substr($1,1,2); c[$2" "h]++} END{for(k in c) print c[k],k}' | sort -rn | head -n 3`)
  assert.match(hr, /120 198\.51\.100\.50 03/)
  assert.match(out('grep deploy auth.log | grep OK'), /203\.0\.113\.60/)
  assert.equal(out('grep 192.0.2.10 auth.log | grep OK | wc -l').trim(), '40')
  for (const [q, a] of [['q1', nf], ['q2', '3'], ['q3', '10.0.0.60'], ['q4', '198.51.100.50'], ['q5', '120'], ['q6', '203.0.113.60'], ['q7', 'ไม่ได้'], ['q8', '40'], ['q9', 'ใช่']]) labs.answer(1, sid, q, a)
  out('echo "198.51.100.50 203.0.113.60" > alert-ips.txt')
  out('echo "10.0.0.60 service misconfig" >> tune-out.txt'); out('echo "192.0.2.10 NAT" >> tune-out.txt'); out('echo "10.0.0.70 scanner" >> tune-out.txt')
  assert.deepEqual(labs.peek(1, sid).goals.filter((x) => !x.done).map((x) => x.id), [])
})
test('B6-L01 alerting on the noisiest IP alone fails t1', () => {
  const sid = open(); labs.run(1, sid, 'echo "10.0.0.60" > alert-ips.txt'); labs.answer(1, sid, 'q6', '10.0.0.60')
  const g = labs.peek(1, sid).goals
  for (const id of ['t1', 'q6']) assert.equal(g.find((x) => x.id === id).done, false, id)
})
