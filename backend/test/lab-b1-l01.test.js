import test from 'node:test'
import assert from 'node:assert/strict'
import * as labs from '../src/labs.js'

const open = () => { const v = labs.start(1, 'somchai', 'B1-L01'); return v.sessionId ?? v.id ?? v.sid }
test('B1-L01 solves end-to-end', () => {
  const sid = open(); const out = (l) => labs.run(1, sid, l).out
  assert.equal(out('find /srv /opt /etc -type f -perm -002 | wc -l').trim(), '17')
  assert.equal(out('find /srv /opt /etc -type f -perm -002 | grep -v uploads | wc -l').trim(), '3')
  assert.match(out('cat /etc/cron.d/backup'), /backup\.sh/)
  for (const [q, a] of [['q1', '17'], ['q2', '3'], ['q3', '/opt/backup.sh'], ['q4', '/srv/app/config/db.env'], ['q5', 'ไม่ใช่']]) labs.answer(1, sid, q, a)
  for (const c of ['sudo chmod 750 /opt/backup.sh', 'sudo chmod 750 /srv/app/scripts/deploy.sh', 'sudo chmod 750 /srv/app/scripts/rotate.sh', 'sudo chmod 600 /srv/app/config/db.env', 'sudo chmod 600 /home/deploy/.ssh/id_rsa',
    "sudo sed 's/PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config > /tmp/s", 'sudo cp /tmp/s /etc/ssh/sshd_config', 'sudo systemctl stop telnetd', 'sudo systemctl disable telnetd']) out(c)
  for (const w of ['backup.sh', 'db.env', 'id_rsa', 'sshd_config', 'telnetd']) out(`echo "${w} finding" >> findings.txt`)
  const g = labs.peek(1, sid).goals
  assert.deepEqual(g.filter((x) => !x.done).map((x) => x.id), [])
})
test('B1-L01 over-fixing the intended uploads dir fails t8', () => {
  const sid = open(); labs.run(1, sid, 'sudo chmod 755 /srv/app/uploads')
  assert.equal(labs.peek(1, sid).goals.find((x) => x.id === 't8').done, false)
})
