import test from 'node:test'
import assert from 'node:assert/strict'
import * as labs from '../src/labs.js'

const open = () => { const v = labs.start(1, 'somchai', 'B8-L01'); return v.sessionId ?? v.id ?? v.sid }
const LOG = '/var/log/nginx/access.log'
test('B8-L01 solves end-to-end and decoys are not the attacker', () => {
  const sid = open(); const out = (l) => labs.run(1, sid, l).out
  assert.match(out(`head -n 3 ${LOG}`), /HTTP\/1\.1/)
  assert.match(out(`awk '{print $1}' ${LOG} | sort | uniq -c | sort -rn | head -n 2`), /192\.0\.2\.200/)
  assert.match(out(`grep sqlmap ${LOG} | head -n 1`), /198\.51\.100\.23/)
  const n = out(`grep -c sqlmap ${LOG}`).trim(); assert.equal(n, '82')
  assert.equal(out(`grep sqlmap ${LOG} | awk '$9==200' | wc -l`).trim(), '62')
  assert.equal(out(`grep sqlmap ${LOG} | awk '{print $10}' | sort -n | tail -n 1`).trim(), '50847')
  assert.match(out(`grep sqlmap ${LOG} | grep concat | head -n 1`), /users/)
  assert.match(out(`grep sqlmap ${LOG} | head -n 1`), /03:12:05/)
  assert.match(out(`grep 203.0.113.9 ${LOG}`), / 404 /)
  for (const [q, a] of [['q1', '192.0.2.200'], ['q2', '198.51.100.23'], ['q3', n], ['q4', '62'], ['q5', '50847'], ['q6', 'users'], ['q7', '03:12:05'], ['q8', 'ไม่ใช่'], ['q9', 'ไม่ได้ผล']]) labs.answer(1, sid, q, a)
  // แพตช์
  out(`sed '/\\$sql =/d' /var/www/app/products.php | sed 's/\\$res = .*/$st = $db->prepare("SELECT id,name,price,description FROM products WHERE id = ?"); $st->execute([$id]);/' | sed 's/\\$res->fetch/$st->fetch/' > /tmp/p.php`)
  assert.match(out('cat /tmp/p.php'), /prepare/)
  out('sudo cp /tmp/p.php /var/www/app/products.php')
  out('sudo ufw enable'); out('sudo ufw deny from 198.51.100.23'); out('sudo chmod 640 /var/www/app/config.php')
  out('echo "198.51.100.23 sqlmap users" > /home/somchai/ioc.txt')
  const v = labs.peek(1, sid)
  assert.deepEqual(v.goals.filter((x) => !x.done).map((x) => x.id), [])
})
test('B8-L01 blocking Googlebot does not satisfy t3; unpatched file fails t1/t2', () => {
  const sid = open(); labs.run(1, sid, 'sudo ufw enable'); labs.run(1, sid, 'sudo ufw deny from 192.0.2.200')
  labs.answer(1, sid, 'q2', '192.0.2.200')
  const g = labs.peek(1, sid).goals
  for (const id of ['t1', 't2', 't3', 'q2']) assert.equal(g.find((x) => x.id === id).done, false, id)
})
