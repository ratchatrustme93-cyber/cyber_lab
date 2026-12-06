import test from 'node:test'
import assert from 'node:assert/strict'
import * as labs from '../src/labs.js'

const open = () => { const v = labs.start(1, 'somchai', 'B5-L01'); return v.sessionId ?? v.id ?? v.sid }
test('B5-L01 solves end-to-end; wrong backup does not restore', () => {
  const sid = open(); const out = (l) => labs.run(1, sid, l).out
  const A = '/var/log/samba/audit.log'
  assert.match(out(`head -n 5 ${A}`), /smbd_audit/)
  assert.equal(out('find /srv/share -name "*.locked" | wc -l').trim(), '100')
  assert.match(out(`awk -F'|' '{print $1}' ${A} | awk '{print $NF}' | sort | uniq -c | sort -rn | head -n 2`), /svc-backup/)
  assert.match(out(`grep rename ${A} | grep locked | head -n 1`), /acc-nok\|10\.0\.0\.88/)
  assert.equal(out(`awk -F'|' '$3=="read"' ${A} | grep -c acc-nok`).trim(), '100')
  assert.match(out(`grep locked ${A} | head -n 1`), /02:10:41/)
  assert.match(out('head -n 2 /backup/2026-12-05/finance/q3-report.xlsx.locked'), /./)
  assert.match(out('cat /backup/2026-12-04/finance/q3-report.xlsx'), /CLEAN-FINANCE/)
  // กู้จาก backup ที่ถูกเข้ารหัสแล้ว (12-05) ไม่ทำให้ t3 ผ่าน
  out('cp /backup/2026-12-05/finance/q3-report.xlsx.locked /srv/share/finance/q3-report.xlsx')
  assert.equal(labs.peek(1, sid).goals.find((x) => x.id === 't3').done, false)
  for (const [q, a] of [['q1', '100'], ['q2', 'svc-backup'], ['q3', 'acc-nok'], ['q4', 'acc-nok'], ['q5', '10.0.0.88'], ['q6', '02:10:41'], ['q7', '100'], ['q8', 'ไม่ใช่'], ['q9', '2026-12-04']]) labs.answer(1, sid, q, a)
  out('sudo ufw enable'); out('sudo ufw deny from 10.0.0.88')
  out('sudo cp /srv/share/finance/README_RESTORE.txt /home/somchai/note-finance.txt'); out('sudo rm /srv/share/finance/README_RESTORE.txt /srv/share/hr/README_RESTORE.txt')
  out('cp /backup/2026-12-04/finance/q3-report.xlsx /srv/share/finance/'); out('cp /backup/2026-12-04/hr/payroll.xlsx /srv/share/hr/')
  const v = labs.peek(1, sid)
  assert.deepEqual(v.goals.filter((x) => !x.done).map((x) => x.id), [])
  assert.ok(v.complete)
})
