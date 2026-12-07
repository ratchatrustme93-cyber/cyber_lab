// lab C3-L01 "ตรวจเส้นทางยกสิทธิ์ (privesc audit) หลังรายงาน pentest" — ฝั่งป้องกัน: หา/ปิดช่อง ไม่รัน exploit
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../C3-L01.json')
let seed = 20261207
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const pick = (a) => a[Math.floor(rnd() * a.length)]
const files = []
const D = (p, owner = 'root', group = 'root', mode = '755') => files.push({ path: p, type: 'd', owner, group, mode })
const F = (p, content, owner = 'root', group = 'root', mode = '644') => files.push({ path: p, owner, group, mode, content })
for (const d of ['/etc', '/etc/cron.d', '/etc/sudoers.d', '/etc/systemd', '/etc/systemd/system', '/usr', '/usr/bin', '/usr/sbin', '/usr/local', '/usr/local/bin', '/usr/lib', '/usr/lib/openssh', '/opt', '/opt/scripts', '/var', '/var/lib', '/var/lib/baseline', '/home', '/root']) D(d, 'root', 'root', d === '/root' ? '700' : '755')
for (const u of ['somchai', 'webapp', 'monitor', 'deploy']) D('/home/' + u, u, u, '750')
D('/tmp', 'root', 'root', '1777')
// ไบนารีปกติจำนวนมาก
const names = 'awk cat chgrp chmod chown cp cut date dd df diff dirname du echo env expr false file find_dummy free grep gzip head hostname id install kill less ln ls md5sum mkdir mktemp more mv nl od paste pr printf ps pwd readlink rm rmdir sed seq sha256sum sleep sort split stat tail tar tee test touch tr true uname uniq wc which xargs yes zcat bzip2 xz tree nano vim.basic python3 perl curl wget ssh scp rsync git make gcc ld ar nm strings strip objdump top htop lsof strace ltrace tcpdump nc socat dig host ip ss'.split(' ').filter((x) => x !== 'find_dummy')
for (const n of names) F('/usr/bin/' + n, 'ELF', 'root', 'root', '755')
for (let i = 0; i < 40; i++) F(`/usr/sbin/tool${i}`, 'ELF', 'root', 'root', '755')
// SUID มาตรฐาน (อยู่ใน baseline)
const std = ['/usr/bin/passwd', '/usr/bin/sudo', '/usr/bin/su', '/usr/bin/mount', '/usr/bin/umount', '/usr/bin/chsh', '/usr/bin/chfn', '/usr/bin/newgrp', '/usr/bin/gpasswd', '/usr/lib/openssh/ssh-keysign', '/usr/bin/fusermount3']
for (const p of std) F(p, 'ELF', 'root', 'root', '4755')
// ตัวหลอก: SGID ปกติ (ไม่ใช่ SUID)
F('/usr/bin/wall', 'ELF', 'root', 'tty', '2755'); F('/usr/bin/crontab', 'ELF', 'root', 'crontab', '2755')
F('/var/lib/baseline/suid.txt', std.slice().sort().join('\n') + '\n')
F('/var/lib/baseline/README', 'baseline SUID จากเครื่องสะอาดเมื่อ 2026-10-01 — ไฟล์ SUID ที่ไม่อยู่ในรายการนี้ต้องตรวจ\n')
// ช่องโหว่จริง
F('/usr/bin/find', 'ELF', 'root', 'root', '4755')            // SUID บนเครื่องมือที่รันคำสั่งได้
F('/usr/local/bin/backup-tool', 'ELF custom', 'root', 'root', '4755') // SUID โปรแกรมที่ dev เขียนเอง
F('/etc/sudoers.d/90-webapp', 'webapp ALL=(ALL) NOPASSWD: /usr/bin/vim.basic\n', 'root', 'root', '440')
F('/etc/sudoers.d/10-monitor', 'monitor ALL=(root) NOPASSWD: /usr/bin/systemctl status nginx\n', 'root', 'root', '440') // ตัวหลอก: จำกัดคำสั่งเดียว
F('/etc/sudoers.d/20-deploy', 'deploy ALL=(root) NOPASSWD: /usr/local/bin/deploy-release\n', 'root', 'root', '440') // ตัวหลอก
F('/usr/local/bin/deploy-release', '#!/bin/sh\necho deploy\n', 'root', 'root', '755')
F('/etc/cron.d/maintenance', '# งานบำรุงรักษา\n30 3 * * * root /opt/scripts/cleanup.sh\n0 4 * * * root /opt/scripts/rotate-custom.sh\n*/10 * * * * monitor /opt/scripts/report.sh\n')
F('/opt/scripts/cleanup.sh', '#!/bin/sh\nfind /var/tmp -mtime +7 -delete\n', 'root', 'devs', '775')   // กลุ่ม devs เขียนได้ แต่ root รัน
F('/opt/scripts/rotate-custom.sh', '#!/bin/sh\necho rotate\n', 'root', 'root', '755')
F('/opt/scripts/report.sh', '#!/bin/sh\necho report\n', 'monitor', 'monitor', '775')                    // ตัวหลอก: รันด้วย monitor ไม่ใช่ root
for (let i = 0; i < 12; i++) F(`/opt/scripts/job-${i}.sh`, '#!/bin/sh\ntrue\n', 'root', 'root', '755')
F('/etc/systemd/system/legacy-report.service', '[Unit]\nDescription=Legacy report\n[Service]\nExecStart=/opt/scripts/report.sh\nUser=root\n[Install]\nWantedBy=multi-user.target\n', 'root', 'root', '666')
for (const n of ['nginx', 'cron-extra', 'backup', 'metrics']) F(`/etc/systemd/system/${n}.service`, `[Unit]\nDescription=${n}\n[Service]\nExecStart=/usr/bin/true\n`, 'root', 'root', '644')
F('/etc/shadow', 'root:$6$fake:19700:0:99999:7:::\nsomchai:$6$fake:19700:0:99999:7:::\nwebapp:$6$fake:19700:0:99999:7:::\n', 'root', 'shadow', '644')
F('/etc/passwd', 'root:x:0:0:root:/root:/bin/bash\nsomchai:x:1000:1000::/home/somchai:/bin/bash\nwebapp:x:1001:1001::/home/webapp:/bin/bash\nmonitor:x:1002:1002::/home/monitor:/bin/bash\ndeploy:x:1003:1003::/home/deploy:/bin/bash\n')
F('/etc/group', 'root:x:0:\nsudo:x:27:somchai\ndevs:x:2000:webapp,deploy\nshadow:x:42:\n')
F('/etc/ld.so.preload', '/usr/local/lib/libaudit_helper.so\n')
F('/etc/ld.so.conf', 'include /etc/ld.so.conf.d/*.conf\n') // ตัวหลอก: ปกติ
F('/home/somchai/readme.txt', 'รายงาน pentest ระบุว่า user webapp ยกสิทธิ์เป็น root ได้ ให้ตรวจ/ปิดช่อง แล้วเขียนสรุปลง /home/somchai/findings.txt\n', 'somchai', 'somchai', '644')
const suid = files.filter((f) => !f.type && (parseInt(f.mode, 8) & 0o4000))
const count = suid.length
console.log({ files: files.length, suid: count })
const lab = {
  id: 'C3-L01', module: 'C3', level: 'สูง', minutes: 60, learner: 'somchai',
  title: 'ตรวจและปิดเส้นทางยกสิทธิ์ (privesc audit, ไฟล์ ~' + files.length + ' รายการ)',
  story: 'รายงาน pentest ภายในแจ้งว่าผู้ใช้ webapp (สิทธิ์ต่ำ) ยกสิทธิ์เป็น root บนเซิร์ฟเวอร์ app01 ได้ คุณ (somchai, admin) ต้องหาให้ครบว่ามีเส้นทางไหนบ้างและปิดทุกเส้น โดยไม่ทำให้ระบบที่ตั้งใจให้ใช้งานปกติพัง บนเครื่องมีทั้งของจริงที่ผิดและตัวหลอกที่ดูน่าสงสัยแต่ตั้งใจให้เป็นแบบนั้น (SGID มาตรฐาน, sudo ที่จำกัดคำสั่งเดียว, สคริปต์ที่รันโดยผู้ใช้ไม่ใช่ root) ทุกอย่างทำในเครื่องจำลอง ไม่มีการรัน exploit จริง ใช้ baseline ที่ /var/lib/baseline เทียบ',
  host: 'app01', login: false, uptime: '12 days', nextPid: 4000,
  groups: { somchai: 1000, sudo: 27, webapp: 1001, monitor: 1002, deploy: 1003, devs: 2000 },
  users: { somchai: { uid: 1000, primary: 'somchai', groups: ['sudo'], home: '/home/somchai' }, webapp: { uid: 1001, primary: 'webapp', groups: ['devs'], home: '/home/webapp' }, monitor: { uid: 1002, primary: 'monitor', groups: [], home: '/home/monitor' }, deploy: { uid: 1003, primary: 'deploy', groups: ['devs'], home: '/home/deploy' } },
  passwords: { somchai: 'Admin#2026', root: 'not-given' }, start: { user: 'somchai', cwd: '/home/somchai' },
  files,
  processes: [{ pid: 1, user: 'root', cmd: '/sbin/init', cpu: 0, mem: 0.3, ppid: 0, stat: 'Ss', start: 'Nov25', time: '0:10', vsz: 168000, rss: 11800 }],
  services: [], journal: [], crontabs: { somchai: '' }, last: ['somchai  pts/0        192.168.1.20     Mon Dec  7 08:10   still logged in'], who: ['somchai pts/0        2026-12-07 08:10 (192.168.1.20)'],
  goals: [
    { id: 'g1', text: 'หาไฟล์ SUID ทั้งเครื่อง: find / -type f -perm -4000', check: { type: 'ran', re: 'find\\s.*-perm\\s+-?4000' }, hints: ['find / -type f -perm -4000', '-4000 = มีบิต SUID', 'ผลมีทั้งของปกติและแปลก'] },
    { id: 'q1', text: 'คำถาม: ทั้งเครื่องมีไฟล์ SUID กี่ไฟล์', check: { type: 'answer', accept: [String(count)] }, hints: ['find / -type f -perm -4000 2>/dev/null | wc -l', 'find จะฟ้อง Permission denied ในโฟลเดอร์ที่เข้าไม่ได้ ใส่ 2>/dev/null เพื่อซ่อน', 'ใช้ pipe ไป wc -l'] },
    { id: 'q2', text: 'คำถาม: ไฟล์ SUID ที่ "ไม่อยู่ใน baseline" และเป็นโปรแกรมที่ dev เขียนเอง (ตอน path เต็ม)', check: { type: 'answer', accept: ['/usr/local/bin/backup-tool'] }, hints: ['cat /var/lib/baseline/suid.txt', 'เทียบรายการ find กับ baseline', 'อยู่ใน /usr/local/bin'] },
    { id: 'q3', text: 'คำถาม: ไฟล์ SUID อีกตัวที่ไม่อยู่ใน baseline และเป็นเครื่องมือระบบที่รันคำสั่งอื่นได้ (path เต็ม)', check: { type: 'answer', accept: ['/usr/bin/find'] }, hints: ['เทียบกับ baseline อีกครั้ง', 'เครื่องมือที่ค้นไฟล์และ -exec คำสั่งได้', '/usr/bin/???'] },
    { id: 'q4', text: 'คำถาม: ไฟล์ใน /etc/sudoers.d ของใครให้รันโปรแกรมอะไรก็ได้แบบ root โดยไม่ถามรหัส และโปรแกรมนั้นเปิด shell ได้ (ตอบชื่อ user)', check: { type: 'answer', accept: ['webapp'] }, hints: ['sudo cat /etc/sudoers.d/* (ไฟล์เป็น 440 อ่านได้เฉพาะ root)', 'ดู NOPASSWD และคำสั่งที่อนุญาต', 'editor เปิด shell ได้'] },
    { id: 'q5', text: 'คำถาม: sudoers.d ของ monitor เป็นช่องโหว่หรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['ดูว่าจำกัดกี่คำสั่ง', 'systemctl status nginx คำสั่งเดียว', 'ไม่ใช่'] },
    { id: 'q6', text: 'คำถาม: สคริปต์ใดที่ root รันจาก cron แต่ผู้ใช้ในกลุ่ม devs (เช่น webapp) แก้ได้ (path เต็ม)', check: { type: 'answer', accept: ['/opt/scripts/cleanup.sh'] }, hints: ['cat /etc/cron.d/maintenance', 'ls -l /opt/scripts', 'ดูกลุ่มและ mode 775'] },
    { id: 'q7', text: 'คำถาม: /opt/scripts/report.sh เป็น 775 เหมือนกัน แต่ไม่ต้องแก้ เพราะใครเป็นคนรันมัน (ตอบชื่อ user)', check: { type: 'answer', accept: ['monitor'] }, hints: ['ดูบรรทัด report.sh ใน cron.d/maintenance', 'ไม่ใช่ root', 'ฟิลด์ที่ 6'] },
    { id: 't1', text: 'แก้ 1/7: ปิด SUID ของ /usr/bin/find (sudo chmod u-s /usr/bin/find)', check: { type: 'mode', path: '/usr/bin/find', noBits: '4000' }, hints: ['u-s ลบบิต SUID', 'ต้อง sudo', 'sudo chmod u-s /usr/bin/find'] },
    { id: 't2', text: 'แก้ 2/7: ปิด SUID ของ /usr/local/bin/backup-tool', check: { type: 'mode', path: '/usr/local/bin/backup-tool', noBits: '4000' }, hints: ['เหมือนข้อก่อน', 'ในงานจริงคุยกับ dev ว่าต้อง SUID จริงไหม', 'sudo chmod u-s /usr/local/bin/backup-tool'] },
    { id: 't3', text: 'แก้ 3/7: ลบสิทธิ์ sudo ของ webapp (ลบไฟล์ /etc/sudoers.d/90-webapp)', check: { type: 'missing', path: '/etc/sudoers.d/90-webapp' }, hints: ['sudo rm', 'ลบเฉพาะไฟล์ของ webapp', 'sudo rm /etc/sudoers.d/90-webapp'] },
    { id: 't4', text: 'แก้ 4/7: /opt/scripts/cleanup.sh ต้องไม่ให้กลุ่ม/other เขียนได้', check: { type: 'mode', path: '/opt/scripts/cleanup.sh', noBits: '022' }, hints: ['mode 775 → 755', 'sudo chmod', 'sudo chmod 755 /opt/scripts/cleanup.sh'] },
    { id: 't5', text: 'แก้ 5/7: unit /etc/systemd/system/legacy-report.service ต้องไม่ other เขียนได้', check: { type: 'mode', path: '/etc/systemd/system/legacy-report.service', noBits: '002' }, hints: ['ไฟล์ unit รันเป็น root', 'chmod 644', 'sudo chmod 644 /etc/systemd/system/legacy-report.service'] },
    { id: 't6', text: 'แก้ 6/7: /etc/shadow ต้องไม่ให้ other อ่านได้ (เช่น 640)', check: { type: 'mode', path: '/etc/shadow', noBits: '007' }, hints: ['shadow เก็บแฮชรหัสผ่าน', 'ปกติ 640 root:shadow', 'sudo chmod 640 /etc/shadow'] },
    { id: 't7', text: 'แก้ 7/7: /etc/ld.so.preload มีไลบรารีแปลกปลอม (ปกติไม่มีไฟล์นี้) — ลบไฟล์', check: { type: 'missing', path: '/etc/ld.so.preload' }, hints: ['cat /etc/ld.so.preload', 'ไลบรารีถูกโหลดเข้าโปรเซสทุกตัว', 'sudo rm /etc/ld.so.preload'] },
    { id: 't8', text: 'ตัวหลอกต้องไม่ถูกแก้: /opt/scripts/report.sh ต้องยังเป็น 775 และ sudoers.d/10-monitor ต้องยังอยู่', check: { type: 'mode', path: '/opt/scripts/report.sh', equals: '775' }, hints: ['ไม่ต้องทำอะไร', 'รันด้วย monitor ไม่ใช่ root', 'ถ้าแก้ไปแล้วให้ chmod 775 กลับ'] },
    { id: 't9', text: 'รายงาน: เขียน /home/somchai/findings.txt ให้กล่าวถึง find, backup-tool, 90-webapp, cleanup.sh, legacy-report, shadow, ld.so.preload', check: { type: 'fileHas', path: '/home/somchai/findings.txt', all: ['find', 'backup-tool', '90-webapp', 'cleanup\\.sh', 'legacy-report', 'shadow', 'ld\\.so\\.preload'] }, hints: ['echo ... >> findings.txt', 'ทีละบรรทัด', 'echo "SUID find removed" >> findings.txt'] },
  ],
  debrief: `สรุป: เส้นทางยกสิทธิ์จริง 7 เส้น: (1) SUID /usr/bin/find (เครื่องมือที่ -exec คำสั่งได้ ทำให้ได้ shell root) (2) SUID backup-tool ที่ dev เขียนเอง ไม่อยู่ใน baseline (ช่องโหว่ในโปรแกรมนี้ = root) (3) sudoers 90-webapp NOPASSWD vim (editor เปิด shell ได้) (4) cleanup.sh 775 กลุ่ม devs แต่ root รันจาก cron ตอน 03:30 (5) legacy-report.service 666 (6) /etc/shadow 644 (แฮชรหัสผ่านอ่านได้) (7) /etc/ld.so.preload ชี้ไลบรารีแปลก (โหลดเข้าทุกโปรเซส = persistence/backdoor). ตัวหลอก: SGID wall/crontab (2755 ปกติ), sudoers 10-monitor (จำกัด systemctl status nginx คำสั่งเดียว), 20-deploy (จำกัด deploy-release), report.sh 775 (รันด้วย monitor ไม่ใช่ root), /etc/ld.so.conf (ปกติ). SUID ทั้งหมด ${count} ไฟล์ โดย ${count - 2} อยู่ใน baseline. บทเรียน: ตัดสินความเสี่ยงจาก "ใครรัน" + "ใครแก้ได้" (C3-04, C3-05, B1-04); เทียบ baseline เป็นระยะ (B1-09, C8-02); ld.so.preload ที่ไม่ควรมีเป็นสัญญาณ compromise ต้อง IR ต่อ ไม่ใช่แค่ลบไฟล์ (หาว่าใครสร้างและเมื่อไร, B5); ในงานจริงควรใช้ sudoers แบบจำกัดคำสั่งและ noexec/NOEXEC, ตรวจ visudo -c ก่อนแก้ sudoers และเก็บหลักฐานก่อนลบ`,
}
fs.writeFileSync(OUT, JSON.stringify(lab)); console.log('wrote', fs.statSync(OUT).size)
