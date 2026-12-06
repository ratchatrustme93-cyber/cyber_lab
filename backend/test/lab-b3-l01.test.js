import test from 'node:test'
import assert from 'node:assert/strict'
import * as labs from '../src/labs.js'

const open = () => { const v = labs.start(1, 'somchai', 'B3-L01'); return v.sessionId ?? v.id ?? v.sid }
test('B3-L01 solves end-to-end; decoys rejected', () => {
  const sid = open(); const out = (l) => labs.run(1, sid, l).out
  assert.match(out('head -n 3 conn.log'), /\|/)
  const agg = out(`awk -F'|' '{b[$2]+=$6} END{for(k in b) print b[k],k}' conn.log | sort -rn | head -n 3`)
  assert.match(agg, /10\.20\.0\.40/)
  assert.match(out(`awk -F'|' '$4==8443 {print $3}' conn.log | sort | uniq -c`), /203\.0\.113\.200/)
  assert.match(out(`grep 203.0.113.200 conn.log | awk -F'|' '{print $2}' | sort | uniq -c`), /10\.20\.0\.23/)
  assert.match(out('grep 203.0.113.200 conn.log | head -n 1'), /09:41:12/)
  const n = out('grep -c 203.0.113.200 conn.log').trim()
  const big = out(`grep 203.0.113.200 conn.log | awk -F'|' '$6>1000000' | wc -l`).trim()
  assert.equal(big, '3')
  for (const [q, a] of [['q1', '10.20.0.40'], ['q2', '203.0.113.200'], ['q3', '10.20.0.23'], ['q4', '09:41:12'], ['q5', n], ['q6', big], ['q7', 'ไม่ใช่'], ['q8', 'ไม่ใช่']]) labs.answer(1, sid, q, a)
  out('sudo ufw enable'); out('sudo ufw deny out to 203.0.113.200'); out('sudo ufw deny out to 203.0.113.201')
  out('echo "203.0.113.200 10.20.0.23 8443" > ioc.txt')
  const g = labs.peek(1, sid).goals
  assert.deepEqual(g.filter((x) => !x.done).map((x) => x.id), [])
})
test('B3-L01 blocking inbound only or the wrong host fails', () => {
  const sid = open(); labs.run(1, sid, 'sudo ufw enable'); labs.run(1, sid, 'sudo ufw deny from 203.0.113.200'); labs.run(1, sid, 'sudo ufw deny out to 198.18.60.5')
  labs.answer(1, sid, 'q3', '10.20.0.41')
  const g = labs.peek(1, sid).goals
  for (const id of ['t1', 'q3']) assert.equal(g.find((x) => x.id === id).done, false, id)
})
