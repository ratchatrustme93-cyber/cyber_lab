// ยกระดับ A2-L01 และ A3-L01 (อ่านจาก gen/base/*.base.json): เพิ่มโปรเซส/ซ็อกเก็ต/ล็อกปกติ + ตัวหลอกที่กิน CPU หรือเชื่อมออกนอกแต่ปกติ
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const D = path.dirname(fileURLToPath(import.meta.url))
let seed = 20261216
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const pick = (a) => a[Math.floor(rnd() * a.length)]
const pad = (n) => String(n).padStart(2, '0')
const load = (n) => JSON.parse(fs.readFileSync(path.join(D, 'base', n + '.base.json'), 'utf8'))
const goals = (lab) => lab.goals
const noiseProcs = (start, ppidRoot = 1) => {
  const out = []; let pid = start
  for (const [u, cmd, cpu, mem] of [['root', '/lib/systemd/systemd-journald', 0.1, 0.4], ['root', '/lib/systemd/systemd-udevd', 0, 0.2], ['root', '/lib/systemd/systemd-logind', 0, 0.1], ['messagebus', '/usr/bin/dbus-daemon --system', 0, 0.1], ['root', '/usr/sbin/chronyd', 0, 0], ['root', '/usr/lib/policykit-1/polkitd --no-debug', 0, 0.2], ['root', '/usr/sbin/irqbalance --foreground', 0, 0], ['root', '/usr/bin/python3 /usr/bin/unattended-upgrade-shutdown', 0, 0.3], ['root', '/sbin/agetty -o -p -- \\u --noclear tty1 linux', 0, 0], ['redis', '/usr/bin/redis-server 127.0.0.1:6379', 0.4, 0.6], ['root', '/usr/sbin/php-fpm8.3: master process', 0, 0.8], ['www-data', 'php-fpm: pool www', 0.2, 0.9], ['www-data', 'php-fpm: pool www', 0.1, 0.9], ['root', 'sshd: somchai [priv]', 0, 0.1], ['somchai', 'sshd: somchai@pts/0', 0, 0.1], ['somchai', '-bash', 0, 0.1]]) out.push({ pid: pid++, user: u, cmd, cpu, mem, ppid: ppidRoot, stat: 'Ss', start: 'Dec04', time: `0:${pad(ri(0, 59))}`, vsz: ri(8000, 90000), rss: ri(1500, 20000) })
  for (let i = 0; i < 14; i++) out.push({ pid: pid++, user: 'root', cmd: `[kworker/${i % 4}:${ri(0, 3)}-events]`, cpu: 0, mem: 0, ppid: 2, stat: 'I', start: 'Dec04', time: '0:00', vsz: 0, rss: 0 })
  return out
}
// ================= A2-L01 =================
{
  const lab = load('A2-L01')
  const dec = [
    { pid: 3010, user: 'clamav', cmd: '/usr/bin/clamscan -r /var/www --log=/var/log/clamav/scan.log', cpu: 61.2, mem: 6.1, ppid: 1122, stat: 'R', start: '02:00', time: '55:12', vsz: 410000, rss: 380000 },
    { pid: 3044, user: 'somchai', cmd: '/usr/bin/python3 /opt/report/monthly_report.py', cpu: 44.8, mem: 2.2, ppid: 1122, stat: 'R', start: '02:30', time: '41:07', vsz: 180000, rss: 90000 },
    { pid: 3090, user: 'www-data', cmd: '/var/www/shop/node_modules/.bin/esbuild --bundle', cpu: 38.5, mem: 1.9, ppid: 1202, stat: 'S', start: '03:00', time: '22:10', vsz: 600000, rss: 120000 },
  ]
  lab.processes.push(...dec, ...noiseProcs(2100))
  // cron ปกติหลายไฟล์ (ตัวหลอก) + syslog ใหญ่
  for (const [n, c] of [['logrotate-extra', '25 6 * * * root /usr/sbin/logrotate /etc/logrotate.conf'], ['certbot', '0 */12 * * * root certbot -q renew'], ['php-sessions', '9,39 * * * * root /usr/lib/php/sessionclean'], ['mysql-backup', '30 1 * * * root /usr/local/bin/dbdump.sh'], ['clamav-scan', '0 2 * * * clamav /usr/bin/clamscan -r /var/www']]) lab.files.push({ path: `/etc/cron.d/${n}`, owner: 'root', group: 'root', mode: '644', content: `# ${n}\n${c}\n` })
  const sys = lab.files.find((f) => f.path === '/var/log/syslog'); const L = []
  for (let t = 0; t < 3 * 3600 + 14 * 60; t += ri(40, 140)) L.push(`Dec  5 ${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)} shop-server ${pick(['CRON[' + ri(1000, 9999) + ']: (root) CMD (/usr/lib/php/sessionclean)', 'systemd[1]: Starting Daily apt download activities...', 'systemd[1]: Finished Daily apt download activities.', 'nginx[1202]: 203.0.113.' + ri(100, 150) + ' "GET /products HTTP/1.1" 200', 'kernel: [UFW AUDIT] IN=eth0 SRC=198.51.100.' + ri(1, 90) + ' DST=10.0.0.15 PROTO=TCP DPT=' + pick([22, 23, 3389, 8080])]).replace(/^/, '')}`)
  sys.content = L.join('\n') + '\n' + sys.content
  lab.journal.push(...Array.from({ length: 160 }, (_, i) => { const t = ri(0, 3 * 3600); return { u: pick(['nginx', 'cron', 'ssh']), t: `Dec 05 ${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)} shop-server ${pick(['nginx[1202]: 203.0.113.' + ri(100, 150) + ' "GET /cart HTTP/1.1" 200', 'CRON[' + ri(1000, 9999) + ']: (root) CMD (run-parts /etc/cron.hourly)', 'sshd[' + ri(2000, 4000) + ']: Connection closed by 192.168.1.20 port ' + ri(30000, 60000) + ' [preauth]'])}` } }))
  lab.journal.sort((a, b) => a.t.localeCompare(b.t))
  const gi = lab.goals.findIndex((g) => g.id === 'q2') + 1
  lab.goals.splice(gi, 0,
    { id: 'q5', text: 'คำถามเพิ่ม: clamscan (PID 3010) CPU 61% ตั้งแต่ 02:00 ควรฆ่าหรือไม่ (ตอบ ฆ่า หรือ ไม่ฆ่า) — ดู /etc/cron.d ประกอบ', check: { type: 'answer', accept: ['ไม่ฆ่า', 'ไม่', 'no'] }, hints: ['cat /etc/cron.d/clamav-scan', 'เป็นงานสแกนตามตาราง 02:00 ที่ตั้งไว้', 'เจ้าของ clamav, path /usr/bin ปกติ — ไม่ใช่ตัวร้าย'] })
  lab.story += ' (เซิร์ฟเวอร์จริงมีงานหนักปกติหลายตัวพร้อมกัน ต้องแยกให้ออกว่าตัวไหนคือมัลแวร์)'
  lab.minutes = 45
  console.log('A2', { procs: lab.processes.length, files: lab.files.length, journal: lab.journal.length })
  fs.writeFileSync(path.join(D, '../A2-L01.json'), JSON.stringify(lab))
}
// ================= A3-L01 =================
{
  const lab = load('A3-L01')
  lab.processes.push(...noiseProcs(2100))
  lab.processes.push({ pid: 2301, user: 'root', cmd: '/usr/bin/python3 /usr/bin/unattended-upgrade', cpu: 1.5, mem: 0.9, ppid: 1, stat: 'S', start: '03:10', time: '0:20', vsz: 60000, rss: 30000 })
  const S = lab.net.sockets
  S.push({ proto: 'tcp', state: 'LISTEN', local: '0.0.0.0:443', remote: null, pid: 1201 }, { proto: 'udp', state: 'UNCONN', local: '0.0.0.0:123', remote: null, pid: 2105 }, { proto: 'tcp', state: 'LISTEN', local: '127.0.0.1:6379', remote: null, pid: 2109 })
  for (let i = 0; i < 28; i++) S.push({ proto: 'tcp', state: 'ESTAB', local: `10.0.0.15:${pick([80, 443])}`, remote: `203.0.113.${ri(100, 160)}:${ri(30000, 60000)}`, pid: 1202 })
  S.push({ proto: 'tcp', state: 'ESTAB', local: '10.0.0.15:48212', remote: '203.0.113.10:443', pid: 2301 })
  S.push({ proto: 'tcp', state: 'ESTAB', local: '10.0.0.15:41040', remote: '198.51.100.9:443', pid: 2301 })
  const hosts = lab.files.find((f) => f.path === '/etc/hosts'); hosts.content += '10.0.0.30 db01.shop.example.test db01\n10.0.0.31 cache01.shop.example.test cache01\n'
  const auth = lab.files.find((f) => f.path === '/var/log/auth.log'); const L = []
  for (let t = 0; t < 3 * 3600; t += ri(60, 200)) L.push(`Dec  5 ${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)} shop-server ${pick(['CRON[' + ri(1000, 9999) + ']: pam_unix(cron:session): session opened for user root(uid=0) by (uid=0)', 'sshd[' + ri(2000, 4000) + ']: Accepted publickey for somchai from 192.168.1.20 port ' + ri(30000, 60000) + ' ssh2', 'sudo:  somchai : TTY=pts/0 ; PWD=/home/somchai ; USER=root ; COMMAND=/usr/bin/apt update'])}`)
  auth.content = L.join('\n') + '\n' + auth.content
  const gi = lab.goals.findIndex((g) => g.id === 'q5') + 1
  lab.goals.find((g) => g.id === 'q5').text = 'คำถาม: มีพอร์ตไหนที่ LISTEN บน 0.0.0.0 ซึ่งไม่ควรมี (ไม่ใช่พอร์ตปกติ 22, 80, 443, 123)'
  lab.goals.splice(gi, 0,
    { id: 'q8', text: 'คำถามเพิ่ม: unattended-upgrade (PID 2301) มีการเชื่อมต่อขาออกไป 198.51.100.9:443 และ 203.0.113.10:443 เป็น backdoor หรือไม่ (ตอบ ใช่ หรือ ไม่ใช่) — ดูโปรเซส พอร์ต และเส้นทางไฟล์', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['sudo ss -tunap | grep 2301', 'พอร์ต 443 ของโปรแกรม /usr/bin ที่ระบบรันเองตามเวลา', 'backdoor จริงคือ nc จาก /dev/shm ไปพอร์ต 4444 และ .s.py ที่ฟังพอร์ต 31337'] },
    { id: 'q9', text: 'คำถามเพิ่ม: มีการเชื่อมต่อ ESTAB เข้าพอร์ต 80/443 กี่รายการจากภายนอก (นับรวมที่ลูกค้าเข้าเว็บ ไม่นับ SSH) — ใช้ ss แล้ว grep', check: { type: 'answer', accept: [String(S.filter((s) => s.state === 'ESTAB' && /:(80|443)$/.test(s.local) && s.pid === 1202).length)] }, hints: ['sudo ss -tunap | grep ESTAB | grep nginx', 'หรือ grep ":80 " และ ":443 "', 'นับบรรทัดด้วย wc -l (ตัวเลขที่ถูกคือจำนวนซ็อกเก็ตที่ nginx worker ถือ)'] })
  lab.story += ' (เครื่องจริงมีลูกค้าเข้าเว็บพร้อมกันและกระบวนการอัปเดตของระบบต่อออกภายนอกปกติ ต้องแยกจาก backdoor)'
  lab.minutes = 45
  console.log('A3', { procs: lab.processes.length, socks: S.length })
  fs.writeFileSync(path.join(D, '../A3-L01.json'), JSON.stringify(lab))
}
