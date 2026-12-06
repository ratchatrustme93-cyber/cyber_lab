import test from 'node:test'
import assert from 'node:assert/strict'
import * as labs from '../src/labs.js'

const open = () => { const v = labs.start(1, 'somchai', 'B2-L01'); return { sid: v.sessionId ?? v.id ?? v.sid, v } }
const sh = (sid, l) => labs.run(1, sid, l)

test('B2-L01 solves end-to-end with the intended commands', () => {
  const { sid, v } = open()
  assert.ok(sid, 'session id')
  const out = (l) => sh(sid, l).out
  assert.match(out('head -n 5 /var/log/auth.log'), /sshd|CRON/)
  const fails = out('grep -c "Failed password" /var/log/auth.log').trim()
  const top = out("grep \"Failed password\" /var/log/auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -rn | head -n 3")
  assert.match(top, /198\.51\.100\.9/)
  assert.equal(out('grep -c "Accepted password" /var/log/auth.log').trim(), '2')
  assert.match(out('grep "Accepted password" /var/log/auth.log'), /203\.0\.113\.77/)
  const n = out('grep "Failed password" /var/log/auth.log | grep 203.0.113.77 | wc -l').trim()
  assert.equal(n, '290')
  assert.match(out('grep 203.0.113.77 /var/log/auth.log | head -n 1'), /02:11:03/)
  assert.match(out('grep useradd /var/log/auth.log'), /sysupdate/)
  assert.match(out("awk -F: '$3==0 {print $1}' /etc/passwd"), /sysupdate/)
  assert.match(out('ls /etc/cron.d'), /sysupdate/)
  assert.match(out('cat /etc/cron.d/sysupdate'), /\.sysupd/)
  // เฉลยต้องตรงกับตัวเลขที่ได้จริง
  const g = (id) => labs.loadLab('B2-L01').goals.find((x) => x.id === id).check.accept
  assert.deepEqual(g('q1'), [fails])
  // กักกัน
  out('sudo ufw enable'); out('sudo ufw deny from 203.0.113.77')
  out('sudo kill 7421'); out('sudo rm /etc/cron.d/sysupdate'); out('sudo rm /usr/local/bin/.sysupd')
  out("sudo sed '/sys@update/d' /home/deploy/.ssh/authorized_keys > /tmp/k"); out('sudo cp /tmp/k /home/deploy/.ssh/authorized_keys')
  for (const [q, a] of [['q1', fails], ['q2', '198.51.100.9'], ['q3', '203.0.113.77'], ['q4', '02:41:07'], ['q5', '290'], ['q6', '02:11:03'], ['q7', 'sysupdate'], ['q8', 'sysupdate'], ['q9', '/etc/cron.d/sysupdate'], ['q10', 'ไม่ใช่']]) labs.answer(1, sid, q, a)
  const view = labs.peek(1, sid)
  const notDone = view.goals.filter((x) => !x.done).map((x) => x.id)
  assert.deepEqual(notDone, [])
  assert.ok(view.complete && view.debrief)
})
test('B2-L01 wrong answers rejected; blocking an internal IP does not complete t1', () => {
  const { sid } = open()
  labs.answer(1, sid, 'q2', '203.0.113.77') // ผิด: ตัวที่เข้าได้ ไม่ใช่ตัวที่ล้มเหลวมากสุด
  assert.equal(labs.peek(1, sid).goals.find((x) => x.id === 'q2').done, false)
  sh(sid, 'sudo ufw enable'); sh(sid, 'sudo ufw deny from 10.0.0.12')
  const t1 = labs.peek(1, sid).goals.find((x) => x.id === 't1')
  assert.equal(t1.done, false)
})
