// สร้าง lab B1-L01 "ตรวจ hardening ก่อนขึ้น production" — ไฟล์ ~320 รายการ มีช่องโหว่จริง 6 จุด + ตัวหลอกที่ตั้งใจ
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../B1-L01.json')
let seed = 20261211
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const pick = (a) => a[Math.floor(rnd() * a.length)]
const files = []
const D = (p, owner = 'root', group = 'root', mode = '755') => files.push({ path: p, type: 'd', owner, group, mode })
const F = (p, content, owner = 'root', group = 'root', mode = '644') => files.push({ path: p, owner, group, mode, content })
for (const d of ['/home/somchai', '/srv', '/srv/app', '/srv/app/src', '/srv/app/scripts', '/srv/app/config', '/srv/app/logs', '/opt', '/etc', '/etc/ssh', '/etc/cron.d', '/var', '/var/backups', '/home/deploy', '/home/deploy/.ssh']) D(d, d.startsWith('/home/somchai') ? 'somchai' : d.startsWith('/home/deploy') ? 'deploy' : 'root', d.startsWith('/home/somchai') ? 'somchai' : d.startsWith('/home/deploy') ? 'deploy' : 'root', d.includes('.ssh') ? '700' : '755')
D('/tmp', 'root', 'root', '1777'); D('/srv/app/uploads', 'appsvc', 'appsvc', '777'); D('/srv/app/tmp', 'appsvc', 'appsvc', '1777')
// ไฟล์ปกติจำนวนมาก
for (let i = 0; i < 180; i++) F(`/srv/app/src/${pick(['user', 'order', 'cart', 'auth', 'report', 'mail', 'util'])}-${i}.js`, `// module ${i}\nexport const v${i} = ${ri(1, 999)}\n`, 'appsvc', 'appsvc', pick(['644', '644', '640', '664']))
for (let i = 0; i < 40; i++) F(`/srv/app/logs/app-${i}.log`, `line ${i}\n`, 'appsvc', 'adm', '640')
// ตัวหลอก: ไฟล์อัปโหลด 666 (ตั้งใจ ไดเรกทอรีรับอัปโหลด)
const upl = 14; for (let i = 0; i < upl; i++) F(`/srv/app/uploads/img-${i}.png`, 'PNG', 'appsvc', 'appsvc', '666')
// ช่องโหว่จริง
F('/srv/app/scripts/deploy.sh', '#!/bin/sh\ncd /srv/app && git pull\n', 'deploy', 'deploy', '777')
F('/opt/backup.sh', '#!/bin/sh\ntar czf /var/backups/app.tgz /srv/app\n', 'root', 'root', '666')
F('/srv/app/scripts/rotate.sh', '#!/bin/sh\nfind /srv/app/logs -mtime +7 -delete\n', 'appsvc', 'appsvc', '757')
F('/etc/cron.d/backup', '# รันทุกคืน\n0 2 * * * root /opt/backup.sh\n')
F('/srv/app/config/db.env', 'DB_USER=shop_admin\nDB_PASS=S3cretDbPass!\n', 'appsvc', 'appsvc', '644')
F('/home/deploy/.ssh/id_rsa', '-----BEGIN OPENSSH PRIVATE KEY-----\nFAKEKEYFORTRAININGONLY\n-----END OPENSSH PRIVATE KEY-----\n', 'deploy', 'deploy', '644')
F('/home/deploy/.ssh/id_rsa.pub', 'ssh-rsa AAAAFAKE deploy@web01\n', 'deploy', 'deploy', '644') // ตัวหลอก: กุญแจสาธารณะ 644 ปกติ
F('/var/backups/db-2026-12-04.sql', '-- dump\nINSERT INTO users VALUES (1,\'admin\',\'$2b$fakehash\');\n', 'root', 'root', '644')
F('/etc/ssh/sshd_config', '# sshd_config\nPort 22\nPermitRootLogin yes\nPasswordAuthentication yes\nX11Forwarding no\nMaxAuthTries 6\nUsePAM yes\n')
F('/home/somchai/readme.txt', 'ตรวจ server web01 ก่อนขึ้น production รายงานลง /home/somchai/findings.txt\n', 'somchai', 'somchai', '644')
const ww = files.filter((f) => !f.type && (parseInt(f.mode, 8) & 2))
const wwOut = ww.filter((f) => !f.path.startsWith('/srv/app/uploads/'))
console.log({ total: files.length, ww: ww.length, wwOut: wwOut.map((f) => f.path) })
const lab = {
  id: 'B1-L01', module: 'B1', level: 'กลาง', minutes: 45, learner: 'somchai',
  title: 'ตรวจ hardening ก่อนขึ้น production (หาช่องโหว่ในไฟล์ ~' + files.length + ' รายการ)',
  story: 'ทีมกำลังจะเปิดเซิร์ฟเวอร์ web01 คุณ (somchai) ต้องตรวจก่อน ใน /srv /opt /etc /home มีไฟล์จำนวนมาก ส่วนใหญ่ปกติ มีช่องโหว่จริงหลายจุด และมีสิ่งที่ "ดูเหมือนช่องโหว่แต่ตั้งใจ" (เช่น โฟลเดอร์อัปโหลด, /srv/app/tmp แบบ sticky, public key 644) ระวังอย่าแก้ผิดจุด ใช้ find หาแล้วคิดว่าอันไหนเป็นความเสี่ยงจริง โดยเฉพาะไฟล์ที่ root รันผ่าน cron แต่ผู้อื่นแก้ได้ (privilege escalation)',
  host: 'web01', login: false, uptime: '3 days', nextPid: 4000,
  groups: { somchai: 1000, sudo: 27, deploy: 1001, appsvc: 1002 },
  users: { somchai: { uid: 1000, primary: 'somchai', groups: ['sudo'], home: '/home/somchai' }, deploy: { uid: 1001, primary: 'deploy', groups: [], home: '/home/deploy' }, appsvc: { uid: 1002, primary: 'appsvc', groups: [], home: '/srv/app' } },
  passwords: { somchai: 'Admin#2026', root: 'not-given' }, start: { user: 'somchai', cwd: '/home/somchai' },
  files,
  processes: [{ pid: 1, user: 'root', cmd: '/sbin/init', cpu: 0, mem: 0.3, ppid: 0, stat: 'Ss', start: 'Dec01', time: '0:10', vsz: 168000, rss: 11800 }, { pid: 700, user: 'root', cmd: '/usr/sbin/telnetd', cpu: 0, mem: 0.1, ppid: 1, stat: 'Ss', start: 'Dec01', time: '0:00', vsz: 8000, rss: 900, unit: 'telnetd' }],
  services: [{ name: 'telnetd', desc: 'Telnet server', file: '/usr/lib/systemd/system/telnetd.service', enabled: true, active: true, pid: 700, restart: true, proc: { user: 'root', cmd: '/usr/sbin/telnetd', cpu: 0, mem: 0.1, stat: 'Ss' } }],
  journal: [], crontabs: { somchai: '' }, last: ['somchai  pts/0        192.168.1.20     Sat Dec  5 06:40   still logged in'], who: ['somchai pts/0        2026-12-05 06:40 (192.168.1.20)'],
  goals: [
    { id: 'g1', text: 'หาไฟล์ที่ใครก็เขียนได้: find /srv /opt /etc -type f -perm -002', check: { type: 'ran', re: 'find\\s.*-perm\\s+-?0?0?2' }, hints: ['find PATH -type f -perm -002', 'ใส่หลายพาธได้', 'find /srv /opt /etc -type f -perm -002'] },
    { id: 'q1', text: 'คำถาม: ไฟล์ปกติที่ other เขียนได้ใน /srv /opt /etc มีทั้งหมดกี่ไฟล์ (รวมในโฟลเดอร์อัปโหลด)', check: { type: 'answer', accept: [String(ww.length)] }, hints: ['find /srv /opt /etc -type f -perm -002 | wc -l', 'นับทุกไฟล์', 'ผลมีไฟล์ใน uploads ปนอยู่'] },
    { id: 'q2', text: 'คำถาม: ถ้าไม่นับ /srv/app/uploads (ตั้งใจให้เขียนได้) เหลือกี่ไฟล์', check: { type: 'answer', accept: [String(wwOut.length)] }, hints: ['find ... | grep -v uploads | wc -l', 'grep -v คือกรองออก', 'ตัวเลขน้อยลงมาก'] },
    { id: 'q3', text: 'คำถาม: ไฟล์ใดในกลุ่มนั้นอันตรายที่สุด เพราะ root รันผ่าน cron (ตอบ path เต็ม)', check: { type: 'answer', accept: ['/opt/backup.sh'] }, hints: ['cat /etc/cron.d/backup', 'ดูว่าสคริปต์ใดรันด้วย root', 'ใครแก้ไฟล์นี้ได้จะได้ root ตอน 02:00'] },
    { id: 'q4', text: 'คำถาม: ไฟล์ใดมี secret ของฐานข้อมูลและอ่านได้ทุกคน (ตอบ path เต็มของ .env)', check: { type: 'answer', accept: ['/srv/app/config/db.env'] }, hints: ['find /srv -name "*.env"', 'ls -l ดู mode 644', 'ในโฟลเดอร์ config'] },
    { id: 'q5', text: 'คำถาม: id_rsa.pub ที่เป็น 644 เป็นช่องโหว่หรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['public key ตั้งใจให้เปิดเผยได้', 'ต่างจาก id_rsa (private)', 'ไม่ใช่'] },
    { id: 't1', text: 'แก้ 1/7: ปิดสิทธิ์เขียนของ other บน /opt/backup.sh (sudo chmod o-w หรือ 750)', check: { type: 'mode', path: '/opt/backup.sh', noBits: '002' }, hints: ['sudo chmod', 'o-w ลบสิทธิ์เขียนของคนอื่น', 'sudo chmod 750 /opt/backup.sh'] },
    { id: 't2', text: 'แก้ 2/7: /srv/app/scripts/deploy.sh ต้องไม่ other เขียนได้', check: { type: 'mode', path: '/srv/app/scripts/deploy.sh', noBits: '002' }, hints: ['เจ้าของคือ deploy ใช้ sudo', 'chmod o-w', 'sudo chmod 750 /srv/app/scripts/deploy.sh'] },
    { id: 't3', text: 'แก้ 3/7: /srv/app/scripts/rotate.sh (757) ต้องไม่ other เขียนได้', check: { type: 'mode', path: '/srv/app/scripts/rotate.sh', noBits: '002' }, hints: ['mode 757 = other มี rwx', 'chmod o-w', 'sudo chmod 750 /srv/app/scripts/rotate.sh'] },
    { id: 't4', text: 'แก้ 4/7: /srv/app/config/db.env ให้ other อ่านไม่ได้', check: { type: 'mode', path: '/srv/app/config/db.env', noBits: '007' }, hints: ['600 หรือ 640', 'sudo chmod', 'sudo chmod 600 /srv/app/config/db.env'] },
    { id: 't5', text: 'แก้ 5/7: private key /home/deploy/.ssh/id_rsa ต้องเป็น 600', check: { type: 'mode', path: '/home/deploy/.ssh/id_rsa', equals: '600' }, hints: ['ssh จะปฏิเสธคีย์ที่กว้างเกินด้วย', 'sudo chmod', 'sudo chmod 600 /home/deploy/.ssh/id_rsa'] },
    { id: 't6', text: 'แก้ 6/7: sshd_config: PermitRootLogin เป็น no (ไม่มี sed -i: sed ... > /tmp/s แล้ว sudo cp)', check: { type: 'fileHas', path: '/etc/ssh/sshd_config', all: ['PermitRootLogin no'] }, hints: ["sudo sed 's/PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config > /tmp/s", 'จากนั้น sudo cp /tmp/s /etc/ssh/sshd_config', 'ตรวจด้วย grep PermitRoot /etc/ssh/sshd_config'] },
    { id: 't7', text: 'แก้ 7/7: ปิดและ disable telnetd (sudo systemctl stop telnetd แล้ว sudo systemctl disable telnetd)', check: { type: 'service', name: 'telnetd', active: false, enabled: false }, hints: ['telnet ส่งรหัสผ่านเป็นข้อความธรรมดา', 'ต้องทำทั้ง stop (หยุดตอนนี้) และ disable (ไม่เปิดตอนบูต)', 'sudo systemctl stop telnetd && sudo systemctl disable telnetd'] },
    { id: 't8', text: 'ตัวหลอกต้องไม่ถูกแก้: /srv/app/uploads ต้องยังเป็น 777 (ตั้งใจ) — ตรวจแล้วอย่าแตะ', check: { type: 'mode', path: '/srv/app/uploads', equals: '777' }, hints: ['ไม่ต้องทำอะไร', 'ถ้าแก้ไปแล้วให้ chmod 777 กลับ', 'แต่ในงานจริงควรเพิ่ม noexec/ตรวจชนิดไฟล์ (B8-02)'] },
    { id: 't9', text: 'รายงาน: เขียน /home/somchai/findings.txt ให้กล่าวถึง backup.sh, db.env, id_rsa, sshd_config, telnetd', check: { type: 'fileHas', path: '/home/somchai/findings.txt', all: ['backup\\.sh', 'db\\.env', 'id_rsa', 'sshd_config', 'telnetd'] }, hints: ['echo ... >> findings.txt', 'ทีละบรรทัด', 'echo "backup.sh world-writable run by root cron" >> findings.txt'] },
  ],
  debrief: `สรุป: ช่องโหว่จริง 7 จุด: (1) /opt/backup.sh 666 และ root รันตอน 02:00 ผ่าน cron = ใครก็ยึด root ได้ (privilege escalation ร้ายแรงสุด) (2) deploy.sh 777 (3) rotate.sh 757 (4) db.env 644 มีรหัส DB (5) id_rsa private key 644 (6) sshd_config PermitRootLogin yes+รหัสผ่าน (7) telnetd เปิดอยู่. ตัวหลอก: uploads 777 และ ${upl} ไฟล์ 666 (ตั้งใจ แต่ต้องกันรันสคริปต์ที่นั่น), /srv/app/tmp 1777 (sticky ปกติ), id_rsa.pub 644 (public key). ไฟล์ other-writable ทั้งหมด ${ww.length} แต่จริงๆ ต้องแก้เพียง ${wwOut.length}. บทเรียน: ลำดับความเสี่ยงต้องดู "ใครรันไฟล์นั้น" ไม่ใช่แค่ mode (B1-01, B1-05); ตรวจซ้ำด้วยสคริปต์/auditor เป็นระยะ (B1-09); ในงานจริงอย่าลืม sshd -t ก่อน reload, เก็บ backup ของ config ก่อนแก้, และย้ายคีย์ที่เคยเปิดเผยไปออกคีย์ใหม่ (id_rsa เคยอ่านได้ทุกคน ต้องถือว่ารั่ว)`,
}
fs.writeFileSync(OUT, JSON.stringify(lab)); console.log('wrote', fs.statSync(OUT).size)
