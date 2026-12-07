// D3-L01 "สรุปผลการซ้อมและเก็บกวาด" — plan/telemetry/alerts/tickets แล้วให้คะแนน 0-3 + ล้าง artifact (มีหนึ่งชิ้นที่แผนไม่ได้ระบุ และ cron ปกติที่ห้ามลบ)
import { rng, build, Q, T, clock, hms, pad } from './lib.mjs'
const { ri, pick } = rng(4301)
const M = 'PURPLE-EX-1207', H = 'lab-target01'
// id, technique, ชื่อ, เวลา, ระดับผล, ข้อความใน telemetry, ชื่อ rule
const cases = [
  ['T01', 'T1087.001', 'list local accounts', hms(9, 0, 0), 1, 'exec user=svc-test cmd="cat /etc/passwd"'],
  ['T02', 'T1082', 'system information', hms(9, 10, 0), 0],
  ['T03', 'T1110.001', 'wrong password attempts', hms(9, 20, 0), 3, 'sshd Failed password for svc-test from 10.66.0.5', 'ssh-bruteforce'],
  ['T04', 'T1078', 'login with test account', hms(9, 30, 0), 1, 'sshd Accepted password for svc-test from 10.66.0.5'],
  ['T05', 'T1548.003', 'use sudo as test account', hms(9, 40, 0), 2, 'sudo svc-test : COMMAND=/usr/bin/id', 'sudo-new-user'],
  ['T06', 'T1136.001', 'create local account', hms(9, 50, 0), 3, 'useradd new user: name=pt-user1', 'account-created'],
  ['T07', 'T1053.003', 'cron persistence', hms(10, 0, 0), 1, 'auditd write path=/etc/cron.d/pt-t07'],
  ['T08', 'T1546.004', 'shell profile persistence', hms(10, 10, 0), 0],
  ['T09', 'T1098.004', 'add SSH authorized key', hms(10, 20, 0), 0],
  ['T10', 'T1560.001', 'archive test data', hms(10, 30, 0), 1, 'exec user=svc-test cmd="tar -cf /tmp/pt_staging.tar /srv/fake-data"'],
  ['T11', 'T1048', 'send file to lab server', hms(10, 40, 0), 2, 'netflow lab-target01 to 10.66.0.9:2222 bytes=5242880', 'large-outbound'],
  ['T12', 'T1685', 'stop log shipper', hms(10, 50, 0), 3, 'systemd Stopping log-shipper.service', 'agent-stopped'],
]
const tele = [], alerts = [], tickets = []
for (let i = 0; i < 2500; i++) tele.push([ri(hms(8, 30, 0), hms(11, 30, 0)), pick(['CRON pam_unix session opened for user root', 'nginx GET /health 200', 'systemd Started session', 'kernel link up eth0', 'sshd Accepted publickey for deploy from 10.66.0.2'])])
for (const [, , , t, lv, msg, rule] of cases) {
  if (lv >= 1) tele.push([t + ri(5, 40), msg])
  if (lv >= 2) alerts.push([t + ri(60, 120), rule, H])
  if (lv >= 3) tickets.push([t + ri(200, 420), rule, 'analyst acknowledged and investigated'])
}
// alert ที่ไม่เกี่ยวกับการซ้อม (เครื่องอื่น) ในช่วงเวลาใกล้กัน
alerts.push([hms(9, 11, 5), 'port-scan', 'web02'], [hms(10, 21, 30), 'ssh-bruteforce', 'web02'])
const fmt = (a) => a.sort((x, y) => x[0] - y[0]).map((r) => [clock(r[0]), ...r.slice(1)])
const plan = 'id,technique,name,start\n' + cases.map(([i, te, n, t]) => [i, te, n, clock(t)].join(',')).join('\n') + '\n'
const count = (n) => cases.filter((c) => c[4] === n).length
console.log({ none: count(0), log: count(1), alert: count(2), resp: count(3), tele: tele.length })
const arts = ['/etc/cron.d/pt-t07', '/etc/profile.d/pt-hook.sh', '/home/svc-test/.ssh/authorized_keys', '/tmp/pt_staging.tar']
const dirs = ['/home/somchai/exercise', '/home/somchai/report']
const root = (p, content, mode = '644') => ({ path: p, content, owner: 'root', mode })
build({
  id: 'D3-L01', module: 'D3', minutes: 60, host: H, sudo: true, title: 'สรุปผลการซ้อม ให้คะแนนการตรวจจับ และเก็บกวาดเครื่อง', dirs,
  story: `ซ้อม purple team 12 กรณีบน ${H} จบแล้ว ใน /home/somchai/exercise มีแผน (plan.csv), telemetry.log, alerts.csv, tickets.csv และ cleanup-list.txt งาน: ให้คะแนนแต่ละกรณี (0 ไม่มีข้อมูล, 1 มี log, 2 มี alert, 3 มีการตอบสนอง) แล้วเก็บกวาดเครื่อง ของจากการซ้อมมี marker ${M} ระวัง: รายการเก็บกวาดอาจไม่ครบ และมี cron ของงานจริงที่ห้ามลบ`,
  files: [
    { path: '/home/somchai/exercise/plan.csv', content: plan },
    { path: '/home/somchai/exercise/telemetry.log', content: fmt(tele).map((r) => `${r[0]} ${H} ${r[1]}`).join('\n') + '\n' },
    { path: '/home/somchai/exercise/alerts.csv', content: 'time,rule,host\n' + fmt(alerts).map((r) => r.join(',')).join('\n') + '\n' },
    { path: '/home/somchai/exercise/tickets.csv', content: 'time,rule,action\n' + fmt(tickets).map((r) => r.join(',')).join('\n') + '\n' },
    { path: '/home/somchai/exercise/cleanup-list.txt', content: arts.filter((a) => !a.includes('profile.d')).join('\n') + '\npt-user1 (บัญชีทดสอบ: ทีมระบบลบให้แล้ว)\n' },
    ...['/etc', '/etc/cron.d', '/etc/profile.d', '/home/svc-test', '/home/svc-test/.ssh', '/tmp'].map((p) => ({ path: p, type: 'd', owner: 'root', mode: p === '/tmp' ? '777' : '755' })),
    root('/etc/cron.d/pt-t07', `# ${M} test cron\n0 * * * * root echo ${M} >> /tmp/pt.txt\n`),
    root('/etc/cron.d/db-backup', '# nightly database backup (ทีมระบบ)\n30 1 * * * root /usr/local/bin/db-backup\n'),
    root('/etc/profile.d/pt-hook.sh', `# ${M} test profile hook\necho ${M} > /dev/null\n`),
    root('/home/svc-test/.ssh/authorized_keys', `ssh-ed25519 AAAAC3FAKEKEYFORLABONLY ${M}\n`),
    root('/tmp/pt_staging.tar', `${M} fake archive\n`),
  ],
  goals: [
    T('g1', 'อ่านแผนและเทียบเวลากับ alert', { type: 'ran', re: 'cat.*alerts' }, ['cat exercise/alerts.csv', 'เทียบ plan.csv กับ alerts.csv', 'ดูคอลัมน์ host ด้วย']),
    Q('q1', 'มีกี่กรณีที่ได้คะแนน 0 (ไม่มีข้อมูลเลย)', count(0), ['หาใน telemetry.log ในช่วงไม่กี่นาทีหลังเวลาเริ่ม', "grep -v CRON exercise/telemetry.log | grep -v health | grep -v Started | grep -v 'link up' | grep -v publickey", 'ดู T02 T08 T09']),
    Q('q2', 'มีกี่กรณีที่มีการตอบสนอง (คะแนน 3)', count(3), ['cat exercise/tickets.csv', 'หนึ่ง ticket ต่อหนึ่งกรณี', 'น้อยกว่า 5']),
    Q('q3', 'มีกี่กรณีที่มี alert แต่ไม่มีใครรับ (คะแนน 2)', count(2), ['เทียบ alerts.csv กับ tickets.csv', 'ตัด alert ของ web02', 'สองกรณี']),
    Q('q4', 'alert ที่อยู่ในช่วงซ้อมแต่ไม่เกี่ยวกับการซ้อม มาจากเครื่องใด', 'web02', ['cat exercise/alerts.csv', 'ดูคอลัมน์ host', 'ไม่ใช่ lab-target01']),
    Q('q5', '/etc/cron.d/db-backup เป็นของจากการซ้อมหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', ['ไม่ใช่', 'ไม่', 'no'], ['cat /etc/cron.d/db-backup', 'มี marker ไหม', 'เป็นงานของทีมระบบ']),
    Q('q6', 'ไฟล์จากการซ้อมที่ไม่อยู่ใน cleanup-list.txt คือ (ตอบ path เต็ม)', '/etc/profile.d/pt-hook.sh', [`grep ${M} /etc/profile.d/pt-hook.sh`, 'ค้น marker ใน /etc/profile.d', 'เกี่ยวกับ shell profile']),
    ...arts.map((a, i) => T('c' + (i + 1), 'เก็บกวาด: ลบ ' + (i === 1 ? 'ไฟล์ที่แผนลืมระบุ' : a), { type: 'missing', path: a }, [`sudo rm ${a}`, 'ดูเนื้อไฟล์ก่อนลบ', 'ต้องใช้ sudo'])),
    T('t1', 'เขียน report/gaps.txt ระบุกรณีที่ได้ 0 ครบ (T02, T08, T09)', { type: 'fileHas', path: '/home/somchai/report/gaps.txt', all: cases.filter((c) => c[4] === 0).map((c) => c[0]) }, ['echo "T09 ไม่มี log การแก้ authorized_keys: เพิ่ม auditd watch" >> report/gaps.txt', 'บอกงานที่ต้องทำด้วย', 'สามกรณี']),
  ],
  debrief: `สรุปคะแนน 12 กรณี: 0 = ${count(0)} (T02, T08, T09), 1 = ${count(1)}, 2 = ${count(2)}, 3 = ${count(3)}. ลำดับแก้: persistence ที่มองไม่เห็น (shell profile, authorized_keys) → alert ที่ไม่มีคนรับ (sudo-new-user, large-outbound) → เขียน rule จาก log ที่มีอยู่แล้ว (เช่น cron). T02 (ดูข้อมูลระบบ) เป็นกิจกรรมปกติมาก อาจยอมรับความเสี่ยงแทนการจับ. การเก็บกวาด: pt-hook.sh ไม่อยู่ในรายการ จึงต้องค้นด้วย marker; db-backup เป็นของจริง ห้ามลบ (D3-05).`,
})
