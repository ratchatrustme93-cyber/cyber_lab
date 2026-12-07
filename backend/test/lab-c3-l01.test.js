import test from 'node:test'
import assert from 'node:assert/strict'
import * as labs from '../src/labs.js'

const open = () => { const v = labs.start(1, 'somchai', 'C3-L01'); return v.sessionId ?? v.id ?? v.sid }
test('C3-L01 solves end-to-end', () => {
  const sid = open(); const out = (l) => labs.run(1, sid, l).out
  const total = out('find / -type f -perm -4000 2>/dev/null | wc -l').trim()
  assert.equal(total, '13')
  assert.match(out('find / -type f -perm -4000'), /backup-tool/)
  assert.match(out('sudo cat /etc/sudoers.d/90-webapp'), /vim/)
  for (const [q, a] of [['q1', total], ['q2', '/usr/local/bin/backup-tool'], ['q3', '/usr/bin/find'], ['q4', 'webapp'], ['q5', 'ไม่ใช่'], ['q6', '/opt/scripts/cleanup.sh'], ['q7', 'monitor']]) labs.answer(1, sid, q, a)
  for (const c of ['sudo chmod u-s /usr/bin/find', 'sudo chmod u-s /usr/local/bin/backup-tool', 'sudo rm /etc/sudoers.d/90-webapp', 'sudo chmod 755 /opt/scripts/cleanup.sh',
    'sudo chmod 644 /etc/systemd/system/legacy-report.service', 'sudo chmod 640 /etc/shadow', 'sudo rm /etc/ld.so.preload']) out(c)
  for (const w of ['find', 'backup-tool', '90-webapp', 'cleanup.sh', 'legacy-report', 'shadow', 'ld.so.preload']) out(`echo "${w} finding" >> findings.txt`)
  assert.deepEqual(labs.peek(1, sid).goals.filter((x) => !x.done).map((x) => x.id), [])
})
test('C3-L01 over-fixing the decoy report.sh fails t8', () => {
  const sid = open(); labs.run(1, sid, 'sudo chmod 755 /opt/scripts/report.sh')
  assert.equal(labs.peek(1, sid).goals.find((x) => x.id === 't8').done, false)
})
